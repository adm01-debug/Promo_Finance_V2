# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-18 15:15 UTC

- **functions** alterado (1): `public.log_audit(p_table_name text, p_record_id uuid, p_action text, p_details text, p_old_data jsonb, p_new_data jsonb)`

## 2026-12-16 21:29 UTC

- **edge functions** alterado (123): `aceitar-convite`, `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `api-keys-manage`, `asaas-proxy`, `asaas-webhook`, `benchmarking-setorial`, `bitrix24-sync`, `bitrix24-webhook`, `bling-proxy`, `bling-webhook`, `calcular-health-score-operacional`, `calcular-slo-metrics-diario`, `calculo-iva`, `categorizar-despesa`, `ci-security-gate-log`, `cnpja-lookup`, `comparar-benchmark-setorial`, `compare-schemas`, `conciliacao-ia`, `conciliacao-proxy`, `consulta-tributaria`, `contabilizar-evento`, `convidar-contador`, `convidar-usuario`, `copilot-global`, `copilot-tributario`, `credito-analise`, `credito-solicitacao`, `decidir-regime`, `detectar-anomalias-financeiras`, `digest-silenciamentos-erro`, `enviar-alerta-email`, `enviar-bitrix24-tributario`, `enviar-convite-organizacao`, `enviar-digest-conformidade`, `enviar-relatorios-tributarios-agendados`, `enviar-sms-cobranca`, `eventos-despachante` … (+83)

## 2026-12-16 20:16 UTC

- **edge functions** alterado (2): `convidar-contador`, `validar-token-contador`

## 2026-12-16 18:16 UTC

- **config: storage_config** alterado (1): `storage_config`
- **edge functions** alterado (78): `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `asaas-proxy`, `asaas-webhook`, `benchmarking-setorial`, `bitrix24-sync`, `bitrix24-webhook`, `bling-proxy`, `bling-webhook`, `calcular-health-score-operacional`, `calcular-slo-metrics-diario`, `calculo-iva`, `categorizar-despesa`, `cnpja-lookup`, `conciliacao-ia`, `conciliacao-proxy`, `contabilizar-evento`, `copilot-global`, `copilot-tributario`, `credito-analise`, `credito-solicitacao`, `decidir-regime`, `enviar-alerta-email`, `enviar-bitrix24-tributario`, `enviar-sms-cobranca`, `executar-analise-preditiva`, `executar-regua-cobranca`, `executar-relatorios`, `expert-agent`, `exportar-sped-contribuicoes`, `external-data`, `gerar-acoes-recomendadas`, `gerar-alertas-dispatcher`, `gerar-alertas-tributarios`, `gerar-dre-tributaria`, `gerar-pacote-evidencias`, `gerar-resumo-executivo-semanal`, `gerar-sped-ecd`, `gerar-sped-ecf` … (+38)

## 2026-12-16 17:12 UTC

- **colunas** alterado (1): `public.organizacoes.ativo`
- **constraints** alterado (2): `public.convites.convites_organizacao_id_fkey`, `public.organizacao_membros.organizacao_membros_organizacao_id_fkey`
- **migrations** adicionado (1): `20261224000200_fin23_organizacao_desativa_em_vez_de_cascatear`
- **policies (RLS)** removido (1): `public.organizacoes.organizacoes_delete_responsavel`

## 2026-12-16 14:16 UTC

