# 11 · GLOSSÁRIO, DADOS DE REFERÊNCIA E LACUNAS

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `66a7c12134` · branch `main` · 2027-01-02 10:40 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Glossário do domínio (entidades do sistema)

| Termo | Significado / valores | Tamanho | Origem |
|---|---|---|---|
| `_av` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `_c` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_contas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `_envios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 1 colunas | migration |
| `_f` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_fx` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `_k` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_l` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_m` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `_oc` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_pares` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `_r` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_rep` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `_res` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `_s` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `_sinal` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_t` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `_t_chaves` | _(sem COMMENT ON TABLE — significado não documentado)_ | 1 colunas | migration |
| `_v` | _(sem COMMENT ON TABLE — significado não documentado)_ | 1 colunas | migration |
| `acesso_auditoria` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `acesso_delegacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `acesso_login_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `acesso_login_pedidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `acesso_papeis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `acesso_usuario` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `acessos_suspeitos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `acoes_recomendadas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `acordos_parcelamento` | _(sem COMMENT ON TABLE — significado não documentado)_ | 25 colunas | migration |
| `alert_configurations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 26 colunas | migration |
| `alertas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `alertas_preditivos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `alertas_tributarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `alerts_sent` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `aliquotas_interestaduais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `aliquotas_internas_uf` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `aliquotas_iss_municipal` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `allowed_countries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `allowed_ips` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `analises_credito` | _(sem COMMENT ON TABLE — significado não documentado)_ | 43 colunas | migration |
| `analises_credito_historico` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `anexos_financeiros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `anomalia_detection_runs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `anomalia_toast_eventos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `anomalias_detectadas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 32 colunas | migration |
| `api_keys` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `aprovacao_assinaturas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `aprovacao_comentarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `apuracoes_irpj_csll` | _(sem COMMENT ON TABLE — significado não documentado)_ | 52 colunas | migration |
| `apuracoes_tributarias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 40 colunas | migration |
| `asaas_audit_trail` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `asaas_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `asaas_credit_risk_analysis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `asaas_customers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `asaas_payment_links` | Espelho local de paymentLinks criados via asaas-proxy, com empresa_id — permite a listar_links_pagamento filtrar por empresa, já que a API do Asaas não amarra paymentLinks a empresa. | 8 colunas | migration |
| `asaas_payments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 24 colunas | migration |
| `asaas_reconciliation_suggestions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `asaas_sync_queue` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `asaas_transfers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 23 colunas | migration |
| `audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `audit_logs_arquivo` | Arquivo frio da trilha de auditoria (FIN-13). Nada é apagado de audit_logs sem cópia aqui. | 13 colunas | migration |
| `auditoria_financeira` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `auditoria_tributaria` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `ausencias_alcada` | Ausência de quem tem papel na alçada, com quem registrou. As férias vêm do Departamento Pessoal (tarefa_ferias). | 9 colunas | migration |
| `auth_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `benchmarks_setoriais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 21 colunas | migration |
| `beneficios_fiscais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `bitrix24_activities` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `bitrix24_stage_mappings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `bitrix24_tokens` | LEGADO sem uso: a fonte de verdade dos tokens do Bitrix24 é public.bitrix_oauth_tokens (por empresa). Não gravar aqui. | 7 colunas | migration |
| `bitrix_field_mappings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `bitrix_oauth_tokens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `bitrix_sync_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `bitrix_webhook_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `bling_sync_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `bling_tokens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `bling_webhook_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `bloat_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `blocked_ips` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `bloqueios_duplicidade` | _(sem COMMENT ON TABLE — significado não documentado)_ | 23 colunas | migration |
| `boletos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 39 colunas | migration |
| `budgets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `catalogo_aliquota_referencia` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `catalogo_cclasstrib` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `catalogo_fundamentacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `catalogo_nbs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `catalogo_ncm` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `catalogos_fiscais_cargas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `catalogos_tributarios_health_history` | Série diária das invariantes violadas nos catálogos tributários (UF, NCM, CNAE, Simples, ISS, ST). Alimentada por check_catalogos_tributarios_invariants(). | 13 colunas | migration |
| `categorias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `centros_custo` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `chave_mestra_alvo` | Declaração deste sistema (E039): qual tabela local é qual entidade do ecossistema. Só esta tabela muda de repo para repo. | 3 colunas | migration |
| `chave_mestra_registro` | Catálogo das chaves do dono (E039). Uma linha por entidade do ecossistema: qual coluna leva a chave, de que tipo e de qual sistema-dono. | 6 colunas | migration |
| `ci_security_gate_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `clientes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 25 colunas | migration |
| `cnaes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `cnpja_cache` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `cnpja_rate_limit` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `competencias_arquivadas` | Meses de folha e faturamento retirados da tela: linha inteira, quem e quando. So inclui, nunca apaga. | 9 colunas | migration |
| `compras_ajustes` | Quanto se deve na compra encerrada com menos peças ou com desconto de ocorrência. Escrita só pelo banco. | 10 colunas | migration |
| `compras_encerradas` | Compra encerrada pelo Supply com menos peças: o que se paga, a diferença e o que já saiu a mais. Só o servidor grava. | 14 colunas | migration |
| `conciliacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `conciliacoes_parciais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `configuracoes_aprovacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `configuracoes_duplicidade` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `conformidade_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `contas_bancarias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `contas_pagar` | _(sem COMMENT ON TABLE — significado não documentado)_ | 45 colunas | migration |
| `contas_receber` | _(sem COMMENT ON TABLE — significado não documentado)_ | 49 colunas | migration |
| `contratos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `contratos_produzidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `convites` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `convites_contador` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `creditos_sinal` | E725: crédito do sinal de pedido cancelado depois da compra. Volta aplicada: tabela preservada sem escrita (dados mantidos). | 12 colunas | migration |
| `creditos_sinal_uso` | E725: abatimentos de crédito do sinal em pedido novo. Volta aplicada: tabela preservada sem escrita (dados mantidos). | 9 colunas | migration |
| `creditos_tributarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 27 colunas | migration |
| `cron.job` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `cron.job_run_details` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `cron_job_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `custom_field_definitions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `custom_field_values` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `darfs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `devolucoes_sinal` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `devolucoes_sinal_historico` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `devolucoes_sinal_titulos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `digest_envios_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `dispositivos_conhecidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `divergencias_conciliacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `drivers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `edge_function_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `elisao_alertas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `elisao_creditos_auditoria` | _(sem COMMENT ON TABLE — significado não documentado)_ | 21 colunas | migration |
| `elisao_regras_creditos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `elisao_simulacoes_regime` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `elisao_tarefas_acionaveis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 20 colunas | migration |
| `email_verifications` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `empresas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 26 colunas | migration |
| `empresas_certificados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `entregas_obrigacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `espelho_cargos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `espelho_colaboradores` | Espelho de Departamento_Pessoal_V3.colaboradores. Nao editar aqui. | 19 colunas | migration |
| `espelho_contatos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `espelho_empresas` | Espelho de Singu_V2.companies. Fonte da verdade do cadastro (ADR-0004). Nao editar aqui. | 20 colunas | migration |
| `espelho_produtos` | Espelho de Promo_Gifts_V4.products, incluindo personalizacao. Nao editar aqui. | 22 colunas | migration |
| `estrategias_elisao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `estrategias_elisao_catalogo` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `evento_destinos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `evento_inbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `evento_inbox_erros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `evento_publicacao_falha` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `eventos_contabilizacao_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `evidencias_pacotes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `execucoes_cobranca` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `execucoes_regua_cobranca` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `exigencia_fornecedor_registro` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | types.ts |
| `expert_conversations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `expert_messages` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `extrato_bancario` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `faixas_simples_nacional` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `faturamento_mensal` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `fechamentos_tributarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `feedback_conciliacao_ia` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `fila_cobrancas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `fluxos_aprovacao_niveis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `folha_pagamento` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `formas_pagamento` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `fornecedor_chaves_pix` | Chave PIX do fornecedor. O PIX só sai para a chave validada (videochamada  | 16 colunas | migration |
| `fornecedor_credito_usos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `fornecedor_creditos` | Saldo a favor da Promo com o fornecedor (devolução aceita). Abatido nas próximas parcelas  | 11 colunas | migration |
| `fornecedores` | _(sem COMMENT ON TABLE — significado não documentado)_ | 23 colunas | migration |
| `frontend_error_alert_state` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `frontend_error_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_logs_2026_01` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `frontend_error_logs_2026_02` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `frontend_error_logs_2026_03` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `frontend_error_logs_2026_04` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `frontend_error_logs_2026_05` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_logs_2026_06` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_logs_2026_07` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_logs_2026_08` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_logs_2026_09` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_logs_2026_10` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_logs_2026_11` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `frontend_error_logs_default` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `frontend_error_silence_digest_log` | Gap #28: trilha dos digests de silenciamento enviados. Serve de trava de idempotência para o agendador semanal. | 9 colunas | migration |
| `frontend_performance_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `geo_blocks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `glossario_tributario` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `health_scores_operacionais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `historico_analises_preditivas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `historico_cobranca` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `historico_cobranca_whatsapp` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `historico_cobrancas_boletos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `historico_conciliacao_ia` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `historico_relatorios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `historico_score_saude` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `incentivos_fiscais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `index_usage_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `indices_uso_excecoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `integration_secrets` | Segredos de integracao. Acesso exclusivo de service_role (edge functions). Clientes anon/authenticated bloqueados por RLS restritiva e ausencia de GRANT. | 8 colunas | migration |
| `integrity_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `ip_whitelist` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `itens_lista_iss` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `itens_pedido_compra` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `kpis_operacionais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `lancamentos_contabeis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `login_attempts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `logs_baixa_automatica` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `logs_conciliacao_retroativa` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `metas_financeiras` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `mfa_sessions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `movimentacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 23 colunas | migration |
| `n8n_dispatch_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `n8n_workflow_configs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `ncms` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `negativacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `new_device_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `nfe_eventos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `nfe_recebidas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 28 colunas | migration |
| `notas_fiscais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 24 colunas | migration |
| `notas_fiscais_itens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 29 colunas | migration |
| `notas_fiscais_ocr` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `notification_history` | Histórico unificado de notificações enviadas ao usuário (in-app/push/e-mail), com status e metadata para auditoria e UI de "central de notificações" | 12 colunas | migration |
| `open_finance_consents` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `operacoes_icms` | _(sem COMMENT ON TABLE — significado não documentado)_ | 26 colunas | migration |
| `operacoes_tributaveis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 54 colunas | migration |
| `oportunidades_elisao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 29 colunas | migration |
| `organizacao_membros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `organizacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `outbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `outbox_entregas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `overlay_rejeicoes_auditoria` | _(sem COMMENT ON TABLE — significado não documentado)_ | 24 colunas | migration |
| `pagamento_nao_realizado_motivos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `pagamento_solicitado_parcelas` | RB-009: cada parcela de um pagamento.solicitado do Supply e a conta a pagar criada para ela.  | 23 colunas | migration |
| `pagamentos_desfeitos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `pagamentos_nao_realizados` | RB-011: pagamento que falhou ou foi barrado, com motivo padronizado. Uma ocorrência aberta (resolvido_em nulo) por conta. | 10 colunas | migration |
| `pagamentos_recorrentes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 27 colunas | migration |
| `pagamentos_sem_cadastro` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | types.ts |
| `papeis_alcada_pagamento` | Quem aprova pagamento a fornecedor, por papel: analista_financeiro (até  | 7 colunas | migration |
| `parametros_pagamento` | Limites e prazos das regras de pagamento. Só cresce: vale a linha mais nova de cada chave. | 6 colunas | migration |
| `parcelas_acordo` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `partidas_contabeis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `password_reset_requests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `password_reset_tokens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `pedidos_compra` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `per_dcomp` | _(sem COMMENT ON TABLE — significado não documentado)_ | 25 colunas | migration |
| `performance_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `pg_stat_statements_baseline` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `pix_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 23 colunas | migration |
| `plano_contas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `planos_acao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `portal_cliente_acessos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `portal_cliente_tokens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `prejuizos_fiscais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `private.contas_dispensadas_depois` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `private.saidas_registradas` | Cada pagamento registrado, com a hora do servidor. Só cresce; a data informada pela pessoa é informação. | 6 colunas | migration |
| `produto_cclasstrib_padrao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `profiles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `projecoes_reforma` | _(sem COMMENT ON TABLE — significado não documentado)_ | 21 colunas | migration |
| `protestos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `protocolos_st` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `protocolos_st_ncms` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `protocolos_st_ufs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `push_subscriptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `query_telemetry` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `rate_limit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `recomendacoes_metas_ia` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `regime_decision_cache` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `regimes_especiais_empresa` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `regimes_simulados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `regimes_tributarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `registro_operacional` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | types.ts |
| `registro_operacional_eventos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | types.ts |
| `registros_arquivados` | Cópia permanente das linhas removidas de acoes_recomendadas e creditos_tributarios. | 6 colunas | migration |
| `regras_conciliacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `regras_contabilizacao_automatica` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `regras_duplicidade` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `regras_roteamento_financeiro` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `regras_tarefa` | _(sem COMMENT ON TABLE — significado não documentado)_ | 28 colunas | migration |
| `regua_cobranca` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `regua_cobranca_etapas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `regua_cobranca_status` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `relatorios_agendados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `relatorios_tributarios_agendados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `resumos_executivos_semanais` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `retencao_politicas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `retencoes_fonte` | _(sem COMMENT ON TABLE — significado não documentado)_ | 25 colunas | migration |
| `risk_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `role_permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `rpc_observability_metrics` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `runtime_error_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 21 colunas | migration |
| `saved_filter_subscriptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 20 colunas | migration |
| `saved_filters` | Filtros salvos por usuários para diferentes entidades | 12 colunas | migration |
| `scim_operations_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `scim_setup_checklist` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `scim_tokens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `security_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `security_audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `security_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| … +453 linhas — lista completa em `context.json` | | | |

## Dados de referência (seed — planos, categorias, perfis fixos)

| Tabela | Colunas | Valores | Origem |
|---|---|---|---|
| `categorias` | `nome, tipo, cor, icone, user_id` | `('Aluguel', 'despesa', '#ef4444', 'home', p_user_id), ('Água', 'despesa', '#3b82f6', 'droplet', p_user_id), ('Luz', 'despesa', '#eab308', 'zap', p_user_id), ('Internet', 'despesa', '#8b5cf6', 'wifi', p_user_id), ('Telefone', 'despesa', '#06b6d4', 'phone', p_user_id), ('Salários', 'despesa', '#22c55e', 'users', p_user_id), ('Fornecedores', 'despesa', '#f97316', 'truck', p_user_id), ('Material de Es …` | `supabase/migrations/003_seed_data.sql` |
| `categorias` | `nome, tipo, cor, icone, user_id` | `('Vendas', 'receita', '#22c55e', 'shopping-cart', p_user_id), ('Serviços', 'receita', '#3b82f6', 'briefcase', p_user_id), ('Consultoria', 'receita', '#8b5cf6', 'users', p_user_id), ('Comissões', 'receita', '#f97316', 'percent', p_user_id), ('Rendimentos', 'receita', '#06b6d4', 'trending-up', p_user_id), ('Reembolsos', 'receita', '#64748b', 'refresh-cw', p_user_id), ('Outras Receitas', 'receita', ' …` | `supabase/migrations/003_seed_data.sql` |
| `user_preferences` | `user_id, theme, language, currency` | `(NEW.id, 'system', 'pt-BR', 'BRL') ON CONFLICT (user_id) DO NOTHING` | `supabase/migrations/003_seed_data.sql` |
| `benchmarks_setoriais` | `indicador, cnae_prefix, setor, regime, carga_media_pct, fonte, vigencia_inicio` | `('carga_tributaria_total', '47', 'Comércio Varejista', 'simples_nacional', 6.5, 'IBPT 2024', '2026-01-01'), ('carga_tributaria_total', '47', 'Comércio Varejista', 'lucro_presumido', 11.3, 'IBPT 2024', '2026-01-01'), ('carga_tributaria_total', '47', 'Comércio Varejista', 'lucro_real', 14.8, 'IBPT 2024', '2026-01-01'), ('carga_tributaria_total', '10', 'Indústria de Alimentos', 'lucro_presumido', 13. …` | `supabase/migrations/20261117052200_seed_benchmarks_setoriais.sql` |

## Auditoria de consistência (código × schema) — trate como NÃO VERIFICADO

> `status`: inclui estados só de UI/realtime (ex.: `uploading`, `SUBSCRIBED`) que nunca vão ao banco — confira o arquivo antes de concluir que falta valor no enum.

| Tipo | Problema | Onde |
|---|---|---|
| status | valor `todas` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/admin/AnomaliasDetectadasPanel.tsx`<br>`compara:src/hooks/saved-filter-alerts/matchers.ts` |
| status | valor `succeeded` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/admin/AutomacoesTab.tsx`<br>`compara:src/components/admin/CronJobsStatus.tsx` |
| status | valor `completed` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/admin/WebhookSimulator.tsx`<br>`compara:src/hooks/useAnomaliaDetectionRun.ts`<br>`escreve:supabase/functions/asaas-proxy/index.ts`<br>`escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| status | valor `SUBSCRIBED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/admin/telemetry/PerformanceAlertsPanel.tsx`<br>`compara:src/hooks/useAprovacoesPendentesCount.ts` |
| status | valor `delivered` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/admin/telemetry/regras-alerta/HistoricoEnviosTab.tsx`<br>`compara:supabase/functions/whatsapp-webhook/index.ts` |
| status | valor `melhor` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/analytics/BenchmarkingSetorial.tsx`<br>`escreve:src/components/analytics/BenchmarkingSetorial.tsx` |
| status | valor `igual` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/analytics/BenchmarkingSetorial.tsx` |
| status | valor `pior` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/analytics/BenchmarkingSetorial.tsx` |
| status | valor `completo` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/aprovacoes/WorkflowVisualizer.tsx`<br>`escreve:src/components/aprovacoes/AprovacoesPendentesConteudo.tsx`<br>`escreve:src/components/aprovacoes/WorkflowVisualizer.tsx` |
| status | valor `ACTIVE` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/asaas/AssinaturasListPanel.tsx` |
| status | valor `DONE` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/asaas/TransacaoPixHistoryPanel.tsx`<br>`compara:supabase/functions/_shared/comprovante-transferencia.ts`<br>`compara:supabase/functions/asaas-proxy/index.ts`<br>`escreve:supabase/functions/_shared/comprovante-transferencia_test.ts` |
| status | valor `PROCESSING` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/asaas/TransacaoPixHistoryPanel.tsx` |
| status | valor `verified` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auth/MFASettings.tsx`<br>`compara:src/hooks/useMFA.ts`<br>`compara:supabase/functions/mfa-sessoes/index.ts`<br>`escreve:src/hooks/useMFA.ts` |
| status | valor `incluido` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/cobranca/NegativacoesProtestosPanel.tsx`<br>`escreve:src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| status | valor `excluido` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| status | valor `protocolado` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| status | valor `extra` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compliance/verificar-integridade/LinhaResultado.tsx`<br>`escreve:src/components/compliance/verificar-integridade/types.ts`<br>`escreve:src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts` |
| status | valor `pendente_aprovacao` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/compras/pedidos.ts`<br>`escreve:src/components/compras/PedidoCompraForm.tsx` |
| status | valor `uploading` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/comprovantes/ComprovanteOCR.tsx`<br>`compara:src/components/expert/DocumentAnalyzer.tsx`<br>`compara:src/components/ui/file-upload.tsx`<br>`escreve:src/components/comprovantes/ComprovanteOCR.tsx` |
| status | valor `analyzing` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/comprovantes/ComprovanteOCR.tsx`<br>`compara:src/components/expert/DocumentAnalyzer.tsx`<br>`escreve:src/components/comprovantes/ComprovanteOCR.tsx`<br>`escreve:src/components/expert/DocumentAnalyzer.tsx` |
| status | valor `complete` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/comprovantes/ComprovanteOCR.tsx`<br>`compara:src/components/expert/DocumentAnalyzer.tsx`<br>`escreve:src/components/comprovantes/ComprovanteOCR.tsx`<br>`escreve:src/components/expert/DocumentAnalyzer.tsx` |
| status | valor `conciliada` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/conciliacao/ConciliacaoExport.tsx` |
| status | valor `warn` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/contabilidade/SpedChecklistRow.tsx`<br>`compara:src/components/contabilidade/SpedEcdPreviewDialog.tsx`<br>`compara:supabase/functions/gerar-sped-ecd/index.ts`<br>`compara:supabase/functions/gerar-sped-ecf/index.ts` |
| status | valor `quitado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/contas-receber/DrawerDetailsTab.tsx`<br>`compara:src/hooks/useAcordosParcelamento.ts`<br>`escreve:src/hooks/useAcordosParcelamento.ts` |
| status | valor `sem_telefone` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/contas-receber/EnviarCobrancaDialog.tsx`<br>`escreve:supabase/functions/enviar-sms-cobranca/index.ts` |
| status | valor `assinado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/documentos/AssinaturaDigital.tsx` |
| status | valor `active` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/integracoes/open-finance/OpenFinanceConnectDialog.tsx`<br>`escreve:supabase/functions/open-finance/index.ts` |
| status | valor `authorized` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/integracoes/open-finance/OpenFinanceConsentList.tsx`<br>`filtra:supabase/functions/open-finance/index.ts` |
| status | valor `awaiting_authorization` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/integracoes/open-finance/OpenFinanceConsentList.tsx` |
| status | valor `revoked` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/integracoes/open-finance/OpenFinanceConsentList.tsx`<br>`escreve:supabase/functions/open-finance/index.ts` |
| status | valor `transmitindo` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/nfe/contingencia/ContingenciaPendingList.tsx` |
| status | valor `estouro` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/orcamento/OrcamentoCardsView.tsx`<br>`compara:src/pages/OrcamentoEvento.tsx` |
| status | valor `calculado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/reforma-tributaria/ApuracaoMensal.tsx`<br>`escreve:src/hooks/useApuracoesTributarias.ts`<br>`escreve:src/hooks/useIRPJCSLL.ts` |
| status | valor `revisado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/reforma-tributaria/ApuracaoMensal.tsx` |
| status | valor `retificado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/reforma-tributaria/ApuracaoMensal.tsx` |
| status | valor `resolvido` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/reforma-tributaria/AuditoriaCompliancePanel.tsx`<br>`compara:src/hooks/useAuditoriaCompliance.ts`<br>`escreve:src/hooks/useAuditoriaCompliance.ts` |
| status | valor `justificado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/reforma-tributaria/ConciliacaoTributariaPanel.tsx`<br>`escreve:src/hooks/useConciliacaoTributaria.ts` |
| status | valor `importado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/reforma-tributaria/ImportacaoXMLPanel.tsx`<br>`escreve:src/hooks/useImportacaoXMLNFe.ts` |
| status | valor `Conciliado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/relatorios/RelatoriosDetalhado.tsx` |
| status | valor `online` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/components/ui/badge.tsx` |
| status | valor `CHANNEL_ERROR` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useAprovacoesPendentesCount.ts` |
| status | valor `TIMED_OUT` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useAprovacoesPendentesCount.ts` |
| status | valor `CLOSED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useAprovacoesPendentesCount.ts`<br>`escreve:supabase/functions/_shared/resilience.ts` |
| status | valor `fulfilled` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useConciliacaoIgnorarActions.ts` |
| status | valor `gap` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/pdf-generator/benchmarking.ts`<br>`compara:src/pages/benchmarking/BenchmarkingConcorrentes.tsx`<br>`escreve:src/pages/benchmarking/BenchmarkingConcorrentes.tsx` |
| status | valor `ativas` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/tributario/elisao/regras-creditos.ts`<br>`compara:src/pages/tributario/oportunidades-elisao/catalogo/catalogo-filtros.ts` |
| status | valor `inativas` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/tributario/elisao/regras-creditos.ts`<br>`compara:src/pages/tributario/oportunidades-elisao/catalogo/catalogo-filtros.ts` |
| status | valor `configurando` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/Integracoes.tsx` |
| status | valor `partial` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/benchmarking/BenchmarkingConcorrentes.tsx`<br>`escreve:src/pages/benchmarking/BenchmarkingConcorrentes.tsx` |
| status | valor `BANK_PROCESSING` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/_shared/comprovante-transferencia_test.ts` |
| status | valor `OPEN` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/resilience.ts` |
| status | valor `paga` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/_shared/testing/contract-harness_test.ts`<br>`filtra:supabase/functions/_shared/testing/contract-harness_test.ts` |
| status | valor `ACCEPTED` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/asaas-proxy/index.ts` |
| status | valor `finalizado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/calcular-health-score-operacional/index.ts` |
| status | valor `duplicate_ignored` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/credito-solicitacao/index.ts` |
| status | valor `processed` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/credito-solicitacao/index.ts` |
| status | valor `updated` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/receber-venda-aprovada/index.ts` |
| status | valor `idempotent_replay` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/receber-venda-aprovada/index.ts` |
| status | valor `created` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/receber-venda-aprovada/index.ts` |
| status | valor `regravado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/reprocessar-creditos-ibscbs/index.ts`<br>`escreve:supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| status | valor `sem_xml` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| status | valor `xml_invalido` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| status | valor `sem_grupo` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| status | valor `credito_utilizado` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| status | valor `read` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/whatsapp-webhook/index.ts` |
| status | valor `intro` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auth/TwoFactorSetup.tsx` |
| status | valor `qr` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auth/TwoFactorSetup.tsx` |
| status | valor `verify` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auth/TwoFactorSetup.tsx` |
| status | valor `result` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/contabilidade/ImportLancamentosCSVDialog.tsx` |
| status | valor `excluir` para `etapa` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/tributario/regime-tributario/RegimeTributarioSection.tsx`<br>`escreve:src/components/tributario/regime-tributario/RegimeTributarioSection.tsx` |
| status | valor `avisado` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useExigenciaFornecedor.ts` |
| status | valor `abertas` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useOverlayRejeicoesAuditoria.ts` |
| status | valor `resolvidas` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useOverlayRejeicoesAuditoria.ts` |
| status | valor `ativa` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/credito/regras.ts` |
| status | valor `expanded` para `state` usado no código não existe em nenhum enum do banco/TS | `escreve:src/components/ui/sidebar.tsx` |
| status | valor `collapsed` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/sidebar.tsx` |
| status | valor `suspended` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/sound-feedback.ts` |
| status | valor `solicitado_ao_auth` para `email_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/usuarios/ConviteUsuarioDialog.tsx`<br>`escreve:supabase/functions/convidar-usuario/index.ts` |
| status | valor `supabase-read` para `stage` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/useManagedFilters.ts` |
| status | valor `localStorage-read` para `stage` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/useManagedFilters.ts` |
| status | valor `welcome` para `last_step` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/useOnboardingProgress.ts` |
| status | valor `iniciando` para `current_step` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| status | valor `detector_outlier` para `current_step` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| status | valor `detector_duplicado` para `current_step` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| status | valor `detector_p95` para `current_step` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| status | valor `detector_conciliacao` para `current_step` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| status | valor `detector_regime` para `current_step` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| status | valor `persistindo` para `current_step` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/detectar-anomalias-financeiras/index.ts` |
| coluna | coluna `count` usada no código não existe no schema de `asaas_config` |  |
| tabela | tabela `companies` usada no código não existe nas migrations/types do repo | `supabase/functions/external-data/index.ts` |
| tabela | tabela `contas` usada no código não existe nas migrations/types do repo | `supabase/functions/_shared/testing/contract-harness_test.ts` |
| tabela | tabela `t` usada no código não existe nas migrations/types do repo | `supabase/functions/_shared/contract-coverage_test.ts` |
| rls | `incentivos_fiscais`: RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useIncentivosFiscais.ts` |
| rls | `logs_conciliacao_retroativa`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/hooks/useConciliacaoRetroativa.ts` |
| rls | `operacoes_tributaveis`: front faz INSERT mas nenhuma política RLS permite INSERT → vai falhar/retornar vazio para usuários | `src/hooks/useOperacoesTributaveis.ts` |
| rls | `operacoes_tributaveis`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/hooks/useOperacoesTributaveis.ts` |
| rls | `per_dcomp`: RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/usePerDcomp.ts` |
| rls | `webhook_nonce`: RLS ligado sem nenhuma política → só service_role acessa |  |
| dinheiro | `pg_stat_statements_baseline.total_exec_time` guarda dinheiro em `DOUBLE PRECISION` (ponto flutuante) — arredondamento imprevisível; padrão é numeric |  |
| rpc | RPC `indicadores_360_finance` chamada mas não definida nas migrations/types | `supabase/functions/indicadores-360/index.ts` |
| rpc | RPC `marcacoes_tributarias` chamada mas não definida nas migrations/types | `src/lib/tributario/marcacoes.ts` |
| rpc | RPC `pg_try_advisory_lock` chamada mas não definida nas migrations/types | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| rpc | RPC `tentativa_de_entrada` chamada mas não definida nas migrations/types | `supabase/functions/entrar/index.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `eslint.config.js` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `eslint-rules/no-floating-supabase-write.js` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `eslint-rules/no-unchecked-supabase-result.js` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/components/relatorios/RelatorioDrillDown.tsx` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/useAnomaliaDetalhe.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/useBulkActions.ts` |
| dinâmico | 5 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/useN8nWorkflowConfigs.ts` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/lib/optimistic-lock.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/lib/tributario/catalogos/cclasstrib.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/_shared/alertas-integracao.ts` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/_shared/comprovante-transferencia.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/_shared/validation.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/_shared/nfe/xml-storage.ts` |
| dinâmico | 4 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/calcular-health-score-operacional/snapshot.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/gerar-pacote-evidencias/index.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/n8n-callback/index.ts` |
| dinâmico | 4 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/sync-aliquota-referencia/index.ts` |
| dinâmico | 4 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/sync-catalogo-cclasstrib/index.ts` |
| dinâmico | 4 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/sync-catalogo-ncm-nbs/index.ts` |
| dinâmico | 3 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/sync-fundamentacao-legal/index.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/upload-anexo/index.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/whatsapp-webhook/index.ts` |
| segurança | função `handle_conciliacao_retroativa_error` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260508130002_cfb2c801-331a-4fbe-b9e8-cdf17f93277a.sql` |
| segurança | função `check_asaas_queue_failures` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260508180618_16cffdc0-06f0-436d-863d-2191485e652b.sql` |
| segurança | função `validar_duplicidade_avancada` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260508200327_cb379296-ba4d-4201-9f04-d175b2535749.sql` |
| segurança | função `notificar_bloqueio_duplicidade` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260509105046_1e9ee222-6d3a-4fda-a164-1b989b8fa091.sql` |
| segurança | função `audit_trigger_function` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260509132729_3a9718e5-502c-4c7e-b15a-33ff2f016fb5.sql` |
| segurança | função `handle_asaas_payment_settlement` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260509132829_55841dda-6108-4acd-88b5-07d9eced49ae.sql` |
| segurança | função `gerar_alerta_falha_processamento` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260509154202_d99d3b8f-f6aa-4431-af7a-28130c913911.sql` |
| segurança | função `gerar_alerta_falha_regua` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260509154202_d99d3b8f-f6aa-4431-af7a-28130c913911.sql` |
| webhook | edge function `conciliacao-proxy` processa eventos de webhook sem sinal de idempotência (evento duplicado = efeito duplicado) | `supabase/functions/conciliacao-proxy/index.ts` |
| webhook | edge function `scim-server` processa eventos de webhook sem sinal de idempotência (evento duplicado = efeito duplicado) | `supabase/functions/scim-server/index.ts` |

## Lacunas — o que este contexto NÃO consegue responder (perguntas para o dono do negócio)

- Nenhuma regra manual em `manual/`: prazos, limites, exceções comerciais, quem aprova o quê — só o negócio sabe.
- `clientes.estado` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fornecedores.estado` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `contas_pagar.status` tem valores ['cancelado', 'pago', 'parcial', 'pendente', 'vencido'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `contas_receber.status` tem valores ['cancelado', 'em_acordo', 'pago', 'parcial', 'pendente', 'vencido'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `contas_receber.etapa_cobranca` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `empresas.estado` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `transacoes_bancarias.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `notas_fiscais.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `alertas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `solicitacoes_aprovacao.status` tem valores ['rejeitado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `historico_relatorios.status` tem valores ['erro', 'parcial', 'sucesso'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `bitrix_sync_logs.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `boletos.status` tem valores ['cancelado', 'enviado', 'pago', 'pendente', 'vencido'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `boletos.bitrix_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `historico_cobranca.status` tem valores ['entregue', 'enviado', 'falhou', 'lido', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `historico_cobranca.etapa` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `historico_cobranca.etapa_anterior` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `historico_cobranca.etapa_nova` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `alertas_preditivos.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `open_finance_consents.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `regua_cobranca.etapa` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `historico_cobranca_whatsapp.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `acordos_parcelamento.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `parcelas_acordo.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `password_reset_requests.status` tem valores ['approved', 'pending', 'rejected'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `apuracoes_tributarias.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `creditos_tributarios.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `operacoes_tributaveis.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `split_payment_transacoes.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `apuracoes_irpj_csll.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `prejuizos_fiscais.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `retencoes_fonte.status` tem valores ['cancelado', 'compensado', 'pendente', 'recolhido'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `darfs.status` tem valores ['cancelado', 'gerado', 'pago', 'vencido'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `per_dcomp.status` tem valores ['aguardando_transmissao', 'cancelado', 'deferido', 'em_analise', 'indeferido', 'rascunho', 'transmitido'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `asaas_payments.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `bling_sync_logs.status` tem valores ['erro', 'executando', 'parcial', 'pendente', 'sucesso'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `transferencias.status` tem valores ['cancelado', 'concluido', 'realizado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `conciliacoes.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `webhooks_log.status` tem valores ['dead', 'failed', 'pending', 'processing', 'retrying', 'success'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `templates_cobranca.etapa` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fila_cobrancas.etapa` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fila_cobrancas.status` tem valores ['cancelado', 'enviado', 'falhou', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `execucoes_cobranca.etapa` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `execucoes_cobranca.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `negativacoes.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `protestos.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `protestos.estado_cartorio` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `cnpja_cache.situacao_cadastral` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `verificacoes_conformidade.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fechamentos_tributarios.status` tem valores ['aberto', 'em_revisao', 'fechado', 'reaberto'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `notas_fiscais_ocr.status` tem valores ['erro', 'pendente', 'processada', 'processando', 'sucesso'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `solicitacoes_lgpd.status` tem valores ['aberta', 'atendida', 'em_analise', 'rejeitada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `anomalias_detectadas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `acoes_recomendadas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `user_onboarding_progress.last_step` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `sso_login_attempts.state` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `lancamentos_contabeis.status` tem valores ['ativo', 'cancelado', 'confirmado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `sped_contabil_arquivos.status` tem valores ['cancelado', 'gerado', 'rejeitado', 'transmitido'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `anomalia_detection_runs.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `anomalia_detection_runs.current_step` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `anomalia_toast_eventos.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `notification_history.status` tem valores ['failed', 'queued', 'sent'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `execucoes_regua_cobranca.etapa` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `execucoes_regua_cobranca.status` tem valores ['erro', 'falha', 'ignorado', 'processando', 'sucesso'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `logs_conciliacao_retroativa.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `divergencias_conciliacao.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `eventos_contabilizacao_log.status` tem valores ['duplicado', 'erro', 'sem_regra', 'simulado', 'sucesso'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `elisao_creditos_auditoria.status_aprovacao` tem valores ['aprovado', 'pendente', 'rejeitado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `elisao_tarefas_acionaveis.status` tem valores ['cancelada', 'concluida', 'em_andamento', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `elisao_tarefas_acionaveis.bitrix_sync_status` tem valores ['erro', 'nao_sincronizado', 'sincronizado', 'sincronizando'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `regua_cobranca_status.status_cobranca` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `regua_cobranca_status.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `asaas_sync_queue.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `asaas_audit_trail.new_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `asaas_audit_trail.previous_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `asaas_transfers.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `asaas_reconciliation_suggestions.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `planos_acao.status` tem valores ['cancelado', 'concluido', 'em_andamento', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `pedidos_compra.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `whatsapp_conversas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `sessoes_conciliacao.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `contratos.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `webhook_simulation_runs.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `cron.job_run_details.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `sefaz_dfe_cursor.ultimo_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `nfe_recebidas.manifestacao_status` tem valores ['pendente', 'ciencia', 'confirmada', 'desconhecida', 'nao_realizada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `nfe_recebidas.situacao_nfe` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `nfe_eventos.status_retorno` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `ci_security_gate_events.expected_state` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `entregas_obrigacoes.status` tem valores ['dispensada', 'entregue', 'pendente', 'retificada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `digest_envios_log.situacao` tem valores ['enviado', 'falhou', 'ignorado', 'simulado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `catalogos_fiscais_cargas.status` tem valores ['erro', 'ok', 'sem_alteracao'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `oportunidades_elisao.status` tem valores ['aprovada', 'descartada', 'em_analise', 'em_execucao', 'identificada', 'implementada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `bitrix24_stage_mappings.lalamove_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `bitrix24_stage_mappings.bitrix_stage_name` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `bitrix24_stage_mappings.status_interno` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `alerts_sent.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `cron_job_logs.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `analises_credito.status` tem valores ['aprovado', 'em_analise', 'pendente', 'reprovado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `analises_credito.callback_status` tem valores ['enviado', 'falhou', 'nao_aplicavel', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `analises_credito.modo_fiscal_callback_status` tem valores ['enviado', 'falhou', 'nao_aplicavel', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `espelho_empresas.estado` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `espelho_colaboradores.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fornecedor_chaves_pix.status` tem valores ['pendente', 'revogada', 'validada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `outbox_entregas.status` tem valores ['entregue', 'enviando', 'erro', 'morto', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `pagamento_solicitado_parcelas.liberacao_status` tem valores ['aguardando_gatilho', 'liberada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `fornecedor_creditos.status` tem valores ['ativo', 'cancelado', 'esgotado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `acesso_usuario.situacao` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `tarefa_colunas.status` tem valores ['backlog', 'cancelled', 'doing', 'done', 'todo', 'waiting'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefas.status` tem valores ['backlog', 'cancelled', 'doing', 'done', 'todo', 'waiting'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefa_robo_execucoes.status` tem valores ['erro', 'ignorada', 'morta', 'ok', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefa_robo_passos.status` tem valores ['desfeito', 'erro', 'ok', 'pulado', 'sem_destino'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `devolucoes_sinal.status` tem valores ['anulada', 'devolvida', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefa_ferias.situacao` tem valores ['cancelada', 'encerrada', 'marcada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `transferencias_canceladas.status` tem valores ['cancelado', 'confirmado', 'pendente', 'recusado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `creditos_sinal.status` tem valores ['aberto', 'anulado', 'usado'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `_res.estado` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- 339/370 tabelas sem `COMMENT ON TABLE` — o significado de negócio não está no schema: `clientes`, `fornecedores`, `contas_pagar`, `contas_receber`, `categorias`, `profiles`, `user_roles`, `empresas`, `contas_bancarias`, `centros_custo`, `transacoes_bancarias`, `notas_fiscais` …
- Há tabelas usadas no código sem migration no repo — o schema real pode ter sido alterado pelo painel.

## Regras manuais presentes

_nenhuma — copie `manual/TEMPLATE-regras-de-negocio.md`_
