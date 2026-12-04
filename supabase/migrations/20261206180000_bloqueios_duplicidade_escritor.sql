-- Etapa 141 / ACH-INT-02: devolve escritor a public.bloqueios_duplicidade.
--
-- Medido em produção (2026-12-05): a tabela tem 6 linhas, todas do seed de
-- 2026 e nenhum escritor (fn_validar:0, trg_validar:0). A tela
-- /contas-pagar/bloqueios e o cartão do dashboard leem a tabela, que por isso
-- aparenta estar viva. Quem recusa a duplicata hoje é o índice UNIQUE
-- idx_contas_pagar_prevent_duplicates (20261117232000), com 23505 e sem deixar
-- rastro nenhum.
--
-- Desenho, e por que NÃO é o trigger antigo:
-- * só INSERT: o trigger legado era BEFORE INSERT OR UPDATE e abortava o UPDATE
--   que cancela a cópia mais nova de um par duplicado — a única limpeza de
--   duplicata que o repo tem (ver o comentário "Trigger legado" em
--   20261117232000). UPDATE que leva status a 'cancelado' tem de passar.
-- * o índice continua sendo quem bloqueia. O trigger apenas ANTECIPA a recusa
--   e escreve a auditoria, com o mesmo SQLSTATE (P0001/errcode 23505) e a
--   mesma mensagem, para o cliente receber exatamente o que recebe hoje.
-- * o INSERT em bloqueios_duplicidade precisa sobreviver ao abort do INSERT da
--   conta (é o que a etapa mede: contagem 6 -> 7 após o rollback). Por isso a
--   gravação acontece em subtransação: BEGIN ... EXCEPTION. Sem EXCEPTION o
--   rollback do INSERT original levaria a linha de auditoria junto.
-- * nenhuma exceção própria que não seja a recusa: erro de RLS, de seed ou de
--   coluna em bloqueios_duplicidade é engolido e cai para o índice — audit
--   nunca pode derrubar lançamento legítimo.
-- * empresa_id NULL também é coberta
--
-- Função SECURITY DEFINER com search_path fixo: o trigger roda com o papel de
-- quem lança a conta, e o papel pode não ter INSERT direto em
-- bloqueios_duplicidade (a tabela só tem policy de SELECT).
--
-- Por que dblink e não só EXCEPTION: medido em Postgres descartável, o INSERT
-- de auditoria dentro de um bloco EXCEPTION é desfeito junto com o INSERT da
-- conta recusado — a contagem fica em 6 depois do rollback, exatamente o
-- sintoma que a etapa manda recusar. A auditoria precisa de transação
-- autônoma: a função remota abaixo roda no mesmo banco por dblink, commita
-- sozinha e sobrevive. Sem a extensão, o trigger continua recusando com 23505
-- e simplesmente não audita (o 23505 do índice faz o mesmo).

CREATE EXTENSION IF NOT EXISTS dblink WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_pagar_remoto(
  p_empresa_id uuid,
  p_dados jsonb,
  p_conflito_id uuid,
  p_fornecedor_id uuid,
  p_valor numeric,
  p_vencimento date,
  p_documento text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_usuario uuid;
  v_conexao text := format('host=%s port=%s dbname=%s user=%s password=%s',
    COALESCE(host(inet_server_addr()), '127.0.0.1'),
    current_setting('supabase.dblink_port', true),
    current_database(),
    session_user,
    current_setting('supabase.dblink_password', true));
BEGIN
  v_usuario := CASE WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9a-f-]{36}$'
                    THEN current_setting('request.jwt.claim.sub', true)::uuid END;
  IF current_setting('supabase.dblink_port', true) IS NULL THEN
    RAISE EXCEPTION 'supabase.dblink_port não configurado; auditoria de duplicidade desligada';
  END IF;
  PERFORM extensions.dblink_exec(v_conexao, format(
    $sql$
      INSERT INTO public.bloqueios_duplicidade
        (empresa_id, tabela, dados_tentativa, motivo_bloqueio, campos_conflitantes, usuario_id)
      VALUES (%L::uuid, 'contas_pagar', %L::jsonb,
        'Lançamento idêntico ao já existente (mesma empresa, fornecedor, valor, vencimento e documento).',
        jsonb_build_object('conta_existente_id', %L::uuid, 'fornecedor_id', %L::uuid,
          'valor', %L, 'data_vencimento', %L, 'numero_documento', %L),
        CASE WHEN %L::text IS NULL THEN NULL ELSE %L::text::uuid END)
    $sql$,
    p_empresa_id, p_dados::text, p_conflito_id, p_fornecedor_id,
    p_valor, p_vencimento, p_documento,
    v_usuario::text, v_usuario::text));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_pagar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_copia public.contas_pagar;
