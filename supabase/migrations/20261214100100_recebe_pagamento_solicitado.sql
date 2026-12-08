-- ============================================================================
-- RB-009 — O Finance recebe `pagamento.solicitado` do Supply e cria a conta a
-- pagar de cada parcela, ligada à OC, com o gatilho de liberação.
--
-- Depende de 20261214100000_promo_eventos.sql (cópia da migration-modelo do kit
-- de eventos do promo-tarefas, RB-004): a edge `eventos-inbox` confere a
-- assinatura e grava em `evento_inbox` sem duplicar; este arquivo liga o que o
-- Finance faz com cada tipo, por gatilho nessa tabela (como o kit prevê).
--
-- Regras (REGRAS-PAGAMENTO-FORNECEDOR A1, A3, A4, B1, B7; DD-43, DD-48, RN-34):
--   * uma conta a pagar por parcela; nunca duas contas para a mesma parcela:
--     trava em `pagamento_solicitado_parcelas (supply_pedido_compra_id, parcela)`.
--     O mesmo evento 2× não passa do `evento_inbox`; outro evento da mesma OC
--     (Supply reenviando) cai na trava da parcela e não cria a 3ª conta;
--   * gatilho de liberação por parcela: `entrada` nasce liberada; o saldo do
--     fabricado (`triagem_aprovada`) só após `triagem.aprovada` (DD-48); liso
--     (`recebimento_conferido`) após `recebimento.conferido`; gravação externa
--     (`coleta_liberada`) após `coleta.liberada`. Parcela não liberada NÃO vira
--     "pago" (gatilho em contas_pagar, vale até para service_role);
--   * crédito do fornecedor (devolução aceita = saldo a favor da Promo) é
--     abatido nas parcelas novas da mesma empresa pagadora, em ordem; o Supply
--     deixou de fazer isso (RB-008);
--   * "quem pede não aprova": o `solicitante_id` do Supply fica guardado na
--     parcela e no metadata da conta;
--   * checagem de dados: valor, favorecido (CNPJ), empresa pagadora e soma das
--     parcelas recusam o evento (fica em `evento_inbox_erros`, sem conta);
--     banco pagador e chave PIX validada viram pendência visível na conta (o
--     PIX continua travado pela alçada/chave validada da PR #772);
--   * gancho para o RB-024 (tarefa "Pagar fornecedor"): `conta_pagar.criada` e
--     `conta_pagar.liberada` saem na outbox do kit (sem destino até o RB-024).
--
-- Diferença do envelope do Supply (PR Supply #865, `integration_outbox`) para
-- o kit, tratada aqui: OC vem em `dados.compra.id` (o kit usaria
-- `ids.supply_pedido_compra_id`; os dois são aceitos), origem `promo_supply`
-- (o kit usa `supply`; os dois são aceitos) e `idempotency_key` no topo do
-- corpo (o kit descarta: a trava é a da parcela). A ASSINATURA não é tratável
-- aqui: o `process-outbox` do Supply envia sem HMAC e o recebedor recusa (401)
-- até o Supply assinar/migrar para o kit.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- 1. Parcela pedida pelo Supply ⇄ conta a pagar ---------------------------------
CREATE TABLE IF NOT EXISTS public.pagamento_solicitado_parcelas (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_id                uuid NOT NULL REFERENCES public.evento_inbox (evento_id),
  origem                   text NOT NULL,
  supply_pedido_compra_id  uuid NOT NULL,
  compra_numero            text,
  parcela                  smallint NOT NULL CHECK (parcela BETWEEN 1 AND 12),
  total_parcelas           smallint NOT NULL CHECK (total_parcelas BETWEEN 1 AND 12),
  parcela_chave            text NOT NULL,
  supply_pagamento_id      uuid,
  gatilho                  text NOT NULL
    CHECK (gatilho IN ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada')),
  liberacao_status         text NOT NULL
    CHECK (liberacao_status IN ('liberada', 'aguardando_gatilho')),
  liberada_em              timestamptz,
  liberada_por_evento_id   uuid,
  percentual               numeric(5,2),
  valor_solicitado         numeric(14,2) NOT NULL CHECK (valor_solicitado > 0),
  credito_abatido          numeric(14,2) NOT NULL DEFAULT 0 CHECK (credito_abatido >= 0),
  conta_pagar_id           uuid NOT NULL UNIQUE REFERENCES public.contas_pagar (id),
  empresa_id               uuid NOT NULL REFERENCES public.empresas (id),
  fornecedor_id            uuid NOT NULL REFERENCES public.fornecedores (id),
  -- Usuário do Supply que pediu (outro projeto: não é FK). Quem pede não aprova.
  solicitante_id           uuid,
  prioridade               text CHECK (prioridade IN ('urgente', 'diaria')),
  pendencias               text[] NOT NULL DEFAULT '{}',
  criado_em                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pagamento_solicitado_parcela_unica UNIQUE (supply_pedido_compra_id, parcela),
  CONSTRAINT pagamento_solicitado_parcela_chave_unica UNIQUE (parcela_chave),
  CONSTRAINT pagamento_solicitado_liberacao_coerente
    CHECK ((liberacao_status = 'liberada') = (liberada_em IS NOT NULL))
);

COMMENT ON TABLE public.pagamento_solicitado_parcelas IS
  'RB-009: cada parcela de um pagamento.solicitado do Supply e a conta a pagar criada para ela. '
  'Única por (OC, parcela): o mesmo pedido reenviado nunca cria outra conta.';

CREATE INDEX IF NOT EXISTS pagamento_solicitado_parcelas_evento_idx
  ON public.pagamento_solicitado_parcelas (evento_id);
CREATE INDEX IF NOT EXISTS pagamento_solicitado_parcelas_empresa_idx
  ON public.pagamento_solicitado_parcelas (empresa_id);
CREATE INDEX IF NOT EXISTS pagamento_solicitado_parcelas_fornecedor_idx
  ON public.pagamento_solicitado_parcelas (fornecedor_id);
CREATE INDEX IF NOT EXISTS pagamento_solicitado_parcelas_aguardando_idx
  ON public.pagamento_solicitado_parcelas (supply_pedido_compra_id, gatilho)
  WHERE liberacao_status = 'aguardando_gatilho';

-- 2. Crédito do fornecedor (B7) ----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fornecedor_creditos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     uuid NOT NULL REFERENCES public.empresas (id),
  fornecedor_id  uuid NOT NULL REFERENCES public.fornecedores (id),
  origem         text NOT NULL DEFAULT 'devolucao' CHECK (origem IN ('devolucao', 'acordo', 'manual')),
  -- Ex.: id da devolução no Supply. Única quando informada (não duplica o crédito).
  referencia     text UNIQUE,
  valor          numeric(14,2) NOT NULL CHECK (valor > 0),
  saldo          numeric(14,2) NOT NULL CHECK (saldo >= 0),
  status         text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'esgotado', 'cancelado')),
  descricao      text,
  criado_por     uuid DEFAULT auth.uid(),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fornecedor_creditos_saldo_ate_valor CHECK (saldo <= valor)
);

