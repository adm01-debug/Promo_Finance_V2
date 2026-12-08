-- Etapas 009-013 (docs/qa/04-PLANO.md) / ACH-DB-01 -- lote do predicado unico
-- de isolamento por empresa.
--
-- PROBLEMA: 66 policies no schema `public` ainda decidem acesso por uma
-- subconsulta LITERAL a `user_empresas`, e a maioria delas acrescenta
--   OR EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
-- o que concede a QUALQUER `admin` GLOBAL acesso a TODAS as empresas, mesmo sem
-- vinculo ativo. Outras policies ja delegam a `empresa_membro_ativo()`, que por
-- sua vez e so um apelido de `empresa_acessivel()` -- ficam fora do inventario
-- so porque a metrica (scripts/integrity/16_isolamento_empresa.sql) e textual.
--
-- Esta migration troca, policy por policy, o predicado legado por
-- `public.empresa_acessivel(empresa_id)`, que exige vinculo ATIVO em
-- `user_empresas` e devolve `false` para `empresa_id` nulo. Nada mais da
-- expressao e alterado: o que era `has_role(...) AND <legado>` continua com o
-- mesmo `has_role`, apenas com o predicado de tenant correto.
--
-- NAO muda: nome da policy, comando, permissividade e papeis (`roles`) --
-- `ALTER POLICY` preserva todos eles. Idempotente: reaplicar com a mesma
-- definicao nao tem efeito.
--
-- MEDIDO EM PRODUCAO antes (2026-12-04, leitura): 3 usuarios, 3 vinculos
-- ativos, 0 admins sem vinculo ativo -- a troca nao retira acesso de ninguem
-- que ja use o sistema. A policy piloto de `movimentacoes` entrou em
-- 20261209090000_isolamento_piloto_movimentacoes.sql (etapa 002).
--
-- Verificacao: `bash scripts/db/replay-migrations.sh` (do zero) e
-- `scripts/integrity/16_isolamento_empresa.sql` com expected=0 depois do lote.

BEGIN;

-- acoes_recomendadas (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."acoes_recomendadas"
  USING (public.empresa_acessivel(empresa_id));

-- acordos_parcelamento (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."acordos_parcelamento"
  USING (public.empresa_acessivel(empresa_id));

-- alert_configurations (4 policy(ies))
ALTER POLICY "alert_configurations_tenant_delete" ON public."alert_configurations"
  USING ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role))));
ALTER POLICY "alert_configurations_tenant_insert" ON public."alert_configurations"
  WITH CHECK ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role) OR has_role(( SELECT auth.uid()), 'operacional'::app_role))));
ALTER POLICY "alert_configurations_tenant_select" ON public."alert_configurations"
  USING (public.empresa_acessivel(empresa_id));
ALTER POLICY "alert_configurations_tenant_update" ON public."alert_configurations"
  USING ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role) OR has_role(( SELECT auth.uid()), 'operacional'::app_role))))
  WITH CHECK (public.empresa_acessivel(empresa_id));

-- alertas_preditivos (1 policy(ies))
ALTER POLICY "alertas_preditivos_empresa_select" ON public."alertas_preditivos"
  USING (public.empresa_acessivel(empresa_id));

-- alertas_tributarios (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."alertas_tributarios"
  USING (public.empresa_acessivel(empresa_id));

-- alerts (4 policy(ies))
ALTER POLICY "alerts_tenant_delete" ON public."alerts"
  USING ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role))));
ALTER POLICY "alerts_tenant_insert" ON public."alerts"
  WITH CHECK ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role) OR has_role(( SELECT auth.uid()), 'operacional'::app_role))));
ALTER POLICY "alerts_tenant_select" ON public."alerts"
  USING (public.empresa_acessivel(empresa_id));
ALTER POLICY "alerts_tenant_update" ON public."alerts"
  USING ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role) OR has_role(( SELECT auth.uid()), 'operacional'::app_role))))
  WITH CHECK (public.empresa_acessivel(empresa_id));

-- anomalias_detectadas (1 policy(ies))
ALTER POLICY "anomalias_detectadas_empresa_select" ON public."anomalias_detectadas"
  USING (public.empresa_acessivel(empresa_id));

-- apuracoes_tributarias (1 policy(ies))
ALTER POLICY "apuracoes_tributarias_empresa_select" ON public."apuracoes_tributarias"
  USING (public.empresa_acessivel(empresa_id));

-- asaas_customers (1 policy(ies))
ALTER POLICY "asaas_customers_empresa_select" ON public."asaas_customers"
  USING (public.empresa_acessivel(empresa_id));

