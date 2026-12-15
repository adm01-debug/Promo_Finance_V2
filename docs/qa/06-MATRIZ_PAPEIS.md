# 06 — Matriz papel → capacidade

> Gerado da **produção** (projeto `bwwbeyolnnzppeuhgkcd`) em 2026-12-03, `main` em `dc25f9ef6`.
> Fonte: `SELECT tablename, policyname, cmd, roles, qual, with_check FROM pg_policies WHERE schemaname = 'public'` — 589 policies.
> Este documento **só descreve o que existe hoje**. A decisão de qual vocabulário vence é a etapa 016; ela **não** está tomada aqui.

## Como ler

Cada célula é o **nome da policy** de `pg_policies` — dá para abrir a origem com `\dp+ public.<tabela>` ou pelo SQL acima.
Uma policy pode aparecer em mais de um papel (ela aceita a lista inteira); isso é intencional e está registrado linha a linha.

Três formas de checar papel coexistem nas policies:

| Forma | Assinatura no predicado | Tabela consultada |
| ----- | ----------------------- | ----------------- |
| A | `has_role(auth.uid(), '<papel>'::app_role)` | `user_roles` |
| B | `ue.role = ANY (ARRAY['<papel>'::app_role, ...])` | `user_empresas` (por empresa) |
| C | `EXISTS (SELECT 1 FROM user_roles WHERE ... role = '<papel>'::app_role)` | `user_roles` inline |

As formas A e C leem o papel **global** do usuário; a B lê o papel **dentro da empresa**. É a origem da divergência do ACH-DB-04 — o mesmo papel pode ser negado por uma forma e concedido pela outra.

## Contagem por papel

Menções = pares (papel, policy). Uma policy que aceita 3 papéis conta 3 vezes.

| Papel | Menções | Tabelas distintas |
| ----- | ------: | ----------------: |
| `admin` | 360 | 218 |
| `manager` | 41 | 20 |
| `operator` | 13 | 9 |
| `viewer` | 3 | 3 |
| `financeiro` | 103 | 57 |
| `operacional` | 15 | 12 |
| `visualizador` | 2 | 2 |
| `contador` | 2 | 2 |

**Nenhum dos 8 valores do `app_role` está sem uso em policy.**



## As quatro divergencias do ACH-DB-04

### 1 - query_telemetry x clientes/notas_fiscais

| Tabela | Comando | Papeis aceitos | Policy |
| ------ | ------- | -------------- | ------ |
| `query_telemetry` | ALL | admin | `Admins can manage telemetry` |
| `query_telemetry` | SELECT | manager | `Managers can view telemetry` |
| `query_telemetry` | INSERT | admin, manager, operator | `System can insert telemetry` |
| `clientes` | ALL | admin, financeiro, operacional | `Operacional+ can manage clientes` |
| `notas_fiscais` | DELETE | admin, manager | `notas_fiscais_tenant_delete` |
| `notas_fiscais` | ALL | admin, financeiro, operacional | `Operacional+ can manage notas_fiscais` |

Quem e `financeiro` gerencia cliente e nota fiscal (forma B, por empresa) mas **nao** le telemetria (forma A, que pede `manager`). Quem e `manager` le telemetria mas nao gerencia cliente nem nota fiscal.

### 2 - notas_fiscais_tenant_delete x Operacional+ can manage notas_fiscais

| Tabela | Comando | Papeis aceitos | Policy |
| ------ | ------- | -------------- | ------ |
| `notas_fiscais` | DELETE | admin, manager | `notas_fiscais_tenant_delete` |
| `notas_fiscais` | ALL | admin, financeiro, operacional | `Operacional+ can manage notas_fiscais` |

`manager` apaga nota (forma A) mas nao entra no `ALL` que da gestao (forma B). `financeiro` e `operacional` gerenciam tudo menos apagar.

### 3 - anexos_financeiros usa so a forma B

| Tabela | Comando | Papeis aceitos | Policy |
| ------ | ------- | -------------- | ------ |
| `anexos_financeiros` | UPDATE | admin, financeiro, operacional | `anexos_financeiros_atualizacao_empresa` |
| `anexos_financeiros` | INSERT | admin, financeiro, operacional | `anexos_financeiros_insercao_empresa` |
| `anexos_financeiros` | DELETE | admin, financeiro, operacional | `anexos_financeiros_remocao_empresa` |

Nao ha `manager` aqui: o papel global que apaga nota fiscal nao mexe no anexo dela.

### 4 - Tabelas com os dois vocabularios convivendo na mesma policy

Sao a prova de que a divergencia nao e tela antiga contra tela nova: as duas familias convivem dentro da mesma policy.

| Tabela | Comando | Papeis aceitos | Policy |
| ------ | ------- | -------------- | ------ |



## Matriz completa - papel por tabela

Colunas: tabela, comando da policy e os papeis que ela aceita. Ordenada por tabela.