COMMENT ON TABLE public.fornecedor_creditos IS
  'Saldo a favor da Promo com o fornecedor (devolução aceita). Abatido nas próximas parcelas '
  'pedidas pelo Supply para o mesmo fornecedor e a mesma empresa pagadora (RB-009).';

CREATE INDEX IF NOT EXISTS fornecedor_creditos_disponivel_idx
  ON public.fornecedor_creditos (fornecedor_id, empresa_id, criado_em)
  WHERE status = 'ativo' AND saldo > 0;
CREATE INDEX IF NOT EXISTS fornecedor_creditos_empresa_idx ON public.fornecedor_creditos (empresa_id);

CREATE TABLE IF NOT EXISTS public.fornecedor_credito_usos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  credito_id     uuid NOT NULL REFERENCES public.fornecedor_creditos (id),
  empresa_id     uuid NOT NULL REFERENCES public.empresas (id),
  conta_pagar_id uuid NOT NULL REFERENCES public.contas_pagar (id),
  valor          numeric(14,2) NOT NULL CHECK (valor > 0),
  usado_em       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fornecedor_credito_usos_credito_idx ON public.fornecedor_credito_usos (credito_id);
CREATE INDEX IF NOT EXISTS fornecedor_credito_usos_conta_idx ON public.fornecedor_credito_usos (conta_pagar_id);
CREATE INDEX IF NOT EXISTS fornecedor_credito_usos_empresa_idx ON public.fornecedor_credito_usos (empresa_id);

-- 3. Evento recebido que não pôde ser processado (dado incompleto, empresa
--    desconhecida...). O evento continua no evento_inbox; nada é apagado.
CREATE TABLE IF NOT EXISTS public.evento_inbox_erros (
  evento_id    uuid PRIMARY KEY REFERENCES public.evento_inbox (evento_id),
  tipo         text NOT NULL,
  erro         text NOT NULL,
  tentativas   int NOT NULL DEFAULT 1,
  primeiro_em  timestamptz NOT NULL DEFAULT now(),
  ultimo_em    timestamptz NOT NULL DEFAULT now(),
  resolvido_em timestamptz
);

