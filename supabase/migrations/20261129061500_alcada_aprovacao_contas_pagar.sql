-- ============================================================================
-- Alçada de aprovação de pagamento garantida no banco (contas_pagar)
-- ----------------------------------------------------------------------------
-- Por quê: a alçada só existia na tela. RegistrarPagamentoDialog.tsx recusa o
-- pagamento quando o título está acima da alçada e não há aprovação, mas o
-- banco aceitava qualquer UPDATE do mesmo usuário (a policy
-- contas_pagar_tenant_rw libera UPDATE a admin/financeiro da empresa). Caminhos
-- que já pagavam sem passar pela checagem da tela:
--   * "Marcar como pago" em massa (useContasPagarLogic.ts, handleBulkMarkAsPaid)
--     grava status='pago' e valor_pago=valor sem consultar a alçada;
--   * movimentação vinculada ao título: o gatilho trg_sync_valor_pago
--     (fn_sync_valor_pago_movimentacao) recalcula valor_pago/status;
--   * UPDATE direto pela API REST com o JWT do próprio usuário;
--   * autoaprovação: UPDATE contas_pagar SET aprovado_por = <eu>, fora da RPC.
--
-- Regra espelhada (a mesma da tela):
--   * limite = valor_minimo_aprovacao da MENOR faixa ativa da empresa
--     (useConfiguracaoAprovacao: ativo=true, ORDER BY valor_minimo_aprovacao
--     ASC, LIMIT 1). Hoje: 5.000. A coluna valor_minimo (0/5.000/50.000) não
--     entra na decisão da tela; usá-la exigiria aprovação de todo pagamento.
--     Faixas com empresa_id NULL valem para todas as empresas, como na RPC.
--   * precisa de aprovação quando valor >= limite (usa o maior entre o valor
--     antigo e o novo, para que baixar o valor no mesmo UPDATE não fure a regra);
--   * aprovado = a solicitação MAIS RECENTE da conta (ORDER BY solicitado_em
--     DESC, igual ao diálogo) está 'aprovado' E tem assinaturas distintas
--     >= quorum (aprovadores_obrigatorios da mesma faixa, mesma conta da RPC
--     aprovar_solicitacao_pagamento). A tela só olha o status, mas a policy
--     "Owner manage aprovacoes" deixa o solicitante gravar status='aprovado'
--     direto; exigir as assinaturas que só a RPC grava fecha esse atalho.
--     Sem solicitação não há aprovação: o diálogo exige aprovado_por E
--     aprovado_em na conta, e aprovado_em não existe em contas_pagar nem em
--     vw_contas_pagar_painel — na prática a tela já só libera com solicitação.
--
-- O que conta como pagamento: passar a 'pago' (de qualquer outro status),
-- passar a 'parcial' vindo de status não pago, ou valor_pago aumentar. Estorno
-- (pago -> parcial com valor_pago menor, p.ex. movimentação excluída) não é
-- pagamento e passa.
--
-- Sessões sem usuário final (auth.uid() IS NULL: service_role das Edge
-- Functions, pg_cron, migrations) passam direto:
--   * conciliacao-proxy -> confirmar_conciliacao_manual (service_role) baixa o
--     título porque o débito JÁ está no extrato; bloquear deixaria o livro
--     divergente do banco. O proxy valida o JWT e grava auditoria por chamada.
--   * marcar_contas_vencidas (cron) só alterna pendente <-> vencido.
--   * anon não tem UPDATE em contas_pagar, então uid nulo significa backend.
--
-- Autoaprovação: aprovado_por só muda dentro de aprovar_solicitacao_pagamento,
-- que liga app.aprovacao_rpc apenas em volta do próprio UPDATE (set_config
-- local à transação, desligado logo depois). Nenhuma função exposta grava
-- essa configuração, e o PostgREST não permite SET ao cliente.
--
-- SECURITY DEFINER: a decisão não pode depender do que a RLS mostra a quem
-- paga. "Owner manage aprovacoes" esconde de B a solicitação criada por A, e
-- aprovacao_assinaturas só aparece para envolvidos/admin: como INVOKER, uma
-- rejeição mais nova feita por outro usuário ficaria invisível e a aprovação
-- antiga liberaria o pagamento. Função de gatilho no schema private (mesmo
-- padrão de private.sincroniza_empresa_dos_anexos), sem EXECUTE para roles do
-- app: o Postgres não confere EXECUTE ao disparar gatilho.
--
-- Idempotente: CREATE OR REPLACE + DROP TRIGGER IF EXISTS.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.contas_pagar_alcada_aprovacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_pagamento boolean;
  v_limite numeric;
  v_quorum integer;
  v_solicitacao_id uuid;
  v_solicitacao_status text;
  v_assinaturas integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Autoaprovação: só a RPC de aprovação grava aprovado_por, e com o próprio
  -- aprovador. Limpar ou trocar o aprovador também é bloqueado.
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND NOT (
       current_setting('app.aprovacao_rpc', true) IS NOT DISTINCT FROM 'on'
       AND NEW.aprovado_por IS NOT DISTINCT FROM v_uid
     ) THEN
    RAISE EXCEPTION 'aprovado_por só pode ser gravado pela aprovação formal do pagamento'
      USING ERRCODE = '42501',
            HINT = 'Use a solicitação de aprovação (aprovar_solicitacao_pagamento).';
  END IF;

  v_pagamento :=
       (NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago')
    OR (NEW.status = 'parcial'
        AND OLD.status IS DISTINCT FROM 'parcial'
        AND OLD.status IS DISTINCT FROM 'pago')
    OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0);

  IF NOT v_pagamento THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(cf.valor_minimo_aprovacao, 0),
         COALESCE(cf.aprovadores_obrigatorios, 1)
    INTO v_limite, v_quorum
  FROM public.configuracoes_aprovacao cf
  WHERE cf.ativo IS TRUE
    AND (cf.empresa_id IS NULL OR cf.empresa_id = NEW.empresa_id)
  ORDER BY cf.valor_minimo_aprovacao ASC NULLS LAST
  LIMIT 1;

  IF NOT FOUND OR GREATEST(OLD.valor, NEW.valor) < v_limite THEN
    RETURN NEW;
  END IF;

  -- DESC sem NULLS LAST: mesma ordem do .order('solicitado_em', desc) do
  -- PostgREST usado pelo diálogo.
  SELECT s.id, s.status
    INTO v_solicitacao_id, v_solicitacao_status
  FROM public.solicitacoes_aprovacao s
  WHERE s.conta_pagar_id = NEW.id
  ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
  LIMIT 1;

  IF v_solicitacao_status = 'aprovado' THEN
    SELECT count(DISTINCT a.user_id)::int
      INTO v_assinaturas
    FROM public.aprovacao_assinaturas a
    WHERE a.solicitacao_id = v_solicitacao_id;

    IF v_assinaturas >= v_quorum THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Pagamento acima da alçada exige aprovação'
    USING ERRCODE = '42501',
          DETAIL = format(
            'conta_pagar %s: valor %s >= alçada %s; solicitação mais recente: %s',
            NEW.id, GREATEST(OLD.valor, NEW.valor), v_limite,
            COALESCE(v_solicitacao_status, 'nenhuma')
          );