- **colunas** adicionado (4): `public.boletos.deleted_at`, `public.clientes.deleted_at`, `public.fornecedores.deleted_at`, `public.notas_fiscais.deleted_at`
- **edge functions** alterado (123): `aceitar-convite`, `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `api-keys-manage`, `asaas-proxy`, `asaas-webhook`, `benchmarking-setorial`, `bitrix24-sync`, `bitrix24-webhook`, `bling-proxy`, `bling-webhook`, `calcular-health-score-operacional`, `calcular-slo-metrics-diario`, `calculo-iva`, `categorizar-despesa`, `ci-security-gate-log`, `cnpja-lookup`, `comparar-benchmark-setorial`, `compare-schemas`, `conciliacao-ia`, `conciliacao-proxy`, `consulta-tributaria`, `contabilizar-evento`, `convidar-contador`, `convidar-usuario`, `copilot-global`, `copilot-tributario`, `credito-analise`, `credito-solicitacao`, `decidir-regime`, `detectar-anomalias-financeiras`, `digest-silenciamentos-erro`, `enviar-alerta-email`, `enviar-bitrix24-tributario`, `enviar-convite-organizacao`, `enviar-digest-conformidade`, `enviar-relatorios-tributarios-agendados`, `enviar-sms-cobranca`, `eventos-despachante` … (+83)
- **functions** alterado (1): `public.log_audit(p_table_name text, p_record_id uuid, p_action text, p_details text, p_old_data jsonb, p_new_data jsonb)`
- **indexes** adicionado (4): `public.idx_boletos_ativos`, `public.idx_clientes_ativos`, `public.idx_fornecedores_ativos`, `public.idx_notas_fiscais_ativos`
- **migrations** adicionado (1): `20261224000100_fin12_soft_delete_tabelas_de_negocio`

## 2026-12-16 12:20 UTC

- **functions** alterado (2): `private.gatilho_do_evento(p_tipo text)`, `public.avaliar_regras_duplicidade_pagar(p_novo contas_pagar)`
- **migrations** adicionado (1): `20261222110000_coleta_autorizada_e_duplicidade_tipo_array`

## 2026-12-16 11:21 UTC

- **functions** adicionado (1): `private.quorum_aprovacao(p_empresa_id uuid, p_valor numeric)`
- **functions** alterado (5): `private.alcada_limite_analista()`, `private.aprovador_na_alcada(p_user_id uuid, p_valor numeric)`, `private.contas_pagar_alcada_aprovacao()`, `private.pagamento_fornecedor_aprovado(p_conta_pagar_id uuid, p_valor numeric)`, `public.aprovar_solicitacao_pagamento(p_solicitacao_id uuid)`
- **migrations** adicionado (2): `20261221120000_quorum_aprovacao_por_faixa_de_valor`, `20261221130000_alcada_regra_da_empresa_antes_da_geral`

## 2026-12-16 05:26 UTC

- **functions** alterado (1): `public.log_audit(p_table_name text, p_record_id uuid, p_action text, p_details text, p_old_data jsonb, p_new_data jsonb)`

## 2026-12-15 19:54 UTC

- **functions** alterado (5): `public.arquivar_competencia_financeira(p_tabela text, p_id uuid)`, `public.cleanup_log_tables()`, `public.empresa_acessivel(_empresa_id uuid)`, `public.has_any_role(_user_id uuid, _roles app_role[])`, `public.purge_old_rows(p_table regclass, p_column text, p_days integer, p_where text, p_batch integer, p_max_batches integer)`

## 2026-12-15 19:19 UTC

- **colunas** adicionado (9): `public.competencias_arquivadas.ano`, `public.competencias_arquivadas.arquivado_em`, `public.competencias_arquivadas.arquivado_por`, `public.competencias_arquivadas.empresa_id`, `public.competencias_arquivadas.id`, `public.competencias_arquivadas.mes`, `public.competencias_arquivadas.registro`, `public.competencias_arquivadas.registro_id`, `public.competencias_arquivadas.tabela`
- **constraints** adicionado (3): `public.competencias_arquivadas.competencias_arquivadas_empresa_id_fkey`, `public.competencias_arquivadas.competencias_arquivadas_pkey`, `public.competencias_arquivadas.competencias_arquivadas_tabela_check`
- **functions** adicionado (1): `public.arquivar_competencia_financeira(p_tabela text, p_id uuid)`
- **functions** alterado (3): `public.cleanup_log_tables()`, `public.empresa_acessivel(_empresa_id uuid)`, `public.has_any_role(_user_id uuid, _roles app_role[])`
- **grants** adicionado (2): `public.competencias_arquivadas:authenticated`, `public.competencias_arquivadas:service_role`
- **grants** alterado (2): `public.faturamento_mensal:authenticated`, `public.folha_pagamento:authenticated`
- **indexes** adicionado (2): `public.competencias_arquivadas_pkey`, `public.idx_competencias_arquivadas_empresa`
- **migrations** adicionado (2): `20261219160000_auditoria_guardada_para_sempre`, `20261220130000_folha_faturamento_acesso_e_arquivo`
- **policies (RLS)** adicionado (7): `public.competencias_arquivadas.competencias_arquivadas_select_financeiro`, `public.faturamento_mensal.faturamento_mensal_insert_financeiro`, `public.faturamento_mensal.faturamento_mensal_select_financeiro`, `public.faturamento_mensal.faturamento_mensal_update_financeiro`, `public.folha_pagamento.folha_pagamento_insert_financeiro`, `public.folha_pagamento.folha_pagamento_select_financeiro`, `public.folha_pagamento.folha_pagamento_update_financeiro`
- **policies (RLS)** removido (2): `public.faturamento_mensal.Empresa-based access`, `public.folha_pagamento.Empresa-based access`
- **tabelas** adicionado (1): `public.competencias_arquivadas`

## 2026-12-15 10:23 UTC

- **config: storage_config** alterado (1): `storage_config`

## 2026-12-14 21:44 UTC

- **functions** alterado (3): `public.empresa_acessivel(_empresa_id uuid)`, `public.gate_25_policies_sem_tenant()`, `public.has_role(_user_id uuid, _role app_role)`
- **indexes** adicionado (1): `public.idx_notas_fiscais_ocr_conta_pagar_id`
- **lints** removido (2): `fk_without_index:public.notas_fiscais_ocr.notas_fiscais_ocr_conta_pagar_id_fkey`, `policy_auth_fn_not_wrapped:public.vendas_recebidas.Financeiro le vendas recebidas`
- **migrations** adicionado (2): `20261219140000_gate25_fecha_3_gaps_producao`, `20261219150000_fk_notas_fiscais_ocr_conta_pagar`
- **policies (RLS)** alterado (3): `public.alertas.Admins podem ver alertas do vigia de saude`, `public.user_active_filters.admins_all_user_active_filters`, `public.vendas_recebidas.Financeiro le vendas recebidas`

## 2026-12-14 10:39 UTC

- **colunas** adicionado (1): `public.elisao_tarefas_acionaveis.checklist`
- **migrations** adicionado (1): `20261219140200_elisao_tarefas_checklist`

## 2026-12-14 08:38 UTC

- **config: auth_config** alterado (1): `auth_config`
- **edge functions** alterado (123): `aceitar-convite`, `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `api-keys-manage`, `asaas-proxy`, `asaas-webhook`, `benchmarking-setorial`, `bitrix24-sync`, `bitrix24-webhook`, `bling-proxy`, `bling-webhook`, `calcular-health-score-operacional`, `calcular-slo-metrics-diario`, `calculo-iva`, `categorizar-despesa`, `ci-security-gate-log`, `cnpja-lookup`, `comparar-benchmark-setorial`, `compare-schemas`, `conciliacao-ia`, `conciliacao-proxy`, `consulta-tributaria`, `contabilizar-evento`, `convidar-contador`, `convidar-usuario`, `copilot-global`, `copilot-tributario`, `credito-analise`, `credito-solicitacao`, `decidir-regime`, `detectar-anomalias-financeiras`, `digest-silenciamentos-erro`, `enviar-alerta-email`, `enviar-bitrix24-tributario`, `enviar-convite-organizacao`, `enviar-digest-conformidade`, `enviar-relatorios-tributarios-agendados`, `enviar-sms-cobranca`, `eventos-despachante` … (+83)

## 2026-12-13 14:46 UTC

- Snapshot inicial.

