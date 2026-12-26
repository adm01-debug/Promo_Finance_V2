# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-26 04:46 UTC

- **edge functions** alterado (2): `calcular-slo-metrics-diario`, `cnpja-lookup`
- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`
- **migrations** adicionado (1): `20261226233700_n8n_configs_so_admin`
- **policies (RLS)** adicionado (1): `public.n8n_workflow_configs.Somente admin gerencia configs n8n`
- **policies (RLS)** removido (1): `public.n8n_workflow_configs.Admins e managers gerenciam configs n8n`

## 2026-12-26 01:54 UTC

- **colunas** adicionado (6): `public.registros_arquivados.arquivado_em`, `public.registros_arquivados.arquivado_por`, `public.registros_arquivados.dados`, `public.registros_arquivados.id`, `public.registros_arquivados.registro_id`, `public.registros_arquivados.tabela`
- **constraints** adicionado (1): `public.registros_arquivados.registros_arquivados_pkey`
- **cron jobs** alterado (3): `15:pgss-baseline-cleanup`, `4:cleanup-cron-logs`, `7:cleanup-rpc-obs-metrics-daily`
- **functions** adicionado (1): `public.arquivar_linha_removida()`
- **functions** alterado (11): `private.outbox_alimenta_tarefas()`, `private.tarefas_contexto_pagamento(p_ids jsonb, p_dados jsonb)`, `public.capture_index_usage_snapshot()`, `public.capture_slow_queries(threshold_ms numeric)`, `public.cleanup_log_tables()`, `public.cleanup_old_cron_logs()`, `public.cleanup_old_login_attempts()`, `public.detect_query_regressions()`, `public.has_role(_user_id uuid, _role app_role)`, `public.snapshot_table_bloat()`, `public.tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`
- **grants** adicionado (2): `public.registros_arquivados:authenticated`, `public.registros_arquivados:service_role`
- **indexes** adicionado (2): `public.idx_registros_arquivados_origem`, `public.registros_arquivados_pkey`
- **migrations** adicionado (4): `20261226210000_pausa_rotinas_de_expurgo`, `20261226220000_arquiva_acoes_e_creditos_antes_de_apagar`, `20261226230100_cleanup_old_cron_logs_nao_apaga`, `20261226231000_tarefa_pagar_fornecedor`
- **policies (RLS)** adicionado (1): `public.registros_arquivados.registros_arquivados_select_admin`
- **tabelas** adicionado (1): `public.registros_arquivados`
- **triggers** adicionado (2): `public.acoes_recomendadas.trg_arquivar_removida`, `public.creditos_tributarios.trg_arquivar_removida`

## 2026-12-25 19:15 UTC

- **functions** alterado (2): `public.empresa_acessivel(_empresa_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-25 18:16 UTC

- **functions** alterado (4): `public.arquivar_audit_logs(p_nao_financeiro_dias integer, p_financeiro_anos integer)`, `public.has_role(_user_id uuid, _role app_role)`, `public.monitor_table_bloat()`, `public.purge_old_rows(p_table regclass, p_column text, p_days integer, p_where text, p_batch integer, p_max_batches integer)`

## 2026-12-25 14:04 UTC

- **functions** alterado (1): `public.cleanup_old_cron_logs()`

## 2026-12-25 12:27 UTC

- **colunas** adicionado (1): `public.centros_custo.deleted_at`
- **edge functions** adicionado (2): `tarefas-api`, `tarefas-inbox`
- **edge functions** alterado (41): `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `benchmarking-setorial`, `calcular-health-score-operacional`, `categorizar-despesa`, `cnpja-lookup`, `conciliacao-ia`, `convidar-contador`, `copilot-global`, `copilot-tributario`, `decidir-regime`, `enviar-bitrix24-tributario`, `enviar-relatorios-tributarios-agendados`, `eventos-inbox`, `executar-analise-preditiva`, `expert-agent`, `exportar-sped-contribuicoes`, `external-data`, `gerar-acoes-recomendadas`, `gerar-heatmap-tributario`, `gerar-pdf-tributario`, `gerar-resumo-executivo-semanal`, `gerar-sped-ecd`, `gerar-sped-ecf`, `guardar-xml-nfe-autorizada`, `insights-relatorio`, `log-sped-bitrix24`, `mcp-query`, `n8n-dispatch`, `notify-performance-alert`, `overlay-rejeicoes-auditoria`, `processar-nf-ocr`, `processar-solicitacao-lgpd`, `relatorio-diario-anomalias`, `sefaz-dfe-puxar`, `sefaz-manifestar`, `sincronizar-anomalia-bitrix24`, `validar-token-contador`, `whatsapp-ai-analyzer` … (+1)
- **functions** alterado (1): `public.fn_audit_tributario()`
- **indexes** adicionado (1): `public.idx_centros_custo_ativos`
- **migrations** adicionado (4): `20261224000800_fin12_centros_custo_arquivavel`, `20261224000990_promo_tarefas_quadros_financeiro`, `20261224001100_fix_audit_tributario_tipo_da_coluna`, `20261225010000_g35_isencao_audit_logs_arquivo`

## 2026-12-25 07:24 UTC

- **functions** adicionado (2): `private.outbox_alimenta_tarefas()`, `private.tarefas_contexto_pagamento(p_ids jsonb, p_dados jsonb)`
- **functions** alterado (3): `public.cleanup_log_tables()`, `public.gate_35_tabelas_sem_retencao()`, `public.tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`
- **triggers** adicionado (1): `public.outbox.trg_outbox_alimenta_tarefas`

## 2026-12-25 01:53 UTC

- **colunas** adicionado (14): `public.audit_logs_arquivo.action`, `public.audit_logs_arquivo.arquivado_em`, `public.audit_logs_arquivo.created_at`, `public.audit_logs_arquivo.details`, `public.audit_logs_arquivo.id`, `public.audit_logs_arquivo.ip_address`, `public.audit_logs_arquivo.new_data`, `public.audit_logs_arquivo.old_data`, `public.audit_logs_arquivo.record_id`, `public.audit_logs_arquivo.table_name`, `public.audit_logs_arquivo.user_agent`, `public.audit_logs_arquivo.user_email`, `public.audit_logs_arquivo.user_id`, `public.empresas.credito_icms`
- **constraints** adicionado (1): `public.empresas.empresas_credito_icms_nao_negativo`
- **functions** adicionado (2): `public.arquivar_audit_logs(p_nao_financeiro_dias integer, p_financeiro_anos integer)`, `public.audit_log_venceu_janela(p_created_at timestamp with time zone, p_table_name text, p_nao_financeiro_dias integer, p_financeiro_anos integer)`
- **functions** alterado (1): `public.cleanup_log_tables()`
- **grants** adicionado (2): `public.audit_logs_arquivo:authenticated`, `public.audit_logs_arquivo:service_role`
- **indexes** adicionado (2): `public.idx_audit_logs_arquivo_created`, `public.uq_audit_logs_arquivo_id`
- **lints** adicionado (2): `no_primary_key:public.audit_logs_arquivo`, `policy_auth_fn_not_wrapped:public.audit_logs_arquivo.audit_logs_arquivo_select_admin`
- **migrations** adicionado (2): `20261224000300_fis_credito_icms_cadastro_empresa`, `20261224000700_fin13_auditoria_arquivada_em_vez_de_apagada`
- **policies (RLS)** adicionado (1): `public.audit_logs_arquivo.audit_logs_arquivo_select_admin`
- **tabelas** adicionado (1): `public.audit_logs_arquivo`

## 2026-12-25 00:56 UTC

- **functions** alterado (2): `public.registrar_pagamento_titulo(p_conta_pagar_id uuid, p_valor numeric, p_data date, p_conta_bancaria_id uuid, p_observacoes text, p_expected_updated_at timestamp with time zone)`, `public.registrar_recebimento_titulo(p_conta_receber_id uuid, p_valor numeric, p_data date, p_conta_bancaria_id uuid, p_observacoes text, p_expected_updated_at timestamp with time zone, p_ref_origem text)`

## 2026-12-25 00:13 UTC

- **functions** alterado (1): `public.tarefas_varrer_atrasos(p_agora timestamp with time zone)`

## 2026-12-24 21:06 UTC

- **functions** alterado (6): `public.empresa_acessivel(_empresa_id uuid)`, `public.is_user_locked(_email text)`, `public.processar_fila_cobrancas(p_limite integer)`, `public.r2top5_limpa_tentativas(p_email text)`, `public.r2top5_registra_tentativa_falha(p_email text, p_ip_address inet, p_user_agent text)`, `public.saldo_aberto_titulo(p_conta_pagar_id uuid, p_conta_receber_id uuid)`

## 2026-12-24 12:55 UTC

- **functions** alterado (3): `public.cleanup_log_tables()`, `public.has_role(_user_id uuid, _role app_role)`, `public.purge_old_rows(p_table regclass, p_column text, p_days integer, p_where text, p_batch integer, p_max_batches integer)`

## 2026-12-24 09:37 UTC

- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-24 06:16 UTC

- **edge functions** alterado (123): `aceitar-convite`, `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `api-keys-manage`, `asaas-proxy`, `asaas-webhook`, `benchmarking-setorial`, `bitrix24-sync`, `bitrix24-webhook`, `bling-proxy`, `bling-webhook`, `calcular-health-score-operacional`, `calcular-slo-metrics-diario`, `calculo-iva`, `categorizar-despesa`, `ci-security-gate-log`, `cnpja-lookup`, `comparar-benchmark-setorial`, `compare-schemas`, `conciliacao-ia`, `conciliacao-proxy`, `consulta-tributaria`, `contabilizar-evento`, `convidar-contador`, `convidar-usuario`, `copilot-global`, `copilot-tributario`, `credito-analise`, `credito-solicitacao`, `decidir-regime`, `detectar-anomalias-financeiras`, `digest-silenciamentos-erro`, `enviar-alerta-email`, `enviar-bitrix24-tributario`, `enviar-convite-organizacao`, `enviar-digest-conformidade`, `enviar-relatorios-tributarios-agendados`, `enviar-sms-cobranca`, `eventos-despachante` … (+83)

## 2026-12-24 02:22 UTC

- **edge functions** alterado (123): `aceitar-convite`, `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `api-keys-manage`, `asaas-proxy`, `asaas-webhook`, `benchmarking-setorial`, `bitrix24-sync`, `bitrix24-webhook`, `bling-proxy`, `bling-webhook`, `calcular-health-score-operacional`, `calcular-slo-metrics-diario`, `calculo-iva`, `categorizar-despesa`, `ci-security-gate-log`, `cnpja-lookup`, `comparar-benchmark-setorial`, `compare-schemas`, `conciliacao-ia`, `conciliacao-proxy`, `consulta-tributaria`, `contabilizar-evento`, `convidar-contador`, `convidar-usuario`, `copilot-global`, `copilot-tributario`, `credito-analise`, `credito-solicitacao`, `decidir-regime`, `detectar-anomalias-financeiras`, `digest-silenciamentos-erro`, `enviar-alerta-email`, `enviar-bitrix24-tributario`, `enviar-convite-organizacao`, `enviar-digest-conformidade`, `enviar-relatorios-tributarios-agendados`, `enviar-sms-cobranca`, `eventos-despachante` … (+83)

## 2026-12-23 19:42 UTC

- **constraints** alterado (6): `public.anomalias_detectadas.anomalias_detectadas_user_id_fkey`, `public.aprovacao_assinaturas.aprovacao_assinaturas_user_id_fkey`, `public.clientes.clientes_user_id_fkey`, `public.contas_pagar.contas_pagar_user_id_fkey`, `public.contas_receber.contas_receber_user_id_fkey`, `public.fornecedores.fornecedores_user_id_fkey`
- **functions** removido (2): `public.registrar_pagamento_titulo(p_conta_pagar_id uuid, p_valor numeric, p_data date, p_conta_bancaria_id uuid, p_observacoes text)`, `public.registrar_recebimento_titulo(p_conta_receber_id uuid, p_valor numeric, p_data date, p_conta_bancaria_id uuid, p_observacoes text)`
- **functions** alterado (6): `public.empresa_acessivel(_empresa_id uuid)`, `public.is_user_locked(_email text)`, `public.processar_fila_cobrancas(p_limite integer)`, `public.r2top5_limpa_tentativas(p_email text)`, `public.r2top5_registra_tentativa_falha(p_email text, p_ip_address inet, p_user_agent text)`, `public.saldo_aberto_titulo(p_conta_pagar_id uuid, p_conta_receber_id uuid)`
- **lints** removido (1): `rpc_anon_executable:public.saldo_aberto_titulo(p_conta_pagar_id uuid, p_conta_receber_id uuid)`
- **migrations** adicionado (3): `20261224002000_seg_fecha_rpcs_expostas`, `20261224002100_fin_remove_overload_baixa_sem_lock`, `20261224002200_fin_remove_cascade_auth_users`

## 2026-12-23 12:27 UTC

- **functions** alterado (1): `public.arquivar_competencia_financeira(p_tabela text, p_id uuid)`
- **migrations** adicionado (1): `20261224000600_fin14_sem_delete_folha_faturamento`

## 2026-12-23 00:41 UTC

- **functions** alterado (2): `public.empresa_acessivel(_empresa_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`
- **migrations** adicionado (1): `20261224000500_fin14_folha_faturamento_restrito_a_financeiro`
- **policies (RLS)** adicionado (4): `public.faturamento_mensal.faturamento_mensal_sem_delete`, `public.faturamento_mensal.faturamento_mensal_write_financeiro`, `public.folha_pagamento.folha_pagamento_sem_delete`, `public.folha_pagamento.folha_pagamento_write_financeiro`
- **policies (RLS)** alterado (2): `public.faturamento_mensal.faturamento_mensal_select_financeiro`, `public.folha_pagamento.folha_pagamento_select_financeiro`

## 2026-12-21 22:26 UTC

- **functions** alterado (54): `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)`, `public.promo_tarefas_agenda_saude()`, `public.tarefas_abrir_papel_vago(p_papel text, p_escopo text, p_sistema_papel text, p_sistema text, p_time_id text, p_evento_id uuid)`, `public.tarefas_andar_dias_uteis(p_dia date, p_n integer, p_sentido integer, p_feriados date[])`, `public.tarefas_antes_de_gravar()`, `public.tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_carteira(p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)`, `public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)`, `public.tarefas_avaliar_folha(c jsonb, p_dados jsonb)`, `public.tarefas_condicao_data(p_valor jsonb)`, `public.tarefas_condicao_valida(p_cond jsonb, p_nivel integer)`, `public.tarefas_conferir_checklist()`, `public.tarefas_conferir_coluna()`, `public.tarefas_conferir_fechamento()`, `public.tarefas_config(p_chave text, p_padrao jsonb)`, `public.tarefas_dia_util(p_data date, p_feriados date[])`, `public.tarefas_dias_uteis_entre(p_a date, p_b date, p_feriados date[])`, `public.tarefas_disponivel(p_colaborador_id uuid)`, `public.tarefas_eh_dia_util(p_data date)`, `public.tarefas_fechar_papeis_preenchidos(p_tipo text)`, `public.tarefas_feriados_do_espelho(p_uf text, p_cidade text)`, `public.tarefas_horas_uteis_entre(p_inicio timestamp with time zone, p_fim timestamp with time zone)`, `public.tarefas_meu_colaborador_id()`, `public.tarefas_ocupantes(p_papel text, p_departamento text, p_sistema text)`, `public.tarefas_origem(p_regra_id uuid, p_criado_por_id uuid, p_responsavel_id uuid)`, `public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)`, `public.tarefas_pode_aprovar_aviso()`, `public.tarefas_pode_configurar(p_time_id text)`, `public.tarefas_pode_configurar_algum()`, `public.tarefas_pode_mudar_prazo(p_responsavel_id uuid, p_criado_por_id uuid)`, `public.tarefas_pode_na_tarefa(p_acao text, p_tarefa_id uuid)`, `public.tarefas_pode_no_anexo(p_acao text, p_caminho text)`, `public.tarefas_pode_ver_quadro(p_quadro_id uuid)`, `public.tarefas_prazo_horas_uteis(p_inicio timestamp with time zone, p_horas numeric)`, `public.tarefas_preencher_modelo(p_modelo text, p_dados jsonb)`, `public.tarefas_proximo_dia_util(p_data date, p_feriados date[])`, `public.tarefas_publicar_ponte(t tarefas, p_status_anterior text, p_prazo_anterior timestamp with time zone)`, `public.tarefas_registrar_evento()`, `public.tarefas_resolver_responsavel(p_resp jsonb, p_dados jsonb, p_time_id text, p_quadro_id uuid, p_base uuid)` … (+14)

## 2026-12-21 17:45 UTC

- **edge functions** alterado (123): `aceitar-convite`, `analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `api-keys-manage`, `asaas-proxy`, `asaas-webhook`, `benchmarking-setorial`, `bitrix24-sync`, `bitrix24-webhook`, `bling-proxy`, `bling-webhook`, `calcular-health-score-operacional`, `calcular-slo-metrics-diario`, `calculo-iva`, `categorizar-despesa`, `ci-security-gate-log`, `cnpja-lookup`, `comparar-benchmark-setorial`, `compare-schemas`, `conciliacao-ia`, `conciliacao-proxy`, `consulta-tributaria`, `contabilizar-evento`, `convidar-contador`, `convidar-usuario`, `copilot-global`, `copilot-tributario`, `credito-analise`, `credito-solicitacao`, `decidir-regime`, `detectar-anomalias-financeiras`, `digest-silenciamentos-erro`, `enviar-alerta-email`, `enviar-bitrix24-tributario`, `enviar-convite-organizacao`, `enviar-digest-conformidade`, `enviar-relatorios-tributarios-agendados`, `enviar-sms-cobranca`, `eventos-despachante` … (+83)