END
$function$;

COMMENT ON FUNCTION private.contas_pagar_alcada_aprovacao() IS
  'Gatilho BEFORE UPDATE de contas_pagar: exige solicitação aprovada (com quorum) '
  'para pagar título >= menor alçada ativa da empresa e bloqueia aprovado_por fora '
  'de aprovar_solicitacao_pagamento. Sessões sem auth.uid() (service_role/cron) '
  'passam direto. SECURITY DEFINER para decidir sobre todas as solicitações da '
  'conta, independente da RLS de quem paga.';

REVOKE ALL ON FUNCTION private.contas_pagar_alcada_aprovacao() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_alcada_aprovacao ON public.contas_pagar;

CREATE TRIGGER trg_contas_pagar_alcada_aprovacao
  BEFORE UPDATE OF status, valor_pago, aprovado_por ON public.contas_pagar
  FOR EACH ROW
  WHEN (
    OLD.status IS DISTINCT FROM NEW.status
    OR OLD.valor_pago IS DISTINCT FROM NEW.valor_pago
    OR OLD.aprovado_por IS DISTINCT FROM NEW.aprovado_por
  )
  EXECUTE FUNCTION private.contas_pagar_alcada_aprovacao();

-- ----------------------------------------------------------------------------
-- aprovar_solicitacao_pagamento: corpo IDÊNTICO ao de produção
-- (pg_get_functiondef em 2026-11-28, igual a 20261120235900), com uma única
-- mudança: liga app.aprovacao_rpc só em volta do UPDATE de contas_pagar, para
-- o gatilho acima aceitar a gravação de aprovado_por. O 'off' vem depois do
-- GET DIAGNOSTICS porque o PERFORM sobrescreveria o ROW_COUNT do UPDATE.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.aprovar_solicitacao_pagamento(p_solicitacao_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_conta_pagar_id uuid;
  v_empresa_id uuid;
  v_fornecedor text;
  v_linhas integer;
  v_assinaturas integer;
  v_quorum integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa aprovações concorrentes da mesma solicitação: a
  -- segunda transação só enxerga a linha depois do commit da primeira, já fora
  -- do filtro `status = 'pendente'` (ou já com o quorum atingido no status
  -- 'aprovado').
  SELECT s.conta_pagar_id, cp.empresa_id
    INTO v_conta_pagar_id, v_empresa_id
  FROM public.solicitacoes_aprovacao s
  LEFT JOIN public.contas_pagar cp ON cp.id = s.conta_pagar_id
  WHERE s.id = p_solicitacao_id
    AND s.status = 'pendente'
  FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'solicitacao_nao_pendente' USING ERRCODE = 'P0002';
  END IF;

  IF v_conta_pagar_id IS NULL THEN
    RAISE EXCEPTION 'solicitacao_sem_conta_pagar' USING ERRCODE = '22023';
  END IF;

  -- Quorum = aprovadores_obrigatorios da menor faixa ativa da empresa
  -- (mesma regra de leitura do painel de alçada).
  SELECT COALESCE(
    (SELECT cf.aprovadores_obrigatorios
       FROM public.configuracoes_aprovacao cf
      WHERE cf.ativo
        AND (cf.empresa_id IS NULL OR cf.empresa_id = v_empresa_id)
      ORDER BY cf.valor_minimo_aprovacao ASC NULLS LAST
      LIMIT 1),
    1
  ) INTO v_quorum;

  -- Registra a assinatura (idempotente por usuário).
  INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
  VALUES (p_solicitacao_id, v_uid)
  ON CONFLICT (solicitacao_id, user_id) DO NOTHING;

  SELECT COUNT(DISTINCT user_id)::int
    INTO v_assinaturas
  FROM public.aprovacao_assinaturas
  WHERE solicitacao_id = p_solicitacao_id;

  IF v_assinaturas < v_quorum THEN
    RETURN jsonb_build_object(
      'solicitacao_id', p_solicitacao_id,
      'status', 'pendente',
      'assinaturas', v_assinaturas,
      'quorum', v_quorum
    );
  END IF;

  -- Quorum atingido: aprova de fato, na mesma transação.
  -- Libera a guarda de autoaprovação do gatilho private.contas_pagar_alcada_aprovacao
  -- só para este UPDATE (local à transação).
  PERFORM set_config('app.aprovacao_rpc', 'on', true);

  UPDATE public.contas_pagar
     SET aprovado_por = v_uid,
         updated_at = now()
   WHERE id = v_conta_pagar_id
  RETURNING fornecedor_nome INTO v_fornecedor;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  PERFORM set_config('app.aprovacao_rpc', 'off', true);
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;

  UPDATE public.solicitacoes_aprovacao
     SET status = 'aprovado',
         aprovado_por = v_uid,
         aprovado_em = now()
   WHERE id = p_solicitacao_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'solicitacao_inacessivel' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'solicitacao_id', p_solicitacao_id,
    'conta_pagar_id', v_conta_pagar_id,
    'fornecedor_nome', v_fornecedor,
    'status', 'aprovado',
    'aprovado_por', v_uid,
    'assinaturas', v_assinaturas,
    'quorum', v_quorum
  );
END
$function$;

COMMENT ON FUNCTION public.aprovar_solicitacao_pagamento(uuid) IS
  'Registra assinatura e aprova a solicitação apenas ao atingir o quorum '
  'configurado (achado #6). Quorum = 1 mantém o comportamento anterior. '
  'SECURITY INVOKER + RLS: o isolamento continua nas policies. Liga '
  'app.aprovacao_rpc só no UPDATE de contas_pagar.aprovado_por, único caminho '
  'aceito pelo gatilho trg_contas_pagar_alcada_aprovacao.';

REVOKE ALL ON FUNCTION public.aprovar_solicitacao_pagamento(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aprovar_solicitacao_pagamento(uuid) TO authenticated, service_role;
