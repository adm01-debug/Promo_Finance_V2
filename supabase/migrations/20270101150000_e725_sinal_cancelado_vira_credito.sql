-- =============================================================================
-- E725: sinal de pedido cancelado DEPOIS da compra vira crédito do cliente
-- =============================================================================
-- Regras do dono (DOMINIO):
--   * 27/12/2026, lista 3, item 10: "cancelar depois que o material foi comprado:
--     só com aprovação da direção, e o sinal vira crédito" (RESPOSTAS-DO-DONO.md
--     l.354). Mesma regra em 02-JORNADA.md l.921 e 06-REGRAS-E-DECISOES.md l.318
--     (RN-11 / trava C3: vira nota de crédito, não estorno).
--   * Antes da compra o sinal é DEVOLVIDO, não vira crédito. Quem devolve é
--     `registrar_devolucao_sinal` (20261228100000). O que separa os dois casos é
--     `compra.criada` / `compra.emitida` no Supply (02-JORNADA.md l.922, trava-C1).
--   * O próximo pedido abate o crédito UMA vez só; há um único crédito por sinal
--     de origem (ordem E725).
--
-- Como funciona:
--   * o crédito nasce na MESMA transação do cancelamento, ligado ao cliente e ao
--     pedido de origem, pela função `abrir_credito_de_sinal_cancelado`;
--   * unicidade no banco por título de origem (`conta_receber_id`) — checagem só
--     de tela não basta; cancelar duas vezes, ou duas conexões ao mesmo tempo,
--     continua dando um crédito;
--   * o abatimento (`abater_credito_no_pedido`) trava os créditos do cliente
--     (`FOR UPDATE`) antes de ler o saldo, grava quanto foi usado, em que pedido e
--     a sobra — repetir a chamada devolve o mesmo resultado sem abater de novo;
--   * o crédito nunca fica negativo e nunca abate mais do que o valor do pedido.
--
-- LACUNAS (a ordem manda registrar, não escolher por conta própria):
--   1. Vencimento do crédito: não definido no DOMINIO nem em dinheiro.md.
--   2. Cancelamento do pedido que usou o crédito: não definido.
--   3. Se o abatimento precisa de aprovação do Financeiro: não definido; hoje
--      vale o mesmo papel de quem registra devolução (admin/financeiro).
--   4. Crédito retroativo de cancelamentos antigos: NÃO gerado (ordem E725 §6).

-- 1. O crédito --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.creditos_sinal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE RESTRICT,
  cliente_id uuid REFERENCES public.clientes(id) ON DELETE RESTRICT,
  cliente_nome text NOT NULL CHECK (btrim(cliente_nome) <> ''),
  pedido_numero text NOT NULL CHECK (btrim(pedido_numero) <> ''),
  -- Sinal que originou o crédito: um crédito por título, nunca dois.
  conta_receber_id uuid NOT NULL UNIQUE REFERENCES public.contas_receber(id) ON DELETE RESTRICT,
  valor numeric(15,2) NOT NULL CHECK (valor > 0),
  -- Quanto já foi abatido; nunca passa do valor.
  valor_usado numeric(15,2) NOT NULL DEFAULT 0 CHECK (valor_usado >= 0),
  motivo text NOT NULL CHECK (btrim(motivo) <> ''),
  status text NOT NULL DEFAULT 'aberto'
    CHECK (status = ANY (ARRAY['aberto', 'usado', 'anulado']::text[])),
  criado_por uuid,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT creditos_sinal_uso_dentro_do_valor CHECK (valor_usado <= valor),
  CONSTRAINT creditos_sinal_saldo_confere CHECK ((status = 'usado') = (valor_usado = valor))
);
CREATE INDEX IF NOT EXISTS idx_creditos_sinal_cliente ON public.creditos_sinal (empresa_id, cliente_id, status);
CREATE INDEX IF NOT EXISTS idx_creditos_sinal_pedido ON public.creditos_sinal (pedido_numero);
CREATE INDEX IF NOT EXISTS idx_creditos_sinal_cliente_id_fk ON public.creditos_sinal (cliente_id);

COMMENT ON TABLE public.creditos_sinal IS
  'Sinal de pedido cancelado DEPOIS da compra: vira crédito do cliente (regra do dono 27/12, item 10). Um crédito por título de origem.';
COMMENT ON COLUMN public.creditos_sinal.conta_receber_id IS
  'Título que originou o crédito. UNIQUE: cancelar duas vezes não gera dois créditos.';