-- 4. GRANT + RLS + policy -----------------------------------------------------------
ALTER TABLE public.pagamento_solicitado_parcelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fornecedor_creditos          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fornecedor_credito_usos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evento_inbox_erros           ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.pagamento_solicitado_parcelas, public.fornecedor_creditos,
  public.fornecedor_credito_usos, public.evento_inbox_erros FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pagamento_solicitado_parcelas, public.fornecedor_creditos,
  public.fornecedor_credito_usos, public.evento_inbox_erros TO service_role;
-- O app só lê as parcelas, créditos e usos; só cadastra crédito (saldo = valor).
-- Abatimento e parcelas são da função (SECURITY DEFINER). Erros: só service_role.
GRANT SELECT ON public.pagamento_solicitado_parcelas, public.fornecedor_creditos,
  public.fornecedor_credito_usos TO authenticated;
GRANT INSERT ON public.fornecedor_creditos TO authenticated;

DROP POLICY IF EXISTS pagamento_solicitado_parcelas_select ON public.pagamento_solicitado_parcelas;
CREATE POLICY pagamento_solicitado_parcelas_select ON public.pagamento_solicitado_parcelas
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
    AND public.empresa_acessivel(empresa_id)
  );

DROP POLICY IF EXISTS fornecedor_creditos_select ON public.fornecedor_creditos;
CREATE POLICY fornecedor_creditos_select ON public.fornecedor_creditos
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
    AND public.empresa_acessivel(empresa_id)
  );

DROP POLICY IF EXISTS fornecedor_creditos_insert ON public.fornecedor_creditos;
CREATE POLICY fornecedor_creditos_insert ON public.fornecedor_creditos
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
    AND public.empresa_acessivel(empresa_id)
    AND saldo = valor
    AND status = 'ativo'
    AND criado_por = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS fornecedor_credito_usos_select ON public.fornecedor_credito_usos;
CREATE POLICY fornecedor_credito_usos_select ON public.fornecedor_credito_usos
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
    AND public.empresa_acessivel(empresa_id)
  );
-- evento_inbox_erros: sem policy = nenhuma linha para anon/authenticated.

