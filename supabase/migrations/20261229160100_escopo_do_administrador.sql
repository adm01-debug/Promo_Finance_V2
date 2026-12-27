-- O alcance do administrador segue o vínculo com a empresa (E121; ADR-003, opção b).
-- Quem administra todas recebe o vínculo com cada uma, como já acontece com quem cria a empresa.

-- 1. Tabelas ---------------------------------------------------------------------------------------
DROP POLICY IF EXISTS so_empresa_acessivel ON public.bling_sync_logs;
CREATE POLICY so_empresa_acessivel ON public.bling_sync_logs AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.categorias;
CREATE POLICY so_empresa_acessivel ON public.categorias AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.custom_field_definitions;
CREATE POLICY so_empresa_acessivel ON public.custom_field_definitions AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.entregas_obrigacoes;
CREATE POLICY so_empresa_acessivel ON public.entregas_obrigacoes AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.nfe_recebidas;
CREATE POLICY so_empresa_acessivel ON public.nfe_recebidas AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.overlay_rejeicoes_auditoria;
CREATE POLICY so_empresa_acessivel ON public.overlay_rejeicoes_auditoria AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.saved_filters;
CREATE POLICY so_empresa_acessivel ON public.saved_filters AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.scim_tokens;
CREATE POLICY so_empresa_acessivel ON public.scim_tokens AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.solicitacoes_lgpd;
CREATE POLICY so_empresa_acessivel ON public.solicitacoes_lgpd AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
-- O banco real já tem esta coluna e o índice; numa montagem do zero faltavam.
ALTER TABLE public.sso_role_mappings ADD COLUMN IF NOT EXISTS empresa_id uuid;
CREATE INDEX IF NOT EXISTS idx_sso_role_mappings_empresa_id ON public.sso_role_mappings (empresa_id);
DROP POLICY IF EXISTS so_empresa_acessivel ON public.sso_role_mappings;
CREATE POLICY so_empresa_acessivel ON public.sso_role_mappings AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.tax_audit_trail;
CREATE POLICY so_empresa_acessivel ON public.tax_audit_trail AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.budgets;
CREATE POLICY so_empresa_acessivel ON public.budgets AS RESTRICTIVE FOR ALL TO authenticated
  USING (company_id IS NULL OR public.empresa_acessivel(company_id))
  WITH CHECK (company_id IS NULL OR public.empresa_acessivel(company_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.nfe_eventos;
CREATE POLICY so_empresa_acessivel ON public.nfe_eventos AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.nfe_recebidas x WHERE x.chave_acesso = nfe_eventos.chave_acesso))
  WITH CHECK (EXISTS (SELECT 1 FROM public.nfe_recebidas x WHERE x.chave_acesso = nfe_eventos.chave_acesso));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.aprovacao_assinaturas;