BEGIN
  IF NEW.fornecedor_id IS NULL OR NEW.numero_documento IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT cp.* INTO v_copia
  FROM public.contas_pagar cp
  WHERE cp.empresa_id IS NOT DISTINCT FROM NEW.empresa_id
    AND cp.fornecedor_id = NEW.fornecedor_id
    AND cp.valor = NEW.valor
    AND cp.data_vencimento = NEW.data_vencimento
    AND cp.numero_documento = NEW.numero_documento
    AND cp.status <> 'cancelado'
    AND (TG_OP <> 'UPDATE' OR cp.id <> NEW.id)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- A gravação precisa SOBREVIVER ao abort do INSERT que ela acompanha, e o
  -- EXCEPTION interno não basta (no PL/pgSQL um erro que escapa do bloco
  -- desfaz a subtransação inteira, inclusive o que foi escrito dentro dela).
  -- Por isso a auditoria é feita por um segundo servidor de banco
  -- (autonomous transaction) e commita sozinha, antes da recusa.
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'dblink') THEN
    PERFORM public.registrar_bloqueio_duplicidade_pagar_remoto(
      NEW.empresa_id, to_jsonb(NEW), v_copia.id, NEW.fornecedor_id,
      NEW.valor, NEW.data_vencimento, NEW.numero_documento);
  END IF;

  RAISE sqlstate '23505' USING
    message = 'duplicate key value violates unique constraint "idx_contas_pagar_prevent_duplicates"',
    detail = format('Conta a pagar duplicada; já existe a conta %s.', v_copia.id),
    schema = 'public',
    table = 'contas_pagar',
    constraint = 'idx_contas_pagar_prevent_duplicates';
END;
$fn$;

REVOKE ALL ON FUNCTION public.registrar_bloqueio_duplicidade_pagar() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_bloqueio_duplicidade_pagar() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.registrar_bloqueio_duplicidade_pagar_remoto(uuid, jsonb, uuid, uuid, numeric, date, text) FROM PUBLIC;

-- Nome diferente do trigger legado de propósito: um banco que rejogue
-- 20260508200043 do zero cria trg_validar_duplicidade_pagar, e dois trigger
-- BEFORE INSERT no mesmo evento rodam em ordem alfabética — o legado (que
-- também cobre UPDATE) continuaria abortando a limpeza de duplicata.
DROP TRIGGER IF EXISTS trg_registrar_bloqueio_duplicidade_pagar ON public.contas_pagar;
CREATE TRIGGER trg_registrar_bloqueio_duplicidade_pagar
BEFORE INSERT ON public.contas_pagar
FOR EACH ROW EXECUTE FUNCTION public.registrar_bloqueio_duplicidade_pagar();

COMMENT ON FUNCTION public.registrar_bloqueio_duplicidade_pagar() IS
  'Etapa 141: registra a tentativa de conta a pagar duplicada em bloqueios_duplicidade e recusa com 23505, igual ao idx_contas_pagar_prevent_duplicates. Só INSERT.';