| Tabela | Comando | Papeis | Policy |
| ------ | ------- | ------ | ------ |
| `acessos_suspeitos` | SELECT | admin | `acessos_suspeitos_tenant_select` |
| `acoes_recomendadas` | ALL | admin | `Empresa-based access` |
| `acordos_parcelamento` | ALL | admin | `Empresa-based access` |
| `alert_configurations` | UPDATE | admin, manager, operator | `alert_configurations_tenant_update` |
| `alert_configurations` | INSERT | admin, manager, operator | `alert_configurations_tenant_insert` |
| `alert_configurations` | DELETE | admin, manager | `alert_configurations_tenant_delete` |
| `alertas` | SELECT | admin, financeiro | `Users can view own or privileged system alertas` |
| `alertas_tributarios` | ALL | admin | `Empresa-based access` |
| `alerts` | UPDATE | admin, manager, operator | `alerts_tenant_update` |
| `alerts` | INSERT | admin, manager, operator | `alerts_tenant_insert` |
| `alerts` | DELETE | admin, manager | `alerts_tenant_delete` |
| `alerts_sent` | UPDATE | admin, manager | `Managers can update alerts sent` |
| `alerts_sent` | INSERT | admin, manager, operator | `System can insert alerts sent` |
| `alerts_sent` | DELETE | admin | `Admins can delete alerts sent` |
| `alerts_sent` | SELECT | admin, manager, operator | `Authorized roles can view alerts sent` |
| `aliquotas_interestaduais` | ALL | admin | `aliq_inter_write_admin` |
| `aliquotas_internas_uf` | ALL | admin | `aliq_internas_write_admin` |
| `aliquotas_iss_municipal` | ALL | admin | `aliq_iss_write_admin` |
| `allowed_countries` | ALL | admin | `Admin manage` |
| `allowed_ips` | ALL | admin | `allowed_ips_admin_all` |
| `analises_credito` | SELECT | admin, financeiro | `analises_credito_leitura_financeiro` |
| `anexos_financeiros` | DELETE | admin, financeiro, operacional | `anexos_financeiros_remocao_empresa` |
| `anexos_financeiros` | INSERT | admin, financeiro, operacional | `anexos_financeiros_insercao_empresa` |
| `anexos_financeiros` | UPDATE | admin, financeiro, operacional | `anexos_financeiros_atualizacao_empresa` |
| `anomalia_detection_runs` | SELECT | admin | `anomalia_runs_owner_or_admin_select` |
| `anomalias_detectadas` | ALL | admin, financeiro | `anomalias_detectadas_tenant_rw` |
| `api_keys` | SELECT | admin | `api_keys_select` |
| `api_keys` | DELETE | admin | `api_keys_delete` |
| `aprovacao_assinaturas` | SELECT | admin | `Aprovacoes visiveis para envolvidos e admins` |
| `aprovacao_comentarios` | SELECT | admin | `aprovacao_comentarios_owner_select` |
| `apuracoes_irpj_csll` | INSERT | admin, financeiro | `Financeiro+ podem inserir apuracoes_irpj_csll` |
| `apuracoes_irpj_csll` | SELECT | admin, financeiro | `Financeiro+ podem ver apuracoes_irpj_csll` |
| `apuracoes_irpj_csll` | DELETE | admin | `Admin pode deletar apuracoes_irpj_csll` |
| `apuracoes_irpj_csll` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar apuracoes_irpj_csll` |
| `apuracoes_tributarias` | SELECT | admin, financeiro | `Financeiro+ podem ver apuracoes_tributarias` |
| `apuracoes_tributarias` | ALL | admin | `apuracoes_tributarias_tenant_rw` |
| `apuracoes_tributarias` | INSERT | admin, financeiro | `Financeiro+ podem inserir apuracoes_tributarias` |
| `apuracoes_tributarias` | DELETE | admin | `Admin pode deletar apuracoes_tributarias` |
| `apuracoes_tributarias` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar apuracoes_tributarias` |
| `asaas_audit_trail` | SELECT | admin | `asaas_audit_admin_all` |
| `asaas_config` | ALL | admin | `asaas_config_tenant_rw` |
| `asaas_config` | UPDATE | admin, financeiro | `asaas_config_update_admin` |
| `asaas_config` | SELECT | admin, contador, financeiro | `asaas_config_select_financeiro` |
| `asaas_config` | DELETE | admin | `asaas_config_delete_admin` |
| `asaas_config` | INSERT | admin, financeiro | `asaas_config_insert_admin` |
| `asaas_customers` | ALL | admin, financeiro | `asaas_customers_tenant_rw` |
| `asaas_payment_links` | SELECT | admin, financeiro | `Admins e financeiro podem ver links de pagamento ASAAS` |
| `asaas_payment_links` | INSERT | admin, financeiro | `Admins e financeiro podem inserir links de pagamento ASAAS` |
| `asaas_payments` | ALL | admin, financeiro | `asaas_payments_tenant_rw` |
| `asaas_reconciliation_suggestions` | ALL | admin | `asaas_reconciliation_suggestions_tenant_rw` |
| `asaas_sync_queue` | ALL | admin | `asaas_sync_admin_all` |
| `asaas_transfers` | ALL | admin | `asaas_transfers_tenant_rw` |
| `audit_logs` | SELECT | admin | `Admins can view audit logs` |
| `auditoria_tributaria` | SELECT | admin | `auditoria_trib_select_tenant` |
| `auth_logs` | INSERT | admin, manager, operator, viewer | `Authenticated can insert auth logs` |
| `auth_logs` | SELECT | admin | `Admins can view all auth logs` |
| `benchmarks_setoriais` | ALL | admin | `benchmarks_admin_write` |
| `beneficios_fiscais` | ALL | admin | `beneficios_write_admin` |
| `bitrix_field_mappings` | ALL | admin | `Admin can manage field mappings` |
| `bitrix_sync_logs` | INSERT | admin, financeiro | `Financeiro+ can insert sync logs` |
| `bitrix_webhook_events` | ALL | admin | `Admin only manage` |
| `bitrix24_activities` | SELECT | admin, manager | `Authorized roles can view activities` |
| `bitrix24_activities` | DELETE | admin | `Admins can delete activities` |
| `bitrix24_activities` | INSERT | admin, manager | `Managers can insert activities` |
| `bitrix24_activities` | UPDATE | admin, manager | `Managers can update activities` |
| `bitrix24_stage_mappings` | UPDATE | admin, manager | `Managers can update stage mappings` |
| `bitrix24_stage_mappings` | SELECT | admin, manager, operator | `Authorized roles can view stage mappings` |
| `bitrix24_stage_mappings` | DELETE | admin | `Admins can delete stage mappings` |
| `bitrix24_stage_mappings` | INSERT | admin, manager | `Managers can insert stage mappings` |
| `bitrix24_tokens` | DELETE | admin | `Admins can delete tokens` |
| `bitrix24_tokens` | INSERT | admin | `Admins can insert tokens` |
| `bitrix24_tokens` | UPDATE | admin | `Admins can update tokens` |
| `bitrix24_tokens` | SELECT | admin | `Only admins can view tokens` |
| `bling_sync_logs` | SELECT | admin, financeiro, operacional | `bling_sync_logs_select` |
| `bling_sync_logs` | INSERT | admin, financeiro | `bling_sync_logs_insert` |
| `bling_webhook_events` | SELECT | admin | `bling_webhook_events_admin_select` |
| `bloat_snapshots` | SELECT | admin | `Admins podem consultar snapshots de bloat` |
| `blocked_ips` | SELECT | manager | `Managers can view blocked IPs` |
| `blocked_ips` | ALL | admin | `Admins can manage blocked IPs` |
| `bloqueios_duplicidade` | ALL | admin | `Empresa-based access` |
| `boletos` | INSERT | admin, financeiro, operacional | `Operacional+ can insert boletos` |
| `boletos` | UPDATE | admin, financeiro | `Financeiro+ can update boletos` |
| `boletos` | DELETE | admin | `Admin can delete boletos` |
| `budgets` | ALL | admin | `Budgets scoped by owner or empresa` |
| `catalogos_fiscais_cargas` | SELECT | admin | `Admins leem cargas de catalogos fiscais` |
| `catalogos_tributarios_health_history` | SELECT | admin | `admins leem historico saude fiscal` |
| `categorias` | ALL | admin | `Categorias scoped by empresa` |
| `centros_custo` | ALL | admin, financeiro | `centros_custo_tenant_rw` |
| `ci_security_gate_events` | SELECT | admin | `Admins can view CI security gate events` |
| `clientes` | ALL | admin, financeiro, operacional | `Operacional+ can manage clientes` |
| `cnaes` | ALL | admin | `cnaes_write_admin` |
| `cnpja_rate_limit` | SELECT | admin | `UsuÃƒÂ¡rio vÃƒÂª prÃƒÂ³prio uso CNPJÃƒÂ¡` |
| `conciliacoes` | SELECT | admin, financeiro, operacional | `Fin users can read conciliacoes` |
| `conciliacoes` | ALL | admin, financeiro | `Fin users can manage conciliacoes` |
| `configuracoes_aprovacao` | ALL | admin | `configuracoes_aprovacao_tenant_rw` |
| `configuracoes_duplicidade` | ALL | admin | `Empresa-based access` |
| `conformidade_snapshots` | ALL | admin | `conformidade_snapshots_tenant_rw` |
| `contas_bancarias` | ALL | admin, financeiro | `Financeiro+ can manage contas` |
| `contas_pagar` | ALL | admin, financeiro | `contas_pagar_tenant_rw` |
| `contas_receber` | ALL | admin, financeiro | `contas_receber_tenant_rw` |
| `contratos` | ALL | admin | `Empresa-based access` |
| `convites` | ALL | admin | `convites_manage_responsavel` |
| `convites_contador` | SELECT | admin, financeiro | `convites_contador_select` |
| `convites_contador` | UPDATE | admin, financeiro | `convites_contador_revogar` |
| `creditos_tributarios` | INSERT | admin, financeiro | `Financeiro+ podem inserir creditos_tributarios` |
| `creditos_tributarios` | SELECT | admin, financeiro | `Financeiro+ podem ver creditos_tributarios` |
| `creditos_tributarios` | DELETE | admin | `Admin pode deletar creditos_tributarios` |
| `creditos_tributarios` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar creditos_tributarios` |
| `cron_job_logs` | SELECT | admin | `Admins can view cron logs` |
| `custom_field_definitions` | ALL | admin | `Custom field definitions scoped by empresa` |
| `custom_field_values` | ALL | admin | `Custom field values scoped by definition empresa` |
| `darfs` | SELECT | admin, financeiro | `Financeiro+ podem ver darfs` |
| `darfs` | ALL | admin | `darfs_tenant_rw` |
| `darfs` | INSERT | admin, financeiro | `Financeiro+ podem inserir darfs` |
| `darfs` | DELETE | admin | `Admin pode deletar darfs` |
| `darfs` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar darfs` |
| `digest_envios_log` | SELECT | admin | `Admins podem consultar o log de envios do digest` |
| `dispositivos_conhecidos` | ALL | admin | `User-based access` |
| `divergencias_conciliacao` | ALL | admin | `Empresa-based access` |
| `edge_function_logs` | SELECT | admin | `edge_function_logs_admin_select` |
| `elisao_creditos_auditoria` | DELETE | admin | `creditos_auditoria_delete_admin` |
| `elisao_creditos_auditoria` | UPDATE | admin, financeiro | `Admin/financeiro can update creditos auditoria` |
| `elisao_regras_creditos` | ALL | admin | `regras_creditos_admin` |
| `email_verifications` | UPDATE | admin | `Users can update their verifications` |
| `email_verifications` | DELETE | admin | `Admins can delete verifications` |
| `empresas` | SELECT | admin, financeiro, operacional | `Operacional+ podem ver empresas` |
| `empresas` | ALL | admin, financeiro | `Financeiro+ can manage empresas` |
| `empresas_certificados` | ALL | admin | `empresas_certificados_tenant_rw` |
| `entregas_obrigacoes` | ALL | admin | `entregas_obrigacoes_tenant_rw` |
| `estrategias_elisao` | ALL | admin | `estrategias_write_admin` |
| `eventos_contabilizacao_log` | INSERT | admin, financeiro | `eventos_contab_insert` |
| `evidencias_pacotes` | ALL | admin | `Evidencias scoped by verificacao` |
| `faixas_simples_nacional` | ALL | admin | `faixas_simples_write_admin` |
| `faturamento_mensal` | ALL | admin | `Empresa-based access` |
| `fechamentos_tributarios` | DELETE | admin | `Apenas admin pode deletar fechamentos` |
| `feedback_conciliacao_ia` | ALL | admin | `User-based access` |
| `fila_cobrancas` | ALL | admin, financeiro | `fila_cobrancas_tenant_rw` |
| `fluxos_aprovacao_niveis` | ALL | admin | `Access by empresa_id` |
| `folha_pagamento` | ALL | admin | `Empresa-based access` |
| `formas_pagamento` | ALL | admin | `Empresa-based access` |
| `fornecedores` | ALL | admin, financeiro, operacional | `fornecedores_tenant_manage` |
| `frontend_error_alert_state` | SELECT | admin | `fe_alert_state_admin_select` |
| `frontend_error_logs` | SELECT | admin | `Admins can view frontend errors` |
| `frontend_error_logs_2026_01` | ALL | admin | `admin_only_frontend_error_logs_2026_01` |
| `frontend_error_logs_2026_02` | ALL | admin | `admin_only_frontend_error_logs_2026_02` |
| `frontend_error_logs_2026_03` | ALL | admin | `admin_only_frontend_error_logs_2026_03` |
| `frontend_error_logs_2026_04` | ALL | admin | `admin_only_frontend_error_logs_2026_04` |
| `frontend_error_logs_2026_05` | ALL | admin | `admin_only_frontend_error_logs_2026_05` |
| `frontend_error_logs_2026_06` | ALL | admin | `admin_only_frontend_error_logs_2026_06` |
| `frontend_error_logs_2026_07` | ALL | admin | `admin_only_frontend_error_logs_2026_07` |
| `frontend_error_logs_2026_08` | ALL | admin | `admin_only_frontend_error_logs_2026_08` |
| `frontend_error_logs_2026_09` | ALL | admin | `admin_only_frontend_error_logs_2026_09` |
| `frontend_error_logs_2026_10` | ALL | admin | `admin_only_frontend_error_logs_2026_10` |
| `frontend_error_logs_default` | ALL | admin | `admin_only_frontend_error_logs_default` |
| `frontend_error_silence_digest_log` | SELECT | admin | `fe_silence_digest_admin_select` |
| `frontend_performance_logs` | SELECT | admin | `Admins can view performance logs` |
| `geo_blocks` | UPDATE | admin | `Admins can update geo blocks` |
| `geo_blocks` | SELECT | manager | `Managers can view geo blocks` |
| `geo_blocks` | ALL | admin | `Admins can manage geo blocks` |
| `geo_blocks` | DELETE | admin | `Admins can delete geo blocks` |
| `geo_blocks` | INSERT | admin | `Admins can insert geo blocks` |
| `glossario_tributario` | ALL | admin | `glossario_admin` |
| `health_scores_operacionais` | INSERT | admin | `Sistema insere health scores via service role` |
| `historico_analises_preditivas` | INSERT | admin, financeiro | `UsuÃƒÂ¡rios podem inserir prÃƒÂ³prias anÃƒÂ¡lises ou papel elevado` |
| `historico_cobranca_whatsapp` | ALL | admin | `Empresa-based access` |
| `historico_conciliacao_ia` | SELECT | admin, financeiro | `Financeiro+ podem ver historico_conciliacao_ia` |
| `historico_conciliacao_ia` | INSERT | admin, financeiro | `Financeiro+ podem inserir historico_conciliacao_ia` |
| `historico_relatorios` | SELECT | admin | `historico_relatorios_leitura` |
| `historico_score_saude` | INSERT | admin, financeiro | `Financeiro e admin podem inserir histÃƒÂ³rico de score` |
| `incentivos_fiscais` | INSERT | admin, financeiro | `Financeiro+ podem inserir incentivos_fiscais` |
| `incentivos_fiscais` | SELECT | admin, financeiro | `Financeiro+ podem ver incentivos_fiscais` |
| `incentivos_fiscais` | DELETE | admin | `Admin pode deletar incentivos_fiscais` |
| `incentivos_fiscais` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar incentivos_fiscais` |
| `index_usage_snapshots` | SELECT | admin | `Somente admins leem snapshots de ÃƒÂ­ndices` |
| `indices_uso_excecoes` | SELECT | admin | `Somente admins gerenciam exceÃƒÂ§ÃƒÂµes de ÃƒÂ­ndice` |
| `integrity_alerts` | SELECT | admin | `integrity_alerts_admin_read` |
| `ip_whitelist` | UPDATE | admin | `Admins can update whitelist` |
| `ip_whitelist` | SELECT | manager | `Managers can view IP whitelist` |
| `ip_whitelist` | ALL | admin | `Admins can manage IP whitelist` |
| `ip_whitelist` | DELETE | admin | `Admins can delete whitelist` |
| `ip_whitelist` | INSERT | admin | `Admins can insert whitelist` |
| `itens_lista_iss` | ALL | admin | `itens_iss_write_admin` |
| `itens_pedido_compra` | INSERT | admin, financeiro | `itens_pedido_compra_financeiro_insert` |
| `lancamentos_contabeis` | ALL | admin | `Lancamentos scoped by empresa` |
| `login_attempts` | UPDATE | admin | `Admins can update login attempts` |
| `login_attempts` | SELECT | admin | `Admins can view login attempts` |
| `login_attempts` | DELETE | admin | `Admins can delete login attempts` |
| `login_attempts` | INSERT | admin, manager | `Admins can insert login attempts` |
| `metas_financeiras` | ALL | admin | `Empresa-based access` |
| `mfa_sessions` | DELETE | admin | `Users can delete their MFA sessions` |
| `movimentacoes` | ALL | admin | `Access by empresa_id` |
| `n8n_dispatch_logs` | SELECT | admin, manager | `Admins e managers visualizam logs n8n` |
| `n8n_workflow_configs` | ALL | admin, manager | `Admins e managers gerenciam configs n8n` |
| `ncms` | ALL | admin | `ncms_write_admin` |
| `negativacoes` | ALL | admin, financeiro | `negativacoes_tenant_rw` |
| `new_device_alerts` | UPDATE | admin | `Users can update their device alerts` |
| `new_device_alerts` | DELETE | admin | `Users can delete their device alerts` |
| `nfe_eventos` | SELECT | admin | `nfe_ev_read_via_nfe` |
| `nfe_recebidas` | UPDATE | admin | `nfe_rec_empresa_update` |
| `nfe_recebidas` | SELECT | admin | `nfe_rec_empresa_read` |
| `notas_fiscais` | DELETE | admin, manager | `notas_fiscais_tenant_delete` |
| `notas_fiscais` | ALL | admin, financeiro, operacional | `Operacional+ can manage notas_fiscais` |
| `notas_fiscais_itens` | ALL | admin, financeiro, operacional | `notas_fiscais_itens_mutate` |
| `notas_fiscais_ocr` | DELETE | admin | `Admins deletam NFs OCR` |
| `operacoes_tributaveis` | INSERT | admin, financeiro | `Financeiro+ podem inserir operacoes_tributaveis` |
| `operacoes_tributaveis` | SELECT | admin, financeiro | `Financeiro+ podem ver operacoes_tributaveis` |
| `operacoes_tributaveis` | DELETE | admin | `Admin pode deletar operacoes_tributaveis` |
| `operacoes_tributaveis` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar operacoes_tributaveis` |
| `oportunidades_elisao` | INSERT | admin, financeiro, operacional | `Authorized roles can insert oportunidades elisao` |
| `oportunidades_elisao` | SELECT | admin, financeiro, operacional, visualizador | `Authorized roles can view oportunidades elisao` |
| `oportunidades_elisao` | DELETE | admin, financeiro | `Admin/financeiro can delete oportunidades elisao` |
| `oportunidades_elisao` | UPDATE | admin, financeiro | `Admin/financeiro can update oportunidades elisao` |
| `organizacao_membros` | SELECT | admin | `org_membros_select` |
| `organizacao_membros` | ALL | admin | `org_membros_manage_responsavel` |
| `organizacoes` | UPDATE | admin | `organizacoes_update_responsavel` |
| `organizacoes` | SELECT | admin | `organizacoes_select_membro_ou_admin` |
| `organizacoes` | DELETE | admin | `organizacoes_delete_responsavel` |
| `overlay_rejeicoes_auditoria` | SELECT | admin, manager | `Gestores leem auditoria de overlay` |
| `overlay_rejeicoes_auditoria` | DELETE | admin, manager | `Gestores removem auditoria de overlay` |
| `overlay_rejeicoes_auditoria` | UPDATE | admin, manager | `Gestores atualizam auditoria de overlay` |
| `overlay_rejeicoes_auditoria` | INSERT | admin, manager | `Gestores inserem auditoria de overlay` |
| `pagamentos_recorrentes` | SELECT | admin, financeiro, operacional | `Operacional+ podem ver pagamentos_recorrentes` |
| `pagamentos_recorrentes` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar pagamentos_recorrentes` |
| `pagamentos_recorrentes` | DELETE | admin | `Admins podem deletar pagamentos recorrentes` |
| `parcelas_acordo` | ALL | admin, financeiro | `parcelas_acordo_tenant_write` |
| `partidas_contabeis` | SELECT | admin, financeiro, operacional, visualizador | `partidas_select` |
| `partidas_contabeis` | UPDATE | admin, financeiro | `partidas_update` |
| `partidas_contabeis` | INSERT | admin, financeiro | `partidas_insert` |
| `partidas_contabeis` | ALL | admin | `Partidas scoped by lancamento` |
| `partidas_contabeis` | DELETE | admin, financeiro | `partidas_delete` |
| `password_reset_requests` | UPDATE | admin | `Admins can update reset requests` |
| `password_reset_requests` | SELECT | admin, manager | `Admins and managers can view reset requests` |
| `password_reset_tokens` | DELETE | admin | `Admins can delete reset tokens` |
| `pedidos_compra` | UPDATE | admin, financeiro | `pedidos_compra_financeiro_update` |
| `pedidos_compra` | INSERT | admin, financeiro | `pedidos_compra_financeiro_insert` |
| `per_dcomp` | INSERT | admin, financeiro | `Financeiro+ podem inserir per_dcomp` |
| `per_dcomp` | SELECT | admin, financeiro | `Financeiro+ podem ver per_dcomp` |
| `per_dcomp` | DELETE | admin | `Admin pode deletar per_dcomp` |
| `per_dcomp` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar per_dcomp` |
| `performance_alerts` | SELECT | admin | `Admins podem ler alertas de performance` |
| `permissions` | UPDATE | admin | `Admins can update permissions` |
| `permissions` | INSERT | admin | `Admins can insert permissions` |
| `permissions` | DELETE | admin | `Admins can delete permissions` |
| `pg_stat_statements_baseline` | SELECT | admin | `Admins can view baselines` |
| `pix_templates` | ALL | admin, financeiro | `pix_templates_tenant_rw` |
| `plano_contas` | ALL | admin | `Empresa-based access` |
| `portal_cliente_acessos` | SELECT | admin | `portal_acessos_admin_select` |
| `portal_cliente_acessos` | INSERT | admin | `portal_acessos_admin_insert` |
| `portal_cliente_tokens` | ALL | admin | `portal_tokens_admin_all` |
| `prejuizos_fiscais` | SELECT | admin, financeiro | `Financeiro+ podem ver prejuizos_fiscais` |
| `prejuizos_fiscais` | ALL | admin | `prejuizos_fiscais_tenant_rw` |
| `prejuizos_fiscais` | INSERT | admin, financeiro | `Financeiro+ podem inserir prejuizos_fiscais` |
| `prejuizos_fiscais` | DELETE | admin | `Admin pode deletar prejuizos_fiscais` |
| `prejuizos_fiscais` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar prejuizos_fiscais` |
| `produto_cclasstrib_padrao` | ALL | admin, financeiro | `produto_cclasstrib_padrao_admin` |
| `profiles` | SELECT | admin | `Admins can view all profiles` |
| `profiles` | UPDATE | admin | `Admins can update all profiles` |
| `profiles` | ALL | admin | `Admins can manage profiles` |
| `protestos` | ALL | admin, financeiro | `protestos_tenant_rw` |
| `protocolos_st` | ALL | admin | `protocolos_st_write_admin` |
| `protocolos_st_ncms` | ALL | admin | `protocolos_st_ncms_write_admin` |
| `protocolos_st_ufs` | ALL | admin | `protocolos_st_ufs_write_admin` |
| `query_telemetry` | INSERT | admin, manager, operator | `System can insert telemetry` |
| `query_telemetry` | SELECT | manager | `Managers can view telemetry` |
| `query_telemetry` | ALL | admin | `Admins can manage telemetry` |
| `rate_limit_logs` | INSERT | admin, manager, operator, viewer | `Authenticated can insert rate limit logs` |
| `rate_limit_logs` | SELECT | admin, manager | `Admins can view rate limit logs` |
| `recomendacoes_metas_ia` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar recomendaÃƒÂ§ÃƒÂµes` |
| `regimes_especiais_empresa` | INSERT | admin, financeiro | `Financeiro+ podem inserir regimes_especiais_empresa` |
| `regimes_especiais_empresa` | SELECT | admin, financeiro | `Financeiro+ podem ver regimes_especiais_empresa` |
| `regimes_especiais_empresa` | DELETE | admin | `Admin pode deletar regimes_especiais_empresa` |
| `regimes_especiais_empresa` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar regimes_especiais_empresa` |
| `regimes_simulados` | UPDATE | admin, financeiro | `Admin/financeiro can update regimes simulados` |
| `regimes_simulados` | DELETE | admin, financeiro | `Admin/financeiro can delete regimes simulados` |
| `regimes_tributarios` | ALL | admin | `Empresa-based access` |
| `regras_conciliacao` | ALL | admin | `Empresa-based access` |
| `regras_contabilizacao_automatica` | ALL | admin, contador, financeiro | `regras_contab_write` |
| `regras_duplicidade` | ALL | admin | `Empresa-based access` |
| `regras_roteamento_financeiro` | ALL | admin | `Empresa-based access` |
| `regua_cobranca` | ALL | admin, financeiro | `regua_cobranca_tenant_rw` |
| `regua_cobranca_etapas` | ALL | admin | `Admins can manage stages` |
| `regua_cobranca_status` | ALL | admin | `Access by empresa_id` |
| `relatorios_agendados` | SELECT | admin, financeiro | `Users can view own scheduled reports or elevated` |
| `relatorios_agendados` | ALL | admin | `relatorios_agendados_proprios` |
| `relatorios_agendados` | DELETE | admin, financeiro | `Users can delete own scheduled reports or elevated` |
| `relatorios_agendados` | UPDATE | admin, financeiro | `Users can update own scheduled reports or elevated` |
| `relatorios_tributarios_agendados` | UPDATE | admin, financeiro | `rel_trib_agend_admin_fin_update` |
| `relatorios_tributarios_agendados` | INSERT | admin, financeiro | `rel_trib_agend_admin_fin_insert` |
| `relatorios_tributarios_agendados` | DELETE | admin | `rel_trib_agend_admin_delete` |
| `resumos_executivos_semanais` | ALL | admin | `Empresa-based access` |
| `retencao_politicas` | SELECT | admin | `retencao_politicas_admin_select` |
| `retencoes_fonte` | INSERT | admin, financeiro | `Financeiro+ podem inserir retencoes_fonte` |
| `retencoes_fonte` | SELECT | admin, financeiro | `Financeiro+ podem ver retencoes_fonte` |
| `retencoes_fonte` | DELETE | admin | `Admin pode deletar retencoes_fonte` |
| `retencoes_fonte` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar retencoes_fonte` |
| `risk_rules` | UPDATE | admin, manager, operator | `risk_rules_tenant_update` |
| `risk_rules` | INSERT | admin, manager, operator | `risk_rules_tenant_insert` |
| `risk_rules` | DELETE | admin, manager | `risk_rules_tenant_delete` |
| `role_permissions` | ALL | admin | `Admins can manage role_permissions` |
| `role_permissions` | UPDATE | admin | `Admins can update role permissions` |
| `role_permissions` | DELETE | admin | `Admins can delete role permissions` |
| `role_permissions` | INSERT | admin | `Admins can insert role permissions` |
| `rpc_observability_metrics` | SELECT | admin | `admin_read_rpc_metrics` |
| `runtime_error_logs` | SELECT | admin, manager | `Admins managers can view error logs` |
| `runtime_error_logs` | UPDATE | admin, manager | `Admins can update error logs` |
| `runtime_error_logs` | DELETE | admin | `Admins can delete error logs` |
| `scim_operations_log` | SELECT | admin | `Admins view scim logs` |
| `scim_tokens` | ALL | admin | `Admins manage scim_tokens` |
| `security_alerts` | ALL | admin | `security_alerts_admin_all` |
| `security_audit_logs` | SELECT | admin | `Only admins can view security logs` |
| `security_settings` | ALL | admin | `sec_settings_admin_all` |
| `sefaz_dfe_cursor` | SELECT | admin | `cursor_admin_read` |
| `slo_metrics_diarias` | SELECT | admin | `slo_metrics_admin_select` |
| `slow_query_alerts` | SELECT | admin | `Admins podem visualizar slow_query_alerts` |
| `sped_contabil_arquivos` | UPDATE | admin, financeiro | `sped_arquivos_update_admin` |
| `sped_contabil_arquivos` | DELETE | admin | `sped_arquivos_delete_admin` |
| `split_payment_transacoes` | INSERT | admin, financeiro | `Financeiro+ podem inserir split_payment_transacoes` |
| `split_payment_transacoes` | SELECT | admin, financeiro | `Financeiro+ podem ver split_payment_transacoes` |
| `split_payment_transacoes` | DELETE | admin | `Admin pode deletar split_payment_transacoes` |
| `split_payment_transacoes` | UPDATE | admin, financeiro | `Financeiro+ podem atualizar split_payment_transacoes` |
| `sso_login_attempts` | SELECT | admin | `Admins can view SSO login attempts` |
| `sso_providers` | ALL | admin | `Admins manage sso providers` |
| `sso_role_mappings` | ALL | admin | `sso_role_mappings_admin` |
| `sso_sandbox_runs` | ALL | admin | `sso_sandbox_runs_admin` |
| `sso_user_groups` | SELECT | admin | `sso_user_groups_select` |
| `tax_audit_trail` | SELECT | admin | `tax_audit_select` |
| `templates_cobranca` | ALL | admin | `templates_cobranca_tenant_rw` |
| `transacoes_bancarias` | UPDATE | admin, financeiro | `transacoes_bancarias_financeiro_update` |
| `transacoes_bancarias` | INSERT | admin, financeiro | `transacoes_bancarias_financeiro_insert` |
| `transferencias` | ALL | admin | `Empresa-based access` |
| `ufs` | ALL | admin | `admin_all` |
| `user_devices` | UPDATE | admin | `Users can update their devices` |
| `user_devices` | DELETE | admin | `Users can delete their devices` |
| `user_digest_preferences` | SELECT | admin | `Admins visualizam preferencias de digest` |
| `user_empresas` | SELECT | admin | `Users view own empresa links` |
| `user_empresas` | ALL | admin | `Admins manage user_empresas` |
| `user_passkeys` | DELETE | admin | `Users can delete their passkeys` |
| `user_roles` | UPDATE | admin | `Admins can update user roles` |
| `user_roles` | SELECT | admin | `Users can view own roles` |
| `user_roles` | ALL | admin | `Admins can manage all roles` |
| `user_roles` | DELETE | admin | `Admins can delete user roles` |
| `user_roles` | INSERT | admin | `Admins can insert user roles` |
| `vendedores` | ALL | admin | `Empresa-based access` |
| `verificacoes_conformidade` | ALL | admin | `Access by empresa_id` |
| `webauthn_challenges` | DELETE | admin | `Users can delete their challenges` |
| `webauthn_challenges` | SELECT | admin | `Authenticated can read own challenges` |
| `webhook_dlq` | SELECT | admin | `Admins podem visualizar DLQ` |
| `webhook_dlq` | UPDATE | admin | `Admins podem atualizar DLQ` |
| `webhook_events` | UPDATE | admin, manager | `Managers can update events` |
| `webhook_events` | INSERT | admin, manager, operator | `Operators can insert events` |
| `webhook_events` | DELETE | admin | `Admins can delete events` |
| `webhook_events` | SELECT | admin, manager, viewer | `Authorized roles can view webhook events` |
| `webhooks_log` | SELECT | admin | `webhooks_log_admin_select` |
| `webhooks_log` | INSERT | admin | `webhooks_log_admin_insert` |
| `whatsapp_conversas` | ALL | admin | `Empresa-based access` |

