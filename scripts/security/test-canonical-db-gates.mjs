#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const EXPECTED_PROJECT_REF = 'bwwbeyolnnzppeuhgkcd';

export const REQUIRED_MIGRATIONS = Object.freeze([
  '20260826010000',
  '20260826020000',
  '20260826030000',
  '20260826040000',
  '20260826050000',
  '20260912100000',
]);

export const EXPECTED_FUNCTION_PRIVILEGES = Object.freeze([
  { functionName: 'public.exec_sql(sql text)', expected: freezeMatrix() },
  {
    functionName: 'public.capture_pg_stat_statements_baseline(p_label text)',
    expected: freezeMatrix(),
  },
  { functionName: 'public.capture_slow_queries(threshold_ms numeric)', expected: freezeMatrix() },
  { functionName: 'public.monitor_table_bloat()', expected: freezeMatrix() },
  { functionName: 'public.snapshot_table_bloat()', expected: freezeMatrix() },
  { functionName: 'public.refresh_performance_alerts_weekly()', expected: freezeMatrix() },
  { functionName: 'public.sefaz_run_observability_checks()', expected: freezeMatrix() },
  {
    functionName:
      'public.nfe_apply_manifestacao(p_chave text, p_tipo_evento text, p_codigo_evento text, p_sequencial integer, p_data_evento timestamp with time zone, p_protocolo text, p_justificativa text, p_status_retorno text, p_motivo_retorno text, p_novo_status nfe_manifestacao_status, p_raw jsonb)',
    expected: freezeMatrix(),
  },
  {
    functionName:
      'public.nfe_create_conta_pagar_from_nfe(p_nfe_id uuid, p_data_vencimento date, p_categoria_id uuid)',
    expected: freezeMatrix(),
  },
  {
    functionName: 'public.nfe_link_conta_pagar(p_nfe_id uuid, p_conta_pagar_id uuid)',
    expected: freezeMatrix(),
  },
  { functionName: 'public.nfe_suggest_contas_pagar(p_nfe_id uuid)', expected: freezeMatrix() },
  { functionName: 'public.nfe_unlink_conta_pagar(p_nfe_id uuid)', expected: freezeMatrix() },
  // confirmar_conciliacao(6 args) foi removida de propósito por
  // 20260902170000_fix_rpcs_security_definer_sem_escopo.sql (SECURITY DEFINER
  // sem escopo de empresa); não deve existir no canônico.
  {
    functionName:
      'public.confirmar_conciliacao_manual(p_transacao_id uuid, p_conta_pagar_id uuid, p_conta_receber_id uuid, p_ajuste_centavos numeric)',
    expected: freezeMatrix(),
  },
  {
    functionName:
      'public.desfazer_conciliacao(p_conciliacao_id uuid, p_transacao_id uuid, p_user_id uuid)',
    expected: freezeMatrix(),
  },
  {
    functionName: 'public.desfazer_conciliacao_manual(p_transacao_id uuid)',
    expected: freezeMatrix(),
  },
  {
    functionName:
      'public.generate_reconciliation_suggestions(p_empresa_id uuid, p_transaction_date date, p_transaction_value numeric, p_transaction_id uuid)',
    expected: freezeMatrix(),
  },
  {
    functionName: 'public.get_acessos_suspeitos(_horas integer, _somente_abertos boolean)',
    // Painel administrativo: o corpo da RPC valida has_role(auth.uid(), 'admin').
    // A ACL precisa permitir a chamada autenticada, mas nunca anon/PUBLIC.
    expected: freezeAdminClientMatrix(),
  },
  {
    functionName: 'public.get_integrity_alerts(p_limit integer, p_incluir_resolvidos boolean)',
    // Painel administrativo: o corpo da RPC valida has_role(auth.uid(), 'admin').
    // A ACL precisa permitir a chamada autenticada, mas nunca anon/PUBLIC.
    expected: freezeAdminClientMatrix(),
  },
]);

export const EXPECTED_FIXED_POLICIES = Object.freeze([
  {
    tableName: 'kpis_operacionais',
    policyName: 'kpis_operacionais_owner',
    cmd: 'ALL',
    rolesCsv: 'authenticated',
    qualMustInclude: ['user_id = auth.uid()'],
    withCheckMustInclude: ['user_id = auth.uid()'],
  },
  {
    tableName: 'scim_setup_checklist',
    policyName: 'scim_checklist_own',
    cmd: 'ALL',
    rolesCsv: 'authenticated',
    qualMustInclude: ['user_id = auth.uid()'],
    withCheckMustInclude: ['user_id = auth.uid()'],
  },
  {
    tableName: 'simulacao_tributos_detalhados',
    policyName: 'sim_trib_acesso',
    cmd: 'ALL',
    rolesCsv: 'authenticated',
    qualMustInclude: ['simulacoes', 'empresa_acessivel', 'simulacao_id'],
    withCheckMustInclude: ['simulacoes', 'empresa_acessivel', 'simulacao_id'],
  },
  {
    tableName: 'sso_sandbox_runs',
    policyName: 'sso_sandbox_runs_admin',
    cmd: 'ALL',
    rolesCsv: 'authenticated',
    qualMustInclude: ["has_role(auth.uid(),'admin'::app_role)"],
    withCheckMustInclude: ["has_role(auth.uid(),'admin'::app_role)", 'created_by = auth.uid()'],
  },
]);

