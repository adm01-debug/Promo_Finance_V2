# Índices

Uso e tamanho em `stats.md`.

| tabela | índice | método | colunas | único | válido | predicado |
|---|---|---|---|---|---|---|
| private.contas_dispensadas_depois | contas_dispensadas_depois_pkey | btree | conta_pagar_id | sim | sim |  |
| private.fornecedor_chaves | fornecedor_chaves_fornecedor | btree | fornecedor_id | não | sim |  |
| private.fornecedor_chaves | fornecedor_chaves_pkey | btree | chave, fornecedor_id | sim | sim |  |
| private.saidas_registradas | saidas_registradas_conta | btree | conta_pagar_id | não | sim |  |
| private.saidas_registradas | saidas_registradas_em | btree | registrado_em | não | sim |  |
| private.saidas_registradas | saidas_registradas_pkey | btree | id | sim | sim |  |
| private.singu_chaves_pix | singu_chaves_pix_empresa | btree | singu_empresa_id | não | sim |  |
| private.singu_chaves_pix | singu_chaves_pix_pkey | btree | singu_chave_pix_id | sim | sim |  |
| public.acesso_auditoria | acesso_auditoria_colaborador_idx | btree | colaborador_id, criado_em | não | sim |  |
| public.acesso_auditoria | acesso_auditoria_entidade_idx | btree | entidade, entidade_id, criado_em | não | sim |  |
| public.acesso_auditoria | acesso_auditoria_pkey | btree | id | sim | sim |  |
| public.acesso_delegacao | acesso_delegacao_para_idx | btree | para_colaborador, inicio, fim | não | sim | `(revogada_em IS NULL)` |
| public.acesso_delegacao | acesso_delegacao_pkey | btree | id | sim | sim |  |
| public.acesso_login_config | acesso_login_config_pkey | btree | unica | sim | sim |  |
| public.acesso_login_pedidos | acesso_login_pedidos_pkey | btree | conta | sim | sim |  |
| public.acesso_papeis | acesso_papeis_colaborador_id_sistema_papel_key | btree | colaborador_id, sistema, papel | sim | sim |  |
| public.acesso_papeis | acesso_papeis_colaborador_idx | btree | colaborador_id | não | sim | `ativo` |
| public.acesso_papeis | acesso_papeis_papel_idx | btree | papel | não | sim | `ativo` |
| public.acesso_papeis | acesso_papeis_pkey | btree | id | sim | sim |  |
| public.acesso_usuario | acesso_usuario_auth_user_id_key | btree | auth_user_id | sim | sim |  |
| public.acesso_usuario | acesso_usuario_auth_user_id_uidx | btree | auth_user_id | sim | sim | `(auth_user_id IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_chefe_idx | btree | chefe_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_colaborador_uidx | btree | colaborador_id | sim | sim | `(colaborador_id IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_conta_uidx | btree |  | sim | sim | `(COALESCE(user_id, auth_user_id) IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_departamento_idx | btree | departamento_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_dp_idx | btree | dp_colaborador_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_dp_uidx | btree | dp_colaborador_id | sim | sim | `(dp_colaborador_id IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_pkey | btree | colaborador_id | sim | sim |  |
| public.acesso_usuario | acesso_usuario_time_idx | btree | time_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_user_id_uidx | btree | user_id | sim | sim | `(user_id IS NOT NULL)` |
| public.acessos_suspeitos | acessos_suspeitos_pkey | btree | id | sim | sim |  |
| public.acessos_suspeitos | idx_acessos_suspeitos_empresa_id | btree | empresa_id | não | sim |  |
| public.acessos_suspeitos | uq_acessos_suspeitos_janela | btree | tipo, janela_inicio | sim | sim |  |
| public.acoes_recomendadas | acoes_recomendadas_pkey | btree | id | sim | sim |  |
| public.acoes_recomendadas | idx_acoes_recomendadas_empresa_id | btree | empresa_id | não | sim |  |
| public.acordos_parcelamento | acordos_parcelamento_pkey | btree | id | sim | sim |  |
| public.acordos_parcelamento | idx_acordos_cliente | btree | cliente_id | não | sim |  |
| public.acordos_parcelamento | idx_acordos_empresa | btree | empresa_id | não | sim |  |
| public.acordos_parcelamento | idx_acordos_parcelamento_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.acordos_parcelamento | idx_acordos_parcelamento_created_by_fk | btree | created_by | não | sim |  |
| public.acordos_parcelamento | idx_acordos_parcelamento_empresa_id | btree | empresa_id | não | sim |  |
| public.alert_configurations | alert_configurations_alert_type_channel_key | btree | alert_type, channel | sim | sim |  |
| public.alert_configurations | alert_configurations_pkey | btree | id | sim | sim |  |
| public.alert_configurations | idx_alert_configurations_empresa_id | btree | empresa_id | não | sim |  |
| public.alertas | alertas_pkey | btree | id | sim | sim |  |
| public.alertas | idx_alertas_empresa_id | btree | empresa_id, created_at | não | sim |  |
| public.alertas_preditivos | alertas_preditivos_pkey | btree | id | sim | sim |  |
| public.alertas_preditivos | idx_alertas_preditivos_empresa_id | btree | empresa_id | não | sim |  |
| public.alertas_tributarios | alertas_tributarios_pkey | btree | id | sim | sim |  |
| public.alertas_tributarios | idx_alertas_tributarios_empresa_id | btree | empresa_id | não | sim |  |
| public.alertas_tributarios | idx_alertas_tributarios_resolvido_por | btree | resolvido_por | não | sim |  |
| public.alertas_tributarios | idx_alertas_tributarios_user_id | btree | user_id | não | sim |  |
| public.alerts | alerts_pkey | btree | id | sim | sim |  |
| public.alerts | idx_alerts_empresa_id | btree | empresa_id | não | sim |  |
| public.alerts_sent | alerts_sent_pkey | btree | id | sim | sim |  |
| public.alerts_sent | idx_alerts_sent_alert_id_fk | btree | alert_id | não | sim |  |
| public.aliquotas_interestaduais | aliquotas_interestaduais_pkey | btree | id | sim | sim |  |
| public.aliquotas_interestaduais | aliquotas_interestaduais_unique | btree | uf_origem, uf_destino, vigente_de | sim | sim |  |
| public.aliquotas_internas_uf | aliquotas_internas_uf_pkey | btree | id | sim | sim |  |
| public.aliquotas_internas_uf | aliquotas_internas_uf_unique | btree | uf, categoria_produto, vigente_de | sim | sim |  |
| public.aliquotas_iss_municipal | aliq_iss_mun_geral_unq | btree | codigo_ibge, vigente_de | sim | sim | `(item_lista_id IS NULL)` |
| public.aliquotas_iss_municipal | aliq_iss_mun_unq | btree | codigo_ibge, item_lista_id, vigente_de | sim | sim |  |
| public.aliquotas_iss_municipal | aliquotas_iss_municipal_pkey | btree | id | sim | sim |  |
| public.aliquotas_iss_municipal | idx_aliq_iss_ibge | btree | codigo_ibge | não | sim |  |
| public.aliquotas_iss_municipal | idx_aliquotas_iss_municipal_item_lista_id_fk | btree | item_lista_id | não | sim |  |
| public.allowed_countries | allowed_countries_pkey | btree | id | sim | sim |  |
| public.allowed_ips | allowed_ips_pkey | btree | id | sim | sim |  |
| public.analises_credito | analises_credito_origem_ref_key | btree | origem, referencia_externa | sim | sim |  |
| public.analises_credito | analises_credito_pkey | btree | id | sim | sim |  |
| public.analises_credito | idx_analises_credito_cliente_id | btree | cliente_id | não | sim |  |
| public.analises_credito | idx_analises_credito_cnpj | btree | cnpj | não | sim | `(cnpj IS NOT NULL)` |
| public.analises_credito | idx_analises_credito_empresa_id | btree | empresa_id | não | sim |  |
| public.analises_credito | idx_analises_credito_status_created | btree | status, created_at | não | sim |  |
| public.analises_credito_historico | analises_credito_historico_pkey | btree | id | sim | sim |  |
| public.analises_credito_historico | idx_analises_credito_historico_analise | btree | analise_id, criado_em | não | sim |  |
| public.anexos_financeiros | anexos_financeiros_comprovante_idx | btree | entidade_id, created_at | não | sim | `(finalidade = 'comprovante_pagamento'::text)` |
| public.anexos_financeiros | anexos_financeiros_pkey | btree | id | sim | sim |  |
| public.anexos_financeiros | idx_anexos_financeiros_empresa_id | btree | empresa_id | não | sim |  |
| public.anomalia_detection_runs | anomalia_detection_runs_pkey | btree | id | sim | sim |  |
| public.anomalia_detection_runs | idx_anomalia_detection_runs_triggered_by_fk | btree | triggered_by | não | sim |  |
| public.anomalia_toast_eventos | anomalia_toast_eventos_pkey | btree | id | sim | sim |  |
| public.anomalia_toast_eventos | idx_anomalia_toast_eventos_anomalia_id_fk | btree | anomalia_id | não | sim |  |
| public.anomalia_toast_eventos | idx_anomalia_toast_eventos_centro_custo_id | btree | centro_custo_id | não | sim |  |
| public.anomalia_toast_eventos | idx_anomalia_toast_eventos_user_id_fk | btree | user_id | não | sim |  |
| public.anomalias_detectadas | anomalias_detectadas_pkey | btree | id | sim | sim |  |
| public.anomalias_detectadas | anomalias_detectadas_tarefa_id_idx | btree | tarefa_id | não | sim |  |
| public.anomalias_detectadas | idx_anomalias_detectadas_empresa_id | btree | empresa_id | não | sim |  |
| public.anomalias_detectadas | idx_anomalias_detectadas_user_id_fk | btree | user_id | não | sim |  |
| public.api_keys | api_keys_chave_key | btree | chave | sim | sim |  |
| public.api_keys | api_keys_hash_unico | btree | key_hash | sim | sim |  |
| public.api_keys | api_keys_nome_unico_por_empresa | btree | empresa_id, name | sim | sim |  |
| public.api_keys | api_keys_pkey | btree | id | sim | sim |  |
| public.api_keys | idx_api_keys_empresa | btree | empresa_id, created_at | não | sim |  |
| public.aprovacao_assinaturas | aprovacao_assinaturas_pkey | btree | id | sim | sim |  |
| public.aprovacao_assinaturas | aprovacao_assinaturas_unica | btree | solicitacao_id, user_id | sim | sim |  |
| public.aprovacao_assinaturas | idx_aprovacao_assinaturas_solicitacao | btree | solicitacao_id | não | sim |  |
| public.aprovacao_assinaturas | idx_aprovacao_assinaturas_user_id | btree | user_id | não | sim |  |
| public.aprovacao_comentarios | aprovacao_comentarios_pkey | btree | id | sim | sim |  |
| public.aprovacao_comentarios | idx_aprovacao_comentarios_user_id_fk | btree | user_id | não | sim |  |
| public.apuracoes_irpj_csll | apuracoes_irpj_csll_pkey | btree | id | sim | sim |  |
| public.apuracoes_irpj_csll | idx_apuracoes_irpj_csll_created_by_fk | btree | created_by | não | sim |  |
| public.apuracoes_irpj_csll | idx_apuracoes_irpj_csll_empresa_id | btree | empresa_id | não | sim |  |
| public.apuracoes_tributarias | apuracoes_tributarias_pkey | btree | id | sim | sim |  |
| public.apuracoes_tributarias | idx_apuracoes_tributarias_created_by | btree | created_by | não | sim |  |
| public.apuracoes_tributarias | idx_apuracoes_tributarias_empresa | btree | empresa_id | não | sim |  |
| public.asaas_audit_trail | asaas_audit_trail_pkey | btree | id | sim | sim |  |
| public.asaas_audit_trail | idx_asaas_audit_trail_asaas_payment_id_fk | btree | asaas_payment_id | não | sim |  |
| public.asaas_audit_trail | idx_asaas_audit_trail_user_id | btree | user_id | não | sim |  |
| public.asaas_config | asaas_config_empresa_id_key | btree | empresa_id | sim | sim |  |
| public.asaas_config | asaas_config_pkey | btree | id | sim | sim |  |
| public.asaas_credit_risk_analysis | asaas_credit_risk_analysis_pkey | btree | id | sim | sim |  |
| public.asaas_credit_risk_analysis | idx_asaas_credit_risk_analysis_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.asaas_customers | asaas_customers_asaas_id_key | btree | asaas_id | sim | sim |  |
| public.asaas_customers | asaas_customers_pkey | btree | id | sim | sim |  |
| public.asaas_customers | idx_asaas_customers_empresa_id | btree | empresa_id | não | sim |  |
| public.asaas_payment_links | asaas_payment_links_asaas_link_id_key | btree | asaas_link_id | sim | sim |  |
| public.asaas_payment_links | asaas_payment_links_pkey | btree | id | sim | sim |  |
| public.asaas_payment_links | idx_asaas_payment_links_created_by_fk | btree | created_by | não | sim |  |
| public.asaas_payment_links | idx_asaas_payment_links_empresa_id | btree | empresa_id | não | sim |  |
| public.asaas_payments | asaas_payments_asaas_id_key | btree | asaas_id | sim | sim |  |
| public.asaas_payments | asaas_payments_pkey | btree | id | sim | sim |  |
| public.asaas_payments | idx_asaas_payments_asaas_customer_id_fk | btree | asaas_customer_id | não | sim |  |
| public.asaas_payments | idx_asaas_payments_empresa_id | btree | empresa_id | não | sim |  |
| public.asaas_reconciliation_suggestions | asaas_reconciliation_suggestions_pkey | btree | id | sim | sim |  |
| public.asaas_reconciliation_suggestions | idx_asaas_reconciliation_suggestions_contas_pagar_id_fk | btree | contas_pagar_id | não | sim |  |
| public.asaas_reconciliation_suggestions | idx_asaas_reconciliation_suggestions_contas_receber_id_fk | btree | contas_receber_id | não | sim |  |
| public.asaas_reconciliation_suggestions | idx_asaas_reconciliation_suggestions_empresa_id | btree | empresa_id | não | sim |  |
| public.asaas_sync_queue | asaas_sync_queue_pkey | btree | id | sim | sim |  |
| public.asaas_sync_queue | idx_asaas_sync_queue_asaas_payment_id_fk | btree | asaas_payment_id | não | sim |  |
| public.asaas_transfers | asaas_transfers_asaas_id_key | btree | asaas_id | sim | sim |  |
| public.asaas_transfers | asaas_transfers_pkey | btree | id | sim | sim |  |
| public.asaas_transfers | idx_asaas_transfers_conta_pagar_id | btree | conta_pagar_id | não | sim |  |
| public.asaas_transfers | idx_asaas_transfers_empresa_id | btree | empresa_id | não | sim |  |
| public.asaas_transfers | idx_asaas_transfers_fornecedor_chave_pix_id | btree | fornecedor_chave_pix_id | não | sim |  |
| public.asaas_transfers | idx_asaas_transfers_fornecedor_dia | btree | fornecedor_id, created_at | não | sim |  |
| public.asaas_transfers | idx_asaas_transfers_idempotency | btree | empresa_id, idempotency_key | sim | sim |  |
| public.asaas_transfers | idx_asaas_transfers_user_id | btree | user_id | não | sim |  |
| public.audit_logs | audit_logs_pkey | btree | id, created_at | sim | sim |  |
| public.audit_logs | idx_audit_logs_created_at | btree | created_at | não | sim |  |
| public.audit_logs | idx_audit_logs_table | btree | table_name, created_at | não | sim |  |
| public.audit_logs | idx_audit_logs_user_id | btree | user_id, created_at | não | sim |  |
| public.audit_logs_arquivo | idx_audit_logs_arquivo_created | btree | created_at | não | sim |  |
| public.audit_logs_arquivo | uq_audit_logs_arquivo_id | btree | id | sim | sim |  |
| public.auditoria_financeira | auditoria_financeira_pkey | btree | id | sim | sim |  |
| public.auditoria_financeira | idx_auditoria_financeira_empresa_id | btree | empresa_id | não | sim |  |
| public.auditoria_financeira | idx_auditoria_financeira_registro | btree | tabela, registro_id, created_at | não | sim |  |
| public.auditoria_tributaria | auditoria_tributaria_pkey | btree | id | sim | sim |  |
| public.auditoria_tributaria | idx_auditoria_trib_criado | btree | criado_em | não | sim |  |
| public.auditoria_tributaria | idx_auditoria_tributaria_empresa_id | btree | empresa_id | não | sim |  |
| public.ausencias_alcada | ausencias_alcada_encerrada_por | btree | encerrada_por | não | sim |  |
| public.ausencias_alcada | ausencias_alcada_pessoa | btree | user_id, inicio, fim | não | sim |  |
| public.ausencias_alcada | ausencias_alcada_pkey | btree | id | sim | sim |  |
| public.ausencias_alcada | ausencias_alcada_registrada_por | btree | registrada_por | não | sim |  |
| public.auth_logs | auth_logs_pkey | btree | id | sim | sim |  |
| public.benchmarks_setoriais | benchmark_unico | btree | cnae_prefix, regime, vigencia_inicio | sim | sim |  |
| public.benchmarks_setoriais | benchmarks_setoriais_pkey | btree | id | sim | sim |  |
| public.beneficios_fiscais | beneficios_fiscais_codigo_key | btree | codigo | sim | sim |  |
| public.beneficios_fiscais | beneficios_fiscais_pkey | btree | id | sim | sim |  |
| public.bitrix24_activities | bitrix24_activities_pkey | btree | id | sim | sim |  |
| public.bitrix24_stage_mappings | bitrix24_stage_mappings_pkey | btree | id | sim | sim |  |
| public.bitrix24_stage_mappings | uq_bitrix24_stage_mappings_stage | btree |  | sim | sim |  |
| public.bitrix24_tokens | bitrix24_tokens_pkey | btree | id | sim | sim |  |
| public.bitrix_field_mappings | bitrix_field_mappings_pkey | btree | id | sim | sim |  |
| public.bitrix_field_mappings | idx_bitrix_field_mappings_empresa_id | btree | empresa_id | não | sim |  |
| public.bitrix_oauth_tokens | bitrix_oauth_tokens_pkey | btree | id | sim | sim |  |
| public.bitrix_oauth_tokens | idx_bitrix_oauth_tokens_empresa_id | btree | empresa_id | não | sim |  |
| public.bitrix_sync_logs | bitrix_sync_logs_pkey | btree | id | sim | sim |  |
| public.bitrix_sync_logs | idx_bitrix_sync_logs_empresa_id | btree | empresa_id | não | sim |  |
| public.bitrix_webhook_events | bitrix_webhook_events_pkey | btree | id | sim | sim |  |
| public.bling_sync_logs | bling_sync_logs_pkey | btree | id | sim | sim |  |
| public.bling_sync_logs | idx_bling_sync_logs_empresa_id | btree | empresa_id | não | sim |  |
| public.bling_tokens | bling_tokens_empresa_id_key | btree | empresa_id | sim | sim |  |
| public.bling_tokens | bling_tokens_pkey | btree | id | sim | sim |  |
| public.bling_webhook_events | bling_webhook_events_pkey | btree | id | sim | sim |  |
| public.bling_webhook_events | idx_bling_webhook_events_created | btree | created_at | não | sim |  |
| public.bling_webhook_events | idx_bling_webhook_events_empresa_id | btree | empresa_id | não | sim |  |
| public.bloat_snapshots | bloat_snapshots_pkey | btree | id | sim | sim |  |
| public.bloat_snapshots | bloat_snapshots_snapshot_date_table_name_key | btree | snapshot_date, table_name | sim | sim |  |
| public.blocked_ips | blocked_ips_ip_address_key | btree | ip_address | sim | sim |  |
| public.blocked_ips | blocked_ips_pkey | btree | id | sim | sim |  |
| public.bloqueios_duplicidade | bloqueios_duplicidade_pkey | btree | id | sim | sim |  |
| public.bloqueios_duplicidade | idx_bloqueios_duplicidade_empresa_id | btree | empresa_id | não | sim |  |
| public.bloqueios_duplicidade | idx_bloqueios_duplicidade_transacao_id_fk | btree | transacao_id | não | sim |  |
| public.bloqueios_duplicidade | idx_bloqueios_duplicidade_usuario_id_fk | btree | usuario_id | não | sim |  |
| public.boletos | boletos_pkey | btree | id | sim | sim |  |
| public.boletos | idx_boletos_ativos | btree | empresa_id | não | sim | `(deleted_at IS NULL)` |
| public.boletos | idx_boletos_conta_bancaria_id | btree | conta_bancaria_id | não | sim |  |
| public.boletos | idx_boletos_conta_pagar_id | btree | conta_pagar_id | não | sim |  |
| public.boletos | idx_boletos_conta_receber | btree | conta_receber_id | não | sim | `(conta_receber_id IS NOT NULL)` |
| public.boletos | idx_boletos_conta_receber_id | btree | conta_receber_id | não | sim |  |
| public.boletos | idx_boletos_created_by_fk | btree | created_by | não | sim |  |
| public.boletos | idx_boletos_empresa_id | btree | empresa_id | não | sim |  |
| public.boletos | idx_boletos_status | btree | status | não | sim |  |
| public.boletos | idx_boletos_user_id_fk | btree | user_id | não | sim |  |
| public.boletos | idx_boletos_vencimento | btree | vencimento | não | sim |  |
| public.budgets | budgets_pkey | btree | id | sim | sim |  |
| public.budgets | idx_budgets_company_user | btree | company_id, user_id | não | sim |  |
| public.budgets | idx_budgets_user_id_fk | btree | user_id | não | sim |  |
| public.catalogo_aliquota_referencia | catalogo_aliquota_referencia_cbs_uk | btree | ano | sim | sim | `(tributo = 'cbs'::text)` |
| public.catalogo_aliquota_referencia | catalogo_aliquota_referencia_ibs_mun_uk | btree | ano, municipio_ibge | sim | sim | `(tributo = 'ibs_mun'::text)` |
| public.catalogo_aliquota_referencia | catalogo_aliquota_referencia_ibs_uf_uk | btree | ano, uf | sim | sim | `(tributo = 'ibs_uf'::text)` |
| public.catalogo_aliquota_referencia | catalogo_aliquota_referencia_pkey | btree | id | sim | sim |  |
| public.catalogo_cclasstrib | catalogo_cclasstrib_pkey | btree | cclasstrib, inicio_vigencia | sim | sim |  |
| public.catalogo_fundamentacao | catalogo_fundamentacao_pkey | btree | cclasstrib, cst, conjunto_tributo, inicio_vigencia | sim | sim |  |
| public.catalogo_fundamentacao | catalogo_fundamentacao_vigencia_idx | btree | inicio_vigencia, fim_vigencia | não | sim |  |
| public.catalogo_nbs | catalogo_nbs_pkey | btree | nbs, inicio_vigencia | sim | sim |  |
| public.catalogo_ncm | catalogo_ncm_pkey | btree | ncm, inicio_vigencia | sim | sim |  |
| public.catalogos_fiscais_cargas | catalogos_fiscais_cargas_checksum_key | btree | checksum | sim | sim |  |
| public.catalogos_fiscais_cargas | catalogos_fiscais_cargas_pkey | btree | id | sim | sim |  |
| public.catalogos_tributarios_health_history | catalogos_health_history_dia_key | btree | dia | sim | sim |  |
| public.catalogos_tributarios_health_history | catalogos_tributarios_health_history_pkey | btree | id | sim | sim |  |
| public.categorias | categorias_empresa_tipo_nome_uq | btree | empresa_id, tipo | sim | sim |  |
| public.categorias | categorias_pkey | btree | id | sim | sim |  |
| public.categorias | idx_categorias_empresa | btree | empresa_id | não | sim |  |
| public.categorias | idx_categorias_plano_conta_id_fk | btree | plano_conta_id | não | sim |  |
| public.centros_custo | centros_custo_pkey | btree | id | sim | sim |  |
| public.centros_custo | idx_centros_custo_ativos | btree | id | não | sim | `(deleted_at IS NULL)` |
| public.centros_custo | idx_centros_custo_empresa_id | btree | empresa_id | não | sim |  |
| public.centros_custo | idx_centros_custo_parent_id_fk | btree | parent_id | não | sim |  |
| public.centros_custo | idx_centros_custo_user_id_fk | btree | user_id | não | sim |  |
| public.ci_security_gate_events | ci_security_gate_events_pkey | btree | id | sim | sim |  |
| public.clientes | clientes_cpf_cnpj_key | btree | cpf_cnpj | sim | sim |  |
| public.clientes | clientes_pkey | btree | id | sim | sim |  |
| public.clientes | idx_clientes_ativo | btree | ativo | não | sim |  |
| public.clientes | idx_clientes_ativos | btree | empresa_id | não | sim | `(deleted_at IS NULL)` |
| public.clientes | idx_clientes_bitrix_company_id | btree | bitrix_company_id | não | sim | `(bitrix_company_id IS NOT NULL)` |
| public.clientes | idx_clientes_bitrix_contact_id | btree | bitrix_contact_id | não | sim | `(bitrix_contact_id IS NOT NULL)` |
| public.clientes | idx_clientes_empresa_id_fk | btree | empresa_id | não | sim |  |
| public.clientes | idx_clientes_nome | btree | nome | não | sim |  |
| public.clientes | idx_clientes_ramo_atividade | btree | ramo_atividade | não | sim |  |
| public.clientes | idx_clientes_user_id | btree | user_id | não | sim |  |
| public.cnaes | cnaes_codigo_key | btree | codigo | sim | sim |  |
| public.cnaes | cnaes_pkey | btree | id | sim | sim |  |
| public.cnpja_cache | cnpja_cache_pkey | btree | cnpj | sim | sim |  |
| public.cnpja_rate_limit | cnpja_rate_limit_pkey | btree | user_id, window_start | sim | sim |  |
| public.cnpja_rate_limit | idx_cnpja_rate_limit_window | btree | window_start | não | sim |  |
| public.competencias_arquivadas | competencias_arquivadas_pkey | btree | id | sim | sim |  |
| public.competencias_arquivadas | idx_competencias_arquivadas_empresa | btree | empresa_id, tabela, ano, mes | não | sim |  |
| public.compras_ajustes | compras_ajustes_empresa | btree | empresa_id, atualizado_em | não | sim |  |
| public.compras_ajustes | compras_ajustes_pkey | btree | supply_pedido_compra_id | sim | sim |  |
| public.compras_encerradas | compras_encerradas_empresa | btree | empresa_id | não | sim |  |
| public.compras_encerradas | compras_encerradas_pkey | btree | supply_pedido_compra_id | sim | sim |  |
| public.conciliacoes | conciliacoes_pkey | btree | id | sim | sim |  |
| public.conciliacoes | idx_conciliacoes_conta_bancaria_id_fk | btree | conta_bancaria_id | não | sim |  |
| public.conciliacoes | idx_conciliacoes_empresa_id_fk | btree | empresa_id | não | sim |  |
| public.conciliacoes | idx_conciliacoes_user_id_fk | btree | user_id | não | sim |  |
| public.conciliacoes_parciais | conciliacoes_parciais_pkey | btree | id | sim | sim |  |
| public.configuracoes_aprovacao | configuracoes_aprovacao_pkey | btree | id | sim | sim |  |
| public.configuracoes_aprovacao | idx_configuracoes_aprovacao_empresa_id | btree | empresa_id | não | sim |  |
| public.configuracoes_duplicidade | configuracoes_duplicidade_pkey | btree | id | sim | sim |  |
| public.configuracoes_duplicidade | idx_configuracoes_duplicidade_empresa_id | btree | empresa_id | não | sim |  |
| public.conformidade_snapshots | conformidade_snapshots_pkey | btree | id | sim | sim |  |
| public.conformidade_snapshots | conformidade_snapshots_unica | btree | empresa_id, competencia | sim | sim |  |
| public.contas_bancarias | contas_bancarias_pkey | btree | id | sim | sim |  |
| public.contas_bancarias | idx_contas_bancarias_empresa_id_fk | btree | empresa_id | não | sim |  |
| public.contas_pagar | contas_pagar_pkey | btree | id | sim | sim |  |
| public.contas_pagar | idx_contas_pagar_aprovado_por_fk | btree | aprovado_por | não | sim |  |
| public.contas_pagar | idx_contas_pagar_categoria | btree | categoria | não | sim |  |
| public.contas_pagar | idx_contas_pagar_categoria_id_fk | btree | categoria_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_centro_custo_id | btree | centro_custo_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_conta_bancaria_id | btree | conta_bancaria_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_data_pagamento | btree | data_pagamento | não | sim | `(data_pagamento IS NOT NULL)` |
| public.contas_pagar | idx_contas_pagar_data_vencimento | btree | data_vencimento | não | sim |  |
| public.contas_pagar | idx_contas_pagar_empresa | btree | empresa_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_empresa_id | btree | empresa_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_empresa_status_venc | btree | empresa_id, status, data_vencimento | não | sim |  |
| public.contas_pagar | idx_contas_pagar_fornecedor | btree | fornecedor_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_idempotency | btree | idempotency_key | sim | sim | `(idempotency_key IS NOT NULL)` |
| public.contas_pagar | idx_contas_pagar_name_prevent_duplicates | btree | empresa_id, fornecedor_nome, valor, data_vencimento, numero_documento | sim | sim | `(((status)::text <> 'cancelado'::text) AND (fornecedor_id IS NULL) AND (numero_documento IS NOT NULL))` |
| public.contas_pagar | idx_contas_pagar_pendentes_venc | btree | empresa_id, data_vencimento | não | sim | `((status)::text = 'pendente'::text)` |
| public.contas_pagar | idx_contas_pagar_prevent_duplicates | btree | empresa_id, fornecedor_id, valor, data_vencimento, numero_documento | sim | sim | `(((status)::text <> 'cancelado'::text) AND (fornecedor_id IS NOT NULL) AND (numero_documento IS NOT NULL))` |
| public.contas_pagar | idx_contas_pagar_status | btree | status | não | sim |  |
| public.contas_pagar | idx_contas_pagar_transacao_conciliada_id_fk | btree | transacao_conciliada_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_user_created | btree | user_id, created_at | não | sim |  |
| public.contas_pagar | idx_contas_pagar_user_id | btree | user_id | não | sim |  |
| public.contas_pagar | idx_contas_pagar_vencimento | btree | data_vencimento | não | sim |  |
| public.contas_pagar | idx_cp_descricao_gin | gin |  | não | sim |  |
| public.contas_pagar | idx_cp_fornecedor_status | btree | fornecedor_id, status | não | sim |  |
| public.contas_pagar | idx_cp_pendentes | btree | data_vencimento | não | sim | `((status)::text = ANY (ARRAY[('pendente'::character varying)::text, ('vencida'::character varying)::text]))` |
| public.contas_pagar | idx_cp_status_vencimento | btree | status, data_vencimento | não | sim |  |
| public.contas_receber | contas_receber_pkey | btree | id | sim | sim |  |
| public.contas_receber | idx_contas_receber_bitrix_pendente_export | btree | empresa_id, bitrix_exportado_em | não | sim | `(bitrix_deal_id IS NOT NULL)` |
| public.contas_receber | idx_contas_receber_categoria_id | btree | categoria_id | não | sim |  |
| public.contas_receber | idx_contas_receber_centro_custo_id | btree | centro_custo_id | não | sim |  |
| public.contas_receber | idx_contas_receber_cliente | btree | cliente_id | não | sim |  |
| public.contas_receber | idx_contas_receber_cliente_id | btree | cliente_id | não | sim |  |
| public.contas_receber | idx_contas_receber_conta_bancaria_id | btree | conta_bancaria_id | não | sim |  |
| public.contas_receber | idx_contas_receber_data_recebimento | btree | data_recebimento | não | sim | `(data_recebimento IS NOT NULL)` |
| public.contas_receber | idx_contas_receber_data_vencimento | btree | data_vencimento | não | sim |  |
| public.contas_receber | idx_contas_receber_empresa | btree | empresa_id | não | sim |  |
| public.contas_receber | idx_contas_receber_empresa_id | btree | empresa_id | não | sim |  |
| public.contas_receber | idx_contas_receber_empresa_status_venc | btree | empresa_id, status, data_vencimento | não | sim |  |
| public.contas_receber | idx_contas_receber_origem | btree | origem | não | sim | `(origem IS NOT NULL)` |
| public.contas_receber | idx_contas_receber_origem_documento | btree | origem, pedido_numero | não | sim | `((origem IS NOT NULL) AND (pedido_numero IS NOT NULL))` |
| public.contas_receber | idx_contas_receber_pendentes_venc | btree | empresa_id, data_vencimento | não | sim | `((status)::text = 'pendente'::text)` |
| public.contas_receber | idx_contas_receber_prevent_duplicates | btree | empresa_id, cliente_id, valor, data_vencimento, numero_documento | sim | sim | `(((status)::text <> 'cancelado'::text) AND (cliente_id IS NOT NULL) AND (numero_documento IS NOT NULL))` |
| public.contas_receber | idx_contas_receber_status | btree | status | não | sim |  |
| public.contas_receber | idx_contas_receber_transacao_conciliada_id_fk | btree | transacao_conciliada_id | não | sim |  |
| public.contas_receber | idx_contas_receber_user_created | btree | user_id, created_at | não | sim |  |
| public.contas_receber | idx_contas_receber_user_id | btree | user_id | não | sim |  |
| public.contas_receber | idx_contas_receber_vencimento | btree | data_vencimento | não | sim |  |
| public.contas_receber | idx_contas_receber_vendedor_id | btree | vendedor_id | não | sim |  |
| public.contas_receber | idx_cr_cliente_status | btree | cliente_id, status | não | sim |  |
| public.contas_receber | idx_cr_descricao_gin | gin |  | não | sim |  |
| public.contas_receber | idx_cr_pendentes | btree | data_vencimento | não | sim | `((status)::text = ANY (ARRAY[('pendente'::character varying)::text, ('vencida'::character varying)::text]))` |
| public.contas_receber | idx_cr_status_vencimento | btree | status, data_vencimento | não | sim |  |
| public.contas_receber | uq_contas_receber_referencia_externa | btree | referencia_externa | sim | sim | `(referencia_externa IS NOT NULL)` |
| public.contratos | contratos_pkey | btree | id | sim | sim |  |
| public.contratos | idx_contratos_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.contratos | idx_contratos_empresa_id | btree | empresa_id | não | sim |  |
| public.contratos | idx_contratos_fornecedor_id_fk | btree | fornecedor_id | não | sim |  |
| public.contratos | idx_contratos_user_id_fk | btree | user_id | não | sim |  |
| public.contratos_produzidos | contratos_produzidos_pkey | btree | tipo | sim | sim |  |
| public.convites | convites_pkey | btree | id | sim | sim |  |
| public.convites | convites_token_key | btree | token | sim | sim |  |
| public.convites | idx_convites_organizacao_id | btree | organizacao_id | não | sim |  |
| public.convites_contador | convites_contador_pkey | btree | id | sim | sim |  |
| public.convites_contador | convites_contador_token_hash_key | btree | token_hash | sim | sim |  |
| public.convites_contador | convites_contador_token_key | btree | token | sim | sim |  |
| public.convites_contador | idx_convites_contador_empresa | btree | empresa_id, created_at | não | sim |  |
| public.convites_contador | uq_convite_contador_ativo | btree | empresa_id | sim | sim | `((revoked_at IS NULL) AND (accepted_at IS NULL))` |
| public.creditos_sinal | creditos_sinal_conta_receber_id_key | btree | conta_receber_id | sim | sim |  |
| public.creditos_sinal | creditos_sinal_pkey | btree | id | sim | sim |  |
| public.creditos_sinal | idx_creditos_sinal_cliente | btree | empresa_id, cliente_id, status | não | sim |  |
| public.creditos_sinal | idx_creditos_sinal_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.creditos_sinal | idx_creditos_sinal_pedido | btree | pedido_numero | não | sim |  |
| public.creditos_sinal_uso | creditos_sinal_uso_pkey | btree | id | sim | sim |  |
| public.creditos_sinal_uso | idx_creditos_sinal_uso_credito | btree | credito_id | não | sim |  |
| public.creditos_sinal_uso | uq_creditos_sinal_uso_chave | btree | chave_idempotencia | sim | sim |  |
| public.creditos_sinal_uso | uq_creditos_sinal_uso_pedido | btree | credito_id, pedido_numero | sim | sim |  |
| public.creditos_tributarios | creditos_tributarios_pkey | btree | id | sim | sim |  |
| public.creditos_tributarios | idx_creditos_tributarios_apuracao_id | btree | apuracao_id | não | sim |  |
| public.creditos_tributarios | idx_creditos_tributarios_empresa_id | btree | empresa_id | não | sim |  |
| public.creditos_tributarios | idx_creditos_tributarios_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.creditos_tributarios | idx_creditos_tributarios_nota_fiscal_id_fk | btree | nota_fiscal_id | não | sim |  |
| public.cron_job_logs | cron_job_logs_pkey | btree | id | sim | sim |  |
| public.cron_job_logs | idx_cron_job_logs_created_at | btree | created_at | não | sim |  |
| public.cron_job_logs | idx_cron_job_logs_job_name | btree | job_name, executed_at | não | sim |  |
| public.custom_field_definitions | custom_field_definitions_pkey | btree | id | sim | sim |  |
| public.custom_field_definitions | idx_custom_field_definitions_empresa | btree | empresa_id | não | sim |  |
| public.custom_field_definitions | idx_custom_field_definitions_empresa_id | btree | empresa_id | não | sim |  |
| public.custom_field_values | custom_field_values_definition_id_entity_id_key | btree | definition_id, entity_id | sim | sim |  |
| public.custom_field_values | custom_field_values_pkey | btree | id | sim | sim |  |
| public.darfs | darfs_pkey | btree | id | sim | sim |  |
| public.darfs | idx_darfs_alerta_id_fk | btree | alerta_id | não | sim |  |
| public.darfs | idx_darfs_empresa_id | btree | empresa_id | não | sim |  |
| public.devolucoes_sinal | devolucoes_sinal_conta_pagar_id_key | btree | conta_pagar_id | sim | sim |  |
| public.devolucoes_sinal | devolucoes_sinal_pkey | btree | id | sim | sim |  |
| public.devolucoes_sinal | idx_devolucoes_sinal_cliente | btree | cliente_id | não | sim |  |
| public.devolucoes_sinal | idx_devolucoes_sinal_empresa | btree | empresa_id, criado_em | não | sim |  |
| public.devolucoes_sinal_historico | devolucoes_sinal_historico_pkey | btree | id | sim | sim |  |
| public.devolucoes_sinal_historico | idx_devolucoes_sinal_historico_devolucao | btree | devolucao_id, criado_em | não | sim |  |
| public.devolucoes_sinal_titulos | devolucoes_sinal_titulos_pkey | btree | devolucao_id, conta_receber_id | sim | sim |  |
| public.devolucoes_sinal_titulos | idx_devolucoes_sinal_titulos_conta | btree | conta_receber_id | não | sim |  |
| public.digest_envios_log | digest_envios_log_pkey | btree | id | sim | sim |  |
| public.digest_envios_log | idx_digest_envios_log_created_at | btree | created_at | não | sim |  |
| public.dispositivos_conhecidos | dispositivos_conhecidos_pkey | btree | id | sim | sim |  |
| public.dispositivos_conhecidos | idx_dispositivos_conhecidos_user_id_fk | btree | user_id | não | sim |  |
| public.divergencias_conciliacao | divergencias_conciliacao_pkey | btree | id | sim | sim |  |
| public.divergencias_conciliacao | idx_divergencias_conciliacao_conta_bancaria_id_fk | btree | conta_bancaria_id | não | sim |  |
| public.divergencias_conciliacao | idx_divergencias_conciliacao_empresa_id | btree | empresa_id | não | sim |  |
| public.divergencias_conciliacao | idx_divergencias_conciliacao_resolvido_por_fk | btree | resolvido_por | não | sim |  |
| public.divergencias_conciliacao | idx_divergencias_conciliacao_transacao_id_fk | btree | transacao_id | não | sim |  |
| public.edge_function_logs | edge_function_logs_pkey | btree | id | sim | sim |  |
| public.edge_function_logs | idx_edge_logs_created | btree | created_at | não | sim |  |
| public.edge_function_logs | idx_edge_logs_function | btree | function_name, created_at | não | sim |  |
| public.elisao_alertas | elisao_alertas_pkey | btree | id | sim | sim |  |
| public.elisao_alertas | idx_elisao_alertas_empresa_id | btree | empresa_id | não | sim |  |
| public.elisao_creditos_auditoria | elisao_creditos_auditoria_pkey | btree | id | sim | sim |  |
| public.elisao_creditos_auditoria | idx_elisao_creditos_auditoria_empresa_id | btree | empresa_id | não | sim |  |
| public.elisao_creditos_auditoria | idx_elisao_creditos_auditoria_nota_fiscal_id_fk | btree | nota_fiscal_id | não | sim |  |
| public.elisao_creditos_auditoria | idx_elisao_creditos_auditoria_nota_id | btree | nota_id | não | sim |  |
| public.elisao_creditos_auditoria | idx_elisao_creditos_auditoria_regra_id_fk | btree | regra_id | não | sim |  |
| public.elisao_regras_creditos | elisao_regras_creditos_codigo_key | btree | codigo | sim | sim |  |
| public.elisao_regras_creditos | elisao_regras_creditos_pkey | btree | id | sim | sim |  |
| public.elisao_simulacoes_regime | elisao_simulacoes_regime_pkey | btree | id | sim | sim |  |
| public.elisao_simulacoes_regime | idx_elisao_sim_empresa | btree | empresa_id, created_at | não | sim |  |
| public.elisao_tarefas_acionaveis | elisao_tarefas_acionaveis_pkey | btree | id | sim | sim |  |
| public.elisao_tarefas_acionaveis | elisao_tarefas_acionaveis_tarefa_id_idx | btree | tarefa_id | não | sim |  |
| public.elisao_tarefas_acionaveis | idx_elisao_tarefas_acionaveis_empresa_id | btree | empresa_id | não | sim |  |
| public.email_verifications | email_verifications_pkey | btree | id | sim | sim |  |
| public.email_verifications | email_verifications_token_hash_key | btree | token_hash | sim | sim |  |
| public.empresas | empresas_pkey | btree | id | sim | sim |  |
| public.empresas | uniq_empresas_is_padrao | btree |  | sim | sim | `is_padrao` |
| public.empresas_certificados | empresas_certificados_empresa_id_cnpj_ambiente_key | btree | empresa_id, cnpj, ambiente | sim | sim |  |
| public.empresas_certificados | empresas_certificados_pkey | btree | id | sim | sim |  |
| public.empresas_certificados | idx_empresas_certificados_criado_por | btree | criado_por | não | sim | `(criado_por IS NOT NULL)` |
| public.empresas_certificados | idx_empresas_certificados_criado_por_fk | btree | criado_por | não | sim |  |
| public.entregas_obrigacoes | entregas_obrigacoes_pkey | btree | id | sim | sim |  |
| public.entregas_obrigacoes | entregas_obrigacoes_unica | btree | empresa_id, obrigacao_id, competencia | sim | sim |  |
| public.entregas_obrigacoes | idx_entregas_obrigacoes_competencia | btree | competencia | não | sim |  |
| public.entregas_obrigacoes | idx_entregas_obrigacoes_registrado_por_fk | btree | registrado_por | não | sim |  |
| public.espelho_cargos | espelho_cargos_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  |
| public.espelho_cargos | espelho_cargos_pkey | btree | id | sim | sim |  |
| public.espelho_cargos | idx_espelho_cargos_empresa | btree | empresa_id | não | sim |  |
| public.espelho_colaboradores | espelho_colaboradores_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  |
| public.espelho_colaboradores | espelho_colaboradores_pkey | btree | id | sim | sim |  |
| public.espelho_colaboradores | idx_espelho_colaboradores_cargo | btree | empresa_id, cargo | não | sim |  |
| public.espelho_colaboradores | idx_espelho_colaboradores_empresa | btree | empresa_id | não | sim |  |
| public.espelho_contatos | espelho_contatos_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  |
| public.espelho_contatos | espelho_contatos_pkey | btree | id | sim | sim |  |
| public.espelho_contatos | idx_espelho_contatos_empresa | btree | empresa_id | não | sim |  |
| public.espelho_contatos | idx_espelho_contatos_vinculo | btree | espelho_empresa_id | não | sim |  |
| public.espelho_empresas | espelho_empresas_do_grupo | btree | source, source_id, papel | sim | sim | `(empresa_id IS NULL)` |
| public.espelho_empresas | espelho_empresas_empresa_id_source_source_id_papel_key | btree | empresa_id, source, source_id, papel | sim | sim |  |
| public.espelho_empresas | espelho_empresas_pkey | btree | id | sim | sim |  |
| public.espelho_empresas | idx_espelho_empresas_cnpj | btree | cnpj_cpf | não | sim |  |
| public.espelho_empresas | idx_espelho_empresas_empresa | btree | empresa_id, papel | não | sim |  |
| public.espelho_empresas | idx_espelho_empresas_source_id | btree | source_id | não | sim |  |
| public.espelho_produtos | espelho_produtos_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  |
| public.espelho_produtos | espelho_produtos_pkey | btree | id | sim | sim |  |
| public.espelho_produtos | idx_espelho_produtos_empresa | btree | empresa_id | não | sim |  |
| public.espelho_produtos | idx_espelho_produtos_fonte | btree | source_id | não | sim |  |
| public.espelho_produtos | idx_espelho_produtos_sku | btree | empresa_id, sku | não | sim |  |
| public.estrategias_elisao | estrategias_elisao_codigo_key | btree | codigo | sim | sim |  |
| public.estrategias_elisao | estrategias_elisao_pkey | btree | id | sim | sim |  |
| public.estrategias_elisao_catalogo | estrategias_elisao_catalogo_codigo_key | btree | codigo | sim | sim |  |
| public.estrategias_elisao_catalogo | estrategias_elisao_catalogo_pkey | btree | id | sim | sim |  |
| public.evento_destinos | evento_destinos_pkey | btree | nome | sim | sim |  |
| public.evento_inbox | evento_inbox_motivo_idx | btree | motivo, tipo, recebido_em | não | sim | `(motivo IS NOT NULL)` |
| public.evento_inbox | evento_inbox_pkey | btree | evento_id | sim | sim |  |
| public.evento_inbox | evento_inbox_singu_empresa | btree |  | não | sim | `(tipo = ANY (ARRAY['empresa.criada'::text, 'empresa.atualizada'::text]))` |
| public.evento_inbox | evento_inbox_tipo_idx | btree | tipo, recebido_em | não | sim |  |
| public.evento_inbox_erros | evento_inbox_erros_abertos_idx | btree | ultimo_em | não | sim | `(resolvido_em IS NULL)` |
| public.evento_inbox_erros | evento_inbox_erros_pkey | btree | evento_id | sim | sim |  |
| public.evento_publicacao_falha | evento_publicacao_falha_aberta_idx | btree | tipo, id | não | sim | `(republicado_em IS NULL)` |
| public.evento_publicacao_falha | evento_publicacao_falha_pkey | btree | id | sim | sim |  |
| public.evento_publicacao_falha | evento_publicacao_falha_vez_idx | btree | criado_em | não | sim |  |
| public.eventos_contabilizacao_log | eventos_contabilizacao_log_pkey | btree | id | sim | sim |  |
| public.eventos_contabilizacao_log | idx_eventos_contabilizacao_log_empresa_id | btree | empresa_id | não | sim |  |
| public.eventos_contabilizacao_log | idx_eventos_contabilizacao_log_regra_id_fk | btree | regra_id | não | sim |  |
| public.eventos_contabilizacao_log | uq_eventos_contab_sucesso | btree | tipo_evento, evento_id | sim | sim | `(status = 'sucesso'::text)` |
| public.evidencias_pacotes | evidencias_pacotes_pkey | btree | id | sim | sim |  |
| public.evidencias_pacotes | idx_evidencias_pacotes_verificacao_id_fk | btree | verificacao_id | não | sim |  |
| public.execucoes_cobranca | execucoes_cobranca_pkey | btree | id | sim | sim |  |
| public.execucoes_cobranca | idx_execucoes_cobranca_cliente_id | btree | cliente_id | não | sim |  |
| public.execucoes_cobranca | idx_execucoes_cobranca_empresa_id | btree | empresa_id | não | sim |  |
| public.execucoes_cobranca | idx_execucoes_cobranca_provider_message_id | btree | provider_message_id | não | sim | `(provider_message_id IS NOT NULL)` |
| public.execucoes_regua_cobranca | execucoes_regua_cobranca_pkey | btree | id | sim | sim |  |
| public.execucoes_regua_cobranca | idx_execucoes_regua_empresa | btree | empresa_id, created_at | não | sim |  |
| public.execucoes_regua_cobranca | uq_execucoes_regua_dia | btree | conta_receber_id, etapa | sim | sim | `((conta_receber_id IS NOT NULL) AND (canal IS NOT NULL))` |
| public.exigencia_fornecedor_registro | exigencia_fornecedor_registro_alterado_por | btree | alterado_por | não | sim |  |
| public.exigencia_fornecedor_registro | exigencia_fornecedor_registro_categoria | btree | categoria_id | não | sim |  |
| public.exigencia_fornecedor_registro | exigencia_fornecedor_registro_chave | btree | tipo, categoria_id, id | não | sim |  |
| public.exigencia_fornecedor_registro | exigencia_fornecedor_registro_pkey | btree | id | sim | sim |  |
| public.expert_conversations | expert_conversations_pkey | btree | id | sim | sim |  |
| public.expert_conversations | idx_expert_conversations_empresa_id | btree | empresa_id | não | sim |  |
| public.expert_conversations | idx_expert_conversations_user_id_fk | btree | user_id | não | sim |  |
| public.expert_messages | expert_messages_pkey | btree | id | sim | sim |  |
| public.expert_messages | idx_expert_messages_conversation_id_fk | btree | conversation_id | não | sim |  |
| public.extrato_bancario | extrato_bancario_hash_transacao_key | btree | hash_transacao | sim | sim |  |
| public.extrato_bancario | extrato_bancario_pkey | btree | id | sim | sim |  |
| public.extrato_bancario | idx_extrato_bancario_conta_bancaria_id_fk | btree | conta_bancaria_id | não | sim |  |
| public.extrato_bancario | idx_extrato_bancario_user_id_fk | btree | user_id | não | sim |  |
| public.faixas_simples_nacional | faixas_simples_anexo_faixa_key | btree | anexo, faixa, vigente_de | sim | sim |  |
| public.faixas_simples_nacional | faixas_simples_nacional_pkey | btree | id | sim | sim |  |
| public.faturamento_mensal | faturamento_mensal_pkey | btree | id | sim | sim |  |
| public.faturamento_mensal | idx_faturamento_mensal_created_by_fk | btree | created_by | não | sim |  |
| public.faturamento_mensal | ux_faturamento_mensal_empresa_ano_mes | btree | empresa_id, ano, mes | sim | sim |  |
| public.fechamentos_tributarios | fechamentos_tributarios_empresa_id_ano_mes_key | btree | empresa_id, ano, mes | sim | sim |  |
| public.fechamentos_tributarios | fechamentos_tributarios_pkey | btree | id | sim | sim |  |
| public.fechamentos_tributarios | idx_fechamentos_tributarios_fechado_por_fk | btree | fechado_por | não | sim |  |
| public.feedback_conciliacao_ia | feedback_conciliacao_ia_pkey | btree | id | sim | sim |  |
| public.feedback_conciliacao_ia | idx_feedback_conciliacao_ia_created_by_fk | btree | created_by | não | sim |  |
| public.feedback_conciliacao_ia | idx_feedback_conciliacao_ia_transacao_id_fk | btree | transacao_id | não | sim |  |
| public.feedback_conciliacao_ia | idx_feedback_conciliacao_ia_user_id_fk | btree | user_id | não | sim |  |
| public.fila_cobrancas | fila_cobrancas_pkey | btree | id | sim | sim |  |
| public.fila_cobrancas | idx_fila_cobrancas_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.fila_cobrancas | idx_fila_cobrancas_conta_receber_id_fk | btree | conta_receber_id | não | sim |  |
| public.fila_cobrancas | idx_fila_cobrancas_empresa_id | btree | empresa_id | não | sim |  |
| public.fila_cobrancas | idx_fila_cobrancas_etapa_id_fk | btree | etapa_id | não | sim |  |
| public.fluxos_aprovacao_niveis | fluxos_aprovacao_niveis_pkey | btree | id | sim | sim |  |
| public.fluxos_aprovacao_niveis | idx_fluxos_aprovacao_niveis_configuracao_id_fk | btree | configuracao_id | não | sim |  |
| public.fluxos_aprovacao_niveis | idx_fluxos_aprovacao_niveis_empresa_id | btree | empresa_id | não | sim |  |
| public.folha_pagamento | folha_pagamento_pkey | btree | id | sim | sim |  |
| public.folha_pagamento | idx_folha_pagamento_created_by_fk | btree | created_by | não | sim |  |
| public.folha_pagamento | ux_folha_pagamento_empresa_ano_mes | btree | empresa_id, ano, mes | sim | sim |  |
| public.formas_pagamento | formas_pagamento_pkey | btree | id | sim | sim |  |
| public.formas_pagamento | idx_formas_pagamento_empresa_id | btree | empresa_id | não | sim |  |
| public.fornecedor_chaves_pix | fornecedor_chaves_pix_empresa_id | btree | empresa_id | não | sim |  |
| public.fornecedor_chaves_pix | fornecedor_chaves_pix_pkey | btree | id | sim | sim |  |
| public.fornecedor_chaves_pix | fornecedor_chaves_pix_uma_ativa | btree | fornecedor_id | sim | sim | `(status <> 'revogada'::text)` |
| public.fornecedor_credito_usos | fornecedor_credito_usos_conta_idx | btree | conta_pagar_id | não | sim |  |
| public.fornecedor_credito_usos | fornecedor_credito_usos_credito_idx | btree | credito_id | não | sim |  |
| public.fornecedor_credito_usos | fornecedor_credito_usos_empresa_idx | btree | empresa_id | não | sim |  |
| public.fornecedor_credito_usos | fornecedor_credito_usos_pkey | btree | id | sim | sim |  |
| public.fornecedor_creditos | fornecedor_creditos_disponivel_idx | btree | fornecedor_id, empresa_id, criado_em | não | sim | `((status = 'ativo'::text) AND (saldo > (0)::numeric))` |
| public.fornecedor_creditos | fornecedor_creditos_empresa_idx | btree | empresa_id | não | sim |  |
| public.fornecedor_creditos | fornecedor_creditos_pkey | btree | id | sim | sim |  |
| public.fornecedor_creditos | fornecedor_creditos_referencia_key | btree | referencia | sim | sim |  |
| public.fornecedores | fornecedores_empresa_cnpj_key | btree | cnpj | sim | sim |  |
| public.fornecedores | fornecedores_pkey | btree | id | sim | sim |  |
| public.fornecedores | fornecedores_singu_empresa_key | btree | empresa_id, singu_empresa_id | sim | sim | `(singu_empresa_id IS NOT NULL)` |
| public.fornecedores | idx_fornecedores_ativo | btree | ativo | não | sim |  |
| public.fornecedores | idx_fornecedores_ativos | btree | empresa_id | não | sim | `(deleted_at IS NULL)` |
| public.fornecedores | idx_fornecedores_empresa_id | btree | empresa_id | não | sim |  |
| public.fornecedores | idx_fornecedores_razao_social | btree | razao_social | não | sim |  |
| public.fornecedores | idx_fornecedores_user_id | btree | user_id | não | sim |  |
| public.frontend_error_alert_state | frontend_error_alert_state_pkey | btree | id | sim | sim |  |
| public.frontend_error_alert_state | frontend_error_alert_state_signature_key | btree | signature | sim | sim |  |
| public.frontend_error_alert_state | uq_frontend_error_alert_state_assinatura | btree | assinatura | sim | sim |  |
| public.frontend_error_logs | frontend_error_logs_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_01 | frontend_error_logs_2026_01_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_02 | frontend_error_logs_2026_02_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_03 | frontend_error_logs_2026_03_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_04 | frontend_error_logs_2026_04_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_05 | frontend_error_logs_2026_05_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_06 | frontend_error_logs_2026_06_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_07 | frontend_error_logs_2026_07_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_08 | frontend_error_logs_2026_08_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_09 | frontend_error_logs_2026_09_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_2026_10 | frontend_error_logs_2026_10_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_logs_default | frontend_error_logs_default_pkey | btree | id, created_at | sim | sim |  |
| public.frontend_error_silence_digest_log | frontend_error_silence_digest_log_pkey | btree | id | sim | sim |  |
| public.frontend_performance_logs | frontend_performance_logs_pkey | btree | id | sim | sim |  |
| public.frontend_performance_logs | idx_frontend_performance_logs_user_id_fk | btree | user_id | não | sim |  |
| public.frontend_performance_logs | idx_performance_logs_created_at | btree | created_at | não | sim |  |
| public.geo_blocks | geo_blocks_country_code_key | btree | country_code | sim | sim |  |
| public.geo_blocks | geo_blocks_pkey | btree | id | sim | sim |  |
| public.geo_blocks | idx_geo_blocks_blocked_by_fk | btree | blocked_by | não | sim |  |
| public.glossario_tributario | glossario_tributario_pkey | btree | id | sim | sim |  |
| public.glossario_tributario | glossario_tributario_termo_key | btree | termo | sim | sim |  |
| public.health_scores_operacionais | health_scores_operacionais_pkey | btree | id | sim | sim |  |
| public.health_scores_operacionais | idx_health_scores_operacionais_empresa_id | btree | empresa_id | não | sim |  |
| public.historico_analises_preditivas | historico_analises_preditivas_pkey | btree | id | sim | sim |  |
| public.historico_analises_preditivas | idx_historico_analises_preditivas_empresa_id | btree | empresa_id | não | sim |  |
| public.historico_cobranca | historico_cobranca_pkey | btree | id | sim | sim |  |
| public.historico_cobranca | idx_historico_cobranca_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.historico_cobranca | idx_historico_cobranca_conta_receber_id_fk | btree | conta_receber_id | não | sim |  |
| public.historico_cobranca | idx_historico_cobranca_empresa_id | btree | empresa_id | não | sim |  |
| public.historico_cobranca_whatsapp | historico_cobranca_whatsapp_pkey | btree | id | sim | sim |  |
| public.historico_cobranca_whatsapp | idx_historico_cobranca_whatsapp_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.historico_cobranca_whatsapp | idx_historico_cobranca_whatsapp_empresa_id | btree | empresa_id | não | sim |  |
| public.historico_cobrancas_boletos | historico_cobrancas_boletos_pkey | btree | id | sim | sim |  |
| public.historico_conciliacao_ia | historico_conciliacao_ia_pkey | btree | id | sim | sim |  |
| public.historico_conciliacao_ia | idx_historico_conciliacao_ia_aprovado_por_fk | btree | aprovado_por | não | sim |  |
| public.historico_conciliacao_ia | idx_historico_conciliacao_ia_conta_receber_id_fk | btree | conta_receber_id | não | sim |  |
| public.historico_conciliacao_ia | idx_historico_conciliacao_ia_created_by_fk | btree | created_by | não | sim |  |
| public.historico_conciliacao_ia | idx_historico_conciliacao_ia_sessao | btree | sessao_id | não | sim |  |
| public.historico_relatorios | historico_relatorios_pkey | btree | id | sim | sim |  |
| public.historico_relatorios | idx_historico_relatorios_relatorio_agendado_id_fk | btree | relatorio_agendado_id | não | sim |  |
| public.historico_score_saude | historico_score_saude_pkey | btree | id | sim | sim |  |
| public.historico_score_saude | idx_historico_score_saude_empresa_id | btree | empresa_id | não | sim |  |
| public.incentivos_fiscais | idx_incentivos_empresa | btree | empresa_id, ativo | não | sim |  |
| public.incentivos_fiscais | incentivos_fiscais_pkey | btree | id | sim | sim |  |
| public.index_usage_snapshots | index_usage_snapshots_pkey | btree | id | sim | sim |  |
| public.index_usage_snapshots | index_usage_snapshots_unico | btree | snapshot_date, schema_name, index_name | sim | sim |  |
| public.indicadores_chaves_leitura | idx_indicadores_chaves_criada_por | btree | criada_por | não | sim |  |
| public.indicadores_chaves_leitura | idx_indicadores_chaves_hash_ativo | btree | chave_hash | não | sim | `ativo` |
| public.indicadores_chaves_leitura | indicadores_chaves_leitura_chave_hash_key | btree | chave_hash | sim | sim |  |
| public.indicadores_chaves_leitura | indicadores_chaves_leitura_pkey | btree | id | sim | sim |  |
| public.indicadores_fonte_config | indicadores_fonte_config_pkey | btree | fonte | sim | sim |  |
| public.indices_uso_excecoes | indices_uso_excecoes_index_name_key | btree | index_name | sim | sim |  |
| public.indices_uso_excecoes | indices_uso_excecoes_pkey | btree | id | sim | sim |  |
| public.integration_secrets | idx_integration_secrets_empresa_id | btree | empresa_id | não | sim |  |
| public.integration_secrets | integration_secrets_chave_key | btree | chave | sim | sim |  |
| public.integration_secrets | integration_secrets_pkey | btree | id | sim | sim |  |
| public.integrity_alerts | idx_integrity_alerts_domain | btree | domain, severity, created_at | não | sim |  |
| public.integrity_alerts | idx_integrity_alerts_open | btree | created_at | não | sim | `(resolved_at IS NULL)` |
| public.integrity_alerts | integrity_alerts_domain_invariant_alert_hour_key | btree | domain, invariant, alert_hour | sim | sim |  |
| public.integrity_alerts | integrity_alerts_pkey | btree | id | sim | sim |  |
| public.ip_whitelist | ip_whitelist_pkey | btree | id | sim | sim |  |
| public.itens_lista_iss | idx_itens_lista_iss_vigencia | btree | vigente_de, vigente_ate | não | sim |  |
| public.itens_lista_iss | itens_lista_iss_codigo_key | btree | codigo | sim | sim |  |
| public.itens_lista_iss | itens_lista_iss_pkey | btree | id | sim | sim |  |
| public.itens_pedido_compra | idx_itens_pedido_compra_pedido_id_fk | btree | pedido_id | não | sim |  |
| public.itens_pedido_compra | itens_pedido_compra_pkey | btree | id | sim | sim |  |
| public.kpis_operacionais | idx_kpis_operacionais_empresa_id | btree | empresa_id | não | sim |  |
| public.kpis_operacionais | kpis_operacionais_pkey | btree | id | sim | sim |  |
| public.kpis_operacionais | kpis_operacionais_unique | btree | user_id, nome | sim | sim |  |
| public.lancamentos_contabeis | idx_lanc_emp_data | btree | empresa_id, data_lancamento | não | sim |  |
| public.lancamentos_contabeis | idx_lanc_origem | btree | origem, origem_id | não | sim |  |
| public.lancamentos_contabeis | idx_lancamentos_contabeis_empresa_user | btree | empresa_id, user_id | não | sim |  |
| public.lancamentos_contabeis | idx_lancamentos_contabeis_user_id_fk | btree | user_id | não | sim |  |
| public.lancamentos_contabeis | lancamentos_contabeis_empresa_comp_idx | btree | empresa_id, competencia | não | sim |  |
| public.lancamentos_contabeis | lancamentos_contabeis_pkey | btree | id | sim | sim |  |
| public.login_attempts | idx_login_attempts_contador | btree | last_attempt_at | não | sim | `counted_as_attempt` |
| public.login_attempts | idx_login_attempts_created_at | btree | created_at | não | sim |  |
| public.login_attempts | idx_login_attempts_email | btree | email | não | sim |  |
| public.login_attempts | idx_login_attempts_email_last | btree | last_attempt_at | não | sim |  |
| public.login_attempts | idx_login_attempts_locked_until | btree | locked_until | não | sim |  |
| public.login_attempts | login_attempts_pkey | btree | id | sim | sim |  |
| public.logs_baixa_automatica | idx_logs_baixa_automatica_conta_receber_id | btree | conta_receber_id | não | sim |  |
| public.logs_baixa_automatica | logs_baixa_automatica_pkey | btree | id | sim | sim |  |
| public.logs_conciliacao_retroativa | idx_logs_conciliacao_retroativa_conta_bancaria_id_fk | btree | conta_bancaria_id | não | sim |  |
| public.logs_conciliacao_retroativa | idx_logs_conciliacao_retroativa_empresa_id | btree | empresa_id | não | sim |  |
| public.logs_conciliacao_retroativa | logs_conciliacao_retroativa_pkey | btree | id | sim | sim |  |
| public.metas_financeiras | idx_metas_financeiras_empresa_id | btree | empresa_id | não | sim |  |
| public.metas_financeiras | idx_metas_financeiras_user_id_fk | btree | user_id | não | sim |  |
| public.metas_financeiras | metas_financeiras_pkey | btree | id | sim | sim |  |
| public.mfa_sessions | mfa_sessions_pkey | btree | id | sim | sim |  |
| public.movimentacoes | idx_movimentacoes_categoria_id | btree | categoria_id | não | sim |  |
| public.movimentacoes | idx_movimentacoes_centro_custo_id | btree | centro_custo_id | não | sim | `(centro_custo_id IS NOT NULL)` |
| public.movimentacoes | idx_movimentacoes_centro_custo_id_fk | btree | centro_custo_id | não | sim |  |
| public.movimentacoes | idx_movimentacoes_conta_bancaria_id | btree | conta_bancaria_id | não | sim |  |
| public.movimentacoes | idx_movimentacoes_conta_pagar | btree | conta_pagar_id | não | sim | `(conta_pagar_id IS NOT NULL)` |
| public.movimentacoes | idx_movimentacoes_conta_pagar_id | btree | conta_pagar_id | não | sim | `(deleted_at IS NULL)` |
| public.movimentacoes | idx_movimentacoes_conta_pagar_id_fk | btree | conta_pagar_id | não | sim |  |
| public.movimentacoes | idx_movimentacoes_conta_receber | btree | conta_receber_id | não | sim | `(conta_receber_id IS NOT NULL)` |
| public.movimentacoes | idx_movimentacoes_conta_receber_id | btree | conta_receber_id | não | sim | `(deleted_at IS NULL)` |
| public.movimentacoes | idx_movimentacoes_conta_receber_id_fk | btree | conta_receber_id | não | sim |  |
| public.movimentacoes | idx_movimentacoes_empresa_data | btree | empresa_id, data_movimentacao | não | sim | `(deleted_at IS NULL)` |
| public.movimentacoes | idx_movimentacoes_empresa_id | btree | empresa_id | não | sim |  |
| public.movimentacoes | idx_movimentacoes_ref_origem | btree | ref_origem | não | sim | `(ref_origem IS NOT NULL)` |
| public.movimentacoes | idx_movimentacoes_transferencia_id_fk | btree | transferencia_id | não | sim |  |
| public.movimentacoes | movimentacoes_cobranca_unica | btree | ref_origem | sim | sim | `(ref_origem ~~ 'cobranca%'::text)` |
| public.movimentacoes | movimentacoes_conta_desfeita | btree | conta_pagar_desfeita_id | não | sim | `(conta_pagar_desfeita_id IS NOT NULL)` |
| public.movimentacoes | movimentacoes_do_extrato | btree | transacao_bancaria_id | sim | sim | `(transacao_bancaria_id IS NOT NULL)` |
| public.movimentacoes | movimentacoes_estorno_unico | btree | estorno_de | sim | sim | `(estorno_de IS NOT NULL)` |
| public.movimentacoes | movimentacoes_pix_unico | btree | ref_origem | sim | sim | `(ref_origem ~~ 'pix:%'::text)` |
| public.movimentacoes | movimentacoes_pkey | btree | id | sim | sim |  |
| public.movimentacoes | movimentacoes_receber_desfeita | btree | conta_receber_desfeita_id | não | sim | `(conta_receber_desfeita_id IS NOT NULL)` |
| public.mv_performance_alerts_weekly | idx_mv_performance_alerts_weekly_pkey | btree | week_start, source, severity | sim | sim |  |
| public.n8n_dispatch_logs | idx_n8n_dispatch_logs_config_id | btree | config_id | não | sim | `(config_id IS NOT NULL)` |
| public.n8n_dispatch_logs | idx_n8n_dispatch_logs_config_id_fk | btree | config_id | não | sim |  |
| public.n8n_dispatch_logs | n8n_dispatch_logs_pkey | btree | id | sim | sim |  |
| public.n8n_workflow_configs | idx_n8n_workflow_configs_created_by | btree | created_by | não | sim | `(created_by IS NOT NULL)` |
| public.n8n_workflow_configs | n8n_workflow_configs_pkey | btree | id | sim | sim |  |
| public.ncms | idx_ncms_vigencia | btree | vigente_de, vigente_ate | não | sim |  |
| public.ncms | ncms_codigo_key | btree | codigo | sim | sim |  |
| public.ncms | ncms_pkey | btree | id | sim | sim |  |
| public.negativacoes | idx_negativacoes_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.negativacoes | idx_negativacoes_conta_receber_id_fk | btree | conta_receber_id | não | sim |  |
| public.negativacoes | idx_negativacoes_created_by | btree | created_by | não | sim |  |
| public.negativacoes | idx_negativacoes_empresa_id | btree | empresa_id | não | sim |  |
| public.negativacoes | negativacoes_pkey | btree | id | sim | sim |  |
| public.new_device_alerts | idx_new_device_alerts_device_id_fk | btree | device_id | não | sim |  |
| public.new_device_alerts | new_device_alerts_pkey | btree | id | sim | sim |  |
| public.nfe_eventos | idx_nfe_eventos_created_by | btree | created_by | não | sim | `(created_by IS NOT NULL)` |
| public.nfe_eventos | idx_nfe_eventos_created_by_fk | btree | created_by | não | sim |  |
| public.nfe_eventos | nfe_eventos_chave_tipo_seq_uk | btree | chave_acesso, tipo_evento, sequencial | sim | sim |  |
| public.nfe_eventos | nfe_eventos_pkey | btree | id | sim | sim |  |
| public.nfe_recebidas | idx_nfe_rec_dest | btree | cnpj_destinatario, data_emissao | não | sim |  |
| public.nfe_recebidas | idx_nfe_rec_empresa | btree | empresa_id | não | sim |  |
| public.nfe_recebidas | idx_nfe_recebidas_conta_pagar_id_fk | btree | conta_pagar_id | não | sim |  |
| public.nfe_recebidas | nfe_recebidas_chave_acesso_key | btree | chave_acesso | sim | sim |  |
| public.nfe_recebidas | nfe_recebidas_pkey | btree | id | sim | sim |  |
| public.nfe_recebidas | uq_nfe_rec_conta_pagar | btree | conta_pagar_id | sim | sim | `(conta_pagar_id IS NOT NULL)` |
| public.nota_fiscal_pedidos | nota_fiscal_pedidos_pedido_idx | btree | champions_pedido_id | não | sim |  |
| public.nota_fiscal_pedidos | nota_fiscal_pedidos_pkey | btree | id | sim | sim |  |
| public.nota_fiscal_pedidos | nota_fiscal_pedidos_unico | btree | nota_fiscal_id, champions_pedido_id | sim | sim |  |
| public.notas_fiscais | idx_nfe_data_emissao | btree | data_emissao | não | sim |  |
| public.notas_fiscais | idx_nfe_numero | btree | numero | não | sim |  |
| public.notas_fiscais | idx_notas_fiscais_ativos | btree | empresa_id | não | sim | `(deleted_at IS NULL)` |
| public.notas_fiscais | idx_notas_fiscais_empresa_id | btree | empresa_id | não | sim |  |
| public.notas_fiscais | idx_notas_fiscais_status | btree | status | não | sim |  |
| public.notas_fiscais | notas_fiscais_chave_acesso_key | btree | chave_acesso | sim | sim |  |
| public.notas_fiscais | notas_fiscais_pkey | btree | id | sim | sim |  |
| public.notas_fiscais_itens | notas_fiscais_itens_nota_item_uk | btree | nota_fiscal_id, n_item | sim | sim |  |
| public.notas_fiscais_itens | notas_fiscais_itens_pkey | btree | id | sim | sim |  |
| public.notas_fiscais_ocr | idx_notas_fiscais_ocr_conta_pagar_id | btree | conta_pagar_id | não | sim |  |
| public.notas_fiscais_ocr | idx_notas_fiscais_ocr_criado_por | btree | criado_por, created_at | não | sim |  |
| public.notas_fiscais_ocr | idx_notas_fiscais_ocr_empresa_id | btree | empresa_id | não | sim |  |
| public.notas_fiscais_ocr | notas_fiscais_ocr_pkey | btree | id | sim | sim |  |
| public.notification_history | idx_notification_history_source | btree | source, source_ref | não | sim |  |
| public.notification_history | idx_notification_history_user_created | btree | user_id, created_at | não | sim |  |
| public.notification_history | idx_notification_history_user_unread | btree | user_id, read_at | não | sim | `(read_at IS NULL)` |
| public.notification_history | notification_history_pkey | btree | id | sim | sim |  |
| public.open_finance_consents | idx_open_finance_consents_user_id_fk | btree | user_id | não | sim |  |
| public.open_finance_consents | open_finance_consents_pkey | btree | id | sim | sim |  |
| public.operacoes_icms | idx_operacoes_icms_empresa_id | btree | empresa_id | não | sim |  |
| public.operacoes_icms | operacoes_icms_pkey | btree | id | sim | sim |  |
| public.operacoes_tributaveis | idx_operacoes_tributaveis_empresa_id | btree | empresa_id | não | sim |  |
| public.operacoes_tributaveis | operacoes_tributaveis_pkey | btree | id | sim | sim |  |
| public.oportunidades_elisao | idx_oportunidades_elisao_empresa_id | btree | empresa_id | não | sim |  |
| public.oportunidades_elisao | idx_oportunidades_elisao_estrategia_id_fk | btree | estrategia_id | não | sim |  |
| public.oportunidades_elisao | oportunidades_elisao_pkey | btree | id | sim | sim |  |
| public.organizacao_membros | organizacao_membros_pkey | btree | id | sim | sim |  |
| public.organizacao_membros | uq_org_membro | btree | organizacao_id, usuario_id | sim | sim |  |
| public.organizacoes | organizacoes_cnpj_key | btree | cnpj | sim | sim |  |
| public.organizacoes | organizacoes_pkey | btree | id | sim | sim |  |
| public.outbox | outbox_pkey | btree | evento_id | sim | sim |  |
| public.outbox | outbox_tipo_chave_idx | btree | tipo, chave_unica | sim | sim | `(chave_unica IS NOT NULL)` |
| public.outbox | outbox_tipo_idx | btree | tipo, ocorrido_em | não | sim |  |
| public.outbox_entregas | outbox_entregas_destino_idx | btree | destino | não | sim |  |
| public.outbox_entregas | outbox_entregas_pkey | btree | evento_id, destino | sim | sim |  |
| public.outbox_entregas | outbox_entregas_vez_idx | btree | proxima_tentativa_em | não | sim | `(status = ANY (ARRAY['pendente'::text, 'enviando'::text, 'erro'::text]))` |
| public.overlay_rejeicoes_auditoria | idx_overlay_rejeicoes_auditoria_empresa_id | btree | empresa_id | não | sim |  |
| public.overlay_rejeicoes_auditoria | overlay_rejeicoes_auditoria_pkey | btree | id | sim | sim |  |
| public.pagamento_nao_realizado_motivos | pagamento_nao_realizado_motivos_ordem_key | btree | ordem | sim | sim |  |
| public.pagamento_nao_realizado_motivos | pagamento_nao_realizado_motivos_pkey | btree | codigo | sim | sim |  |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcela_chave_unica | btree | parcela_chave | sim | sim |  |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcela_unica | btree | supply_pedido_compra_id, parcela | sim | sim |  |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcelas_aguardando_idx | btree | supply_pedido_compra_id, gatilho | não | sim | `(liberacao_status = 'aguardando_gatilho'::text)` |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcelas_conta_pagar_id_key | btree | conta_pagar_id | sim | sim |  |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcelas_empresa_idx | btree | empresa_id | não | sim |  |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcelas_evento_idx | btree | evento_id | não | sim |  |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcelas_fornecedor_idx | btree | fornecedor_id | não | sim |  |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcelas_pkey | btree | id | sim | sim |  |
| public.pagamentos_desfeitos | pagamentos_desfeitos_conta | btree | conta_pagar_id | não | sim |  |
| public.pagamentos_desfeitos | pagamentos_desfeitos_empresa | btree | empresa_id, status, pedido_em | não | sim |  |
| public.pagamentos_desfeitos | pagamentos_desfeitos_estorno | btree | estorno_id | não | sim |  |
| public.pagamentos_desfeitos | pagamentos_desfeitos_pkey | btree | id | sim | sim |  |
| public.pagamentos_desfeitos | pagamentos_desfeitos_um_por_pagamento | btree | movimentacao_id | sim | sim | `(status = ANY (ARRAY['pendente'::text, 'confirmado'::text]))` |
| public.pagamentos_nao_realizados | pagamentos_nao_realizados_aberto_idx | btree | conta_pagar_id | sim | sim | `(resolvido_em IS NULL)` |
| public.pagamentos_nao_realizados | pagamentos_nao_realizados_empresa_idx | btree | empresa_id | não | sim |  |
| public.pagamentos_nao_realizados | pagamentos_nao_realizados_motivo_idx | btree | motivo | não | sim |  |
| public.pagamentos_nao_realizados | pagamentos_nao_realizados_pkey | btree | id | sim | sim |  |
| public.pagamentos_recorrentes | idx_pag_recorr_proxima | btree | proxima_geracao | não | sim | `ativo` |
| public.pagamentos_recorrentes | idx_pagamentos_recorrentes_empresa_id | btree | empresa_id | não | sim |  |
| public.pagamentos_recorrentes | pagamentos_recorrentes_pkey | btree | id | sim | sim |  |
| public.pagamentos_sem_cadastro | pagamentos_sem_cadastro_conta | btree | conta_pagar_id | não | sim |  |
| public.pagamentos_sem_cadastro | pagamentos_sem_cadastro_empresa | btree | empresa_id, criado_em | não | sim |  |
| public.pagamentos_sem_cadastro | pagamentos_sem_cadastro_pago_por | btree | pago_por | não | sim |  |
| public.pagamentos_sem_cadastro | pagamentos_sem_cadastro_pkey | btree | id | sim | sim |  |
| public.papeis_alcada_pagamento | papeis_alcada_pagamento_pkey | btree | id | sim | sim |  |
| public.papeis_alcada_pagamento | papeis_alcada_pagamento_unico | btree | user_id, papel | sim | sim |  |
| public.parametros_pagamento | parametros_pagamento_chave | btree | chave, id | não | sim |  |
| public.parametros_pagamento | parametros_pagamento_definido_por | btree | definido_por | não | sim |  |
| public.parametros_pagamento | parametros_pagamento_pkey | btree | id | sim | sim |  |
| public.parcelas_acordo | idx_parcelas_acordo_acordo_id_fk | btree | acordo_id | não | sim |  |
| public.parcelas_acordo | parcelas_acordo_pkey | btree | id | sim | sim |  |
| public.partidas_contabeis | idx_partidas_conta | btree | conta_id | não | sim |  |
| public.partidas_contabeis | idx_partidas_contabeis_conta_contabil_id_fk | btree | conta_contabil_id | não | sim |  |
| public.partidas_contabeis | idx_partidas_contabeis_empresa_id | btree | empresa_id | não | sim |  |
| public.partidas_contabeis | idx_partidas_contabeis_lancamento_id | btree | lancamento_id | não | sim |  |
| public.partidas_contabeis | partidas_contabeis_conta_lanc_idx | btree | conta_id, lancamento_id, tipo, valor | não | sim |  |
| public.partidas_contabeis | partidas_contabeis_pkey | btree | id | sim | sim |  |
| public.password_reset_requests | idx_password_reset_requests_reviewed_by_fk | btree | reviewed_by | não | sim |  |
| public.password_reset_requests | password_reset_requests_pkey | btree | id | sim | sim |  |
| public.password_reset_tokens | password_reset_tokens_pkey | btree | id | sim | sim |  |
| public.password_reset_tokens | password_reset_tokens_token_hash_key | btree | token_hash | sim | sim |  |
| public.pedidos_compra | idx_pedidos_compra_aprovado_por | btree | aprovado_por | não | sim |  |
| public.pedidos_compra | idx_pedidos_compra_centro_custo_id | btree | centro_custo_id | não | sim |  |
| public.pedidos_compra | idx_pedidos_compra_empresa_id | btree | empresa_id | não | sim |  |
| public.pedidos_compra | idx_pedidos_compra_fornecedor_id_fk | btree | fornecedor_id | não | sim |  |
| public.pedidos_compra | idx_pedidos_compra_user_id | btree | user_id | não | sim |  |
| public.pedidos_compra | pedidos_compra_pkey | btree | id | sim | sim |  |
| public.per_dcomp | idx_per_dcomp_created_by_fk | btree | created_by | não | sim |  |
| public.per_dcomp | idx_per_dcomp_empresa | btree | empresa_id | não | sim |  |
| public.per_dcomp | per_dcomp_pkey | btree | id | sim | sim |  |
| public.performance_alerts | idx_perf_alerts_created_severity | btree | created_at, severity | não | sim |  |
| public.performance_alerts | performance_alerts_aberto_por_chave | btree | source, alert_key, created_at | não | sim | `(resolved_at IS NULL)` |
| public.performance_alerts | performance_alerts_pkey | btree | id | sim | sim |  |
| public.performance_alerts | performance_alerts_source_alert_key_alert_hour_key | btree | source, alert_key, alert_hour | sim | sim |  |
| public.permissions | permissions_name_key | btree | name | sim | sim |  |
| public.permissions | permissions_pkey | btree | id | sim | sim |  |
| public.pg_stat_statements_baseline | idx_pgss_baseline_captured_at | btree | captured_at | não | sim |  |
| public.pg_stat_statements_baseline | idx_pgss_baseline_created_at | btree | created_at | não | sim |  |
| public.pg_stat_statements_baseline | idx_pgss_baseline_label | btree | label | não | sim |  |
| public.pg_stat_statements_baseline | idx_pgss_baseline_label_captured | btree | label, captured_at | não | sim |  |
| public.pg_stat_statements_baseline | pg_stat_statements_baseline_pkey | btree | id | sim | sim |  |
| public.pix_templates | idx_pix_templates_empresa_id | btree | empresa_id | não | sim |  |
| public.pix_templates | pix_templates_pkey | btree | id | sim | sim |  |
| public.plano_contas | idx_plano_contas_empresa_id_fk | btree | empresa_id | não | sim |  |
| public.plano_contas | idx_plano_contas_user_id_fk | btree | user_id | não | sim |  |
| public.plano_contas | plano_contas_empresa_codigo_uidx | btree | empresa_id, codigo | sim | sim | `(empresa_id IS NOT NULL)` |
| public.plano_contas | plano_contas_pkey | btree | id | sim | sim |  |
| public.planos_acao | idx_planos_acao_user | btree | user_id | não | sim |  |
| public.planos_acao | planos_acao_pkey | btree | id | sim | sim |  |
| public.portal_cliente_acessos | idx_portal_cliente_acessos_token_id_fk | btree | token_id | não | sim |  |
| public.portal_cliente_acessos | portal_cliente_acessos_pkey | btree | id | sim | sim |  |
| public.portal_cliente_tokens | portal_cliente_tokens_pkey | btree | id | sim | sim |  |
| public.portal_cliente_tokens | portal_cliente_tokens_token_key | btree | token | sim | sim |  |
| public.prejuizos_fiscais | idx_prejuizos_fiscais_created_by_fk | btree | created_by | não | sim |  |
| public.prejuizos_fiscais | idx_prejuizos_fiscais_empresa_id | btree | empresa_id | não | sim |  |
| public.prejuizos_fiscais | prejuizos_fiscais_pkey | btree | id | sim | sim |  |
| public.produto_cclasstrib_padrao | produto_cclasstrib_padrao_codigo_idx | btree | codigo | não | sim |  |
| public.produto_cclasstrib_padrao | produto_cclasstrib_padrao_ncm_idx | btree | ncm | não | sim |  |
| public.produto_cclasstrib_padrao | produto_cclasstrib_padrao_pkey | btree | produto_id | sim | sim |  |
| public.profiles | idx_profiles_empresa_id | btree | empresa_id | não | sim |  |
| public.profiles | profiles_pkey | btree | id | sim | sim |  |
| public.profiles | profiles_user_id_key | btree | user_id | sim | sim |  |
| public.projecoes_reforma | idx_projecoes_reforma_empresa_id | btree | empresa_id | não | sim |  |
| public.projecoes_reforma | projecoes_reforma_pkey | btree | id | sim | sim |  |
| public.protestos | idx_protestos_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.protestos | idx_protestos_conta_receber_id_fk | btree | conta_receber_id | não | sim |  |
| public.protestos | idx_protestos_created_by | btree | created_by | não | sim |  |
| public.protestos | idx_protestos_empresa_id | btree | empresa_id | não | sim |  |
| public.protestos | protestos_pkey | btree | id | sim | sim |  |
| public.protocolos_st | protocolos_st_codigo_key | btree | codigo | sim | sim |  |
| public.protocolos_st | protocolos_st_pkey | btree | id | sim | sim |  |
| public.protocolos_st_ncms | idx_protocolos_st_ncms_ncm_id_fk | btree | ncm_id | não | sim |  |
| public.protocolos_st_ncms | idx_protocolos_st_ncms_protocolo_id_fk | btree | protocolo_id | não | sim |  |
| public.protocolos_st_ncms | idx_pst_ncms_codigo | btree | ncm_codigo | não | sim |  |
| public.protocolos_st_ncms | protocolos_st_ncms_pkey | btree | id | sim | sim |  |
| public.protocolos_st_ncms | protocolos_st_ncms_unq | btree | protocolo_id, ncm_codigo | sim | sim |  |
| public.protocolos_st_ufs | protocolos_st_ufs_pkey | btree | id | sim | sim |  |
| public.protocolos_st_ufs | protocolos_st_ufs_unique | btree | protocolo_id, uf | sim | sim |  |
| public.push_subscriptions | push_subscriptions_pkey | btree | id | sim | sim |  |
| public.push_subscriptions | push_subscriptions_unique | btree | user_id, endpoint | sim | sim |  |
| public.query_telemetry | idx_query_telemetry_created_at | btree | created_at | não | sim |  |
| public.query_telemetry | idx_query_telemetry_empresa_id | btree | empresa_id | não | sim |  |
| public.query_telemetry | idx_query_telemetry_severity | btree | severity | não | sim |  |
| public.query_telemetry | idx_query_telemetry_user_created | btree | user_id, created_at | não | sim |  |
| public.query_telemetry | query_telemetry_pkey | btree | id | sim | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_created | btree | created_at | não | sim |  |
| public.rate_limit_logs | rate_limit_logs_pkey | btree | id | sim | sim |  |
| public.recomendacoes_metas_ia | idx_recomendacoes_metas_ia_empresa_id | btree | empresa_id | não | sim |  |
| public.recomendacoes_metas_ia | recomendacoes_metas_ia_pkey | btree | id | sim | sim |  |
| public.regime_decision_cache | idx_regime_cache_exp | btree | expires_at | não | sim |  |
| public.regime_decision_cache | regime_cache_unico | btree | empresa_id, ano, mes | sim | sim |  |
| public.regime_decision_cache | regime_decision_cache_pkey | btree | id | sim | sim |  |
| public.regimes_especiais_empresa | idx_regimes_especiais_empresa_empresa_id | btree | empresa_id | não | sim |  |
| public.regimes_especiais_empresa | regimes_especiais_empresa_pkey | btree | id | sim | sim |  |
| public.regimes_simulados | idx_regimes_simulados_created_by_fk | btree | created_by | não | sim |  |
| public.regimes_simulados | idx_regimes_simulados_empresa_id | btree | empresa_id | não | sim |  |
| public.regimes_simulados | regimes_simulados_pkey | btree | id | sim | sim |  |
| public.regimes_tributarios | idx_regimes_tributarios_empresa_id | btree | empresa_id | não | sim |  |
| public.regimes_tributarios | regimes_tributarios_pkey | btree | id | sim | sim |  |
| public.registro_operacional | registro_operacional_criado_por_idx | btree | criado_por | não | sim |  |
| public.registro_operacional | registro_operacional_empresa_chave_uidx | btree | empresa_id, chave_unica | sim | sim |  |
| public.registro_operacional | registro_operacional_empresa_idx | btree | empresa_id, criado_em | não | sim |  |
| public.registro_operacional | registro_operacional_origem_idx | btree | origem_tabela, origem_id | não | sim |  |
| public.registro_operacional | registro_operacional_pkey | btree | id | sim | sim |  |
| public.registro_operacional | registro_operacional_responsavel_idx | btree | responsavel_id | não | sim |  |
| public.registro_operacional | registro_operacional_tipo_idx | btree | tipo, status, criado_em | não | sim |  |
| public.registro_operacional_eventos | registro_operacional_eventos_autor_idx | btree | autor_id | não | sim |  |
| public.registro_operacional_eventos | registro_operacional_eventos_pkey | btree | id | sim | sim |  |
| public.registro_operacional_eventos | registro_operacional_eventos_registro_idx | btree | registro_id, criado_em | não | sim |  |
| public.registros_arquivados | idx_registros_arquivados_origem | btree | tabela, registro_id | não | sim |  |
| public.registros_arquivados | registros_arquivados_pkey | btree | id | sim | sim |  |
| public.regras_conciliacao | idx_regras_conciliacao_created_by_fk | btree | created_by | não | sim |  |
| public.regras_conciliacao | idx_regras_conciliacao_empresa_id | btree | empresa_id | não | sim |  |
| public.regras_conciliacao | idx_regras_conciliacao_user_id_fk | btree | user_id | não | sim |  |
| public.regras_conciliacao | regras_conciliacao_pkey | btree | id | sim | sim |  |
| public.regras_contabilizacao_automatica | idx_regras_contab_auto_categoria_id | btree | categoria_id | não | sim |  |
| public.regras_contabilizacao_automatica | regra_nome_unico_empresa | btree | empresa_id, nome | sim | sim |  |
| public.regras_contabilizacao_automatica | regras_contabilizacao_automatica_pkey | btree | id | sim | sim |  |
| public.regras_duplicidade | idx_regras_duplicidade_empresa_id | btree | empresa_id | não | sim |  |
| public.regras_duplicidade | regras_duplicidade_pkey | btree | id | sim | sim |  |
| public.regras_roteamento_financeiro | idx_regras_roteamento_financeiro_conta_bancaria_id_fk | btree | conta_bancaria_id | não | sim |  |
| public.regras_roteamento_financeiro | idx_regras_roteamento_financeiro_empresa_id | btree | empresa_id | não | sim |  |
| public.regras_roteamento_financeiro | regras_roteamento_financeiro_pkey | btree | id | sim | sim |  |
| public.regras_tarefa | regras_tarefa_chave_idx | btree | quadro_id, chave_regra | sim | sim | `(chave_regra IS NOT NULL)` |
| public.regras_tarefa | regras_tarefa_coluna_id_idx | btree | coluna_id | não | sim |  |
| public.regras_tarefa | regras_tarefa_coluna_idx | btree | coluna_id | não | sim |  |
| public.regras_tarefa | regras_tarefa_conclusao_idx | btree | evento_conclusao | não | sim | `ativa` |
| public.regras_tarefa | regras_tarefa_evento_idx | btree | evento | não | sim | `ativa` |
| public.regras_tarefa | regras_tarefa_pkey | btree | id | sim | sim |  |
| public.regras_tarefa | regras_tarefa_quadro_id_idx | btree | quadro_id | não | sim |  |
| public.regras_tarefa | regras_tarefa_quadro_idx | btree | quadro_id | não | sim |  |
| public.regua_cobranca | idx_regua_cobranca_empresa_id | btree | empresa_id | não | sim |  |
| public.regua_cobranca | regua_cobranca_pkey | btree | id | sim | sim |  |
| public.regua_cobranca_etapas | idx_regua_cobranca_etapas_regua_id_fk | btree | regua_id | não | sim |  |
| public.regua_cobranca_etapas | idx_regua_cobranca_etapas_template_id_fk | btree | template_id | não | sim |  |
| public.regua_cobranca_etapas | regua_cobranca_etapas_pkey | btree | id | sim | sim |  |
| public.regua_cobranca_status | idx_regua_cobranca_status_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.regua_cobranca_status | idx_regua_cobranca_status_conta_receber_id_fk | btree | conta_receber_id | não | sim |  |
| public.regua_cobranca_status | idx_regua_cobranca_status_empresa_id | btree | empresa_id | não | sim |  |
| public.regua_cobranca_status | idx_regua_cobranca_status_titulo_id_fk | btree | titulo_id | não | sim |  |
| public.regua_cobranca_status | regua_cobranca_status_pkey | btree | id | sim | sim |  |
| public.relatorios_agendados | idx_relatorios_agendados_empresa_id | btree | empresa_id | não | sim |  |
| public.relatorios_agendados | relatorios_agendados_pkey | btree | id | sim | sim |  |
| public.relatorios_tributarios_agendados | idx_relatorios_tributarios_agendados_empresa | btree | empresa_id | não | sim |  |
| public.relatorios_tributarios_agendados | relatorios_tributarios_agendados_pkey | btree | id | sim | sim |  |
| public.resumos_executivos_semanais | idx_resumos_executivos_semanais_empresa_id | btree | empresa_id | não | sim |  |
| public.resumos_executivos_semanais | resumos_executivos_semanais_empresa_id_semana_inicio_key | btree | empresa_id, semana_inicio | sim | sim |  |
| public.resumos_executivos_semanais | resumos_executivos_semanais_pkey | btree | id | sim | sim |  |
| public.retencao_politicas | retencao_politicas_pkey | btree | id | sim | sim |  |
| public.retencao_politicas | retencao_politicas_tabela_key | btree | tabela | sim | sim |  |
| public.retencoes_fonte | idx_retencoes_fonte_empresa_id | btree | empresa_id | não | sim |  |
| public.retencoes_fonte | retencoes_fonte_pkey | btree | id | sim | sim |  |
| public.risk_rules | idx_risk_rules_empresa_id | btree | empresa_id | não | sim |  |
| public.risk_rules | risk_rules_pkey | btree | id | sim | sim |  |
| public.role_permissions | idx_role_permissions_permission_id_fk | btree | permission_id | não | sim |  |
| public.role_permissions | role_permissions_pkey | btree | id | sim | sim |  |
| public.role_permissions | role_permissions_role_permission_id_key | btree | role, permission_id | sim | sim |  |
| public.rpc_observability_metrics | rpc_observability_metrics_pkey | btree | id | sim | sim |  |
| public.runtime_error_logs | runtime_error_logs_pkey | btree | id | sim | sim |  |
| public.saved_filter_subscriptions | idx_sfs_filter | btree | saved_filter_id | não | sim |  |
| public.saved_filter_subscriptions | idx_sfs_user | btree | user_id | não | sim |  |
| public.saved_filter_subscriptions | saved_filter_subscriptions_filter_id_user_id_canal_key | btree | filter_id, user_id, canal | sim | sim |  |
| public.saved_filter_subscriptions | saved_filter_subscriptions_pkey | btree | id | sim | sim |  |
| public.saved_filter_subscriptions | saved_filter_subscriptions_user_id_saved_filter_id_key | btree | user_id, saved_filter_id | sim | sim |  |
| public.saved_filters | idx_saved_filters_created_by_fk | btree | created_by | não | sim |  |
| public.saved_filters | idx_saved_filters_empresa | btree | empresa_id | não | sim |  |
| public.saved_filters | idx_saved_filters_user_entity | btree | user_id, entity_type | não | sim |  |
| public.saved_filters | saved_filters_pkey | btree | id | sim | sim |  |
| public.saved_filters | saved_filters_unique | btree | user_id, entity_type, name | sim | sim |  |
| public.scim_operations_log | idx_scim_operations_log_empresa_id | btree | empresa_id | não | sim |  |
| public.scim_operations_log | scim_operations_log_pkey | btree | id | sim | sim |  |
| public.scim_setup_checklist | scim_setup_checklist_pkey | btree | id | sim | sim |  |
| public.scim_tokens | idx_scim_tokens_created_by_fk | btree | created_by | não | sim |  |
| public.scim_tokens | idx_scim_tokens_empresa_id | btree | empresa_id | não | sim |  |
| public.scim_tokens | idx_scim_tokens_provider_id_fk | btree | provider_id | não | sim |  |
| public.scim_tokens | scim_tokens_pkey | btree | id | sim | sim |  |
| public.scim_tokens | scim_tokens_token_hash_key | btree | token_hash | sim | sim |  |
| public.security_alerts | idx_security_alerts_empresa_id | btree | empresa_id | não | sim |  |
| public.security_alerts | security_alerts_pkey | btree | id | sim | sim |  |
| public.security_audit_logs | idx_security_audit_logs_user_id_fk | btree | user_id | não | sim |  |
| public.security_audit_logs | security_audit_logs_pkey | btree | id | sim | sim |  |
| public.security_settings | security_settings_pkey | btree | id | sim | sim |  |
| public.sefaz_dfe_cursor | sefaz_dfe_cursor_cnpj_ambiente_key | btree | cnpj, ambiente | sim | sim |  |
| public.sefaz_dfe_cursor | sefaz_dfe_cursor_pkey | btree | id | sim | sim |  |
| public.sessoes_conciliacao | idx_sessoes_conciliacao_conta_bancaria_id_fk | btree | conta_bancaria_id | não | sim |  |
| public.sessoes_conciliacao | idx_sessoes_conciliacao_empresa_id | btree | empresa_id | não | sim |  |
| public.sessoes_conciliacao | sessoes_conciliacao_pkey | btree | id | sim | sim |  |
| public.simulacao_tributos_detalhados | idx_simulacao_tributos_detalhados_empresa_id | btree | empresa_id | não | sim |  |
| public.simulacao_tributos_detalhados | simulacao_tributos_detalhados_pkey | btree | id | sim | sim |  |
| public.simulacoes | idx_sim_empresa_data | btree | empresa_id, created_at | não | sim |  |
| public.simulacoes | idx_simulacoes_executada_por | btree | executada_por | não | sim |  |
| public.simulacoes | simulacoes_pkey | btree | id | sim | sim |  |
| public.slo_metrics_diarias | slo_metrics_diarias_data_servico_key | btree | data, servico | sim | sim |  |
| public.slo_metrics_diarias | slo_metrics_diarias_pkey | btree | id | sim | sim |  |
| public.slow_query_alerts | idx_slow_query_alerts_captured_at | btree | captured_at | não | sim |  |
| public.slow_query_alerts | idx_slow_query_alerts_severity | btree | severity, captured_at | não | sim |  |
| public.slow_query_alerts | slow_query_alerts_pkey | btree | id | sim | sim |  |
| public.solicitacoes_aprovacao | idx_solicitacoes_aprovacao_aprovado_por_fk | btree | aprovado_por | não | sim |  |
| public.solicitacoes_aprovacao | idx_solicitacoes_aprovacao_conta_pagar_id_fk | btree | conta_pagar_id | não | sim |  |
| public.solicitacoes_aprovacao | idx_solicitacoes_aprovacao_solicitado_por_fk | btree | solicitado_por | não | sim |  |
| public.solicitacoes_aprovacao | solicitacoes_aprovacao_pkey | btree | id | sim | sim |  |
| public.solicitacoes_lgpd | idx_solicitacoes_lgpd_created | btree | created_at | não | sim |  |
| public.solicitacoes_lgpd | idx_solicitacoes_lgpd_empresa_id | btree | empresa_id | não | sim |  |
| public.solicitacoes_lgpd | idx_solicitacoes_lgpd_user | btree | user_id | não | sim |  |
| public.solicitacoes_lgpd | solicitacoes_lgpd_pkey | btree | id | sim | sim |  |
| public.sped_contabil_arquivos | idx_sped_contabil_arquivos_empresa_id | btree | empresa_id | não | sim |  |
| public.sped_contabil_arquivos | sped_contabil_arquivos_pkey | btree | id | sim | sim |  |
| public.split_payment_transacoes | idx_split_payment_transacoes_empresa_id | btree | empresa_id | não | sim |  |
| public.split_payment_transacoes | split_payment_transacoes_pkey | btree | id | sim | sim |  |
| public.sso_login_attempts | idx_sso_attempts_state | btree | state | não | sim | `(state IS NOT NULL)` |
| public.sso_login_attempts | idx_sso_login_attempts_empresa_id | btree | empresa_id | não | sim |  |
| public.sso_login_attempts | sso_login_attempts_pkey | btree | id | sim | sim |  |
| public.sso_providers | idx_sso_providers_empresa_id | btree | empresa_id | não | sim |  |
| public.sso_providers | sso_providers_pkey | btree | id | sim | sim |  |
| public.sso_role_mappings | idx_sso_role_mappings_empresa_id | btree | empresa_id | não | sim |  |
| public.sso_role_mappings | sso_role_mappings_pkey | btree | id | sim | sim |  |
| public.sso_role_mappings | sso_role_mappings_provider_id_provider_role_app_role_key | btree | provider_id, provider_role, app_role | sim | sim |  |
| public.sso_sandbox_runs | idx_sso_sandbox_runs_provider_id_fk | btree | provider_id | não | sim |  |
| public.sso_sandbox_runs | sso_sandbox_runs_pkey | btree | id | sim | sim |  |
| public.sso_user_groups | idx_sso_user_groups_provider_id_fk | btree | provider_id | não | sim |  |
| public.sso_user_groups | sso_user_group_unico | btree | user_id, provider_id | sim | sim |  |
| public.sso_user_groups | sso_user_groups_pkey | btree | id | sim | sim |  |
| public.sso_user_groups | sso_user_groups_user_id_provider_id_group_name_key | btree | user_id, provider_id, group_name | sim | sim |  |
| public.sync_fontes | sync_fontes_pkey | btree | fonte | sim | sim |  |
| public.tarefa_anexos | tarefa_anexos_pkey | btree | id | sim | sim |  |
| public.tarefa_anexos | tarefa_anexos_tarefa_idx | btree | tarefa_id | não | sim |  |
| public.tarefa_carteira | tarefa_carteira_pkey | btree | singu_empresa_id | sim | sim |  |
| public.tarefa_checklist | tarefa_checklist_pkey | btree | id | sim | sim |  |
| public.tarefa_checklist | tarefa_checklist_tarefa_idx | btree | tarefa_id, posicao | não | sim |  |
| public.tarefa_colunas | tarefa_colunas_pkey | btree | id | sim | sim |  |
| public.tarefa_colunas | tarefa_colunas_quadro_idx | btree | quadro_id, posicao | não | sim |  |
| public.tarefa_comentarios | tarefa_comentarios_pkey | btree | id | sim | sim |  |
| public.tarefa_comentarios | tarefa_comentarios_tarefa_idx | btree | tarefa_id, criado_em | não | sim |  |
| public.tarefa_config | tarefa_config_pkey | btree | chave | sim | sim |  |
| public.tarefa_eventos | tarefa_eventos_pkey | btree | seq | sim | sim |  |
| public.tarefa_eventos | tarefa_eventos_tarefa_idx | btree | tarefa_id, seq | não | sim |  |
| public.tarefa_fechamentos_adiantados | tarefa_fechamentos_adiantados_pkey | btree | regra_id, chave | sim | sim |  |
| public.tarefa_feriados | tarefa_feriados_data_ativos_idx | btree | data | não | sim | `(removido_em IS NULL)` |
| public.tarefa_feriados | tarefa_feriados_dp_feriado_id_uk | btree | dp_feriado_id | sim | sim | `(dp_feriado_id IS NOT NULL)` |
| public.tarefa_feriados | tarefa_feriados_pkey | btree | id | sim | sim |  |
| public.tarefa_feriados | tarefa_feriados_sem_id_uk | btree | data | sim | sim | `(dp_feriado_id IS NULL)` |
| public.tarefa_ferias | tarefa_ferias_colaborador_idx | btree | colaborador_id, inicio, fim | não | sim | `(situacao = 'marcada'::text)` |
| public.tarefa_ferias | tarefa_ferias_pkey | btree | dp_ferias_id | sim | sim |  |
| public.tarefa_inbox | tarefa_inbox_pkey | btree | evento_id | sim | sim |  |
| public.tarefa_inbox_erros | tarefa_inbox_erros_abertos_idx | btree | proxima_em | não | sim | `(resolvido_em IS NULL)` |
| public.tarefa_inbox_erros | tarefa_inbox_erros_pkey | btree | evento_id, efeito | sim | sim |  |
| public.tarefa_modelos_aviso | tarefa_modelos_aviso_pkey | btree | id | sim | sim |  |
| public.tarefa_motivos_cancelamento | tarefa_motivos_cancelamento_pkey | btree | id | sim | sim |  |
| public.tarefa_motivos_cancelamento | tarefa_motivos_cancelamento_quadro_id_idx | btree | quadro_id | não | sim |  |
| public.tarefa_motivos_cancelamento | tarefa_motivos_cancelamento_quadro_idx | btree | quadro_id | não | sim |  |
| public.tarefa_motivos_cancelamento | tarefa_motivos_cancelamento_uidx | btree |  | sim | sim |  |
| public.tarefa_papeis_vagos | tarefa_papeis_vagos_aberta_uidx | btree | papel, escopo | sim | sim | `(fechada_em IS NULL)` |
| public.tarefa_papeis_vagos | tarefa_papeis_vagos_pkey | btree | tarefa_id | sim | sim |  |
| public.tarefa_quadros | tarefa_quadros_pkey | btree | id | sim | sim |  |
| public.tarefa_quadros | tarefa_quadros_sistema_idx | btree | sistema, posicao | não | sim | `ativo` |
| public.tarefa_quadros | tarefa_quadros_slug_uidx | btree | sistema, slug | sim | sim | `(slug IS NOT NULL)` |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_chave_unica_key | btree | chave_unica | sim | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_fila_idx | btree | proxima_em | não | sim | `(status = ANY (ARRAY['pendente'::text, 'erro'::text]))` |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_pkey | btree | id | sim | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_robo_id_idx | btree | robo_id | não | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_tarefa_alerta_id_idx | btree | tarefa_alerta_id | não | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_tarefa_idx | btree | tarefa_id, criado_em | não | sim |  |
| public.tarefa_robo_passos | tarefa_robo_passos_execucao_idx | btree | execucao_id, tentativa, ordem | não | sim |  |
| public.tarefa_robo_passos | tarefa_robo_passos_pkey | btree | id | sim | sim |  |
| public.tarefa_robo_versoes | tarefa_robo_versoes_pkey | btree | robo_id, versao | sim | sim |  |
| public.tarefa_robos | tarefa_robos_coluna_id_idx | btree | coluna_id | não | sim |  |
| public.tarefa_robos | tarefa_robos_evento_idx | btree | evento | não | sim | `(ativo AND (gatilho = 'evento'::text))` |
| public.tarefa_robos | tarefa_robos_pkey | btree | id | sim | sim |  |
| public.tarefa_robos | tarefa_robos_quadro_id_idx | btree | quadro_id | não | sim |  |
| public.tarefa_robos | tarefa_robos_quadro_idx | btree | quadro_id, gatilho | não | sim | `ativo` |
| public.tarefa_robos | tarefa_robos_regra_id_idx | btree | regra_id | não | sim |  |
| public.tarefa_rodizio_posicao | tarefa_rodizio_posicao_pkey | btree | chave | sim | sim |  |
| public.tarefa_times_dp | tarefa_times_dp_pkey | btree | dp_departamento | sim | sim |  |
| public.tarefas | tarefas_chave_idempotencia_uidx | btree | chave_idempotencia | sim | sim | `(chave_idempotencia IS NOT NULL)` |
| public.tarefas | tarefas_coluna_id_idx | btree | coluna_id | não | sim |  |
| public.tarefas | tarefas_coluna_idx | btree | coluna_id | não | sim |  |
| public.tarefas | tarefas_coluna_retida_id_idx | btree | coluna_retida_id | não | sim |  |
| public.tarefas | tarefas_coluna_retida_idx | btree | coluna_retida_id | não | sim |  |
| public.tarefas | tarefas_pkey | btree | id | sim | sim |  |
| public.tarefas | tarefas_quadro_idx | btree | quadro_id, coluna_id, posicao | não | sim |  |
| public.tarefas | tarefas_regra_idx | btree | regra_id | não | sim |  |
| public.tarefas | tarefas_responsavel_idx | btree | responsavel_id, status | não | sim |  |
| public.tarefas | tarefas_time_fila_idx | btree | time_id, status | não | sim | `(responsavel_id IS NULL)` |
| public.tax_audit_trail | idx_tax_audit_empresa | btree | empresa_id, created_at | não | sim |  |
| public.tax_audit_trail | tax_audit_trail_pkey | btree | id | sim | sim |  |
| public.templates_cobranca | idx_templates_cobranca_empresa_id | btree | empresa_id | não | sim |  |
| public.templates_cobranca | templates_cobranca_pkey | btree | id | sim | sim |  |
| public.transacoes_bancarias | idx_transacoes_bancarias_categoria_id_fk | btree | categoria_id | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_bancarias_confirmado_por_fk | btree | confirmado_por | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_bancarias_created_at | btree | created_at | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_bancarias_empresa_data | btree | conta_bancaria_id, data | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_bancarias_regra_id_fk | btree | regra_id | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_bancarias_status | btree | status | não | sim | `(status <> 'conciliado'::text)` |
| public.transacoes_bancarias | idx_transacoes_compensacao_aceita_em | btree | compensacao_aceita_em | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_compensacao_aceita_por | btree | compensacao_aceita_por | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_compensacao_classificacao | btree | compensacao_classificacao | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_conta | btree | conta_bancaria_id | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_data | btree | data | não | sim |  |
| public.transacoes_bancarias | idx_transacoes_pendentes | btree | conta_bancaria_id, data | não | sim | `(status = 'pendente'::text)` |
| public.transacoes_bancarias | transacoes_bancarias_pkey | btree | id | sim | sim |  |
| public.transferencias | idx_transferencias_conta_destino_id_fk | btree | conta_destino_id | não | sim |  |
| public.transferencias | idx_transferencias_conta_origem_id_fk | btree | conta_origem_id | não | sim |  |
| public.transferencias | idx_transferencias_empresa_id | btree | empresa_id | não | sim |  |
| public.transferencias | idx_transferencias_movimentacao_id_fk | btree | movimentacao_id | não | sim |  |
| public.transferencias | idx_transferencias_user_id_fk | btree | user_id | não | sim |  |
| public.transferencias | transferencias_pkey | btree | id | sim | sim |  |
| public.transferencias_canceladas | transferencias_canceladas_empresa | btree | empresa_id, status, pedido_em | não | sim |  |
| public.transferencias_canceladas | transferencias_canceladas_pkey | btree | id | sim | sim |  |
| public.transferencias_canceladas | transferencias_canceladas_transferencia | btree | transferencia_id | não | sim |  |
| public.transferencias_canceladas | transferencias_canceladas_uma | btree | transferencia_id | sim | sim | `(status = ANY (ARRAY['pendente'::text, 'confirmado'::text]))` |
| public.ufs | ufs_codigo_ibge_unq | btree | codigo_ibge | sim | sim |  |
| public.ufs | ufs_pkey | btree | id | sim | sim |  |
| public.ufs | ufs_sigla_key | btree | sigla | sim | sim |  |
| public.user_action_audit | idx_user_action_audit_user_id_fk | btree | user_id | não | sim |  |
| public.user_action_audit | user_action_audit_pkey | btree | id | sim | sim |  |
| public.user_active_filters | idx_user_active_filters_user | btree | user_id | não | sim |  |
| public.user_active_filters | user_active_filters_pkey | btree | id | sim | sim |  |
| public.user_active_filters | user_active_filters_unique | btree | user_id, entity_type | sim | sim |  |
| public.user_anomalia_preferences | user_anomalia_preferences_pkey | btree | id | sim | sim |  |
| public.user_anomalia_preferences | user_anomalia_preferences_user_id_key | btree | user_id | sim | sim |  |
| public.user_demonstrativo_preferences | user_demonstrativo_preferences_pkey | btree | id | sim | sim |  |
| public.user_demonstrativo_preferences | user_demonstrativo_preferences_user_id_key | btree | user_id | sim | sim |  |
| public.user_devices | user_devices_pkey | btree | id | sim | sim |  |
| public.user_devices | user_devices_user_id_device_fingerprint_key | btree | user_id, device_fingerprint | sim | sim |  |
| public.user_digest_preferences | user_digest_preferences_pkey | btree | id | sim | sim |  |
| public.user_digest_preferences | user_digest_preferences_user_id_key | btree | user_id | sim | sim |  |
| public.user_empresas | idx_user_empresas_empresa_ativo | btree | empresa_id, ativo | não | sim |  |
| public.user_empresas | idx_user_empresas_user_ativo_empresa | btree | user_id, ativo, empresa_id | não | sim |  |
| public.user_empresas | user_empresas_pkey | btree | id | sim | sim |  |
| public.user_empresas | user_empresas_user_id_empresa_id_key | btree | user_id, empresa_id | sim | sim |  |
| public.user_filter_presets | idx_user_filter_presets_empresa_id | btree | empresa_id | não | sim |  |
| public.user_filter_presets | idx_user_filter_presets_user_id_fk | btree | user_id | não | sim |  |
| public.user_filter_presets | user_filter_presets_pkey | btree | id | sim | sim |  |
| public.user_onboarding_progress | user_onboarding_progress_pkey | btree | id | sim | sim |  |
| public.user_onboarding_progress | user_onboarding_progress_user_id_key | btree | user_id | sim | sim |  |
| public.user_passkeys | idx_user_passkeys_user_id | btree | user_id | não | sim |  |
| public.user_passkeys | user_passkeys_credential_id_key | btree | credential_id | sim | sim |  |
| public.user_passkeys | user_passkeys_pkey | btree | id | sim | sim |  |
| public.user_preferences | user_preferences_pkey | btree | id | sim | sim |  |
| public.user_preferences | user_preferences_user_id_key_key | btree | user_id, key | sim | sim |  |
| public.user_roles | user_roles_pkey | btree | id | sim | sim |  |
| public.user_roles | user_roles_user_id_role_key | btree | user_id, role | sim | sim |  |
| public.user_sessions | idx_user_sessions_user_id_fk | btree | user_id | não | sim |  |
| public.user_sessions | user_sessions_pkey | btree | id | sim | sim |  |
| public.vendas_recebidas | idx_vendas_recebidas_conta_receber | btree | conta_receber_id | não | sim |  |
| public.vendas_recebidas | idx_vendas_recebidas_pedido | btree | pedido_id | não | sim |  |
| public.vendas_recebidas | vendas_recebidas_correlation_key_key | btree | correlation_key | sim | sim |  |
| public.vendas_recebidas | vendas_recebidas_pkey | btree | id | sim | sim |  |
| public.vendedores | idx_vendedores_empresa_id | btree | empresa_id | não | sim |  |
| public.vendedores | vendedores_pkey | btree | id | sim | sim |  |
| public.verificacoes_conformidade | idx_verificacoes_conformidade_empresa_id | btree | empresa_id | não | sim |  |
| public.verificacoes_conformidade | verificacoes_conformidade_pkey | btree | id | sim | sim |  |
| public.webauthn_challenges | webauthn_challenges_pkey | btree | id | sim | sim |  |
| public.webauthn_credentials | webauthn_credentials_credential_id_key | btree | credential_id | sim | sim |  |
| public.webauthn_credentials | webauthn_credentials_pkey | btree | id | sim | sim |  |
| public.webhook_dlq | webhook_dlq_pkey | btree | id | sim | sim |  |
| public.webhook_events | webhook_events_pkey | btree | id | sim | sim |  |
| public.webhook_nonce | ix_webhook_nonce_created_at | btree | created_at | não | sim |  |
| public.webhook_nonce | webhook_nonce_pkey | btree | source, nonce | sim | sim |  |
| public.webhook_simulation_results | idx_webhook_simulation_results_run_id_fk | btree | run_id | não | sim |  |
| public.webhook_simulation_results | webhook_simulation_results_pkey | btree | id | sim | sim |  |
| public.webhook_simulation_runs | idx_webhook_simulation_runs_created_by_fk | btree | created_by | não | sim |  |
| public.webhook_simulation_runs | webhook_simulation_runs_pkey | btree | id | sim | sim |  |
| public.webhooks_log | idx_webhooks_log_dlq_id | btree | dlq_id | não | sim | `(dlq_id IS NOT NULL)` |
| public.webhooks_log | idx_webhooks_log_dlq_id_fk | btree | dlq_id | não | sim |  |
| public.webhooks_log | ux_webhooks_log_source_external | btree | source, external_id | sim | sim | `(external_id IS NOT NULL)` |
| public.webhooks_log | webhooks_log_pkey | btree | id | sim | sim |  |
| public.whatsapp_conversas | idx_whatsapp_conversas_cliente_id_fk | btree | cliente_id | não | sim |  |
| public.whatsapp_conversas | idx_whatsapp_conversas_empresa_id | btree | empresa_id | não | sim |  |
| public.whatsapp_conversas | whatsapp_conversas_pkey | btree | id | sim | sim |  |
