-- Cancelamento com sinal pago: devolve TUDO, com trilha.
--
-- Decisão do dono (15/12/2026, item 36): o cancelamento gera devolução integral do
-- que o cliente pagou; não desconta gasto e não vira crédito. Substitui a regra
-- antiga (RN-11 / trava C3) de transformar o sinal em nota de crédito.
--
-- Como funciona:
--   * o Financeiro escolhe o título recebido; o BANCO soma tudo o que entrou do
--     mesmo pedido. Ninguém digita valor, então não há como devolver a menos;
--   * nasce uma conta a pagar ao cliente, que segue o pagamento normal (aprovação
--     na alçada e comprovante). Nada é pago automaticamente;
--   * enquanto a devolução existir, essa conta não muda de valor, não recebe
--     desconto, não é cancelada nem apagada;
--   * registro feito por engano é anulado com motivo, antes de pagar. Nada é excluído.

CREATE TABLE IF NOT EXISTS public.devolucoes_sinal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE RESTRICT,
  cliente_id uuid REFERENCES public.clientes(id) ON DELETE RESTRICT,
  cliente_nome text,
  pedido_numero text,
  valor numeric(15,2) NOT NULL CHECK (valor > 0),
  motivo text NOT NULL CHECK (btrim(motivo) <> ''),
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status = ANY (ARRAY['pendente', 'devolvida', 'anulada']::text[])),
  conta_pagar_id uuid NOT NULL UNIQUE REFERENCES public.contas_pagar(id) ON DELETE RESTRICT,
  criado_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  devolvida_em timestamptz
);
CREATE INDEX IF NOT EXISTS idx_devolucoes_sinal_empresa ON public.devolucoes_sinal (empresa_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_devolucoes_sinal_cliente ON public.devolucoes_sinal (cliente_id);

-- Quanto de cada título recebido entrou na devolução.
CREATE TABLE IF NOT EXISTS public.devolucoes_sinal_titulos (
  devolucao_id uuid NOT NULL REFERENCES public.devolucoes_sinal(id) ON DELETE RESTRICT,
  conta_receber_id uuid NOT NULL REFERENCES public.contas_receber(id) ON DELETE RESTRICT,
  valor numeric(15,2) NOT NULL CHECK (valor > 0),
  PRIMARY KEY (devolucao_id, conta_receber_id)
);
CREATE INDEX IF NOT EXISTS idx_devolucoes_sinal_titulos_conta ON public.devolucoes_sinal_titulos (conta_receber_id);

CREATE TABLE IF NOT EXISTS public.devolucoes_sinal_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  devolucao_id uuid NOT NULL REFERENCES public.devolucoes_sinal(id) ON DELETE RESTRICT,
  acao text NOT NULL
    CHECK (acao = ANY (ARRAY['registrada', 'devolvida', 'pagamento_desfeito', 'anulada']::text[])),
  detalhe text,
  usuario_id uuid,
  criado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS idx_devolucoes_sinal_historico_devolucao
  ON public.devolucoes_sinal_historico (devolucao_id, criado_em);

-- Leitura do Financeiro da empresa; escrita só pelas funções abaixo.
ALTER TABLE public.devolucoes_sinal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devolucoes_sinal_titulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devolucoes_sinal_historico ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.devolucoes_sinal, public.devolucoes_sinal_titulos, public.devolucoes_sinal_historico
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.devolucoes_sinal, public.devolucoes_sinal_titulos, public.devolucoes_sinal_historico
  TO authenticated, service_role;

DROP POLICY IF EXISTS devolucoes_sinal_leitura_financeiro ON public.devolucoes_sinal;
CREATE POLICY devolucoes_sinal_leitura_financeiro ON public.devolucoes_sinal
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])
    AND public.empresa_acessivel(empresa_id)
  );