export const ALLOWED_LITERAL_TRUE_POLICIES = Object.freeze([
  allowPolicy('allowed_countries', 'Public read', 'SELECT', 'authenticated'),
  allowPolicy(
    'aliquotas_interestaduais',
    'aliq_inter_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy(
    'aliquotas_internas_uf',
    'aliq_internas_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy(
    'aliquotas_iss_municipal',
    'aliq_iss_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy('benchmarks_setoriais', 'benchmarks_select', 'SELECT', 'authenticated'),
  allowPolicy('beneficios_fiscais', 'beneficios_select_authenticated', 'SELECT', 'authenticated'),
  // 20261209200000_duplicidade_motor_sem_cnpj_e_policy.sql: a motor de
  // duplicidade grava o bloqueio via service_role, que ja ignora RLS — `true`
  // aqui e a forma explicita, nao uma policy aberta a usuario final.
  allowPolicy(
    'bloqueios_duplicidade',
    'bloqueios_duplicidade_service_all',
    'ALL',
    'service_role'
  ),
  allowPolicy(
    'bitrix_oauth_tokens',
    'bitrix_oauth_tokens_service_role_only',
    'ALL',
    'service_role'
  ),
  allowPolicy('bling_tokens', 'bling_tokens_service_role_only', 'ALL', 'service_role'),
  allowPolicy(
    'ci_security_gate_events',
    'Service role manages CI security gate events',
    'ALL',
    'service_role'
  ),
  allowPolicy('cnaes', 'cnaes_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy('cnpja_cache', 'cnpja_cache_service_role_only', 'ALL', 'service_role'),
  allowPolicy('estrategias_elisao', 'estrategias_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy(
    'estrategias_elisao_catalogo',
    'estrategias_elisao_catalogo_select',
    'SELECT',
    'authenticated'
  ),
  allowPolicy(
    'faixas_simples_nacional',
    'faixas_simples_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  // frontend_error_anon_insert nao existe mais: a migration
  // 20260825230000_initplan_rls_e67.sql:401 reescreveu a policy como
  // frontend_error_user_insert TO authenticated. A entrada antiga virava
  // "ausentes" no gate e derrubava todo CI.
  allowPolicy('integrity_alerts', 'integrity_alerts_service_all', 'ALL', 'service_role'),
  allowPolicy('itens_lista_iss', 'itens_iss_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy('ncms', 'ncms_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy('protocolos_st', 'protocolos_st_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy(
    'protocolos_st_ncms',
    'protocolos_st_ncms_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy(
    'protocolos_st_ufs',
    'protocolos_st_ufs_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy('ufs', 'ufs_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy('elisao_regras_creditos', 'regras_creditos_leitura', 'SELECT', 'authenticated'),
  allowPolicy(
    'asaas_payment_links',
    'Service role full access asaas_payment_links',
    'ALL',
    'service_role'
  ),
  allowPolicy(
    'catalogo_cclasstrib',
    'catalogo_cclasstrib_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy('catalogo_cclasstrib', 'catalogo_cclasstrib_service_role_all', 'ALL', 'service_role'),
  allowPolicy('catalogo_ncm', 'catalogo_ncm_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy('catalogo_ncm', 'catalogo_ncm_service_role_all', 'ALL', 'service_role'),
  allowPolicy('catalogo_nbs', 'catalogo_nbs_select_authenticated', 'SELECT', 'authenticated'),
  allowPolicy('catalogo_nbs', 'catalogo_nbs_service_role_all', 'ALL', 'service_role'),
  allowPolicy(
    'catalogo_aliquota_referencia',
    'catalogo_aliquota_referencia_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy(
    'catalogo_aliquota_referencia',
    'catalogo_aliquota_referencia_service_role_all',
    'ALL',
    'service_role'
  ),
  allowPolicy(
    'catalogo_fundamentacao',
    'catalogo_fundamentacao_select_authenticated',
    'SELECT',
    'authenticated'
  ),
  allowPolicy(
    'catalogo_fundamentacao',
    'catalogo_fundamentacao_service_role_all',
    'ALL',
    'service_role'
  ),
]);

// Policies que ainda repetem a subconsulta de pertencimento inline em vez de
// `empresa_acessivel(empresa_id)`. Esta lista e DIVIDA REGISTRADA, nao excecao
// permanente: nasceu com as policies medidas em 2026-12-04 e cada etapa do lote
// (001, 002, 009 a 013) remove as linhas que migrou. O gate existe para impedir que
// a lista CRESCA enquanto encolhe. O ultimo campo de cada linha e a migration onde
// o texto da policy vive hoje. Regenerar: `node scripts/security/listar-dialetos-inline.mjs`.
export const ALLOWED_INLINE_TENANT_POLICIES = Object.freeze([
  allowInlineTenant(
    'acoes_recomendadas',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'acordos_parcelamento',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'alertas_preditivos',
    'alertas_preditivos_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'alertas_tributarios',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'anexos_financeiros',
    'anexos_financeiros_atualizacao_empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'anexos_financeiros',
    'anexos_financeiros_insercao_empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'anexos_financeiros',
    'anexos_financeiros_leitura_empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'anexos_financeiros',
    'anexos_financeiros_remocao_empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'anomalias_detectadas',
    'anomalias_detectadas_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'apuracoes_tributarias',
    'apuracoes_tributarias_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_config',
    'asaas_config_delete_admin',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_config',
    'asaas_config_insert_admin',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_config',
    'asaas_config_select_financeiro',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_config',
    'asaas_config_update_admin',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_customers',
    'asaas_customers_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_payments',
    'asaas_payments_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_reconciliation_suggestions',
    'asaas_recon_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'asaas_transfers',
    'asaas_transfers_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'auditoria_financeira',
    'auditoria_financeira_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'bitrix_field_mappings',
    'bitrix_field_mappings_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'bitrix_sync_logs',
    'bitrix_sync_logs_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'bloqueios_duplicidade',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'boletos',
    'boletos_grupo_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'budgets',
    'Budgets scoped by owner or empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'categorias',
    'Categorias scoped by empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'centros_custo',
    'centros_custo_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'clientes',
    'clientes_grupo_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'configuracoes_aprovacao',
    'configuracoes_aprovacao_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'configuracoes_duplicidade',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'conformidade_snapshots',
    'conformidade_snapshots_empresa_insert',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'conformidade_snapshots',
    'conformidade_snapshots_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'conformidade_snapshots',
    'conformidade_snapshots_empresa_update',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'contas_bancarias',
    'contas_bancarias_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'contas_pagar',
    'contas_pagar_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'contas_receber',
    'contas_receber_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'contratos',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'custom_field_definitions',
    'Custom field definitions scoped by empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'custom_field_values',
    'Custom field values scoped by definition empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'divergencias_conciliacao',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'empresas_certificados',
    'cert_empresa_read',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'entregas_obrigacoes',
    'entregas_obrigacoes_empresa_insert',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'entregas_obrigacoes',
    'entregas_obrigacoes_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'entregas_obrigacoes',
    'entregas_obrigacoes_empresa_update',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'evidencias_pacotes',
    'Evidencias scoped by verificacao',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'execucoes_cobranca',
    'execucoes_cobranca_empresa_all',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'faturamento_mensal',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'fila_cobrancas',
    'fila_cobrancas_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'fluxos_aprovacao_niveis',
    'Access by empresa_id',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'folha_pagamento',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'formas_pagamento',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'health_scores_operacionais',
    'health_scores_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'historico_analises_preditivas',
    'historico_analises_preditivas_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'historico_cobranca',
    'historico_cobranca_empresa_all',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'historico_cobranca_whatsapp',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'historico_cobrancas_boletos',
    'historico_cobrancas_boletos_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'historico_score_saude',
    'historico_score_saude_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'itens_pedido_compra',
    'itens_pedido_compra_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'lancamentos_contabeis',
    'Lancamentos scoped by empresa',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'metas_financeiras',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'movimentacoes',
    'Access by empresa_id',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'negativacoes',
    'negativacoes_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'nfe_recebidas',
    'nfe_rec_empresa_read',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'nfe_recebidas',
    'nfe_rec_empresa_update',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'notas_fiscais',
    'notas_fiscais_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'operacoes_tributaveis',
    'operacoes_tributaveis_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'parcelas_acordo',
    'parcelas_acordo_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'partidas_contabeis',
    'Partidas scoped by lancamento',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'pedidos_compra',
    'pedidos_compra_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'pix_templates',
    'pix_templates_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'plano_contas',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'prejuizos_fiscais',
    'prejuizos_fiscais_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'protestos',
    'protestos_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'recomendacoes_metas_ia',
    'recomendacoes_metas_ia_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regimes_simulados',
    'regimes_simulados_empresa_insert',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regimes_simulados',
    'regimes_simulados_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regimes_tributarios',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regras_conciliacao',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regras_duplicidade',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regras_roteamento_financeiro',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regua_cobranca',
    'regua_cobranca_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regua_cobranca_etapas',
    'regua_cobranca_etapas_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'regua_cobranca_status',
    'Access by empresa_id',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'resumos_executivos_semanais',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'split_payment_transacoes',
    'split_payment_empresa_insert',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'split_payment_transacoes',
    'split_payment_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'split_payment_transacoes',
    'split_payment_empresa_update',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'templates_cobranca',
    'templates_cobranca_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'transacoes_bancarias',
    'transacoes_bancarias_empresa_select',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'transferencias',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'vendedores',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'verificacoes_conformidade',
    'Access by empresa_id',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
  allowInlineTenant(
    'whatsapp_conversas',
    'Empresa-based access',
    ['user_empresas'],
    'https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations/(migration nao encontrada)'
  ),
]);

// Gate da etapa 043: policy que abre o registro quando `empresa_id IS NULL`
// transforma toda linha sem empresa em pool global (qualquer admin de qualquer
// tenant enxerga). O baseline nasce vazio: a etapa 043 zerou as duas ocorrencias
// que existiam (`acessos_suspeitos`, `analises_credito`). Policy nova que
// reintroduza o padrao reprova o PR — a saida e corrigir a policy, nao listar aqui.
export const ALLOWED_NULL_EMPRESA_POLICIES = Object.freeze([]);

// Gate da etapa 042: uma policy de escrita SEM papel ao lado de outra COM papel
// anula a exigencia de papel (PERMISSIVE soma em OR) — padrao que produziu o
// ACH-RLS-01. Cada entrada e um par tabela|policy com papel frouxo que hoje
// convive com irma que exige papel. Lista medida em producao (29 tabelas,
// 2026-12-04): so diminui. Policy frouxa nova reprova o PR.
export const ALLOWED_WRITE_WITHOUT_ROLE_POLICIES = Object.freeze([
  // Tenant-scoped sem papel: a escrita continua presa a empresa_acessivel e a
  // 20261209120000 endureceu as irmas "Owner ..."; estas linhas existem no
  // replay e a app escreve por elas. Ficam registradas aqui como divida de
  // endurecimento (exigir has_any_role) em vez de derrubar o gate.
  allowPolicy('acordos_parcelamento', 'Empresa-based access', 'ALL', 'authenticated'),
  allowPolicy('asaas_config', 'asaas_config_delete_admin', 'DELETE', 'authenticated'),
  allowPolicy('asaas_config', 'asaas_config_insert_admin', 'INSERT', 'authenticated'),
  allowPolicy('asaas_config', 'asaas_config_update_admin', 'UPDATE', 'authenticated'),
  allowPolicy('asaas_transfers', 'Admins can insert transfers', 'INSERT', 'authenticated'),
  allowPolicy('asaas_transfers', 'Admins can update transfers', 'UPDATE', 'authenticated'),
  allowPolicy('boletos', 'Owner manage boletos', 'ALL', 'authenticated'),
  allowPolicy('clientes', 'clientes_grupo_update', 'UPDATE', 'authenticated'),
  allowPolicy('clientes', 'clientes_owner_insert', 'INSERT', 'authenticated'),
  allowPolicy('clientes', 'clientes_tenant_delete', 'DELETE', 'authenticated'),
  allowPolicy('clientes', 'clientes_tenant_insert', 'INSERT', 'authenticated'),
  allowPolicy('clientes', 'clientes_tenant_update', 'UPDATE', 'authenticated'),
  allowPolicy('conciliacoes', 'conciliacoes_owner_all', 'ALL', 'authenticated'),
  allowPolicy('configuracoes_duplicidade', 'Empresa-based access', 'ALL', 'authenticated'),
  allowPolicy('conformidade_snapshots', 'conformidade_snapshots_empresa_insert', 'INSERT', 'authenticated'),
  allowPolicy('conformidade_snapshots', 'conformidade_snapshots_empresa_update', 'UPDATE', 'authenticated'),
  allowPolicy('elisao_creditos_auditoria', 'creditos_auditoria_insert', 'INSERT', 'authenticated'),
  allowPolicy('elisao_regras_creditos', 'elisao_regras_creditos_admin', 'ALL', 'authenticated'),
  allowPolicy('email_verifications', 'Users can insert own verifications', 'INSERT', 'authenticated'),
  allowPolicy('empresas', 'Owner manage empresas', 'ALL', 'authenticated'),
  allowPolicy('entregas_obrigacoes', 'entregas_obrigacoes_admin_all', 'ALL', 'authenticated'),
  allowPolicy('entregas_obrigacoes', 'entregas_obrigacoes_empresa_insert', 'INSERT', 'authenticated'),
  allowPolicy('entregas_obrigacoes', 'entregas_obrigacoes_empresa_update', 'UPDATE', 'authenticated'),
  allowPolicy('execucoes_cobranca', 'execucoes_cobranca_empresa_all', 'ALL', 'authenticated'),
  allowPolicy('fechamentos_tributarios', 'fechamentos_tributarios_all_admin', 'ALL', 'authenticated'),
  allowPolicy('historico_analises_preditivas', 'hap_user_insert', 'INSERT', 'authenticated'),
  allowPolicy('mfa_sessions', 'Users can manage own MFA sessions', 'ALL', 'authenticated'),
  allowPolicy('new_device_alerts', 'Users can insert their device alerts', 'INSERT', 'authenticated'),
  allowPolicy('notas_fiscais_ocr', 'notas_fiscais_ocr_all_admin', 'ALL', 'authenticated'),
  allowPolicy('organizacoes', 'organizacoes_insert_proprio', 'INSERT', 'authenticated'),
  allowPolicy('pagamentos_recorrentes', 'Usuários podem criar pagamentos recorrentes', 'INSERT', 'authenticated'),
  allowPolicy('password_reset_requests', 'Users can request own password reset', 'INSERT', 'authenticated'),
  allowPolicy('password_reset_tokens', 'Authenticated can insert own reset tokens', 'INSERT', 'authenticated'),
  allowPolicy('profiles', 'Users can update own profile', 'UPDATE', 'authenticated'),
  allowPolicy('regimes_simulados', 'regimes_simulados_empresa_insert', 'INSERT', 'authenticated'),
  allowPolicy('runtime_error_logs', 'Authenticated can insert error logs', 'INSERT', 'authenticated'),
  allowPolicy('saved_filters', 'saved_filters_owner_all', 'ALL', 'authenticated'),
  allowPolicy('solicitacoes_lgpd', 'solicitacoes_lgpd_user_insert', 'INSERT', 'authenticated'),
  allowPolicy('sped_contabil_arquivos', 'sped_arquivos_insert', 'INSERT', 'authenticated'),
  allowPolicy('split_payment_transacoes', 'split_payment_empresa_insert', 'INSERT', 'authenticated'),
  allowPolicy('split_payment_transacoes', 'split_payment_empresa_update', 'UPDATE', 'authenticated'),
  allowPolicy('ufs', 'admin_all', 'ALL', 'authenticated'),
  allowPolicy('user_active_filters', 'user_active_filters_owner', 'ALL', 'authenticated'),
  allowPolicy('user_devices', 'Users can insert their devices', 'INSERT', 'authenticated'),
  allowPolicy('user_devices', 'Users can manage own devices', 'ALL', 'authenticated'),
  allowPolicy('user_passkeys', 'Users can delete own passkeys', 'DELETE', 'authenticated'),
  allowPolicy('user_passkeys', 'Users can insert own passkeys', 'INSERT', 'authenticated'),
  allowPolicy('user_passkeys', 'Users can update own passkeys', 'UPDATE', 'authenticated'),
  allowPolicy('webauthn_challenges', 'Authenticated can create challenges', 'INSERT', 'authenticated'),
  allowPolicy('webauthn_challenges', 'Users can insert their challenges', 'INSERT', 'authenticated'),
  allowPolicy('webauthn_challenges', 'Users can update their challenges', 'UPDATE', 'authenticated'),
]);

// Vazio de proposito: o ultimo grant anonimo de escrita era frontend_error_logs:INSERT,
// revogado em producao (o grantee anon nao consta mais em role_table_grants). Manter a
// entrada fazia o gate acusar "ausentes" e derrubar o CI inteiro.
export const ALLOWED_ANON_WRITE_GRANTS = Object.freeze([]);

const READ_ONLY_ENDPOINT = 'https://api.supabase.com/v1/projects';

function freezeMatrix() {
  return Object.freeze({
    anon: false,
    authenticated: false,
    service_role: true,
    PUBLIC: false,
  });
}

function freezeAdminClientMatrix() {
  return Object.freeze({
    anon: false,
    authenticated: true,
    service_role: true,
    PUBLIC: false,
  });
}

function allowPolicy(tableName, policyName, cmd, rolesCsv) {
  return Object.freeze({ tableName, policyName, cmd, rolesCsv });
}

function allowInlineTenant(tableName, policyName, dialetos, origem) {
  return Object.freeze({ tableName, policyName, dialetos: Object.freeze(dialetos), origem });
}

export function readEnv(env = process.env) {
  const accessToken = env.SUPABASE_ACCESS_TOKEN;
  const projectRef = env.SUPABASE_PROJECT_REF;

  if (!accessToken) {
    throw new Error('SUPABASE_ACCESS_TOKEN ausente.');
  }

  if (!projectRef) {
    throw new Error('SUPABASE_PROJECT_REF ausente.');
  }

  if (projectRef !== EXPECTED_PROJECT_REF) {
    throw new Error(
      `Projeto incorreto para o gate canônico: esperado ${EXPECTED_PROJECT_REF}, recebido ${projectRef}.`
    );
  }

  return { accessToken, projectRef };
}

export function normalizeExpression(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/"/g, '')
    .replace(/\s+/g, '');
}

/**
 * Dialetos de pertencimento inline presentes no texto de uma policy
 * (`qual` / `with_check`). Consumido por `listar-dialetos-inline.mjs`.
 */
export function dialetosInlinePertenenca(row) {
  const texto = normalizeExpression(`${row.qual ?? ''} ${row.withCheck ?? row.with_check ?? ''}`);
  const dialetos = [];
  if (texto.includes(normalizeExpression('FROM user_empresas'))) {
    dialetos.push('user_empresas');
  }
  if (texto.includes('empresa_idfromprofiles')) {
    dialetos.push('profiles_empresa_id');
  }
  return dialetos;
}

export function normalizeRolesCsv(value) {
  return String(value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .sort()
    .join(',');
}

/**
 * Versões de migration ADICIONADAS pelo próprio PR (arquivos novos em relação à
 * base de merge).
 *
 * Existe por causa de um deadlock estrutural: este gate valida
 * `REQUIRED_MIGRATIONS` contra o banco canônico AO VIVO, mas uma migration nova
 * só chega à produção DEPOIS do merge. Um PR que adicione a migration e a
 * inscreva na lista não conseguia passar no próprio gate — ficava bloqueado
 * para sempre (foi o que travou o PR #79).
 *
 * Migrations nessa condição são "pendentes esperadas", não "ausentes".
 * Fora de um PR (sem base de merge) o conjunto é vazio e nada muda.
 */
export function pendingPrMigrations(env = process.env, runGit = defaultRunGit) {
  const baseRef = env.GITHUB_BASE_REF;
  if (!baseRef) return new Set();

  try {
    const saida = runGit([
      'diff',
      '--name-only',
      '--diff-filter=A',
      `origin/${baseRef}...HEAD`,
      '--',
      'supabase/migrations/',
    ]);
    const versoes = saida
      .split('\n')
      .map((linha) => linha.trim())
      .filter(Boolean)
      .map((caminho) => caminho.split('/').pop() ?? '')
      .map((arquivo) => arquivo.match(/^(\d{14})_/)?.[1])
      .filter(Boolean);
    return new Set(versoes);
  } catch {
    // Sem git utilizável, preferimos o comportamento estrito (nada é perdoado)
    // a arriscar deixar passar uma migration realmente ausente.
    return new Set();
  }
}

function defaultRunGit(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

export function evaluateRequiredMigrations(
  rows,
  required = REQUIRED_MIGRATIONS,
  pendentesDoPr = new Set()
) {
  const present = new Set(rows.map((row) => String(row.version)));
  const missing = required.filter((version) => !present.has(version));

  const esperadas = missing.filter((version) => pendentesDoPr.has(version));
  const ausentes = missing.filter((version) => !pendentesDoPr.has(version));

  if (ausentes.length > 0) {
    throw new Error(`Migrations obrigatórias ausentes no canônico: ${ausentes.join(', ')}.`);
  }
  if (esperadas.length > 0) {
    console.warn(
      `[canonical-db-gates] Migrations introduzidas por este PR e ainda não aplicadas ao canônico (esperado): ${esperadas.join(', ')}.`
    );
  }
  return { checked: required.length, pendingFromPr: esperadas };
}

export function evaluateFunctionPrivileges(
  functionRows,
  grantRows,
  expected = EXPECTED_FUNCTION_PRIVILEGES
) {
  const existingFunctions = new Set(functionRows.map((row) => String(row.function_name)));
  const missingFunctions = expected
    .map((entry) => entry.functionName)
    .filter((functionName) => !existingFunctions.has(functionName));

  if (missingFunctions.length > 0) {
    throw new Error(`Funções sensíveis ausentes no canônico: ${missingFunctions.join(', ')}.`);
  }

  const actualByFunction = new Map();
  for (const entry of expected) {
    actualByFunction.set(entry.functionName, {
      anon: false,
      authenticated: false,
      service_role: false,
      PUBLIC: false,
    });
  }

  for (const row of grantRows) {
    const functionName = String(row.function_name);
    const grantee = String(row.grantee);
    if (!actualByFunction.has(functionName)) {
      continue;
    }
    if (grantee in actualByFunction.get(functionName)) {
      actualByFunction.get(functionName)[grantee] = true;
    }
  }

  const failures = [];
  for (const entry of expected) {
    const actual = actualByFunction.get(entry.functionName);
    for (const [role, expectedValue] of Object.entries(entry.expected)) {
      if (actual[role] !== expectedValue) {
        failures.push(
          `${entry.functionName} -> ${role}=${actual[role]} (esperado ${expectedValue})`
        );
      }
    }
  }

  if (failures.length > 0) {
    throw new Error(`ACL divergente em funções sensíveis: ${failures.join('; ')}.`);
  }

  return { checked: expected.length };
}

export function evaluateFixedPolicies(rows, expected = EXPECTED_FIXED_POLICIES) {
  const byKey = new Map(rows.map((row) => [fixedPolicyKey(row), row]));
  const failures = [];

  for (const entry of expected) {
    const key = fixedPolicyKey(entry);
    const actual = byKey.get(key);

    if (!actual) {
      failures.push(`${entry.tableName}.${entry.policyName} ausente`);
      continue;
    }

    const actualRoles = normalizeRolesCsv(actual.roles_csv);
    if (actualRoles !== normalizeRolesCsv(entry.rolesCsv)) {
      failures.push(
        `${entry.tableName}.${entry.policyName} roles=${actualRoles} (esperado ${entry.rolesCsv})`
      );
    }

    const actualQual = normalizeExpression(actual.qual);
    const actualWithCheck = normalizeExpression(actual.with_check);

    // Conter o fragmento esperado não basta: `(user_id = auth.uid()) OR true`
    // contém o predicado e libera todas as linhas.
    for (const [campo, expressao] of [
      ['qual', actual.qual],
      ['with_check', actual.with_check],
    ]) {
      if (hasTrueDisjunction(expressao)) {
        failures.push(`${entry.tableName}.${entry.policyName} ${campo} anulado por "OR true"`);
      }
    }

    for (const fragment of entry.qualMustInclude) {
      if (!actualQual.includes(normalizeExpression(fragment))) {
        failures.push(`${entry.tableName}.${entry.policyName} qual sem "${fragment}"`);
      }
    }

    for (const fragment of entry.withCheckMustInclude) {
      if (!actualWithCheck.includes(normalizeExpression(fragment))) {
        failures.push(`${entry.tableName}.${entry.policyName} with_check sem "${fragment}"`);
      }
    }
  }

  if (failures.length > 0) {
    throw new Error(`Policies corrigidas divergentes: ${failures.join('; ')}.`);
  }

  return { checked: expected.length };
}

export function hasTrueDisjunction(value) {
  const texto = String(value ?? '').toLowerCase();
  return /\bor\s*\(*\s*true\b/.test(texto) || /\btrue\s*\)*\s*or\b/.test(texto);
}

export function evaluateLiteralTruePolicies(rows, allowlist = ALLOWED_LITERAL_TRUE_POLICIES) {
  const expectedKeys = new Set(allowlist.map(policyKey));
  const actualKeys = new Set(rows.map(policyKey));
  const unexpected = rows.filter((row) => !expectedKeys.has(policyKey(row)));
  const missing = allowlist.filter((row) => !actualKeys.has(policyKey(row)));

  if (unexpected.length > 0 || missing.length > 0) {
    const parts = [];
    if (unexpected.length > 0) {
      parts.push(
        `extras: ${unexpected.map((row) => `${row.tableName ?? row.tablename}.${row.policyName ?? row.policyname}`).join(', ')}`
      );
    }
    if (missing.length > 0) {
      parts.push(
        `ausentes: ${missing.map((row) => `${row.tableName}.${row.policyName}`).join(', ')}`
      );
    }
    throw new Error(`Policies literal-true fora do baseline: ${parts.join(' | ')}.`);
  }

  return { checked: allowlist.length };
}

export function evaluateNullEmpresaPolicies(rows, allowlist = ALLOWED_NULL_EMPRESA_POLICIES) {
  const expectedKeys = new Set(allowlist.map(policyKey));
  const actualKeys = new Set(rows.map(policyKey));
  const unexpected = rows.filter((row) => !expectedKeys.has(policyKey(row)));
  const missing = allowlist.filter((row) => !actualKeys.has(policyKey(row)));

  if (unexpected.length > 0 || missing.length > 0) {
    const parts = [];
    if (unexpected.length > 0) {
      parts.push(
        `extras: ${unexpected.map((row) => `${row.tableName ?? row.tablename}.${row.policyName ?? row.policyname}`).join(', ')}`
      );
    }
    if (missing.length > 0) {
      parts.push(`ausentes: ${missing.map((row) => `${row.tableName}.${row.policyName}`).join(', ')}`);
    }
    throw new Error(`Policies com escape empresa_id IS NULL fora do baseline: ${parts.join(' | ')}.`);
  }

  return { checked: allowlist.length };
}

export function evaluateWriteWithoutRolePolicies(
  rows,
  allowlist = ALLOWED_WRITE_WITHOUT_ROLE_POLICIES
) {
  const allowedKeys = new Set(allowlist.map(policyKey));
  const byTable = new Map();
  for (const row of rows) {
    const tableName = String(row.tableName ?? row.tablename);
    if (!byTable.has(tableName)) byTable.set(tableName, []);
    byTable.get(tableName).push(row);
  }

  const violacoes = [];
  for (const [tableName, policies] of byTable) {
    const comPapel = policies.filter((row) => isTruthyFlag(row.temPapel ?? row.tem_papel));
    if (comPapel.length === 0) continue;
    for (const frouxa of policies) {
      if (isTruthyFlag(frouxa.temPapel ?? frouxa.tem_papel) || allowedKeys.has(policyKey(frouxa))) {
        continue;
      }
      violacoes.push(
        `${tableName}: ${nomePolicy(frouxa)} (${frouxa.cmd}) não exige papel e anula ${nomePolicy(comPapel[0])} (${comPapel[0].cmd})`
      );
    }
  }

  if (violacoes.length > 0) {
    throw new Error(
      `Policy de escrita sem papel anulando policy com papel: ${violacoes.join('; ')}. Remova a policy frouxa ou passe a exigir has_role/has_any_role nela.`
    );
  }

  return { checked: rows.length };
}

function nomePolicy(row) {
  return String(row.policyName ?? row.policyname);
}

function isTruthyFlag(value) {
  if (typeof value === 'boolean') return value;
  const texto = String(value ?? '')
    .trim()
    .toLowerCase();
  return texto === 'true' || texto === 't' || texto === '1';
}

export function evaluatePerformanceAlertConstraint(rows) {
  if (rows.length !== 1) {
    throw new Error(
      `Constraint performance_alerts_source_check esperada em 1 linha, recebidas ${rows.length}.`
    );
  }

  const normalized = normalizeExpression(rows[0].definition);
  for (const token of ['query_telemetry', 'pg_stat_statements', 'cron']) {
    if (!normalized.includes(normalizeExpression(token))) {
      throw new Error(
        `Constraint performance_alerts_source_check sem o valor obrigatório "${token}".`
      );
    }
  }

  return { checked: 1 };
}

const INLINE_TENANT_CANONICO = 'empresa_acessivel(empresa_id)';

/**
 * Reprova policy que repete a regra de pertencimento inline em vez de chamar
 * `empresa_acessivel(empresa_id)`.
 *
 * Mede a FORMA do predicado dentro da policy, nao a cobertura da tabela: uma
 * tabela que ja tem policy canonica aceitava uma segunda policy com o dialeto
 * antigo, e era assim que cada migration escolhia a sua copia da regra.
 *
 * Os dois lados sao checados: policy fora da allowlist reprova a PR (o gate nao
 * cresce), e linha da allowlist que nao aparece mais no banco TAMBEM reprova:
 * o texto mudou de forma sem que a divida fosse baixada.
 */
export function evaluateInlineTenantPolicies(rows, allowlist = ALLOWED_INLINE_TENANT_POLICIES) {
  // So entra na medicao a policy que realmente escreve um dialeto inline; a
  // allowlist nao pode crescer por policy que ja usa a forma canonica.
  const medidos = rows
    .map((row) => ({
      tableName: String(row.tableName ?? row.tablename),
      policyName: String(row.policyName ?? row.policyname),
      dialetos: dialetosInlinePertenenca(row),
    }))
    .filter((row) => row.dialetos.length > 0);
  const expected = new Map(
    allowlist.map((entry) => [`${entry.tableName}|${entry.policyName}`, entry])
  );
  const medido = new Map(medidos.map((row) => [`${row.tableName}|${row.policyName}`, row]));
  const problemas = [];

  for (const row of medidos) {
    const chave = `${row.tableName}|${row.policyName}`;
    const esperada = expected.get(chave);
    if (!esperada) {
      problemas.push(
        `policy nova fora da allowlist: ${chave} (${row.dialetos.join(', ')}) - troque por ${INLINE_TENANT_CANONICO}`
      );
      continue;
    }
    const ausentes = row.dialetos.filter((dialeto) => !esperada.dialetos.includes(dialeto));
    if (ausentes.length > 0) {
      problemas.push(`dialeto novo na policy allowlisted ${chave}: ${ausentes.join(', ')}`);
    }
  }

  for (const entry of allowlist) {
    const chave = `${entry.tableName}|${entry.policyName}`;
    if (!medido.has(chave)) {
      problemas.push(`divida ja paga, remova da allowlist: ${chave} (origem: ${entry.origem})`);
    }
  }

  if (problemas.length > 0) {
    throw new Error(
      `Policies com pertencimento inline fora do baseline: ${problemas.join(' | ')}.`
    );
  }

  return { checked: medidos.length };
}

export function evaluateAnonWriteGrants(rows, allowlist = ALLOWED_ANON_WRITE_GRANTS) {
  const expectedKeys = new Set(allowlist.map(grantKey));
  const actualKeys = new Set(rows.map(grantKey));
  const unexpected = rows.filter((row) => !expectedKeys.has(grantKey(row)));
  const missing = allowlist.filter((row) => !actualKeys.has(grantKey(row)));

  if (unexpected.length > 0 || missing.length > 0) {
    const parts = [];
    if (unexpected.length > 0) {
      parts.push(
        `extras: ${unexpected.map((row) => `${row.tableName ?? row.tablename}:${row.privilegeType ?? row.privilege_type}:${row.grantee}`).join(', ')}`
      );
    }
    if (missing.length > 0) {
      parts.push(
        `ausentes: ${missing.map((row) => `${row.tableName}:${row.privilegeType}:${row.grantee}`).join(', ')}`
      );
    }
    throw new Error(`Grants de escrita anônima fora do baseline: ${parts.join(' | ')}.`);
  }

  return { checked: allowlist.length };
}

export async function runCanonicalDbGates({
  env = process.env,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetch indisponível para consultar a Management API do Supabase.');
  }

  const { accessToken, projectRef } = readEnv(env);

  const migrationRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'migrations',
    sql: `
      SELECT version
      FROM supabase_migrations.schema_migrations
      WHERE version IN (${sqlStringList(REQUIRED_MIGRATIONS)})
      ORDER BY version;
    `,
  });

  const functionRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'function-existence',
    sql: `
      SELECT pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid)) AS function_name
      FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid))
            IN (${sqlStringList(EXPECTED_FUNCTION_PRIVILEGES.map((entry) => entry.functionName))})
      ORDER BY function_name;
    `,
  });

  const functionGrantRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'function-grants',
    sql: `
      SELECT
        pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid)) AS function_name,
        CASE
          WHEN acl.grantee = 0 THEN 'PUBLIC'
          ELSE pg_catalog.pg_get_userbyid(acl.grantee)
        END AS grantee
      FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
      CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS acl
      WHERE n.nspname = 'public'
        AND acl.privilege_type = 'EXECUTE'
        AND (
          acl.grantee = 0
          OR pg_catalog.pg_get_userbyid(acl.grantee) IN ('anon', 'authenticated', 'service_role')
        )
        AND pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid))
            IN (${sqlStringList(EXPECTED_FUNCTION_PRIVILEGES.map((entry) => entry.functionName))})
      ORDER BY function_name, grantee;
    `,
  });

  const fixedPolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'fixed-policies',
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        pg_catalog.array_to_string(roles, ',') AS roles_csv,
        qual,
        with_check
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND (${EXPECTED_FIXED_POLICIES.map(
          (entry) =>
            `(tablename = ${sqlString(entry.tableName)} AND policyname = ${sqlString(entry.policyName)} AND cmd = ${sqlString(entry.cmd)})`
        ).join(' OR ')})
      ORDER BY tablename, policyname;
    `,
  });

  const literalTruePolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'literal-true-policies',
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        pg_catalog.array_to_string(roles, ',') AS roles_csv
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND (
          pg_catalog.btrim(COALESCE(qual, '')) IN ('true', '(true)')
          OR pg_catalog.btrim(COALESCE(with_check, '')) IN ('true', '(true)')
        )
      ORDER BY tablename, policyname, cmd;
    `,
  });

  const constraintRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'performance-alerts-constraint',
    sql: `
      SELECT
        c.conname AS constraint_name,
        pg_catalog.pg_get_constraintdef(c.oid, true) AS definition
      FROM pg_catalog.pg_constraint AS c
      JOIN pg_catalog.pg_class AS t ON t.oid = c.conrelid
      JOIN pg_catalog.pg_namespace AS n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'performance_alerts'
        AND c.conname = 'performance_alerts_source_check';
    `,
  });

  const inlineTenantPolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'inline-tenant-policies',
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        COALESCE(qual, '') AS qual,
        COALESCE(with_check, '') AS with_check
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND (
          COALESCE(qual, '') || COALESCE(with_check, '') ILIKE '%FROM user_empresas%'
          OR COALESCE(qual, '') || COALESCE(with_check, '') ~* 'profiles.{0,40}empresa_id'
        )
      ORDER BY tablename, policyname;
    `,
  });
  // `empresa_id IS NULL` casado sobre o texto com espaco normalizado dentro do
  // proprio SQL: no banco a expressao sai como `(empresa_id IS NULL)`, mas o
  // formato exato de pg_policies nao e contrato. `user_id IS NULL` (registro de
  // sistema) e legitimo e nao casa.
  const nullEmpresaPolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'null-empresa-policies',
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        pg_catalog.array_to_string(roles, ',') AS roles_csv,
        COALESCE(qual, '') AS qual,
        COALESCE(with_check, '') AS with_check
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND (
          pg_catalog.regexp_replace(pg_catalog.lower(COALESCE(qual, '')), '\s+', '', 'g')
            LIKE '%empresa_idisnull%'
          OR pg_catalog.regexp_replace(pg_catalog.lower(COALESCE(with_check, '')), '\s+', '', 'g')
            LIKE '%empresa_idisnull%'
        )
      ORDER BY tablename, policyname, cmd;
    `,
  });

  const writePolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'write-policies-sem-papel',
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        pg_catalog.array_to_string(roles, ',') AS roles_csv,
        (
          COALESCE(qual, '') ILIKE '%has_role%'
          OR COALESCE(qual, '') ILIKE '%has_any_role%'
          OR COALESCE(with_check, '') ILIKE '%has_role%'
          OR COALESCE(with_check, '') ILIKE '%has_any_role%'
        ) AS tem_papel
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
        AND 'authenticated' = ANY(roles)
      ORDER BY tablename, policyname;
    `,
  });

  const anonWriteGrantRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: 'anon-write-grants',
    sql: `
      SELECT
        c.relname AS tablename,
        CASE
          WHEN acl.grantee = 0 THEN 'PUBLIC'
          ELSE pg_catalog.pg_get_userbyid(acl.grantee)
        END AS grantee,
        acl.privilege_type
      FROM pg_catalog.pg_class AS c
      JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
      CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) AS acl
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r', 'p')
        AND acl.privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
        AND (
          acl.grantee = 0
          OR pg_catalog.pg_get_userbyid(acl.grantee) = 'anon'
        )
      ORDER BY tablename, grantee, privilege_type;
    `,
  });

  const summary = {
    projectRef,
    migrations: evaluateRequiredMigrations(
      migrationRows,
      REQUIRED_MIGRATIONS,
      pendingPrMigrations(env)
    ),
    functions: evaluateFunctionPrivileges(functionRows, functionGrantRows),
    fixedPolicies: evaluateFixedPolicies(fixedPolicyRows),
    literalTruePolicies: evaluateLiteralTruePolicies(
      literalTruePolicyRows.map((row) => ({
        tableName: row.tablename,
        policyName: row.policyname,
        cmd: row.cmd,
        rolesCsv: row.roles_csv,
      }))
    ),
    nullEmpresaPolicies: evaluateNullEmpresaPolicies(
      nullEmpresaPolicyRows.map((row) => ({
        tableName: row.tablename,
        policyName: row.policyname,
        cmd: row.cmd,
        rolesCsv: row.roles_csv,
      }))
    ),
    writeWithoutRolePolicies: evaluateWriteWithoutRolePolicies(
      writePolicyRows.map((row) => ({
        tableName: row.tablename,
        policyName: row.policyname,
        cmd: row.cmd,
        rolesCsv: row.roles_csv,
        temPapel: row.tem_papel,
      }))
    ),
    performanceAlertsConstraint: evaluatePerformanceAlertConstraint(constraintRows),
    inlineTenantPolicies: evaluateInlineTenantPolicies(
      inlineTenantPolicyRows.map((row) => ({
        tableName: row.tablename,
        policyName: row.policyname,
        qual: row.qual,
        withCheck: row.with_check,
      }))
    ),
    anonWriteGrants: evaluateAnonWriteGrants(
      anonWriteGrantRows.map((row) => ({
        tableName: row.tablename,
        grantee: row.grantee,
        privilegeType: row.privilege_type,
      }))
    ),
  };

  return summary;
}

export async function queryReadOnlyCatalog({ fetchImpl, accessToken, projectRef, queryName, sql }) {
  const response = await fetchImpl(`${READ_ONLY_ENDPOINT}/${projectRef}/database/query/read-only`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({ query: sql }),
    // Sem resposta em 30s a consulta aborta e o gate reprova, em vez de pendurar o job.
    signal: AbortSignal.timeout(30_000),
  });

  const rawBody = await response.text();
  let parsed;
  try {
    parsed = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    throw new Error(
      `Management API (${queryName}) respondeu JSON inválido com HTTP ${response.status}.`
    );
  }

  if (![200, 201].includes(response.status)) {
    const detail =
      parsed &&
      typeof parsed === 'object' &&
      'message' in parsed &&
      typeof parsed.message === 'string'
        ? parsed.message
        : 'sem detalhe';
    throw new Error(`Management API (${queryName}) falhou com HTTP ${response.status}: ${detail}.`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error(
      `Management API (${queryName}) retornou formato inesperado; esperava array de linhas.`
    );
  }

  return parsed;
}

function policyKey(row) {
  const tableName = String(row.tableName ?? row.tablename);
  const policyName = String(row.policyName ?? row.policyname);
  const cmd = String(row.cmd);
  const rolesCsv = normalizeRolesCsv(row.rolesCsv ?? row.roles_csv);
  return `${tableName}|${policyName}|${cmd}|${rolesCsv}`;
}

function grantKey(row) {
  const tableName = String(row.tableName ?? row.tablename);
  const grantee = String(row.grantee);
  const privilegeType = String(row.privilegeType ?? row.privilege_type);
  return `${tableName}|${grantee}|${privilegeType}`;
}

function fixedPolicyKey(row) {
  const tableName = String(row.tableName ?? row.tablename);
  const policyName = String(row.policyName ?? row.policyname);
  return `${tableName}|${policyName}`;
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function sqlStringList(values) {
  return values.map(sqlString).join(', ');
}

async function main() {
  const summary = await runCanonicalDbGates();
  console.log(
    [
      '✅ Gate canônico validado.',
      `Projeto: ${summary.projectRef}`,
      `Migrations: ${summary.migrations.checked}`,
      `Funções sensíveis: ${summary.functions.checked}`,
      `Policies corrigidas: ${summary.fixedPolicies.checked}`,
      `Policies literal-true allowlisted: ${summary.literalTruePolicies.checked}`,
      `Policies com empresa_id IS NULL allowlisted: ${summary.nullEmpresaPolicies.checked}`,
      `Policies com pertencimento inline allowlisted: ${summary.inlineTenantPolicies.checked}`,
      `Grants anon allowlisted: ${summary.anonWriteGrants.checked}`,
      `Policies de escrita sem papel allowlisted: ${summary.writeWithoutRolePolicies.checked}`,
    ].join(' ')
  );
}

// O Node resolve symlinks do módulo principal, mas não de `process.argv[1]`:
// invocado por um caminho com symlink a comparação crua falhava e o gate live
// saía 0 sem consultar o banco.
function isDirectExecution() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectExecution()) {
  main().catch((error) => {
    console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