CREATE POLICY so_empresa_acessivel ON public.aprovacao_assinaturas AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id))
  WITH CHECK (EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.aprovacao_comentarios;
CREATE POLICY so_empresa_acessivel ON public.aprovacao_comentarios AS RESTRICTIVE FOR ALL TO authenticated
  USING (solicitacao_id IS NULL OR EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id))
  WITH CHECK (solicitacao_id IS NULL OR EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.portal_cliente_acessos;
CREATE POLICY so_empresa_acessivel ON public.portal_cliente_acessos AS RESTRICTIVE FOR ALL TO authenticated
  USING (cliente_id IS NULL OR EXISTS (SELECT 1 FROM public.clientes x WHERE x.id = cliente_id))
  WITH CHECK (cliente_id IS NULL OR EXISTS (SELECT 1 FROM public.clientes x WHERE x.id = cliente_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.portal_cliente_tokens;
CREATE POLICY so_empresa_acessivel ON public.portal_cliente_tokens AS RESTRICTIVE FOR ALL TO authenticated
  USING (cliente_id IS NULL OR EXISTS (SELECT 1 FROM public.clientes x WHERE x.id = cliente_id))
  WITH CHECK (cliente_id IS NULL OR EXISTS (SELECT 1 FROM public.clientes x WHERE x.id = cliente_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.sso_sandbox_runs;
CREATE POLICY so_empresa_acessivel ON public.sso_sandbox_runs AS RESTRICTIVE FOR ALL TO authenticated
  USING (provider_id IS NULL OR EXISTS (SELECT 1 FROM public.sso_providers x WHERE x.id = provider_id))
  WITH CHECK (provider_id IS NULL OR EXISTS (SELECT 1 FROM public.sso_providers x WHERE x.id = provider_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.sso_user_groups;
CREATE POLICY so_empresa_acessivel ON public.sso_user_groups AS RESTRICTIVE FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.sso_providers x WHERE x.id = provider_id))
  WITH CHECK (user_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.sso_providers x WHERE x.id = provider_id));

-- 2. Funções ------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.user_role_in_empresa(_user_id uuid, _empresa_id uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT role FROM public.user_empresas
  WHERE user_id = _user_id AND empresa_id = _empresa_id AND ativo = true
    AND ((SELECT auth.role()) = 'service_role' OR _user_id = (SELECT auth.uid())
         OR (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) AND public.empresa_acessivel(_empresa_id)))
  LIMIT 1;
$function$;
CREATE OR REPLACE FUNCTION public.definir_empresa_padrao(_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ativo boolean;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem definir a empresa padrão';
  END IF;

  SELECT COALESCE(ativo, true) INTO v_ativo FROM public.empresas WHERE id = _empresa_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(_empresa_id) THEN
    RAISE EXCEPTION 'Empresa inexistente';
  END IF;
  IF NOT v_ativo THEN
    RAISE EXCEPTION 'Empresa inativa não pode ser a padrão';
  END IF;

  UPDATE public.empresas SET is_padrao = true WHERE id = _empresa_id;

  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, new_data, details)
  VALUES (auth.uid(), 'EMPRESA_PADRAO_DEFINIDA', 'empresas', _empresa_id::text,
          jsonb_build_object('empresa_id', _empresa_id), 'Empresa padrão alterada');

  RETURN jsonb_build_object('ok', true, 'empresa_id', _empresa_id);
END;
$function$;
CREATE OR REPLACE FUNCTION public.get_asaas_payment_stats(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.empresa_acessivel(p_empresa_id) THEN
    RAISE EXCEPTION 'Acesso negado: usuário sem vínculo com a empresa informada.';
  END IF;

  SELECT jsonb_build_object(
    'empresa_id',           p_empresa_id,
    'total_pagamentos',     COUNT(*),
    'total_pago',           COALESCE(SUM(CASE WHEN status IN ('RECEIVED','CONFIRMED','RECEIVED_IN_CASH') THEN valor ELSE 0 END), 0),
    'total_pendente',       COALESCE(SUM(CASE WHEN status IN ('PENDING','AWAITING_RISK_ANALYSIS') THEN valor ELSE 0 END), 0),
    'total_vencido',        COALESCE(SUM(CASE WHEN status = 'OVERDUE' THEN valor ELSE 0 END), 0),
    'total_cancelado',      COALESCE(SUM(CASE WHEN status IN ('DELETED','CANCELED') THEN valor ELSE 0 END), 0),
    'total_reembolsado',    COALESCE(SUM(CASE WHEN status IN ('REFUNDED','REFUND_REQUESTED') THEN valor ELSE 0 END), 0),
    'valor_liquido_recebido', COALESCE(SUM(CASE WHEN status IN ('RECEIVED','CONFIRMED','RECEIVED_IN_CASH') THEN COALESCE(valor_liquido, valor) ELSE 0 END), 0),
    'qtd_pago',             COUNT(*) FILTER (WHERE status IN ('RECEIVED','CONFIRMED','RECEIVED_IN_CASH')),
    'qtd_pendente',         COUNT(*) FILTER (WHERE status IN ('PENDING','AWAITING_RISK_ANALYSIS')),
    'qtd_vencido',          COUNT(*) FILTER (WHERE status = 'OVERDUE'),
    'qtd_cancelado',        COUNT(*) FILTER (WHERE status IN ('DELETED','CANCELED')),
    'ticket_medio_pago',    COALESCE(AVG(valor) FILTER (WHERE status IN ('RECEIVED','CONFIRMED','RECEIVED_IN_CASH')), 0),
    'proximo_vencimento',   MIN(data_vencimento) FILTER (WHERE status IN ('PENDING','AWAITING_RISK_ANALYSIS')),
    'ultimo_recebimento',   MAX(data_pagamento) FILTER (WHERE status IN ('RECEIVED','CONFIRMED','RECEIVED_IN_CASH')),
    'gerado_em',            now()
  )
  INTO v_result
  FROM public.asaas_payments
  WHERE empresa_id = p_empresa_id;

  RETURN COALESCE(v_result, jsonb_build_object(
    'empresa_id', p_empresa_id,
    'total_pagamentos', 0,
    'gerado_em', now()
  ));
END;
$function$;
