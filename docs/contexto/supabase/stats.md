# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 855.5 MB |
| schema public | 411.7 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.edge_function_logs | ~325.3k | 151.3 MB | 78.3 MB | 72.9 MB | 0 | ~130 | ~1.4k | 2026-12-25 |
| public.frontend_error_logs | ~43.5k | 85.4 MB | 83.0 MB | 2.3 MB | 8 | ~1k | ~1.1k | 2026-12-23 |
| public.frontend_performance_logs | ~144.6k | 49.1 MB | 38.3 MB | 10.8 MB | ~5.6k | ~30 | ~330 | 2026-12-24 |
| public.index_usage_snapshots | ~86.1k | 24.3 MB | 13.4 MB | 10.9 MB | 0 | ~70 | ~33.6k | 2026-12-25 |
| public.rate_limit_logs | ~67.8k | 21.1 MB | 15.8 MB | 5.3 MB | ~1.2k | ~40 | ~145.9k | 2026-12-24 |
| public.auth_logs | ~64.5k | 13.5 MB | 11.1 MB | 2.3 MB | 0 | ~90 | ~120 | 2026-12-26 |
| public.query_telemetry | ~10k | 12.6 MB | 8.9 MB | 3.7 MB | ~2k | ~10 | ~18.9k | 2026-12-23 |
| public.slow_query_alerts | ~9.7k | 9.8 MB | 6.8 MB | 3.0 MB | ~680 | ~60 | ~16k | 2026-12-23 |
| public.performance_alerts | ~8.5k | 8.0 MB | 5.8 MB | 2.2 MB | ~1.4k | ~3.4k | ~134.7k | 2026-12-22 |
| public.bloat_snapshots | ~18.5k | 7.1 MB | 4.0 MB | 3.1 MB | ~2.4k | ~40 | ~987.3k | 2026-12-26 |
| public.integrity_alerts | ~3.3k | 3.1 MB | 2.2 MB | 864.0 KB | ~520 | ~11.4k | ~32.7k | 2026-12-08 |
| public.catalogo_ncm | ~10.5k | 2.6 MB | 1.9 MB | 664.0 KB | 0 | ~60 | ~263.5k | 2026-12-25 |
| public.cron_job_logs | ~2.9k | 1.8 MB | 960.0 KB | 856.0 KB | ~320 | ~3.4k | ~3.5k | 2026-12-24 |
| public.login_attempts | 0 | 1.7 MB | 0 B | 1.7 MB | 0 | ~211.8k | ~54k | 2026-12-08 |
| public.alertas | ~2.5k | 1.2 MB | 912.0 KB | 248.0 KB | 1 | ~2.5M | ~627.8k | 2026-12-09 |
| public.analises_credito | ~980 | 1016.0 KB | 696.0 KB | 288.0 KB | 0 | ~300 | ~20 |  |
| public.audit_logs | ~430 | 704.0 KB | 448.0 KB | 136.0 KB | ~60 | ~130 | ~16.4k | 2026-12-07 |
| public.contas_pagar | ~20 | 496.0 KB | 24.0 KB | 432.0 KB | ~30 | ~369.5k | ~338.5k | 2026-12-08 |
| public.contas_receber | ~20 | 488.0 KB | 16.0 KB | 432.0 KB | 4 | ~3M | ~1.1M | 2026-12-07 |
| public.catalogo_fundamentacao | ~170 | 464.0 KB | 368.0 KB | 56.0 KB | 0 | ~80 | ~4.3k | 2026-12-25 |
| public.pg_stat_statements_baseline | 0 | 408.0 KB | 0 B | 384.0 KB | 0 | ~200 | 0 |  |
| public.catalogo_nbs | ~920 | 352.0 KB | 240.0 KB | 72.0 KB | 0 | ~60 | ~23.1k | 2026-12-25 |
| public.movimentacoes | ~40 | 256.0 KB | 8.0 KB | 208.0 KB | ~10 | ~1.5k | ~20 |  |
| public.anomalia_detection_runs | ~1k | 240.0 KB | 136.0 KB | 72.0 KB | ~30 | ~2.6k | ~4.7k |  |
| public.transacoes_bancarias | ~20 | 224.0 KB | 8.0 KB | 208.0 KB | ~50 | ~12.6k | ~1.4k |  |
| public.boletos | 6 | 192.0 KB | 8.0 KB | 176.0 KB | 0 | ~25.7k | ~2.6k |  |
| public.clientes | ~10 | 192.0 KB | 16.0 KB | 144.0 KB | ~30 | ~29.3k | ~267.6k |  |
| public.aliquotas_interestaduais | ~700 | 184.0 KB | 72.0 KB | 80.0 KB | 2 | ~30.1k | 0 |  |
| public.partidas_contabeis | ~100 | 176.0 KB | 40.0 KB | 96.0 KB | ~20 | ~40 | ~360 | 2026-11-16 |
| public.fornecedores | 5 | 168.0 KB | 16.0 KB | 112.0 KB | ~10 | ~114.1k | ~66.2k | 2026-12-26 |
| public.lancamentos_contabeis | ~50 | 152.0 KB | 16.0 KB | 96.0 KB | 9 | ~300 | ~150 |  |
| public.nfe_recebidas | ~30 | 144.0 KB | 16.0 KB | 96.0 KB | 6 | ~7.1k | ~13.7k |  |
| public.tarefas | 0 | 144.0 KB | 8.0 KB | 128.0 KB | 3 | ~100 | ~10 |  |
| public.aliquotas_iss_municipal | ~30 | 128.0 KB | 8.0 KB | 80.0 KB | 0 | ~57.3k | ~20 |  |
| public.centros_custo | 8 | 128.0 KB | 8.0 KB | 80.0 KB | 0 | ~568.1k | ~1.1M |  |
| public.notas_fiscais | 5 | 128.0 KB | 8.0 KB | 112.0 KB | 5 | ~260 | 0 |  |
| public.protocolos_st_ncms | ~10 | 128.0 KB | 16.0 KB | 80.0 KB | ~10 | ~30.1k | ~20 |  |
| public.asaas_transfers | 0 | 120.0 KB | 8.0 KB | 104.0 KB | ~10 | ~260 | 0 |  |
| public.auditoria_tributaria | 0 | 120.0 KB | 40.0 KB | 48.0 KB | 0 | ~190 | 4 |  |
| public.eventos_contabilizacao_log | ~30 | 120.0 KB | 16.0 KB | 64.0 KB | ~10 | ~220 | ~20 |  |
| public.catalogo_aliquota_referencia | ~60 | 112.0 KB | 8.0 KB | 64.0 KB | ~30 | ~200 | ~670 | 2026-12-06 |
| public.catalogo_cclasstrib | ~170 | 112.0 KB | 56.0 KB | 16.0 KB | 0 | ~100 | ~5.2k | 2026-12-25 |
| public.categorias | 7 | 112.0 KB | 8.0 KB | 64.0 KB | 1 | ~190 | ~31.3k |  |
| public.itens_lista_iss | ~160 | 112.0 KB | 32.0 KB | 48.0 KB | 0 | ~170 | ~2.7k |  |
| public.ncms | ~130 | 112.0 KB | 24.0 KB | 48.0 KB | 0 | ~54.6k | ~2.7k |  |
| public.pedidos_compra | 6 | 112.0 KB | 8.0 KB | 96.0 KB | 3 | ~230 | 0 |  |
| public.solicitacoes_aprovacao | ~10 | 112.0 KB | 8.0 KB | 64.0 KB | 0 | ~1.6M | 0 | 2026-12-13 |
| public.tarefa_robo_execucoes | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 2 | ~40 | ~6.8k |  |
| public.tarefa_robos | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~60 | ~6.8k |  |
| public.transferencias | 6 | 112.0 KB | 8.0 KB | 96.0 KB | 4 | ~270 | 0 |  |
| public.user_empresas | 3 | 112.0 KB | 8.0 KB | 64.0 KB | ~20 | ~301.6M | ~2M | 2026-12-26 |
| public.acordos_parcelamento | 0 | 96.0 KB | 8.0 KB | 80.0 KB | ~10 | ~320 | 0 |  |
| public.creditos_tributarios | ~10 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~1.3k | ~820 |  |
| public.divergencias_conciliacao | ~10 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~28k | ~170 |  |
| public.elisao_creditos_auditoria | 4 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~760 | 0 |  |
| public.historico_conciliacao_ia | 4 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~250 | 0 |  |
| public.plano_contas | ~10 | 96.0 KB | 8.0 KB | 64.0 KB | 0 | ~240 | 7 |  |
| public.protocolos_st_ufs | ~80 | 96.0 KB | 8.0 KB | 48.0 KB | 0 | ~30.1k | 0 |  |
| public.regras_tarefa | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~90 | 8 |  |
| public.regua_cobranca_status | ~10 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~200 | 0 |  |
| public.saved_filter_subscriptions | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 2 | ~170 | ~11.2k |  |
| public.contas_bancarias | 8 | 88.0 KB | 16.0 KB | 32.0 KB | ~20 | ~389.5k | ~188.8k |  |
| public.faixas_simples_nacional | ~30 | 88.0 KB | 16.0 KB | 32.0 KB | 0 | ~57.3k | ~20 |  |
| public.slo_metrics_diarias | 0 | 88.0 KB | 24.0 KB | 32.0 KB | 2 | ~200 | ~470 |  |
| public.alertas_tributarios | 6 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~3.6k | 0 |  |
| public.aliquotas_internas_uf | ~90 | 80.0 KB | 16.0 KB | 32.0 KB | 0 | ~27.4k | 4 |  |
| public.bloqueios_duplicidade | 6 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~33.4k | 0 |  |
| public.catalogos_tributarios_health_history | ~30 | 80.0 KB | 8.0 KB | 32.0 KB | ~20 | ~210 | ~4k | 2026-12-25 |
| public.cnaes | ~70 | 80.0 KB | 16.0 KB | 32.0 KB | 0 | ~1.5k | 0 |  |
| public.conciliacoes | ~10 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~800 | 1 |  |
| public.contratos | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~210 | 0 |  |
| public.empresas | 1 | 80.0 KB | 8.0 KB | 32.0 KB | ~40 | ~2.3M | 1 | 2026-12-26 |
| public.estrategias_elisao | ~20 | 80.0 KB | 16.0 KB | 32.0 KB | 0 | ~180 | 0 |  |
| public.extrato_bancario | ~20 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~200 | 0 |  |
| public.historico_cobranca | ~10 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~250 | 1 |  |
| public.negativacoes | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~190 | 0 |  |
| public.notas_fiscais_ocr | 3 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~2.4k | 0 |  |
| public.protestos | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~190 | 0 |  |
| public.regras_conciliacao | 4 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~3k | 0 |  |
| public.retencao_politicas | ~60 | 80.0 KB | 16.0 KB | 32.0 KB | 2 | ~181k | ~10 |  |
| public.anomalia_toast_eventos | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~210 | 0 |  |
| public.aprovacao_assinaturas | 0 | 72.0 KB | 8.0 KB | 64.0 KB | ~30 | ~150 | ~120 |  |
| public.asaas_payments | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 7 | ~240 | 0 |  |
| public.execucoes_cobranca | ~10 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~220 | 1 |  |
| public.pagamento_solicitado_parcelas | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~110 | ~579.4k |  |
| public.webhooks_log | 0 | 72.0 KB | 8.0 KB | 56.0 KB | ~20 | ~59.2k | 0 |  |
| public.alert_configurations | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~230 | 0 |  |
| public.apuracoes_irpj_csll | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~180 | 0 |  |
| public.apuracoes_tributarias | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~2.4k | ~560 |  |
| public.budgets | 8 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~180 | ~2.2k |  |
| public.expert_conversations | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~260 | 0 |  |
| public.faturamento_mensal | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~850 | ~190 |  |
| public.fechamentos_tributarios | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~460 | 0 |  |
| public.folha_pagamento | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~540 | ~190 |  |
| public.formas_pagamento | ~10 | 64.0 KB | 8.0 KB | 32.0 KB | 0 | ~160 | 0 |  |
| public.frontend_error_alert_state | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 8 | ~620 | ~340 |  |
| public.geo_blocks | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~47.6k | 0 |  |
| public.integration_secrets | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~144.7k | ~10 |  |
| public.metas_financeiras | 6 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~2.9k | 0 |  |
| public.oportunidades_elisao | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~310 | ~420 |  |
| public.outbox | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~170 | 9 |  |
| public.outbox_entregas | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~140 | ~18.9k |  |
| public.pagamentos_recorrentes | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~220 | ~20 |  |
| public.profiles | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~281.8k | ~403.7k |  |
| public.regimes_simulados | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~990 | 0 |  |
| public.regras_contabilizacao_automatica | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 8 | ~190 | ~40 |  |
| public.regras_roteamento_financeiro | 6 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~210.9k | 0 |  |
| public.sessoes_conciliacao | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~190 | 0 |  |
| public.tarefa_motivos_cancelamento | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | ~10 |  |
| public.tarefa_quadros | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~80 | ~40 |  |
| public.ufs | ~30 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~84.5k | ~20 |  |
| public.user_filter_presets | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~180 | 0 |  |
| public.execucoes_regua_cobranca | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | ~190 | 0 |  |
| public.regua_cobranca_etapas | 6 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~200 | 1 |  |
| public.role_permissions | 1 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~94.4k | 0 |  |
| public.sso_login_attempts | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 3 | ~230 | 0 |  |
| public.alertas_preditivos | 6 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.4k | 0 |  |
| public.api_keys | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~180 | 0 |  |
| public.benchmarks_setoriais | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~200 | ~20 |  |
| public.beneficios_fiscais | 9 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~170 | 0 |  |
| public.blocked_ips | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~65.1k | 0 |  |
| public.catalogos_fiscais_cargas | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~180 | 0 |  |
| public.configuracoes_aprovacao | 6 | 48.0 KB | 8.0 KB | 32.0 KB | ~40 | ~42k | ~18.2k |  |
| public.conformidade_snapshots | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~210 | ~270 |  |
| public.convites_contador | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~180 | 0 |  |
| public.digest_envios_log | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | ~20 | ~200 | 2 |  |
| public.dispositivos_conhecidos | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | ~20 | ~7.8k | 0 |  |
| public.elisao_alertas | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~700 | 0 |  |
| public.elisao_regras_creditos | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~190 | ~2.1k |  |
| public.elisao_tarefas_acionaveis | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~750 | 0 |  |
| public.espelho_empresas | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~90 | 0 |  |
| public.espelho_produtos | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~80 | 0 |  |
| public.estrategias_elisao_catalogo | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~180 | ~600 |  |
| public.evento_inbox | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~190 | ~10 |  |
| public.expert_messages | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~180 | 1 |  |
| public.fila_cobrancas | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~240 | 0 |  |
| public.glossario_tributario | ~30 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~160 | 0 |  |
| public.health_scores_operacionais | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~690 | 0 |  |
| public.historico_analises_preditivas | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~270 | 0 |  |
| public.historico_score_saude | 6 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.9k | 0 |  |
| public.incentivos_fiscais | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~180 | 0 |  |
| public.itens_pedido_compra | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~250 | 0 |  |
| public.new_device_alerts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~180 | 0 |  |
| public.operacoes_tributaveis | 8 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~780 | ~410 |  |
| public.pagamento_nao_realizado_motivos | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~70 | 5 |  |
| public.parcelas_acordo | 0 | 48.0 KB | 8.0 KB | 32.0 KB | ~20 | ~180 | 0 |  |
| public.permissions | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~94.4k | 0 |  |
| public.pix_templates | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~160 | 0 |  |
| public.planos_acao | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~160 | ~460 |  |
| public.protocolos_st | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~27.4k | ~31.6k |  |
| public.recomendacoes_metas_ia | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.9k | 0 |  |
| public.regimes_tributarios | 8 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~180 | 0 |  |
| public.regras_duplicidade | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~210 | 0 |  |
| public.regua_cobranca | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~260 | 0 |  |
| public.relatorios_tributarios_agendados | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~20 | ~4.9k | 0 |  |
| public.retencoes_fonte | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~190 | 0 |  |
| public.saved_filters | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~180 | ~11.2k |  |
| public.scim_tokens | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~210 | 0 |  |
| public.security_alerts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~190 | 0 |  |
| public.sefaz_dfe_cursor | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~11.9k | 0 |  |
| public.split_payment_transacoes | 3 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~190 | 0 |  |
| public.sso_providers | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~71.2k | 0 |  |
| public.tarefa_colunas | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | ~40 |  |
| public.tarefa_eventos | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~40 | 0 |  |
| public.tarefa_papeis_vagos | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~30 | 2 |  |
| public.tarefa_robo_passos | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~40 | 0 |  |
| public.templates_cobranca | 6 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~200 | 1 |  |
| public.user_anomalia_preferences | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~678.8k | 2 |  |
| public.user_devices | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~23.2k | ~12.7k |  |
| public.user_onboarding_progress | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~243.8k | 1 |  |
| public.user_roles | 1 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~70.4M | 7 |  |
| public.user_sessions | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~180 | 0 |  |
| public.vendedores | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~3.6k | 0 |  |
| public.webhook_simulation_results | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~170 | 0 |  |
| public.webhook_simulation_runs | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~200 | 0 |  |
| public.acesso_usuario | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 0 |  |
| public.asaas_payment_links | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~180 | 3 |  |
| public.asaas_reconciliation_suggestions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~200 | 0 |  |
| public.cnpja_rate_limit | 0 | 40.0 KB | 8.0 KB | 32.0 KB | ~10 | ~160 | ~20 |  |
| public.empresas_certificados | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~4k | 0 |  |
| public.entregas_obrigacoes | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~170 | 3 |  |
| public.espelho_colaboradores | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.espelho_contatos | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.feedback_conciliacao_ia | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~190 | 0 |  |
| public.fornecedor_creditos | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.nfe_eventos | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~210 | 0 |  |
| public.notification_history | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~190 | 1 |  |
| public.pagamentos_nao_realizados | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~45.2k |  |
| public.solicitacoes_lgpd | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~200 | ~1.1k |  |
| public.sso_user_groups | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~190 | 0 |  |
| public.tarefa_feriados | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 1 |  |
| public.vendas_recebidas | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~100 | 0 |  |
| public.acesso_papeis | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 1 |  |
| public.acessos_suspeitos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~190 | ~950 |  |
| public.allowed_ips | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~65k | 0 |  |
| public.anexos_financeiros | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~170 | 0 |  |
| public.anomalias_detectadas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~137.1k | 0 |  |
| public.asaas_audit_trail | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~220 | 0 |  |
| public.asaas_customers | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~210 | 0 |  |
| public.bling_webhook_events | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~200 | 1 |  |
| public.ci_security_gate_events | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~230 | 0 |  |
| public.conciliacoes_parciais | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~170 | 0 |  |
| public.convites | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~170 | 0 |  |
| public.custom_field_definitions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~180 | 0 |  |
| public.darfs | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~190 | 0 |  |
| public.espelho_cargos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~80 | 0 |  |
| public.evento_destinos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~170 | ~20 |  |
| public.evento_inbox_erros | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~120 | 6 |  |
| public.fluxos_aprovacao_niveis | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~1.3k | 0 |  |
| public.fornecedor_chaves_pix | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~100 | 0 |  |
| public.fornecedor_credito_usos | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.historico_cobranca_whatsapp | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~1.5M | 0 |  |
| public.historico_cobrancas_boletos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~210 | 0 |  |
| public.ip_whitelist | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~170 | 0 |  |
| public.kpis_operacionais | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~180 | 1 |  |
| public.logs_conciliacao_retroativa | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~190 | 0 |  |
| public.n8n_dispatch_logs | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~210 | 0 |  |
| public.per_dcomp | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~200 | 1 |  |
| public.prejuizos_fiscais | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~170 | 0 |  |
| public.produto_cclasstrib_padrao | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~130 | 0 |  |
| public.regime_decision_cache | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~1.2k | ~1.4k |  |
| public.resumos_executivos_semanais | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~180 | 0 |  |
| public.scim_setup_checklist | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~170 | 0 |  |
| public.simulacoes | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~190 | 0 |  |
| public.sso_role_mappings | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~170 | 0 |  |
| public.sync_fontes | 5 | 32.0 KB | 8.0 KB | 16.0 KB | ~10 | ~460 | ~60 |  |
| public.tarefa_config | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~40 | 6 |  |
| public.tarefa_inbox | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 4 | ~40 | 5 |  |
| public.tarefa_robo_versoes | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~30 | 2 |  |
| public.user_active_filters | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | ~120 |  |
| public.user_passkeys | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~180 | 0 |  |
| public.webhook_dlq | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 9 | ~200 | 0 |  |
| public.webhook_events | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~180 | 0 |  |
| public.whatsapp_conversas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~190 | 0 |  |
| public.acoes_recomendadas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~3.6k | 0 |  |
| public.alerts | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.alerts_sent | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.aprovacao_comentarios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.asaas_config | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~210 | 0 |  |
| public.asaas_credit_risk_analysis | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 2 |  |
| public.asaas_sync_queue | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~210 | 0 |  |
| public.audit_logs_arquivo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 6 | 0 |  |
| public.auditoria_financeira | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~210 | 0 |  |
| public.bitrix24_stage_mappings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.bitrix_field_mappings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.bitrix_oauth_tokens | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.bitrix_sync_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.bling_sync_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~210 | 0 |  |
| public.bling_tokens | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~190 | 0 |  |
| public.competencias_arquivadas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.configuracoes_duplicidade | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.custom_field_values | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.elisao_simulacoes_regime | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.email_verifications | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.evento_publicacao_falha | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~100 | 1 |  |
| public.evidencias_pacotes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~180 | 0 |  |
| public.historico_relatorios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.indices_uso_excecoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~180 | ~2k |  |
| public.logs_baixa_automatica | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.n8n_workflow_configs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.notas_fiscais_itens | 0 | 24.0 KB | 0 B | 16.0 KB | 7 | ~160 | ~20 |  |
| public.open_finance_consents | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.operacoes_icms | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~180 | 1 |  |
| public.organizacoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~180 | 0 |  |
| public.overlay_rejeicoes_auditoria | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~210 | 0 |  |
| public.papeis_alcada_pagamento | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~100 | ~10 |  |
| public.password_reset_requests | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~1.3k | 0 |  |
| public.password_reset_tokens | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~320 | 0 |  |
| public.portal_cliente_acessos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.portal_cliente_tokens | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.projecoes_reforma | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | ~550 |  |
| public.regimes_especiais_empresa | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.registros_arquivados | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.relatorios_agendados | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~160 | 1 |  |
| public.risk_rules | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~170 | 0 |  |
| public.scim_operations_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.security_audit_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~210 | 0 |  |
| public.simulacao_tributos_detalhados | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~180 | 0 |  |
| public.sped_contabil_arquivos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~190 | 0 |  |
| public.sso_sandbox_runs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~220 | 0 |  |
| public.tarefa_anexos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.tarefa_checklist | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.tarefa_comentarios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.tax_audit_trail | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~190 | 4 |  |
| public.user_action_audit | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.user_demonstrativo_preferences | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~160 | 0 |  |
| public.user_digest_preferences | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~190 | 3 |  |
| public.user_preferences | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~140 | ~346k |  |
| public.verificacoes_conformidade | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~440 | 0 |  |
| public.webauthn_credentials | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~180 | 0 |  |
| public.webhook_nonce | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~120 | 0 |  |
| public.allowed_countries | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~60.1k | 0 |  |
| public.bitrix24_activities | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~180 | 0 |  |
| public.bitrix24_tokens | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~190 | 0 |  |
| public.bitrix_webhook_events | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~200 | 0 |  |
| public.cnpja_cache | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~200 | 0 |  |
| public.frontend_error_logs_2026_01 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~160 | 0 |  |
| public.frontend_error_logs_2026_02 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~160 | 0 |  |
| public.frontend_error_logs_2026_03 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~160 | 0 |  |
| public.frontend_error_logs_2026_04 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~170 | 0 |  |
| public.frontend_error_logs_2026_05 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~160 | 0 |  |
| public.frontend_error_logs_2026_06 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~170 | 0 |  |
| public.frontend_error_logs_2026_07 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~170 | 0 |  |
| public.frontend_error_logs_2026_08 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~170 | 0 |  |
| public.frontend_error_logs_2026_09 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~180 | 0 |  |
| public.frontend_error_logs_2026_10 | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~180 | 0 |  |
| public.frontend_error_logs_default | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~210 | 0 |  |
| public.frontend_error_silence_digest_log | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~200 | 0 |  |
| public.mfa_sessions | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~170 | 0 |  |
| public.organizacao_membros | 0 | 16.0 KB | 0 B | 16.0 KB | 0 | ~160 | 0 |  |
| public.rpc_observability_metrics | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~220 | 0 |  |
| public.runtime_error_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~230 | 0 |  |
| public.security_settings | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~170 | 0 |  |
| public.tarefa_carteira | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~30 | 0 |  |
| public.tarefa_modelos_aviso | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~40 | 0 |  |
| public.tarefa_rodizio_posicao | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~30 | 0 |  |
| public.tarefa_times_dp | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~30 | 0 |  |
| public.webauthn_challenges | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~170 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_query_telemetry_severity | public.query_telemetry | 336.0 KB |