## Decisao (etapa 016) - o vocabulario em portugues vence

**Decidido e registrado em 2026-12-13.** O mapeamento e 1:1 de **pessoas**: as
duas grafias descrevem o mesmo cargo, entao ninguem ganha nem perde acesso; o
que muda e o nome que as policies passam a usar.

| Rotulo aposentado | Rotulo canonico | Por que |
| ----------------- | --------------- | ------- |
| `manager` | `financeiro` | 41 mencoes em 20 tabelas x 103 mencoes em 57 tabelas: o nome em portugues e o que o resto do sistema ja usa, e nenhuma linha de `user_empresas`/`user_roles` carrega `manager` |
| `operator` | `operacional` | mesma logica (13 x 15 mencoes); `operacional` ja e o rotulo das policies de `clientes`, `fornecedores` e `notas_fiscais` |
| `viewer` | `visualizador` | 3 x 2 mencoes; `visualizador` e o `DEFAULT` literal de `user_roles.role` |
| `admin` | fica | unico com 360 mencoes; nao tem sinonimo |
| `contador` | fica | **nao e duplicata**: e o papel do escritorio de contabilidade (terceiro), so aparece em `asaas_config` e `regras_contabilizacao_automatica` |

### O que a decisao NAO muda

- **Quem acessa o que.** O mapa e 1:1 de pessoas; as tres perguntas desta secao
  ("manager e financeiro sao a mesma pessoa?") ficam respondidas **sim**, e por
  isso `manager` apaga nota fiscal exatamente como antes - so passa a se chamar
  `financeiro` na policy.