## 2026-12-21 12:22 UTC

- **migrations** adicionado (1): `20261221115000_promo_tarefas_modelo`

## 2026-12-21 11:15 UTC

- **colunas** adicionado (242): `public.acesso_papeis.ativo`, `public.acesso_papeis.atualizado_em`, `public.acesso_papeis.colaborador_id`, `public.acesso_papeis.desde`, `public.acesso_papeis.id`, `public.acesso_papeis.origem_evento_id`, `public.acesso_papeis.papel`, `public.acesso_papeis.sistema`, `public.acesso_papeis.valido_ate`, `public.acesso_usuario.ativo`, `public.acesso_usuario.atualizado_em`, `public.acesso_usuario.auth_user_id`, `public.acesso_usuario.cargo_id`, `public.acesso_usuario.chefe_id`, `public.acesso_usuario.colaborador_id`, `public.acesso_usuario.departamento_id`, `public.acesso_usuario.dp_atualizado_em`, `public.acesso_usuario.email`, `public.acesso_usuario.situacao`, `public.acesso_usuario.valido_ate`, `public.regras_tarefa.ativa`, `public.regras_tarefa.atualizado_em`, `public.regras_tarefa.campos_travados`, `public.regras_tarefa.chave_negocio`, `public.regras_tarefa.checklist_modelo`, `public.regras_tarefa.coluna_id`, `public.regras_tarefa.conclusao`, `public.regras_tarefa.condicao`, `public.regras_tarefa.criado_em`, `public.regras_tarefa.descricao_modelo`, `public.regras_tarefa.evento`, `public.regras_tarefa.evento_conclusao`, `public.regras_tarefa.id`, `public.regras_tarefa.nome`, `public.regras_tarefa.prazo_campo`, `public.regras_tarefa.prioridade`, `public.regras_tarefa.quadro_id`, `public.regras_tarefa.responsavel`, `public.regras_tarefa.sistema`, `public.regras_tarefa.sla_horas_uteis` … (+202)
- **constraints** adicionado (94): `public.acesso_papeis.acesso_papeis_colaborador_id_sistema_papel_key`, `public.acesso_papeis.acesso_papeis_papel_check`, `public.acesso_papeis.acesso_papeis_pkey`, `public.acesso_usuario.acesso_usuario_auth_user_id_key`, `public.acesso_usuario.acesso_usuario_pkey`, `public.regras_tarefa.regras_tarefa_check`, `public.regras_tarefa.regras_tarefa_check1`, `public.regras_tarefa.regras_tarefa_checklist_modelo_check`, `public.regras_tarefa.regras_tarefa_coluna_id_fkey`, `public.regras_tarefa.regras_tarefa_conclusao_check`, `public.regras_tarefa.regras_tarefa_condicao_valida`, `public.regras_tarefa.regras_tarefa_pkey`, `public.regras_tarefa.regras_tarefa_prioridade_check`, `public.regras_tarefa.regras_tarefa_quadro_id_fkey`, `public.regras_tarefa.regras_tarefa_responsavel_valido`, `public.regras_tarefa.regras_tarefa_sla_horas_uteis_check`, `public.tarefa_anexos.tarefa_anexos_arquivo_check`, `public.tarefa_anexos.tarefa_anexos_pkey`, `public.tarefa_anexos.tarefa_anexos_tarefa_id_fkey`, `public.tarefa_carteira.tarefa_carteira_pkey`, `public.tarefa_checklist.tarefa_checklist_pkey`, `public.tarefa_checklist.tarefa_checklist_tarefa_id_fkey`, `public.tarefa_colunas.tarefa_colunas_limite_cartoes_check`, `public.tarefa_colunas.tarefa_colunas_pkey`, `public.tarefa_colunas.tarefa_colunas_quadro_id_fkey`, `public.tarefa_colunas.tarefa_colunas_status_check`, `public.tarefa_comentarios.tarefa_comentarios_autor_check`, `public.tarefa_comentarios.tarefa_comentarios_pkey`, `public.tarefa_comentarios.tarefa_comentarios_tarefa_id_fkey`, `public.tarefa_comentarios.tarefa_comentarios_texto_check`, `public.tarefa_config.tarefa_config_chave_check`, `public.tarefa_config.tarefa_config_pkey`, `public.tarefa_eventos.tarefa_eventos_pkey`, `public.tarefa_eventos.tarefa_eventos_tarefa_id_fkey`, `public.tarefa_feriados.tarefa_feriados_pkey`, `public.tarefa_inbox.tarefa_inbox_pkey`, `public.tarefa_modelos_aviso.tarefa_modelos_aviso_canal_check`, `public.tarefa_modelos_aviso.tarefa_modelos_aviso_nome_check`, `public.tarefa_modelos_aviso.tarefa_modelos_aviso_pkey`, `public.tarefa_modelos_aviso.tarefa_modelos_aviso_texto_check` … (+54)
- **cron jobs** adicionado (2): `74:promo-tarefas-varrer-atrasos`, `75:promo-tarefas-robos`
- **functions** adicionado (69): `public.promo_tarefas_agenda_saude()`, `public.tarefas_abrir_papel_vago(p_papel text, p_escopo text, p_sistema_papel text, p_sistema text, p_time_id text, p_evento_id uuid)`, `public.tarefas_ajustar_para_janela(p_instante timestamp with time zone, p_feriados date[], p_abre time without time zone, p_fecha time without time zone, p_fuso text)`, `public.tarefas_andar_dias_uteis(p_dia date, p_n integer, p_sentido integer, p_feriados date[])`, `public.tarefas_antes_de_gravar()`, `public.tarefas_api_atualizar(p_tarefa_id uuid, p_versao bigint, p_patch jsonb, p_autor_id uuid)`, `public.tarefas_api_listar(p_responsavel_id uuid, p_desde_seq bigint)`, `public.tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_carteira(p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)`, `public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)`, `public.tarefas_avaliar_folha(c jsonb, p_dados jsonb)`, `public.tarefas_condicao_data(p_valor jsonb)`, `public.tarefas_condicao_valida(p_cond jsonb, p_nivel integer)`, `public.tarefas_conferir_checklist()`, `public.tarefas_conferir_coluna()`, `public.tarefas_conferir_fechamento()`, `public.tarefas_config(p_chave text, p_padrao jsonb)`, `public.tarefas_cronometro(p_tarefa_id uuid, p_acao text, p_minutos integer)`, `public.tarefas_dia_util(p_data date, p_feriados date[])`, `public.tarefas_dias_uteis_entre(p_a date, p_b date, p_feriados date[])`, `public.tarefas_disponivel(p_colaborador_id uuid)`, `public.tarefas_eh_dia_util(p_data date)`, `public.tarefas_fechar_papeis_preenchidos(p_tipo text)`, `public.tarefas_feriados_do_espelho(p_uf text, p_cidade text)`, `public.tarefas_horas_uteis_entre(p_inicio timestamp with time zone, p_fim timestamp with time zone)`, `public.tarefas_meu_colaborador_id()`, `public.tarefas_modelo_aviso_aprovar(p_id uuid, p_aprovar boolean)`, `public.tarefas_modelo_aviso_ligar(p_id uuid, p_ativo boolean)`, `public.tarefas_modelo_aviso_salvar(p_modelo jsonb)`, `public.tarefas_ocupantes(p_papel text, p_departamento text, p_sistema text)`, `public.tarefas_origem(p_regra_id uuid, p_criado_por_id uuid, p_responsavel_id uuid)`, `public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)`, `public.tarefas_pode_aprovar_aviso()`, `public.tarefas_pode_configurar(p_time_id text)`, `public.tarefas_pode_configurar_algum()`, `public.tarefas_pode_mudar_prazo(p_responsavel_id uuid, p_criado_por_id uuid)`, `public.tarefas_pode_na_tarefa(p_acao text, p_tarefa_id uuid)`, `public.tarefas_pode_no_anexo(p_acao text, p_caminho text)`, `public.tarefas_pode_ver_quadro(p_quadro_id uuid)` … (+29)
- **functions** alterado (1): `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)`
- **grants** adicionado (42): `public.acesso_papeis:authenticated`, `public.acesso_papeis:service_role`, `public.acesso_usuario:authenticated`, `public.acesso_usuario:service_role`, `public.regras_tarefa:authenticated`, `public.regras_tarefa:service_role`, `public.tarefa_anexos:authenticated`, `public.tarefa_anexos:service_role`, `public.tarefa_carteira:service_role`, `public.tarefa_checklist:authenticated`, `public.tarefa_checklist:service_role`, `public.tarefa_colunas:authenticated`, `public.tarefa_colunas:service_role`, `public.tarefa_comentarios:authenticated`, `public.tarefa_comentarios:service_role`, `public.tarefa_config:authenticated`, `public.tarefa_config:service_role`, `public.tarefa_eventos:authenticated`, `public.tarefa_eventos:service_role`, `public.tarefa_feriados:authenticated`, `public.tarefa_feriados:service_role`, `public.tarefa_inbox:service_role`, `public.tarefa_modelos_aviso:authenticated`, `public.tarefa_modelos_aviso:service_role`, `public.tarefa_motivos_cancelamento:authenticated`, `public.tarefa_motivos_cancelamento:service_role`, `public.tarefa_papeis_vagos:service_role`, `public.tarefa_quadros:authenticated`, `public.tarefa_quadros:service_role`, `public.tarefa_robo_execucoes:authenticated`, `public.tarefa_robo_execucoes:service_role`, `public.tarefa_robo_passos:authenticated`, `public.tarefa_robo_passos:service_role`, `public.tarefa_robo_versoes:authenticated`, `public.tarefa_robo_versoes:service_role`, `public.tarefa_robos:authenticated`, `public.tarefa_robos:service_role`, `public.tarefa_rodizio_posicao:service_role`, `public.tarefa_times_dp:authenticated`, `public.tarefa_times_dp:service_role` … (+2)
- **indexes** adicionado (63): `public.acesso_papeis_colaborador_id_sistema_papel_key`, `public.acesso_papeis_papel_idx`, `public.acesso_papeis_pkey`, `public.acesso_usuario_auth_user_id_key`, `public.acesso_usuario_chefe_idx`, `public.acesso_usuario_departamento_idx`, `public.acesso_usuario_pkey`, `public.regras_tarefa_coluna_id_idx`, `public.regras_tarefa_conclusao_idx`, `public.regras_tarefa_evento_idx`, `public.regras_tarefa_pkey`, `public.regras_tarefa_quadro_id_idx`, `public.tarefa_anexos_pkey`, `public.tarefa_anexos_tarefa_idx`, `public.tarefa_carteira_pkey`, `public.tarefa_checklist_pkey`, `public.tarefa_checklist_tarefa_idx`, `public.tarefa_colunas_pkey`, `public.tarefa_colunas_quadro_idx`, `public.tarefa_comentarios_pkey`, `public.tarefa_comentarios_tarefa_idx`, `public.tarefa_config_pkey`, `public.tarefa_eventos_pkey`, `public.tarefa_eventos_tarefa_idx`, `public.tarefa_feriados_data_ativos_idx`, `public.tarefa_feriados_dp_feriado_id_uk`, `public.tarefa_feriados_pkey`, `public.tarefa_feriados_sem_id_uk`, `public.tarefa_inbox_pkey`, `public.tarefa_modelos_aviso_pkey`, `public.tarefa_motivos_cancelamento_pkey`, `public.tarefa_motivos_cancelamento_quadro_id_idx`, `public.tarefa_motivos_cancelamento_uidx`, `public.tarefa_papeis_vagos_aberta_uidx`, `public.tarefa_papeis_vagos_pkey`, `public.tarefa_quadros_pkey`, `public.tarefa_quadros_sistema_idx`, `public.tarefa_quadros_slug_uidx`, `public.tarefa_robo_execucoes_chave_unica_key`, `public.tarefa_robo_execucoes_fila_idx` … (+23)
- **lints** adicionado (5): `policy_auth_fn_not_wrapped:public.acesso_usuario.acesso_usuario_ler_proprio`, `rls_no_policies:public.tarefa_carteira`, `rls_no_policies:public.tarefa_inbox`, `rls_no_policies:public.tarefa_papeis_vagos`, `rls_no_policies:public.tarefa_rodizio_posicao`
- **policies (RLS)** adicionado (27): `public.acesso_papeis.acesso_papeis_ler_proprio`, `public.acesso_usuario.acesso_usuario_ler_proprio`, `public.regras_tarefa.regras_tarefa_ler`, `public.tarefa_anexos.tarefa_anexos_criar`, `public.tarefa_anexos.tarefa_anexos_ler`, `public.tarefa_checklist.tarefa_checklist_criar`, `public.tarefa_checklist.tarefa_checklist_editar`, `public.tarefa_checklist.tarefa_checklist_ler`, `public.tarefa_colunas.tarefa_colunas_ler`, `public.tarefa_comentarios.tarefa_comentarios_criar`, `public.tarefa_comentarios.tarefa_comentarios_ler`, `public.tarefa_config.tarefa_config_ler`, `public.tarefa_eventos.tarefa_eventos_ler`, `public.tarefa_feriados.tarefa_feriados_ler`, `public.tarefa_modelos_aviso.tarefa_modelos_aviso_ler`, `public.tarefa_motivos_cancelamento.tarefa_motivos_cancelamento_ler`, `public.tarefa_quadros.tarefa_quadros_ler`, `public.tarefa_robo_execucoes.tarefa_robo_execucoes_ler`, `public.tarefa_robo_passos.tarefa_robo_passos_ler`, `public.tarefa_robo_versoes.tarefa_robo_versoes_ler`, `public.tarefa_robos.tarefa_robos_ler`, `public.tarefa_times_dp.tarefa_times_dp_ler`, `public.tarefas.tarefas_criar`, `public.tarefas.tarefas_editar`, `public.tarefas.tarefas_ler`, `storage.objects.tarefas_anexos_enviar`, `storage.objects.tarefas_anexos_ler`
- **storage buckets** adicionado (1): `tarefas-anexos`
- **tabelas** adicionado (23): `public.acesso_papeis`, `public.acesso_usuario`, `public.regras_tarefa`, `public.tarefa_anexos`, `public.tarefa_carteira`, `public.tarefa_checklist`, `public.tarefa_colunas`, `public.tarefa_comentarios`, `public.tarefa_config`, `public.tarefa_eventos`, `public.tarefa_feriados`, `public.tarefa_inbox`, `public.tarefa_modelos_aviso`, `public.tarefa_motivos_cancelamento`, `public.tarefa_papeis_vagos`, `public.tarefa_quadros`, `public.tarefa_robo_execucoes`, `public.tarefa_robo_passos`, `public.tarefa_robo_versoes`, `public.tarefa_robos`, `public.tarefa_rodizio_posicao`, `public.tarefa_times_dp`, `public.tarefas`
- **triggers** adicionado (9): `public.tarefa_comentarios.tarefas_robos_disparar_comentario`, `public.tarefa_robos.tarefas_robo_antes_de_gravar`, `public.tarefa_robos.tarefas_robo_guardar_versao`, `public.tarefas.tarefas_antes_de_gravar`, `public.tarefas.tarefas_conferir_checklist`, `public.tarefas.tarefas_conferir_coluna`, `public.tarefas.tarefas_conferir_fechamento`, `public.tarefas.tarefas_registrar_evento`, `public.tarefas.tarefas_robos_disparar`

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

