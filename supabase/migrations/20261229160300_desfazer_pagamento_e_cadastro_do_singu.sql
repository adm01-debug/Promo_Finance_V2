-- Duas entregas de banco em um arquivo só, para não abrir duas PRs com migration:
--   A. desfazer pagamento manual, com pedido e confirmação de outra pessoa;
--   B. receber do Singu o cadastro de empresas e a chave PIX dos fornecedores.
-- Nada é apagado.

-- =============================================================================
-- A. DESFAZER PAGAMENTO MANUAL
-- =============================================================================
-- O pagamento continua no caixa e ganha um lançamento contrário, na mesma data. Os dois ficam
-- ligados e à vista. O pagamento guarda a conta em `conta_pagar_desfeita_id` e deixa
-- `conta_pagar_id`: por isso toda soma que já existe para de contá-lo.
-- Mês fechado, PIX enviado e conciliação ficam de fora: cada um tem o seu caminho.

ALTER TABLE public.movimentacoes
  ADD COLUMN IF NOT EXISTS conta_pagar_desfeita_id uuid REFERENCES public.contas_pagar(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS estorno_de uuid REFERENCES public.movimentacoes(id) ON DELETE RESTRICT;
COMMENT ON COLUMN public.movimentacoes.conta_pagar_desfeita_id IS 'Conta que este pagamento quitava antes de ser desfeito.';
COMMENT ON COLUMN public.movimentacoes.estorno_de IS 'Lançamento contrário: aponta o pagamento desfeito.';
CREATE UNIQUE INDEX IF NOT EXISTS movimentacoes_estorno_unico ON public.movimentacoes (estorno_de) WHERE estorno_de IS NOT NULL;
CREATE INDEX IF NOT EXISTS movimentacoes_conta_desfeita ON public.movimentacoes (conta_pagar_desfeita_id) WHERE conta_pagar_desfeita_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.pagamentos_desfeitos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movimentacao_id uuid NOT NULL REFERENCES public.movimentacoes(id) ON DELETE RESTRICT,
  conta_pagar_id uuid NOT NULL REFERENCES public.contas_pagar(id) ON DELETE RESTRICT,
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  valor numeric NOT NULL,
  motivo text NOT NULL CHECK (length(btrim(motivo)) >= 5),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'confirmado', 'recusado', 'cancelado')),
  pedido_por uuid NOT NULL,
  pedido_em timestamptz NOT NULL DEFAULT now(),
  decidido_por uuid,
  decidido_em timestamptz,
  motivo_decisao text,
  estorno_id uuid REFERENCES public.movimentacoes(id) ON DELETE RESTRICT,
  CHECK ((status = 'pendente') = (decidido_em IS NULL)),
  CHECK ((status = 'confirmado') = (estorno_id IS NOT NULL))
);
COMMENT ON TABLE public.pagamentos_desfeitos IS 'Pedido de desfazer um pagamento manual, com quem pediu e quem decidiu. Só as funções gravam.';
-- O mesmo pagamento tem no máximo um pedido em aberto ou confirmado.
CREATE UNIQUE INDEX IF NOT EXISTS pagamentos_desfeitos_um_por_pagamento
  ON public.pagamentos_desfeitos (movimentacao_id) WHERE status IN ('pendente', 'confirmado');
CREATE INDEX IF NOT EXISTS pagamentos_desfeitos_conta ON public.pagamentos_desfeitos (conta_pagar_id);
CREATE INDEX IF NOT EXISTS pagamentos_desfeitos_estorno ON public.pagamentos_desfeitos (estorno_id);
CREATE INDEX IF NOT EXISTS pagamentos_desfeitos_empresa ON public.pagamentos_desfeitos (empresa_id, status, pedido_em DESC);
ALTER TABLE public.pagamentos_desfeitos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pagamentos_desfeitos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.pagamentos_desfeitos TO authenticated, service_role;
DROP POLICY IF EXISTS pagamentos_desfeitos_ler ON public.pagamentos_desfeitos;
CREATE POLICY pagamentos_desfeitos_ler ON public.pagamentos_desfeitos
  FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
         AND public.empresa_acessivel(empresa_id));

-- O par não se altera pela API, e ninguém troca quem registrou um lançamento. INVOKER de
-- propósito: dentro das funções `current_user` é o dono do banco.
CREATE OR REPLACE FUNCTION private.movimentacao_desfeita_protegida()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(auth.uid(), NEW.created_by);
  ELSIF OLD.estorno_de IS NOT NULL OR OLD.conta_pagar_desfeita_id IS NOT NULL THEN
    RAISE EXCEPTION 'Pagamento desfeito não se altera' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.estorno_de IS NOT NULL OR NEW.conta_pagar_desfeita_id IS NOT NULL OR NEW.origem = 'estorno' THEN
    RAISE EXCEPTION 'Pagamento só se desfaz com pedido e confirmação' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Quem registrou o lançamento não muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_movimentacao_desfeita_protegida ON public.movimentacoes;
CREATE TRIGGER trg_movimentacao_desfeita_protegida
  BEFORE INSERT OR UPDATE OR DELETE ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION private.movimentacao_desfeita_protegida();

-- O dia do lançamento em Brasília. A tela grava só a data (meia-noite UTC): esse já é o dia.
CREATE OR REPLACE FUNCTION private.dia_do_lancamento(p timestamptz)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE WHEN (p AT TIME ZONE 'UTC')::time = '00:00' THEN (p AT TIME ZONE 'UTC')::date
              ELSE (p AT TIME ZONE 'America/Sao_Paulo')::date END
$function$;
REVOKE ALL ON FUNCTION private.dia_do_lancamento(timestamptz) FROM PUBLIC, anon, authenticated;