- **Nada de `empresa_id`.** Os predicados de tenant (`empresa_acessivel`,
  `empresa_membro_ativo`, `private.empresa_da_entidade_financeira`) ficam byte a
  byte iguais; o isolamento por empresa e das etapas 003-013.

### Como a decisao ja esta aplicada em codigo

- **Policies (etapas 017-021)**: `supabase/migrations/20261210130000_policies_vocabulario_unico.sql`
  troca o literal do papel em 17 tabelas com `ALTER POLICY` (preserva nome,
  `PERMISSIVE`/`RESTRICTIVE`, `roles` e ordem) e aborta se sobrar rotulo antigo;
  `supabase/migrations/20261213140000_policies_vocabulario_unico_lote2.sql`
  fecha as 10 policies restantes em `alert_configurations`, `alerts`,
  `risk_rules` e `notas_fiscais`.
- **Codigo novo (etapa 024)**: `scripts/ci/check-papel-vocabulario.mjs` reprova
  PR que introduza rotulo aposentado em `src/**` ou em migration nova
  (`APOSENTADOS` no topo do arquivo), e roda no `ci.yml`.
- **Medicao em producao (2026-12-13)**: 42 policies em 20 tabelas ainda citavam
  os rotulos antigos - a lista completa, com o texto de cada uma, esta na
  captura pre-migration (ledger 243). Depois das duas migrations acima, a
  conferencia da etapa 021 devolve zero.