-- asaas_payments (1 policy(ies))
ALTER POLICY "asaas_payments_empresa_select" ON public."asaas_payments"
  USING (public.empresa_acessivel(empresa_id));

-- asaas_reconciliation_suggestions (1 policy(ies))
ALTER POLICY "asaas_recon_empresa_select" ON public."asaas_reconciliation_suggestions"
  USING (public.empresa_acessivel(empresa_id));

-- asaas_transfers (1 policy(ies))
ALTER POLICY "asaas_transfers_empresa_select" ON public."asaas_transfers"
  USING (public.empresa_acessivel(empresa_id));

-- auditoria_financeira (1 policy(ies))
ALTER POLICY "auditoria_financeira_empresa_select" ON public."auditoria_financeira"
  USING (public.empresa_acessivel(empresa_id));

-- bitrix_field_mappings (1 policy(ies))
ALTER POLICY "bitrix_field_mappings_empresa_select" ON public."bitrix_field_mappings"
  USING (public.empresa_acessivel(empresa_id));

-- bitrix_sync_logs (1 policy(ies))
ALTER POLICY "bitrix_sync_logs_empresa_select" ON public."bitrix_sync_logs"
  USING (public.empresa_acessivel(empresa_id));

-- bloqueios_duplicidade (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."bloqueios_duplicidade"
  USING (public.empresa_acessivel(empresa_id));

-- boletos (1 policy(ies))
ALTER POLICY "boletos_grupo_select" ON public."boletos"
  USING (((empresa_id IS NOT NULL) AND (public.empresa_acessivel(empresa_id))));

-- centros_custo (1 policy(ies))
ALTER POLICY "centros_custo_empresa_select" ON public."centros_custo"
  USING (public.empresa_acessivel(empresa_id));

-- clientes (4 policy(ies))
ALTER POLICY "Operacional+ can manage clientes" ON public."clientes"
  USING ((has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(empresa_id)))
  WITH CHECK ((has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(empresa_id)));
ALTER POLICY "clientes_grupo_select" ON public."clientes"
  USING (((empresa_id IS NOT NULL) AND (public.empresa_acessivel(empresa_id))));
ALTER POLICY "clientes_tenant_delete" ON public."clientes"
  USING ((has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(empresa_id)));
ALTER POLICY "clientes_tenant_update" ON public."clientes"
  USING ((has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(empresa_id)))
  WITH CHECK ((has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(empresa_id)));

-- configuracoes_aprovacao (1 policy(ies))
ALTER POLICY "configuracoes_aprovacao_empresa_select" ON public."configuracoes_aprovacao"
  USING (public.empresa_acessivel(empresa_id));

-- configuracoes_duplicidade (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."configuracoes_duplicidade"
  USING (public.empresa_acessivel(empresa_id));

-- contas_bancarias (1 policy(ies))
ALTER POLICY "contas_bancarias_empresa_select" ON public."contas_bancarias"
  USING (public.empresa_acessivel(empresa_id));

-- contas_pagar (1 policy(ies))
ALTER POLICY "contas_pagar_empresa_select" ON public."contas_pagar"
  USING (public.empresa_acessivel(empresa_id));

-- contas_receber (1 policy(ies))
ALTER POLICY "contas_receber_empresa_select" ON public."contas_receber"
  USING (public.empresa_acessivel(empresa_id));

-- contratos (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."contratos"
  USING (public.empresa_acessivel(empresa_id));

-- divergencias_conciliacao (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."divergencias_conciliacao"
  USING (public.empresa_acessivel(empresa_id));

-- execucoes_cobranca (1 policy(ies))
ALTER POLICY "execucoes_cobranca_empresa_all" ON public."execucoes_cobranca"
  USING (public.empresa_acessivel(empresa_id))
  WITH CHECK (public.empresa_acessivel(empresa_id));

-- faturamento_mensal (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."faturamento_mensal"
  USING (public.empresa_acessivel(empresa_id));

-- fila_cobrancas (1 policy(ies))
ALTER POLICY "fila_cobrancas_empresa_select" ON public."fila_cobrancas"
  USING (public.empresa_acessivel(empresa_id));

-- fluxos_aprovacao_niveis (1 policy(ies))
ALTER POLICY "Access by empresa_id" ON public."fluxos_aprovacao_niveis"
  USING (public.empresa_acessivel(empresa_id));

-- folha_pagamento (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."folha_pagamento"
  USING (public.empresa_acessivel(empresa_id));

-- formas_pagamento (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."formas_pagamento"
  USING (public.empresa_acessivel(empresa_id));

-- health_scores_operacionais (1 policy(ies))
ALTER POLICY "health_scores_empresa_select" ON public."health_scores_operacionais"
  USING (public.empresa_acessivel(empresa_id));

-- historico_analises_preditivas (1 policy(ies))
ALTER POLICY "historico_analises_preditivas_empresa_select" ON public."historico_analises_preditivas"
  USING (public.empresa_acessivel(empresa_id));

-- historico_cobranca (1 policy(ies))
ALTER POLICY "historico_cobranca_empresa_all" ON public."historico_cobranca"
  USING (public.empresa_acessivel(empresa_id))
  WITH CHECK (public.empresa_acessivel(empresa_id));

-- historico_cobranca_whatsapp (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."historico_cobranca_whatsapp"
  USING (public.empresa_acessivel(empresa_id));

-- historico_cobrancas_boletos (1 policy(ies))
ALTER POLICY "historico_cobrancas_boletos_empresa_select" ON public."historico_cobrancas_boletos"
  USING ((conta_receber_id IN ( SELECT contas_receber.id FROM contas_receber WHERE public.empresa_acessivel(contas_receber.empresa_id))));

-- historico_score_saude (1 policy(ies))
ALTER POLICY "historico_score_saude_empresa_select" ON public."historico_score_saude"
  USING (public.empresa_acessivel(empresa_id));

-- itens_pedido_compra (1 policy(ies))
ALTER POLICY "itens_pedido_compra_empresa_select" ON public."itens_pedido_compra"
  USING ((pedido_id IN ( SELECT pedidos_compra.id FROM pedidos_compra WHERE public.empresa_acessivel(pedidos_compra.empresa_id))));

-- metas_financeiras (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."metas_financeiras"
  USING (public.empresa_acessivel(empresa_id));

-- negativacoes (1 policy(ies))
ALTER POLICY "negativacoes_empresa_select" ON public."negativacoes"
  USING (public.empresa_acessivel(empresa_id));

-- notas_fiscais (3 policy(ies))
ALTER POLICY "Operacional+ can manage notas_fiscais" ON public."notas_fiscais"
  USING ((has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(empresa_id)))
  WITH CHECK ((has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(empresa_id)));
ALTER POLICY "notas_fiscais_empresa_select" ON public."notas_fiscais"
  USING (public.empresa_acessivel(empresa_id));
ALTER POLICY "notas_fiscais_tenant_delete" ON public."notas_fiscais"
  USING ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role))));

-- notas_fiscais_itens (1 policy(ies))
ALTER POLICY "notas_fiscais_itens_mutate" ON public."notas_fiscais_itens"
  USING ((EXISTS ( SELECT 1 FROM notas_fiscais nf WHERE ((nf.id = notas_fiscais_itens.nota_fiscal_id) AND has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(nf.empresa_id)))))
  WITH CHECK ((EXISTS ( SELECT 1 FROM notas_fiscais nf WHERE ((nf.id = notas_fiscais_itens.nota_fiscal_id) AND has_any_role(( SELECT auth.uid()), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND public.empresa_acessivel(nf.empresa_id)))));

-- operacoes_tributaveis (1 policy(ies))
ALTER POLICY "operacoes_tributaveis_empresa_select" ON public."operacoes_tributaveis"
  USING (public.empresa_acessivel(empresa_id));

-- parcelas_acordo (1 policy(ies))
ALTER POLICY "parcelas_acordo_empresa_select" ON public."parcelas_acordo"
  USING ((acordo_id IN ( SELECT a.id FROM acordos_parcelamento a WHERE public.empresa_acessivel(a.empresa_id))));

-- pedidos_compra (1 policy(ies))
ALTER POLICY "pedidos_compra_empresa_select" ON public."pedidos_compra"
  USING (public.empresa_acessivel(empresa_id));

-- pix_templates (1 policy(ies))
ALTER POLICY "pix_templates_empresa_select" ON public."pix_templates"
  USING (public.empresa_acessivel(empresa_id));

-- plano_contas (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."plano_contas"
  USING (public.empresa_acessivel(empresa_id));

-- prejuizos_fiscais (1 policy(ies))
ALTER POLICY "prejuizos_fiscais_empresa_select" ON public."prejuizos_fiscais"
  USING (public.empresa_acessivel(empresa_id));

-- protestos (1 policy(ies))
ALTER POLICY "protestos_empresa_select" ON public."protestos"
  USING (public.empresa_acessivel(empresa_id));

-- recomendacoes_metas_ia (1 policy(ies))
ALTER POLICY "recomendacoes_metas_ia_empresa_select" ON public."recomendacoes_metas_ia"
  USING (public.empresa_acessivel(empresa_id));

-- regimes_simulados (2 policy(ies))
ALTER POLICY "regimes_simulados_empresa_insert" ON public."regimes_simulados"
  WITH CHECK (public.empresa_acessivel(empresa_id));
ALTER POLICY "regimes_simulados_empresa_select" ON public."regimes_simulados"
  USING (public.empresa_acessivel(empresa_id));

-- regimes_tributarios (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."regimes_tributarios"
  USING (public.empresa_acessivel(empresa_id));

-- regras_conciliacao (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."regras_conciliacao"
  USING (public.empresa_acessivel(empresa_id));

-- regras_duplicidade (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."regras_duplicidade"
  USING (public.empresa_acessivel(empresa_id));

-- regras_roteamento_financeiro (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."regras_roteamento_financeiro"
  USING (public.empresa_acessivel(empresa_id));

-- regua_cobranca (1 policy(ies))
ALTER POLICY "regua_cobranca_empresa_select" ON public."regua_cobranca"
  USING (public.empresa_acessivel(empresa_id));

-- regua_cobranca_etapas (1 policy(ies))
ALTER POLICY "regua_cobranca_etapas_empresa_select" ON public."regua_cobranca_etapas"
  USING ((regua_id IN ( SELECT regua_cobranca.id FROM regua_cobranca WHERE public.empresa_acessivel(regua_cobranca.empresa_id))));

-- regua_cobranca_status (1 policy(ies))
ALTER POLICY "Access by empresa_id" ON public."regua_cobranca_status"
  USING (public.empresa_acessivel(empresa_id));

-- resumos_executivos_semanais (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."resumos_executivos_semanais"
  USING (public.empresa_acessivel(empresa_id));

-- risk_rules (4 policy(ies))
ALTER POLICY "risk_rules_tenant_delete" ON public."risk_rules"
  USING ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role))));
ALTER POLICY "risk_rules_tenant_insert" ON public."risk_rules"
  WITH CHECK ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role) OR has_role(( SELECT auth.uid()), 'operacional'::app_role))));
ALTER POLICY "risk_rules_tenant_select" ON public."risk_rules"
  USING (public.empresa_acessivel(empresa_id));
ALTER POLICY "risk_rules_tenant_update" ON public."risk_rules"
  USING ((public.empresa_acessivel(empresa_id) AND (has_role(( SELECT auth.uid()), 'admin'::app_role) OR has_role(( SELECT auth.uid()), 'financeiro'::app_role) OR has_role(( SELECT auth.uid()), 'operacional'::app_role))))
  WITH CHECK (public.empresa_acessivel(empresa_id));

-- split_payment_transacoes (3 policy(ies))
ALTER POLICY "split_payment_empresa_insert" ON public."split_payment_transacoes"
  WITH CHECK (public.empresa_acessivel(empresa_id));
ALTER POLICY "split_payment_empresa_select" ON public."split_payment_transacoes"
  USING (public.empresa_acessivel(empresa_id));
ALTER POLICY "split_payment_empresa_update" ON public."split_payment_transacoes"
  USING (public.empresa_acessivel(empresa_id))
  WITH CHECK (public.empresa_acessivel(empresa_id));

-- templates_cobranca (1 policy(ies))
ALTER POLICY "templates_cobranca_empresa_select" ON public."templates_cobranca"
  USING (public.empresa_acessivel(empresa_id));

-- transacoes_bancarias (1 policy(ies))
ALTER POLICY "transacoes_bancarias_empresa_select" ON public."transacoes_bancarias"
  USING ((conta_bancaria_id IN ( SELECT contas_bancarias.id FROM contas_bancarias WHERE public.empresa_acessivel(contas_bancarias.empresa_id))));

-- transferencias (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."transferencias"
  USING (public.empresa_acessivel(empresa_id));

-- vendedores (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."vendedores"
  USING (public.empresa_acessivel(empresa_id));

-- verificacoes_conformidade (1 policy(ies))
ALTER POLICY "Access by empresa_id" ON public."verificacoes_conformidade"
  USING (public.empresa_acessivel(empresa_id));

-- whatsapp_conversas (1 policy(ies))
ALTER POLICY "Empresa-based access" ON public."whatsapp_conversas"
  USING (public.empresa_acessivel(empresa_id));

COMMIT;