COMMENT ON COLUMN public.creditos_sinal.valor_usado IS
  'Quanto do crédito já foi abatido em pedidos. Nunca passa do valor (constraint).';

-- Quanto de cada crédito foi em qual pedido: o abatimento é registrado, não deduzido.
CREATE TABLE IF NOT EXISTS public.creditos_sinal_uso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  credito_id uuid NOT NULL REFERENCES public.creditos_sinal(id) ON DELETE RESTRICT,
  pedido_numero text NOT NULL CHECK (btrim(pedido_numero) <> ''),
  -- Chave de repetição enviada por quem abate: a mesma chamada não abate duas vezes.
  chave_idempotencia text NOT NULL CHECK (btrim(chave_idempotencia) <> ''),
  valor_usado numeric(15,2) NOT NULL CHECK (valor_usado > 0),
  valor_pedido numeric(15,2),
  saldo_depois numeric(15,2) NOT NULL CHECK (saldo_depois >= 0),
  criado_por uuid,
  criado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_creditos_sinal_uso_chave
  ON public.creditos_sinal_uso (chave_idempotencia);
-- Um crédito entra no mesmo pedido uma vez só: repetir devolve o mesmo uso.
CREATE UNIQUE INDEX IF NOT EXISTS uq_creditos_sinal_uso_pedido
  ON public.creditos_sinal_uso (credito_id, pedido_numero);
CREATE INDEX IF NOT EXISTS idx_creditos_sinal_uso_credito ON public.creditos_sinal_uso (credito_id);

COMMENT ON TABLE public.creditos_sinal_uso IS
  'Cada abatimento de crédito, ligado ao pedido em que foi usado. Repetir a chamada não abate de novo.';

-- 2. Permissões: mesmo padrão das tabelas financeiras vizinhas (devolucoes_sinal)
ALTER TABLE public.creditos_sinal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creditos_sinal_uso ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.creditos_sinal, public.creditos_sinal_uso
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.creditos_sinal, public.creditos_sinal_uso TO authenticated, service_role;

DROP POLICY IF EXISTS creditos_sinal_leitura_financeiro ON public.creditos_sinal;
CREATE POLICY creditos_sinal_leitura_financeiro ON public.creditos_sinal
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])
    AND public.empresa_acessivel(empresa_id)
  );

DROP POLICY IF EXISTS creditos_sinal_uso_leitura ON public.creditos_sinal_uso;
CREATE POLICY creditos_sinal_uso_leitura ON public.creditos_sinal_uso
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.creditos_sinal c WHERE c.id = credito_id));

-- 3. "Depois da compra": o Supply avisou `compra.criada` / `compra.emitida` ----
CREATE OR REPLACE FUNCTION private.compra_ja_ocorreu(p_pedido_numero text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.evento_inbox e
     WHERE e.tipo IN ('compra.criada', 'compra.emitida')
       AND jsonb_typeof(e.dados) = 'object'
       AND btrim(COALESCE(e.dados->>'pedido_numero', '')) = btrim(p_pedido_numero)
  );
$fn$;