### O que fica para a etapa 022 (DDL destrutiva)

`user_empresas.role` e `user_roles.role` sao do tipo `app_role`. Medido em
producao: **`admin` 2 + 2 e `visualizador` 1 + 1** - nenhuma linha usa
`manager`, `operator` ou `viewer`, entao a conversao de dados e no-op e a
aposentadoria do enum nao move ninguem. Ainda assim e `ALTER TYPE` (recriar tipo,
recriar `has_role`/`has_any_role`, travar as tabelas), por isso tem janela
propria e aprovacao do dono (regra 8).

## Evidencia da medicao

```sql
-- contagem por papel, derivada de pg_policies em 2026-12-03
SELECT tablename, policyname, cmd, roles, qual, with_check
  FROM pg_policies WHERE schemaname = 'public';
-- 589 policies; 539 mencoes de papel em 365 policies que citam app_role
```

Executado via Management API no projeto `bwwbeyolnnzppeuhgkcd`. Contagem por papel:

- `admin` = 360 mencoes em 218 tabelas
- `manager` = 41 mencoes em 20 tabelas
- `operator` = 13 mencoes em 9 tabelas
- `viewer` = 3 mencoes em 3 tabelas
- `financeiro` = 103 mencoes em 57 tabelas
- `operacional` = 15 mencoes em 12 tabelas
- `visualizador` = 2 mencoes em 2 tabelas
- `contador` = 2 mencoes em 2 tabelas

