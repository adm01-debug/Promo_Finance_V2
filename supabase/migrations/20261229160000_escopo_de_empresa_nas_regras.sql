-- Escopo de empresa nas regras de acesso (E121).
--
-- A regra entra como RESTRICTIVE: soma-se às que já existem e vale também para as que vierem.
-- Linha sem empresa continua como estava. Quem não tem `empresa_id` segue a tabela-mãe, que
-- já é lida com a regra dela. O alcance do administrador não muda aqui.

-- 1. A empresa da linha, ou da tabela-mãe, tem de ser acessível --------------------------------
-- O banco real já tem esta coluna, com chave e índice; numa montagem do zero ela faltava.
ALTER TABLE public.expert_conversations ADD COLUMN IF NOT EXISTS empresa_id uuid REFERENCES public.empresas(id);
CREATE INDEX IF NOT EXISTS idx_expert_conversations_empresa_id ON public.expert_conversations (empresa_id);
DROP POLICY IF EXISTS so_empresa_acessivel ON public.expert_conversations;
CREATE POLICY so_empresa_acessivel ON public.expert_conversations AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.kpis_operacionais;
CREATE POLICY so_empresa_acessivel ON public.kpis_operacionais AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));
-- `::uuid`: na montagem do zero esta coluna é texto; no banco real já é uuid e a conversão some.
DROP POLICY IF EXISTS so_empresa_acessivel ON public.user_filter_presets;
CREATE POLICY so_empresa_acessivel ON public.user_filter_presets AS RESTRICTIVE FOR ALL TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id::uuid))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id::uuid));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.extrato_bancario;
CREATE POLICY so_empresa_acessivel ON public.extrato_bancario AS RESTRICTIVE FOR ALL TO authenticated
  USING (conta_bancaria_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_bancarias x WHERE x.id = conta_bancaria_id))
  WITH CHECK (conta_bancaria_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_bancarias x WHERE x.id = conta_bancaria_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.historico_cobrancas_boletos;
CREATE POLICY so_empresa_acessivel ON public.historico_cobrancas_boletos AS RESTRICTIVE FOR ALL TO authenticated
  USING ((conta_receber_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_receber x WHERE x.id = conta_receber_id))
         AND (boleto_id IS NULL OR EXISTS (SELECT 1 FROM public.boletos x WHERE x.id = boleto_id)))
  WITH CHECK ((conta_receber_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_receber x WHERE x.id = conta_receber_id))
         AND (boleto_id IS NULL OR EXISTS (SELECT 1 FROM public.boletos x WHERE x.id = boleto_id)));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.logs_baixa_automatica;
CREATE POLICY so_empresa_acessivel ON public.logs_baixa_automatica AS RESTRICTIVE FOR ALL TO authenticated
  USING (conta_receber_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_receber x WHERE x.id = conta_receber_id))
  WITH CHECK (conta_receber_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_receber x WHERE x.id = conta_receber_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.solicitacoes_aprovacao;
CREATE POLICY so_empresa_acessivel ON public.solicitacoes_aprovacao AS RESTRICTIVE FOR ALL TO authenticated
  USING (conta_pagar_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_pagar x WHERE x.id = conta_pagar_id))
  WITH CHECK (conta_pagar_id IS NULL OR EXISTS (SELECT 1 FROM public.contas_pagar x WHERE x.id = conta_pagar_id));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.saved_filter_subscriptions;
CREATE POLICY so_empresa_acessivel ON public.saved_filter_subscriptions AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saved_filters x WHERE x.id = saved_filter_id))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saved_filters x WHERE x.id = saved_filter_id));

-- 2. As mesmas, sem mexer no alcance do administrador ------------------------------------------
DROP POLICY IF EXISTS so_empresa_acessivel ON public.budgets;
CREATE POLICY so_empresa_acessivel ON public.budgets AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (company_id IS NULL OR public.empresa_acessivel(company_id)))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (company_id IS NULL OR public.empresa_acessivel(company_id)));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.saved_filters;
CREATE POLICY so_empresa_acessivel ON public.saved_filters AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (empresa_id IS NULL OR public.empresa_acessivel(empresa_id)))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (empresa_id IS NULL OR public.empresa_acessivel(empresa_id)));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.solicitacoes_lgpd;
CREATE POLICY so_empresa_acessivel ON public.solicitacoes_lgpd AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (empresa_id IS NULL OR public.empresa_acessivel(empresa_id)))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (empresa_id IS NULL OR public.empresa_acessivel(empresa_id)));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.aprovacao_comentarios;
CREATE POLICY so_empresa_acessivel ON public.aprovacao_comentarios AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (solicitacao_id IS NULL OR EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id)))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (solicitacao_id IS NULL OR EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id)));
DROP POLICY IF EXISTS so_empresa_acessivel ON public.aprovacao_assinaturas;
CREATE POLICY so_empresa_acessivel ON public.aprovacao_assinaturas AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id)))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao x WHERE x.id = solicitacao_id)));

-- 3. Configuração do Asaas: ler é do financeiro, gravar é do administrador -----------------
ALTER POLICY asaas_config_select_financeiro ON public.asaas_config
  USING (public.empresa_acessivel(empresa_id)
         AND public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]));
ALTER POLICY asaas_config_insert_admin ON public.asaas_config
  WITH CHECK (public.empresa_acessivel(empresa_id) AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
ALTER POLICY asaas_config_update_admin ON public.asaas_config
  USING (public.empresa_acessivel(empresa_id) AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.empresa_acessivel(empresa_id) AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- 4. Regra fiscal do grupo: todo usuário lê, o administrador mantém ----------------------------
ALTER POLICY elisao_regras_creditos_admin ON public.elisao_regras_creditos
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- 5. Funções ------------------------------------------------------------------------------------
-- Papel de outra pessoa numa empresa: só o servidor, a própria pessoa e o administrador perguntam.
CREATE OR REPLACE FUNCTION public.user_role_in_empresa(_user_id uuid, _empresa_id uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT role FROM public.user_empresas
  WHERE user_id = _user_id AND empresa_id = _empresa_id AND ativo = true
    AND ((SELECT auth.role()) = 'service_role' OR _user_id = (SELECT auth.uid())
         OR (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION public.user_role_in_empresa(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_role_in_empresa(uuid, uuid) TO authenticated, service_role;

-- Versões antigas, quando existirem: ficam só para o servidor. A tela, o agendamento e o gatilho
-- usam as atuais.
DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['public.processar_regua_cobranca(uuid)', 'public.gerar_alertas_pendencias_conciliacao()',
                           'public.registrar_evento_receber(uuid,text,jsonb)', 'public.get_user_role(uuid)'] LOOP
    IF to_regprocedure(f) IS NOT NULL THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', to_regprocedure(f));
    END IF;
  END LOOP;
END $$;