-- 4. Abrir o crédito (mesma transação do cancelamento) ------------------------
-- p_conta_receber_id: título do sinal recebido do pedido cancelado.
-- p_motivo:           motivo do cancelamento (obrigatório, trava C2 do DOMINIO).
-- Devolve o crédito. Se já existe crédito para este título, devolve o mesmo
-- (cancelar duas vezes continua dando um crédito só).
-- Interna: mesma regra, sem portal. Quem chama já provou o papel:
--   * o gatilho do cancelamento (título que já existe no banco: a checagem de
--     tenant/papel da pública não se aplica quando quem cancela é o servidor,
--     auth.uid() nulo — o crédito fica sem autor e a trilha é a do cancelamento);
--   * a pública, depois de checar papel e tenant.
CREATE OR REPLACE FUNCTION private.abrir_credito_de_sinal_cancelado_interno(
  p_conta_receber_id uuid,
  p_motivo text,
  p_criado_por uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid := p_criado_por;
  v_titulo public.contas_receber%ROWTYPE;
  v_recebido numeric(15,2);
  v_nome text;
  v_existente public.creditos_sinal%ROWTYPE;
  v_credito public.creditos_sinal%ROWTYPE;
BEGIN
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_titulo FROM public.contas_receber
   WHERE id = p_conta_receber_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'titulo_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;

  -- A trava serializa dois cancelamentos simultâneos do mesmo título.
  SELECT * INTO v_titulo FROM public.contas_receber
   WHERE id = v_titulo.id FOR UPDATE;

  SELECT * INTO v_existente FROM public.creditos_sinal
   WHERE conta_receber_id = v_titulo.id;
  IF FOUND THEN
    RETURN jsonb_build_object('credito_id', v_existente.id, 'repetido', true,
                              'valor', v_existente.valor, 'cliente_id', v_existente.cliente_id,
                              'pedido_numero', v_existente.pedido_numero);
  END IF;

  -- Antes da compra o sinal é DEVOLVIDO, não vira crédito (registrar_devolucao_sinal).
  IF NOT private.compra_ja_ocorreu(v_titulo.pedido_numero) THEN
    RAISE EXCEPTION 'cancelamento_antes_da_compra' USING ERRCODE = '23514',
      DETAIL = 'Antes da compra o sinal é devolvido: use a devolução de sinal.';
  END IF;

  v_recebido := CASE WHEN v_titulo.status IN ('pago', 'recebido')
                     THEN COALESCE(NULLIF(v_titulo.valor_recebido, 0), v_titulo.valor)
                     ELSE COALESCE(v_titulo.valor_recebido, 0) END;
  IF v_recebido <= 0 THEN
    RETURN jsonb_build_object('credito_id', null, 'valor', 0, 'repetido', false,
                              'motivo_sem_credito', 'sem_sinal_pago');
  END IF;

  v_nome := COALESCE(
    NULLIF(btrim(v_titulo.cliente_nome), ''),
    (SELECT COALESCE(NULLIF(btrim(c.nome_fantasia), ''), NULLIF(btrim(c.razao_social), ''), c.nome)
       FROM public.clientes c WHERE c.id = v_titulo.cliente_id),
    'Cliente não identificado');

  INSERT INTO public.creditos_sinal
    (empresa_id, cliente_id, cliente_nome, pedido_numero, conta_receber_id, valor, motivo, criado_por)
  VALUES (v_titulo.empresa_id, v_titulo.cliente_id, v_nome, v_titulo.pedido_numero, v_titulo.id,
          v_recebido, left(btrim(p_motivo), 2000), v_uid)
  ON CONFLICT (conta_receber_id) DO NOTHING
  RETURNING * INTO v_credito;

  IF v_credito.id IS NULL THEN
    -- Outra conexão ganhou a corrida: devolve o crédito que existe.
    SELECT * INTO v_credito FROM public.creditos_sinal WHERE conta_receber_id = v_titulo.id;
    RETURN jsonb_build_object('credito_id', v_credito.id, 'repetido', true,
                              'valor', v_credito.valor, 'cliente_id', v_credito.cliente_id,
                              'pedido_numero', v_credito.pedido_numero);
  END IF;

  RETURN jsonb_build_object('credito_id', v_credito.id, 'repetido', false,
                            'valor', v_credito.valor, 'cliente_id', v_credito.cliente_id,
                            'pedido_numero', v_credito.pedido_numero);
END
$fn$;
REVOKE ALL ON FUNCTION private.abrir_credito_de_sinal_cancelado_interno(uuid, text, uuid) FROM PUBLIC, anon, authenticated;

-- Publica: o portal. Checa papel e tenant; a regra é a mesma da interna.
CREATE OR REPLACE FUNCTION public.abrir_credito_de_sinal_cancelado(
  p_conta_receber_id uuid,
  p_motivo text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_titulo public.contas_receber%ROWTYPE;
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_titulo FROM public.contas_receber
   WHERE id = p_conta_receber_id AND deleted_at IS NULL;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_titulo.empresa_id) THEN
    RAISE EXCEPTION 'titulo_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_titulo.status IS DISTINCT FROM 'cancelado' THEN
    RAISE EXCEPTION 'titulo_nao_cancelado' USING ERRCODE = '23514',
      DETAIL = 'O crédito só nasce de título cancelado.';
  END IF;
  RETURN private.abrir_credito_de_sinal_cancelado_interno(p_conta_receber_id, p_motivo, v_uid);
END
$fn$;
REVOKE ALL ON FUNCTION public.abrir_credito_de_sinal_cancelado(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.abrir_credito_de_sinal_cancelado(uuid, text) TO authenticated;


-- 5. Abater o crédito no pedido seguinte --------------------------------------
-- Abate o que houver, sem passar do valor do pedido e sem deixar o crédito
-- negativo. Trava o crédito ANTES de ler o saldo: dois pedidos disputando o mesmo
-- crédito nunca somam mais do que ele.
-- p_chave_idempotencia: repetir a mesma chamada devolve o mesmo uso, sem abater
-- de novo (a tela manda o id da operação).
CREATE OR REPLACE FUNCTION public.abater_credito_no_pedido(
  p_credito_id uuid,
  p_pedido_numero text,
  p_chave_idempotencia text,
  p_valor_pedido numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_credito public.creditos_sinal%ROWTYPE;
  v_uso public.creditos_sinal_uso%ROWTYPE;
  v_limite numeric(15,2);
  v_saldo numeric(15,2);
  v_abate numeric(15,2);
  v_ja_abatido numeric(15,2);
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_pedido_numero, '')) = '' THEN
    RAISE EXCEPTION 'pedido_obrigatorio' USING ERRCODE = '23514';
  END IF;
  IF btrim(COALESCE(p_chave_idempotencia, '')) = '' THEN
    RAISE EXCEPTION 'chave_obrigatoria' USING ERRCODE = '23514',
      DETAIL = 'O abatimento precisa da chave da operação para não abater duas vezes.';
  END IF;
  IF p_valor_pedido IS NULL OR p_valor_pedido <= 0 THEN
    RAISE EXCEPTION 'valor_do_pedido_invalido' USING ERRCODE = '23514',
      DETAIL = 'Sem o valor do pedido o crédito seria consumido inteiro.';
  END IF;

  -- Repetição: a mesma chamada devolve exatamente o que aconteceu na primeira.
  SELECT * INTO v_uso FROM public.creditos_sinal_uso
   WHERE chave_idempotencia = p_chave_idempotencia;
  IF FOUND THEN
    RETURN jsonb_build_object('credito_id', v_uso.credito_id, 'valor_usado', v_uso.valor_usado,
                              'saldo_depois', v_uso.saldo_depois, 'repetido', true);
  END IF;

  -- Trava antes de ler o saldo.
  SELECT * INTO v_credito FROM public.creditos_sinal WHERE id = p_credito_id FOR UPDATE;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_credito.empresa_id) THEN
    RAISE EXCEPTION 'credito_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_credito.status = 'anulado' THEN
    RAISE EXCEPTION 'credito_anulado' USING ERRCODE = '23514';
  END IF;
  IF btrim(v_credito.pedido_numero) = btrim(p_pedido_numero) THEN
    RAISE EXCEPTION 'credito_do_proprio_pedido' USING ERRCODE = '23514',
      DETAIL = 'O crédito nasceu deste pedido cancelado: não se abate nele mesmo.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.contas_receber t
     WHERE t.empresa_id = v_credito.empresa_id
       AND btrim(t.pedido_numero) = btrim(p_pedido_numero)
       AND t.deleted_at IS NULL
       AND t.status <> 'cancelado'
       AND (t.cliente_id = v_credito.cliente_id
            OR (v_credito.cliente_id IS NULL AND btrim(t.cliente_nome) = btrim(v_credito.cliente_nome)))
  ) THEN
    RAISE EXCEPTION 'pedido_de_outro_cliente_ou_inexistente' USING ERRCODE = '23514',
      DETAIL = 'O crédito só abate em pedido ativo da mesma empresa e do mesmo cliente.';
  END IF;

  -- Mesmo crédito no mesmo pedido: já foi usado, devolve o uso existente.
  SELECT * INTO v_uso FROM public.creditos_sinal_uso
   WHERE credito_id = v_credito.id AND pedido_numero = btrim(p_pedido_numero);
  IF FOUND THEN
    RETURN jsonb_build_object('credito_id', v_uso.credito_id, 'valor_usado', v_uso.valor_usado,
                              'saldo_depois', v_uso.saldo_depois, 'repetido', true);
  END IF;

  v_saldo := v_credito.valor - v_credito.valor_usado;
  IF v_saldo <= 0 THEN
    RETURN jsonb_build_object('credito_id', v_credito.id, 'valor_usado', 0,
                              'saldo_depois', v_saldo, 'repetido', false);
  END IF;

  -- Trava por pedido (não só por crédito): dois créditos diferentes no mesmo
  -- pedido nunca somam mais que o valor do pedido.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_credito.empresa_id::text || ':' || btrim(p_pedido_numero), 0));
  SELECT COALESCE(sum(u.valor_usado), 0) INTO v_ja_abatido
    FROM public.creditos_sinal_uso u
    JOIN public.creditos_sinal c ON c.id = u.credito_id
   WHERE c.empresa_id = v_credito.empresa_id
     AND u.pedido_numero = btrim(p_pedido_numero);
  v_limite := LEAST(v_saldo, p_valor_pedido - v_ja_abatido);
  IF v_limite <= 0 THEN
    RETURN jsonb_build_object('credito_id', v_credito.id, 'valor_usado', 0,
                              'saldo_depois', v_saldo, 'repetido', false);
  END IF;

  INSERT INTO public.creditos_sinal_uso
    (credito_id, pedido_numero, chave_idempotencia, valor_usado, valor_pedido, saldo_depois, criado_por)
  VALUES (v_credito.id, btrim(p_pedido_numero), btrim(p_chave_idempotencia), v_limite, p_valor_pedido,
          v_saldo - v_limite, v_uid)
  ON CONFLICT (chave_idempotencia) DO NOTHING
  RETURNING * INTO v_uso;

  IF v_uso.id IS NULL THEN
    -- Outra conexão registrou a mesma chave ao mesmo tempo: vale a dela.
    SELECT * INTO v_uso FROM public.creditos_sinal_uso
     WHERE chave_idempotencia = btrim(p_chave_idempotencia);
    RETURN jsonb_build_object('credito_id', v_uso.credito_id, 'valor_usado', v_uso.valor_usado,
                              'saldo_depois', v_uso.saldo_depois, 'repetido', true);
  END IF;

  UPDATE public.creditos_sinal
     SET valor_usado = v_credito.valor_usado + v_limite,
         status = CASE WHEN v_credito.valor_usado + v_limite >= v_credito.valor THEN 'usado' ELSE 'aberto' END
   WHERE id = v_credito.id;

  RETURN jsonb_build_object('credito_id', v_credito.id, 'valor_usado', v_limite,
                            'saldo_depois', v_saldo - v_limite, 'repetido', false);
