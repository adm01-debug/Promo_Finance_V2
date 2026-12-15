-- Etapas 021 e 022 (docs/qa/04-PLANO.md, ACH-DB-04) - segunda metade do
-- vocabulario unico de papeis.
--
-- A migration 20261210130000_policies_vocabulario_unico.sql fechou 17 tabelas
-- e terminou com uma conferencia que ABORTA se qualquer policy do schema ainda
-- citar rotulo aposentado. Medido em producao (pg_policies,
-- bwwbeyolnnzppeuhgkcd, 2026-12-13): depois daquela lista sobravam 10 policies
-- em 4 tabelas - alert_configurations (3), alerts (3), risk_rules (3) e
-- notas_fiscais_tenant_delete (1). Sem esta migration a conferencia da 021
-- aborta o deploy.
--
-- Mesmo mapa 1:1 de PESSOAS decidido na etapa 016 (ver "Decisao" em
-- docs/qa/06-MATRIZ_PAPEIS.md):
--   manager  -> financeiro
--   operator -> operacional
--   viewer   -> visualizador
--   admin, contador: ficam
--
-- Aqui as policies usam `has_role(auth.uid(), ...)` (forma A da matriz), entao
-- a troca e literal no predicado de papel. Os predicados de empresa
-- (`empresa_membro_ativo`) ficam byte a byte iguais, exceto
-- `notas_fiscais_tenant_delete`, que carregava o furo documentado na etapa 019
-- (`empresa_acessivel(empresa_id)` sem papel nenhum) - ele passa a exigir o
-- papel que a irma `notas_fiscais_tenant_update` ja exigia.
--
-- Reverter: os textos originais estao em docs/qa/06-MATRIZ_PAPEIS.md e na
-- captura pre-migration registrada no ledger 243.
--
-- Etapa 022 nao entra aqui: o enum `app_role` so perde os rotulos quando
-- `user_empresas.role` e `user_roles.role` estiverem convertidos, e isso e DDL
-- destrutiva com janela propria (regra 8 do dono).

-- alert_configurations
DROP POLICY IF EXISTS alert_configurations_tenant_delete ON public.alert_configurations;
CREATE POLICY alert_configurations_tenant_delete ON public.alert_configurations AS PERMISSIVE FOR DELETE TO authenticated USING ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role))));
DROP POLICY IF EXISTS alert_configurations_tenant_insert ON public.alert_configurations;
CREATE POLICY alert_configurations_tenant_insert ON public.alert_configurations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role) OR has_role(auth.uid(), 'operacional'::app_role))));
DROP POLICY IF EXISTS alert_configurations_tenant_update ON public.alert_configurations;
CREATE POLICY alert_configurations_tenant_update ON public.alert_configurations AS PERMISSIVE FOR UPDATE TO authenticated USING ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role) OR has_role(auth.uid(), 'operacional'::app_role)))) WITH CHECK (empresa_membro_ativo(empresa_id));

-- alerts
DROP POLICY IF EXISTS alerts_tenant_delete ON public.alerts;
CREATE POLICY alerts_tenant_delete ON public.alerts AS PERMISSIVE FOR DELETE TO authenticated USING ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role))));
DROP POLICY IF EXISTS alerts_tenant_insert ON public.alerts;
CREATE POLICY alerts_tenant_insert ON public.alerts AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role) OR has_role(auth.uid(), 'operacional'::app_role))));
DROP POLICY IF EXISTS alerts_tenant_update ON public.alerts;
CREATE POLICY alerts_tenant_update ON public.alerts AS PERMISSIVE FOR UPDATE TO authenticated USING ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role) OR has_role(auth.uid(), 'operacional'::app_role)))) WITH CHECK (empresa_membro_ativo(empresa_id));

-- notas_fiscais
DROP POLICY IF EXISTS notas_fiscais_tenant_delete ON public.notas_fiscais;
CREATE POLICY notas_fiscais_tenant_delete ON public.notas_fiscais AS PERMISSIVE FOR DELETE TO authenticated USING ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role))));

-- risk_rules
DROP POLICY IF EXISTS risk_rules_tenant_delete ON public.risk_rules;
CREATE POLICY risk_rules_tenant_delete ON public.risk_rules AS PERMISSIVE FOR DELETE TO authenticated USING ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role))));
DROP POLICY IF EXISTS risk_rules_tenant_insert ON public.risk_rules;
CREATE POLICY risk_rules_tenant_insert ON public.risk_rules AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role) OR has_role(auth.uid(), 'operacional'::app_role))));
DROP POLICY IF EXISTS risk_rules_tenant_update ON public.risk_rules;
CREATE POLICY risk_rules_tenant_update ON public.risk_rules AS PERMISSIVE FOR UPDATE TO authenticated USING ((empresa_membro_ativo(empresa_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'financeiro'::app_role) OR has_role(auth.uid(), 'operacional'::app_role)))) WITH CHECK (empresa_membro_ativo(empresa_id));

-- Conferencia obrigatoria da etapa 021: o schema nao pode mais citar rotulo
-- aposentado em nenhuma policy.
DO $chk$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname='public'
                AND (coalesce(qual,'') || coalesce(with_check,'')) ~ '(manager|operator|viewer)') THEN
    RAISE EXCEPTION 'ABORTADO: ainda ha policy citando rotulo aposentado da etapa 022';
  END IF;
END
$chk$;