## Storage

| bucket | objetos (~) | tamanho |
|---|---|---|
| relatorios-tributarios | ~1.2k | 1.4 MB |


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) | 5 |
| confirmados (~) | 3 |
| criados últimos 30d (~) | 0 |

| provider | usuários (~) |
|---|---|
| email | 5 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| authenticated | ~432.5k | ~25.1M | 58.07 | `WITH pgrst_source AS ( SELECT "public"."alertas"."id" FROM "public"."alertas" WHERE "public"."alertas"."lido" = $1 AND "public"."alertas"."empresa_id" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_count AS (SELECT $7 FROM "pu` |
| authenticated | ~769.8k | ~20.5M | 26.65 | `WITH pgrst_source AS ( SELECT "public"."solicitacoes_aprovacao".* FROM "public"."solicitacoes_aprovacao" WHERE "public"."solicitacoes_aprovacao"."status" = $1 LIMIT $2 OFFSET $3 ) , pgrst_source_count AS (SELECT $5 FROM ` |
| postgres | ~79.3k | ~13.6M | 171.05 | `SELECT table_schema AS schema, table_name AS "table", column_name AS "column", grantee, string_agg(privilege_type, $2 ORDER BY privilege_type) AS privileges FROM information_schema.column_privileges cp WHERE grantee NOT ` |
| authenticated | ~99.7k | ~7.5M | 74.90 | `WITH pgrst_source AS ( SELECT "public"."alertas".* FROM "public"."alertas" WHERE "public"."alertas"."lido" = $1 LIMIT $2 OFFSET $3 ) , pgrst_source_count AS (SELECT $5 FROM "public"."alertas" WHERE "public"."alertas"."li` |
| service_role | ~9.3k | ~7.1M | 760.96 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "sql" FROM json_to_record(pgrst_payload.json_data) AS _("sql" text) LIMIT $4) pgrst_body , LATERAL (SELECT` |
| authenticated | ~96.5k | ~3.9M | 40.93 | `WITH pgrst_source AS ( SELECT "public"."alertas".* FROM "public"."alertas" ORDER BY "public"."alertas"."created_at" DESC LIMIT $1 OFFSET $2 ) SELECT $3::bigint AS total_result_set, pg_catalog.count(_postgrest_t) AS page_` |
| postgres | ~950 | ~3.4M | 3599.40 | `SELECT public.watch_cron_failures($1,$2)` |
| authenticated | ~748k | ~2.2M | 2.98 | `WITH pgrst_source AS ( SELECT "public"."alertas".* FROM "public"."alertas" WHERE "public"."alertas"."tipo" = ANY ($1) AND "public"."alertas"."lido" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_count AS (SELECT $7 FROM "publi` |
| authenticator | ~2.5k | ~1.8M | 749.13 | `SELECT name FROM pg_timezone_names` |
| authenticated | ~429.7k | ~1.8M | 4.26 | `WITH pgrst_source AS ( SELECT "public"."alertas".* FROM "public"."alertas" WHERE "public"."alertas"."empresa_id" = $1 ORDER BY "public"."alertas"."created_at" DESC LIMIT $2 OFFSET $3 ) SELECT $4::bigint AS total_result_s` |
| postgres | ~650 | ~1.6M | 2492.99 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| postgres | ~1.9k | ~1.4M | 758.95 | `SELECT public.detect_query_regressions()` |
| authenticated | ~6.8k | ~1.2M | 169.79 | `WITH pgrst_source AS ( SELECT "public"."v_sefaz_observability".* FROM "public"."v_sefaz_observability" ORDER BY "public"."v_sefaz_observability"."seconds_since_last" DESC NULLS FIRST LIMIT $1 OFFSET $2 ) SELECT $3::bigin` |
| postgres | ~10.1k | ~900.7k | 89.07 | `select $1 from pg_catalog.pg_available_extensions where name = $2` |
| authenticator | ~2.5k | ~797.7k | 324.80 | `WITH -- Recursively get the base types of domains base_types AS ( WITH RECURSIVE recurse AS ( SELECT oid, typbasetype, typnamespace AS base_namespace, COALESCE(NULLIF(typbasetype, $2), oid) AS base_type FROM pg_type UNIO` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 14 |
| pgbouncer | idle | 1 |
| postgres | active | 1 |
| postgres | idle | 1 |
| supabase_admin | active | 1 |
| supabase_admin | idle | 8 |
| supabase_admin |  | 2 |
| supabase_auth_admin | idle | 1 |


## Saúde dos serviços
```json
[
  {
    "healthy": true,
    "info": {
      "description": "GoTrue is a user registration and authentication API",
      "name": "GoTrue",
      "version": "v2.200.0"
    },
    "name": "auth",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "db",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "pooler",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "info": {
      "connected_cluster": 1,
      "db_connected": true,
      "healthy": true,
      "node": "realtime@2600:1f18:67fc:ac01:13fc:1eae:9dd9:fcfe",
      "region": "us-east-1",
      "replication_connected": true
    },
    "name": "realtime",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "info": {
      "db_schema": "public,graphql_public"
    },
    "name": "rest",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "storage",
    "status": "ACTIVE_HEALTHY"
  }
]
```