END
$fn$;
REVOKE ALL ON FUNCTION public.abater_credito_no_pedido(uuid, text, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.abater_credito_no_pedido(uuid, text, text, numeric) TO authenticated;

-- 6. Cancelamento confirmado dispara o crédito -------------------------------
-- Quem confirma o cancelamento marca o título como 'cancelado' (o Finance já faz
-- isso em Contas a Receber). O gatilho abre o crédito na MESMA transação: falhou
-- o crédito, o cancelamento não grava. Ninguém precisa lembrar de abrir à mão.
CREATE OR REPLACE FUNCTION private.contas_receber_cancelado_vira_credito()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_motivo text;
BEGIN
  IF NEW.status <> 'cancelado' OR OLD.status = 'cancelado' THEN
    RETURN NEW;
  END IF;

  -- Já tem crédito: nada a fazer (o gatilho roda uma vez por cancelamento).
  IF EXISTS (SELECT 1 FROM public.creditos_sinal c WHERE c.conta_receber_id = NEW.id) THEN
    RETURN NEW;
  END IF;

  -- Antes da compra o sinal é devolvido, não vira crédito: fica com a devolução.
  IF NOT private.compra_ja_ocorreu(NEW.pedido_numero) THEN
    RETURN NEW;
  END IF;

  -- Motivo do cancelamento é obrigatório (trava C2). Sem motivo, não cancela.
  v_motivo := COALESCE(
    NULLIF(btrim(COALESCE(NEW.metadata->>'motivo_cancelamento', '')), ''),
    NULLIF(btrim(COALESCE(pg_catalog.current_setting('app.motivo_cancelamento', true), '')), ''));
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514',
      DETAIL = 'Cancelar pedido já comprado exige motivo: com ele o sinal vira crédito do cliente.';
  END IF;

  -- auth.uid() é nulo quando quem cancela é o servidor: o crédito fica sem autor,
  -- e a trilha é a do cancelamento.
  PERFORM private.abrir_credito_de_sinal_cancelado_interno(NEW.id, v_motivo, auth.uid());
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION private.contas_receber_cancelado_vira_credito() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_receber_cancelado_vira_credito ON public.contas_receber;
CREATE TRIGGER trg_contas_receber_cancelado_vira_credito
  BEFORE UPDATE OF status ON public.contas_receber
  FOR EACH ROW EXECUTE FUNCTION private.contas_receber_cancelado_vira_credito();