-- As filhas herdam o recorte: a subconsulta passa pela policy da devolução.
DROP POLICY IF EXISTS devolucoes_sinal_titulos_leitura ON public.devolucoes_sinal_titulos;
CREATE POLICY devolucoes_sinal_titulos_leitura ON public.devolucoes_sinal_titulos
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.id = devolucao_id));
DROP POLICY IF EXISTS devolucoes_sinal_historico_leitura ON public.devolucoes_sinal_historico;
CREATE POLICY devolucoes_sinal_historico_leitura ON public.devolucoes_sinal_historico
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.id = devolucao_id));

CREATE OR REPLACE FUNCTION public.registrar_devolucao_sinal(
  p_conta_receber_id uuid,
  p_motivo text,
  p_data_prevista date DEFAULT CURRENT_DATE
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_base public.contas_receber%ROWTYPE;
  v_titulo record;
  v_valores jsonb := '{}'::jsonb;
  v_total numeric(15,2) := 0;
  v_abertos integer;
  v_nome text;
  v_conta uuid;
  v_devolucao uuid;
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_base FROM public.contas_receber
   WHERE id = p_conta_receber_id AND deleted_at IS NULL;
  -- Título inexistente e título de outra empresa respondem igual.
  IF NOT FOUND OR NOT public.empresa_acessivel(v_base.empresa_id) THEN
    RAISE EXCEPTION 'titulo_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;

  -- Todos os títulos do pedido (ou só este, quando não há número de pedido).
  -- FOR UPDATE serializa dois registros simultâneos do mesmo pedido.
  FOR v_titulo IN
    SELECT r.id, r.cliente_id, r.cliente_nome,
           CASE WHEN r.status IN ('pago', 'recebido')
                THEN COALESCE(NULLIF(r.valor_recebido, 0), r.valor)
                ELSE COALESCE(r.valor_recebido, 0) END AS recebido
      FROM public.contas_receber r
     WHERE r.deleted_at IS NULL
       AND r.empresa_id = v_base.empresa_id
       AND (r.id = v_base.id
            OR (NULLIF(btrim(v_base.pedido_numero), '') IS NOT NULL
                AND r.pedido_numero = v_base.pedido_numero))
     ORDER BY r.id
       FOR UPDATE
  LOOP
    IF v_titulo.cliente_id IS DISTINCT FROM v_base.cliente_id
       OR (v_base.cliente_id IS NULL AND v_titulo.cliente_nome IS DISTINCT FROM v_base.cliente_nome) THEN
      RAISE EXCEPTION 'pedido_com_clientes_diferentes' USING ERRCODE = '23514',
        DETAIL = 'Há títulos com este número de pedido em clientes diferentes; corrija antes de devolver.';
    END IF;
    v_titulo.recebido := v_titulo.recebido - COALESCE((
      SELECT sum(t.valor)
        FROM public.devolucoes_sinal_titulos t
        JOIN public.devolucoes_sinal d ON d.id = t.devolucao_id
       WHERE t.conta_receber_id = v_titulo.id AND d.status <> 'anulada'), 0);
    IF v_titulo.recebido > 0 THEN
      v_valores := v_valores || jsonb_build_object(v_titulo.id::text, v_titulo.recebido);
      v_total := v_total + v_titulo.recebido;
    END IF;
  END LOOP;

  IF v_total <= 0 THEN
    RAISE EXCEPTION 'nada_a_devolver' USING ERRCODE = '23514',
      DETAIL = 'O pedido não tem valor recebido que ainda não esteja em devolução.';
  END IF;

  v_nome := COALESCE(
    NULLIF(btrim(v_base.cliente_nome), ''),
    (SELECT COALESCE(NULLIF(btrim(c.nome_fantasia), ''), NULLIF(btrim(c.razao_social), ''), c.nome)
       FROM public.clientes c WHERE c.id = v_base.cliente_id),
    'Cliente não identificado');

  INSERT INTO public.contas_pagar
    (descricao, valor, data_vencimento, data_emissao, status, empresa_id, user_id,
     fornecedor_nome, numero_documento, observacoes)
  VALUES (
    left('Devolução integral do sinal' || COALESCE(' — pedido ' || v_base.pedido_numero, '')
         || ' — ' || v_nome, 255),
    v_total, COALESCE(p_data_prevista, CURRENT_DATE), CURRENT_DATE, 'pendente', v_base.empresa_id, v_uid,
    v_nome, v_base.pedido_numero, 'Cancelamento: ' || left(btrim(p_motivo), 2000))
  RETURNING id INTO v_conta;

  INSERT INTO public.devolucoes_sinal
    (empresa_id, cliente_id, cliente_nome, pedido_numero, valor, motivo, conta_pagar_id, criado_por)
  VALUES (v_base.empresa_id, v_base.cliente_id, v_nome, v_base.pedido_numero, v_total,
          left(btrim(p_motivo), 2000), v_conta, v_uid)
  RETURNING id INTO v_devolucao;

  INSERT INTO public.devolucoes_sinal_titulos (devolucao_id, conta_receber_id, valor)
  SELECT v_devolucao, e.key::uuid, e.value::numeric FROM jsonb_each_text(v_valores) e;

  INSERT INTO public.devolucoes_sinal_historico (devolucao_id, acao, detalhe, usuario_id)
  VALUES (v_devolucao, 'registrada', left(btrim(p_motivo), 2000), v_uid);

  -- Cobrança que continua em aberto: o Financeiro cancela em Contas a Receber,
  -- porque o boleto também precisa ser baixado no banco.
  SELECT count(*) INTO v_abertos FROM public.contas_receber r
   WHERE r.deleted_at IS NULL AND r.empresa_id = v_base.empresa_id
     AND NULLIF(btrim(v_base.pedido_numero), '') IS NOT NULL
     AND r.pedido_numero = v_base.pedido_numero
     AND r.status NOT IN ('pago', 'recebido', 'cancelado');

  RETURN jsonb_build_object('devolucao_id', v_devolucao, 'conta_pagar_id', v_conta,
                            'valor', v_total, 'titulos_em_aberto', v_abertos);
END
$fn$;
REVOKE ALL ON FUNCTION public.registrar_devolucao_sinal(uuid, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_devolucao_sinal(uuid, text, date) TO authenticated;

CREATE OR REPLACE FUNCTION public.anular_devolucao_sinal(p_devolucao_id uuid, p_motivo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_dev public.devolucoes_sinal%ROWTYPE;
  v_conta public.contas_pagar%ROWTYPE;
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO v_dev FROM public.devolucoes_sinal WHERE id = p_devolucao_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_dev.empresa_id) THEN
    RAISE EXCEPTION 'devolucao_nao_encontrada' USING ERRCODE = 'P0002';
  END IF;
  -- Conta antes da devolução: mesma ordem de trava do pagamento.
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = v_dev.conta_pagar_id FOR UPDATE;
  SELECT * INTO v_dev FROM public.devolucoes_sinal WHERE id = p_devolucao_id FOR UPDATE;
  IF v_dev.status <> 'pendente' OR COALESCE(v_conta.valor_pago, 0) > 0 THEN
    RAISE EXCEPTION 'devolucao_ja_paga_ou_anulada' USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('app.devolucao_rpc', 'on', true);
  UPDATE public.contas_pagar SET status = 'cancelado' WHERE id = v_dev.conta_pagar_id;
  PERFORM set_config('app.devolucao_rpc', 'off', true);

  UPDATE public.devolucoes_sinal SET status = 'anulada' WHERE id = v_dev.id;
  INSERT INTO public.devolucoes_sinal_historico (devolucao_id, acao, detalhe, usuario_id)
  VALUES (v_dev.id, 'anulada', left(btrim(p_motivo), 2000), v_uid);
END
$fn$;
REVOKE ALL ON FUNCTION public.anular_devolucao_sinal(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.anular_devolucao_sinal(uuid, text) TO authenticated;

-- A conta da devolução é intocável no valor e só é paga com aprovação na alçada.
CREATE OR REPLACE FUNCTION private.contas_pagar_protege_devolucao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.devolucoes_sinal d
                  WHERE d.conta_pagar_id = OLD.id AND d.status <> 'anulada') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'devolucao_nao_se_exclui' USING ERRCODE = '42501';
  END IF;

  IF current_setting('app.devolucao_rpc', true) IS DISTINCT FROM 'on'
     AND (NEW.valor IS DISTINCT FROM OLD.valor
          OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id
          OR COALESCE(NEW.desconto, 0) > 0
          OR COALESCE(NEW.valor_ajuste_conciliacao, 0) <> 0
          OR (NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL)
          OR (NEW.status = 'cancelado' AND OLD.status IS DISTINCT FROM 'cancelado')) THEN
    RAISE EXCEPTION 'devolucao_integral_nao_muda' USING ERRCODE = '42501',
      DETAIL = 'O sinal é devolvido por inteiro. Registro feito por engano se anula em Devoluções de sinal, com motivo.';
  END IF;

  IF NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago'
     AND COALESCE(NEW.valor_pago, 0) < NEW.valor THEN
    RAISE EXCEPTION 'devolucao_incompleta' USING ERRCODE = '23514',
      DETAIL = 'O valor pago é menor que o sinal recebido.';
  END IF;

  -- Mesma alçada do pagamento a fornecedor, que não alcança conta sem fornecedor.
  IF auth.uid() IS NOT NULL
     AND ((NEW.status IN ('pago', 'parcial') AND OLD.status IS DISTINCT FROM NEW.status AND OLD.status IS DISTINCT FROM 'pago')
          OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0))
     AND NOT private.pagamento_fornecedor_aprovado(NEW.id, NEW.valor) THEN
    RAISE EXCEPTION 'Devolução de sinal exige aprovação na alçada' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION private.contas_pagar_protege_devolucao() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_protege_devolucao ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_protege_devolucao
  BEFORE UPDATE OR DELETE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION private.contas_pagar_protege_devolucao();

-- Assinatura fora da alçada é recusada na hora, não só no pagamento.
CREATE OR REPLACE FUNCTION private.assinatura_devolucao_na_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_valor numeric;
BEGIN
  SELECT d.valor INTO v_valor
    FROM public.solicitacoes_aprovacao s
    JOIN public.devolucoes_sinal d ON d.conta_pagar_id = s.conta_pagar_id
   WHERE s.id = NEW.solicitacao_id;
  IF FOUND AND NOT private.aprovador_na_alcada(NEW.user_id, v_valor) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = 'Devolução de sinal segue a alçada de pagamento: analista até o limite, acima só o coordenador financeiro.';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION private.assinatura_devolucao_na_alcada() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_assinatura_devolucao_na_alcada ON public.aprovacao_assinaturas;
CREATE TRIGGER trg_assinatura_devolucao_na_alcada
  BEFORE INSERT ON public.aprovacao_assinaturas
  FOR EACH ROW EXECUTE FUNCTION private.assinatura_devolucao_na_alcada();

-- A devolução acompanha o pagamento da conta.
CREATE OR REPLACE FUNCTION private.devolucao_acompanha_pagamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_devolucao uuid;
BEGIN
  IF NEW.status = 'pago' THEN
    UPDATE public.devolucoes_sinal SET status = 'devolvida', devolvida_em = now()
     WHERE conta_pagar_id = NEW.id AND status = 'pendente'
    RETURNING id INTO v_devolucao;
  ELSE
    UPDATE public.devolucoes_sinal SET status = 'pendente', devolvida_em = NULL
     WHERE conta_pagar_id = NEW.id AND status = 'devolvida'
    RETURNING id INTO v_devolucao;
  END IF;
  IF v_devolucao IS NOT NULL THEN
    INSERT INTO public.devolucoes_sinal_historico (devolucao_id, acao, usuario_id)
    VALUES (v_devolucao, CASE WHEN NEW.status = 'pago' THEN 'devolvida' ELSE 'pagamento_desfeito' END, auth.uid());
  END IF;
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION private.devolucao_acompanha_pagamento() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_devolucao_acompanha_pagamento ON public.contas_pagar;
CREATE TRIGGER trg_devolucao_acompanha_pagamento
  AFTER UPDATE OF status ON public.contas_pagar
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.devolucao_acompanha_pagamento();