-- 5. Liberação das parcelas por evento ----------------------------------------------
-- Tipo do evento → gatilho que ele cumpre. `triagem.ok` é o nome do plano
-- (RB-123); `triagem.aprovada` o do DD-48: os dois liberam o saldo do fabricado.
CREATE OR REPLACE FUNCTION private.gatilho_do_evento(p_tipo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE p_tipo
    WHEN 'triagem.aprovada'      THEN 'triagem_aprovada'
    WHEN 'triagem.ok'            THEN 'triagem_aprovada'
    WHEN 'recebimento.conferido' THEN 'recebimento_conferido'
    WHEN 'coleta.liberada'       THEN 'coleta_liberada'
  END
$fn$;

-- OC do evento: ids universais do kit primeiro, depois o formato do Supply.
CREATE OR REPLACE FUNCTION private.oc_do_evento(p_ids jsonb, p_dados jsonb)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
DECLARE
  v text := COALESCE(
    p_ids ->> 'supply_pedido_compra_id',
    p_dados #>> '{compra,id}',
    p_dados ->> 'supply_pedido_compra_id',
    p_dados ->> 'pedido_compra_id'
  );
BEGIN
  IF v IS NULL OR v !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN v::uuid;
END
$fn$;

CREATE OR REPLACE FUNCTION private.liberar_parcelas(p_evento_id uuid, p_oc uuid, p_gatilho text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  r record;
  n integer := 0;
BEGIN
  FOR r IN
    UPDATE public.pagamento_solicitado_parcelas p
       SET liberacao_status = 'liberada', liberada_em = now(), liberada_por_evento_id = p_evento_id
     WHERE p.supply_pedido_compra_id = p_oc
       AND p.gatilho = p_gatilho
       AND p.liberacao_status = 'aguardando_gatilho'
    RETURNING p.*
  LOOP
    n := n + 1;
    UPDATE public.contas_pagar c
       SET tags = array_remove(COALESCE(c.tags, '{}'), 'aguardando_' || r.gatilho),
           metadata = COALESCE(c.metadata, '{}'::jsonb)
                      || jsonb_build_object('liberacao', 'liberada', 'liberada_em', now(),
                                            'liberada_por_evento_id', p_evento_id)
     WHERE c.id = r.conta_pagar_id;
    PERFORM public.eventos_publicar(
      'conta_pagar.liberada', 'finance',
      jsonb_build_object('conta_pagar_id', r.conta_pagar_id, 'parcela', r.parcela,
                         'gatilho', r.gatilho, 'empresa_id', r.empresa_id,
                         'fornecedor_id', r.fornecedor_id),
      jsonb_build_object('supply_pedido_compra_id', r.supply_pedido_compra_id::text),
      'conta_pagar.liberada:' || r.parcela_chave
    );
  END LOOP;
  RETURN n;
END
$fn$;

-- 6. pagamento.solicitado → contas a pagar -----------------------------------------
CREATE OR REPLACE FUNCTION private.processar_pagamento_solicitado(
  p_evento_id uuid,
  p_origem text,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_oc            uuid := private.oc_do_evento(p_ids, p_dados);
  v_compra        jsonb := p_dados -> 'compra';
  v_fav           jsonb := p_dados -> 'favorecido';
  v_emp           jsonb := p_dados -> 'empresa_pagadora';
  v_parcelas      jsonb := p_dados -> 'parcelas';
  v_numero        text := NULLIF(btrim(v_compra ->> 'numero'), '');
  v_total         numeric;
  v_cnpj_forn     text := regexp_replace(COALESCE(v_fav ->> 'cnpj', ''), '\D', '', 'g');
  v_cnpj_emp      text := regexp_replace(COALESCE(v_emp ->> 'cnpj', ''), '\D', '', 'g');
  v_razao         text := NULLIF(btrim(v_fav ->> 'razao_social'), '');
  v_forma         text := NULLIF(btrim(p_dados ->> 'forma_pagamento'), '');
  v_banco         text := NULLIF(btrim(p_dados ->> 'banco_pagador'), '');
  v_prioridade    text := NULLIF(btrim(p_dados ->> 'prioridade'), '');
  v_solicitante   uuid;
  v_empresa_id    uuid;
  v_fornecedor_id uuid;
  v_cc_id         uuid;
  v_n             integer;
  v_soma          numeric := 0;
  v_item          jsonb;
  v_k             integer;
  v_valor         numeric;
  v_gatilho       text;
  v_liberada      boolean;
  v_venc          date;
  v_pend_base     text[] := '{}';
  v_pend          text[];
  v_conta_id      uuid;
  v_abatido       numeric;
  v_resto         numeric;
  v_cred          record;
  v_uso           numeric;
  v_usos          jsonb;
  v_criadas       integer := 0;
  v_ja_existiam   integer := 0;
  v_chave_pix_ok  boolean;
  v_distintas     integer;
  v_min           integer;
  v_max           integer;
  v_residuo       numeric;
  v_evento_liberador uuid;
BEGIN
  -- Checagem de dados completos: o que falta aqui recusa o evento inteiro.
  IF v_oc IS NULL THEN
    RAISE EXCEPTION 'pagamento.solicitado sem a OC (dados.compra.id / ids.supply_pedido_compra_id)';
  END IF;
  IF jsonb_typeof(v_parcelas) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem a lista de parcelas', v_oc;
  END IF;
  v_n := jsonb_array_length(v_parcelas);
  IF v_n < 1 OR v_n > 12 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % com % parcelas (aceito: 1 a 12)', v_oc, v_n;
  END IF;
  BEGIN
    v_total := (v_compra ->> 'valor_total')::numeric;
  EXCEPTION WHEN others THEN
    v_total := NULL;
  END;
  IF v_total IS NULL OR v_total <= 0 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem valor total', v_oc;
  END IF;
  IF length(v_cnpj_forn) <> 14 OR v_razao IS NULL THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem favorecido completo (CNPJ e razão social)', v_oc;
  END IF;
  IF length(v_cnpj_emp) <> 14 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem o CNPJ da empresa pagadora', v_oc;
  END IF;
  IF v_prioridade IS NOT NULL AND v_prioridade NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % com prioridade inválida: %', v_oc, v_prioridade;
  END IF;
  IF (p_dados ->> 'solicitante_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_solicitante := (p_dados ->> 'solicitante_id')::uuid;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_parcelas) LOOP
    IF COALESCE(v_item ->> 'gatilho', '') NOT IN
         ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'OC %: gatilho de parcela inválido: %', v_oc, COALESCE(v_item ->> 'gatilho', '(vazio)');
    END IF;
    IF COALESCE(v_item ->> 'parcela', '') !~ '^[0-9]{1,2}$'
       OR COALESCE((v_item ->> 'valor')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'OC %: parcela sem número ou sem valor positivo', v_oc;
    END IF;
    v_soma := v_soma + (v_item ->> 'valor')::numeric;
  END LOOP;
  SELECT count(DISTINCT (value ->> 'parcela')::int),
         min((value ->> 'parcela')::int),
         max((value ->> 'parcela')::int)
    INTO v_distintas, v_min, v_max
    FROM jsonb_array_elements(v_parcelas);
  IF v_distintas <> v_n THEN
    RAISE EXCEPTION 'OC %: número de parcela repetido', v_oc;
  END IF;
  -- Numeração obrigatoriamente 1..N: com buraco (ex.: só a parcela 2) a conta
  -- nasceria "parcela 2/1" e o total de parcelas ficaria errado.
  IF v_min <> 1 OR v_max <> v_n THEN
    RAISE EXCEPTION 'OC %: numeração de parcelas deve ser contígua de 1 a % (recebido: % a %)',
      v_oc, v_n, v_min, v_max;
  END IF;
  -- Soma divergente recusa. Resíduo de arredondamento de até 1 centavo é
  -- aceito (o percentual vem do Supply), mas fica registrado na conta em
  -- metadata.residuo_centavos: nada é absorvido em silêncio.
  v_residuo := round(v_soma - v_total, 2);
  IF abs(v_residuo) > 0.01 THEN
    RAISE EXCEPTION 'OC %: parcelas somam % e a compra vale %', v_oc, v_soma, v_total;
  END IF;

  -- Empresa pagadora (B6): pelo CNPJ; desconhecida recusa (pagar pela empresa
  -- errada é problema fiscal; nada de "empresa padrão").
  SELECT e.id INTO v_empresa_id
    FROM public.empresas e
   WHERE regexp_replace(COALESCE(e.cnpj, ''), '\D', '', 'g') = v_cnpj_emp
   ORDER BY e.ativo DESC, e.created_at
   LIMIT 1;
  IF v_empresa_id IS NULL THEN
    RAISE EXCEPTION 'OC %: empresa pagadora com CNPJ % não está cadastrada no Finance', v_oc, v_cnpj_emp;
  END IF;

  -- Serializa os pedidos da mesma OC (dois eventos ao mesmo tempo).
  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));

  -- Favorecido por referência ao cadastro: fornecedor do Finance pelo CNPJ (da
  -- empresa pagadora ou sem empresa); ausente → cadastrado aqui, sem chave PIX
  -- (a chave só vale depois de validada, PR #772).
  --
  -- `fornecedores.cnpj` é UNIQUE global: dois pedidos de OCs diferentes com o
  -- mesmo CNPJ ainda não cadastrado colidiriam no INSERT (o perdedor perderia o
  -- evento inteiro). Trava pelo CNPJ normalizado serializa o cadastro — a
  -- consulta logo abaixo, já com a trava, enxerga a linha gravada pelo outro.
  PERFORM pg_advisory_xact_lock(hashtextextended('fornecedor.cnpj:' || v_cnpj_forn, 0));
  SELECT f.id INTO v_fornecedor_id
    FROM public.fornecedores f
   WHERE regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g') = v_cnpj_forn
     AND (f.empresa_id = v_empresa_id OR f.empresa_id IS NULL)
   ORDER BY (f.empresa_id = v_empresa_id) DESC NULLS LAST, f.ativo DESC, f.created_at
   LIMIT 1;
  IF v_fornecedor_id IS NULL THEN
    INSERT INTO public.fornecedores (razao_social, cnpj, empresa_id, ativo, observacoes)
    VALUES (left(v_razao, 255), v_cnpj_forn, v_empresa_id, true,
            'Cadastrado pelo pedido de pagamento do Promo Supply (RB-009). Chave PIX ainda não validada.')
    RETURNING id INTO v_fornecedor_id;
    v_pend_base := v_pend_base || 'fornecedor_cadastrado_pelo_pedido'::text;
  END IF;

  IF p_dados #>> '{centro_custo,code}' IS NOT NULL THEN
    SELECT c.id INTO v_cc_id
      FROM public.centros_custo c
     WHERE c.empresa_id = v_empresa_id AND c.codigo = p_dados #>> '{centro_custo,code}'
       AND COALESCE(c.ativo, true)
     LIMIT 1;
    IF v_cc_id IS NULL THEN
      v_pend_base := v_pend_base || 'centro_custo_sem_correspondencia'::text;
    END IF;
  END IF;

  IF v_banco IS NULL THEN
    v_pend_base := v_pend_base || 'banco_pagador_ausente'::text;
  END IF;
  IF COALESCE(v_forma, 'pix') = 'pix' THEN
    v_chave_pix_ok := false;
    IF to_regclass('public.fornecedor_chaves_pix') IS NOT NULL THEN
      EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.fornecedor_chaves_pix k
                               WHERE k.fornecedor_id = $1 AND k.status = ''validada'')'
         INTO v_chave_pix_ok USING v_fornecedor_id;
    END IF;
    IF NOT v_chave_pix_ok THEN
      v_pend_base := v_pend_base || 'chave_pix_validada_ausente'::text;
    END IF;
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(v_parcelas) ORDER BY (value ->> 'parcela')::int
  LOOP
    v_k := (v_item ->> 'parcela')::int;
    v_valor := round((v_item ->> 'valor')::numeric, 2);
    v_gatilho := v_item ->> 'gatilho';
    v_venc := COALESCE(NULLIF(v_item ->> 'vencimento', '')::date, CURRENT_DATE);

    IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
                WHERE p.supply_pedido_compra_id = v_oc AND p.parcela = v_k) THEN
      v_ja_existiam := v_ja_existiam + 1;   -- nunca duas contas para a mesma parcela
      CONTINUE;
    END IF;

    -- Liberada: entrada sempre; as outras se o evento do gatilho já chegou.
    -- Guarda o evento que liberou: a parcela nasce 'liberada' e o
    -- `liberar_parcelas` não volta nela (só mexe em 'aguardando_gatilho'), então
    -- sem isso a trilha de auditoria da liberação ficaria vazia para sempre.
    v_evento_liberador := NULL;
    IF v_gatilho <> 'entrada' THEN
      SELECT i.evento_id INTO v_evento_liberador
        FROM public.evento_inbox i
       WHERE private.gatilho_do_evento(i.tipo) = v_gatilho
         AND private.oc_do_evento(i.ids, i.dados) = v_oc
       ORDER BY i.recebido_em
       LIMIT 1;
    END IF;
    v_liberada := v_gatilho = 'entrada' OR v_evento_liberador IS NOT NULL;
    v_pend := v_pend_base;
    v_conta_id := gen_random_uuid();

    -- Crédito do fornecedor (B7): FIFO, mesma empresa pagadora. Calculado antes
    -- de gravar a conta: ela já nasce com o valor a pagar (sem UPDATE depois).
    v_abatido := 0;
    v_resto := v_valor;
    v_usos := '[]'::jsonb;
    FOR v_cred IN
      SELECT c.id, c.saldo FROM public.fornecedor_creditos c
       WHERE c.fornecedor_id = v_fornecedor_id AND c.empresa_id = v_empresa_id
         AND c.status = 'ativo' AND c.saldo > 0
       ORDER BY c.criado_em, c.id
       FOR UPDATE
    LOOP
      EXIT WHEN v_resto <= 0;
      v_uso := least(v_cred.saldo, v_resto);
      UPDATE public.fornecedor_creditos
         SET saldo = saldo - v_uso,
             status = CASE WHEN saldo - v_uso = 0 THEN 'esgotado' ELSE status END
       WHERE id = v_cred.id;
      v_usos := v_usos || jsonb_build_object('credito_id', v_cred.id, 'valor', v_uso);
      v_abatido := v_abatido + v_uso;
      v_resto := v_resto - v_uso;
    END LOOP;
    IF v_resto = 0 THEN
      v_pend := '{}';    -- quitada pelo crédito: nada a pagar, nada pendente
    END IF;

    INSERT INTO public.contas_pagar (
      id, descricao, valor, data_vencimento, status, valor_pago, data_pagamento,
      fornecedor_id, fornecedor_nome, empresa_id, centro_custo_id, forma_pagamento,
      numero_documento, observacoes, parcela_atual, total_parcelas, tags, metadata
    ) VALUES (
      v_conta_id,
      left(format('OC %s — parcela %s/%s — %s', COALESCE(v_numero, v_oc::text), v_k, v_n, v_razao), 255),
      v_resto, v_venc,
      -- Quitada pelo crédito: só registro (status pago, nada pago em dinheiro).
      CASE WHEN v_resto = 0 THEN 'pago' ELSE 'pendente' END,
      CASE WHEN v_resto = 0 THEN 0 END,
      CASE WHEN v_resto = 0 THEN CURRENT_DATE END,
      v_fornecedor_id, left(v_razao, 255), v_empresa_id, v_cc_id,
      CASE WHEN v_resto = 0 THEN 'credito_fornecedor' ELSE v_forma END,
      format('OC %s/%s', COALESCE(v_numero, v_oc::text), v_k),
      format('Pedido de pagamento do Promo Supply. Gatilho: %s.', v_gatilho)
        || CASE WHEN v_abatido > 0
                THEN format(' Crédito do fornecedor abatido: R$ %s (parcela pedida: R$ %s).', v_abatido, v_valor)
                ELSE '' END,
      v_k, v_n,
      CASE WHEN v_liberada OR v_resto = 0 THEN ARRAY['supply'] ELSE ARRAY['supply', 'aguardando_' || v_gatilho] END,
      jsonb_strip_nulls(jsonb_build_object(
        'origem', 'promo_supply', 'evento_id', p_evento_id,
        'supply_pedido_compra_id', v_oc, 'compra_numero', v_numero,
        'parcela', v_k, 'total_parcelas', v_n, 'gatilho', v_gatilho,
        'liberacao', CASE WHEN v_liberada THEN 'liberada' ELSE 'aguardando_gatilho' END,
        'supply_pagamento_id', v_item ->> 'pagamento_id',
        'solicitante_supply_id', v_solicitante, 'prioridade', v_prioridade,
        'banco_pagador', v_banco, 'centro_custo_supply', p_dados -> 'centro_custo',
        'valor_solicitado', v_valor,
        'credito_abatido', NULLIF(v_abatido, 0),
        'liberada_por_evento_id', v_evento_liberador,
        'residuo_centavos', NULLIF(v_residuo, 0),
        'pendencias', CASE WHEN cardinality(v_pend) > 0 THEN to_jsonb(v_pend) END
      ))
    );

    INSERT INTO public.fornecedor_credito_usos (credito_id, empresa_id, conta_pagar_id, valor)
    SELECT (u ->> 'credito_id')::uuid, v_empresa_id, v_conta_id, (u ->> 'valor')::numeric
      FROM jsonb_array_elements(v_usos) u;

    INSERT INTO public.pagamento_solicitado_parcelas (
      evento_id, origem, supply_pedido_compra_id, compra_numero, parcela, total_parcelas,
      parcela_chave, supply_pagamento_id, gatilho, liberacao_status, liberada_em,
      liberada_por_evento_id,
      percentual, valor_solicitado, credito_abatido, conta_pagar_id, empresa_id,
      fornecedor_id, solicitante_id, prioridade, pendencias
    ) VALUES (
      p_evento_id, COALESCE(p_origem, 'promo_supply'), v_oc, v_numero, v_k, v_n,
      COALESCE(NULLIF(v_item ->> 'idempotency_key', ''), v_oc::text || ':' || v_k::text),
      CASE WHEN (v_item ->> 'pagamento_id') ~* '^[0-9a-f-]{36}$' THEN (v_item ->> 'pagamento_id')::uuid END,
      v_gatilho,
      CASE WHEN v_liberada THEN 'liberada' ELSE 'aguardando_gatilho' END,
      CASE WHEN v_liberada THEN now() END,
      v_evento_liberador,
      NULLIF(v_item ->> 'percentual', '')::numeric, v_valor, v_abatido, v_conta_id, v_empresa_id,
      v_fornecedor_id, v_solicitante, v_prioridade, v_pend
    );

    -- Gancho do RB-024 (tarefa "Pagar fornecedor"): sem destino, fica na outbox.
    PERFORM public.eventos_publicar(
      'conta_pagar.criada', 'finance',
      jsonb_build_object('conta_pagar_id', v_conta_id, 'parcela', v_k, 'total_parcelas', v_n,
                         'gatilho', v_gatilho, 'liberada', v_liberada, 'valor', v_resto,
                         'credito_abatido', v_abatido, 'empresa_id', v_empresa_id,
                         'fornecedor_id', v_fornecedor_id, 'prioridade', v_prioridade,
                         'solicitante_supply_id', v_solicitante, 'pendencias', to_jsonb(v_pend)),
      jsonb_build_object('supply_pedido_compra_id', v_oc::text),
      'conta_pagar.criada:' || v_oc::text || ':' || v_k::text
    );
    v_criadas := v_criadas + 1;
  END LOOP;

  RETURN jsonb_build_object('oc', v_oc, 'criadas', v_criadas, 'ja_existiam', v_ja_existiam);
END
$fn$;

-- 7. Despacho por tipo (gatilho no evento_inbox do kit) ----------------------------
CREATE OR REPLACE FUNCTION private.processar_evento_recebido(p_evento_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  e public.evento_inbox%ROWTYPE;
  v_gatilho text;
  v_oc uuid;
BEGIN
  SELECT * INTO e FROM public.evento_inbox WHERE evento_id = p_evento_id;
  IF NOT FOUND OR e.processado_em IS NOT NULL THEN
    RETURN false;
  END IF;
  v_gatilho := private.gatilho_do_evento(e.tipo);
  IF e.tipo <> 'pagamento.solicitado' AND v_gatilho IS NULL THEN
    RETURN false;                                     -- tipo que o Finance ainda não trata
  END IF;

  BEGIN
    IF e.tipo = 'pagamento.solicitado' THEN
      IF COALESCE(e.origem, '') NOT IN ('supply', 'promo_supply') THEN
        RAISE EXCEPTION 'pagamento.solicitado de origem não aceita: %', COALESCE(e.origem, '(vazia)');
      END IF;
      PERFORM private.processar_pagamento_solicitado(e.evento_id, e.origem, e.ids, e.dados);
    ELSE
      v_oc := private.oc_do_evento(e.ids, e.dados);
      IF v_oc IS NULL THEN
        RAISE EXCEPTION '% sem a OC (ids.supply_pedido_compra_id / dados.compra.id)', e.tipo;
      END IF;
      -- Mesma trava por OC da criação das parcelas: sem ela, um gatilho que
      -- confirma depois do EXISTS do pagamento mas antes do INSERT da parcela
      -- liberava zero linhas e a parcela ficava presa para sempre (o evento fica
      -- marcado como processado e nunca volta).
      PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
      -- Parcela ainda não criada: a criação consulta este evento no evento_inbox.
      PERFORM private.liberar_parcelas(e.evento_id, v_oc, v_gatilho);
    END IF;

    UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = e.evento_id;
    UPDATE public.evento_inbox_erros SET resolvido_em = now()
     WHERE evento_id = e.evento_id AND resolvido_em IS NULL;
    RETURN true;
  EXCEPTION WHEN others THEN
    -- Tudo do bloco foi desfeito; o evento fica guardado e a falha registrada.
    INSERT INTO public.evento_inbox_erros (evento_id, tipo, erro)
    VALUES (e.evento_id, e.tipo, left(SQLERRM, 2000))
    ON CONFLICT (evento_id) DO UPDATE
      SET erro = EXCLUDED.erro, tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(), resolvido_em = NULL;
    RETURN false;
  END;
END
$fn$;

CREATE OR REPLACE FUNCTION private.evento_inbox_ao_receber()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM private.processar_evento_recebido(NEW.evento_id);
  RETURN NULL;
END
$fn$;

DROP TRIGGER IF EXISTS trg_evento_inbox_processar ON public.evento_inbox;
CREATE TRIGGER trg_evento_inbox_processar
  AFTER INSERT ON public.evento_inbox
  FOR EACH ROW EXECUTE FUNCTION private.evento_inbox_ao_receber();

-- Reprocessar depois de corrigir o cadastro (ex.: empresa pagadora). Só service_role.
CREATE OR REPLACE FUNCTION public.reprocessar_evento_recebido(p_evento_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT private.processar_evento_recebido(p_evento_id)
$fn$;

-- 8. Parcela não liberada não vira "pago" (DD-48, RN-34) ----------------------------
CREATE OR REPLACE FUNCTION private.contas_pagar_exige_parcela_liberada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_gatilho text;
BEGIN
  IF NOT (
       (NEW.status IN ('pago', 'parcial') AND OLD.status IS DISTINCT FROM NEW.status)
    OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0)
  ) THEN
    RETURN NEW;
  END IF;
  SELECT p.gatilho INTO v_gatilho
    FROM public.pagamento_solicitado_parcelas p
   WHERE p.conta_pagar_id = NEW.id AND p.liberacao_status <> 'liberada';
  IF FOUND THEN
    RAISE EXCEPTION 'Parcela aguardando o gatilho "%": ainda não pode ser paga', v_gatilho
      USING ERRCODE = '42501',
            HINT = 'Saldo do fabricado só após a triagem aprovada; liso após o recebimento conferido; gravação externa após a coleta liberada.';
  END IF;
  RETURN NEW;
END
$fn$;

DROP TRIGGER IF EXISTS trg_contas_pagar_parcela_liberada ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_parcela_liberada
  BEFORE UPDATE OF status, valor_pago ON public.contas_pagar
  FOR EACH ROW
  WHEN (OLD.status::text IS DISTINCT FROM NEW.status::text OR OLD.valor_pago IS DISTINCT FROM NEW.valor_pago)
  EXECUTE FUNCTION private.contas_pagar_exige_parcela_liberada();

-- 9. Privilégios das funções ---------------------------------------------------------
REVOKE ALL ON FUNCTION private.gatilho_do_evento(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.oc_do_evento(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.liberar_parcelas(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.processar_pagamento_solicitado(uuid, text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.processar_evento_recebido(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.evento_inbox_ao_receber() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.contas_pagar_exige_parcela_liberada() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reprocessar_evento_recebido(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reprocessar_evento_recebido(uuid) TO service_role;