-- Soma do dia: a da 20261229160060, contando também o pagamento que outra conta desfez.
CREATE OR REPLACE FUNCTION private.valor_para_alcada(
  p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH conta AS (
    SELECT c.id, c.data_vencimento,
           private.chaves_do_recebedor(c.fornecedor_id, c.fornecedor_nome, c.fornecedor_documento, c.categoria_id) AS chaves,
           COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia
      FROM public.contas_pagar c
     WHERE c.id = p_conta_pagar_id
  ),
  -- Só as contas que vencem no mesmo dia ou de que saiu dinheiro no dia do pagamento.
  candidatas AS (
    SELECT o.id FROM conta k JOIN public.contas_pagar o ON o.data_vencimento = k.data_vencimento
    UNION
    SELECT o.id FROM conta k JOIN public.contas_pagar o
        ON (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial'))
       AND COALESCE(o.data_pagamento, (o.updated_at AT TIME ZONE 'America/Sao_Paulo')::date) = k.dia
    UNION
    SELECT COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) FROM conta k JOIN public.movimentacoes x
        ON x.data_movimentacao >= k.dia - 1 AND x.data_movimentacao < k.dia + 2
       AND private.dia_do_lancamento(x.data_movimentacao) = k.dia AND x.tipo = 'saida'
       AND COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) IS NOT NULL
    UNION
    SELECT x.conta_pagar_id FROM conta k JOIN public.asaas_transfers x
        ON (x.created_at AT TIME ZONE 'America/Sao_Paulo')::date = k.dia AND x.conta_pagar_id IS NOT NULL
  ),
  outras AS (
    SELECT GREATEST(o.valor, COALESCE(o.valor_pago, 0), COALESCE(m.total, 0), COALESCE(t.total, 0)) AS valor,
           (o.deleted_at IS NULL AND o.status <> 'cancelado') AS em_uso,
           (o.data_vencimento = k.data_vencimento) AS vence_no_dia,
           (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial')
            OR COALESCE(m.total, 0) > 0 OR COALESCE(t.total, 0) > 0) AS saiu_dinheiro,
           (COALESCE(m.no_dia, false) OR COALESCE(t.no_dia, false)
            OR ((COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial'))
                AND COALESCE(o.data_pagamento, (o.updated_at AT TIME ZONE 'America/Sao_Paulo')::date) = k.dia)
           ) AS saiu_no_dia
      FROM conta k
      JOIN public.contas_pagar o
        ON o.id <> k.id AND o.id IN (SELECT id FROM candidatas)
       AND private.chaves_do_recebedor(o.fornecedor_id, o.fornecedor_nome, o.fornecedor_documento, o.categoria_id) && k.chaves
      LEFT JOIN LATERAL (
        SELECT GREATEST(sum(x.valor) FILTER (WHERE x.deleted_at IS NULL), max(x.valor)) AS total,
               bool_or(private.dia_do_lancamento(x.data_movimentacao) = k.dia) AS no_dia
          FROM public.movimentacoes x
         WHERE (x.conta_pagar_id = o.id OR x.conta_pagar_desfeita_id = o.id) AND x.tipo = 'saida'
           AND (x.deleted_at IS NULL OR x.origem IS DISTINCT FROM 'conciliacao')) m ON true
      LEFT JOIN LATERAL (
        SELECT sum(x.valor) AS total,
               bool_or((x.created_at AT TIME ZONE 'America/Sao_Paulo')::date = k.dia) AS no_dia
          FROM public.asaas_transfers x
         WHERE x.conta_pagar_id = o.id AND COALESCE(x.status, '') NOT IN ('FAILED', 'CANCELLED')) t ON true
  ),
  ordem AS (
    SELECT COALESCE(sum(p.valor_solicitado), 0) AS total
      FROM public.pagamento_solicitado_parcelas p
     WHERE p.supply_pedido_compra_id = (
             SELECT x.supply_pedido_compra_id
               FROM public.pagamento_solicitado_parcelas x
              WHERE x.conta_pagar_id = p_conta_pagar_id
              LIMIT 1)
  )
  SELECT GREATEST(
    p_valor + (SELECT COALESCE(sum(valor), 0) FROM outras
                WHERE saiu_no_dia OR (vence_no_dia AND (em_uso OR saiu_dinheiro))),
    (SELECT total FROM ordem))
$function$;

-- Por que este pagamento não se desfaz por aqui, e qual é o caminho certo. Nulo = pode.
CREATE OR REPLACE FUNCTION private.impedimento_desfazer(p_movimentacao_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('codigo', x.codigo, 'motivo', x.motivo, 'rota', x.rota)
    FROM public.movimentacoes m
    LEFT JOIN public.contas_pagar c ON c.id = m.conta_pagar_id,
    LATERAL (VALUES
      (1, m.conta_pagar_desfeita_id IS NOT NULL, 'ja_desfeito', 'Este pagamento já foi desfeito.', NULL),
      (2, m.tipo <> 'saida' OR c.id IS NULL OR m.deleted_at IS NOT NULL, 'nao_e_pagamento', 'Este lançamento não paga uma conta.', NULL),
      (3, c.deleted_at IS NOT NULL OR c.status = 'cancelado', 'conta_fora_de_uso', 'A conta está cancelada ou na lixeira.', NULL),
      (4, m.origem = 'conciliacao' OR c.transacao_conciliada_id IS NOT NULL, 'conciliado',
          'O pagamento está conciliado com o extrato. Desfaça primeiro na tela Conciliação.', '/conciliacao'),
      (5, EXISTS (SELECT 1 FROM public.asaas_transfers t
                   WHERE t.conta_pagar_id = c.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')), 'pix_enviado',
          'O dinheiro saiu por PIX. Peça a devolução a quem recebeu e registre a entrada quando ela chegar.', NULL),
      (6, EXISTS (SELECT 1 FROM public.fechamentos_tributarios f
                   WHERE f.empresa_id = m.empresa_id AND f.status = 'fechado'
                     AND f.ano = extract(year FROM private.dia_do_lancamento(m.data_movimentacao))::int
                     AND f.mes = extract(month FROM private.dia_do_lancamento(m.data_movimentacao))::int), 'mes_fechado',
          'O mês do pagamento está fechado. Reabra em Tributário > Fechamento Mensal.', '/tributario/fechamento-mensal'),
      (7, m.origem IS DISTINCT FROM 'manual', 'nao_manual', 'Só pagamento registrado à mão se desfaz por aqui.', NULL)
    ) x(ordem, vale, codigo, motivo, rota)
   WHERE m.id = p_movimentacao_id AND x.vale
   ORDER BY x.ordem LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.pedir_desfazer_pagamento(p_movimentacao_id uuid, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  m public.movimentacoes%ROWTYPE;
  v_impede jsonb;
  v_id uuid;
BEGIN
  SELECT * INTO m FROM public.movimentacoes x WHERE x.id = p_movimentacao_id FOR UPDATE;
  IF v_uid IS NULL OR m.id IS NULL OR NOT public.empresa_acessivel(m.empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Pagamento não encontrado' USING ERRCODE = '42501';
  END IF;
  v_impede := private.impedimento_desfazer(m.id);
  IF v_impede IS NOT NULL THEN
    RAISE EXCEPTION '%', v_impede ->> 'motivo' USING ERRCODE = '22023', DETAIL = v_impede ->> 'codigo';
  END IF;
  IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'Escreva o motivo' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.pagamentos_desfeitos (movimentacao_id, conta_pagar_id, empresa_id, valor, motivo, pedido_por)
  VALUES (m.id, m.conta_pagar_id, m.empresa_id, m.valor, btrim(p_motivo), v_uid)
  ON CONFLICT DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Já existe um pedido para desfazer este pagamento' USING ERRCODE = '23505';
  END IF;
  RETURN v_id;
END
$function$;

-- p_confirmar: true desfaz; false recusa, ou cancela quando quem chama é quem pediu.
CREATE OR REPLACE FUNCTION public.decidir_desfazer_pagamento(p_pedido_id uuid, p_confirmar boolean, p_motivo text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  p public.pagamentos_desfeitos%ROWTYPE;
  m public.movimentacoes%ROWTYPE;
  v_impede jsonb;
  v_alcada numeric;
  v_estorno uuid;
BEGIN
  SELECT * INTO p FROM public.pagamentos_desfeitos x WHERE x.id = p_pedido_id FOR UPDATE;
  IF v_uid IS NULL OR p.id IS NULL OR NOT public.empresa_acessivel(p.empresa_id) THEN
    RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '42501';
  END IF;
  IF p.status <> 'pendente' THEN
    RAISE EXCEPTION 'Este pedido já foi decidido' USING ERRCODE = '22023', DETAIL = p.status;
  END IF;
  IF p_confirmar IS NOT TRUE AND v_uid = p.pedido_por THEN
    UPDATE public.pagamentos_desfeitos SET status = 'cancelado', decidido_por = v_uid, decidido_em = now(), motivo_decisao = NULLIF(btrim(p_motivo), '')
     WHERE id = p.id;
    RETURN jsonb_build_object('status', 'cancelado');
  END IF;

  -- Mesma ordem de travas do pagamento: a conta, depois o lançamento.
  PERFORM 1 FROM public.contas_pagar c WHERE c.id = p.conta_pagar_id FOR UPDATE;
  SELECT * INTO m FROM public.movimentacoes x WHERE x.id = p.movimentacao_id FOR UPDATE;
  IF v_uid = p.pedido_por THEN
    RAISE EXCEPTION 'Quem pediu não confirma' USING ERRCODE = '42501';
  END IF;
  IF v_uid = m.created_by THEN
    RAISE EXCEPTION 'Quem registrou o pagamento não confirma' USING ERRCODE = '42501';
  END IF;
  -- Desfazer pede a mesma alçada de pagar. Sem saber quem registrou, só a Diretora Financeira.
  v_alcada := private.valor_para_alcada(p.conta_pagar_id, p.valor, private.dia_do_lancamento(m.data_movimentacao));
  IF m.created_by IS NULL THEN
    v_alcada := GREATEST(v_alcada, private.alcada_limite_analista() + 0.01);
  END IF;
  IF NOT private.aprovador_na_alcada(v_uid, v_alcada) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = format('R$ %s na alçada: até R$ %s decide o analista financeiro; acima, a Diretora Financeira.', v_alcada, private.alcada_limite_analista());
  END IF;

  IF p_confirmar IS NOT TRUE THEN
    IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
      RAISE EXCEPTION 'Escreva o motivo da recusa' USING ERRCODE = '22023';
    END IF;
    UPDATE public.pagamentos_desfeitos SET status = 'recusado', decidido_por = v_uid, decidido_em = now(), motivo_decisao = btrim(p_motivo)
     WHERE id = p.id;
    RETURN jsonb_build_object('status', 'recusado');
  END IF;

  v_impede := private.impedimento_desfazer(m.id);
  IF v_impede IS NOT NULL THEN
    RAISE EXCEPTION '%', v_impede ->> 'motivo' USING ERRCODE = '22023', DETAIL = v_impede ->> 'codigo';
  END IF;

  PERFORM set_config('app.desfazer_pagamento', p.conta_pagar_id::text, true);
  -- Sai do vínculo ativo: o gatilho de sincronia recalcula o que resta pago na conta.
  UPDATE public.movimentacoes SET conta_pagar_desfeita_id = conta_pagar_id, conta_pagar_id = NULL WHERE id = m.id;
  INSERT INTO public.movimentacoes
    (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, origem, observacoes,
     categoria_id, centro_custo_id, created_by, estorno_de)
  VALUES (m.empresa_id, m.conta_bancaria_id, 'entrada', m.valor, m.data_movimentacao,
          left('Pagamento desfeito: ' || COALESCE(m.descricao, ''), 255), 'estorno', p.motivo,
          m.categoria_id, m.centro_custo_id, v_uid, m.id)
  RETURNING id INTO v_estorno;
  UPDATE public.contas_pagar c
     SET data_pagamento = (SELECT max(x.data_movimentacao)::date FROM public.movimentacoes x
                            WHERE x.conta_pagar_id = c.id AND x.tipo = 'saida' AND x.deleted_at IS NULL)
   WHERE c.id = p.conta_pagar_id;
  -- A aprovação valia para o pagamento que foi desfeito.
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado', aprovado_por = NULL,
         motivo_rejeicao = 'O pagamento desta conta foi desfeito: peça nova aprovação.'
   WHERE s.conta_pagar_id = p.conta_pagar_id AND s.status IN ('pendente', 'aprovado');
  PERFORM set_config('app.desfazer_pagamento', '', true);

  UPDATE public.pagamentos_desfeitos
     SET status = 'confirmado', decidido_por = v_uid, decidido_em = now(), motivo_decisao = NULLIF(btrim(p_motivo), ''), estorno_id = v_estorno
   WHERE id = p.id;
  RETURN jsonb_build_object('status', 'confirmado', 'estorno_id', v_estorno,
    'conta_status', (SELECT c.status FROM public.contas_pagar c WHERE c.id = p.conta_pagar_id));
END
$function$;

-- Para a tela: os pagamentos de uma conta, cada um com o seu contrário, o pedido e o que impede.
CREATE OR REPLACE FUNCTION public.pagamentos_da_conta(p_conta_pagar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_empresa uuid := (SELECT c.empresa_id FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id);
BEGIN
  IF v_empresa IS NULL OR NOT public.empresa_acessivel(v_empresa)
     OR NOT public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Conta não encontrada' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'id', m.id, 'valor', m.valor, 'data', m.data_movimentacao::date, 'origem', m.origem,
             'registrado_por', m.created_by, 'desfeito', m.conta_pagar_desfeita_id IS NOT NULL,
             'impedimento', private.impedimento_desfazer(m.id),
             'contrario', (SELECT jsonb_build_object('id', e.id, 'valor', e.valor, 'data', e.data_movimentacao::date, 'registrado_em', e.created_at)
                             FROM public.movimentacoes e WHERE e.estorno_de = m.id),
             'pedido', (SELECT to_jsonb(d) - 'empresa_id' - 'conta_pagar_id' - 'movimentacao_id' FROM public.pagamentos_desfeitos d
                         WHERE d.movimentacao_id = m.id ORDER BY d.pedido_em DESC LIMIT 1)
           ) ORDER BY m.data_movimentacao DESC, m.created_at DESC)
      FROM public.movimentacoes m
     WHERE (m.conta_pagar_id = p_conta_pagar_id OR m.conta_pagar_desfeita_id = p_conta_pagar_id)
       AND m.tipo = 'saida' AND m.deleted_at IS NULL), '[]'::jsonb);
END
$function$;

REVOKE ALL ON FUNCTION private.movimentacao_desfeita_protegida(), private.impedimento_desfazer(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pedir_desfazer_pagamento(uuid, text), public.decidir_desfazer_pagamento(uuid, boolean, text),
  public.pagamentos_da_conta(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.pedir_desfazer_pagamento(uuid, text), public.decidir_desfazer_pagamento(uuid, boolean, text),
  public.pagamentos_da_conta(uuid) TO authenticated;

-- Quatro funções e uma visão que já existem, com uma condição a mais em cada.
CREATE OR REPLACE FUNCTION private.contas_pagar_transicao_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_permitidos text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  -- Pagamento desfeito com confirmação: a conta volta a ficar em aberto.
  IF current_setting('app.desfazer_pagamento', true) = NEW.id::text
     AND OLD.status IN ('pago', 'parcial') AND NEW.status IN ('pendente', 'vencido', 'parcial') THEN
    RETURN NEW;
  END IF;

  v_permitidos := CASE OLD.status
    WHEN 'pendente' THEN ARRAY['pago','parcial','cancelado','vencido']
    WHEN 'vencido'  THEN ARRAY['pago','parcial','cancelado','pendente']
    WHEN 'parcial'  THEN ARRAY['pago','cancelado','pendente','vencido']
    WHEN 'pago'     THEN ARRAY['parcial']
    WHEN 'cancelado' THEN ARRAY[]::text[]
    ELSE ARRAY['pago','parcial','cancelado','vencido','pendente']
  END;

  IF NOT (NEW.status = ANY (v_permitidos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida em contas_pagar: % -> %',
      OLD.status, NEW.status
      USING ERRCODE = '42501',
            HINT = 'Transicoes permitidas a partir de ' || OLD.status || ': '
                   || COALESCE(array_to_string(v_permitidos, ', '), 'nenhuma (status terminal)') || '.';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.contabilizar_movimentacao_registro(m movimentacoes)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_categoria uuid;
  v_regra public.regras_contabilizacao_automatica%ROWTYPE;
  v_lanc uuid;
  v_hist text;
  v_conta_cat uuid;
  v_deb uuid;
  v_cred uuid;
BEGIN
  IF m.deleted_at IS NOT NULL OR m.transferencia_id IS NOT NULL
     OR m.origem = 'transferencia' OR m.empresa_id IS NULL
     -- Pagamento desfeito e o seu contrário: um anula o outro, nada a contabilizar.
     OR m.estorno_de IS NOT NULL OR m.conta_pagar_desfeita_id IS NOT NULL
     OR COALESCE(m.valor, 0) <= 0 THEN
    RETURN 'ignorada';
  END IF;

  -- Idempotência: uma movimentação gera no máximo um lançamento VIGENTE.
  -- Lançamento 'cancelado' (estorno da exclusão ou substituição por
  -- alteração em fn_saldo_movimentacao) não bloqueia a recontabilização.
  -- A origem legada entra aqui (correcao da #340): um lancamento
  -- 'financeiro_movimentacao' ainda vigente tambem impede um segundo
  -- lancamento para a mesma movimentacao.
  IF EXISTS (SELECT 1 FROM public.lancamentos_contabeis
              WHERE origem IN ('movimentacao', 'financeiro_movimentacao')
                AND origem_id = m.id
                AND status IS DISTINCT FROM 'cancelado') THEN
    RETURN 'duplicado';
  END IF;

  BEGIN
    -- Escopo por empresa (correcao da #340): sem o filtro, mover a
    -- movimentacao para outra empresa mantendo conta_pagar_id/conta_receber_id
    -- copiava a categoria -- e logo o plano_conta_id -- do tenant anterior para
    -- uma partida declarada na empresa nova. trg_sync_valor_pago nao dispara
    -- nesse UPDATE (seu UPDATE OF nao inclui empresa_id nem conta_bancaria_id),
    -- portanto o vinculo cruzado chega aqui intacto.
    SELECT COALESCE(
             (SELECT categoria_id FROM public.contas_pagar
               WHERE id = m.conta_pagar_id AND empresa_id = m.empresa_id),
             (SELECT categoria_id FROM public.contas_receber
               WHERE id = m.conta_receber_id AND empresa_id = m.empresa_id))
      INTO v_categoria;

    -- Regra mais específica primeiro: categoria igual > genérica; tipo
    -- (entrada/saida) igual > sem tipo; depois prioridade.
    SELECT * INTO v_regra
      FROM public.regras_contabilizacao_automatica r
     WHERE r.empresa_id = m.empresa_id AND r.tipo_evento = 'movimentacao' AND r.ativo
       AND (r.categoria_id = v_categoria OR r.categoria_id IS NULL)
       AND (NULLIF(r.condicoes->>'tipo', '') IS NULL OR r.condicoes->>'tipo' = m.tipo)
     ORDER BY (r.categoria_id IS NOT NULL) DESC,
              (NULLIF(r.condicoes->>'tipo', '') IS NOT NULL) DESC,
              r.prioridade ASC NULLS LAST, r.created_at
     LIMIT 1;

    IF NOT FOUND THEN
      INSERT INTO public.eventos_contabilizacao_log
        (empresa_id, tipo_evento, evento, evento_id, status, detalhe)
      VALUES (m.empresa_id, 'movimentacao', 'movimentacao.criada', m.id,
              'sem_regra', 'Nenhuma regra ativa encontrada');
      RETURN 'sem_regra';
    END IF;

    -- Regra genérica + categoria com conta contábil: o lado de resultado usa a
    -- conta da categoria (saída -> débito; entrada -> crédito).
    v_deb := v_regra.conta_debito_id;
    v_cred := v_regra.conta_credito_id;
    IF v_regra.categoria_id IS NULL AND v_categoria IS NOT NULL THEN
      SELECT plano_conta_id INTO v_conta_cat FROM public.categorias
        WHERE id = v_categoria AND empresa_id = m.empresa_id;
      IF v_conta_cat IS NOT NULL THEN
        IF m.tipo = 'saida' THEN v_deb := v_conta_cat;
        ELSIF m.tipo = 'entrada' THEN v_cred := v_conta_cat;
        END IF;
      END IF;
    END IF;

    v_hist := replace(replace(replace(v_regra.historico_template,
                '{descricao}', COALESCE(m.descricao, '')),
                '{valor}', to_char(m.valor, 'FM999999999990.00')),
                '{data}', m.data_movimentacao::date::text);

    INSERT INTO public.lancamentos_contabeis
      (empresa_id, data_lancamento, historico, origem, origem_id, valor_total, status, created_by)
    VALUES (m.empresa_id, m.data_movimentacao::date, v_hist, 'movimentacao', m.id,
            m.valor, 'confirmado', m.created_by)
    RETURNING id INTO v_lanc;

    INSERT INTO public.partidas_contabeis
      (lancamento_id, empresa_id, conta_contabil_id, tipo, valor, historico_complementar, ordem)
    VALUES
      (v_lanc, m.empresa_id, v_deb,  'debito',  m.valor, v_hist, 1),
      (v_lanc, m.empresa_id, v_cred, 'credito', m.valor, v_hist, 2);

    INSERT INTO public.eventos_contabilizacao_log
      (empresa_id, tipo_evento, evento, evento_id, regra_id, lancamento_id, status)
    VALUES (m.empresa_id, 'movimentacao', 'movimentacao.criada', m.id,
            v_regra.id, v_lanc, 'sucesso')
    -- uq_eventos_contab_sucesso admite 1 'sucesso' por movimentação: na
    -- recontabilização o registro passa a apontar o lançamento vigente.
    ON CONFLICT (tipo_evento, evento_id) WHERE status = 'sucesso'
    -- empresa_id e created_at tambem (correcao da #340): sem empresa_id o log
    -- guardava a empresa ANTIGA junto dos identificadores contabeis da NOVA, e
    -- eventos_contab_select autoriza leitura por empresa_acessivel(empresa_id)
    -- -- usuarios do tenant anterior enxergariam lancamento_id/regra_id do
    -- tenant novo, e o sucesso nao apareceria para a empresa de destino. Sem
    -- created_at a recontabilizacao herdava a data do primeiro sucesso e podia
    -- nao entrar nos 50 registros mais recentes de useContabilizacaoQueries.
    DO UPDATE SET empresa_id = EXCLUDED.empresa_id,
                  lancamento_id = EXCLUDED.lancamento_id,
                  regra_id = EXCLUDED.regra_id,
                  created_at = now(),
                  detalhe = 'recontabilizada após alteração/restauração da movimentação';
    RETURN 'sucesso';
  EXCEPTION WHEN OTHERS THEN
    -- Nunca bloquear a movimentação financeira por causa da contabilidade.
    INSERT INTO public.eventos_contabilizacao_log
      (empresa_id, tipo_evento, evento, evento_id, regra_id, status, detalhe)
    VALUES (m.empresa_id, 'movimentacao', 'movimentacao.criada', m.id,
            v_regra.id, 'erro', left(SQLERRM, 500));
    RETURN 'erro';
  END;
END;
$function$;

CREATE OR REPLACE FUNCTION public.obter_totais_movimentacoes(p_start date, p_end date, p_tipo text DEFAULT NULL::text, p_search text DEFAULT NULL::text)
 RETURNS TABLE(total_entradas numeric, total_saidas numeric)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    COALESCE(SUM(valor) FILTER (WHERE tipo = 'entrada'), 0) AS total_entradas,
    COALESCE(SUM(valor) FILTER (WHERE tipo = 'saida'), 0) AS total_saidas
  FROM movimentacoes
  WHERE deleted_at IS NULL
    AND origem IS DISTINCT FROM 'transferencia'
    AND estorno_de IS NULL AND conta_pagar_desfeita_id IS NULL
    AND data_movimentacao >= p_start
    AND data_movimentacao <= p_end
    AND (p_tipo IS NULL OR p_tipo = 'all' OR tipo = p_tipo)
    AND (p_search IS NULL OR p_search = '' OR descricao ILIKE '%' || p_search || '%');
$function$;

-- Pagar de novo pede comprovante novo: o do pagamento desfeito não serve.
CREATE OR REPLACE FUNCTION private.pagamento_manual_exige_comprovante()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ultimo_pagamento timestamptz;
  v_tem_comprovante  boolean;
BEGIN
  IF NEW.tipo IS DISTINCT FROM 'saida'
     OR NEW.conta_pagar_id IS NULL
     OR NEW.origem IS DISTINCT FROM 'manual'
     OR NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Dois pagamentos simultâneos da mesma conta não gastam o mesmo comprovante.
  PERFORM pg_advisory_xact_lock(hashtextextended('comprovante_pagamento:' || NEW.conta_pagar_id::text, 0));

  SELECT max(m.created_at) INTO v_ultimo_pagamento
    FROM public.movimentacoes m
   WHERE (m.conta_pagar_id = NEW.conta_pagar_id OR m.conta_pagar_desfeita_id = NEW.conta_pagar_id)
     AND m.tipo = 'saida'
     AND m.origem = 'manual'
     AND m.deleted_at IS NULL
     AND m.id IS DISTINCT FROM NEW.id;

  SELECT EXISTS (
    SELECT 1
      FROM public.anexos_financeiros a
     WHERE a.entidade_id = NEW.conta_pagar_id
       AND a.entidade_tipo IN ('contas_pagar', 'conta_pagar')
       AND a.finalidade = 'comprovante_pagamento'
       AND a.storage_path IS NOT NULL
       AND (v_ultimo_pagamento IS NULL OR a.created_at > v_ultimo_pagamento)
       AND EXISTS (
         SELECT 1 FROM storage.objects o
          WHERE o.bucket_id = 'financeiro' AND o.name = a.storage_path
       )
  ) INTO v_tem_comprovante;

  IF NOT v_tem_comprovante THEN
    RAISE EXCEPTION 'Pagamento manual só fecha com comprovante: anexe o comprovante deste pagamento (PDF ou imagem) à conta e registre de novo'
      USING ERRCODE = '23514',
            HINT = 'Cada pagamento manual, inclusive parcial, exige um comprovante anexado depois do pagamento anterior. Se o pagamento não saiu, registre como "não realizado" com o motivo.';
  END IF;
  RETURN NEW;
END
$function$;

CREATE OR REPLACE VIEW public.vw_fluxo_caixa_diario WITH (security_invoker = on) AS
SELECT md5(empresa_id::text || dia::text)::uuid AS id, empresa_id, dia, entradas_reais, saidas_reais,
       entradas_reais - saidas_reais AS saldo_final
  FROM (SELECT empresa_id, data_movimentacao::date AS dia,
               COALESCE(sum(valor) FILTER (WHERE tipo = 'entrada'), 0::numeric) AS entradas_reais,
               COALESCE(sum(valor) FILTER (WHERE tipo = 'saida'), 0::numeric) AS saidas_reais
          FROM public.movimentacoes
         WHERE deleted_at IS NULL AND origem IS DISTINCT FROM 'transferencia'
           AND estorno_de IS NULL AND conta_pagar_desfeita_id IS NULL
         GROUP BY empresa_id, data_movimentacao::date) m;

-- =============================================================================
-- B. CADASTRO QUE VEM DO SINGU
-- =============================================================================
-- O Singu é o dono do cadastro de empresas e da chave PIX validada; aqui ninguém edita.
-- A carga inicial chega pelos mesmos eventos.

-- Uma linha por empresa e papel, para todas as empresas do grupo (empresa_id nulo).
ALTER TABLE public.espelho_empresas ALTER COLUMN empresa_id DROP NOT NULL;
ALTER TABLE public.espelho_empresas ADD COLUMN IF NOT EXISTS versao_registro bigint;
CREATE UNIQUE INDEX IF NOT EXISTS espelho_empresas_do_grupo
  ON public.espelho_empresas (source, source_id, papel) WHERE empresa_id IS NULL;
DROP POLICY IF EXISTS "espelho_empresas escrita admin" ON public.espelho_empresas;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.espelho_empresas FROM anon, authenticated;
CREATE INDEX IF NOT EXISTS evento_inbox_singu_empresa
  ON public.evento_inbox ((ids ->> 'singu_empresa_id')) WHERE tipo IN ('empresa.criada', 'empresa.atualizada');

CREATE TABLE IF NOT EXISTS private.singu_chaves_pix (
  singu_chave_pix_id uuid PRIMARY KEY,
  singu_empresa_id uuid NOT NULL,
  tipo_chave text NOT NULL,
  chave_pix text NOT NULL,
  titular_documento text,
  video_validacao_ref text,
  cadastrada_por uuid,
  cadastrada_em timestamptz,
  validada_por uuid,
  validada_em timestamptz,
  bloqueada_em timestamptz,
  motivo_bloqueio text,
  atualizada_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS singu_chaves_pix_empresa ON private.singu_chaves_pix (singu_empresa_id);
ALTER TABLE private.singu_chaves_pix ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.singu_chaves_pix FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.fornecedor_chaves_pix ADD COLUMN IF NOT EXISTS singu_chave_pix_id uuid;
-- O CNPJ novo tem letras; os dois últimos continuam números.
ALTER TABLE public.fornecedor_chaves_pix DROP CONSTRAINT IF EXISTS fornecedor_chaves_pix_titular_documento_check;
ALTER TABLE public.fornecedor_chaves_pix ADD CONSTRAINT fornecedor_chaves_pix_titular_documento_check
  CHECK (titular_documento ~ '^[0-9]{11}$|^[0-9A-Z]{12}[0-9]{2}$');
COMMENT ON COLUMN public.fornecedor_chaves_pix.singu_chave_pix_id IS 'Chave que veio validada do Singu.';

CREATE OR REPLACE FUNCTION private.uuid_ou_nulo(p text)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE WHEN p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN p::uuid END
$function$;

CREATE OR REPLACE FUNCTION private.singu_empresa(p_evento_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  e public.evento_inbox%ROWTYPE;
  v_id uuid;
  v_versao bigint;
  v_removida boolean;
  v_nome text;
  v_cnpj text;
  v_papeis integer := 0;
  v_ligados integer := 0;
  v_conflitos integer := 0;
  r record;
BEGIN
  SELECT * INTO e FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  v_id := private.uuid_ou_nulo(e.ids ->> 'singu_empresa_id');
  v_versao := private.numero_ou_zero(e.dados ->> 'versao_registro')::bigint;
  IF v_id IS NULL OR v_versao IS NULL THEN
    RAISE EXCEPTION '% sem singu_empresa_id ou versao_registro', e.tipo;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('singu_empresa:' || v_id, 0));
  -- Chegou fora de ordem: a versão mais nova já está na caixa de entrada.
  IF EXISTS (SELECT 1 FROM public.evento_inbox i
              WHERE i.tipo IN ('empresa.criada', 'empresa.atualizada') AND i.ids ->> 'singu_empresa_id' = e.ids ->> 'singu_empresa_id'
                AND i.evento_id <> e.evento_id AND i.origem = e.origem
                AND private.numero_ou_zero(i.dados ->> 'versao_registro') > v_versao)
     OR EXISTS (SELECT 1 FROM public.espelho_empresas x
                 WHERE x.source = 'singu.companies' AND x.source_id = v_id AND x.empresa_id IS NULL AND x.versao_registro > v_versao) THEN
    RETURN jsonb_build_object('ignorada', 'versao_antiga');
  END IF;

  v_removida := NULLIF(e.dados ->> 'removida_em', '') IS NOT NULL;
  v_nome := COALESCE(NULLIF(btrim(e.dados ->> 'razao_social'), ''), NULLIF(btrim(e.dados ->> 'nome_fantasia'), ''), NULLIF(btrim(e.dados ->> 'nome_crm'), ''));
  IF v_nome IS NULL THEN
    RAISE EXCEPTION '% sem nome da empresa', e.tipo;
  END IF;
  v_cnpj := private.documento_normalizado(e.dados ->> 'cnpj');

  FOR r IN SELECT * FROM (VALUES ('cliente', e.dados ->> 'e_cliente'), ('fornecedor', e.dados ->> 'e_fornecedor'),
                                 ('transportadora', e.dados ->> 'e_transportadora')) v(papel, tem) LOOP
    -- Papel que a empresa não tem só interessa se um dia teve: a linha fica inativa.
    IF COALESCE(r.tem, 'false') = 'true' AND NOT v_removida THEN
      INSERT INTO public.espelho_empresas (empresa_id, source, source_id, papel, nome, cnpj_cpf, ativo, versao_registro, synced_at, dados_fonte)
      VALUES (NULL, 'singu.companies', v_id, r.papel, v_nome, v_cnpj, true, v_versao, now(),
              jsonb_strip_nulls(jsonb_build_object('nome_fantasia', e.dados ->> 'nome_fantasia', 'nome_crm', e.dados ->> 'nome_crm',
                'status', e.dados ->> 'status', 'situacao_rf', e.dados ->> 'situacao_rf', 'grupo_economico', e.dados ->> 'grupo_economico')))
      ON CONFLICT (source, source_id, papel) WHERE empresa_id IS NULL
      DO UPDATE SET nome = excluded.nome, cnpj_cpf = excluded.cnpj_cpf, ativo = true, versao_registro = excluded.versao_registro,
                    synced_at = excluded.synced_at, dados_fonte = excluded.dados_fonte;
      v_papeis := v_papeis + 1;
    ELSE
      UPDATE public.espelho_empresas x SET ativo = false, nome = v_nome, cnpj_cpf = v_cnpj, versao_registro = v_versao, synced_at = now()
       WHERE x.source = 'singu.companies' AND x.source_id = v_id AND x.papel = r.papel AND x.empresa_id IS NULL;
    END IF;
  END LOOP;

  -- Fornecedor já ligado acompanha o cadastro. CNPJ que outro fornecedor da mesma empresa usa
  -- não é trocado: fica para a pessoa resolver o cadastro repetido.
  FOR r IN SELECT f.id, f.empresa_id, f.cnpj FROM public.fornecedores f WHERE f.singu_empresa_id = v_id FOR UPDATE LOOP
    IF v_cnpj IS NOT NULL AND EXISTS (SELECT 1 FROM public.fornecedores o
        WHERE o.id <> r.id AND o.empresa_id IS NOT DISTINCT FROM r.empresa_id
          AND private.chave_documento(o.cnpj) = private.chave_documento(v_cnpj)) THEN
      v_conflitos := v_conflitos + 1;
    ELSE
      UPDATE public.fornecedores SET cnpj = COALESCE(v_cnpj, cnpj) WHERE id = r.id AND cnpj IS DISTINCT FROM COALESCE(v_cnpj, cnpj);
    END IF;
    UPDATE public.fornecedores
       SET razao_social = v_nome, nome_fantasia = COALESCE(NULLIF(btrim(e.dados ->> 'nome_fantasia'), ''), nome_fantasia),
           ativo = CASE WHEN v_removida THEN false ELSE ativo END
     WHERE id = r.id;
    v_ligados := v_ligados + 1;
  END LOOP;
  RETURN jsonb_build_object('papeis', v_papeis, 'fornecedores', v_ligados, 'cnpj_em_conflito', v_conflitos, 'removida', v_removida);
END
$function$;

-- A mesma chave escrita de outro jeito: pontuação, maiúsculas, 55 na frente do telefone.
CREATE OR REPLACE FUNCTION private.chave_pix_comparavel(p_chave text, p_tipo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT upper(p_tipo) || ':' || CASE
    WHEN upper(p_tipo) IN ('CPF', 'CNPJ') THEN private.documento_normalizado(p_chave)
    WHEN upper(p_tipo) = 'PHONE' THEN regexp_replace(regexp_replace(p_chave, '[^0-9]', '', 'g'), '^55([0-9]{10,11})$', '\1')
    ELSE lower(btrim(p_chave)) END
$function$;

-- Põe em cada fornecedor ligado a chave validada mais nova. Se ela foi bloqueada, nenhuma:
-- a anterior não volta, e o fornecedor espera nova validação.
CREATE OR REPLACE FUNCTION private.aplica_chave_pix_singu(p_singu_empresa_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  k private.singu_chaves_pix%ROWTYPE;
  f record;
  n integer := 0;
  c_singu constant uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('singu_pix:' || p_singu_empresa_id, 0));
  SELECT * INTO k FROM private.singu_chaves_pix x
   WHERE x.singu_empresa_id = p_singu_empresa_id AND x.validada_em IS NOT NULL
   ORDER BY x.validada_em DESC, x.singu_chave_pix_id LIMIT 1;
  IF k.bloqueada_em IS NOT NULL OR EXISTS (
       SELECT 1 FROM private.singu_chaves_pix b
        WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em >= k.validada_em
          AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(k.chave_pix, k.tipo_chave)) THEN
    k := NULL;
  END IF;
  FOR f IN SELECT x.id, x.empresa_id FROM public.fornecedores x
            WHERE x.singu_empresa_id = p_singu_empresa_id AND x.empresa_id IS NOT NULL ORDER BY x.id FOR UPDATE LOOP
    UPDATE public.fornecedor_chaves_pix c
       SET status = 'revogada', revogada_em = now(),
           motivo_revogacao = COALESCE((SELECT 'Bloqueada no Singu: ' || COALESCE(b.motivo_bloqueio, 'sem motivo') FROM private.singu_chaves_pix b
                                         WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em IS NOT NULL
                                           AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave)
                                         ORDER BY b.bloqueada_em DESC LIMIT 1),
                                       'Substituída pela chave validada no Singu')
     WHERE c.fornecedor_id = f.id AND c.status <> 'revogada'
       AND ((c.singu_chave_pix_id IS NOT NULL AND c.singu_chave_pix_id IS DISTINCT FROM k.singu_chave_pix_id)
            OR (c.singu_chave_pix_id IS NULL AND k.singu_chave_pix_id IS NOT NULL)
            -- Cadastrada aqui, antes do vínculo, e bloqueada lá: é a mesma chave.
            OR (c.singu_chave_pix_id IS NULL AND EXISTS (
                  SELECT 1 FROM private.singu_chaves_pix b
                   WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em IS NOT NULL
                     AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave))));
    IF k.singu_chave_pix_id IS NOT NULL AND NOT EXISTS (
         SELECT 1 FROM public.fornecedor_chaves_pix c
          WHERE c.fornecedor_id = f.id AND c.singu_chave_pix_id = k.singu_chave_pix_id AND c.status <> 'revogada') THEN
      INSERT INTO public.fornecedor_chaves_pix
        (empresa_id, fornecedor_id, chave_pix, tipo_chave, titular_documento, status, cadastrada_por, cadastrada_em,
         video_validacao_ref, validada_por, validada_em, singu_chave_pix_id)
      VALUES (f.empresa_id, f.id, k.chave_pix, k.tipo_chave, k.titular_documento, 'validada', COALESCE(k.cadastrada_por, c_singu),
              COALESCE(k.cadastrada_em, k.validada_em), k.video_validacao_ref, COALESCE(k.validada_por, c_singu), k.validada_em, k.singu_chave_pix_id);
      UPDATE public.pagamento_solicitado_parcelas p
         SET pendencias = array_remove(p.pendencias, 'chave_pix_validada_ausente')
       WHERE p.fornecedor_id = f.id AND 'chave_pix_validada_ausente' = ANY (p.pendencias);
      n := n + 1;
    END IF;
  END LOOP;
  RETURN n;
END
$function$;

CREATE OR REPLACE FUNCTION private.singu_chave_pix(p_evento_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  e public.evento_inbox%ROWTYPE;
  v_chave uuid;
  v_empresa uuid;
  v_bloqueio boolean;
  v_titular text;
BEGIN
  SELECT * INTO e FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  v_chave := private.uuid_ou_nulo(e.ids ->> 'singu_chave_pix_id');
  v_empresa := private.uuid_ou_nulo(e.ids ->> 'singu_fornecedor_id');
  v_bloqueio := e.tipo = 'fornecedor.chave_pix.bloqueada';
  v_titular := private.documento_normalizado(e.dados ->> 'titular_documento');
  IF v_chave IS NULL OR v_empresa IS NULL OR NULLIF(btrim(e.dados ->> 'chave_pix'), '') IS NULL
     OR COALESCE(e.dados ->> 'tipo_chave', '') NOT IN ('CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP') THEN
    RAISE EXCEPTION '% incompleto: fornecedor, chave ou tipo', e.tipo;
  END IF;
  IF NOT v_bloqueio AND (COALESCE(v_titular, '') !~ '^[0-9]{11}$|^[0-9A-Z]{12}[0-9]{2}$' OR NULLIF(btrim(e.dados ->> 'video_validacao_ref'), '') IS NULL
                         OR NULLIF(e.dados ->> 'validada_em', '') IS NULL OR e.dados ->> 'status' <> 'validada') THEN
    RAISE EXCEPTION 'fornecedor.chave_pix.validada sem titular, gravação ou data da validação';
  END IF;
  INSERT INTO private.singu_chaves_pix AS s
    (singu_chave_pix_id, singu_empresa_id, tipo_chave, chave_pix, titular_documento, video_validacao_ref,
     cadastrada_por, cadastrada_em, validada_por, validada_em, bloqueada_em, motivo_bloqueio)
  VALUES (v_chave, v_empresa, e.dados ->> 'tipo_chave', btrim(e.dados ->> 'chave_pix'), v_titular,
          NULLIF(btrim(e.dados ->> 'video_validacao_ref'), ''), private.uuid_ou_nulo(e.dados ->> 'cadastrada_por'),
          NULLIF(e.dados ->> 'cadastrada_em', '')::timestamptz, private.uuid_ou_nulo(e.dados ->> 'validada_por'),
          CASE WHEN NOT v_bloqueio THEN (e.dados ->> 'validada_em')::timestamptz END,
          CASE WHEN v_bloqueio THEN COALESCE(NULLIF(e.dados ->> 'bloqueada_em', '')::timestamptz, now()) END,
          CASE WHEN v_bloqueio THEN NULLIF(btrim(e.dados ->> 'motivo_bloqueio'), '') END)
  -- Bloqueio é final: a validação que chega depois não o desfaz.
  ON CONFLICT (singu_chave_pix_id) DO UPDATE SET
    validada_por = COALESCE(s.validada_por, excluded.validada_por), validada_em = COALESCE(s.validada_em, excluded.validada_em),
    titular_documento = COALESCE(s.titular_documento, excluded.titular_documento),
    video_validacao_ref = COALESCE(s.video_validacao_ref, excluded.video_validacao_ref),
    bloqueada_em = COALESCE(s.bloqueada_em, excluded.bloqueada_em), motivo_bloqueio = COALESCE(s.motivo_bloqueio, excluded.motivo_bloqueio),
    atualizada_em = now();
  RETURN jsonb_build_object('bloqueada', v_bloqueio, 'aplicada_em', private.aplica_chave_pix_singu(v_empresa));
END
$function$;

-- Ligou o fornecedor ao Singu: recebe a chave que já estava validada lá.
CREATE OR REPLACE FUNCTION private.fornecedor_recebe_chave_singu()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  PERFORM private.aplica_chave_pix_singu(NEW.singu_empresa_id);
  RETURN NULL;
END
$function$;
DROP TRIGGER IF EXISTS trg_fornecedor_recebe_chave_singu_i ON public.fornecedores;
CREATE TRIGGER trg_fornecedor_recebe_chave_singu_i AFTER INSERT ON public.fornecedores
  FOR EACH ROW WHEN (NEW.singu_empresa_id IS NOT NULL) EXECUTE FUNCTION private.fornecedor_recebe_chave_singu();
DROP TRIGGER IF EXISTS trg_fornecedor_recebe_chave_singu_u ON public.fornecedores;
CREATE TRIGGER trg_fornecedor_recebe_chave_singu_u AFTER UPDATE OF singu_empresa_id ON public.fornecedores
  FOR EACH ROW WHEN (NEW.singu_empresa_id IS NOT NULL AND NEW.singu_empresa_id IS DISTINCT FROM OLD.singu_empresa_id)
  EXECUTE FUNCTION private.fornecedor_recebe_chave_singu();

-- Aqui ninguém edita o que é do Singu. INVOKER de propósito: as funções acima gravam.
CREATE OR REPLACE FUNCTION private.fornecedor_do_singu_nao_se_edita()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.singu_empresa_id IS NOT NULL THEN
      RAISE EXCEPTION 'O vínculo com o Singu é feito ao escolher o fornecedor na lista' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.singu_empresa_id IS DISTINCT FROM OLD.singu_empresa_id THEN
    RAISE EXCEPTION 'O vínculo com o Singu é feito ao escolher o fornecedor na lista' USING ERRCODE = '42501';
  ELSIF OLD.singu_empresa_id IS NOT NULL
        -- Em banco montado do zero `nome` é calculado e chega vazio aqui.
        AND (NEW.razao_social, NEW.nome_fantasia, COALESCE(NEW.nome, OLD.nome), NEW.cnpj, NEW.cnpj_cpf)
            IS DISTINCT FROM (OLD.razao_social, OLD.nome_fantasia, OLD.nome, OLD.cnpj, OLD.cnpj_cpf) THEN
    RAISE EXCEPTION 'Nome e CNPJ deste fornecedor são do Singu: corrija lá' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_fornecedor_do_singu_nao_se_edita ON public.fornecedores;
CREATE TRIGGER trg_fornecedor_do_singu_nao_se_edita BEFORE INSERT OR UPDATE ON public.fornecedores
  FOR EACH ROW EXECUTE FUNCTION private.fornecedor_do_singu_nao_se_edita();

CREATE OR REPLACE FUNCTION private.chave_pix_do_singu()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.singu_chave_pix_id IS NULL
     AND EXISTS (SELECT 1 FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id AND f.singu_empresa_id IS NOT NULL) THEN
    RAISE EXCEPTION 'A chave PIX deste fornecedor é cadastrada e validada no Singu' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_chave_pix_do_singu ON public.fornecedor_chaves_pix;
CREATE TRIGGER trg_chave_pix_do_singu BEFORE INSERT ON public.fornecedor_chaves_pix
  FOR EACH ROW EXECUTE FUNCTION private.chave_pix_do_singu();

REVOKE ALL ON FUNCTION private.uuid_ou_nulo(text), private.singu_empresa(uuid), private.singu_chave_pix(uuid),
  private.chave_pix_comparavel(text, text), private.aplica_chave_pix_singu(uuid), private.fornecedor_recebe_chave_singu(),
  private.fornecedor_do_singu_nao_se_edita(), private.chave_pix_do_singu() FROM PUBLIC, anon, authenticated;

-- Tratador único da entrada: o da 20261228170000 com os quatro eventos do Singu.
create or replace function public.eventos_tratador_do_sistema(p_evento_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e         public.evento_inbox%rowtype;
  v_gatilho text;
  v_oc      uuid;
  v_n       integer;
  v_ret     jsonb;
begin
  select * into e from public.evento_inbox where evento_id = p_evento_id;
  if not found then
    raise exception 'evento % nao esta na caixa de entrada', p_evento_id using errcode = '22023';
  end if;

  if e.tipo = 'pagamento.solicitado' then
    if coalesce(e.origem, '') not in ('supply', 'promo_supply') then
      raise exception 'pagamento.solicitado de origem não aceita: %', coalesce(e.origem, '(vazia)');
    end if;
    v_ret := private.processar_pagamento_solicitado(e.evento_id, e.origem, e.ids, e.dados);
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', v_ret);
  end if;

  -- Cadastro de empresa e chave PIX: o dono é o Singu.
  if e.tipo in ('empresa.criada', 'empresa.atualizada', 'fornecedor.chave_pix.validada', 'fornecedor.chave_pix.bloqueada') then
    if coalesce(e.origem, '') not in ('singu', 'promo_singu') then
      raise exception '% de origem não aceita: %', e.tipo, coalesce(e.origem, '(vazia)');
    end if;
    v_ret := case when e.tipo like 'empresa.%' then private.singu_empresa(e.evento_id) else private.singu_chave_pix(e.evento_id) end;
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', v_ret);
  end if;

  v_gatilho := private.gatilho_do_evento(e.tipo);
  if v_gatilho is not null then
    v_oc := private.oc_do_evento(e.ids, e.dados);
    if v_oc is null then
      raise exception '% sem a OC (ids.supply_pedido_compra_id / dados.compra.id)', e.tipo;
    end if;
    -- Mesma trava por OC da criacao das parcelas (20261214100100): sem ela, um
    -- gatilho que confirma entre o EXISTS do pagamento e o INSERT da parcela
    -- liberava zero linhas e a parcela ficava presa.
    perform pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
    v_n := private.liberar_parcelas(e.evento_id, v_oc, v_gatilho);
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'gatilho', v_gatilho,
                              'parcelas_liberadas', v_n);
  end if;

  -- Mesma mescla do roteador do kit: os ids universais entram como campos de dados.
  v_ret := public.tarefas_processar_evento(
    e.evento_id, e.tipo, e.origem, coalesce(e.ids, '{}'::jsonb) || coalesce(e.dados, '{}'::jsonb));

  -- Regra do Finance (20261215120000), mantida: tipo que ninguem trata nao some, vira
  -- erro ABERTO e o evento espera para ser reprocessado. Quem diz se o tipo tem
  -- tratamento passa a ser o kit (`sem_tratador`, 0.23.0). Antes a conta era feita
  -- aqui pelo resultado vazio, e um tipo com regra ligada cuja condicao nao bateu
  -- (nada a fazer, corretamente) seria gravado como erro.
  if v_ret->>'sem_tratador' = 'true' then
    raise exception 'tipo_nao_tratado: %', e.tipo;
  end if;
  return v_ret;
end;
$$;

REVOKE ALL ON FUNCTION public.eventos_tratador_do_sistema(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_tratador_do_sistema(uuid) TO service_role;
