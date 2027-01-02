# 07 · REGRAS DE NEGÓCIO

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `66a7c12134` · branch `main` · 2027-01-02 10:40 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## A. Regras escritas por humanos (`manual/` — prioridade máxima, nunca sobrescrito)

_Nenhum arquivo em `manual/`. Copie `manual/TEMPLATE-regras-de-negocio.md` para `manual/regras.md` e preencha._

## B. Quem pode ver/alterar o quê (RLS — conforme migrations do repo; schema real em `06`)

| Tabela | Política | Comando | Roles | Modo | USING | WITH CHECK |
|---|---|---|---|---|---|---|
| `clientes` | Users can view own clientes | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `clientes` | Users can insert own clientes | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `clientes` | Users can update own clientes | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `clientes` | Users can delete own clientes | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `fornecedores` | Users can view own fornecedores | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `fornecedores` | Users can insert own fornecedores | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `fornecedores` | Users can update own fornecedores | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `fornecedores` | Users can delete own fornecedores | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `contas_pagar` | Users can view own contas_pagar | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `contas_pagar` | Users can insert own contas_pagar | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `contas_pagar` | Users can update own contas_pagar | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `contas_pagar` | Users can delete own contas_pagar | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `contas_receber` | Users can view own contas_receber | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `contas_receber` | Users can insert own contas_receber | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `contas_receber` | Users can update own contas_receber | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `contas_receber` | Users can delete own contas_receber | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `categorias` | Users can view own categorias | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `categorias` | Users can insert own categorias | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `categorias` | Users can update own categorias | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `categorias` | Users can delete own categorias | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `transacoes_bancarias` | Financeiro+ can manage transacoes | ALL | public | permissive | `public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro']::app_role[])` |  |
| `solicitacoes_aprovacao` | Operacional+ can insert solicitacoes_aprovacao | INSERT | public | permissive |  | `public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role])` |
| `solicitacoes_aprovacao` | Financeiro+ can update solicitacoes_aprovacao | UPDATE | public | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role])` |  |
| `bitrix_sync_logs` | Authenticated users can view sync logs | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `bitrix_field_mappings` | Authenticated users can view field mappings | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `bitrix_oauth_tokens` | Admin can manage oauth tokens | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `push_subscriptions` | Users can view their own push subscriptions | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `push_subscriptions` | Users can create their own push subscriptions | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `push_subscriptions` | Users can update their own push subscriptions | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `push_subscriptions` | Users can delete their own push subscriptions | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `expert_conversations` | Users can view own conversations | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `expert_conversations` | Users can create own conversations | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `expert_conversations` | Users can update own conversations | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `expert_conversations` | Users can delete own conversations | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `expert_messages` | Users can view messages from own conversations | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.expert_conversations WHERE id = expert_messages.conversation_id AND user_id = auth.uid() )` |  |
| `expert_messages` | Users can insert messages to own conversations | INSERT | public | permissive |  | `EXISTS ( SELECT 1 FROM public.expert_conversations WHERE id = expert_messages.conversation_id AND user_id = auth.uid() )` |
| `expert_messages` | Users can update messages in own conversations | UPDATE | public | permissive | `EXISTS ( SELECT 1 FROM public.expert_conversations WHERE id = expert_messages.conversation_id AND user_id = auth.uid() )` |  |
| `bitrix_webhook_events` | Admins can manage webhook events | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `open_finance_consents` | Users can view their own consents | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `open_finance_consents` | Users can create their own consents | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `open_finance_consents` | Users can update their own consents | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `password_reset_requests` | Admins podem ver todas solicitações | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `password_reset_requests` | Admins podem atualizar solicitações | UPDATE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `password_reset_requests` | Admins podem deletar solicitações | DELETE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `allowed_ips` | Usuários podem ver seus próprios IPs | SELECT | public | permissive | `auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role)` |  |
| `allowed_ips` | Admins podem gerenciar IPs | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `login_attempts` | Admins podem ver tentativas de login | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `user_sessions` | Users can view own sessions | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_sessions` | Users can delete own sessions | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `permissions` | Authenticated can view permissions | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `permissions` | Admins can manage permissions | ALL | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `role_permissions` | Authenticated can view role_permissions | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `security_alerts` | Admins can view security alerts | SELECT | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `security_alerts` | Admins can update security alerts | UPDATE | public | permissive | `has_role(auth.uid(), 'admin')` |  |
| `new_device_alerts` | Users can view their own alerts | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `new_device_alerts` | Users can insert their own alerts | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `new_device_alerts` | Users can update their own alerts | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can view their own webauthn credentials | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can insert their own webauthn credentials | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `webauthn_credentials` | Users can update their own webauthn credentials | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can delete their own webauthn credentials | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `allowed_countries` | Admins podem gerenciar países | ALL | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `recomendacoes_metas_ia` | Sistema pode inserir recomendações | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `security_settings` | Admins can insert security settings | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `security_settings` | Admins can delete security settings | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_sessions` | Users can insert own sessions | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_sessions` | Users can update own sessions | UPDATE | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `password_reset_requests` | Qualquer um pode criar solicitação de reset | INSERT | public | permissive |  | `status = 'pendente' AND user_email IS NOT NULL AND length(trim(user_email)) >= 5 AND position('@' in user_email) > 1` |
| `rate_limit_logs` | Admins can update rate limit logs | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `rate_limit_logs` | Admins can delete rate limit logs | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `security_settings` | Admins podem ver configurações | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `security_settings` | Admins podem atualizar configurações | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `historico_relatorios` | Users can view own report history or elevated | SELECT | authenticated | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) OR EXISTS ( SELECT 1 FROM public.relatorios_agendados ra WHERE ra.id = historico_relatorios.relatorio_agendado_id AND ra.created_by = auth.uid() )` |  |
| `historico_relatorios` | Users can insert own report history or elevated | INSERT | authenticated | permissive |  | `public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) OR EXISTS ( SELECT 1 FROM public.relatorios_agendados ra WHERE ra.id = historico_relatorios.relatorio_agendado_id AND ra.created_by = auth.uid() )` |
| `portal_cliente_acessos` | Financeiro e admin podem ver acessos | SELECT | authenticated | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])` |  |
| `relatorios_agendados` | Users can create scheduled reports | INSERT | authenticated | permissive |  | `created_by = auth.uid()` |
| `login_attempts` | Usuários podem registrar próprias tentativas | INSERT | authenticated | permissive |  | `user_email = (SELECT email FROM public.profiles WHERE id = auth.uid())` |
| `portal_cliente_acessos` | Autenticados podem registrar acessos | INSERT | authenticated | permissive |  | `token_id IS NOT NULL AND acao IS NOT NULL AND length(trim(acao)) > 0` |
| `allowed_countries` | Autenticados podem ver allowed_countries | SELECT | authenticated | permissive | `true` |  |
| `transacoes_bancarias` | Financeiro+ podem ver transacoes_bancarias | SELECT | authenticated | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])` |  |
| `conciliacoes_parciais` | Financeiro+ podem ver conciliacoes_parciais | SELECT | authenticated | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])` |  |
| `conciliacoes_parciais` | Financeiro+ podem inserir conciliacoes_parciais | INSERT | authenticated | permissive |  | `public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])` |
| `solicitacoes_aprovacao` | Solicitações visíveis ao solicitante ou financeiro+ | SELECT | authenticated | permissive | `solicitado_por = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])` |  |
| `security_alerts` | Admin pode inserir security_alerts | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `feedback_conciliacao_ia` | Usuário vê próprio feedback | SELECT | authenticated | permissive | `created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])` |  |
| `feedback_conciliacao_ia` | Financeiro+ podem inserir feedback | INSERT | authenticated | permissive |  | `public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])` |
| `asaas_payments` | Service role full access asaas_payments | ALL | service_role | permissive | `true` | `true` |
| `asaas_customers` | Service role full access asaas_customers | ALL | service_role | permissive | `true` | `true` |
| `bling_tokens` | Admins can manage bling tokens | ALL | authenticated | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role])` | `public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role])` |
| `bling_sync_logs` | Admins and financeiro can view bling sync logs | SELECT | authenticated | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role])` |  |
| `bling_sync_logs` | Admins and financeiro can insert bling sync logs | INSERT | authenticated | permissive |  | `public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role])` |
| `bling_webhook_events` | Admins can view bling webhook events | SELECT | authenticated | permissive | `public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role])` |  |
| `formas_pagamento` | Auth users can read formas_pagamento | SELECT | authenticated | permissive | `true` |  |
| `categorias` | Auth users can read categorias | SELECT | authenticated | permissive | `auth.uid() IS NOT NULL` |  |
| `pix_templates` | Authenticated users can insert pix_templates | INSERT | authenticated | permissive |  | `auth.uid() = created_by` |
| `webhooks_log` | Admin financeiro can read webhooks_log | SELECT | authenticated | permissive | `has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role])` |  |
| `benchmarks_setoriais` | Benchmarks visíveis para autenticados | SELECT | authenticated | permissive | `true` |  |
| `benchmarks_setoriais` | Admins gerenciam benchmarks | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `rate_limit_logs` | Authenticated users can insert rate limit logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `storage.objects` | Service role can insert tax reports | INSERT | service_role | permissive |  | `bucket_id = 'relatorios-tributarios'` |
| `edge_function_logs` | Admins podem visualizar logs de edge functions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `edge_function_logs` | Service role pode inserir logs | INSERT | service_role | permissive |  | `true` |
| `cnpja_cache` | Admins podem ver cache CNPJá | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `convites_contador` | Usuario cria proprio convite | INSERT | authenticated | permissive |  | `created_by = auth.uid()` |
| `verificacoes_conformidade` | Service role pode inserir verificacoes | INSERT | service_role | permissive |  | `true` |
| `verificacoes_conformidade` | Service role pode atualizar verificacoes | UPDATE | service_role | permissive | `true` | `true` |
| `push_subscriptions` | Usuários veem suas subscriptions | SELECT | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `push_subscriptions` | Usuários criam suas subscriptions | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `push_subscriptions` | Usuários atualizam suas subscriptions | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `push_subscriptions` | Usuários deletam suas subscriptions | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `notas_fiscais_ocr` | Usuários autenticados criam NFs OCR | INSERT | authenticated | permissive |  | `auth.uid() = criado_por` |
| `resumos_executivos_semanais` | Service role gerencia resumos executivos | ALL | service_role | permissive | `true` | `true` |
| `storage.objects` | Usuários autenticados fazem upload de NFs | INSERT | authenticated | permissive |  | `bucket_id = 'notas-fiscais-upload' AND auth.uid()::text = (storage.foldername(name))[1]` |
| `solicitacoes_lgpd` | Usuários criam suas próprias solicitações | INSERT | authenticated | permissive |  | `user_id = auth.uid()` |
| `user_onboarding_progress` | Usuário vê seu próprio progresso | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `user_onboarding_progress` | Usuário insere seu próprio progresso | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_onboarding_progress` | Usuário atualiza seu próprio progresso | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `slo_metrics_diarias` | Apenas admins visualizam SLO | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `slo_metrics_diarias` | Service role gerencia SLO | ALL | service_role | permissive | `true` | `true` |
| `sso_role_mappings` | Admins gerenciam role mappings | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `evidencias_pacotes` | Admins veem pacotes de evidências | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `evidencias_pacotes` | Admins inserem pacotes de evidências | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `user_anomalia_preferences` | users select own anomalia prefs | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `user_anomalia_preferences` | users insert own anomalia prefs | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_anomalia_preferences` | users update own anomalia prefs | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `user_anomalia_preferences` | users delete own anomalia prefs | DELETE | authenticated | permissive | `auth.uid() = user_id` |  |
| `sso_sandbox_runs` | Admins read sandbox runs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `sso_sandbox_runs` | Admins insert sandbox runs | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') AND auth.uid() = created_by` |
| `sso_sandbox_runs` | Admins delete sandbox runs | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `saved_filters` | saved_filters_insert | INSERT | public | permissive |  | `auth.uid() = user_id AND (created_by IS NULL OR created_by = auth.uid()) AND ( is_shared = false OR ( empresa_id IS NOT NULL AND EXISTS ( SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid() AND ue.empresa_id = saved_filters.empresa_id AND ue.ativo = true ) ) )` |
| `saved_filters` | saved_filters_update | UPDATE | public | permissive | `auth.uid() = COALESCE(created_by, user_id)` | `auth.uid() = COALESCE(created_by, user_id)` |
| `saved_filters` | saved_filters_delete | DELETE | public | permissive | `auth.uid() = COALESCE(created_by, user_id)` |  |
| `saved_filter_subscriptions` | users select own subscriptions | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `saved_filter_subscriptions` | users insert own subscriptions | INSERT | public | permissive |  | `auth.uid() = user_id AND public.can_access_saved_filter(saved_filter_id, auth.uid())` |
| `saved_filter_subscriptions` | users update own subscriptions | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id AND public.can_access_saved_filter(saved_filter_id, auth.uid())` |
| `saved_filter_subscriptions` | users delete own subscriptions | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `anomalia_detection_runs` | Admins podem visualizar execuções de detecção | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `anomalia_detection_runs` | Admins podem criar execuções de detecção | INSERT | public | permissive |  | `has_role(auth.uid(), 'admin'::app_role)` |
| `anomalia_detection_runs` | Admins podem atualizar execuções de detecção | UPDATE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `user_active_filters` | own active filters select | SELECT | public | permissive | `user_id = auth.uid()` |  |
| `user_active_filters` | own active filters insert | INSERT | public | permissive |  | `user_id = auth.uid()` |
| `user_active_filters` | own active filters update | UPDATE | public | permissive | `user_id = auth.uid()` | `user_id = auth.uid()` |
| `user_active_filters` | own active filters delete | DELETE | public | permissive | `user_id = auth.uid()` |  |
| `scim_setup_checklist` | Admins can view scim checklist | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `scim_setup_checklist` | Admins can insert scim checklist | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') AND user_id = auth.uid()` |
| `scim_setup_checklist` | Admins can update scim checklist | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `scim_setup_checklist` | Admins can delete scim checklist | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `sso_user_groups` | Users view own SSO groups | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `sso_user_groups` | Admins view all SSO groups | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `sso_user_groups` | Admins manage SSO groups | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` | `has_role(auth.uid(), 'admin'::app_role)` |
| `anomalia_toast_eventos` | Users view own toast eventos | SELECT | authenticated | permissive | `user_id = auth.uid() OR public.has_role(auth.uid(), 'admin')` |  |
| `anomalia_toast_eventos` | Users insert own toast eventos | INSERT | authenticated | permissive |  | `user_id = auth.uid()` |
| `anomalia_toast_eventos` | Users delete own toast eventos | DELETE | authenticated | permissive | `user_id = auth.uid() OR public.has_role(auth.uid(), 'admin')` |  |
| `notification_history` | Usuários veem seu próprio histórico | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `notification_history` | Usuários marcam seu próprio histórico como lido | UPDATE | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `notification_history` | Sistema insere via service role | INSERT | authenticated | permissive |  | `false` |
| `user_demonstrativo_preferences` | Users can view their own demonstrativo preferences | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `user_demonstrativo_preferences` | Users can insert their own demonstrativo preferences | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `user_demonstrativo_preferences` | Users can update their own demonstrativo preferences | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `execucoes_regua_cobranca` | Users can view their billing executions | SELECT | public | permissive | `true` |  |
| `logs_baixa_automatica` | Users can view their write-off logs | SELECT | public | permissive | `true` |  |
| `user_filter_presets` | Users can manage their own filter presets | ALL | public | permissive | `auth.uid() = user_id` |  |
| `logs_conciliacao_retroativa` | Users can view logs | SELECT | public | permissive | `true` |  |
| `logs_conciliacao_retroativa` | Users can insert logs | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `divergencias_conciliacao` | Users can view divergencias | SELECT | public | permissive | `true` |  |
| `divergencias_conciliacao` | Users can update divergencias | UPDATE | public | permissive | `true` |  |
| `elisao_regras_creditos` | Everyone can view tax rules | SELECT | public | permissive | `true` |  |
| `elisao_alertas` | Users can view alerts for their companies | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE empresa_id = elisao_alertas.empresa_id AND user_id = auth.uid() )` |  |
| `regua_cobranca_status` | Usuários podem ver status da régua de sua empresa | SELECT | public | permissive | `auth.uid() IN (SELECT user_id FROM public.user_empresas WHERE empresa_id = regua_cobranca_status.empresa_id)` |  |
| `asaas_sync_queue` | Permitir leitura da fila para autenticados | SELECT | authenticated | permissive | `true` |  |
| `configuracoes_duplicidade` | Empresas podem gerenciar suas configuracoes de duplicidade | ALL | public | permissive | `empresa_id IN (SELECT id FROM public.empresas WHERE ativo = true)` |  |
| `regras_roteamento_financeiro` | Users can view their company routing rules | SELECT | public | permissive | `EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = empresa_id)` |  |
| `regras_roteamento_financeiro` | Users can manage their company routing rules | ALL | public | permissive | `EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = empresa_id)` |  |
| `historico_cobrancas_boletos` | Users can view boleto history | SELECT | public | permissive | `EXISTS (SELECT 1 FROM public.boletos b JOIN public.empresas e ON b.empresa_id = e.id WHERE b.id = boleto_id)` |  |
| `regras_conciliacao` | Users can view their company's rules | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_empresas.empresa_id = regras_conciliacao.empresa_id AND user_empresas.user_id = auth.uid() )` |  |
| `regras_conciliacao` | Users can insert rules for their company | INSERT | public | permissive |  | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_empresas.empresa_id = empresa_id AND user_empresas.user_id = auth.uid() )` |
| `regras_conciliacao` | Users can update rules for their company | UPDATE | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_empresas.empresa_id = regras_conciliacao.empresa_id AND user_empresas.user_id = auth.uid() )` |  |
| `regras_conciliacao` | Users can delete rules for their company | DELETE | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_empresas.empresa_id = regras_conciliacao.empresa_id AND user_empresas.user_id = auth.uid() )` |  |
| `budgets` | Users can view budgets of their companies | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = budgets.company_id ) OR user_id = auth.uid()` |  |
| `budgets` | Users can insert budgets | INSERT | public | permissive |  | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = budgets.company_id ) OR user_id = auth.uid()` |
| `budgets` | Users can update budgets | UPDATE | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = budgets.company_id ) OR user_id = auth.uid()` |  |
| `budgets` | Users can delete budgets | DELETE | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = budgets.company_id ) OR user_id = auth.uid()` |  |
| `budgets` | Users can view their company budgets | SELECT | public | permissive | `company_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid())` |  |
| `budgets` | Users can insert company budgets | INSERT | public | permissive |  | `company_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid())` |
| `budgets` | Users can update company budgets | UPDATE | public | permissive | `company_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid())` |  |
| `budgets` | Users can delete company budgets | DELETE | public | permissive | `company_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid())` |  |
| `api_keys` | Users can view their own company api keys | SELECT | public | permissive | `auth.uid() IN ( SELECT user_id FROM public.user_empresas WHERE empresa_id = public.api_keys.empresa_id )` |  |
| `api_keys` | Admins can manage api keys | ALL | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = public.api_keys.empresa_id AND role = 'admin' )` |  |
| `planos_acao` | Users can manage their own action plans | ALL | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `kpis_operacionais` | Users can manage their own operational KPIs | ALL | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `pedidos_compra` | Users can view their own purchase orders | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `pedidos_compra` | Users can create their own purchase orders | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `pedidos_compra` | Users can update their own purchase orders | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `pedidos_compra` | Users can delete their own purchase orders | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `itens_pedido_compra` | Users can view items of their purchase orders | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.pedidos_compra WHERE pedidos_compra.id = itens_pedido_compra.pedido_id AND pedidos_compra.user_id = auth.uid() )` |  |
| `itens_pedido_compra` | Users can insert items to their purchase orders | INSERT | public | permissive |  | `EXISTS ( SELECT 1 FROM public.pedidos_compra WHERE pedidos_compra.id = itens_pedido_compra.pedido_id AND pedidos_compra.user_id = auth.uid() )` |
| `whatsapp_conversas` | Usuários podem ver conversas de seus clientes | SELECT | public | permissive | `true` |  |
| `whatsapp_conversas` | Usuários podem inserir mensagens | INSERT | public | permissive |  | `true` |
| `fluxos_aprovacao_niveis` | Users can view their own workflow levels | SELECT | public | permissive | `auth.uid() = empresa_id` |  |
| `fluxos_aprovacao_niveis` | Admins can manage workflow levels | ALL | public | permissive | `auth.uid() = empresa_id` |  |
| `aprovacao_comentarios` | Users can view comments on their requests or if they are approvers | SELECT | public | permissive | `true` |  |
| `aprovacao_comentarios` | Users can post comments | INSERT | public | permissive |  | `auth.uid() = usuario_id` |
| `glossario_tributario` | Anyone can view glossary | SELECT | public | permissive | `true` |  |
| `tax_audit_trail` | Users can view audit trail of their companies | SELECT | public | permissive | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_empresas.empresa_id = tax_audit_trail.empresa_id AND user_empresas.user_id = auth.uid() )` |  |
| `tax_audit_trail` | Users can insert audit trail entries | INSERT | public | permissive |  | `EXISTS ( SELECT 1 FROM public.user_empresas WHERE user_empresas.empresa_id = tax_audit_trail.empresa_id AND user_empresas.user_id = auth.uid() )` |
| `divergencias_conciliacao` | Users can view discrepancies | SELECT | authenticated | permissive | `true` |  |
| `regras_conciliacao` | Users can view rules | SELECT | authenticated | permissive | `true` |  |
| `configuracoes_duplicidade` | config_dup_auth_select | SELECT | authenticated | permissive | `true` |  |
| `divergencias_conciliacao` | Users can manage their own divergencias | ALL | authenticated | permissive | `true` | `true` |
| `feedback_conciliacao_ia` | Users can manage their own feedback_ia | ALL | authenticated | permissive | `true` | `true` |
| `regras_conciliacao` | Users can manage their own regras_conciliacao | ALL | authenticated | permissive | `true` | `true` |
| `configuracoes_duplicidade` | Users can manage their own configuracoes_duplicidade | ALL | authenticated | permissive | `true` | `true` |
| `contratos` | Users can manage their own contratos | ALL | authenticated | permissive | `true` | `true` |
| `metas_financeiras` | Users can manage their own metas | ALL | authenticated | permissive | `true` | `true` |
| `partidas_contabeis` | Users can manage their own partidas | ALL | authenticated | permissive | `true` | `true` |
| `bloqueios_duplicidade` | Users can manage their own bloqueios | ALL | authenticated | permissive | `true` | `true` |
| `plano_contas` | Users can manage their own plano_contas | ALL | authenticated | permissive | `true` | `true` |
| `transferencias` | Users can manage their own transferencias | ALL | authenticated | permissive | `true` | `true` |
| `bitrix_webhook_events` | Users can manage their own bitrix_events | ALL | authenticated | permissive | `true` | `true` |
| `regimes_tributarios` | Users can manage their own regimes | ALL | authenticated | permissive | `true` | `true` |
| `allowed_countries` | Users can manage allowed_countries | ALL | authenticated | permissive | `true` | `true` |
| `vendedores` | Users can manage their own vendedores | ALL | authenticated | permissive | `true` | `true` |
| `acoes_recomendadas` | Users can manage acoes_recomendadas | ALL | authenticated | permissive | `true` | `true` |
| `parcelas_acordo` | Users can manage parcelas_acordo | ALL | authenticated | permissive | `true` | `true` |
| `alertas_tributarios` | Users can manage their own tax alerts | ALL | authenticated | permissive | `true` | `true` |
| `dispositivos_conhecidos` | Users can manage their own devices | ALL | authenticated | permissive | `true` | `true` |
| `retencoes_fonte` | Users can manage their own retencoes | ALL | authenticated | permissive | `true` | `true` |
| `regras_roteamento_financeiro` | Empresa access for routing | ALL | public | permissive | `true` |  |
| `formas_pagamento` | Empresa access for payment methods | ALL | public | permissive | `true` |  |
| `regras_duplicidade` | Empresa access for duplicate rules | ALL | public | permissive | `true` |  |
| `faturamento_mensal` | Empresa access for faturamento | ALL | public | permissive | `true` |  |
| `folha_pagamento` | Empresa access for folha | ALL | public | permissive | `true` |  |
| `apuracoes_irpj_csll` | Empresa access for apuracoes | ALL | public | permissive | `true` |  |
| `vendedores` | Vendedores visualizáveis por todos da empresa | SELECT | public | permissive | `true` |  |
| `whatsapp_conversas` | Permitir acesso total whatsapp_conversas | ALL | public | permissive | `true` | `true` |
| `historico_cobranca_whatsapp` | Permitir acesso total historico_cobranca_whatsapp | ALL | public | permissive | `true` | `true` |
| `resumos_executivos_semanais` | Permitir acesso total resumos_executivos_semanais | ALL | public | permissive | `true` | `true` |
| `metas_financeiras` | Users can view metas | SELECT | public | permissive | `true` |  |
| `aprovacao_comentarios` | Users can view comments on requests they can see | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `storage.objects` | nfe_xml_service_write | INSERT | service_role | permissive |  | `bucket_id = 'nfe-xml'` |
| `storage.objects` | nfe_xml_service_update | UPDATE | service_role | permissive | `bucket_id = 'nfe-xml'` |  |
| `storage.objects` | nfe_xml_service_delete | DELETE | service_role | permissive | `bucket_id = 'nfe-xml'` |  |
| `storage.objects` | nfe_cert_service_all | ALL | service_role | permissive | `bucket_id = 'nfe-certificados'` | `bucket_id = 'nfe-certificados'` |
| `alertas` | alertas_owner_insert | INSERT | authenticated | permissive |  | `((( SELECT auth.uid() AS uid) = user_id) AND ((empresa_id IS NULL) OR public.empresa_acessivel(empresa_id)))` |
| `alertas` | alertas_owner_update | UPDATE | authenticated | permissive | `(( SELECT auth.uid() AS uid) = user_id)` | `((( SELECT auth.uid() AS uid) = user_id) AND ((empresa_id IS NULL) OR public.empresa_acessivel(empresa_id)))` |
| `alerts_sent` | alerts_sent_tenant_delete | DELETE | authenticated | permissive | `((EXISTS ( SELECT 1 FROM public.alerts a WHERE ((a.id = alerts_sent.alert_id) AND public.empresa_membro_ativo(a.empresa_id)))) AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)))` |  |
| `alerts_sent` | alerts_sent_tenant_insert | INSERT | authenticated | permissive |  | `(EXISTS ( SELECT 1 FROM public.alerts a WHERE ((a.id = alerts_sent.alert_id) AND public.empresa_membro_ativo(a.empresa_id))))` |
| `alerts_sent` | alerts_sent_tenant_select | SELECT | authenticated | permissive | `(EXISTS ( SELECT 1 FROM public.alerts a WHERE ((a.id = alerts_sent.alert_id) AND public.empresa_membro_ativo(a.empresa_id))))` |  |
| `alerts_sent` | alerts_sent_tenant_update | UPDATE | authenticated | permissive | `(EXISTS ( SELECT 1 FROM public.alerts a WHERE ((a.id = alerts_sent.alert_id) AND public.empresa_membro_ativo(a.empresa_id))))` | `(EXISTS ( SELECT 1 FROM public.alerts a WHERE ((a.id = alerts_sent.alert_id) AND public.empresa_membro_ativo(a.empresa_id))))` |
| `aliquotas_interestaduais` | aliq_inter_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `aliquotas_internas_uf` | aliq_internas_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `aliquotas_iss_municipal` | aliq_iss_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `allowed_countries` | Public read | SELECT | authenticated | permissive | `true` |  |
| `asaas_credit_risk_analysis` | credit_risk_select | SELECT | authenticated | permissive | `(EXISTS ( SELECT 1 FROM public.clientes c WHERE ((c.id = asaas_credit_risk_analysis.cliente_id) AND public.empresa_acessivel(c.empresa_id))))` |  |
| `benchmarks_setoriais` | benchmarks_select | SELECT | authenticated | permissive | `true` |  |
| `beneficios_fiscais` | beneficios_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `bitrix24_activities` | bitrix24_activities_tenant_delete | DELETE | authenticated | permissive | `((EXISTS ( SELECT 1 FROM public.lalamove_orders o WHERE ((o.id = bitrix24_activities.order_id) AND public.empresa_membro_ativo(o.empresa_id)))) AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)))` |  |
| `bitrix24_activities` | bitrix24_activities_tenant_insert | INSERT | authenticated | permissive |  | `(EXISTS ( SELECT 1 FROM public.lalamove_orders o WHERE ((o.id = bitrix24_activities.order_id) AND public.empresa_membro_ativo(o.empresa_id))))` |
| `bitrix24_activities` | bitrix24_activities_tenant_select | SELECT | authenticated | permissive | `(EXISTS ( SELECT 1 FROM public.lalamove_orders o WHERE ((o.id = bitrix24_activities.order_id) AND public.empresa_membro_ativo(o.empresa_id))))` |  |
| `bitrix24_activities` | bitrix24_activities_tenant_update | UPDATE | authenticated | permissive | `(EXISTS ( SELECT 1 FROM public.lalamove_orders o WHERE ((o.id = bitrix24_activities.order_id) AND public.empresa_membro_ativo(o.empresa_id))))` | `(EXISTS ( SELECT 1 FROM public.lalamove_orders o WHERE ((o.id = bitrix24_activities.order_id) AND public.empresa_membro_ativo(o.empresa_id))))` |
| `bitrix_oauth_tokens` | bitrix_oauth_tokens_service_role_only | ALL | service_role | permissive | `true` | `true` |
| `bling_tokens` | bling_tokens_service_role_only | ALL | service_role | permissive | `true` | `true` |
| `ci_security_gate_events` | Service role manages CI security gate events | ALL | service_role | permissive | `true` | `true` |
| `cnaes` | cnaes_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `cnpja_cache` | cnpja_cache_service_role_only | ALL | service_role | permissive | `true` | `true` |
| `elisao_alertas` | elisao_alertas_acesso | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` | `public.empresa_acessivel(empresa_id)` |
| `elisao_creditos_auditoria` | creditos_auditoria_insert | INSERT | authenticated | permissive |  | `public.empresa_acessivel(empresa_id)` |
| `elisao_creditos_auditoria` | creditos_auditoria_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `elisao_regras_creditos` | regras_creditos_leitura | SELECT | authenticated | permissive | `true` |  |
| `elisao_simulacoes_regime` | elisao_sim_regime_acesso | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` | `public.empresa_acessivel(empresa_id)` |
| `elisao_tarefas_acionaveis` | tarefas_elisao_acesso | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` | `public.empresa_acessivel(empresa_id)` |
| `estrategias_elisao` | estrategias_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `eventos_contabilizacao_log` | eventos_contab_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `execucoes_regua_cobranca` | execucoes_regua_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `faixas_simples_nacional` | faixas_simples_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `fechamentos_tributarios` | fechamentos_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `glossario_tributario` | glossario_leitura | SELECT | authenticated | permissive | `ativo` |  |
| `integration_secrets` | integration_secrets_no_client_access | ALL | authenticated, anon | restrictive | `false` | `false` |
| `integrity_alerts` | integrity_alerts_service_all | ALL | service_role | permissive | `true` | `true` |
| `itens_lista_iss` | itens_iss_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `ncms` | ncms_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `operacoes_icms` | operacoes_icms_acesso | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` | `public.empresa_acessivel(empresa_id)` |
| `projecoes_reforma` | projecoes_reforma_acesso | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` | `public.empresa_acessivel(empresa_id)` |
| `protocolos_st` | protocolos_st_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `protocolos_st_ncms` | protocolos_st_ncms_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `protocolos_st_ufs` | protocolos_st_ufs_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `regime_decision_cache` | regime_cache_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `regras_contabilizacao_automatica` | regras_contab_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `simulacoes` | simulacoes_acesso | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` | `public.empresa_acessivel(empresa_id)` |
| `solicitacoes_lgpd` | lgpd_owner_insert | INSERT | authenticated | permissive |  | `((user_id = ( SELECT auth.uid() AS uid)) AND ((empresa_id IS NULL) OR public.empresa_acessivel(empresa_id)))` |
| `solicitacoes_lgpd` | lgpd_scoped_select | SELECT | authenticated | permissive | `((user_id = ( SELECT auth.uid() AS uid)) OR (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) AND (empresa_id IS NOT NULL) AND public.empresa_membro_ativo(empresa_id)))` |  |
| `solicitacoes_lgpd` | lgpd_scoped_update | UPDATE | authenticated | permissive | `(public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) AND (empresa_id IS NOT NULL) AND public.empresa_membro_ativo(empresa_id))` | `(public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) AND (empresa_id IS NOT NULL) AND public.empresa_membro_ativo(empresa_id))` |
| `sped_contabil_arquivos` | sped_arquivos_insert | INSERT | authenticated | permissive |  | `public.empresa_acessivel(empresa_id)` |
| `sped_contabil_arquivos` | sped_arquivos_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `ufs` | ufs_select_authenticated | SELECT | authenticated | permissive | `true` |  |
| `acoes_recomendadas` | Empresa-based access | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `acordos_parcelamento` | Empresa-based access | ALL | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| `alertas` | alertas_owner_delete | DELETE | authenticated | permissive | `(( SELECT (SELECT auth.uid()) AS uid) = user_id)` |  |
| `alertas` | alertas_owner_select | SELECT | authenticated | permissive | `(( SELECT (SELECT auth.uid()) AS uid) = user_id)` |  |
| `alertas_preditivos` | alertas_preditivos_empresa_select | SELECT | authenticated | permissive | `public.empresa_acessivel(empresa_id)` |  |
| … +621 linhas — lista completa em `context.json` | | | | | | |

## C. Restrições de dados (obrigatório / único / default / CHECK / FK / calculada)

| Tabela | Coluna | Regra |
|---|---|---|
| `clientes` | `id` | PK; default uuid_generate_v4() |
| `clientes` | `cpf_cnpj` | único |
| `clientes` | `tipo` | default 'PF' |
| `clientes` | `user_id` | FK → users.id ON DELETE CASCADE |
| `clientes` | `created_at` | default NOW() |
| `clientes` | `updated_at` | default NOW() |
| `clientes` | `limite_credito` | default 0 |
| `clientes` | `ativo` | default true |
| `clientes` | `empresa_id` | obrigatório; FK → empresas.id ON DELETE CASCADE |
| `clientes` | `(tabela)` | constraint clientes_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['PF'::character varying, 'PJ'::character varying])::text[]))) NOT VALID |
| `clientes` | `(tabela)` | constraint fk_clientes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE |
| `fornecedores` | `id` | PK; default uuid_generate_v4() |
| `fornecedores` | `razao_social` | obrigatório |
| `fornecedores` | `cnpj` | único |
| `fornecedores` | `user_id` | FK → users.id ON DELETE CASCADE |
| `fornecedores` | `created_at` | default NOW() |
| `fornecedores` | `updated_at` | default NOW() |
| `fornecedores` | `ativo` | default true |
| `fornecedores` | `empresa_id` | FK → empresas.id |
| `contas_pagar` | `id` | PK; default uuid_generate_v4() |
| `contas_pagar` | `descricao` | obrigatório |
| `contas_pagar` | `valor` | obrigatório |
| `contas_pagar` | `data_vencimento` | obrigatório |
| `contas_pagar` | `status` | default 'pendente' |
| `contas_pagar` | `fornecedor_id` | FK → fornecedores.id ON DELETE SET NULL |
| `contas_pagar` | `user_id` | FK → users.id ON DELETE CASCADE |
| `contas_pagar` | `created_at` | default NOW() |
| `contas_pagar` | `updated_at` | default NOW() |
| `contas_pagar` | `empresa_id` | obrigatório; FK → empresas.id ON DELETE CASCADE |
| `contas_pagar` | `categoria_id` | FK → categorias.id ON DELETE SET NULL |
| `contas_pagar` | `juros` | default 0 |
| `contas_pagar` | `multa` | default 0 |
| `contas_pagar` | `desconto` | default 0 |
| `contas_pagar` | `recorrente` | default false |
| `contas_pagar` | `metadata` | default '{}'::jsonb |
| `contas_pagar` | `aprovado_por` | FK → users.id |
| `contas_pagar` | `transacao_conciliada_id` | FK → transacoes_bancarias.id ON DELETE SET NULL |
| `contas_pagar` | `tags` | default '{}'::text[] |
| `contas_pagar` | `avaliar_regras_duplicidade_pagar` | obrigatório |
| `contas_pagar` | `o_campos` | obrigatório |
| `contas_pagar` | `o_conflito_id` | obrigatório |
| `contas_pagar` | `o_origem` | obrigatório |
| `contas_pagar` | `o_tempo_minutos` | obrigatório |
| `contas_pagar` | `(tabela)` | constraint contas_pagar_plano_conta_id_fkey FOREIGN KEY (plano_conta_id) REFERENCES public.plano_contas(id) |
| `contas_pagar` | `(tabela)` | constraint contas_pagar_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE |
| `contas_pagar` | `(tabela)` | constraint contas_pagar_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE SET NULL |
| `contas_pagar` | `(tabela)` | constraint contas_pagar_valor_check CHECK ((valor >= (0)::numeric)) NOT VALID |
| `contas_pagar` | `(tabela)` | constraint chk_contas_pagar_status CHECK ((status)::text = ANY (ARRAY['pendente','pago','vencido','cancelado','parcial']::text[])) NOT VALID |
| `contas_pagar` | `(tabela)` | constraint fk_contas_pagar_transacao_conciliada FOREIGN KEY (transacao_conciliada_id) REFERENCES public.transacoes_bancarias(id) ON DELETE SET NULL |
| `contas_receber` | `id` | PK; default uuid_generate_v4() |
| `contas_receber` | `descricao` | obrigatório |
| `contas_receber` | `valor` | obrigatório |
| `contas_receber` | `data_vencimento` | obrigatório |
| `contas_receber` | `status` | default 'pendente' |
| `contas_receber` | `cliente_id` | FK → clientes.id ON DELETE SET NULL |
| `contas_receber` | `user_id` | FK → users.id ON DELETE CASCADE |
| `contas_receber` | `created_at` | default NOW() |
| `contas_receber` | `updated_at` | default NOW() |
| `contas_receber` | `empresa_id` | obrigatório; FK → empresas.id ON DELETE CASCADE |
| `contas_receber` | `categoria_id` | FK → categorias.id ON DELETE SET NULL |
| `contas_receber` | `juros` | default 0 |
| `contas_receber` | `multa` | default 0 |
| `contas_receber` | `desconto` | default 0 |
| `contas_receber` | `recorrente` | default false |
| `contas_receber` | `metadata` | default '{}'::jsonb |
| `contas_receber` | `valor_desconto` | default 0 |
| `contas_receber` | `data_emissao` | default CURRENT_DATE |
| `contas_receber` | `transacao_conciliada_id` | FK → transacoes_bancarias.id ON DELETE SET NULL |
| `contas_receber` | `vendedor_id` | FK → vendedores.id ON DELETE SET NULL |
| `contas_receber` | `(tabela)` | constraint contas_receber_plano_conta_id_fkey FOREIGN KEY (plano_conta_id) REFERENCES public.plano_contas(id) |
| `contas_receber` | `(tabela)` | constraint contas_receber_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE |
| `contas_receber` | `(tabela)` | constraint contas_receber_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE SET NULL |
| `contas_receber` | `(tabela)` | constraint contas_receber_valor_check CHECK ((valor >= (0)::numeric)) NOT VALID |
| `contas_receber` | `(tabela)` | constraint contas_receber_frequencia_recorrencia_check CHECK (frequencia_recorrencia IS NULL OR frequencia_recorrencia IN ('semanal','quinzenal','mensal','bimestral','trimestral','semestral','anual')) |
| `contas_receber` | `(tabela)` | constraint contas_receber_status_check CHECK (status IN ('pendente', 'pago', 'vencido', 'cancelado', 'parcial', 'em_acordo')) NOT VALID |
| `contas_receber` | `(tabela)` | constraint fk_contas_receber_transacao_conciliada FOREIGN KEY (transacao_conciliada_id) REFERENCES public.transacoes_bancarias(id) ON DELETE SET NULL |
| `contas_receber` | `(tabela)` | constraint fk_contas_receber_vendedor FOREIGN KEY (vendedor_id) REFERENCES public.vendedores(id) ON DELETE SET NULL |
| `categorias` | `id` | PK; default gen_random_uuid() |
| `categorias` | `nome` | obrigatório |
| `categorias` | `tipo` | obrigatório |
| `categorias` | `ativo` | default true |
| `categorias` | `empresa_id` | FK → empresas.id |
| `categorias` | `created_at` | default now() |
| `categorias` | `updated_at` | default now() |
| `categorias` | `plano_conta_id` | FK → plano_contas.id |
| `categorias` | `(tabela)` | constraint categorias_plano_conta_id_fkey FOREIGN KEY (plano_conta_id) REFERENCES public.plano_contas(id) |
| `categorias` | `(tabela)` | constraint categorias_tipo_check CHECK ((tipo = ANY (ARRAY['receita'::text, 'despesa'::text]))) NOT VALID |
| `saved_filters` | `id` | PK; default gen_random_uuid() |
| `saved_filters` | `user_id` | obrigatório |
| `saved_filters` | `entity_type` | obrigatório |
| `saved_filters` | `name` | obrigatório |
| `saved_filters` | `filters` | default '{}'::jsonb |
| `saved_filters` | `is_default` | default false |
| `saved_filters` | `is_shared` | default false |
| `saved_filters` | `shared_with_roles` | default '{}'::text[] |
| `saved_filters` | `created_at` | default now() |
| `saved_filters` | `updated_at` | default now() |
| `saved_filters` | `(tabela)` | constraint saved_filters_unique UNIQUE (user_id, entity_type, name) |
| `saved_filters` | `(tabela)` | constraint saved_filters_shared_requires_empresa CHECK (((NOT is_shared) OR (empresa_id IS NOT NULL))) NOT VALID |
| `profiles` | `id` | PK; FK → users.id ON DELETE CASCADE |
| `profiles` | `role` | default 'visualizador' |
| `profiles` | `created_at` | default timezone('utc'::text |
| `profiles` | `updated_at` | default timezone('utc'::text |
| `profiles` | `(tabela)` | constraint _t_recusa CHECK (email <> 'falha@teste.invalid') NOT VALID |
| `user_roles` | `id` | default gen_random_uuid() |
| `user_roles` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `user_roles` | `role` | default 'visualizador'::public.app_role |
| `user_roles` | `assigned_at` | default now() |
| `user_roles` | `is_active` | default true |
| `user_roles` | `created_at` | default now() |
| `user_roles` | `(tabela)` | CONSTRAINT user_roles_pkey PRIMARY KEY (id) |
| `user_roles` | `(tabela)` | constraint user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE |
| `user_roles` | `(tabela)` | constraint chk_user_roles_papel_canonico CHECK (role IN ('admin','financeiro','operacional','visualizador','contador')) NOT VALID |
| `empresas` | `id` | PK; default gen_random_uuid() |
| `empresas` | `user_id` | default auth.uid() |
| `empresas` | `razao_social` | obrigatório |
| `empresas` | `ativo` | default true |
| `empresas` | `created_at` | default now() |
| `empresas` | `sigla` | default 'EMP' |
| `empresas` | `cor_hex` | default 'chart-1' |
| `empresas` | `is_padrao` | default false |
| `empresas` | `(tabela)` | constraint empresas_aliquota_rat_range CHECK (((aliquota_rat IS NULL) OR ((aliquota_rat >= (0)::numeric) AND (aliquota_rat <= 0.06)))) NOT VALID |
| `empresas` | `(tabela)` | constraint empresas_aliquota_terceiros_range CHECK (((aliquota_terceiros IS NULL) OR ((aliquota_terceiros >= (0)::numeric) AND (aliquota_terceiros <= 0.08)))) NOT VALID |
| `empresas` | `(tabela)` | constraint empresas_cnae_principal_formato CHECK (((cnae_principal IS NULL) OR ((length(regexp_replace(cnae_principal, '\D'::text, ''::text, 'g'::text)) >= 2) AND (length(regexp_replace(cnae_principal, '\D'::text, ''::text, 'g'::text)) <= 7)))) NOT VALID |
| `empresas` | `(tabela)` | constraint empresas_regime_tributario_check CHECK (((regime_tributario IS NULL) OR (regime_tributario = ANY (ARRAY['mei'::text, 'simples_nacional'::text, 'lucro_presumido'::text, 'lucro_real'::text, 'arbitrado'::text])))) NOT VALID |
| `empresas` | `(tabela)` | constraint empresas_credito_icms_nao_negativo CHECK (credito_icms IS NULL OR credito_icms >= 0) |
| `contas_bancarias` | `id` | PK; default gen_random_uuid() |
| `contas_bancarias` | `saldo_inicial` | default 0 |
| `contas_bancarias` | `ativo` | default true |
| `contas_bancarias` | `empresa_id` | obrigatório; FK → empresas.id ON DELETE CASCADE |
| `contas_bancarias` | `created_at` | default now() |
| `contas_bancarias` | `configuracoes_conciliacao` | default '{}'::jsonb |
| `contas_bancarias` | `saldo_atual` | default 0 |
| `contas_bancarias` | `tipo_conta` | default 'corrente' |
| `contas_bancarias` | `codigo_banco` | default '000' |
| `contas_bancarias` | `saldo_disponivel` | CALCULADA = saldo_atual |
| `contas_bancarias` | `updated_at` | default now() |
| `contas_bancarias` | `(tabela)` | constraint contas_bancarias_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE |
| `centros_custo` | `id` | PK; default gen_random_uuid() |
| `centros_custo` | `nome` | obrigatório |
| `centros_custo` | `ativo` | default TRUE |
| `centros_custo` | `user_id` | FK → users.id |
| `centros_custo` | `created_at` | default NOW() |
| `centros_custo` | `orcamento_previsto` | default 0 |
| `centros_custo` | `orcamento_realizado` | default 0 |
| `centros_custo` | `parent_id` | FK → centros_custo.id ON DELETE SET NULL |
| `centros_custo` | `updated_at` | default now() |
| `transacoes_bancarias` | `id` | PK; default gen_random_uuid() |
| `transacoes_bancarias` | `conta_bancaria_id` | FK → contas_bancarias.id |
| `transacoes_bancarias` | `data` | obrigatório |
| `transacoes_bancarias` | `descricao` | obrigatório |
| `transacoes_bancarias` | `valor` | obrigatório |
| `transacoes_bancarias` | `tipo` | obrigatório |
| `transacoes_bancarias` | `status` | default 'pendente' |
| `transacoes_bancarias` | `categoria_id` | FK → categorias.id ON DELETE SET NULL |
| `transacoes_bancarias` | `created_at` | default now() |
| `transacoes_bancarias` | `conciliada` | default false |
| `transacoes_bancarias` | `saldo` | default 0 |
| `transacoes_bancarias` | `regra_id` | FK → regras_conciliacao.id |
| `transacoes_bancarias` | `confirmado_por` | FK → users.id |
| `transacoes_bancarias` | `conciliacao_parcial` | default false |
| `transacoes_bancarias` | `(tabela)` | constraint transacoes_bancarias_conta_bancaria_id_fkey FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id) |
| `transacoes_bancarias` | `(tabela)` | constraint fk_transacoes_bancarias_categoria FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE SET NULL |
| `notas_fiscais` | `id` | PK; default gen_random_uuid() |
| `notas_fiscais` | `empresa_id` | FK → empresas.id ON DELETE CASCADE |
| `notas_fiscais` | `chave_acesso` | único |
| `notas_fiscais` | `valor_total` | default 0 |
| `notas_fiscais` | `valor_icms` | default 0 |
| `notas_fiscais` | `status` | default 'emitida' |
| `notas_fiscais` | `data_emissao` | default now() |
| `notas_fiscais` | `created_at` | default now() |
| `notas_fiscais` | `valor_produtos` | default 0 |
| `notas_fiscais` | `valor_desconto` | default 0 |
| `notas_fiscais` | `valor_frete` | default 0 |
| `notas_fiscais` | `updated_at` | default now() |
| `alertas` | `id` | PK; default gen_random_uuid() |
| `alertas` | `user_id` | default auth.uid() |
| `alertas` | `tipo` | obrigatório |
| `alertas` | `titulo` | obrigatório |
| `alertas` | `prioridade` | default 'media' |
| `alertas` | `lido` | default false |
| `alertas` | `created_at` | default now() |
| `alertas` | `empresa_id` | FK → empresas.id ON DELETE CASCADE |
| `alertas` | `status` | default 'pendente' |
| `alertas` | `metadata` | default '{}'::jsonb |
| `alertas` | `(tabela)` | constraint alertas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE |
| `configuracoes_aprovacao` | `id` | PK; default gen_random_uuid() |
| `configuracoes_aprovacao` | `empresa_id` | FK → empresas.id |
| `configuracoes_aprovacao` | `ativo` | default true |
| `configuracoes_aprovacao` | `created_at` | default now() |
| `configuracoes_aprovacao` | `valor_minimo_aprovacao` | default 0 |
| `configuracoes_aprovacao` | `aprovadores_obrigatorios` | default 1 |
| `configuracoes_aprovacao` | `updated_at` | default now() |
| `solicitacoes_aprovacao` | `id` | PK; default gen_random_uuid() |
| `solicitacoes_aprovacao` | `user_id` | default auth.uid() |
| `solicitacoes_aprovacao` | `entidade_tipo` | default 'conta_pagar' |
| `solicitacoes_aprovacao` | `status` | default 'pendente' |
| `solicitacoes_aprovacao` | `created_at` | default now() |
| `solicitacoes_aprovacao` | `aprovado_por` | FK → users.id |
| `solicitacoes_aprovacao` | `conta_pagar_id` | FK → contas_pagar.id |
| `solicitacoes_aprovacao` | `solicitado_por` | FK → users.id |
| `solicitacoes_aprovacao` | `solicitado_em` | default now() |
| `solicitacoes_aprovacao` | `(tabela)` | constraint solicitacoes_aprovacao_recusa_com_motivo CHECK (status <> 'rejeitado' OR length(btrim(coalesce(motivo_rejeicao, ''))) > 0) NOT VALID |
| `relatorios_agendados` | `id` | PK; default gen_random_uuid() |
| `relatorios_agendados` | `nome` | obrigatório |
| `relatorios_agendados` | `tipo_relatorio` | obrigatório |
| `relatorios_agendados` | `frequencia` | obrigatório |
| `relatorios_agendados` | `hora_execucao` | default '08:00' |
| `relatorios_agendados` | `empresa_id` | FK → empresas.id ON DELETE CASCADE |
| `relatorios_agendados` | `destinatarios` | default '{}' |
| `relatorios_agendados` | `filtros` | default '{}'::jsonb |
| `relatorios_agendados` | `ativo` | default true |
| `relatorios_agendados` | `created_by` | default auth.uid() |
| `relatorios_agendados` | `created_at` | default now() |
| `relatorios_agendados` | `updated_at` | default now() |
| `relatorios_agendados` | `(tabela)` | constraint relatorios_agendados_dia_mes_check CHECK (((dia_mes IS NULL) OR ((dia_mes >= 1) AND (dia_mes <= 31)))) NOT VALID |
| `relatorios_agendados` | `(tabela)` | constraint relatorios_agendados_dia_semana_check CHECK (((dia_semana IS NULL) OR ((dia_semana >= 0) AND (dia_semana <= 6)))) NOT VALID |
| `relatorios_agendados` | `(tabela)` | constraint relatorios_agendados_frequencia_check CHECK ((frequencia = ANY (ARRAY['diario'::text, 'semanal'::text, 'quinzenal'::text, 'mensal'::text, 'trimestral'::text]))) NOT VALID |
| `historico_relatorios` | `id` | PK; default gen_random_uuid() |
| `historico_relatorios` | `relatorio_agendado_id` | obrigatório; FK → relatorios_agendados.id ON DELETE CASCADE |
| `historico_relatorios` | `status` | default 'sucesso' |
| `historico_relatorios` | `duracao_ms` | CHECK duracao_ms IS NULL OR duracao_ms >= 0 |
| `historico_relatorios` | `executado_em` | default now() |
| `historico_relatorios` | `(tabela)` | constraint historico_relatorios_status_check CHECK ((status = ANY (ARRAY['sucesso'::text, 'erro'::text, 'parcial'::text]))) NOT VALID |
| `bitrix_sync_logs` | `id` | PK; default gen_random_uuid() |
| `bitrix_sync_logs` | `empresa_id` | FK → empresas.id |
| `bitrix_sync_logs` | `created_at` | default now() |
| `bitrix_sync_logs` | `registros_processados` | default 0 |
| `bitrix_sync_logs` | `registros_com_erro` | default 0 |
| `bitrix_sync_logs` | `iniciado_em` | default now() |
| `bitrix_field_mappings` | `id` | PK; default gen_random_uuid() |
| `bitrix_field_mappings` | `empresa_id` | FK → empresas.id |
| `bitrix_field_mappings` | `bitrix_field_name` | obrigatório |
| `bitrix_field_mappings` | `internal_field_name` | obrigatório |
| `bitrix_field_mappings` | `entity_type` | obrigatório |
| `bitrix_field_mappings` | `created_at` | default now() |
| `bitrix_field_mappings` | `ativo` | default true |
| `bitrix_field_mappings` | `obrigatorio` | default false |
| `bitrix_oauth_tokens` | `id` | default gen_random_uuid() |
| `bitrix_oauth_tokens` | `access_token` | obrigatório |
| `bitrix_oauth_tokens` | `expires_at` | obrigatório |
| `bitrix_oauth_tokens` | `created_at` | default now() |
| `bitrix_oauth_tokens` | `updated_at` | default now() |
| `bitrix_oauth_tokens` | `(tabela)` | constraint bitrix_oauth_tokens_pkey PRIMARY KEY (id) |
| `boletos` | `id` | PK; default gen_random_uuid() |
| `boletos` | `user_id` | default auth.uid() |
| `boletos` | `conta_receber_id` | FK → contas_receber.id |
| `boletos` | `valor` | default 0 |
| `boletos` | `status` | default 'emitido' |
| `boletos` | `created_at` | default now() |
| `boletos` | `data_emissao` | default CURRENT_DATE |
| `boletos` | `juros_multa` | default 0 |
| `boletos` | `desconto` | default 0 |
| `boletos` | `rastreio_status` | default '[]'::JSONB |
| `boletos` | `eventos_pagamento` | default '[]'::jsonb |
| `boletos` | `conta_pagar_id` | FK → contas_pagar.id |
| `boletos` | `conta_bancaria_id` | FK → contas_bancarias.id |
| `boletos` | `created_by` | FK → users.id |
| `boletos` | `empresa_id` | FK → empresas.id |
| `boletos` | `updated_at` | default now() |
| `boletos` | `asaas_id` | default '' |
| `boletos` | `external_provider` | default 'none' |
| `boletos` | `(tabela)` | constraint chk_boletos_status CHECK ((status = ANY (ARRAY['pendente'::text, 'enviado'::text, 'pago'::text, 'vencido'::text, 'cancelado'::text]))) NOT VALID |
| `boletos` | `(tabela)` | constraint fk_boletos_conta_receber FOREIGN KEY (conta_receber_id) REFERENCES public.contas_receber(id) |
| `historico_cobranca` | `id` | PK; default gen_random_uuid() |
| `historico_cobranca` | `cliente_id` | FK → clientes.id |
| `historico_cobranca` | `conta_receber_id` | FK → contas_receber.id |
| `historico_cobranca` | `created_at` | default now() |
| `historico_cobranca` | `empresa_id` | FK → empresas.id |
| `historico_cobranca` | `(tabela)` | constraint chk_historico_cobranca_status CHECK ( status IS NULL OR status = ANY (ARRAY['pendente', 'enviado', 'entregue', 'lido', 'falhou']::text[]) ) NOT VALID |
| `push_subscriptions` | `id` | PK; default gen_random_uuid() |
| `push_subscriptions` | `user_id` | obrigatório |
| `push_subscriptions` | `endpoint` | obrigatório |
| `push_subscriptions` | `p256dh` | default '' |
| `push_subscriptions` | `auth` | default '' |
| `push_subscriptions` | `ativo` | default true |
| `push_subscriptions` | `created_at` | default now() |
| `push_subscriptions` | `updated_at` | default now() |
| `push_subscriptions` | `(tabela)` | CONSTRAINT push_subscriptions_unique UNIQUE (user_id, endpoint) |
| `expert_conversations` | `id` | PK; default gen_random_uuid() |
| `expert_conversations` | `user_id` | obrigatório |
| `expert_conversations` | `titulo` | obrigatório |
| `expert_conversations` | `created_at` | default now() |
| `expert_conversations` | `updated_at` | default now() |
| `expert_conversations` | `empresa_id` | FK → empresas.id |
| `expert_messages` | `id` | PK; default gen_random_uuid() |
| `expert_messages` | `conversation_id` | FK → expert_conversations.id ON DELETE CASCADE |
| `expert_messages` | `role` | obrigatório |
| `expert_messages` | `content` | obrigatório |
| `expert_messages` | `created_at` | default now() |
| `expert_messages` | `(tabela)` | constraint expert_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text]))) NOT VALID |
| `historico_conciliacao_ia` | `id` | PK; default gen_random_uuid() |
| `historico_conciliacao_ia` | `sessao_id` | FK → sessoes_conciliacao.id |
| `historico_conciliacao_ia` | `created_at` | default now() |
| `historico_conciliacao_ia` | `conta_receber_id` | FK → contas_receber.id |
| `historico_conciliacao_ia` | `aprovado_por` | FK → users.id |
| `historico_conciliacao_ia` | `created_by` | FK → users.id |
| `historico_conciliacao_ia` | `motivos` | default '[]' |
| `feedback_conciliacao_ia` | `id` | PK; default gen_random_uuid() |
| `feedback_conciliacao_ia` | `transacao_id` | FK → transacoes_bancarias.id |
| … +3035 linhas — lista completa em `context.json` | | |

## D. Automações no banco (triggers e funções — regras que rodam sozinhas)

| Trigger | Quando | Tabela | Executa | Condição |
|---|---|---|---|---|
| update_clientes_updated_at | BEFORE UPDATE | `clientes` | `update_updated_at_column` |  |
| update_fornecedores_updated_at | BEFORE UPDATE | `fornecedores` | `update_updated_at_column` |  |
| update_contas_pagar_updated_at | BEFORE UPDATE | `contas_pagar` | `update_updated_at_column` |  |
| update_contas_receber_updated_at | BEFORE UPDATE | `contas_receber` | `update_updated_at_column` |  |
| update_contas_pagar_status | BEFORE INSERT OR UPDATE | `contas_pagar` | `update_conta_status` |  |
| update_contas_receber_status | BEFORE INSERT OR UPDATE | `contas_receber` | `update_conta_status` |  |
| update_profiles_updated_at | BEFORE UPDATE | `profiles` | `update_updated_at_column` |  |
| update_empresas_updated_at | BEFORE UPDATE | `empresas` | `update_updated_at_column` |  |
| update_contas_bancarias_updated_at | BEFORE UPDATE | `contas_bancarias` | `update_updated_at_column` |  |
| update_centros_custo_updated_at | BEFORE UPDATE | `centros_custo` | `update_updated_at_column` |  |
| update_notas_fiscais_updated_at | BEFORE UPDATE | `notas_fiscais` | `update_updated_at_column` |  |
| update_configuracoes_aprovacao_updated_at | BEFORE UPDATE | `configuracoes_aprovacao` | `update_updated_at_column` |  |
| update_relatorios_agendados_updated_at | BEFORE UPDATE | `relatorios_agendados` | `update_updated_at_column` |  |
| update_bitrix_field_mappings_updated_at | BEFORE UPDATE | `bitrix_field_mappings` | `update_updated_at_column` |  |
| update_bitrix_oauth_tokens_updated_at | BEFORE UPDATE | `bitrix_oauth_tokens` | `update_updated_at_column` |  |
| update_boletos_updated_at | BEFORE UPDATE | `boletos` | `update_updated_at_column` |  |
| on_etapa_cobranca_change | AFTER UPDATE | `contas_receber` | `log_etapa_cobranca_change` |  |
| update_push_subscriptions_updated_at | BEFORE UPDATE | `push_subscriptions` | `update_updated_at_column` |  |
| update_expert_conversations_updated_at | BEFORE UPDATE | `expert_conversations` | `update_updated_at_column` |  |
| update_metas_financeiras_updated_at | BEFORE UPDATE | `metas_financeiras` | `update_updated_at_column` |  |
| update_open_finance_consents_updated_at | BEFORE UPDATE | `open_finance_consents` | `update_updated_at_column` |  |
| update_pagamentos_recorrentes_updated_at | BEFORE UPDATE | `pagamentos_recorrentes` | `update_updated_at_column` |  |
| update_regua_cobranca_updated_at | BEFORE UPDATE | `regua_cobranca` | `update_updated_at_column` |  |
| update_acordos_parcelamento_updated_at | BEFORE UPDATE | `acordos_parcelamento` | `update_updated_at_column` |  |
| update_vendedores_updated_at | BEFORE UPDATE | `vendedores` | `update_updated_at_column` |  |
| update_apuracoes_tributarias_updated_at | BEFORE UPDATE | `apuracoes_tributarias` | `update_updated_at_column` |  |
| update_creditos_tributarios_updated_at | BEFORE UPDATE | `creditos_tributarios` | `update_updated_at_column` |  |
| update_operacoes_tributaveis_updated_at | BEFORE UPDATE | `operacoes_tributaveis` | `update_updated_at_column` |  |
| update_regimes_especiais_empresa_updated_at | BEFORE UPDATE | `regimes_especiais_empresa` | `update_updated_at_column` |  |
| update_apuracoes_irpj_updated_at | BEFORE UPDATE | `apuracoes_irpj_csll` | `update_updated_at_column` |  |
| update_prejuizos_updated_at | BEFORE UPDATE | `prejuizos_fiscais` | `update_updated_at_column` |  |
| update_incentivos_updated_at | BEFORE UPDATE | `incentivos_fiscais` | `update_updated_at_column` |  |
| set_retencoes_updated_at | BEFORE UPDATE | `retencoes_fonte` | `update_updated_at` |  |
| set_darfs_updated_at | BEFORE UPDATE | `darfs` | `update_updated_at` |  |
| set_alertas_tributarios_updated_at | BEFORE UPDATE | `alertas_tributarios` | `update_updated_at` |  |
| set_per_dcomp_updated_at | BEFORE UPDATE | `per_dcomp` | `update_updated_at` |  |
| update_regras_conciliacao_updated_at | BEFORE UPDATE | `regras_conciliacao` | `update_updated_at` |  |
| update_asaas_customers_updated_at | BEFORE UPDATE | `asaas_customers` | `update_updated_at_column` |  |
| update_asaas_payments_updated_at | BEFORE UPDATE | `asaas_payments` | `update_updated_at_column` |  |
| set_bling_tokens_updated_at | BEFORE UPDATE | `bling_tokens` | `update_updated_at` |  |
| update_categorias_updated_at | BEFORE UPDATE | `categorias` | `update_updated_at` |  |
| update_formas_pagamento_updated_at | BEFORE UPDATE | `formas_pagamento` | `update_updated_at` |  |
| update_movimentacoes_updated_at | BEFORE UPDATE | `movimentacoes` | `update_updated_at` |  |
| update_transferencias_updated_at | BEFORE UPDATE | `transferencias` | `update_updated_at` |  |
| update_extrato_bancario_updated_at | BEFORE UPDATE | `extrato_bancario` | `update_updated_at` |  |
| update_conciliacoes_updated_at | BEFORE UPDATE | `conciliacoes` | `update_updated_at` |  |
| update_anexos_financeiros_updated_at | BEFORE UPDATE | `anexos_financeiros` | `update_updated_at` |  |
| update_webhooks_log_updated_at | BEFORE UPDATE | `webhooks_log` | `update_updated_at` |  |
| update_templates_cobranca_updated_at | BEFORE UPDATE | `templates_cobranca` | `update_updated_at` |  |
| update_fila_cobrancas_updated_at | BEFORE UPDATE | `fila_cobrancas` | `update_updated_at` |  |
| update_execucoes_cobranca_updated_at | BEFORE UPDATE | `execucoes_cobranca` | `update_updated_at` |  |
| update_negativacoes_updated_at | BEFORE UPDATE | `negativacoes` | `update_updated_at` |  |
| update_protestos_updated_at | BEFORE UPDATE | `protestos` | `update_updated_at` |  |
| trg_sync_valor_cp | BEFORE INSERT OR UPDATE | `contas_pagar` | `fn_sync_valor_cp` |  |
| trg_sync_valor_cr | BEFORE INSERT OR UPDATE | `contas_receber` | `fn_sync_valor_cr` |  |
| trg_auditoria_contas_pagar | AFTER INSERT OR UPDATE OR DELETE | `contas_pagar` | `fn_auditoria_financeira` |  |
| trg_auditoria_contas_receber | AFTER INSERT OR UPDATE OR DELETE | `contas_receber` | `fn_auditoria_financeira` |  |
| trg_auditoria_contas_bancarias | AFTER INSERT OR UPDATE OR DELETE | `contas_bancarias` | `fn_auditoria_financeira` |  |
| trg_auditoria_movimentacoes | AFTER INSERT OR UPDATE OR DELETE | `movimentacoes` | `fn_auditoria_financeira` |  |
| trg_auditoria_transferencias | AFTER INSERT OR UPDATE OR DELETE | `transferencias` | `fn_auditoria_financeira` |  |
| update_pix_templates_updated_at | BEFORE UPDATE | `pix_templates` | `update_updated_at` |  |
| update_faturamento_mensal_updated_at | BEFORE UPDATE | `faturamento_mensal` | `update_updated_at_column` |  |
| update_folha_pagamento_updated_at | BEFORE UPDATE | `folha_pagamento` | `update_updated_at_column` |  |
| update_regimes_simulados_updated_at | BEFORE UPDATE | `regimes_simulados` | `update_updated_at_column` |  |
| trg_benchmarks_setoriais_updated_at | BEFORE UPDATE | `benchmarks_setoriais` | `update_updated_at_column` |  |
| trg_invalidar_regime_cache | AFTER INSERT OR UPDATE OR DELETE | `apuracoes_tributarias` | `fn_invalidar_regime_cache` |  |
| trg_verif_conf_updated_at | BEFORE UPDATE | `verificacoes_conformidade` | `update_updated_at_column` |  |
| trg_audit_relatorios_agendados | AFTER INSERT OR UPDATE OR DELETE | `relatorios_tributarios_agendados` | `fn_audit_tributario` |  |
| trg_audit_fechamentos | AFTER INSERT OR UPDATE OR DELETE | `fechamentos_tributarios` | `fn_audit_tributario` |  |
| trg_push_subs_updated_at | BEFORE UPDATE | `push_subscriptions` | `update_updated_at_column` |  |
| trg_notas_fiscais_ocr_updated_at | BEFORE UPDATE | `notas_fiscais_ocr` | `update_updated_at_column` |  |
| trg_notas_fiscais_ocr_audit | AFTER INSERT OR UPDATE OR DELETE | `notas_fiscais_ocr` | `fn_audit_tributario` |  |
| trg_resumos_executivos_updated_at | BEFORE UPDATE | `resumos_executivos_semanais` | `update_updated_at_column` |  |
| trg_anomalias_updated_at | BEFORE UPDATE | `anomalias_detectadas` | `update_updated_at_column` |  |
| trg_user_onboarding_progress_updated | BEFORE UPDATE | `user_onboarding_progress` | `update_updated_at_column` |  |
| trg_validar_sso_provider | BEFORE INSERT OR UPDATE | `sso_providers` | `fn_validar_sso_provider` |  |
| trg_sso_providers_updated | BEFORE UPDATE | `sso_providers` | `update_updated_at_column` |  |
| trg_lanc_updated | BEFORE UPDATE | `lancamentos_contabeis` | `update_updated_at_column` |  |
| trg_lanc_numero | BEFORE INSERT | `lancamentos_contabeis` | `fn_lanc_numero_sequencial` |  |
| trg_user_empresas_updated | BEFORE UPDATE | `user_empresas` | `update_updated_at_column` |  |
| trigger_saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `update_updated_at_column` |  |
| trigger_single_default_filter | BEFORE INSERT OR UPDATE OF IS_DEFAULT | `saved_filters` | `ensure_single_default_filter` | `NEW.is_default = true` |
| trg_user_anomalia_prefs_updated | BEFORE UPDATE | `user_anomalia_preferences` | `update_updated_at_column` |  |
| trg_sfs_updated_at | BEFORE UPDATE | `saved_filter_subscriptions` | `update_updated_at_column` |  |
| trg_user_active_filters_uat | BEFORE UPDATE | `user_active_filters` | `update_updated_at` |  |
| trg_scim_setup_checklist_updated_at | BEFORE UPDATE | `scim_setup_checklist` | `update_updated_at_column` |  |
| trg_notificar_filtro_compartilhado | AFTER INSERT OR UPDATE OF IS_SHARED, SHARED_WITH_ROLES, EMPRESA_ID | `saved_filters` | `fn_notificar_filtro_compartilhado` |  |
| trg_revoke_orphan_subs_on_saved_filter | AFTER UPDATE OR DELETE | `saved_filters` | `fn_revoke_orphan_saved_filter_subscriptions` |  |
| trg_revoke_orphan_subs_on_user_empresas | AFTER UPDATE OR DELETE | `user_empresas` | `fn_revoke_orphan_saved_filter_subscriptions` |  |
| trg_log_receber_status | AFTER INSERT OR UPDATE OF STATUS | `contas_receber` | `trigger_log_receber_status_change` |  |
| tr_user_filter_presets_updated_at | BEFORE UPDATE | `user_filter_presets` | `handle_updated_at` |  |
| trigger_conciliacao_retroativa_error | AFTER UPDATE | `logs_conciliacao_retroativa` | `handle_conciliacao_retroativa_error` |  |
| update_elisao_simulacoes_updated_at | BEFORE UPDATE | `elisao_simulacoes_regime` | `update_updated_at_column` |  |
| update_elisao_tarefas_updated_at | BEFORE UPDATE | `elisao_tarefas_acionaveis` | `update_updated_at_column` |  |
| update_asaas_sync_queue_updated_at | BEFORE UPDATE | `asaas_sync_queue` | `update_updated_at_column` |  |
| update_asaas_config_updated_at | BEFORE UPDATE | `asaas_config` | `update_updated_at_column` |  |
| tr_check_asaas_queue_failures | AFTER UPDATE | `asaas_sync_queue` | `check_asaas_queue_failures` | `NEW.status = 'failed'` |
| trg_validar_duplicidade_pagamento | BEFORE INSERT OR UPDATE OF FORNECEDOR_ID, VALOR, DATA_VENCIMENTO, NUMERO_DOCUMENTO, CODIGO_BARRAS | `contas_pagar` | `validar_duplicidade_pagamento` |  |
| tr_notificar_bloqueio_duplicidade | AFTER INSERT | `bloqueios_duplicidade` | `notificar_bloqueio_duplicidade` |  |
| update_regras_roteamento_updated_at | BEFORE UPDATE | `regras_roteamento_financeiro` | `update_updated_at_column` |  |
| update_budgets_updated_at | BEFORE UPDATE | `budgets` | `update_updated_at_column` |  |
| update_api_keys_updated_at | BEFORE UPDATE | `api_keys` | `update_updated_at_column` |  |
| update_planos_acao_updated_at | BEFORE UPDATE | `planos_acao` | `update_updated_at_column` |  |
| update_kpis_operacionais_updated_at | BEFORE UPDATE | `kpis_operacionais` | `update_updated_at_column` |  |
| update_pedidos_compra_updated_at | BEFORE UPDATE | `pedidos_compra` | `update_updated_at_column` |  |
| audit_clientes | AFTER INSERT OR UPDATE OR DELETE | `clientes` | `audit_trigger_function` |  |
| audit_fornecedores | AFTER INSERT OR UPDATE OR DELETE | `fornecedores` | `audit_trigger_function` |  |
| audit_contas_receber | AFTER INSERT OR UPDATE OR DELETE | `contas_receber` | `audit_trigger_function` |  |
| audit_contas_pagar | AFTER INSERT OR UPDATE OR DELETE | `contas_pagar` | `audit_trigger_function` |  |
| audit_profiles | AFTER INSERT OR UPDATE OR DELETE | `profiles` | `audit_trigger_function` |  |
| audit_user_roles | AFTER INSERT OR UPDATE OR DELETE | `user_roles` | `audit_trigger_function` |  |
| audit_empresas | AFTER INSERT OR UPDATE OR DELETE | `empresas` | `audit_trigger_function` |  |
| audit_asaas_payments | AFTER INSERT OR UPDATE OR DELETE | `asaas_payments` | `audit_trigger_function` |  |
| audit_asaas_transfers | AFTER INSERT OR UPDATE OR DELETE | `asaas_transfers` | `audit_trigger_function` |  |
| trigger_analisar_whatsapp | BEFORE INSERT | `whatsapp_conversas` | `analisar_sentimento_whatsapp` |  |
| tr_alerta_webhook_falha | AFTER INSERT OR UPDATE | `webhooks_log` | `gerar_alerta_falha_processamento` | `NEW.erro_mensagem IS NOT NULL` |
| tr_alerta_regua_falha | AFTER INSERT | `execucoes_regua_cobranca` | `gerar_alerta_falha_regua` | `NEW.status = 'falha'` |
| update_fluxos_aprovacao_niveis_updated_at | BEFORE UPDATE | `fluxos_aprovacao_niveis` | `update_updated_at_column` |  |
| set_updated_at_d9c737e24ed42de7266f | BEFORE UPDATE | `acordos_parcelamento` | `update_updated_at_column` |  |
| trg_alert_configurations_set_empresa | BEFORE INSERT | `alert_configurations` | `set_empresa_id_default` |  |
| trg_audit_alert_configurations | AFTER INSERT OR DELETE OR UPDATE | `alert_configurations` | `audit_trigger_generic` |  |
| update_alert_config_updated_at | BEFORE UPDATE | `alert_configurations` | `update_updated_at_column` |  |
| trg_alertas_set_empresa | BEFORE INSERT | `alertas` | `set_empresa_id_from_profile` |  |
| set_updated_at_fb6d54b516a66b2b99f3 | BEFORE UPDATE | `alertas_preditivos` | `update_updated_at_column` |  |
| trg_alerts_set_empresa | BEFORE INSERT | `alerts` | `set_empresa_id_default` |  |
| trg_aliq_inter_updated_at | BEFORE UPDATE | `aliquotas_interestaduais` | `set_updated_at` |  |
| trg_aliq_internas_updated_at | BEFORE UPDATE | `aliquotas_internas_uf` | `set_updated_at` |  |
| trg_aliq_iss_updated_at | BEFORE UPDATE | `aliquotas_iss_municipal` | `set_updated_at` |  |
| trg_audit_allowed_countries | AFTER INSERT OR DELETE OR UPDATE | `allowed_countries` | `audit_trigger_generic` |  |
| trg_audit_allowed_ips | AFTER INSERT OR DELETE OR UPDATE | `allowed_ips` | `audit_trigger_generic` |  |
| set_updated_at_f7bd4a317caf2651584f | BEFORE UPDATE | `anomalias_detectadas` | `update_updated_at_column` |  |
| trg_api_keys_updated_at | BEFORE UPDATE | `api_keys` | `handle_updated_at` |  |
| set_updated_at_414e25aed7d9071a4748 | BEFORE UPDATE | `apuracoes_tributarias` | `update_updated_at_column` |  |
| set_updated_at_c9b96759e48801387f71 | BEFORE UPDATE | `asaas_config` | `update_updated_at_column` |  |
| set_updated_at_9d8cee55d8b7c2070327 | BEFORE UPDATE | `asaas_customers` | `update_updated_at_column` |  |
| set_updated_at_60e90ad3dec9516f2ca9 | BEFORE UPDATE | `asaas_payments` | `update_updated_at_column` |  |
| set_updated_at_4efff01553ff16302e45 | BEFORE UPDATE | `asaas_reconciliation_suggestions` | `update_updated_at_column` |  |
| set_updated_at_358c32867d1f3b611c3b | BEFORE UPDATE | `asaas_sync_queue` | `update_updated_at_column` |  |
| set_updated_at_750f942dec954ad99332 | BEFORE UPDATE | `asaas_transfers` | `update_updated_at_column` |  |
| sanitize_auth_log_metadata_trigger | BEFORE INSERT | `auth_logs` | `sanitize_auth_log_metadata` |  |
| trg_benchmarks_updated_at | BEFORE UPDATE | `benchmarks_setoriais` | `handle_updated_at` |  |
| trg_beneficios_updated_at | BEFORE UPDATE | `beneficios_fiscais` | `set_updated_at` |  |
| update_bitrix24_tokens_updated_at | BEFORE UPDATE | `bitrix24_tokens` | `update_updated_at_column` |  |
| trg_bitrix_tokens_updated_at | BEFORE UPDATE | `bitrix_oauth_tokens` | `handle_updated_at` |  |
| trg_bling_tokens_updated_at | BEFORE UPDATE | `bling_tokens` | `handle_updated_at` |  |
| set_updated_at_6ccc02b67895ed316b66 | BEFORE UPDATE | `boletos` | `update_updated_at_column` |  |
| set_updated_at_b7d9e68ed31698bcfe97 | BEFORE UPDATE | `budgets` | `update_updated_at_column` |  |
| set_updated_at_catalogos_fiscais_cargas | BEFORE UPDATE | `catalogos_fiscais_cargas` | `handle_updated_at` |  |
| trg_catalogos_health_history_updated_at | BEFORE UPDATE | `catalogos_tributarios_health_history` | `handle_updated_at` |  |
| set_updated_at_18e8b04fb0e329ecb61f | BEFORE UPDATE | `categorias` | `update_updated_at_column` |  |
| set_updated_at_0d5cf71cba5e923b906a | BEFORE UPDATE | `centros_custo` | `update_updated_at_column` |  |
| set_updated_at_0670acdde4e1e38b5669 | BEFORE UPDATE | `clientes` | `update_updated_at_column` |  |
| trg_cnaes_updated_at | BEFORE UPDATE | `cnaes` | `set_updated_at` |  |
| trg_cnpja_cache_updated_at | BEFORE UPDATE | `cnpja_cache` | `handle_updated_at` |  |
| set_updated_at_3a25b26abdf52bd44121 | BEFORE UPDATE | `configuracoes_aprovacao` | `update_updated_at_column` |  |
| trg_conformidade_snapshots_updated_at | BEFORE UPDATE | `conformidade_snapshots` | `update_updated_at_column` |  |
| set_updated_at_e4fd639d8315ad49b4d1 | BEFORE UPDATE | `contas_bancarias` | `update_updated_at_column` |  |
| set_updated_at_891eba3b06036ba9ea7e | BEFORE UPDATE | `contas_pagar` | `update_updated_at_column` |  |
| set_updated_at_f4f31d38308fe5dff30a | BEFORE UPDATE | `contas_receber` | `update_updated_at_column` |  |
| trg_convites_contador_updated_at | BEFORE UPDATE | `convites_contador` | `handle_updated_at` |  |
| set_updated_at_0c7ce82e1f5cca97d953 | BEFORE UPDATE | `custom_field_definitions` | `update_updated_at_column` |  |
| set_updated_at_fb9bfe686d34f4bee9a0 | BEFORE UPDATE | `custom_field_values` | `update_updated_at_column` |  |
| set_updated_at_408bdc8fafbc18b00290 | BEFORE UPDATE | `darfs` | `update_updated_at_column` |  |
| trg_elisao_alertas_updated_at | BEFORE UPDATE | `elisao_alertas` | `handle_updated_at` |  |
| trg_cred_aud_updated_at | BEFORE UPDATE | `elisao_creditos_auditoria` | `handle_updated_at` |  |
| trg_regras_creditos_updated_at | BEFORE UPDATE | `elisao_regras_creditos` | `handle_updated_at` |  |
| trg_elisao_sim_updated_at | BEFORE UPDATE | `elisao_simulacoes_regime` | `handle_updated_at` |  |
| trg_tarefas_elisao_updated_at | BEFORE UPDATE | `elisao_tarefas_acionaveis` | `handle_updated_at` |  |
| trg_empresas_unica_padrao | BEFORE INSERT OR UPDATE OF IS_PADRAO, ATIVO | `empresas` | `empresas_unica_padrao` |  |
| trg_emp_cert_updated | BEFORE UPDATE | `empresas_certificados` | `tg_touch_updated_at` |  |
| trg_entregas_obrigacoes_updated_at | BEFORE UPDATE | `entregas_obrigacoes` | `update_updated_at_column` |  |
| trg_estrategias_updated_at | BEFORE UPDATE | `estrategias_elisao` | `set_updated_at` |  |
| set_updated_at_a78c869af115da2c0dbe | BEFORE UPDATE | `expert_conversations` | `update_updated_at_column` |  |
| trg_faixas_simples_updated_at | BEFORE UPDATE | `faixas_simples_nacional` | `set_updated_at` |  |
| trg_fechamentos_updated_at | BEFORE UPDATE | `fechamentos_tributarios` | `handle_updated_at` |  |
| set_updated_at_24d30bafb2eecf05024f | BEFORE UPDATE | `fila_cobrancas` | `update_updated_at_column` |  |
| set_updated_at_d05a1e8f4af4f67d1bb5 | BEFORE UPDATE | `fornecedores` | `update_updated_at_column` |  |
| trg_fe_alert_state_updated_at | BEFORE UPDATE | `frontend_error_alert_state` | `handle_updated_at` |  |
| trg_frontend_error_logs_sanitize | BEFORE INSERT | `frontend_error_logs` | `frontend_error_logs_sanitize` |  |
| trg_audit_geo_blocks | AFTER INSERT OR DELETE OR UPDATE | `geo_blocks` | `audit_trigger_generic` |  |
| update_geo_blocks_updated_at | BEFORE UPDATE | `geo_blocks` | `update_updated_at_column` |  |
| trg_glossario_updated_at | BEFORE UPDATE | `glossario_tributario` | `handle_updated_at` |  |
| trg_incentivos_updated_at | BEFORE UPDATE | `incentivos_fiscais` | `handle_updated_at` |  |
| trg_integration_secrets_updated_at | BEFORE UPDATE | `integration_secrets` | `update_updated_at_column` |  |
| trg_integrity_alerts_updated_at | BEFORE UPDATE | `integrity_alerts` | `update_updated_at_column` |  |
| trg_audit_ip_whitelist | AFTER INSERT OR DELETE OR UPDATE | `ip_whitelist` | `audit_trigger_generic` |  |
| update_ip_whitelist_updated_at | BEFORE UPDATE | `ip_whitelist` | `update_updated_at_column` |  |
| trg_itens_iss_updated_at | BEFORE UPDATE | `itens_lista_iss` | `set_updated_at` |  |
| trg_kpis_operacionais_updated_at | BEFORE UPDATE | `kpis_operacionais` | `handle_updated_at` |  |
| trg_lancamento_contabil_before_insert | BEFORE INSERT | `lancamentos_contabeis` | `lancamento_contabil_before_insert` |  |
| trg_lancamento_contabil_before_update | BEFORE UPDATE | `lancamentos_contabeis` | `lancamento_contabil_before_update` |  |
| set_updated_at_d7d66ed0673bb8a6cd90 | BEFORE UPDATE | `logs_conciliacao_retroativa` | `update_updated_at_column` |  |
| set_updated_at_metas | BEFORE UPDATE | `metas_financeiras` | `update_updated_at_column` |  |
| trg_n8n_cfg_updated | BEFORE UPDATE | `n8n_workflow_configs` | `update_updated_at_column` |  |
| trg_ncms_updated_at | BEFORE UPDATE | `ncms` | `set_updated_at` |  |
| trg_nfe_recebidas_updated_at | BEFORE UPDATE | `nfe_recebidas` | `update_updated_at_column` |  |
| trg_nf_ocr_updated_at | BEFORE UPDATE | `notas_fiscais_ocr` | `handle_updated_at` |  |
| set_updated_at_open_finance | BEFORE UPDATE | `open_finance_consents` | `update_updated_at_column` |  |
| trg_operacoes_icms_updated_at | BEFORE UPDATE | `operacoes_icms` | `handle_updated_at` |  |
| trg_oport_elisao_updated_at | BEFORE UPDATE | `oportunidades_elisao` | `handle_updated_at` |  |
| trg_org_membros_updated_at | BEFORE UPDATE | `organizacao_membros` | `set_updated_at` |  |
| trg_organizacoes_updated_at | BEFORE UPDATE | `organizacoes` | `set_updated_at` |  |
| trg_overlay_rejeicoes_updated_at | BEFORE UPDATE | `overlay_rejeicoes_auditoria` | `set_updated_at` |  |
| trg_pag_recorr_updated_at | BEFORE UPDATE | `pagamentos_recorrentes` | `handle_updated_at` |  |
| trg_normalizar_tipo_partida | BEFORE INSERT OR UPDATE | `partidas_contabeis` | `normalizar_tipo_partida` |  |
| trg_invalidate_old_tokens | AFTER INSERT | `password_reset_tokens` | `invalidate_old_tokens` |  |
| trg_set_token_expiration | BEFORE INSERT | `password_reset_tokens` | `set_token_expiration` |  |
| trg_per_dcomp_updated_at | BEFORE UPDATE | `per_dcomp` | `handle_updated_at` |  |
| trg_audit_permissions | AFTER INSERT OR DELETE OR UPDATE | `permissions` | `audit_trigger_generic` |  |
| trg_pix_template_sync_legacy | BEFORE INSERT OR UPDATE | `pix_templates` | `pix_template_sync_legacy` |  |
| trg_pix_templates_updated_at | BEFORE UPDATE | `pix_templates` | `handle_updated_at` |  |
| trg_planos_acao_updated_at | BEFORE UPDATE | `planos_acao` | `handle_updated_at` |  |
| set_updated_at_a3e34a0da7a4b2d1563e | BEFORE UPDATE | `portal_cliente_tokens` | `update_updated_at_column` |  |
| set_updated_at_d970728376beb1370578 | BEFORE UPDATE | `profiles` | `update_updated_at_column` |  |
| trg_prevent_profile_privilege_escalation | BEFORE UPDATE | `profiles` | `prevent_profile_privilege_escalation` |  |
| trg_proj_reforma_updated_at | BEFORE UPDATE | `projecoes_reforma` | `handle_updated_at` |  |
| trg_protocolos_st_updated_at | BEFORE UPDATE | `protocolos_st` | `set_updated_at` |  |
| trg_protocolo_st_ncm_autolink | BEFORE INSERT OR UPDATE OF NCM_CODIGO | `protocolos_st_ncms` | `protocolo_st_ncm_autolink` |  |
| trg_protocolos_st_ncms_updated_at | BEFORE UPDATE | `protocolos_st_ncms` | `set_updated_at` |  |
| trg_protocolos_st_ufs_updated_at | BEFORE UPDATE | `protocolos_st_ufs` | `set_updated_at` |  |
| trg_push_subscriptions_updated_at | BEFORE UPDATE | `push_subscriptions` | `handle_updated_at` |  |
| trg_regime_cache_updated_at | BEFORE UPDATE | `regime_decision_cache` | `handle_updated_at` |  |
| set_updated_at_3f1eaae3a0a07aa516a5 | BEFORE UPDATE | `regimes_simulados` | `update_updated_at_column` |  |
| trg_sync_regime_empresa | AFTER INSERT OR UPDATE | `regimes_tributarios` | `sync_regime_tributario_empresa` |  |
| trg_regras_contab_updated_at | BEFORE UPDATE | `regras_contabilizacao_automatica` | `handle_updated_at` |  |
| set_updated_at_411e7594aa600ded799f | BEFORE UPDATE | `regras_roteamento_financeiro` | `update_updated_at_column` |  |
| trg_audit_regras_roteamento_financeiro | AFTER INSERT OR DELETE OR UPDATE | `regras_roteamento_financeiro` | `audit_trigger_generic` |  |
| set_updated_at_d109c735b0fcf7754280 | BEFORE UPDATE | `regua_cobranca` | `update_updated_at_column` |  |
| set_updated_at_7895f3de16aa8553d228 | BEFORE UPDATE | `regua_cobranca_status` | `update_updated_at_column` |  |
| trg_relat_agend_updated_at | BEFORE UPDATE | `relatorios_agendados` | `handle_updated_at` |  |
| trg_rel_trib_agend_updated_at | BEFORE UPDATE | `relatorios_tributarios_agendados` | `handle_updated_at` |  |
| trg_retencao_politicas_updated_at | BEFORE UPDATE | `retencao_politicas` | `handle_updated_at` |  |
| trg_audit_risk_rules | AFTER INSERT OR DELETE OR UPDATE | `risk_rules` | `audit_trigger_generic` |  |
| trg_risk_rules_set_empresa | BEFORE INSERT | `risk_rules` | `set_empresa_id_default` |  |
| update_risk_rules_updated_at | BEFORE UPDATE | `risk_rules` | `update_updated_at_column` |  |
| trg_audit_role_permissions | AFTER INSERT OR DELETE OR UPDATE | `role_permissions` | `audit_trigger_generic` |  |
| trg_saved_filter_subs_updated_at | BEFORE UPDATE | `saved_filter_subscriptions` | `handle_updated_at` |  |
| trg_saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `handle_updated_at` |  |
| trg_scim_checklist_updated_at | BEFORE UPDATE | `scim_setup_checklist` | `handle_updated_at` |  |
| set_updated_at_e04cfc68ebaf2388af42 | BEFORE UPDATE | `security_settings` | `update_updated_at_column` |  |
| trg_audit_security_settings | AFTER INSERT OR DELETE OR UPDATE | `security_settings` | `audit_trigger_generic` |  |
| trg_dfe_cursor_updated | BEFORE UPDATE | `sefaz_dfe_cursor` | `tg_touch_updated_at` |  |
| trg_simulacoes_updated_at | BEFORE UPDATE | `simulacoes` | `handle_updated_at` |  |
| trg_solicitacoes_lgpd_set_empresa | BEFORE INSERT | `solicitacoes_lgpd` | `set_empresa_id_from_profile` |  |
| trg_solicitacoes_lgpd_updated_at | BEFORE UPDATE | `solicitacoes_lgpd` | `handle_updated_at` |  |
| trg_sped_arquivos_updated_at | BEFORE UPDATE | `sped_contabil_arquivos` | `handle_updated_at` |  |
| update_split_payment_transacoes_updated_at | BEFORE UPDATE | `split_payment_transacoes` | `update_updated_at_column` |  |
| set_updated_at_cf7fd5d83c82e171dad1 | BEFORE UPDATE | `sso_providers` | `update_updated_at_column` |  |
| trg_audit_sso_providers | AFTER INSERT OR DELETE OR UPDATE | `sso_providers` | `audit_trigger_generic` |  |
| trg_sso_role_mappings_updated_at | BEFORE UPDATE | `sso_role_mappings` | `handle_updated_at` |  |
| trg_sso_user_groups_updated_at | BEFORE UPDATE | `sso_user_groups` | `handle_updated_at` |  |
| set_updated_at_3e8011f6fa0d13424163 | BEFORE UPDATE | `templates_cobranca` | `update_updated_at_column` |  |
| trg_ufs_updated_at | BEFORE UPDATE | `ufs` | `set_updated_at` |  |
| trg_user_active_filters_updated_at | BEFORE UPDATE | `user_active_filters` | `handle_updated_at` |  |
| set_updated_at_7c3e342523c10fdce4a8 | BEFORE UPDATE | `user_anomalia_preferences` | `update_updated_at_column` |  |
| update_user_demonstrativo_preferences_updated_at | BEFORE UPDATE | `user_demonstrativo_preferences` | `update_updated_at_column` |  |
| tr_user_digest_preferences_updated_at | BEFORE UPDATE | `user_digest_preferences` | `update_updated_at_column` |  |
| set_updated_at_09910d2394bcdefb9694 | BEFORE UPDATE | `user_empresas` | `update_updated_at_column` |  |
| set_updated_at_94b77f57a764fd8b2a8c | BEFORE UPDATE | `user_filter_presets` | `update_updated_at_column` |  |
| set_updated_at_843738dbe839129b260e | BEFORE UPDATE | `user_onboarding_progress` | `update_updated_at_column` |  |
| trg_audit_user_roles | AFTER INSERT OR DELETE OR UPDATE | `user_roles` | `audit_trigger_generic` |  |
| trg_auto_vincular_empresa_padrao | AFTER INSERT | `user_roles` | `auto_vincular_empresa_padrao` |  |
| update_user_roles_updated_at | BEFORE UPDATE | `user_roles` | `update_updated_at_column` |  |
| trg_webhook_dlq_updated | BEFORE UPDATE | `webhook_dlq` | `update_updated_at_column` |  |
| trg_sync_integration_secret_identifier | BEFORE INSERT OR UPDATE OF NOME, CHAVE | `integration_secrets` | `sync_integration_secret_identifier` |  |
| performance_alerts_notify_trigger | AFTER INSERT | `performance_alerts` | `notify_performance_alert_trigger` |  |
| trg_notificar_alerta_critico_push | AFTER INSERT | `alertas` | `fn_notificar_alerta_critico_push` |  |
| on_whatsapp_message_inserted | AFTER INSERT | `historico_cobranca_whatsapp` | `trigger_whatsapp_ai_analysis` |  |
| trg_anexos_sync_empresa | AFTER UPDATE OF EMPRESA_ID | `contas_pagar` | `sincroniza_empresa_dos_anexos` | `OLD.empresa_id IS DISTINCT FROM NEW.empresa_id` |
| trg_anexos_sync_empresa | AFTER UPDATE OF EMPRESA_ID | `contas_receber` | `sincroniza_empresa_dos_anexos` | `OLD.empresa_id IS DISTINCT FROM NEW.empresa_id` |
| trg_anexos_sync_empresa | AFTER UPDATE OF EMPRESA_ID | `movimentacoes` | `sincroniza_empresa_dos_anexos` | `OLD.empresa_id IS DISTINCT FROM NEW.empresa_id` |
| trg_anexos_atribui_empresa | BEFORE INSERT OR UPDATE OF ENTIDADE_TIPO, ENTIDADE_ID | `anexos_financeiros` | `atribui_empresa_do_anexo` |  |
| trg_saldo_movimentacao | AFTER INSERT OR UPDATE OR DELETE | `movimentacoes` | `fn_saldo_movimentacao` |  |
| trg_transferencia_movimentacao | AFTER INSERT OR UPDATE | `transferencias` | `fn_transferencia_movimentacao` |  |
| trg_movimentacao_origem_guard | BEFORE INSERT OR UPDATE OF ORIGEM, TRANSFERENCIA_ID | `movimentacoes` | `fn_movimentacao_origem_guard` |  |
| trg_lancamento_estorno_marker | BEFORE UPDATE OF STATUS | `lancamentos_contabeis` | `fn_lancamento_estorno_marker` |  |
| trg_validar_partidas_dobradas | AFTER INSERT OR UPDATE OR DELETE | `partidas_contabeis` | `validar_partidas_dobradas` |  |
| trg_sincronizar_conta_partida | BEFORE INSERT OR UPDATE OF CONTA_ID, CONTA_CONTABIL_ID | `partidas_contabeis` | `sincronizar_conta_partida` |  |
| trg_contabilizar_movimentacao | AFTER INSERT | `movimentacoes` | `contabilizar_movimentacao` |  |
| tr_user_preferences_updated_at | BEFORE UPDATE | `user_preferences` | `handle_updated_at` |  |
| notas_fiscais_verifica_totais_ibscbs | BEFORE INSERT OR UPDATE OF V_BC_IBSCBS, V_IBS, V_IBS_UF, V_IBS_MUN, V_CBS, V_IS | `notas_fiscais` | `verificar_totais_ibscbs_nota` |  |
| notas_fiscais_itens_verifica_totais_ibscbs | AFTER INSERT OR UPDATE OR DELETE | `notas_fiscais_itens` | `verificar_totais_ibscbs_item` |  |
| tr_registrar_decisao_elisao | BEFORE UPDATE | `elisao_creditos_auditoria` | `registrar_decisao_elisao` |  |
| trg_analises_credito_updated_at | BEFORE UPDATE | `analises_credito` | `tg_analises_credito_updated_at` |  |
| trg_audit_contas_pagar | AFTER INSERT OR UPDATE OR DELETE | `contas_pagar` | `audit_trigger_generic` |  |
| trg_audit_contas_receber | AFTER INSERT OR UPDATE OR DELETE | `contas_receber` | `audit_trigger_generic` |  |
| trg_audit_transacoes_bancarias | AFTER INSERT OR UPDATE OR DELETE | `transacoes_bancarias` | `audit_trigger_generic` |  |
| trg_audit_contas_bancarias | AFTER INSERT OR UPDATE OR DELETE | `contas_bancarias` | `audit_trigger_generic` |  |
| trg_audit_boletos | AFTER INSERT OR UPDATE OR DELETE | `boletos` | `audit_trigger_generic` |  |
| trg_audit_lancamentos_contabeis | AFTER INSERT OR UPDATE OR DELETE | `lancamentos_contabeis` | `audit_trigger_generic` |  |
| trg_contas_pagar_alcada_aprovacao | BEFORE UPDATE OF STATUS, VALOR_PAGO, APROVADO_POR | `contas_pagar` | `contas_pagar_alcada_aprovacao` | `OLD.status IS DISTINCT FROM NEW.status OR OLD.valor_pago IS DISTINCT FROM NEW.valor_pago OR OLD.aprovado_por IS DISTINCT FROM NEW.aprovado_por` |
| trg_validate_user_anomalia_preferences | BEFORE INSERT OR UPDATE | `user_anomalia_preferences` | `validate_user_anomalia_preferences` |  |
| trg_validate_saved_filter_subscription_rules | BEFORE INSERT OR UPDATE | `saved_filter_subscriptions` | `validate_saved_filter_subscription_rules` |  |
| trg_revoke_orphan_subs_saved_filters | AFTER UPDATE OR DELETE | `saved_filters` | `fn_revoke_orphan_saved_filter_subscriptions` |  |
| trg_revoke_orphan_subs_user_empresas | AFTER UPDATE OR DELETE | `user_empresas` | `fn_revoke_orphan_saved_filter_subscriptions` |  |
| trg_audit_apuracoes_tributarias | AFTER INSERT OR UPDATE OR DELETE | `apuracoes_tributarias` | `fn_audit_tributario` |  |
| trg_audit_regime_decision_cache | AFTER INSERT OR UPDATE OR DELETE | `regime_decision_cache` | `fn_audit_tributario` |  |
| trg_audit_verificacoes_conformidade | AFTER INSERT OR UPDATE OR DELETE | `verificacoes_conformidade` | `fn_audit_tributario` |  |
| trg_audit_relatorios_tributarios_agendados | AFTER INSERT OR UPDATE OR DELETE | `relatorios_tributarios_agendados` | `fn_audit_tributario` |  |
| trg_valida_aprovacao_pedido_compra | BEFORE UPDATE | `pedidos_compra` | `fn_valida_aprovacao_pedido_compra` |  |
| … +56 linhas — lista completa em `context.json` | | | | |

Erros lançados por funções SQL (`RAISE EXCEPTION` = regra de negócio no banco):

| Função | Mensagem | Origem |
|---|---|---|
| `fn_validar_sso_provider` | force_sso_for_domains requer ao menos um domínio em allowed_domains | `supabase/migrations/20260421115901_ddfe6f1a-4ea1-40b8-9fb4-07d923b4a604.sql` |
| `fn_validar_sso_provider` | Provedor OIDC ativo requer client_id e discovery_url ou endpoints manuais | `supabase/migrations/20260421115901_ddfe6f1a-4ea1-40b8-9fb4-07d923b4a604.sql` |
| `fn_validar_sso_provider` | Provedor SAML ativo requer sso_url e x509_cert | `supabase/migrations/20260421115901_ddfe6f1a-4ea1-40b8-9fb4-07d923b4a604.sql` |
| `validar_duplicidade_pagamento` | % | `supabase/migrations/20260508195736_b880b70f-497f-491d-888a-57851d990304.sql` |
| `validar_duplicidade_avancada` | DUPLICIDADE_DETECTADA: % | `supabase/migrations/20260508200327_cb379296-ba4d-4201-9f04-d175b2535749.sql` |
| `validar_duplicidade_avancada` | DUPLICIDADE_DETECTADA: % | `supabase/migrations/20260508200327_cb379296-ba4d-4201-9f04-d175b2535749.sql` |
| `prevent_profile_privilege_escalation` | Não é permitido alterar o perfil de acesso diretamente. | `supabase/migrations/20260619152721_b6a00c86-4d32-4ec8-8d11-fecc433d9cee.sql` |
| `prevent_profile_privilege_escalation` | Não é permitido alterar a empresa do perfil diretamente. | `supabase/migrations/20260619152721_b6a00c86-4d32-4ec8-8d11-fecc433d9cee.sql` |
| `prevent_profile_privilege_escalation` | Não é permitido alterar identificadores do perfil. | `supabase/migrations/20260619152721_b6a00c86-4d32-4ec8-8d11-fecc433d9cee.sql` |
| `get_table_bloat` | Acesso negado: apenas administradores podem consultar bloat. | `supabase/migrations/20260712184014_472856ac-a9cb-4701-ac4c-a0e6ad43f73f.sql` |
| `monitor_table_bloat` | access denied: admin role required | `supabase/migrations/20260723123522_d6b8d22c-f32c-4adb-b70d-34c526113dc6.sql` |
| `lancamento_contabil_before_update` | Lançamento % está encerrado e não pode ser alterado | `supabase/migrations/20260726144646_f20d43c4-d2ab-4d31-bdf3-a0f412ef0948.sql` |
| `get_cron_jobs` | Acesso negado: apenas administradores podem visualizar automações. | `supabase/migrations/20260728110753_90823653-f205-4c49-97d5-ca8a3fc6b60c.sql` |
| `invocar_regua_cobranca` | Secret regua_cron_secret ausente ou inválido no Vault | `supabase/migrations/20260822115000_agendar_regua_cobranca.sql` |
| `backfill_empresa_id` | backfill_empresa_id: acesso restrito a administradores | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `capture_pg_stat_statements_baseline` | access denied: admin role required | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `delete_cron_job` | Apenas administradores podem remover tarefas agendadas | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `delete_cron_job` | Tarefa agendada % não encontrada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `detectar_duplicidades_financeiras` | empresa_id é obrigatório | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `detectar_duplicidades_financeiras` | Tabela inválida: %. Use contas_pagar ou contas_receber. | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `detectar_duplicidades_financeiras` | Acesso negado à empresa informada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `duplicate_saved_filter` | Não autenticado | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `duplicate_saved_filter` | Preset não encontrado ou sem acesso | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `empresas_unica_padrao` | Uma empresa inativa não pode ser a empresa padrão | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_bloat_history` | Acesso negado: apenas administradores podem consultar histórico de bloat. | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_bloat_snapshots` | Acesso negado: apenas administradores podem consultar snapshots de bloat. | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_catalogos_tributarios_history` | acesso negado: requer papel admin | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_cobertura_fiscal_uf` | Acesso restrito a administradores | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_frontend_error_groups` | acesso negado | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_frontend_error_occurrences` | acesso negado | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_integrity_alerts` | access denied: admin role required | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_performance_alerts_weekly` | Acesso negado: apenas administradores podem consultar tendências. | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_retencoes_pendentes_count` | Empresa nao informada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_retencoes_pendentes_count` | Acesso negado a empresa informada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_retention_history` | acesso negado: requer perfil admin | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_silenciamentos_expirando` | Acesso negado: apenas administradores podem consultar silenciamentos. | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_ultima_carga_fiscal` | Acesso restrito a administradores | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_user_permissions` | Acesso negado: autenticacao requerida | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_user_permissions` | Acesso negado: consulta restrita ao proprio usuario | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_user_roles` | Acesso negado: autenticacao requerida | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `get_user_roles` | Acesso negado: consulta restrita ao proprio usuario | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `nfe_apply_manifestacao` | nfe_nao_encontrada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `pix_template_sync_legacy` | favorecido_nome e tipo_chave_pix são obrigatórios | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `provisionar_usuario_atual` | Autenticação obrigatória para provisionamento | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `purge_old_rows` | purge_old_rows: p_days deve ser >= 1 (recebido %) | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `purge_old_rows` | purge_old_rows: p_batch fora da faixa permitida (1..100000) | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `purge_old_rows` | purge_old_rows: coluna temporal % inexistente em % | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `recarregar_seeds_fiscais` | Origem inválida: % | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `recarregar_seeds_fiscais` | Acesso restrito a administradores | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `registrar_evento_pagar` | Acesso negado: autenticacao requerida | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `registrar_evento_pagar` | Conta nao informada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `registrar_evento_pagar` | Conta a pagar inexistente | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `registrar_evento_pagar` | Acesso negado a empresa da conta informada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `run_observability_rpc` | not authorized | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `run_observability_rpc` | function % not allowed | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `toggle_cron_job` | Apenas administradores podem gerenciar tarefas agendadas | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `toggle_cron_job` | Tarefa agendada % não encontrada | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `webhook_claim` | source is required | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `webhook_mark_failure` | webhook % not found | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `sync_integration_secret_identifier` | integration_secrets exige chave ou nome não vazio | `supabase/migrations/20260827090000_reconciliar_integration_secrets_sem_drop.sql` |
| `claim_frontend_error_alerts` | acesso negado | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `silenciar_alerta_erro_frontend` | acesso negado | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `silenciar_alerta_erro_frontend` | assinatura obrigatoria | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `increment_failed_attempts` | email obrigatório | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `get_catalogos_tributarios_health` | acesso negado: requer papel admin | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `nfe_create_conta_pagar_from_nfe` | NFe % não encontrada | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_create_conta_pagar_from_nfe` | Sem permissão para esta NFe | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_create_conta_pagar_from_nfe` | NFe % sem valor_total válido para gerar conta a pagar | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_link_conta_pagar` | NFe % não encontrada | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_link_conta_pagar` | Sem permissão para esta NFe | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_link_conta_pagar` | Conta a pagar % não encontrada ou removida | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_link_conta_pagar` | Conta a pagar % pertence a outra empresa | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_link_conta_pagar` | NFe já está vinculada à conta % | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_link_conta_pagar` | Conta a pagar % já está vinculada a outra NFe | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_suggest_contas_pagar` | NFe % não encontrada | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_suggest_contas_pagar` | Sem permissão para esta NFe | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_unlink_conta_pagar` | NFe % não encontrada | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `nfe_unlink_conta_pagar` | Sem permissão para esta NFe | `supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql` |
| `certificado_get_password` | Certificado não encontrado | `supabase/migrations/20260903000400_fix_certificado_get_password_idor.sql` |
| `certificado_get_password` | Acesso negado ao certificado informado | `supabase/migrations/20260903000400_fix_certificado_get_password_idor.sql` |
| `desfazer_conciliacao` | not_authenticated | `supabase/migrations/20260903000500_fix_desfazer_conciliacao_user_spoofing.sql` |
| `desfazer_conciliacao` | conciliacao_not_found | `supabase/migrations/20260903000500_fix_desfazer_conciliacao_user_spoofing.sql` |
| `desfazer_conciliacao` | forbidden: conciliacao pertence a outro usuário | `supabase/migrations/20260903000500_fix_desfazer_conciliacao_user_spoofing.sql` |
| `desfazer_conciliacao` | forbidden: empresa inacessível | `supabase/migrations/20260903000500_fix_desfazer_conciliacao_user_spoofing.sql` |
| `auditar_acessos_cross_tenant` | Acesso negado: apenas administradores podem executar a auditoria de acessos. | `supabase/migrations/20260903000700_fix_auditar_cross_tenant_coalesce_ativo.sql` |
| `export_asaas_audit_csv` | Acesso negado: apenas administradores podem exportar auditoria. | `supabase/migrations/20260903000900_fix_export_asaas_audit_csv_idor.sql` |
| `export_asaas_audit_csv` | Acesso negado: empresa não acessível para este usuário. | `supabase/migrations/20260903000900_fix_export_asaas_audit_csv_idor.sql` |
| `reset_failed_attempts` | permission denied: can only reset own login attempts | `supabase/migrations/20260904000500_fix_reset_failed_attempts_authcheck.sql` |
| `segredo_cron` | Segredo interno "%" ausente ou fraco em integration_secrets | `supabase/migrations/20260913120000_corrige_credenciais_automacoes_internas.sql` |
| `chave_anon_vault` | Secret "anon_key" ausente no Vault. Crie-o em Project Settings > Vault com a anon key de bwwbeyolnnzppeuhgkcd. | `supabase/migrations/20260913120000_corrige_credenciais_automacoes_internas.sql` |
| `gerar_darf_retencoes` | not_authenticated | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `gerar_darf_retencoes` | forbidden_empresa_access | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `gerar_darf_retencoes` | nenhuma_retencao_selecionada | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `gerar_darf_retencoes` | retencoes_indisponiveis: % de % retenções estão disponíveis para esta empresa e ainda sem DARF | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `gerar_darf_retencoes` | retencoes_nao_marcadas: % de % linhas afetadas | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `pagar_darf_retencoes` | not_authenticated | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `pagar_darf_retencoes` | darf_nao_pagavel | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `pagar_darf_retencoes` | retencoes_nao_recolhidas: % de % linhas afetadas | `supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql` |
| `atribui_empresa_do_anexo` | anexos_financeiros: usuario % sem vinculo de escrita na empresa % da entidade | `supabase/migrations/20261013120000_anexos_rls_metadados_e_orfaos.sql` |
| `validar_partidas_dobradas` | Partidas não balanceadas no lançamento %: Débitos=% Créditos=% | `supabase/migrations/20261112003647_validar_partidas_dobradas_ativa.sql` |
| `drop_old_partitions` | retention_months deve ser >= 1 | `supabase/migrations/20261113114643_drop_old_partitions_alinha_repo.sql` |
| `reprocess_dlq` | Acesso negado: apenas administradores podem reprocessar DLQ. | `supabase/migrations/20261117053000_reprocess_dlq_reagenda_original.sql` |
| `reprocess_dlq` | DLQ item não encontrado ou já resolvido | `supabase/migrations/20261117053000_reprocess_dlq_reagenda_original.sql` |
| `reprocess_dlq` | Evento em processamento agora (webhooks_log %): aguarde o fim da tentativa atual. | `supabase/migrations/20261117053000_reprocess_dlq_reagenda_original.sql` |
| `webhook_replay` | unauthorized: admin role required to replay webhooks | `supabase/migrations/20261117074000_webhook_replay_resolve_dlq.sql` |
| `webhook_replay` | webhook % not found | `supabase/migrations/20261117074000_webhook_replay_resolve_dlq.sql` |
| `rate_limit_check` | rate_limit_check: _endpoint, _ip e _limit sao obrigatorios | `supabase/migrations/20261118002000_rate_limit_check_atomico.sql` |
| `check_catalogos_tributarios_invariants` | acesso negado: requer papel admin | `supabase/migrations/20261121103000_alinhar_ddl_catalogos.sql` |
| `verificar_totais_ibscbs_nota` | rejeicao_1091_total_divergente_dos_itens | `supabase/migrations/20261122021500_totais_nota_ibscbs.sql` |
| `verificar_totais_ibscbs_por_id` | rejeicao_1091_total_divergente_dos_itens | `supabase/migrations/20261122040000_corrige_trigger_totais_ibscbs_so_header.sql` |
| `sefaz_process_batch` | sefaz_process_batch: kind desconhecido "%" | `supabase/migrations/20261122130000_sefaz_batch_grava_grupo_ibscbs.sql` |
| `reprocessar_creditos_nfe` | chave_acesso invalida: % | `supabase/migrations/20261122140000_rpc_reprocessar_creditos_nfe.sql` |
| `reprocessar_creditos_nfe` | creditos devem ser um array jsonb | `supabase/migrations/20261122140000_rpc_reprocessar_creditos_nfe.sql` |
| `reprocessar_creditos_nfe` | nfe_nao_encontrada: % | `supabase/migrations/20261122140000_rpc_reprocessar_creditos_nfe.sql` |
| `reprocessar_creditos_nfe` | credito_ja_utilizado: % | `supabase/migrations/20261122140000_rpc_reprocessar_creditos_nfe.sql` |
| `reprocessar_creditos_nfe` | creditos_nao_gravados: % de % | `supabase/migrations/20261122140000_rpc_reprocessar_creditos_nfe.sql` |
| `cancelar_nfe_estornar_xml_destacado` | not_authenticated | `supabase/migrations/20261122170000_rpc_cancelar_nfe_estornar_xml_destacado.sql` |
| `cancelar_nfe_estornar_xml_destacado` | nota_nao_encontrada | `supabase/migrations/20261122170000_rpc_cancelar_nfe_estornar_xml_destacado.sql` |
| `cancelar_nfe_estornar_xml_destacado` | forbidden_empresa_access | `supabase/migrations/20261122170000_rpc_cancelar_nfe_estornar_xml_destacado.sql` |
| `cancelar_nfe_estornar_xml_destacado` | forbidden_escrita | `supabase/migrations/20261122170000_rpc_cancelar_nfe_estornar_xml_destacado.sql` |
| `cancelar_nfe_estornar_xml_destacado` | protocolo_obrigatorio | `supabase/migrations/20261122170000_rpc_cancelar_nfe_estornar_xml_destacado.sql` |
| `cancelar_nfe_estornar_xml_destacado` | sefaz_nao_confirmado | `supabase/migrations/20261122170000_rpc_cancelar_nfe_estornar_xml_destacado.sql` |
| `cancelar_nfe_estornar_xml_destacado` | nota_ja_cancelada | `supabase/migrations/20261122170000_rpc_cancelar_nfe_estornar_xml_destacado.sql` |
| `registrar_nfe_com_creditos` | not_authenticated | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | forbidden_empresa_access | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | nota_invalida | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | itens_invalidos | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | colunas_inexistentes_em_notas_fiscais: % | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | colunas_inexistentes_em_notas_fiscais_itens: % | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | nota_sem_campos | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | creditos_nao_gravados: % de % linhas | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `registrar_nfe_com_creditos` | itens_nao_gravados: % de % linhas | `supabase/migrations/20261124095500_rpc_registrar_nfe_grava_itens.sql` |
| `resolve_integrity_alert` | access denied: admin role required | `supabase/migrations/20261129060000_trilha_auditoria_e_monitor_integridade.sql` |
| `validate_user_anomalia_preferences` | toast_duracao_segundos deve estar entre 3 e 30 segundos (recebido: %) | `supabase/migrations/20261130040000_valida_preferencias_anomalia.sql` |
| `validate_user_anomalia_preferences` | toast_severidades_ativas contém valor inválido: % | `supabase/migrations/20261130040000_valida_preferencias_anomalia.sql` |
| `validate_saved_filter_subscription_rules` | rate_limit_max deve estar entre 1 e 100 (recebido: %) | `supabase/migrations/20261130041500_valida_saved_filter_subscription_rules.sql` |
| `validate_saved_filter_subscription_rules` | rate_limit_window_min deve estar entre 1 e 1440 (recebido: %) | `supabase/migrations/20261130041500_valida_saved_filter_subscription_rules.sql` |
| `validate_saved_filter_subscription_rules` | severidades_criticas contém valor inválido: % | `supabase/migrations/20261130041500_valida_saved_filter_subscription_rules.sql` |
| `fn_valida_aprovacao_pedido_compra` | Quem solicitou o pedido não pode aprovar o próprio pedido (segregação de funções). | `supabase/migrations/20261130160000_segregacao_aprovacao_pedidos_compra.sql` |
| `get_retencao_politicas_status` | Acesso negado | `supabase/migrations/20261204130000_get_retencao_politicas_status_exige_admin.sql` |
| `processar_regua_cobranca` | Sem permissão para esta empresa | `supabase/migrations/20261204310000_regua_producao_sem_sucesso_falso.sql` |
| `processar_regua_cobranca` | Execução manual da régua não disponível: a régua roda pelo agendamento diário (cron executar-regua-cobranca-diaria). | `supabase/migrations/20261204310000_regua_producao_sem_sucesso_falso.sql` |
| `get_isolamento_tenant_findings` | Acesso restrito a administradores | `supabase/migrations/20261208120000_rpc_admin_isolamento_tenant.sql` |
| `registrar_bloqueio_duplicidade_pagar_remoto` | supabase.dblink_port não configurado; auditoria de duplicidade desligada | `supabase/migrations/20261209200000_duplicidade_motor_sem_cnpj_e_policy.sql` |
| `fn_sync_valor_pago_movimentacao` | movimentacao vinculada a conta_pagar de outra empresa (%) | `supabase/migrations/20261209210000_sync_valor_pago_nao_ressuscita_titulo.sql` |
| `fn_sync_valor_pago_movimentacao` | movimentacao vinculada a conta_receber de outra empresa (%) | `supabase/migrations/20261209210000_sync_valor_pago_nao_ressuscita_titulo.sql` |
| `invocar_sincronizar_espelho` | Secret sincronizar_espelho ausente ou inválido em integration_secrets | `supabase/migrations/20261211170000_agendar_sincronizar_espelho.sql` |
| `cadastrar_chave_pix_fornecedor` | not_authenticated | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `cadastrar_chave_pix_fornecedor` | fornecedor_inacessivel | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `cadastrar_chave_pix_fornecedor` | fornecedor_sem_cnpj | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `cadastrar_chave_pix_fornecedor` | titular_diferente_do_fornecedor | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `cadastrar_chave_pix_fornecedor` | chave_pix_invalida | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `validar_chave_pix_fornecedor` | not_authenticated | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `validar_chave_pix_fornecedor` | chave_inacessivel | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `validar_chave_pix_fornecedor` | sem_papel_para_validar | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `validar_chave_pix_fornecedor` | chave_nao_pendente | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `validar_chave_pix_fornecedor` | video_validacao_obrigatorio | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `contas_pagar_exige_parcela_liberada` | Parcela aguardando o gatilho "%": ainda não pode ser paga | `supabase/migrations/20261214100100_recebe_pagamento_solicitado.sql` |
| `emitir_token_reset_senha` | acesso_negado | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `emitir_token_reset_senha` | ttl_invalido | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `status_token_reset_senha` | nao_autenticado | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `consumir_token_reset_senha` | nao_autenticado | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `listar_auditoria_reset_senha` | acesso_negado | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `emitir_verificacao_email` | nao_autenticado | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `emitir_verificacao_email` | usuario_sem_email | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `emitir_verificacao_email` | aguarde_reenvio | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `concluir_verificacao_email` | nao_autenticado | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `registrar_evento_cobranca` | Sem permissão para esta empresa | `supabase/migrations/20261214100500_registrar_evento_cobranca_escopo_empresa.sql` |
| `resolver_bloqueio_duplicidade` | Não autenticado | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `resolver_bloqueio_duplicidade` | Ação inválida: use liberar ou confirmar. | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `resolver_bloqueio_duplicidade` | A observação pode ter no máximo 500 caracteres. | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `resolver_bloqueio_duplicidade` | Para liberar, explique o motivo (mínimo 10 caracteres). | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `resolver_bloqueio_duplicidade` | Bloqueio não encontrado. | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `resolver_bloqueio_duplicidade` | Somente administrador ou financeiro pode revisar bloqueios. | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `resolver_bloqueio_duplicidade` | Este bloqueio já foi revisado (situação: %). | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `get_db_gate_findings` | Acesso restrito a administradores | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `get_db_gate_findings` | Gate desconhecido: % | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_tabelas_particionadas` | Acesso restrito a administradores | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_preview_drop_old_partitions` | Acesso restrito a administradores | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_preview_drop_old_partitions` | retention_months deve ser >= 1 | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_preview_drop_old_partitions` | Tabela particionada não encontrada: % | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_drop_old_partitions` | Acesso restrito a administradores | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_drop_old_partitions` | Confirmação inválida: digite o nome da tabela (%) | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_drop_old_partitions` | Tabela particionada não encontrada: % | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_run_daily_cleanup` | Acesso restrito a administradores | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_backfill_empresa_id` | Acesso restrito a administradores | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `admin_backfill_empresa_id` | Confirmação inválida: digite APLICAR para gravar o backfill | `supabase/migrations/20261214143000_admin_gates_banco_e_manutencao.sql` |
| `eventos_painel_entrada_erros` | barramento: somente admin | `supabase/migrations/20261214150000_barramento_painel_rpc.sql` |
| `gerar_alertas_pendencias_conciliacao` | Somente admin ou financeiro pode gerar alertas de pendencia de conciliacao | `supabase/migrations/20261214170000_alertas_pendencia_conciliacao.sql` |
| `anexo_comprovante_so_servidor` | Comprovante de pagamento só é registrado pelo envio de arquivo (upload-anexo) | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `registrar_pagamento_nao_realizado` | Sem permissão para registrar pagamento não realizado | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `registrar_pagamento_nao_realizado` | Conta a pagar não encontrada | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `registrar_pagamento_nao_realizado` | Conta cancelada não tem pagamento a realizar | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `registrar_pagamento_nao_realizado` | Pagamento não realizado exige um dos motivos: % | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `registrar_pagamento_nao_realizado` | Esta conta já tem um pagamento não realizado em aberto | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `resolver_pagamento_nao_realizado` | Sem permissão para resolver pagamento não realizado | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `resolver_pagamento_nao_realizado` | Informe como o pagamento foi resolvido | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `resolver_pagamento_nao_realizado` | Ocorrência não encontrada ou já resolvida | `supabase/migrations/20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql` |
| `arquivar_competencia_financeira` | Somente administrador ou financeiro pode arquivar. | `supabase/migrations/20261220130000_folha_faturamento_acesso_e_arquivo.sql` |
| `arquivar_competencia_financeira` | Tabela não permitida. | `supabase/migrations/20261220130000_folha_faturamento_acesso_e_arquivo.sql` |
| `arquivar_competencia_financeira` | Mês não encontrado. | `supabase/migrations/20261220130000_folha_faturamento_acesso_e_arquivo.sql` |
| `saldo_aberto_titulo` | permission denied: titulo fora das empresas do usuario | `supabase/migrations/20261224002000_seg_fecha_rpcs_expostas.sql` |
| `r2top5_limpa_tentativas` | permission denied: can only clear own login attempts | `supabase/migrations/20261224002000_seg_fecha_rpcs_expostas.sql` |
| `r2top5_registra_tentativa_falha` | r2top5_registra_tentativa_falha: limite de requisicoes | `supabase/migrations/20261224002000_seg_fecha_rpcs_expostas.sql` |
| `capture_slow_queries` | access denied: admin role required | `supabase/migrations/20261226210000_pausa_rotinas_de_expurgo.sql` |
| `snapshot_table_bloat` | access denied: admin role required | `supabase/migrations/20261226210000_pausa_rotinas_de_expurgo.sql` |
| `eventos_painel_reenfileirar` | barramento: somente admin | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_reenfileirar` | barramento: informe o evento e o destino | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_reenfileirar` | barramento: entrega % para % não está morta nem com erro (ou não existe) | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_reprocessar_entrada` | barramento: somente admin | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_reprocessar_entrada` | barramento: evento % não está na caixa de entrada | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_destino_salvar` | barramento: somente admin | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_destino_ativar` | barramento: somente admin | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_resumo` | barramento: somente admin | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_fila` | barramento: somente admin | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_fila` | barramento: status inválido (%) | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `eventos_painel_destinos` | barramento: somente admin | `supabase/migrations/20261226240000_kit_0207_adocao_barramento_e_tarefas.sql` |
| `analises_credito_exige_campos` | sinal_obrigatorio | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `analises_credito_exige_campos` | modo_fiscal_obrigatorio | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `analises_credito_exige_campos` | modo_fiscal_sem_alinhamento | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `analises_credito_exige_campos` | motivo_recusa_obrigatorio | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `analises_credito_exige_campos` | parecer_obrigatorio | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `analises_credito_exige_campos` | sinal_ja_decidido | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `analises_credito_exige_campos` | modo_fiscal_so_por_alteracao_registrada | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `alterar_modo_fiscal_pedido` | sem_permissao | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `alterar_modo_fiscal_pedido` | motivo_obrigatorio | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `alterar_modo_fiscal_pedido` | analise_nao_encontrada | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `alterar_modo_fiscal_pedido` | analise_nao_aprovada | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `alterar_modo_fiscal_pedido` | modo_fiscal_sem_mudanca | `supabase/migrations/20261228090000_decisao_do_pedido_sinal_e_modo_fiscal.sql` |
| `registrar_devolucao_sinal` | sem_permissao | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `registrar_devolucao_sinal` | motivo_obrigatorio | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `registrar_devolucao_sinal` | titulo_nao_encontrado | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `registrar_devolucao_sinal` | pedido_com_clientes_diferentes | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `registrar_devolucao_sinal` | nada_a_devolver | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `anular_devolucao_sinal` | sem_permissao | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `anular_devolucao_sinal` | motivo_obrigatorio | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `anular_devolucao_sinal` | devolucao_nao_encontrada | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `anular_devolucao_sinal` | devolucao_ja_paga_ou_anulada | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `contas_pagar_protege_devolucao` | devolucao_nao_se_exclui | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `contas_pagar_protege_devolucao` | devolucao_integral_nao_muda | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `contas_pagar_protege_devolucao` | devolucao_incompleta | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `contas_pagar_protege_devolucao` | Devolução de sinal exige aprovação na alçada | `supabase/migrations/20261228100000_devolucao_integral_do_sinal.sql` |
| `contas_pagar_campos_do_banco` | Pagamento feito não se edita na conta | `supabase/migrations/20261228160400_alcada_diretora_financeira_e_soma_do_dia.sql` |
| `movimentacao_de_pagamento` | Lançamento de pagamento não se altera | `supabase/migrations/20261228160400_alcada_diretora_financeira_e_soma_do_dia.sql` |
| `movimentacao_de_pagamento` | Lançamento de pagamento não se altera | `supabase/migrations/20261228160400_alcada_diretora_financeira_e_soma_do_dia.sql` |
| `transferencia_so_pelo_servidor` | Transferência de pagamento só é gravada pelo servidor | `supabase/migrations/20261228160400_alcada_diretora_financeira_e_soma_do_dia.sql` |
| `salvar_nfe_autorizada` | not_authenticated | `supabase/migrations/20261229110000_nota_credito_e_meta_com_data_de_alteracao.sql` |
| `salvar_nfe_autorizada` | forbidden_empresa_access | `supabase/migrations/20261229110000_nota_credito_e_meta_com_data_de_alteracao.sql` |
| `salvar_nfe_autorizada` | itens_devem_ser_array_jsonb | `supabase/migrations/20261229110000_nota_credito_e_meta_com_data_de_alteracao.sql` |
| `salvar_nfe_autorizada` | nota_invalida | `supabase/migrations/20261229110000_nota_credito_e_meta_com_data_de_alteracao.sql` |
| `salvar_nfe_autorizada` | colunas_inexistentes_em_notas_fiscais: % | `supabase/migrations/20261229110000_nota_credito_e_meta_com_data_de_alteracao.sql` |
| `salvar_nfe_autorizada` | nota_sem_campos | `supabase/migrations/20261229110000_nota_credito_e_meta_com_data_de_alteracao.sql` |
| `validar_duplicidade_financeira` | DUPLICIDADE_DETECTADA: % | `supabase/migrations/20261229110100_duplicidade_diz_qual_conta.sql` |
| `validar_duplicidade_financeira` | DUPLICIDADE_DETECTADA: % | `supabase/migrations/20261229110100_duplicidade_diz_qual_conta.sql` |
| `validar_duplicidade_financeira` | DUPLICIDADE_DETECTADA: % | `supabase/migrations/20261229110100_duplicidade_diz_qual_conta.sql` |
| `definir_empresa_padrao` | Apenas administradores podem definir a empresa padrão | `supabase/migrations/20261229160100_escopo_do_administrador.sql` |
| `definir_empresa_padrao` | Empresa inexistente | `supabase/migrations/20261229160100_escopo_do_administrador.sql` |
| `definir_empresa_padrao` | Empresa inativa não pode ser a padrão | `supabase/migrations/20261229160100_escopo_do_administrador.sql` |
| `get_asaas_payment_stats` | Acesso negado: usuário sem vínculo com a empresa informada. | `supabase/migrations/20261229160100_escopo_do_administrador.sql` |
| `get_performance_alerts` | Acesso negado: apenas administradores podem consultar alertas de performance. | `supabase/migrations/20261229170000_avisos_que_chegam.sql` |
| `get_cron_run_history` | Acesso negado: apenas administradores podem consultar execuções agendadas. | `supabase/migrations/20261229170000_avisos_que_chegam.sql` |
| `avisos_externos_situacao` | Apenas administradores | `supabase/migrations/20261229170000_avisos_que_chegam.sql` |
| `testar_aviso_externo` | Apenas administradores | `supabase/migrations/20261229170000_avisos_que_chegam.sql` |
| `testar_aviso_externo` | Espere um minuto para testar de novo | `supabase/migrations/20261229170000_avisos_que_chegam.sql` |
| `contas_pagar_registro_da_alcada` | Conta a pagar nasce em aberto | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `contas_pagar_registro_da_alcada` | Conta com pagamento não é excluída | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `contas_pagar_registro_da_alcada` | Quem lançou a conta não muda | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `contas_pagar_registro_da_alcada` | Conta de fornecedor não fica sem fornecedor | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `contas_pagar_registro_da_alcada` | O fornecedor de conta com pagamento não muda | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `contas_pagar_registro_da_alcada` | O fornecedor de conta com pagamento não muda | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `contas_pagar_registro_da_alcada` | Conta paga não aumenta de valor | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `contas_pagar_fornecedor_cadastrado` | Pagamento exige fornecedor cadastrado | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `definir_exigencia_fornecedor` | Só o administrador muda esta regra | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `definir_exigencia_fornecedor` | Informe a categoria para a isenção, e nenhuma para o bloqueio | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `definir_exigencia_fornecedor` | Categoria de despesa não encontrada | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `categoria_dispensada_so_admin` | Só o administrador muda categoria dispensada de fornecedor | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `buscar_fornecedor_do_singu` | sem_permissao | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `usar_fornecedor_do_singu` | sem_permissao | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `usar_fornecedor_do_singu` | Fornecedor não encontrado na lista do Singu | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |
| `movimentacao_desfeita_protegida` | Pagamento desfeito não se altera | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `movimentacao_desfeita_protegida` | Pagamento só se desfaz com pedido e confirmação | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `movimentacao_desfeita_protegida` | Quem registrou o lançamento não muda | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `pedir_desfazer_pagamento` | Pagamento não encontrado | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `pedir_desfazer_pagamento` | % | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `pedir_desfazer_pagamento` | Escreva o motivo | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `pedir_desfazer_pagamento` | Já existe um pedido para desfazer este pagamento | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `decidir_desfazer_pagamento` | Pedido não encontrado | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `decidir_desfazer_pagamento` | Este pedido já foi decidido | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `decidir_desfazer_pagamento` | Quem pediu não confirma | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `decidir_desfazer_pagamento` | Quem registrou o pagamento não confirma | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `decidir_desfazer_pagamento` | alcada_insuficiente | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `decidir_desfazer_pagamento` | Escreva o motivo da recusa | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `decidir_desfazer_pagamento` | % | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `pagamentos_da_conta` | Conta não encontrada | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `singu_empresa` | % sem singu_empresa_id ou versao_registro | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `singu_empresa` | % sem nome da empresa | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `singu_chave_pix` | % incompleto: fornecedor, chave ou tipo | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `singu_chave_pix` | fornecedor.chave_pix.validada sem titular, gravação ou data da validação | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `fornecedor_do_singu_nao_se_edita` | O vínculo com o Singu é feito ao escolher o fornecedor na lista | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| `fornecedor_do_singu_nao_se_edita` | O vínculo com o Singu é feito ao escolher o fornecedor na lista | `supabase/migrations/20261229170300_desfazer_pagamento_e_cadastro_do_singu.sql` |
| … +233 linhas — lista completa em `context.json` | | |

## E. Estados, máquinas de estado e transições

### E.1 Colunas de status no banco

| Tabela | Coluna | Valores permitidos (enum/CHECK) | Default |
|---|---|---|---|
| `clientes` | `estado` | **livre (sem enum/CHECK)** |  |
| `fornecedores` | `estado` | **livre (sem enum/CHECK)** |  |
| `contas_pagar` | `status` | `cancelado`, `pago`, `parcial`, `pendente`, `vencido` | `pendente` |
| `contas_receber` | `status` | `cancelado`, `em_acordo`, `pago`, `parcial`, `pendente`, `vencido` | `pendente` |
| `contas_receber` | `etapa_cobranca` | **livre (sem enum/CHECK)** |  |
| `empresas` | `estado` | **livre (sem enum/CHECK)** |  |
| `transacoes_bancarias` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `notas_fiscais` | `status` | **livre (sem enum/CHECK)** | `emitida` |
| `alertas` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `solicitacoes_aprovacao` | `status` | `rejeitado` | `pendente` |
| `historico_relatorios` | `status` | `erro`, `parcial`, `sucesso` | `sucesso` |
| `bitrix_sync_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `boletos` | `status` | `cancelado`, `enviado`, `pago`, `pendente`, `vencido` | `emitido` |
| `boletos` | `bitrix_status` | **livre (sem enum/CHECK)** |  |
| `historico_cobranca` | `status` | `entregue`, `enviado`, `falhou`, `lido`, `pendente` |  |
| `historico_cobranca` | `etapa` | **livre (sem enum/CHECK)** |  |
| `historico_cobranca` | `etapa_anterior` | **livre (sem enum/CHECK)** |  |
| `historico_cobranca` | `etapa_nova` | **livre (sem enum/CHECK)** |  |
| `expert_conversations` | `status` | **livre (sem enum/CHECK)** |  |
| `alertas_preditivos` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `open_finance_consents` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `pagamentos_recorrentes` | `status` | **livre (sem enum/CHECK)** |  |
| `regua_cobranca` | `etapa` | **livre (sem enum/CHECK)** |  |
| `historico_cobranca_whatsapp` | `status` | **livre (sem enum/CHECK)** | `enviado` |
| `acordos_parcelamento` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `parcelas_acordo` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `password_reset_requests` | `status` | `approved`, `pending`, `rejected` | `pendente` |
| `apuracoes_tributarias` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `creditos_tributarios` | `status` | **livre (sem enum/CHECK)** | `disponivel` |
| `operacoes_tributaveis` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `split_payment_transacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `apuracoes_irpj_csll` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `prejuizos_fiscais` | `status` | **livre (sem enum/CHECK)** | `disponivel` |
| `retencoes_fonte` | `status` | `cancelado`, `compensado`, `pendente`, `recolhido` | `pendente` |
| `darfs` | `status` | `cancelado`, `gerado`, `pago`, `vencido` | `gerado` |
| `alertas_tributarios` | `status` | **livre (sem enum/CHECK)** |  |
| `per_dcomp` | `status` | `aguardando_transmissao`, `cancelado`, `deferido`, `em_analise`, `indeferido`, `rascunho`, `transmitido` | `rascunho` |
| `asaas_payments` | `status` | **livre (sem enum/CHECK)** | `PENDING` |
| `bling_sync_logs` | `status` | `erro`, `executando`, `parcial`, `pendente`, `sucesso` | `pendente` |
| `transferencias` | `status` | `cancelado`, `concluido`, `realizado` | `concluido` |
| `conciliacoes` | `status` | **livre (sem enum/CHECK)** | `em_andamento` |
| `webhooks_log` | `status` | `dead`, `failed`, `pending`, `processing`, `retrying`, `success` | `received` |
| `templates_cobranca` | `etapa` | **livre (sem enum/CHECK)** |  |
| `fila_cobrancas` | `etapa` | **livre (sem enum/CHECK)** |  |
| `fila_cobrancas` | `status` | `cancelado`, `enviado`, `falhou`, `pendente` | `pendente` |
| `execucoes_cobranca` | `etapa` | **livre (sem enum/CHECK)** |  |
| `execucoes_cobranca` | `status` | **livre (sem enum/CHECK)** | `enviado` |
| `negativacoes` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `protestos` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `protestos` | `estado_cartorio` | **livre (sem enum/CHECK)** |  |
| `cnpja_cache` | `situacao_cadastral` | **livre (sem enum/CHECK)** |  |
| `convites_contador` | `status` | **livre (sem enum/CHECK)** |  |
| `verificacoes_conformidade` | `status` | **livre (sem enum/CHECK)** |  |
| `fechamentos_tributarios` | `status` | `aberto`, `em_revisao`, `fechado`, `reaberto` | `aberto` |
| `notas_fiscais_ocr` | `status` | `erro`, `pendente`, `processada`, `processando`, `sucesso` | `processada` |
| `solicitacoes_lgpd` | `status` | `aberta`, `atendida`, `em_analise`, `rejeitada` | `aberta` |
| `anomalias_detectadas` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `acoes_recomendadas` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `user_onboarding_progress` | `last_step` | **livre (sem enum/CHECK)** |  |
| `sso_login_attempts` | `state` | **livre (sem enum/CHECK)** |  |
| `lancamentos_contabeis` | `status` | `ativo`, `cancelado`, `confirmado` | `ativo` |
| `sped_contabil_arquivos` | `status` | `cancelado`, `gerado`, `rejeitado`, `transmitido` | `gerado` |
| `sso_sandbox_runs` | `status` | **livre (sem enum/CHECK)** |  |
| `anomalia_detection_runs` | `status` | **livre (sem enum/CHECK)** | `queued` |
| `anomalia_detection_runs` | `current_step` | **livre (sem enum/CHECK)** |  |
| `scim_setup_checklist` | `etapa` | **livre (sem enum/CHECK)** |  |
| `scim_setup_checklist` | `status` | **livre (sem enum/CHECK)** |  |
| `anomalia_toast_eventos` | `status` | **livre (sem enum/CHECK)** | `sent` |
| `notification_history` | `status` | `failed`, `queued`, `sent` | `sent` |
| `execucoes_regua_cobranca` | `etapa` | **livre (sem enum/CHECK)** |  |
| `execucoes_regua_cobranca` | `status` | `erro`, `falha`, `ignorado`, `processando`, `sucesso` |  |
| `logs_conciliacao_retroativa` | `status` | **livre (sem enum/CHECK)** | `processando` |
| `divergencias_conciliacao` | `status` | **livre (sem enum/CHECK)** | `aberta` |
| `eventos_contabilizacao_log` | `status` | `duplicado`, `erro`, `sem_regra`, `simulado`, `sucesso` |  |
| `elisao_creditos_auditoria` | `status_aprovacao` | `aprovado`, `pendente`, `rejeitado` | `pendente` |
| `elisao_tarefas_acionaveis` | `status` | `cancelada`, `concluida`, `em_andamento`, `pendente` | `pendente` |
| `elisao_tarefas_acionaveis` | `bitrix_sync_status` | `erro`, `nao_sincronizado`, `sincronizado`, `sincronizando` | `nao_sincronizado` |
| `regua_cobranca_status` | `status_cobranca` | **livre (sem enum/CHECK)** |  |
| `regua_cobranca_status` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `asaas_sync_queue` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `asaas_audit_trail` | `new_status` | **livre (sem enum/CHECK)** |  |
| `asaas_audit_trail` | `previous_status` | **livre (sem enum/CHECK)** |  |
| `asaas_transfers` | `status` | **livre (sem enum/CHECK)** | `PENDING` |
| `asaas_reconciliation_suggestions` | `status` | **livre (sem enum/CHECK)** | `PENDING` |
| `bloqueios_duplicidade` | `status` | **livre (sem enum/CHECK)** |  |
| `planos_acao` | `status` | `cancelado`, `concluido`, `em_andamento`, `pendente` | `pendente` |
| `pedidos_compra` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `whatsapp_conversas` | `status` | **livre (sem enum/CHECK)** | `enviado` |
| `sessoes_conciliacao` | `status` | **livre (sem enum/CHECK)** | `aberta` |
| `contratos` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `webhook_simulation_runs` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `cron.job_run_details` | `status` | **livre (sem enum/CHECK)** |  |
| `sefaz_dfe_cursor` | `ultimo_status` | **livre (sem enum/CHECK)** |  |
| `nfe_recebidas` | `manifestacao_status` | `pendente`, `ciencia`, `confirmada`, `desconhecida`, `nao_realizada` | `pendente` |
| `nfe_recebidas` | `situacao_nfe` | **livre (sem enum/CHECK)** |  |
| `nfe_eventos` | `status_retorno` | **livre (sem enum/CHECK)** |  |
| `ci_security_gate_events` | `expected_state` | **livre (sem enum/CHECK)** |  |
| `entregas_obrigacoes` | `status` | `dispensada`, `entregue`, `pendente`, `retificada` | `pendente` |
| `digest_envios_log` | `situacao` | `enviado`, `falhou`, `ignorado`, `simulado` |  |
| `catalogos_tributarios_health_history` | `status` | **livre (sem enum/CHECK)** |  |
| `catalogos_fiscais_cargas` | `status` | `erro`, `ok`, `sem_alteracao` | `ok` |
| `simulacoes` | `status` | **livre (sem enum/CHECK)** |  |
| `oportunidades_elisao` | `status` | `aprovada`, `descartada`, `em_analise`, `em_execucao`, `identificada`, `implementada` | `identificada` |
| `bitrix24_stage_mappings` | `lalamove_status` | **livre (sem enum/CHECK)** |  |
| `bitrix24_stage_mappings` | `bitrix_stage_name` | **livre (sem enum/CHECK)** |  |
| `bitrix24_stage_mappings` | `status_interno` | **livre (sem enum/CHECK)** |  |
| `alerts_sent` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `cron_job_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `analises_credito` | `status` | `aprovado`, `em_analise`, `pendente`, `reprovado` | `pendente` |
| `analises_credito` | `callback_status` | `enviado`, `falhou`, `nao_aplicavel`, `pendente` | `pendente` |
| `analises_credito` | `modo_fiscal_callback_status` | `enviado`, `falhou`, `nao_aplicavel`, `pendente` | `nao_aplicavel` |
| `espelho_empresas` | `estado` | **livre (sem enum/CHECK)** |  |
| `espelho_colaboradores` | `status` | **livre (sem enum/CHECK)** |  |
| `fornecedor_chaves_pix` | `status` | `pendente`, `revogada`, `validada` | `pendente` |
| `outbox_entregas` | `status` | `entregue`, `enviando`, `erro`, `morto`, `pendente` | `pendente` |
| `pagamento_solicitado_parcelas` | `liberacao_status` | `aguardando_gatilho`, `liberada` |  |
| `fornecedor_creditos` | `status` | `ativo`, `cancelado`, `esgotado` | `ativo` |
| `acesso_usuario` | `situacao` | **livre (sem enum/CHECK)** |  |
| `tarefa_colunas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` |  |
| `tarefas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` | `todo` |
| `tarefa_robo_execucoes` | `status` | `erro`, `ignorada`, `morta`, `ok`, `pendente` | `pendente` |
| `tarefa_robo_passos` | `status` | `desfeito`, `erro`, `ok`, `pulado`, `sem_destino` |  |
| `devolucoes_sinal` | `status` | `anulada`, `devolvida`, `pendente` | `pendente` |
| `tarefa_ferias` | `situacao` | `cancelada`, `encerrada`, `marcada` |  |
| `transferencias_canceladas` | `status` | `cancelado`, `confirmado`, `pendente`, `recusado` | `pendente` |
| `creditos_sinal` | `status` | `aberto`, `anulado`, `usado` | `aberto` |
| `_res` | `estado` | **livre (sem enum/CHECK)** |  |
| `pagamentos_desfeitos` | `status` | **livre (sem enum/CHECK)** |  |
| `pagamentos_sem_cadastro` | `situacao` | **livre (sem enum/CHECK)** |  |
| `registro_operacional` | `status` | **livre (sem enum/CHECK)** |  |

### E.2 Mapas de transição declarados no código

_nenhum mapa explícito encontrado — transições só existem implicitamente nos `if`s (veja E.3)_

### E.3 Valores de status usados no código (escreve / compara / filtra)

| Campo | Valor | Uso | Onde |
|---|---|---|---|
| `type` | `ArrayExpression` | compara | `eslint-rules/no-literal-query-key.js`<br>`eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `ArrayPattern` | compara | `eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `ArrowFunctionExpression` | compara | `eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `AwaitExpression` | compara | `eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `CallExpression` | compara | `eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/no-unescaped-postgrest-or.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `ChainExpression` | compara | `eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `ConditionalExpression` | compara | `eslint-rules/icon-button-needs-label.js`<br>`eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `FunctionExpression` | compara | `eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `INVALID_UUID` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `Identifier` | compara | `eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-literal-query-key.js`<br>`eslint-rules/no-locale-sem-idioma.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>… +2 |
| `type` | `JSXAttribute` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXElement` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXEmptyExpression` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXExpressionContainer` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXFragment` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXIdentifier` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXMemberExpression` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXSpreadAttribute` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `JSXText` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `Literal` | compara | `eslint-rules/icon-button-needs-label.js`<br>`eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-literal-query-key.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `LogicalExpression` | compara | `eslint-rules/icon-button-needs-label.js` |
| `type` | `MALFORMED` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `MISSING_FIELDS` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `MemberExpression` | compara | `eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-locale-sem-idioma.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/no-unescaped-postgrest-or.js` |
| `type` | `ObjectPattern` | compara | `eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `PAYMENT_CONFIRMED` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `PAYMENT_OVERDUE` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `PAYMENT_RECEIVED` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `PAYMENT_REFUNDED` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `POP` | compara, escreve | `src/lib/navigation.ts` |
| `type` | `Property` | compara | `eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `REPLACE` | compara | `src/lib/navigation.ts` |
| `type` | `RestElement` | compara | `eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `SQL_INJECTION` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `SpreadElement` | compara | `eslint-rules/no-unchecked-supabase-result.js` |
| `type` | `TRANSFER_DONE` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `TRANSFER_FAILED` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `TSAsExpression` | compara | `eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-literal-query-key.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `TSNonNullExpression` | compara | `eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-literal-query-key.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `TSSatisfiesExpression` | compara | `eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-literal-query-key.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`eslint-rules/query-handles-error.js` |
| `type` | `TemplateLiteral` | compara | `eslint-rules/icon-button-needs-label.js`<br>`eslint-rules/no-unescaped-postgrest-or.js` |
| `type` | `UnaryExpression` | compara | `eslint-rules/no-floating-supabase-write.js` |
| `type` | `User` | escreve | `supabase/functions/scim-server/index.ts` |
| `type` | `Variable` | compara | `eslint-rules/no-unescaped-postgrest-or.js` |
| `type` | `XSS` | escreve | `supabase/functions/webhook-simulator/index.ts` |
| `type` | `agendar_cobranca` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `alerta` | compara, escreve | `src/components/expert/ProactiveSuggestions.tsx` |
| `type` | `alertas-orcamento` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `all` | compara, escreve | `src/components/alertas/AlertaComponents.tsx` |
| `type` | `analisar_fluxo` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `aprovacoes` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `aprovar_pagamento` | compara | `src/components/expert/ExpertChatMessages.tsx`<br>`src/hooks/useExpertActions.ts` |
| `type` | `array` | escreve | `src/lib/ofx-parser/xlsx.ts`<br>`supabase/functions/_shared/zod-json-schema.ts`<br>`supabase/functions/analise-fluxo-ia/index.ts` |
| `type` | `atualizar_score_cliente` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `audit` | compara, escreve | `src/components/contas-receber/DrawerTimelineTab.tsx` |
| `type` | `authentication` | escreve | `supabase/functions/_shared/webauthn-regras_test.ts` |
| `type` | `barras` | escreve | `src/components/boletos/BoletoBarcode.tsx` |
| `type` | `bling-financeiro` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `bling-nfe` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `blob` | escreve | `src/lib/sped-zip.ts` |
| `type` | `boolean` | escreve | `supabase/functions/_shared/zod-json-schema.ts`<br>`supabase/functions/scim-server/index.ts` |
| `type` | `change` | escreve | `src/hooks/useNetworkStatus.ts` |
| `type` | `checkbox` | compara | `src/hooks/useZodForm.ts` |
| `type` | `click` | compara | `src/lib/sound-feedback.ts` |
| `type` | `cnpj` | compara, escreve | `src/lib/brazilian-validators/pix.ts`<br>`src/lib/masks.ts` |
| `type` | `color` | compara, escreve | `src/components/ui/ux-validator/helpers.tsx` |
| `type` | `compensacao` | escreve | `src/components/conciliacao/ConciliacaoAuditPanel.tsx` |
| `type` | `complex` | escreve | `supabase/functions/scim-server/index.ts` |
| `type` | `composicao` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `consultar_cliente` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `consultar_fornecedor` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `consultar_saldos` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `consultar_vencimentos` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `cpf` | compara, escreve | `src/lib/brazilian-validators/pix.ts`<br>`src/lib/masks.ts` |
| `type` | `criar_alerta` | compara | `src/components/expert/ExpertChatMessages.tsx`<br>`src/hooks/useExpertActions.ts` |
| `type` | `criar_conta_pagar` | compara | `src/hooks/useExpertActions.ts`<br>`src/pages/Expert.tsx` |
| `type` | `criar_conta_receber` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `critical` | compara, escreve | `src/components/audit/AuditSecurityAlerts.tsx`<br>`src/pages/AuditLogs.tsx`<br>`src/pages/AuditLogsFiltros.tsx` |
| `type` | `date` | escreve | `src/components/tributario/dashboard/nf-ocr/NotaFiscalOCRForm.tsx` |
| `type` | `disabled` | escreve | `supabase/functions/_shared/ia.ts`<br>`supabase/functions/_shared/ia_test.ts` |
| `type` | `divergencia` | compara, escreve | `src/components/conciliacao/ConciliacaoAuditPanel.tsx`<br>`src/components/conciliacao/ConciliacaoAuditPanelConteudo.tsx` |
| `type` | `dragenter` | compara | `src/components/conciliacao/ImportarExtratoDialog.tsx`<br>`src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| `type` | `dragleave` | compara | `src/components/conciliacao/ImportarExtratoDialog.tsx`<br>`src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| `type` | `dragover` | compara | `src/components/conciliacao/ImportarExtratoDialog.tsx`<br>`src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| `type` | `email` | compara | `src/lib/brazilian-validators/pix.ts` |
| `type` | `error` | compara, escreve | `src/components/contabilidade/SpedEcdWizard.tsx`<br>`src/components/contabilidade/sped-contabil/SpedHistoricoRow.tsx`<br>`src/components/contabilidade/sped-ecf-historico/HistoricoRow.tsx`<br>`src/components/contabilidade/sped-ecf-wizard/Step2Validacoes.tsx`<br>`src/components/nfe/SefazMonitor.tsx`<br>… +1 |
| `type` | `event` | escreve | `src/components/contas-receber/DrawerTimelineTab.tsx`<br>`supabase/functions/_shared/edge-observability.ts` |
| `type` | `failure_count` | compara, escreve | `src/components/nfe/AutoContingenciaConfig.tsx`<br>`src/components/nfe/SefazMonitor.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRulesList.tsx`<br>`src/lib/sefaz-contingency/constants.ts`<br>… +2 |
| `type` | `file` | compara, escreve | `src/components/ui/tree-view.tsx` |
| `type` | `fluxo-caixa` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `folder` | compara | `src/components/ui/tree-view.tsx` |
| `type` | `function` | escreve | `supabase/functions/analise-fluxo-ia/index.ts`<br>`supabase/functions/copilot-global/index.ts`<br>`supabase/functions/processar-nf-ocr/index.ts` |
| `type` | `gerar_boleto` | compara | `src/hooks/useExpertActions.ts` |
| `type` | `gerar_relatorio` | compara | `src/components/expert/ExpertChatMessages.tsx`<br>`src/hooks/useExpertActions.ts` |
| `type` | `image_url` | escreve | `supabase/functions/analyze-document/index.ts`<br>`supabase/functions/processar-nf-ocr/index.ts` |
| `type` | `info` | compara | `src/components/nfe/sefaz-monitor/SefazAlertsPanel.tsx` |
| `type` | `json_object` | escreve | `supabase/functions/gerar-acoes-recomendadas/index.ts` |
| `type` | `kpi-saldo` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `kpi-vencidas` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `latency` | compara, escreve | `src/components/nfe/AutoContingenciaConfig.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRulesList.tsx`<br>`src/lib/sefaz-contingency/constants.ts`<br>`src/lib/sefaz-contingency/rules.ts` |
| `type` | `light` | escreve | `src/components/ui/micro-interactions.helpers.ts` |
| `type` | `listar_aprovacoes` | compara | `src/components/expert/ExpertChatMessages.tsx`<br>`src/hooks/useExpertActions.ts` |
| `type` | `lote` | compara, escreve | `src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx`<br>`src/components/contabilidade/contabilizacao-automatica/types.ts`<br>`src/components/contabilidade/contabilizacao-automatica/useContabilizacaoMutations.ts` |
| `type` | `magiclink` | escreve | `supabase/functions/sso-callback/index.ts` |
| `type` | `nav` | compara, escreve | `public/sw-push.js`<br>`public/sw.js`<br>`src/lib/sw-nav.ts` |
| `type` | `navegar` | compara | `src/components/expert/ExpertChatMessages.tsx`<br>`src/hooks/useExpertActions.ts` |
| `type` | `null` | escreve | `supabase/functions/_shared/zod-json-schema.ts` |
| `type` | `number` | compara, escreve | `src/hooks/useZodForm.ts`<br>`supabase/functions/_shared/zod-json-schema.ts`<br>`supabase/functions/analise-fluxo-ia/index.ts`<br>`supabase/functions/processar-nf-ocr/index.ts` |
| `type` | `oauthbearertoken` | escreve | `supabase/functions/scim-server/index.ts` |
| `type` | `object` | escreve | `eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`supabase/functions/_shared/zod-json-schema.ts`<br>`supabase/functions/analise-fluxo-ia/index.ts`<br>`supabase/functions/copilot-global/index.ts`<br>… +1 |
| `type` | `oidc` | escreve | `supabase/functions/sso-initiate/index.ts` |
| `type` | `oportunidade` | compara, escreve | `src/components/expert/ProactiveSuggestions.tsx` |
| `type` | `otimizacao` | compara, escreve | `src/components/expert/ProactiveSuggestions.tsx` |
| `type` | `pagar` | compara, escreve | `src/components/boletos/NovoBoletoForm.tsx` |
| `type` | `phone` | compara | `src/lib/brazilian-validators/pix.ts` |
| `type` | `previsao-ia` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `problem` | escreve | `eslint-rules/icon-button-needs-label.js`<br>`eslint-rules/no-date-only-constructor.js`<br>`eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-locale-sem-idioma.js`<br>`eslint-rules/no-raw-white-alpha.js`<br>… +3 |
| `type` | `public-key` | escreve | `src/hooks/useWebAuthn.ts`<br>`src/lib/passkeys/regras.ts` |
| `type` | `random` | compara | `src/lib/brazilian-validators/pix.ts` |
| `type` | `react-error-boundary` | escreve | `src/lib/error-tracking.ts` |
| `type` | `receber` | compara, escreve | `src/components/bi/BIDrillDown.tsx`<br>`src/components/boletos/NovoBoletoForm.tsx` |
| `type` | `receita` | compara, escreve | `src/components/ui/rank-badge.tsx` |
| `type` | `region` | escreve | `src/hooks/useGeoBlocks.ts` |
| `type` | `registration` | escreve | `supabase/functions/_shared/webauthn-regras_test.ts` |
| `type` | `risco` | compara, escreve | `src/components/expert/ProactiveSuggestions.tsx` |
| `type` | `saml` | escreve | `supabase/functions/sso-initiate/index.ts` |
| `type` | `schedule` | compara, escreve | `src/components/nfe/AutoContingenciaConfig.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRulesList.tsx`<br>`src/lib/sefaz-contingency/constants.ts`<br>`src/lib/sefaz-contingency/rules.ts` |
| `type` | `server` | escreve | `src/lib/edge-function-error.ts` |
| `type` | `signup` | escreve | `src/components/profile/VerificacaoEmailCard.tsx` |
| `type` | `single` | compara, escreve | `src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx`<br>`src/components/contabilidade/contabilizacao-automatica/types.ts`<br>`src/components/contabilidade/contabilizacao-automatica/useContabilizacaoMutations.ts` |
| `type` | `spring` | escreve | `src/components/alertas/AlertaComponents.tsx`<br>`src/components/auth/AuthBackground.tsx`<br>`src/components/auth/ForgotPasswordForm.tsx`<br>`src/components/cobranca/CobrancaKpis.tsx`<br>`src/components/cobranca/MetricasPorCanal.tsx`<br>… +51 |
| `type` | `sso-slo-initiated` | compara, escreve | `src/lib/sso-sync.ts` |
| `type` | `string` | escreve | `eslint-rules/no-floating-supabase-write.js`<br>`eslint-rules/no-unchecked-supabase-result.js`<br>`supabase/functions/_shared/zod-json-schema.ts`<br>`supabase/functions/analise-fluxo-ia/index.ts`<br>`supabase/functions/processar-nf-ocr/index.ts`<br>… +1 |
| `type` | `success` | compara | `src/components/nfe/SefazMonitor.tsx`<br>`src/components/nfe/sefaz-monitor/SefazAlertsPanel.tsx` |
| `type` | `suggestion` | escreve | `eslint-rules/no-literal-query-key.js` |
| `type` | `text` | escreve | `supabase/functions/analyze-document/index.ts`<br>`supabase/functions/enviar-sms-cobranca/index.ts`<br>`supabase/functions/processar-nf-ocr/index.ts` |
| `type` | `time_window` | compara, escreve | `src/components/nfe/AutoContingenciaConfig.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx`<br>`src/components/nfe/auto-contingencia/ContingenciaRulesList.tsx`<br>`src/lib/sefaz-contingency/constants.ts`<br>`src/lib/sefaz-contingency/rules.ts` |
| `type` | `top-clientes` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `tween` | escreve | `src/components/layout/transitions/presets.ts` |
| `type` | `uint8array` | escreve | `supabase/functions/gerar-pacote-evidencias/index.ts` |
| `type` | `unhandledrejection` | escreve | `src/lib/telemetry.ts` |
| `type` | `vencimentos` | escreve | `src/hooks/useDashboardConfig.ts` |
| `type` | `warn` | escreve | `src/components/contabilidade/SpedEcdWizard.tsx`<br>`src/components/contabilidade/sped-contabil/SpedHistoricoRow.tsx`<br>`src/components/contabilidade/sped-ecf-historico/HistoricoRow.tsx`<br>`src/components/contabilidade/sped-ecf-wizard/Step2Validacoes.tsx` |
| `type` | `warning` | compara, escreve | `src/components/nfe/SefazMonitor.tsx`<br>`src/components/nfe/sefaz-monitor/SefazAlertsPanel.tsx`<br>`src/pages/AuditLogs.tsx` |
| `type` | `window` | escreve | `public/sw-push.js`<br>`public/sw.js` |
| `type` | `work` | escreve | `src/lib/scim/userTemplate.ts`<br>`supabase/functions/scim-server/index.ts` |
| `status` | `ACCEPTED` | escreve | `supabase/functions/asaas-proxy/index.ts` |
| `status` | `ACTIVE` | compara | `src/components/asaas/AssinaturasListPanel.tsx` |
| `status` | `BANK_PROCESSING` | escreve | `supabase/functions/_shared/comprovante-transferencia_test.ts` |
| `status` | `CANCELLED` | escreve | `supabase/functions/asaas-proxy/index.ts` |
| `status` | `CHANNEL_ERROR` | compara | `src/hooks/useAprovacoesPendentesCount.ts` |
| `status` | `CLOSED` | compara, escreve | `src/hooks/useAprovacoesPendentesCount.ts`<br>`supabase/functions/_shared/resilience.ts` |
| `status` | `COMPLETED` | compara, escreve | `src/hooks/useAsaasFilaAuditoria.ts`<br>`supabase/functions/asaas-proxy/index.ts` |
| `status` | `CONFIRMED` | compara | `src/components/asaas/TransacaoPixHistoryPanel.tsx`<br>`src/components/asaas/tabs/CobrancasTabConteudo.tsx`<br>`src/components/pix-hub/PixRecebimento.tsx`<br>`src/pages/Asaas.parts.tsx` |
| `status` | `Conciliado` | compara | `src/components/relatorios/RelatoriosDetalhado.tsx` |
| `status` | `DONE` | compara, escreve | `src/components/asaas/TransacaoPixHistoryPanel.tsx`<br>`supabase/functions/_shared/comprovante-transferencia.ts`<br>`supabase/functions/_shared/comprovante-transferencia_test.ts`<br>`supabase/functions/asaas-proxy/index.ts` |
| `status` | `EXPIRADO` | compara | `src/lib/organizacoes/convites.ts` |
| `status` | `FAILED` | compara, escreve, filtra | `src/components/asaas/TransacaoPixHistoryPanel.tsx`<br>`src/components/asaas/tabs/FilaTab.tsx`<br>`src/hooks/useAsaasFilaAuditoria.ts`<br>`supabase/functions/asaas-proxy/index.ts`<br>`supabase/functions/gerar-resumo-financeiro-diario/index.ts` |
| `status` | `OPEN` | compara | `supabase/functions/_shared/resilience.ts` |
| `status` | `OVERDUE` | compara | `src/components/asaas/tabs/CobrancasTabConteudo.tsx`<br>`src/hooks/useAsaas.ts`<br>`src/pages/Asaas.parts.tsx` |
| `status` | `PENDENTE` | compara | `src/pages/organizacoes/Organizacoes.parts.tsx` |
| `status` | `PENDING` | compara, escreve, filtra | `src/components/asaas/TransacaoPixHistoryPanel.tsx`<br>`src/components/asaas/tabs/CobrancasTabConteudo.tsx`<br>`src/hooks/financial/useDashboardKPIs.ts`<br>`src/hooks/useAsaas.ts`<br>`src/hooks/useAsaasFilaAuditoria.ts`<br>… +5 |
| `status` | `PROCESSING` | compara | `src/components/asaas/TransacaoPixHistoryPanel.tsx` |
| `status` | `RECEIVED` | compara, escreve, filtra | `src/components/pix-hub/PixRecebimento.tsx`<br>`src/pages/Asaas.parts.tsx`<br>`supabase/functions/_shared/validation_test.ts`<br>`supabase/functions/gerar-resumo-financeiro-diario/index.ts`<br>`supabase/functions/webhook-simulator/contract_test.ts`<br>… +1 |
| `status` | `REFUNDED` | escreve | `supabase/functions/asaas-proxy/index.ts` |
| `status` | `SUBSCRIBED` | compara | `src/components/admin/telemetry/PerformanceAlertsPanel.tsx`<br>`src/hooks/useAprovacoesPendentesCount.ts` |
| `status` | `TIMED_OUT` | compara | `src/hooks/useAprovacoesPendentesCount.ts` |
| `status` | `UTILIZADO` | compara | `src/lib/organizacoes/convites.ts`<br>`src/pages/organizacoes/Organizacoes.parts.tsx` |
| `status` | `aberta` | compara, escreve, filtra | `src/hooks/useSessoesConciliacao.ts`<br>`src/hooks/useSolicitacoesLGPD.ts`<br>`src/lib/conciliacao/sessoes.ts`<br>`src/pages/CentroPrivacidadeLGPD.tsx`<br>`src/types/reforma-tributaria/operacoes.ts`<br>… +3 |
| `status` | `aceito` | compara, filtra | `src/components/conciliacao/ConciliacaoAuditPanel.tsx`<br>`src/lib/tributario/convites-contador.ts` |
| `status` | `active` | compara, escreve | `src/components/integracoes/open-finance/OpenFinanceConnectDialog.tsx`<br>`supabase/functions/open-finance/index.ts` |
| `status` | `all` | compara, escreve | `src/hooks/financial/useContasPagar.ts`<br>`src/hooks/financial/useContasReceber.ts`<br>`src/pages/Clientes.tsx`<br>`src/pages/Fornecedores.tsx` |
| `status` | `analyzing` | compara, escreve | `src/components/comprovantes/ComprovanteOCR.tsx`<br>`src/components/expert/DocumentAnalyzer.tsx` |
| `status` | `aprovada` | compara | `src/components/contas-pagar/ContaPagarRowAprovacaoBadge.tsx` |
| `status` | `aprovado` | compara, escreve, filtra | `src/components/aprovacoes/HistoricoAprovacoes.tsx`<br>`src/components/aprovacoes/PasswordResetApprovals.tsx`<br>`src/components/clientes/AnaliseCreditoPanel.tsx`<br>`src/components/contabilidade/elisao/ValidarNotasDialog.tsx`<br>`src/components/contas-pagar/RegistrarPagamentoDialog.tsx`<br>… +6 |
| `status` | `assinado` | compara | `src/components/documentos/AssinaturaDigital.tsx` |
| `status` | `atencao` | compara | `src/lib/tributario/catalogos/saude.ts`<br>`src/pages/OrcamentoEvento.tsx`<br>`supabase/functions/verificar-conformidade-fiscal/index.ts` |
| `status` | `atendida` | compara, escreve | `src/pages/CentroPrivacidadeLGPD.tsx`<br>`supabase/functions/processar-solicitacao-lgpd/escrita.ts` |
| `status` | `ativas` | compara | `src/lib/tributario/elisao/regras-creditos.ts`<br>`src/pages/tributario/oportunidades-elisao/catalogo/catalogo-filtros.ts` |
| `status` | `ativo` | compara, escreve | `src/components/cobranca/ParcelasAcordoDialog.tsx`<br>`src/components/contas-receber/DrawerDetailsTab.tsx`<br>`src/components/contratos/GestaoContratos.tsx`<br>`src/hooks/useAcordosParcelamento.ts`<br>`src/hooks/useAcordosParcelamento.types.ts`<br>… +3 |
| `status` | `atual` | compara, escreve | `src/components/aprovacoes/AprovacoesPendentesConteudo.tsx`<br>`src/components/aprovacoes/WorkflowVisualizer.tsx` |
| `status` | `ausente` | compara, escreve | `src/components/compliance/verificar-integridade/LinhaResultado.tsx`<br>`src/components/compliance/verificar-integridade/types.ts`<br>`src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts` |
| `status` | `authorized` | compara, filtra | `src/components/integracoes/open-finance/OpenFinanceConsentList.tsx`<br>`supabase/functions/open-finance/index.ts` |
| `status` | `autorizada` | compara, escreve | `src/components/nfe/CancelamentoNFe.tsx`<br>`src/components/nfe/DANFEGenerator.tsx`<br>`src/components/nfe/contingencia/ContingenciaPendingList.tsx`<br>`src/components/nfe/nfe-types.ts`<br>`src/hooks/useImportacaoXMLNFe.ts`<br>… +2 |
| `status` | `awaiting_authorization` | compara | `src/components/integracoes/open-finance/OpenFinanceConsentList.tsx` |
| `status` | `bloqueado` | compara, escreve | `src/hooks/useSpedContabil.ts`<br>`supabase/functions/registro-operacional/index.ts` |
| `status` | `calculado` | compara, escreve | `src/components/reforma-tributaria/ApuracaoMensal.tsx`<br>`src/hooks/useApuracoesTributarias.ts`<br>`src/hooks/useIRPJCSLL.ts` |
| `status` | `cancelada` | compara, filtra | `src/components/conciliacao/SessoesConciliacaoHistorico.tsx`<br>`src/components/nfe/NFePreview.tsx`<br>`src/hooks/useApuracoesTributarias.ts`<br>`src/hooks/useNotasFiscaisLocais.ts`<br>`src/pages/NotasFiscais.tsx` |
| `status` | `cancelado` | compara, escreve, filtra | `src/components/boletos/BoletoPreviewPanel.tsx`<br>`src/components/cobranca/previsao/risco.ts`<br>`src/components/contas-receber/BaixaAutomaticaDialog.tsx`<br>`src/components/contas-receber/ContaReceberDetailDrawer.tsx`<br>`src/components/contas-receber/DrawerDetailsTab.tsx`<br>… +36 |
| `status` | `cancelled` | escreve | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| `status` | `compensado` | compara | `src/components/reforma-tributaria/GestorCreditosTributarios.tsx` |
| `status` | `complete` | compara, escreve | `src/components/comprovantes/ComprovanteOCR.tsx`<br>`src/components/expert/DocumentAnalyzer.tsx` |
| `status` | `completed` | compara, escreve | `src/components/admin/WebhookSimulator.tsx`<br>`src/hooks/useAnomaliaDetectionRun.ts`<br>`supabase/functions/asaas-proxy/index.ts`<br>`supabase/functions/detectar-anomalias-financeiras/index.ts`<br>`supabase/functions/webhook-simulator/index.ts` |
| `status` | `completo` | compara, escreve | `src/components/aprovacoes/AprovacoesPendentesConteudo.tsx`<br>`src/components/aprovacoes/WorkflowVisualizer.tsx` |
| `status` | `conciliada` | compara | `src/components/conciliacao/ConciliacaoExport.tsx` |
| `status` | `concluido` | compara | `src/components/bling/BlingWebhooksPanel.tsx`<br>`src/components/cobranca/ReguaStatusPanel.tsx`<br>`src/components/conciliacao/ConciliacaoRetroativaPanel.tsx`<br>`src/components/dashboard/PlanosAcaoPanel.tsx`<br>`src/components/reforma-tributaria/CronogramaTransicao.tsx`<br>… +1 |
| `status` | `configurando` | compara | `src/pages/Integracoes.tsx` |
| `status` | `confirmada` | compara, escreve, filtra | `src/components/admin/AnomaliasList.tsx`<br>`src/components/admin/anomalias-review-queue/atalhos.ts`<br>`src/components/admin/anomalias-review-queue/conflito.ts`<br>`src/components/admin/anomalias-review-queue/useReviewQueue.ts`<br>`src/components/insights-ia/anomalia/AnomaliaHeader.tsx`<br>… +2 |
| `status` | `confirmado` | compara, escreve | `src/components/contabilidade/LancamentosTabConteudo.tsx`<br>`src/components/contas-receber/BaixaAutomaticaDialog.tsx`<br>`src/hooks/useCancelarTransferencia.ts`<br>`src/hooks/useDesfazerPagamento.ts`<br>`supabase/functions/contabilizar-evento/index.ts` |
| `status` | `created` | escreve | `supabase/functions/receber-venda-aprovada/index.ts` |
| `status` | `credito_utilizado` | escreve | `supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| `status` | `critico` | compara | `src/lib/tributario/catalogos/saude.ts` |
| `status` | `dead` | compara | `src/components/asaas/WebhooksLogPanel.tsx`<br>`supabase/functions/monitor-health/index.ts` |
| `status` | `deferido` | compara | `src/hooks/usePerDcomp.ts` |
| `status` | `degraded` | compara | `src/pages/StatusPage.tsx` |
| `status` | `delivered` | compara | `src/components/admin/telemetry/regras-alerta/HistoricoEnviosTab.tsx`<br>`supabase/functions/whatsapp-webhook/index.ts` |
| `status` | `dispensada` | compara | `src/components/reforma-tributaria/ObrigacoesAcessorias.tsx`<br>`src/lib/tributario/obrigacoes/conformidade.ts`<br>`src/pages/tributario/ObrigacoesAcessorias.tsx`<br>`supabase/functions/_shared/obrigacoes/conformidade.ts` |
| `status` | `disponivel` | compara, escreve, filtra | `src/components/reforma-tributaria/DashboardMetricasTributarias.helpers.ts`<br>`src/components/reforma-tributaria/GestorCreditosTributarios.tsx`<br>`src/components/reforma-tributaria/PerDcompPanel.tsx`<br>`src/components/reforma-tributaria/RelatoriosContabeisTributariosTabs.tsx`<br>`src/hooks/useAlertasTributarios.ts`<br>… +5 |
| `status` | `divergencia` | compara | `src/components/reforma-tributaria/ConciliacaoExtratoAssistido.tsx` |
| `status` | `divergente` | compara, escreve | `src/components/compliance/verificar-integridade/LinhaResultado.tsx`<br>`src/components/compliance/verificar-integridade/types.ts`<br>`src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts`<br>`src/hooks/useConciliacaoTributaria.ts`<br>`src/lib/conciliacao-tributaria.ts`<br>… +2 |
| `status` | `done` | compara | `src/components/contabilidade/elisao/ElisaoFiscalTab.tsx` |
| `status` | `duplicado` | escreve | `supabase/functions/contabilizar-evento/index.ts` |
| `status` | `duplicate_ignored` | escreve | `supabase/functions/credito-solicitacao/index.ts` |
| `status` | `em_acordo` | compara, filtra | `src/hooks/useAcordosParcelamento.caixa.ts`<br>`src/hooks/useAcordosParcelamento.ts` |
| `status` | `em_analise` | compara, escreve | `src/hooks/usePerDcomp.ts`<br>`src/pages/CentroPrivacidadeLGPD.tsx`<br>`supabase/functions/credito-analise/index.ts` |
| `status` | `em_andamento` | compara | `src/components/reforma-tributaria/CronogramaTransicao.tsx` |
| `status` | `em_revisao` | escreve | `src/hooks/useFechamentoTributario.ts`<br>`supabase/functions/executar-fechamento-tributario/index.ts` |
| `status` | `empty` | compara, escreve | `src/pages/configuracoes/filtros-salvos/Badges.tsx`<br>`src/pages/configuracoes/filtros-salvos/helpers.ts` |
| `status` | `entregue` | compara | `src/components/admin/barramento/FilaSaidaBarramento.tsx`<br>`src/components/reforma-tributaria/ObrigacoesAcessorias.tsx`<br>`src/hooks/useEntregasObrigacoes.ts`<br>`src/lib/tributario/obrigacoes/conformidade.ts`<br>`src/pages/tributario/ObrigacoesAcessorias.tsx`<br>… +1 |
| `status` | `enviado` | compara, escreve | `src/components/boletos/BoletoPreviewPanel.tsx`<br>`src/components/cobranca/FilaCobrancasPanel.tsx`<br>`src/components/contas-receber/DrawerCobrancasTab.tsx`<br>`src/components/contas-receber/EnviarCobrancaDialog.tsx`<br>`src/components/financeiro/cobranca/WhatsAppHistoryIA.tsx`<br>… +7 |
| `status` | `erro` | compara, escreve | `src/components/admin/barramento/FilaSaidaBarramento.tsx`<br>`src/components/bling/BlingWebhooksPanel.tsx`<br>`src/components/cobranca/ReguaStatusPanel.tsx`<br>`src/components/conciliacao/ConciliacaoRetroativaPanel.tsx`<br>`src/components/contabilidade/contabilizacao-automatica/LogsTable.tsx`<br>… +12 |
| `status` | `error` | compara, escreve | `src/components/compliance/EvidenciaStatusDialog.tsx`<br>`src/components/compliance/EvidenciasTab.tsx`<br>`src/components/comprovantes/ComprovanteOCR.tsx`<br>`src/components/contabilidade/SpedEcdPreviewDialog.tsx`<br>`src/components/contabilidade/sped-ecf-wizard/Step3DownloadParts.tsx`<br>… +16 |
| `status` | `estornado` | compara, escreve | `src/components/reforma-tributaria/GestorCreditosTributarios.tsx`<br>`src/hooks/useCreditosTributarios.ts` |
| `status` | `estouro` | compara | `src/components/orcamento/OrcamentoCardsView.tsx`<br>`src/pages/OrcamentoEvento.tsx` |
| `status` | `excluido` | escreve | `src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| `status` | `expirado` | compara | `src/components/reforma-tributaria/GestorCreditosTributarios.tsx`<br>`src/lib/seguranca/tokens-conta.ts` |
| `status` | `extra` | compara, escreve | `src/components/compliance/verificar-integridade/LinhaResultado.tsx`<br>`src/components/compliance/verificar-integridade/types.ts`<br>`src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts` |
| `status` | `failed` | compara, escreve | `src/components/admin/CronJobsStatus.tsx`<br>`src/components/admin/WebhookSimulator.tsx`<br>`src/components/admin/telemetry/regras-alerta/HistoricoEnviosTab.tsx`<br>`src/components/asaas/WebhooksLogPanel.tsx`<br>`src/hooks/useAnomaliaDetectionRun.ts`<br>… +3 |
| `status` | `falha` | compara | `src/components/cobranca/ReguaStatusPanel.tsx`<br>`src/hooks/useFinancialAlerts.tsx` |
| `status` | `falhou` | escreve | `supabase/functions/enviar-sms-cobranca/index.ts`<br>`supabase/functions/processar-fila-cobrancas/index.ts` |
| `status` | `falso_positivo` | compara, escreve | `src/components/admin/AnomaliasList.tsx`<br>`src/components/admin/anomalias-review-queue/useReviewQueue.ts`<br>`src/components/insights-ia/anomalia/AnomaliaHeader.tsx`<br>`src/hooks/useAnomaliasDetectadas.ts`<br>`supabase/functions/relatorio-diario-anomalias/index.ts` |
| `status` | `fechada` | compara | `supabase/functions/verificar-conformidade-fiscal/index.ts` |
| `status` | `fechado` | compara, escreve | `src/components/tributario/dashboard/AssistenteFechamentoMensal.tsx`<br>`src/hooks/useFechamentoTributario.ts`<br>`supabase/functions/executar-fechamento-tributario/index.ts` |
| `status` | `finalizada` | compara | `src/components/conciliacao/SessoesConciliacaoHistorico.tsx` |
| `status` | `finalizado` | compara | `supabase/functions/calcular-health-score-operacional/index.ts` |
| `status` | `fulfilled` | compara | `src/hooks/useConciliacaoIgnorarActions.ts` |
| `status` | `gap` | compara, escreve | `src/lib/pdf-generator/benchmarking.ts`<br>`src/pages/benchmarking/BenchmarkingConcorrentes.tsx` |
| `status` | `gerado` | compara, escreve, filtra | `src/components/cobranca/WhatsAppProativoPanel.tsx`<br>`src/components/contabilidade/sped-contabil/SpedKpiCards.tsx`<br>`src/components/reforma-tributaria/retencoes/DARFsTable.tsx`<br>`src/components/relatorios/RelatoriosAgendados.tsx`<br>`src/components/relatorios/RelatoriosAgendadosHistoricoExecucoes.tsx`<br>… +7 |
| `status` | `idempotent_replay` | escreve | `supabase/functions/receber-venda-aprovada/index.ts` |
| `status` | `identificada` | escreve, filtra | `src/hooks/useOportunidadesElisao.ts` |
| `status` | `ignorado` | escreve | `src/hooks/useAuditoriaCompliance.ts` |
| `status` | `igual` | compara | `src/components/analytics/BenchmarkingSetorial.tsx` |
| `status` | `importado` | compara, escreve | `src/components/reforma-tributaria/ImportacaoXMLPanel.tsx`<br>`src/hooks/useImportacaoXMLNFe.ts` |
| `status` | `inativas` | compara | `src/lib/tributario/elisao/regras-creditos.ts`<br>`src/pages/tributario/oportunidades-elisao/catalogo/catalogo-filtros.ts` |
| `status` | `incluido` | compara, escreve | `src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| `status` | `indeferido` | compara | `src/hooks/usePerDcomp.ts` |
| `status` | `investigando` | compara, escreve | `src/components/admin/AnomaliaDrillDownDrawer.tsx`<br>`src/components/admin/AnomaliasList.tsx`<br>`src/components/admin/anomalias-review-queue/useReviewQueue.ts`<br>`src/components/insights-ia/anomalia/AnomaliaHeader.tsx`<br>`src/hooks/useAnomaliasDetectadas.ts`<br>… +1 |
| `status` | `justificado` | compara, escreve | `src/components/reforma-tributaria/ConciliacaoTributariaPanel.tsx`<br>`src/hooks/useConciliacaoTributaria.ts` |
| `status` | `lido` | escreve | `src/hooks/useBulkActions.ts` |
| `status` | `loading` | compara | `src/components/ui/status-badge.tsx`<br>`src/pages/configuracoes/filtros-salvos/Badges.tsx` |
| `status` | `matched` | compara, escreve | `src/components/admin/sso/sandbox/ClaimFocusCard.tsx`<br>`src/components/admin/sso/sandbox/RulesAppliedCard.tsx`<br>`src/components/admin/sso/sandbox/SandboxRunDetailSheet.tsx`<br>`src/components/admin/sso/sandbox/outcome.ts`<br>`src/components/admin/sso/sandbox/types.ts`<br>… +2 |
| `status` | `melhor` | compara, escreve | `src/components/analytics/BenchmarkingSetorial.tsx` |
| `status` | `morto` | compara | `src/components/admin/barramento/FilaSaidaBarramento.tsx`<br>`supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `status` | `nao_encontrada` | compara | `src/components/reforma-tributaria/ConciliacaoExtratoAssistido.tsx` |
| `status` | `nova` | compara, escreve, filtra | `src/components/admin/AnomaliaDrillDownDrawer.tsx`<br>`src/components/admin/AnomaliasDetectadasPanel.helpers.ts`<br>`src/components/admin/AnomaliasList.tsx`<br>`src/components/admin/anomalias-review-queue/useReviewQueue.ts`<br>`src/components/insights-ia/anomalia/AcoesSugeridasCard.tsx`<br>… +7 |
| `status` | `number` | compara | `src/lib/queryClient.ts` |
| `status` | `ok` | compara, escreve | `src/components/compliance/verificar-integridade/LinhaResultado.tsx`<br>`src/components/compliance/verificar-integridade/types.ts`<br>`src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts`<br>`src/components/contabilidade/SpedChecklistRow.tsx`<br>`src/components/contabilidade/SpedEcdPreviewDialog.tsx`<br>… +14 |
| `status` | `online` | escreve | `src/components/ui/badge.tsx` |
| `status` | `operational` | compara, escreve | `src/pages/StatusPage.tsx`<br>`supabase/functions/health/index.ts` |
| `status` | `outage` | compara | `src/pages/StatusPage.tsx`<br>`supabase/functions/health/index.ts` |
| `status` | `paga` | escreve, filtra | `supabase/functions/_shared/testing/contract-harness_test.ts` |
| `status` | `pago` | compara, escreve, filtra | `src/components/analytics/BenchmarkingSetorial.tsx`<br>`src/components/bi/BIDrillDown.tsx`<br>`src/components/boletos/BoletoPreviewPanel.tsx`<br>`src/components/clientes/ClienteDetailDialog.tsx`<br>`src/components/contas-pagar/ContasPagarTableRow.tsx`<br>… +45 |
| `status` | `parcial` | compara | `src/components/clientes/ClienteDetailDialog.tsx`<br>`src/components/cobranca/previsao/risco.ts`<br>`src/components/contas-pagar/ContasPagarTableRow.tsx`<br>`src/components/devolucoes/DevolucoesSinalPanel.tsx`<br>`src/components/fornecedores/FornecedorDetailDialog.tsx`<br>… +1 |
| `status` | `partial` | compara, escreve | `src/pages/benchmarking/BenchmarkingConcorrentes.tsx` |
| `status` | `pendente` | compara, escreve, filtra | `src/components/aprovacoes/AprovacoesPendentes.tsx`<br>`src/components/aprovacoes/AprovacoesPendentesConteudo.tsx`<br>`src/components/aprovacoes/HistoricoAprovacoes.tsx`<br>`src/components/aprovacoes/PasswordResetApprovals.tsx`<br>`src/components/asaas/NovaCobrancaDialog.tsx`<br>… +69 |
| `status` | `pendente_aprovacao` | compara, escreve | `src/components/compras/PedidoCompraForm.tsx`<br>`src/lib/compras/pedidos.ts` |
| `status` | `pending` | compara, escreve | `src/components/admin/WebhookSimulator.tsx`<br>`src/components/ui/file-upload.tsx`<br>`src/components/ui/ux-validator.tsx`<br>`src/components/ui/ux-validator/ReportModal.tsx`<br>`src/components/ui/ux-validator/helpers.tsx`<br>… +2 |
| `status` | `pior` | compara | `src/components/analytics/BenchmarkingSetorial.tsx` |
| `status` | `processada` | compara, escreve | `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts`<br>`supabase/functions/processar-nf-ocr/payload.ts` |
| `status` | `processado` | compara, escreve, filtra | `src/components/reforma-tributaria/OperacoesLista.tsx`<br>`src/hooks/useOperacoesTributaveis.ts`<br>`src/hooks/useSplitPayment.ts` |
| `status` | `processando` | compara, escreve | `src/components/cobranca/FilaCobrancasPanel.tsx`<br>`src/components/conciliacao/ConciliacaoRetroativaPanel.tsx`<br>`src/hooks/useConciliacaoRetroativa.ts`<br>`supabase/functions/executar-regua-cobranca/index.ts`<br>`supabase/functions/processar-nf-ocr/payload.ts` |
| `status` | `processed` | escreve | `supabase/functions/credito-solicitacao/index.ts` |
| `status` | `processing` | escreve | `supabase/functions/_shared/compat-harness.ts`<br>`supabase/functions/_shared/testing/contract-harness.ts` |
| `status` | `protocolado` | escreve | `src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| `status` | `queued` | escreve, filtra | `src/hooks/useAnomaliaDetectionRun.ts`<br>`supabase/functions/detectar-anomalias-financeiras/index.ts` |
| `status` | `quitado` | compara, escreve | `src/components/contas-receber/DrawerDetailsTab.tsx`<br>`src/hooks/useAcordosParcelamento.ts` |
| `status` | `rascunho` | compara, escreve, filtra | `src/components/reforma-tributaria/ApuracaoMensal.tsx`<br>`src/components/reforma-tributaria/PerDcompPanel.tsx`<br>`src/components/reforma-tributaria/irpj-csll/IRPJCSLLCalculadora.tsx`<br>`src/components/reforma-tributaria/per-dcomp/PerDcompTable.tsx`<br>`src/hooks/useApuracoesTributarias.ts`<br>… +3 |
| `status` | `read` | compara | `supabase/functions/whatsapp-webhook/index.ts` |
| `status` | `realizado` | escreve | `src/components/financeiro/TransferenciaDialog.tsx`<br>`src/hooks/useFinancialOperations.ts` |
| `status` | `recebido` | compara, filtra | `src/components/contas-receber/BaixaAutomaticaDialog.tsx`<br>`src/components/contas-receber/VincularManualmenteDialog.tsx`<br>`src/components/contas-receber/row/AcoesCell.tsx`<br>`src/hooks/useCalculadoraDadosReais.ts`<br>`src/hooks/useContasReceberLogic.calculos.ts`<br>… +3 |
| `status` | `recolhido` | compara | `src/components/reforma-tributaria/RetencoesFonte.tsx`<br>`src/hooks/useRetencoesFonte.ts` |
| `status` | `recusado` | compara | `src/components/contas-pagar/PagamentosDaContaDialog.tsx` |
| `status` | `regravado` | compara, escreve | `supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| `status` | `rejected` | compara | `src/lib/adaptive-chunk.ts`<br>`supabase/functions/sefaz-dfe-dispatcher/index.ts` |
| `status` | `rejeitada` | compara | `src/components/nfe/contingencia/ContingenciaPendingList.tsx`<br>`src/pages/CentroPrivacidadeLGPD.tsx` |
| `status` | `rejeitado` | compara, escreve | `src/components/aprovacoes/HistoricoAprovacoes.tsx`<br>`src/components/aprovacoes/PasswordResetApprovals.tsx`<br>`src/components/contabilidade/SpedEcfHistorico.tsx`<br>`src/components/contabilidade/ValidacoesPreSpedDialog.tsx`<br>`src/components/contabilidade/elisao/ValidarNotasDialog.tsx`<br>… +8 |
| `status` | `reprovado` | compara | `src/components/clientes/AnaliseCreditoPanel.tsx`<br>`supabase/functions/credito-analise/index.ts` |
| `status` | `resolvido` | compara, escreve | `src/components/reforma-tributaria/AuditoriaCompliancePanel.tsx`<br>`src/hooks/useAuditoriaCompliance.ts` |
| `status` | `retificada` | compara | `src/lib/tributario/obrigacoes/conformidade.ts`<br>`supabase/functions/_shared/obrigacoes/conformidade.ts` |
| `status` | `retificado` | compara | `src/components/reforma-tributaria/ApuracaoMensal.tsx` |
| `status` | `retrying` | compara | `src/components/integracoes/WebhookReplayPanel.tsx`<br>`supabase/functions/monitor-health/index.ts` |
| `status` | `revisado` | compara | `src/components/reforma-tributaria/ApuracaoMensal.tsx` |
| `status` | `revogada` | compara | `src/components/fornecedores/ChavePixFornecedorCard.tsx`<br>`src/hooks/useChavesPixFornecedor.ts` |
| `status` | `revogado` | escreve | `src/hooks/useConvitesContador.ts` |
| `status` | `revoked` | compara, escreve | `src/components/integracoes/open-finance/OpenFinanceConsentList.tsx`<br>`supabase/functions/open-finance/index.ts` |
| `status` | `running` | compara, escreve, filtra | `src/components/admin/DetectionRunProgress.tsx`<br>`src/components/compliance/EvidenciaStatusDialog.tsx`<br>`src/components/compliance/EvidenciasTab.tsx`<br>`src/components/layout/DownloadsTray.tsx`<br>`src/contexts/JobsContext.tsx`<br>… +3 |
| `status` | `saudavel` | compara | `src/lib/tributario/catalogos/saude.ts` |
| `status` | `sem_alteracao` | compara | `src/components/admin/telemetry/CoberturaFiscalUFPanel.tsx` |
| `status` | `sem_catalogo` | compara, escreve | `src/lib/tributario/ipi-iss/overlay-iss.ts`<br>`src/pages/tributario/IssSimulador.tsx` |
| `status` | `sem_grupo` | escreve | `supabase/functions/reprocessar-creditos-ibscbs/index.ts` |
| … +335 linhas — lista completa em `context.json` | | | |

### E.4 Enums e listas de valores

| Nome | Valores | Onde |
|---|---|---|
| app_role | `admin`, `financeiro`, `operacional`, `visualizador`, `contador`, `viewer`, `manager`, `operator` | banco |
| status_pagamento | `pago`, `pendente`, `vencido`, `parcial`, `cancelado`, `atrasado` | banco |
| tipo_transacao | `receita`, `despesa` | banco |
| tipo_cobranca | `boleto`, `pix`, `transferencia`, `cartao`, `debito_automatico`, `dinheiro`, `cheque` | banco |
| prioridade_alerta | `baixa`, `media`, `alta`, `critica` | banco |
| etapa_cobranca | `preventiva`, `lembrete`, `cobranca`, `negociacao`, `juridico` | banco |
| status_nfe | `autorizada`, `pendente`, `cancelada`, `denegada`, `inutilizada` | banco |
| audit_action | `INSERT`, `UPDATE`, `DELETE`, `LOGIN`, `LOGOUT`, `EXPORT`, `APPROVE`, `REJECT`, `revoke_execute_anon` | banco |
| frequencia_relatorio | `mensal`, `trimestral`, `anual` | banco |
| acao_auditoria_tributaria | `insert`, `update`, `delete` | banco |
| status_fechamento_tributario | `aberto`, `em_revisao`, `fechado`, `reaberto` | banco |
| status_nf_ocr | `processando`, `sucesso`, `erro` | banco |
| tipo_solicitacao_lgpd | `acesso`, `portabilidade`, `exclusao`, `retificacao`, `anonimizacao` | banco |
| status_solicitacao_lgpd | `aberta`, `em_analise`, `atendida`, `rejeitada` | banco |
| tipo_anomalia | `movimentacao_outlier`, `pagamento_duplicado`, `conta_pagar_alta`, `conciliacao_atrasada`, `mudanca_regime_brusca` | banco |
| severidade_anomalia | `baixa`, `media`, `alta`, `critica` | banco |
| status_anomalia | `nova`, `investigando`, `falso_positivo`, `confirmada` | banco |
| sso_tipo | `oidc`, `saml` | banco |
| subscription_frequencia | `imediata`, `horaria`, `diaria` | banco |
| tipo_alerta_tributario | `vencimento_apuracao`, `vencimento_darf`, `vencimento_obrigacao`, `prazo_credito`, `limite_compensacao`, `pendencia_conciliacao`, `inconsistencia_fiscal`, `atualizacao_legislacao`, `split_payment`, `retencao_pendente`, `nfe_rejeitada`, `saldo_negativo` | banco |
| alert_severity | `INFO`, `WARNING`, `CRITICAL` | banco |
| alert_type | `DRIVER_BLOCKED`, `ROUTE_DEVIATION`, `DRIVER_STOPPED`, `LATE_DELIVERY`, `APPROVAL_REQUIRED`, `ORDER_CANCELLED` | banco |
| sefaz_ambiente | `homologacao`, `producao` | banco |
| nfe_manifestacao_status | `pendente`, `ciencia`, `confirmada`, `desconhecida`, `nao_realizada` | banco |
| nfe_schema_tipo | `resNFe`, `procNFe`, `resEvento`, `procEventoNFe`, `resCTe`, `procCTe` | banco |
| regime_tributario_enum | `MEI`, `SIMPLES`, `PRESUMIDO`, `REAL`, `ARBITRADO` | banco |
| atividade_economica | `INDUSTRIA`, `COMERCIO`, `SERVICOS`, `MISTA` | banco |
| uf_brasil | `AC`, `AL`, `AP`, `AM`, `BA`, `CE`, `DF`, `ES`, `GO`, `MA`, `MT`, `MS`, `MG`, `PA`, `PB`, `PR`, `PE`, `PI`, `RJ`, `RN`, `RS`, `RO`, `RR`, `SC`, `SP`, `SE`, `TO` | banco |
| regiao_brasil | `NORTE`, `NORDESTE`, `CENTRO_OESTE`, `SUDESTE`, `SUL` | banco |
| nivel_risco | `BAIXO`, `MEDIO`, `ALTO` | banco |
| status_workflow | `IDENTIFICADO`, `EM_ANALISE`, `APROVADO`, `EM_EXECUCAO`, `CONCLUIDO`, `CANCELADO` | banco |
| tipo_destinatario | `CONTRIBUINTE_REVENDA`, `CONTRIBUINTE_USO_CONSUMO`, `NAO_CONTRIBUINTE`, `EXTERIOR` | banco |
| org_papel | `RESPONSAVEL`, `ADMIN`, `MEMBRO`, `LEITOR` | banco |
| origem_credito_tributario | `xml_destacado`, `estimado`, `manual` | banco |
| approval_priority | `LOW`, `MEDIUM`, `HIGH`, `URGENT`, `CRITICAL` | banco |
| approval_status | `PENDING`, `APPROVED`, `REJECTED` | banco |
| delivery_outcome | `SUCCESS`, `FAILED`, `DAMAGED`, `STOLEN`, `LATE`, `WRONG_ADDRESS`, `CUSTOMER_UNAVAILABLE` | banco |
| driver_status | `APPROVED`, `PENDING_APPROVAL`, `BLOCKED`, `WHITELIST`, `BLACKLIST` | banco |
| incident_severity | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` | banco |
| incident_type | `ROUTE_DEVIATION`, `LONG_STOP`, `LATE_DELIVERY`, `CUSTOMER_COMPLAINT`, `DAMAGE`, `OTHER` | banco |
| order_status | `PENDING`, `MATCHED`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED` | banco |
| vehicle_type | `MOTORCYCLE`, `CAR`, `VAN`, `TRUCK` | banco |
| TIPOS | { value: 'movimentacao_outlier', label: 'Movimentação atípica' }, { value: 'pagamento_duplicado', label: 'Pagamento duplicado' }, { value: 'conta_pagar_alta', label: 'Conta a pagar alta' }, { value: 'conciliacao_atrasada', label: 'Conciliação atrasada' }, { value: 'mudanca_regime_brusca', label: 'Va … | `src/components/admin/anomalia-preferences/constants.ts` |
| SeveridadeBadgeVariant | destructive \| secondary \| outline | `src/components/admin/anomalias-review-queue/helpers.ts` |
| SEVERIDADES | 'critica', 'alta', 'media', 'baixa' | `src/components/admin/anomalias-review-queue/types.ts` |
| SandboxOutcome | bloqueado \| seria_jit \| usuario_existente \| sem_email | `src/components/admin/sso/sandbox/outcome.ts` |
| FocusClaim | all \| email \| name \| groups \| domain | `src/components/admin/sso/sandbox/types.ts` |
| MappingFilter | all \| matched \| skipped \| no_match | `src/components/admin/sso/sandbox/types.ts` |
| SeverityFilter | all \| critical \| warning \| info | `src/components/admin/telemetry/performance-alerts-deeplink.ts` |
| TIPOS_ALERTA | 'DRIVER_BLOCKED', 'ROUTE_DEVIATION', 'DRIVER_STOPPED', 'LATE_DELIVERY', 'APPROVAL_REQUIRED', 'ORDER_CANCELLED', | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| CANAIS | 'whatsapp', 'email', 'slack', 'sms', 'n8n' | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| ModoDialogo | aprovar \| reprovar \| dados \| modo_fiscal | `src/components/clientes/DialogoAnaliseCredito.tsx` |
| PERCENTUAIS_SINAL | 30, 50, 100 | `src/components/clientes/analiseCredito.utils.ts` |
| Step | upload \| processing \| preview \| error \| open-finance-loading | `src/components/conciliacao/ImportarExtratoDialog.types.ts` |
| DatePreset | all \| today \| last7 \| last30 \| mes \| ano \| custom | `src/components/contabilidade/LancamentosTab.types.ts` |
| TipoEvento | conta_pagar \| conta_receber \| movimentacao | `src/components/contabilidade/contabilizacao-automatica/types.ts` |
| EVENTOS | { value: 'conta_pagar', label: 'Pagamento (Conta a Pagar)' }, { value: 'conta_receber', label: 'Recebimento (Conta a Receber)' }, { value: 'movimentacao', label: 'Movimentação Bancária' }, | `src/components/contabilidade/contabilizacao-automatica/types.ts` |
| ModoDemonstrativo | dre \| balanco | `src/components/contabilidade/dre-balanco/types.ts` |
| DatePreset | all \| today \| last7 \| last30 \| mes \| ano \| custom | `src/components/contabilidade/razao-diario/types.ts` |
| StatusFilter | all \| liberada \| bloqueada \| transmitida | `src/components/contabilidade/sped-contabil/types.ts` |
| ValidacaoFilter | all \| com_erros \| com_avisos \| sem_alertas | `src/components/contabilidade/sped-contabil/types.ts` |
| ExportStatus | idle \| queued \| processing \| done \| error | `src/components/contabilidade/sped-contabil/types.ts` |
| StatusFilter | all \| liberada \| bloqueada \| transmitida | `src/components/contabilidade/sped-ecf-historico/HistoricoFilters.tsx` |
| ValidacaoFilter | all \| com_erros \| com_avisos \| sem_alertas | `src/components/contabilidade/sped-ecf-historico/HistoricoFilters.tsx` |
| DivergTone | success \| warning \| destructive \| info | `src/components/contabilidade/sped-ecf-wizard/types.ts` |
| Step | upload \| processing \| preview \| success \| error | `src/components/contas-receber/BaixaAutomaticaDialog.types.ts` |
| FormatoResumoDashboard | pdf \| csv | `src/components/dashboard/dashboard-executivo-export.ts` |
| TransitionName | fade \| blur-rise \| slide-left \| slide-right \| slide-up \| slide-down \| zoom-in \| zoom-out \| flip-x \| flip-y \| parallax \| scale \| none | `src/components/layout/transitions/types.ts` |
| EasingPreset | anticipate \| easeOut \| easeInOut \| spring | `src/components/layout/transitions/types.ts` |
| BackButtonPlacement | header \| breadcrumb \| page | `src/components/navigation/BackButton.tsx` |
| Periodo | 24h \| 7d \| 30d \| 90d | `src/components/nfe/SefazAnalytics.types.ts` |
| Esfera | federal \| estadual | `src/components/reforma-tributaria/ObrigacoesAcessorias.esfera.ts` |
| TipoRelatorio | dre-tributario \| balancete \| comparativo \| creditos \| carga-efetiva | `src/components/reforma-tributaria/RelatoriosContabeisTributarios.types.ts` |
| SeverityKey | critica \| alta \| media \| baixa | `src/components/shared/AdvancedSearchPopover.tsx` |
| GrupoSituacao | regular \| irregular \| encerrada \| desconhecida | `src/components/shared/situacao-cadastral.utils.ts` |
| Theme | light \| dark \| system | `src/components/theme/ThemeContext.ts` |
| AbaCatalogos | coerencia \| benchmarks \| beneficios \| aliquotas | `src/components/tributario/benchmarks/AbasCatalogosFiscais.tsx` |
| StatusNFOCR | pendente \| processando \| processada \| erro | `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts` |
| IMPOSTOS_PRINCIPAIS | 'ICMS', 'PIS', 'COFINS', 'IPI' | `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts` |
| CAMPOS_TEXTO | 'numero', 'serie', 'chave_acesso', 'nome_emitente', 'cnpj_emitente', 'nome_destinatario', 'cnpj_destinatario', 'data_emissao', | `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts` |
| CAMPOS_VALOR | 'valor_total', 'valor_icms', 'valor_pis', 'valor_cofins', 'valor_ipi', | `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts` |
| REGIMES_TRIBUTARIOS | { value: 'mei', nome: 'MEI' }, { value: 'simples_nacional', nome: 'Simples Nacional' }, { value: 'lucro_presumido', nome: 'Lucro Presumido' }, { value: 'lucro_real', nome: 'Lucro Real' }, { value: 'arbitrado', nome: 'Arbitrado' }, | `src/components/tributario/regime-tributario/regimeTributario.helpers.ts` |
| ActionState | idle \| loading \| success \| error | `src/components/ui/action-button.tsx` |
| ConfirmationType | danger \| warning \| success \| info \| question | `src/components/ui/confirmation-dialog.tsx` |
| SortDirection | asc \| desc | `src/components/ui/data-table.tsx` |
| DateFilterOption | all \| today \| week \| month \| last7 \| last30 \| overdue | `src/components/ui/quick-date-filters.tsx` |
| RankType | gold \| silver \| bronze \| none | `src/components/ui/rank-badge.tsx` |
| RankSize | sm \| md \| lg | `src/components/ui/rank-badge.tsx` |
| SortDirection | asc \| desc | `src/components/ui/sortable-header.tsx` |
| ViewMode | side-by-side \| overlay \| diff \| split \| heatmap | `src/components/ui/ux-validator/types.ts` |
| Breakpoint | mobile \| tablet \| desktop | `src/components/ui/ux-validator/types.ts` |
| JobStatus | running \| success \| error | `src/contexts/jobs-core.ts` |
| ScopeMode | consolidated \| focused | `src/contexts/useEmpresaScope.ts` |
| ValidationCode | DURACAO_FORA_DO_RANGE \| DURACAO_NAO_INTEIRA \| SEVERIDADE_INVALIDA \| SEVERIDADES_VAZIAS_COM_TOAST_ATIVO \| TOAST_SEM_ACOES_COM_DRILL_DOWN_OBRIGATORIO \| DRAWER_SEM_ACOES | `src/hooks/anomaliaPreferencesValidation.ts` |
| TOAST_ACAO_KEYS | 'drill_down', 'abrir_pagina', 'copiar_id', 'marcar_lida', | `src/hooks/anomaliaPreferencesValidation.ts` |
| DRAWER_ACAO_KEYS | 'abrir_entidade', 'pagina_completa', 'copiar_id', 'marcar_lida', | `src/hooks/anomaliaPreferencesValidation.ts` |
| DedupReason | duplicate_in_session \| older_than_last_seen \| permission_revoked | `src/hooks/savedFilterDedup.ts` |
| AppRole | admin \| financeiro \| operacional \| visualizador | `src/hooks/savedFiltersValidation.ts` |
| PrioridadeAlerta | baixa \| media \| alta \| critica | `src/hooks/useAlertas.ts` |
| TipoAlerta | vencimento_apuracao \| vencimento_darf \| vencimento_obrigacao \| prazo_credito \| limite_compensacao \| pendencia_conciliacao \| inconsistencia_fiscal \| atualizacao_legislacao \| split_payment \| retencao_pendente \| nfe_rejeitada \| saldo_negativo | `src/hooks/useAlertasTributarios.ts` |
| PrioridadeAlerta | baixa \| media \| alta \| critica | `src/hooks/useAlertasTributarios.ts` |
| StatusAnaliseCredito | pendente \| em_analise \| aprovado \| reprovado | `src/hooks/useAnalisesCredito.ts` |
| ModoFiscal | remessa_e_venda_apos_entrega \| venda_na_saida | `src/hooks/useAnalisesCredito.ts` |
| MotivoRecusa | credito \| margem \| outro | `src/hooks/useAnalisesCredito.ts` |
| Severidade | baixa \| media \| alta \| critica | `src/hooks/useAnomaliaPreferences.ts` |
| ToastAcaoKey | drill_down \| abrir_pagina \| copiar_id \| marcar_lida | `src/hooks/useAnomaliaPreferences.ts` |
| DrawerAcaoKey | abrir_entidade \| pagina_completa \| copiar_id \| marcar_lida | `src/hooks/useAnomaliaPreferences.ts` |
| AsaasPaymentStatus | PENDING \| RECEIVED \| CONFIRMED \| OVERDUE \| REFUNDED \| CANCELLED \| CHARGEBACK | `src/hooks/useAsaas.types.ts` |
| AsaasBillingType | boleto \| pix \| credit_card \| debit_card | `src/hooks/useAsaas.types.ts` |
| AppRole | admin \| financeiro \| operacional \| visualizador | `src/hooks/useAuth.tsx` |
| ANOS_IVA | 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033 | `src/hooks/useCalculoIva.ts` |
| SETORES_IVA | { valor: 'geral', rotulo: 'Geral (sem redutor)' }, { valor: 'saude', rotulo: 'Saúde (redutor 60%)' }, { valor: 'educacao', rotulo: 'Educação (redutor 60%)' }, { valor: 'servicos_limpeza', rotulo: 'Serviços de limpeza (redutor 60%)' }, { valor: 'agro', rotulo: 'Agropecuária (alíquota zero)' }, | `src/hooks/useCalculoIva.ts` |
| CategoriaCashback | cesta_basica \| energia_eletrica \| gas_cozinha \| agua_saneamento \| telecomunicacoes \| medicamentos \| transporte_publico \| demais | `src/hooks/useCashbackSimulador.ts` |
| TIPOS_CHAVE_PIX | 'CNPJ', 'CPF', 'EMAIL', 'PHONE', 'EVP' | `src/hooks/useChavesPixFornecedor.ts` |
| STATUS_CHAVE_PIX | 'pendente', 'validada', 'revogada' | `src/hooks/useChavesPixFornecedor.ts` |
| ETAPAS_COBRANCA | 'preventiva', 'lembrete', 'cobranca', 'negociacao', 'juridico', | `src/hooks/useCobrancas.ts` |
| EntityType | contas_pagar \| contas_receber \| clientes \| fornecedores \| empresas | `src/hooks/useCustomFields.ts` |
| FieldType | text \| number \| date \| select \| boolean | `src/hooks/useCustomFields.ts` |
| DecisaoDivergencia | aceito \| corrigido | `src/hooks/useDivergenciasConciliacao.ts` |
| StatusEntrega | pendente \| entregue \| dispensada \| retificada | `src/hooks/useEntregasObrigacoes.ts` |
| ESTRATEGIAS_ELISAO_KEY | 'estrategias_elisao', 'lista' | `src/hooks/useEstrategiasElisaoCatalogoAdmin.ts` |
| SEVERIDADES_CONHECIDAS | 'info', 'warning', 'error', 'critical' | `src/hooks/useEventosSeguranca.ts` |
| ErrorWindow | 24h \| 7d \| 30d | `src/hooks/useFrontendErrorLogs.ts` |
| GeoBlockTipo | full \| login_only | `src/hooks/useGeoBlocks.ts` |
| GEO_BLOCKS_KEY | 'geo-blocks' | `src/hooks/useGeoBlocks.ts` |
| GerarStatus | idle \| running \| success \| error | `src/hooks/useGerarEvidenciasStream.ts` |
| GateIsolamento | policy_sem_empresa \| rpc_sem_escopo \| tabela_sem_indice | `src/hooks/useIsolamentoTenant.ts` |
| SsoSyncFieldKey | full_name \| avatar_url \| telefone | `src/hooks/useLastSsoProfileSync.ts` |
| ManifestacaoTipo | 210200 \| 210210 \| 210220 \| 210240 | `src/hooks/useManifestarNfe.ts` |
| ManifestacaoStatus | pendente \| ciencia \| confirmada \| desconhecida \| nao_realizada | `src/hooks/useNfeRecebidas.ts` |
| ResultadoAbertura | aberto \| sem_arquivo \| bloqueado | `src/hooks/useNotasFiscaisLocais.ts` |
| DirecaoNota | saida \| entrada \| indefinida | `src/hooks/useNotasFiscaisLocais.ts` |
| CHAVE_QUERY_NOTAS | 'notas-fiscais-locais' | `src/hooks/useNotasFiscaisLocais.ts` |
| OBS_BANCO_KEY | 'obs-banco' | `src/hooks/useObservabilidadeBanco.ts` |
| FrequenciaPagamento | semanal \| quinzenal \| mensal \| bimestral \| trimestral \| semestral \| anual | `src/hooks/usePagamentosRecorrentes.ts` |
| PapelAlcada | analista_financeiro \| diretora_financeira \| socio \| substituto_diretora \| substituto_reserva | `src/hooks/usePapeisAlcadaPagamento.ts` |
| TipoPedido | per \| dcomp | `src/hooks/usePerDcomp.ts` |
| StatusPedido | rascunho \| aguardando_transmissao \| transmitido \| em_analise \| deferido \| indeferido \| cancelado | `src/hooks/usePerDcomp.ts` |
| TipoCreditoOrigem | saldo_negativo \| pagamento_indevido \| retencao \| ressarcimento \| exportacao | `src/hooks/usePerDcomp.ts` |
| SeveridadeAlerta | error \| warning \| info | `src/hooks/usePreValidacaoSped.ts` |
| CHAVE_PADRAO_CCLASSTRIB | 'produto-cclasstrib-padrao' | `src/hooks/useProdutoCclasstribPadrao.ts` |
| REGRAS_CREDITOS_KEY | 'elisao-regras-creditos' | `src/hooks/useRegrasCreditosElisao.ts` |
| TipoRetencao | irrf \| csrf \| pis_cofins_csll \| inss \| iss \| cbs \| ibs | `src/hooks/useRetencoesFonte.ts` |
| StatusRetencao | pendente \| recolhido \| compensado \| cancelado | `src/hooks/useRetencoesFonte.ts` |
| SSOTipo | oidc \| saml | `src/hooks/useSSO.ts` |
| AppRole | admin \| financeiro \| operacional \| visualizador | `src/hooks/useSSO.ts` |
| JitVia | oidc-jit \| saml-broker-jit | `src/hooks/useSSOJitEvents.ts` |
| JitRole | admin \| financeiro \| operacional \| visualizador | `src/hooks/useSSOJitEvents.ts` |
| SubscriptionFrequencia | imediata \| horaria \| diaria | `src/hooks/useSavedFilterSubscriptions.ts` |
| SeveridadeAlerta | baixa \| media \| alta \| critica | `src/hooks/useSavedFilterSubscriptions.ts` |
| AppRole | admin \| financeiro \| operacional \| visualizador | `src/hooks/useSavedFilters.ts` |
| ScimDefaultRole | admin \| financeiro \| operacional \| visualizador | `src/hooks/useScimTokens.ts` |
| EventoBitrix | confirmada \| falso_positivo \| parecer \| reaberta | `src/hooks/useSincronizarAnomaliaBitrix.ts` |
| SituacaoCadastro | ok \| isento \| avisar \| bloquear | `src/hooks/useSituacaoAprovacaoConta.ts` |
| SeveridadeConsulta | critical \| warning \| info | `src/hooks/useSlowQueryAlerts.ts` |
| BackMethod | button \| swipe \| keyboard \| programmatic | `src/hooks/useSmartBack.ts` |
| TipoSolicitacaoLGPD | acesso \| portabilidade \| exclusao \| retificacao \| anonimizacao | `src/hooks/useSolicitacoesLGPD.ts` |
| SoundType | success \| error \| notification \| click \| warning | `src/hooks/useSoundFeedback.ts` |
| StatusSplitPayment | pendente \| processado \| repassado \| erro | `src/hooks/useSplitPayment.ts` |
| SsoOnboardingEventType | domain_resolved \| auto_redirect_started \| auto_redirect_cancelled \| manual_provider_selected \| redirect_dispatched \| redirect_failed \| password_fallback_used | `src/hooks/useSsoOnboardingAudit.ts` |
| TrilhaTipo | financeira \| tributaria \| sistema \| conformidade | `src/hooks/useTrilhaAuditoria.ts` |
| AcaoDecisaoRegime | simulated \| cache_hit \| decided \| exported | `src/hooks/useTrilhaDecisoesRegime.ts` |
| FiltroIA | todos \| sim \| nao | `src/hooks/useTrilhaDecisoesRegime.ts` |
| OrdemTrilha | desc \| asc | `src/hooks/useTrilhaDecisoesRegime.ts` |
| StatusConsistencia | ok \| desbalanceado \| sem_partidas \| orfao | `src/hooks/useVerificacaoIntegracoes.ts` |
| STATUS_ENTREGA | 'pendente', 'erro', 'enviando', 'entregue', 'morto' | `src/hooks/admin/useBarramento.ts` |
| BARRAMENTO | 'barramento' | `src/hooks/admin/useBarramento.ts` |
| EtapaCobranca | preventiva \| lembrete \| cobranca \| negociacao \| juridico | `src/hooks/expert-actions/types.ts` |
| ExpertActionType | criar_alerta \| gerar_relatorio \| listar_aprovacoes \| aprovar_pagamento \| navegar \| consultar_saldos \| criar_conta_pagar \| criar_conta_receber \| consultar_cliente \| consultar_fornecedor \| analisar_fluxo \| agendar_cobranca \| consultar_vencimentos \| gerar_boleto \| atualizar_score_cliente | `src/hooks/expert-actions/types.ts` |
| StatusPagamento | pago \| pendente \| vencido \| parcial \| cancelado | `src/hooks/financial/types.ts` |
| DiffKind | added \| removed \| changed \| unchanged | `src/lib/audit-diff.ts` |
| AuditActionType | preference_change \| filter_change \| preset_saved \| preset_loaded \| filters_reset | `src/lib/audit-logger.ts` |
| AuditPriority | critical \| high \| medium \| low \| info | `src/lib/audit-priority.ts` |
| AuditActionLike | INSERT \| UPDATE \| DELETE \| LOGIN \| LOGOUT \| EXPORT \| APPROVE \| REJECT | `src/lib/audit-priority.ts` |
| CenarioTipo | otimista \| realista \| pessimista | `src/lib/cashflow-scenarios.ts` |
| NaturezaConta | ativo \| passivo \| patrimonio \| receita \| despesa \| custo \| resultado | `src/lib/cfc-validator.ts` |
| CsvKind | faturamento \| folha | `src/lib/csv-importer.ts` |
| CurrencyCode | BRL \| USD \| EUR \| GBP \| JPY \| CNY \| ARS \| CLP | `src/lib/currency.ts` |
| GateId | 25 \| 27 \| 29 \| 30 \| 31 \| 32 \| 33 \| 34 \| 35 | `src/lib/db-gates.ts` |
| Severidade | critica \| alta \| media \| baixa | `src/lib/db-gates.ts` |
| HydrationStatus | success \| error | `src/lib/filterHydrationTelemetry.ts` |
| TipoDetectado | pdf \| png \| jpeg \| zip \| gzip \| pfx \| pem \| xml \| texto \| exe \| elf \| macho \| wasm \| classe \| script \| webp \| desconhecido | `src/lib/magic-bytes.ts` |
| JOBS_MANUTENCAO | 'daily_cleanup', 'admin_drop_old_partitions', 'admin_backfill_empresa_id', | `src/lib/manutencao-banco.ts` |
| TipoMeta | receita \| despesa \| lucro | `src/lib/metas-realizado.ts` |
| FUNCOES_RPC_PERMITIDAS | 'monitor_table_bloat', 'snapshot_table_bloat', 'refresh_performance_alerts_weekly', 'sefaz_run_observability_checks', 'capture_slow_queries', | `src/lib/observabilidade-banco.ts` |
| NATUREZAS | 'devedora', 'credora' | `src/lib/plano-contas-csv-importer.ts` |
| TIPOS_CONTA | 'ativo', 'passivo', 'patrimonio_liquido', 'receita', 'despesa', 'custo', 'resultado', | `src/lib/plano-contas-csv-importer.ts` |
| EventoTipo | ENVIO_LOTE \| RETORNO_LOTE \| AUTORIZACAO \| REJEICAO \| CONSULTA \| CANCELAMENTO \| INUTILIZACAO \| CONTINGENCIA \| ERRO_CONEXAO \| TIMEOUT \| VALIDACAO | `src/lib/sefaz-event-logger.ts` |
| ValidacaoCategoriaId | periodo \| identificacao \| hash \| ecd \| cross_check \| lancamentos \| plano_contas \| cfc \| outros | `src/lib/sped-validacoes-categorias.ts` |
| SsoErrorCode | provider_not_found \| provider_disabled \| endpoint_missing \| invalid_provider_config \| network_error \| timeout \| unauthorized \| rate_limited \| missing_provider_id \| edge_function_error \| unknown | `src/lib/sso-error-messages.ts` |
| SloRetryKind | slo_retry_provider_started \| slo_retry_provider_succeeded \| slo_retry_provider_failed \| slo_retry_local_started \| slo_retry_local_succeeded \| slo_retry_local_failed | `src/lib/sso-slo-audit.ts` |
| SloFailureReason | provider_logout_failed \| local_cleanup_failed \| unknown | `src/lib/sso-slo-state.ts` |
| TarefaFunil | conta_pagar_nova \| conta_receber_nova \| conciliacao \| aprovacao | `src/lib/task-funnel.ts` |
| FaseFunil | iniciar \| concluir \| abandonar | `src/lib/task-funnel.ts` |
| NavEvent | nav_page_view \| nav_back | `src/lib/telemetry.ts` |
| ModuloId | M01 \| M02 \| M03 \| M04 \| M05 \| M06 \| M07 \| M08 \| M09 \| M10 \| M11 \| M12 | `src/lib/arquitetura/modulos.ts` |
| StatusWebhook | pending \| processing \| success \| failed \| retrying \| dead | `src/lib/asaas/webhooks.ts` |
| CodigoProblema | template_obrigatorio \| template_inexistente \| template_inativo \| offset_invalido \| offset_fora_da_faixa \| offset_duplicado \| ordem_duplicada \| ordem_fora_da_cronologia | `src/lib/cobranca/reguaEtapas.ts` |
| CHAVES_MAPEAMENTO_EXTRATO | 'data', 'descricao', 'valor', 'tipo' | `src/lib/conciliacao/mapeamento-extrato.ts` |
| STATUS_SESSAO | 'aberta', 'finalizada', 'cancelada' | `src/lib/conciliacao/sessoes.ts` |
| CategoriaIndice | liquidez \| endividamento \| rentabilidade \| atividade \| estrutura | `src/lib/contabil/indices.types.ts` |
| FormatoIndice | indice \| percentual \| dias \| moeda | `src/lib/contabil/indices.types.ts` |
| FaixaIndice | bom \| atencao \| critico \| neutro \| indefinido | `src/lib/contabil/indices.types.ts` |
| NaturezaSaldo | D \| C | `src/lib/contabil/livro-razao.ts` |
| TipoLivro | DIARIO \| RAZAO | `src/lib/contabil/termos-livro.ts` |
| FonteDemonstrativo | competencia \| caixa | `src/lib/contabilidade/demonstrativos-competencia.ts` |
| CenarioCbs | cronograma \| tcu \| livre | `src/lib/contabilidade/simulacao-regimes.ts` |
| REGIMES_ATUAIS | 'Simples Nacional', 'Lucro Presumido', 'Lucro Real' | `src/lib/contabilidade/simulacao-regimes.ts` |
| SistemaTributo | atual \| reforma | `src/lib/contabilidade/tributos-detalhados.ts` |
| AcaoBloqueio | liberar \| confirmar | `src/lib/duplicidade/bloqueios.ts` |
| STATUS_BLOQUEIO | 'ativo', 'confirmado', 'liberado', 'utilizado' | `src/lib/duplicidade/bloqueios.ts` |
| EventoContaTipo | receber \| pagar | `src/lib/financeiro/registrarEvento.ts` |
| TabelaTitulo | contas_receber \| contas_pagar | `src/lib/financeiro/status-titulo.ts` |
| STATUS_CONTAS_RECEBER | 'pendente', 'recebido', 'pago', 'vencido', 'cancelado', 'parcial', 'atrasado', 'em_acordo', | `src/lib/financeiro/status-titulo.ts` |
| STATUS_CONTAS_PAGAR | 'pendente', 'pago', 'vencido', 'cancelado', 'parcial' | `src/lib/financeiro/status-titulo.ts` |
| Severidade | erro \| aviso | `src/lib/nfe/pre-validar-ibscbs.ts` |
| TipoOperacaoOffline | criar_meta \| atualizar_meta \| remover_meta \| atualizar_contato \| lancar_transacao \| generico | `src/lib/offline/fila-offline.ts` |
| OrgPapel | RESPONSAVEL \| ADMIN \| MEMBRO \| LEITOR | `src/lib/organizacoes/convites.ts` |
| StatusConvite | PENDENTE \| UTILIZADO \| EXPIRADO | `src/lib/organizacoes/convites.ts` |
| MotivoRecusaConvite | CONVITE_INEXISTENTE \| CONVITE_UTILIZADO \| CONVITE_EXPIRADO \| EMAIL_DIVERGENTE | `src/lib/organizacoes/convites.ts` |
| OrigemValor | lei \| simulado | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| AliquotaAntiga | ICMS \| ISS \| PIS \| COFINS | `src/lib/reforma-tributaria/types.ts` |
| MOTIVOS_CONTINGENCIA | 'SEFAZ indisponível - manutenção programada', 'SEFAZ indisponível - problemas técnicos', 'Problemas de conectividade local', 'Timeout na comunicação com SEFAZ', 'Erro de certificado digital', 'Falha no webservice da SEFAZ', 'Contingência preventiva - evento especial', 'Outro motivo', | `src/lib/sefaz-contingency/constants.ts` |
| ContingencyMode | normal \| SCAN \| DPEC \| FSDA \| SVCAN \| SVCRS \| offline | `src/lib/sefaz-contingency/types.ts` |
| FormatoExportacao | csv \| pdf \| json | `src/lib/seguranca/exportacao-auditada.ts` |
| PAPEIS_QUE_EXPORTAM | 'admin', 'financeiro' | `src/lib/seguranca/exportacao-auditada.ts` |
| StatusToken | ativo \| expirado \| usado | `src/lib/seguranca/tokens-conta.ts` |
| SituacaoVerificacaoEmail | verificado \| pendente \| expirado \| nao_solicitado | `src/lib/seguranca/tokens-conta.ts` |
| AppRole | admin \| financeiro \| operacional \| visualizador | `src/lib/sso/consistency.ts` |
| Severity | error \| warning \| info | `src/lib/sso/consistency.ts` |
| Scope | claim_mapping \| allowed_domains \| role_mappings \| default_role \| global | `src/lib/sso/consistency.ts` |
| BulkOutcome | bloqueado \| seria_jit \| usuario_existente \| sem_email \| erro_rede | `src/lib/sso/sandbox-bulk-runner.ts` |
| StatusLinha | ok \| divergencia \| nao_encontrada | `src/lib/tributario/conciliacao-extrato.ts` |
| StatusConvite | pendente \| aceito \| expirado \| revogado | `src/lib/tributario/convites-contador.ts` |
| SeveridadeAjuste | aviso \| critico | `src/lib/tributario/diagnostico-parametros.ts` |
| OrdenacaoHistorico | data_desc \| data_asc \| economia_desc \| pendencia | `src/lib/tributario/historico-simulacao.ts` |
| SeveridadeAlertaPF | alta \| media \| baixa | `src/lib/tributario/pf-vinculada.ts` |
| TipoOperacao | venda_produto \| venda_servico \| compra_produto \| compra_servico | `src/lib/tributario/recomendar-empresa.ts` |
| RegimeTributario | simples_nacional \| lucro_presumido \| lucro_real | `src/lib/tributario/types.ts` |
| AnexoSimples | I \| II \| III \| IV \| V | `src/lib/tributario/types.ts` |
| PeriodicidadeApuracao | trimestral \| anual | `src/lib/tributario/types.ts` |
| REGIMES_BENCHMARK | 'simples_nacional', 'lucro_presumido', 'lucro_real', 'mei', 'arbitrado', | `src/lib/tributario/benchmarks/benchmark-setorial.ts` |
| FiltroSituacao | todos \| vigentes \| encerrados | `src/lib/tributario/beneficios/beneficio-fiscal.ts` |
| TIPOS_BENEFICIO | 'CREDITO_PRESUMIDO', 'CREDITO_OUTORGADO', 'REDUCAO_BASE', 'ISENCAO', 'DIFERIMENTO', 'ALIQUOTA_ZERO', 'SUSPENSAO', 'FINANCIAMENTO', 'INCENTIVO_MUNICIPAL', 'OUTRO', | `src/lib/tributario/beneficios/beneficio-fiscal.ts` |
| Periodicidade | mensal \| trimestral \| anual | `src/lib/tributario/calculadora/types.ts` |
| ModoLucroReal | anual_estimativa \| trimestral | `src/lib/tributario/calculadora/types.ts` |
| AtividadePresumido | comercio \| industria \| servicos_geral \| servicos_profissionais \| transporte_cargas \| transporte_passageiros \| servicos_hospitalares | `src/lib/tributario/calculadora/types.ts` |
| CatalogoId | ufs \| interestaduais \| faixas_simples \| itens_iss \| ncms \| protocolos_st | `src/lib/tributario/catalogos/alertas.ts` |
| SeveridadeAlerta | critico \| atencao | `src/lib/tributario/catalogos/alertas.ts` |
| TributoAliquotaReferencia | cbs \| ibs_uf \| ibs_mun | `src/lib/tributario/catalogos/aliquotas-referencia.ts` |
| CampoDivergenteIss | ausente \| excedente \| duplicado \| retencao \| aliquota_minima \| aliquota_maxima | `src/lib/tributario/catalogos/coerencia-iss.ts` |
| CampoDivergenteMva | sem_protocolo \| ncm_desconhecido \| mva_divergente \| mva_invalida \| vinculo_duplicado \| vigencia_invalida \| protocolo_sem_ufs \| uf_invalida \| cobertura_parcial | `src/lib/tributario/catalogos/coerencia-mva.ts` |
| CampoDivergenteNcm | ausente \| duplicado \| codigo_invalido \| aliquota_ipi \| monofasico \| mva_padrao | `src/lib/tributario/catalogos/coerencia-ncm.ts` |
| SituacaoCatalogo | ok \| divergente \| vazio | `src/lib/tributario/catalogos/painel.ts` |
| CatalogoOverlay | icms \| iss \| ncm \| monofasico \| mva_st \| interestaduais \| faixas_simples | `src/lib/tributario/catalogos/rejeicoes-auditoria.ts` |
| SeveridadeRejeicao | critico \| atencao | `src/lib/tributario/catalogos/rejeicoes-auditoria.ts` |
| OverlayId | icms \| iss \| ncm \| monofasico \| mva_st | `src/lib/tributario/catalogos/saude.ts` |
| StatusSaudeCatalogos | saudavel \| atencao \| critico | `src/lib/tributario/catalogos/saude.ts` |
| CatalogoRfbId | cclasstrib \| ncm \| nbs \| aliquota_cbs \| aliquota_ibs_uf \| aliquota_ibs_mun \| fundamentacao | `src/lib/tributario/catalogos/saude.ts` |
| StatusFrescorRfb | ok \| atencao \| critico | `src/lib/tributario/catalogos/saude.ts` |
| RegiaoBrasil | NORTE \| NORDESTE \| CENTRO_OESTE \| SUDESTE \| SUL | `src/lib/tributario/catalogos/types.ts` |
| TributoDarf | IRPJ \| CSLL \| PIS \| COFINS \| IPI \| IRRF \| CSRF \| INSS_RETENCAO | `src/lib/tributario/darf/types.ts` |
| TIPOS_CREDITO | 'ICMS', 'PIS_COFINS', 'IPI', 'IBS_CBS', 'OUTRO' | `src/lib/tributario/elisao/regras-creditos-schema.ts` |
| EspecificidadeRegra | ncm_exato \| prefixo \| generica | `src/lib/tributario/elisao/regras-creditos.ts` |
| RegimeAplicavel | simples \| presumido \| real | `src/lib/tributario/elisao/types.ts` |
| RiscoElisao | baixo \| medio \| alto | `src/lib/tributario/elisao/types.ts` |
| GrauRisco | leve \| medio \| grave | `src/lib/tributario/folha/types.ts` |
| PapelProtocolo | ORIGEM \| DESTINO \| AMBOS | `src/lib/tributario/icms/overlay-mva.ts` |
| MotivoRejeicaoMva | ncm_invalido \| protocolo_invalido \| mva_invalida \| mva_fora_da_faixa \| vigencia_invalida \| duplicado \| sem_uf_signataria \| uf_desconhecida \| papel_invalido | `src/lib/tributario/icms/overlay-mva.ts` |
| MotivoBloqueioMva | ncm_nao_sujeito_st \| operacao_isenta \| operacao_nao_tributada \| aliquota_zero \| operacao_imune \| operacao_suspensa | `src/lib/tributario/icms/overlay-mva.ts` |
| MotivoRejeicao | uf_desconhecida \| interna_invalida \| fcp_invalido \| duplicado | `src/lib/tributario/icms/overlay.ts` |
| UF | AC \| AL \| AP \| AM \| BA \| CE \| DF \| ES \| GO \| MA \| MT \| MS \| MG \| PA \| PB \| PR \| PE \| PI \| RJ \| RN \| RS \| RO \| RR \| SC \| SP \| SE \| TO | `src/lib/tributario/icms/types.ts` |
| RegiaoFiscal | N \| NE \| CO \| SE \| S | `src/lib/tributario/icms/types.ts` |
| SituacaoIcmsSt | tributada \| isenta \| nao_tributada \| aliquota_zero \| imune \| suspensa | `src/lib/tributario/icms/types.ts` |
| MotivoRejeicaoIss | codigo_ibge_invalido \| municipio_invalido \| aliquota_invalida \| fora_da_faixa_legal \| vigencia_invalida \| duplicado | `src/lib/tributario/ipi-iss/overlay-iss.ts` |
| StatusSugestaoIss | sem_catalogo \| conforme \| divergente | `src/lib/tributario/ipi-iss/overlay-iss.ts` |
| MotivoRejeicaoNcm | codigo_invalido \| duplicado \| aliquota_invalida \| aliquota_fora_da_faixa | `src/lib/tributario/ipi-iss/overlay-ncm.ts` |
| SituacaoIpi | tributada \| isenta \| nao_tributada \| aliquota_zero \| suspensa \| imune | `src/lib/tributario/ipi-iss/types.ts` |
| LocalIncidencia | estabelecimento_prestador \| local_da_prestacao \| domicilio_tomador | `src/lib/tributario/ipi-iss/types.ts` |
| FormaApuracao | trimestral \| anual_estimativa | `src/lib/tributario/irpj-csll/types.ts` |
| TipoAjuste | adicao \| exclusao | `src/lib/tributario/irpj-csll/types.ts` |
| AlvoAjuste | ambos \| irpj \| csll | `src/lib/tributario/irpj-csll/types.ts` |
| MotivoRejeicaoMonofasico | codigo_invalido \| duplicado | `src/lib/tributario/monofasico/overlay-monofasico.ts` |
| PosicaoCadeia | industria \| importador \| produtor \| distribuidor \| atacado \| varejo \| revenda | `src/lib/tributario/monofasico/types.ts` |
| RegimeApuracaoPisCofins | presumido \| real \| simples | `src/lib/tributario/monofasico/types.ts` |
| RegimeTributario | simples_nacional \| lucro_presumido \| lucro_real | `src/lib/tributario/motor/base.ts` |
| AnexoSimples | I \| II \| III \| IV \| V | `src/lib/tributario/motor/base.ts` |
| PeriodicidadeApuracao | trimestral \| anual | `src/lib/tributario/motor/base.ts` |
| TipoAlertaConformidade | score_baixo \| queda_abrupta \| tendencia_negativa \| obrigacoes_vencidas \| multa_acumulada | `src/lib/tributario/obrigacoes/alertas.ts` |
| SeveridadeAlerta | baixa \| media \| alta \| critica | `src/lib/tributario/obrigacoes/alertas.ts` |
| StatusRegistro | pendente \| entregue \| dispensada \| retificada | `src/lib/tributario/obrigacoes/conformidade.ts` |
| NivelConformidade | critico \| atencao \| bom \| excelente | `src/lib/tributario/obrigacoes/conformidade.ts` |
| DirecaoTendencia | alta \| estavel \| queda | `src/lib/tributario/obrigacoes/historico.ts` |
| SituacaoEnvioDigest | enviado \| ignorado \| falhou \| simulado | `src/lib/tributario/obrigacoes/observabilidade-digest.ts` |
| SEVERIDADES_DIGEST | 'critica', 'alta', 'media', 'baixa' | `src/lib/tributario/obrigacoes/preferencias-digest.ts` |
| FREQUENCIAS_DIGEST | 'diaria', 'semanal', 'mensal' | `src/lib/tributario/obrigacoes/preferencias-digest.ts` |
| RiscoProjetado | critico \| atencao \| estavel \| melhora | `src/lib/tributario/obrigacoes/projecao.ts` |
| RegimeAplicavel | simples \| presumido \| real \| todos | `src/lib/tributario/obrigacoes/types.ts` |
| Periodicidade | mensal \| trimestral \| anual \| marco | `src/lib/tributario/obrigacoes/types.ts` |
| Orgao | RFB \| SEFAZ \| CAIXA \| MTE | `src/lib/tributario/obrigacoes/types.ts` |
| … +83 linhas — lista completa em `context.json` | | |

## F. Validações de entrada

### F.1 Schemas Zod

- **telefone** (`src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts`, z.string):
  ```ts
  
  ```
- **email** (`src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts`, z.string):
  ```ts
  
  ```
- **esquema** (`src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts`, z.object):
  ```ts
  { name: z.string().trim().min(1, 'Informe o nome da regra').max(120, 'Máximo de 120 caracteres'), alert_type: z.enum(TIPOS_ALERTA), channel: z.enum(CANAIS), min_interval_seconds: z .number({ error: 'Informe um número' }) .int('Use um número inteiro') .min(0, 'Não pode ser negativo') .max(604800, 'Máximo de 7 dias (604800 s)'), message_template: z.string().max(2000, 'Máximo de 2000 caracteres'), recipients: z.array(z.string().max(200)), whatsapp_numbers: z.array(telefone), email_addresses: z.array(email), slack_channels: z.array(z.string().max(80)), sms_numbers: z.array(telefone), n8n_webhook_url: z .string() .trim() .refine((v) => v === '' || /^https:\/\/\S+$/.test(v), 'Use uma URL https://'), }
  ```
  - Regras cruzadas (refine): “Use uma URL https://”
- **categoriaSchema** (`src/components/categorias/CategoriaForm.tsx`, z.object):
  ```ts
  { nome: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'), tipo: z.enum(['receita', 'despesa']), cor: z.string().optional(), icone: z.string().optional(), }
  ```
- **formSchema** (`src/components/centros-custo/CentroCustoForm.tsx`, z.object):
  ```ts
  { codigo: z.string().min(1, 'Código é obrigatório').max(10, 'Máximo 10 caracteres'), nome: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100), descricao: z.string().max(500).optional(), parent_id: z.string().optional(), responsavel: z.string().max(100).optional(), orcamento_previsto: z.coerce.number().min(0, 'Valor deve ser positivo'), ativo: z.boolean(), }
  ```
- **clienteSchema** (`src/components/clientes/ClienteForm.tsx`, z.object):
  ```ts
  { razao_social: z.string().min(2, 'Razão social é obrigatória').max(200, 'Nome muito longo'), nome_fantasia: z.string().max(200, 'Nome muito longo').optional(), cnpj_cpf: z .string() .max(18, 'CNPJ/CPF inválido') .optional() .superRefine((val, ctx) => { if (val) { const result = validateCnpjCpf(val); if (!result.valid) { ctx.addIssue({ code: 'custom', message: result.message ?? 'CNPJ/CPF inválido' }); } } }), email: z .string() .email('E-mail inválido') .max(255, 'E-mail muito longo') .optional() .or(z.literal('')), telefone: z.string().max(20, 'Telefone muito longo').optional(), endereco: z.string().max(300, 'Endereço muito longo').optional(), cidade: z.string().max(100, 'Cidade muito longa').optional(), estado: z.string().max(2, 'Use a sigla do estado').optional(), contato: z.string().ma …
  ```
  - Regras cruzadas (refine): “E-mail muito longo”
- **formSchema** (`src/components/cobranca/AcordoParcelamentoDialog.helpers.ts`, z.object):
  ```ts
  { cliente_nome: z.string().min(2, 'Nome do cliente é obrigatório'), cliente_email: z.string().email().optional().or(z.literal('')), cliente_telefone: z.string().optional(), valor_original: z.number().positive('Valor deve ser maior que zero'), desconto_percentual: z.number().min(0).max(100).default(0), juros_percentual: z.number().min(0).max(100).default(0), numero_parcelas: z.number().min(1).max(60), data_primeiro_vencimento: z.date(), dia_vencimento: z.number().min(1).max(31), observacoes: z.string().optional(), }
  ```
- **itemSchema** (`src/components/compras/PedidoCompraForm.tsx`, z.object):
  ```ts
  { descricao: z.string().min(1, 'Descrição é obrigatória'), quantidade: z.number().min(0.01, 'Quantidade deve ser maior que zero'), valor_unitario: z.number().min(0, 'Valor unitário não pode ser negativo'), }
  ```
- **formSchema** (`src/components/compras/PedidoCompraForm.tsx`, z.object):
  ```ts
  { empresa_id: z.string().min(1, 'Empresa é obrigatória'), fornecedor_id: z.string().min(1, 'Fornecedor é obrigatório'), centro_custo_id: z.string().optional(), data_entrega_prevista: z.string().optional(), observacoes: z.string().optional(), itens: z.array(itemSchema).min(1, 'Adicione pelo menos um item'), }
  ```
- **ipSchema** (`src/components/configuracoes/SecuritySettings.tsx`, z.string):
  ```ts
  
  ```
- **contaPagarSchema** (`src/components/contas-pagar/ContaPagarForm.helpers.ts`, z.object):
  ```ts
  { fornecedor_id: z.string().optional(), fornecedor_nome: z .string() .min(2, 'Nome do fornecedor é obrigatório') .max(200, 'Nome muito longo'), fornecedor_documento: z .string() .optional() .refine((v) => !v?.trim() || validateCPFOrCNPJ(v), 'CNPJ ou CPF inválido'), descricao: z.string().min(3, 'Descrição é obrigatória').max(500, 'Descrição muito longa'), valor: z.number().positive('Valor deve ser maior que zero').max(999999999, 'Valor muito alto'), data_vencimento: z.string().min(1, 'Data de vencimento é obrigatória'), data_emissao: z.string().optional(), empresa_id: z.string().min(1, 'Empresa é obrigatória'), centro_custo_id: z.string().optional(), categoria_id: z.string().optional(), conta_bancaria_id: z.string().optional(), tipo_cobranca: z.enum([ 'boleto', 'pix', 'cartao_credito', 'car …
  ```
  - Regras cruzadas (refine): “CNPJ ou CPF inválido”
- **pagamentoSchema** (`src/components/contas-pagar/RegistrarPagamentoDialog.helpers.ts`, z.object, encadeia refine):
  ```ts
  { valor_pago: z.number().positive('Valor deve ser maior que zero'), data_pagamento: z.string().min(1, 'Data é obrigatória'), conta_bancaria_id: z.string().optional(), observacoes: z.string().max(500, 'Observações muito longas').optional(), }
  ```
  - Regras cruzadas (refine): “Diga por que a data é anterior a hoje.”
- **contaReceberSchema** (`src/components/contas-receber/ContaReceberForm.tsx`, z.object):
  ```ts
  { cliente_id: z.string().optional(), cliente_nome: z.string().min(2, 'Nome do cliente é obrigatório').max(200, 'Nome muito longo'), descricao: z.string().min(3, 'Descrição é obrigatória').max(500, 'Descrição muito longa'), valor: z.number().positive('Valor deve ser maior que zero').max(999999999, 'Valor muito alto'), data_vencimento: z.string().min(1, 'Data de vencimento é obrigatória'), data_emissao: z.string().optional(), empresa_id: z.string().min(1, 'Empresa é obrigatória'), centro_custo_id: z.string().optional(), categoria_id: z.string().optional(), conta_bancaria_id: z.string().optional(), vendedor_id: z.string().optional(), tipo_cobranca: z.enum([ 'boleto', 'pix', 'cartao_credito', 'cartao_debito', 'transferencia', 'dinheiro', ]), numero_documento: z.string().max(50).optional(), cod …
  ```
- **recebimentoSchema** (`src/components/contas-receber/RegistrarRecebimentoDialog.tsx`, z.object):
  ```ts
  { valor_recebido: z.number().positive('Valor deve ser maior que zero'), data_recebimento: z.string().min(1, 'Data é obrigatória'), conta_bancaria_id: z.string().optional(), observacoes: z.string().max(500, 'Observações muito longas').optional(), }
  ```
- **empresaSchema** (`src/components/empresas/empresa-form-model.ts`, z.object):
  ```ts
  { cnpj: z .string() .min(14, 'CNPJ é obrigatório') .max(18, 'CNPJ inválido') .refine(validateCNPJ, 'CNPJ inválido'), razao_social: z.string().min(3, 'Razão Social é obrigatória').max(255, 'Máximo 255 caracteres'), nome_fantasia: z.string().max(255, 'Máximo 255 caracteres').optional().nullable(), sigla: z.string().max(10, 'Máximo 10 caracteres').optional().nullable(), inscricao_estadual: z.string().max(20, 'Máximo 20 caracteres').optional().nullable(), telefone: z.string().max(20, 'Máximo 20 caracteres').optional().nullable(), email: z .string() .email('Email inválido') .max(255, 'Máximo 255 caracteres') .optional() .nullable() .or(z.literal('')), endereco: z.string().max(500, 'Máximo 500 caracteres').optional().nullable(), cidade: z.string().max(100, 'Máximo 100 caracteres').optional().nul …
  ```
  - Regras cruzadas (refine): “CNPJ inválido” · “CNAE deve ter entre 2 e 7 dígitos”
- **transferenciaSchema** (`src/components/financeiro/TransferenciaDialog.tsx`, z.object, encadeia refine):
  ```ts
  { empresa_id: z.string().min(1, 'Selecione a empresa'), conta_origem_id: z.string().min(1, 'Selecione a conta de origem'), conta_destino_id: z.string().min(1, 'Selecione a conta de destino'), valor: z.number().positive('Valor deve ser maior que zero'), data_transferencia: z.string().min(1, 'Data é obrigatória'), descricao: z.string().optional(), }
  ```
  - Regras cruzadas (refine): “As contas de origem e destino devem ser diferentes”
- **fornecedorSchema** (`src/components/fornecedores/FornecedorForm.tsx`, z.object):
  ```ts
  { razao_social: z.string().min(2, 'Razão social é obrigatória').max(200, 'Nome muito longo'), nome_fantasia: z.string().max(200, 'Nome muito longo').optional(), cnpj_cpf: z .string() .max(18, 'CNPJ/CPF inválido') .optional() .superRefine((val, ctx) => { if (val) { const result = validateCnpjCpf(val); if (!result.valid) { ctx.addIssue({ code: 'custom', message: result.message ?? 'CNPJ/CPF inválido' }); } } }), email: z .string() .email('E-mail inválido') .max(255, 'E-mail muito longo') .optional() .or(z.literal('')), telefone: z.string().max(20, 'Telefone muito longo').optional(), endereco: z.string().max(300, 'Endereço muito longo').optional(), cidade: z.string().max(100, 'Cidade muito longa').optional(), estado: z.string().max(2, 'Use a sigla do estado').optional(), contato: z.string().ma …
  ```
  - Regras cruzadas (refine): “E-mail muito longo”
- **motivoSchema** (`src/components/insights-ia/anomalia/ReabrirAnomaliasLoteDialog.tsx`, z.string):
  ```ts
  
  ```
- **formSchema** (`src/components/pagamentos-recorrentes/pagamento-recorrente-model.ts`, z.object):
  ```ts
  { descricao: z.string().min(3, 'Descrição deve ter pelo menos 3 caracteres'), fornecedor_nome: z.string().min(2, 'Fornecedor é obrigatório'), valor: z.number().min(0.01, 'Valor deve ser maior que zero'), dia_vencimento: z.number().min(1).max(31, 'Dia deve estar entre 1 e 31'), frequencia: z.enum([ 'semanal', 'quinzenal', 'mensal', 'bimestral', 'trimestral', 'semestral', 'anual', ]), data_inicio: z.date(), data_fim: z.date().optional().nullable(), empresa_id: z.string().uuid('Selecione uma empresa'), centro_custo_id: z.string().optional().nullable(), tipo_cobranca: z.string().default('transferencia'), observacoes: z.string().optional().nullable(), }
  ```
- **receitasSchema** (`src/components/tributario/calculadora/schemas.ts`, z.object):
  ```ts
  { receitaBrutaAnual: z.number().min(0), percentualServicos: z.number().min(0).max(100), devolucoes: z.number().min(0).optional(), descontosIncondicionais: z.number().min(0).optional(), }
  ```
- **folhaSchema** (`src/components/tributario/calculadora/schemas.ts`, z.object):
  ```ts
  { folhaAnual: z.number().min(0), proLabore: z.number().min(0).optional(), aliquotaRat: z.number().min(0).max(0.03).optional(), aliquotaTerceiros: z.number().min(0).max(0.1).optional(), }
  ```
- **estadualMunicipalSchema** (`src/components/tributario/calculadora/schemas.ts`, z.object):
  ```ts
  { aliquotaIcms: z.number().min(0).max(0.4).optional(), aliquotaIcmsInterestadual: z.number().min(0).max(0.4).optional(), creditoIcmsCompras: z.number().min(0).optional(), icmsSt: z.number().min(0).optional(), difal: z.number().min(0).optional(), aliquotaIss: z.number().min(0).max(0.05).optional(), }
  ```
- **creditosPisCofinsSchema** (`src/components/tributario/calculadora/schemas.ts`, z.object):
  ```ts
  { insumos: z.number().min(0).optional(), energiaEletrica: z.number().min(0).optional(), alugueisPj: z.number().min(0).optional(), depreciacao: z.number().min(0).optional(), fretesVenda: z.number().min(0).optional(), devolucoesVenda: z.number().min(0).optional(), arrendamentoMercantil: z.number().min(0).optional(), outros: z.number().min(0).optional(), }
  ```
- **lalurSchema** (`src/components/tributario/calculadora/schemas.ts`, z.object):
  ```ts
  { adicoesMultas: z.number().min(0).optional(), adicoesBrindes: z.number().min(0).optional(), adicoesProvisoes: z.number().min(0).optional(), adicoesDoacoes: z.number().min(0).optional(), adicoesOutras: z.number().min(0).optional(), exclusoesDividendos: z.number().min(0).optional(), exclusoesReversaoProvisoes: z.number().min(0).optional(), exclusoesIncentivos: z.number().min(0).optional(), exclusoesOutras: z.number().min(0).optional(), }
  ```
- **retencoesSchema** (`src/components/tributario/calculadora/schemas.ts`, z.object):
  ```ts
  { irrfSofrido: z.number().min(0).optional(), csrfSofrido: z.number().min(0).optional(), inssSofrido: z.number().min(0).optional(), issRetido: z.number().min(0).optional(), }
  ```
- **valor** (`src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts`, z.string, encadeia refine, transform):
  ```ts
  
  ```
  - Regras cruzadas (refine): “Valor inválido”
- **notaFiscalOCRSchema** (`src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts`, z.object):
  ```ts
  { numero: z.string().transform(opcional), serie: z.string().transform(opcional), chave_acesso: digitos(44, 'Chave de acesso deve ter 44 dígitos'), nome_emitente: z.string().transform(opcional), cnpj_emitente: digitos(14, 'CNPJ deve ter 14 dígitos'), nome_destinatario: z.string().transform(opcional), cnpj_destinatario: digitos(14, 'CNPJ deve ter 14 dígitos'), data_emissao: z .string() .refine((s) => s === '' || /^\d{4}-\d{2}-\d{2}$/.test(s), 'Data inválida') .transform(opcional), valor_total: valor, valor_icms: valor, valor_pis: valor, valor_cofins: valor, valor_ipi: valor, }
  ```
  - Regras cruzadas (refine): “Data inválida”
- **Schema** (`src/components/tributario/onboarding/StepConvidarContador.tsx`, z.object):
  ```ts
  { email: z.string().trim().email('E-mail inválido').max(255), nome: z.string().trim().max(120).optional(), }
  ```
- **percentual** (`src/components/tributario/regime-tributario/regimeTributario.helpers.ts`, z.string, encadeia transform):
  ```ts
  
  ```
- **regimeFormSchema** (`src/components/tributario/regime-tributario/regimeTributario.helpers.ts`, z.object):
  ```ts
  { regime: z.enum(VALORES, { error: 'Selecione o regime tributário.' }), reducao_cbs: percentual, reducao_ibs: percentual, data_inicio: z .string() .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data de início da vigência.') .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Data de início inválida.'), ativo: z.boolean(), }
  ```
  - Regras cruzadas (refine): “Data de início inválida.”
- **envSchema** (`src/config/env.ts`, z.object):
  ```ts
  { /** URL base do Supabase, ex: https://bwwbeyolnnzppeuhgkcd.supabase.co */ SUPABASE_URL: z .string() .url('VITE_SUPABASE_URL deve ser uma URL válida') .refine((v) => v.includes('supabase.co'), { message: 'VITE_SUPABASE_URL deve apontar para supabase.co', }), /** Chave publicável (sb_publishable_…) — segura para expor no bundle */ SUPABASE_PUBLISHABLE_KEY: z .string() .min(20, 'VITE_SUPABASE_PUBLISHABLE_KEY parece inválida') .refine((v) => v.startsWith('sb_publishable_') || v.startsWith('eyJ'), { message: 'VITE_SUPABASE_PUBLISHABLE_KEY deve começar com sb_publishable_ ou eyJ', }), /** Ref do projeto — 20 chars alfanuméricos */ SUPABASE_PROJECT_ID: z .string() .length(20, 'VITE_SUPABASE_PROJECT_ID deve ter exatamente 20 caracteres'), /** Client ID OAuth do Bling. Opcional — degradação graci …
  ```
  - Regras cruzadas (refine): “VITE_SUPABASE_URL deve apontar para supabase.co” · “VITE_SUPABASE_PUBLISHABLE_KEY deve começar com sb_publishable_ ou eyJ”
- **balanceteRowSchema** (`src/hooks/useBalancete.ts`, z.object):
  ```ts
  { conta_id: z.string(), codigo: z.string(), nome: z.string(), tipo: z .string() .nullable() .transform((v) => v ?? ''), natureza: z .string() .nullable() .transform((v) => v ?? ''), nivel: z.coerce.number().int().min(1).catch(1), aceita_lancamento: z .boolean() .nullable() .transform((v) => v ?? true), saldo_anterior: numero, debitos: numero, creditos: numero, saldo_final: numero, }
  ```
- **balanceteSchema** (`src/hooks/useBalancete.ts`, z.array):
  ```ts
  balanceteRowSchema
  ```
- **agregadosSchema** (`src/hooks/useIndicesContabeis.ts`, z.object):
  ```ts
  { ativo_total: numero, ativo_circulante: numero, ativo_nao_circulante: numero, realizavel_lp: numero, imobilizado: numero, disponibilidades: numero, clientes: numero, estoques: numero, passivo_circulante: numero, passivo_nao_circulante: numero, fornecedores: numero, patrimonio_liquido: numero, receita_bruta: numero, deducoes_receita: numero, receita_liquida: numero, cmv: numero, lucro_liquido: numero, dias_periodo: z.coerce.number().int().positive().catch(1), }
  ```
- **movimentoSchema** (`src/hooks/useLivroRazao.ts`, z.object):
  ```ts
  { data_lancamento: z.string(), descricao: z.string().nullable(), tipo: z.string().nullable(), valor: z.union([z.number(), z.string()]).nullable(), }
  ```
- **movimentosSchema** (`src/hooks/useLivroRazao.ts`, z.array):
  ```ts
  movimentoSchema
  ```
- **nStr** (`src/hooks/financial/views.schemas.ts`, z.string, encadeia default, nullable, optional):
  ```ts
  
  ```
- **nNum** (`src/hooks/financial/views.schemas.ts`, z.number, encadeia default, nullable, optional):
  ```ts
  
  ```
- **contasReceberPainelRowSchema** (`src/hooks/financial/views.schemas.ts`, z.object):
  ```ts
  { id: nStr, descricao: nStr, valor: nNum, data_vencimento: nStr, data_recebimento: nStr, status: nStr, cliente_id: nStr, user_id: nStr, created_at: nStr, updated_at: nStr, empresa_id: nStr, categoria_id: nStr, centro_custo_id: nStr, forma_recebimento: nStr, conta_bancaria_id: nStr, numero_documento: nStr, observacoes: nStr, valor_recebido: nNum, juros: nNum, multa: nNum, desconto: nNum, recorrente: nBool, parcela_atual: nNum, total_parcelas: nNum, anexo_url: nStr, score: nNum, metadata: nMeta, cliente_nome: nStr, etapa_cobranca: nStr, tipo_cobranca: nStr, numero_parcela_atual: nNum, valor_desconto: nNum, chave_pix: nStr, data_emissao: nStr, categoria_nome: nStr, cliente_razao_social: nStr, cliente_nome_fantasia: nStr, cliente_nome_display: nStr, centro_custo_nome: nStr, conta_bancaria_nome …
  ```
- **contasPagarPainelRowSchema** (`src/hooks/financial/views.schemas.ts`, z.object):
  ```ts
  { id: nStr, descricao: nStr, valor: nNum, data_vencimento: nStr, data_pagamento: nStr, status: nStr, fornecedor_id: nStr, user_id: nStr, created_at: nStr, updated_at: nStr, empresa_id: nStr, categoria_id: nStr, centro_custo_id: nStr, forma_pagamento: nStr, conta_bancaria_id: nStr, numero_documento: nStr, observacoes: nStr, valor_pago: nNum, juros: nNum, multa: nNum, desconto: nNum, recorrente: nBool, parcela_atual: nNum, total_parcelas: nNum, anexo_url: nStr, metadata: nMeta, categoria: nStr, fornecedor_nome: nStr, categoria_nome: nStr, centro_resultado: nStr, aprovado_por: nStr, tipo_cobranca: nStr, fornecedor_razao_social: nStr, fornecedor_nome_fantasia: nStr, fornecedor_nome_display: nStr, centro_custo_nome: nStr, conta_bancaria_nome: nStr, // RB-011 (colunas no fim da view; ausentes at …
  ```
- **ipSchema** (`src/lib/ip-whitelist-schema.ts`, z.string, encadeia refine):
  ```ts
  
  ```
- **cidrSchema** (`src/lib/ip-whitelist-schema.ts`, z.string, encadeia refine, transform):
  ```ts
  
  ```
- **ipWhitelistFormSchema** (`src/lib/ip-whitelist-schema.ts`, z.object):
  ```ts
  { ip_address: ipSchema, cidr_range: cidrSchema, description: z .string() .trim() .min(1, 'Informe uma descrição') .max(200, 'Descrição muito longa (máx. 200)'), }
  ```
- **percentual** (`src/lib/tributario/projecao-reforma-salva.ts`, z.number):
  ```ts
  
  ```
- **parametrosProjecaoSchema** (`src/lib/tributario/projecao-reforma-salva.ts`, z.object):
  ```ts
  { faturamentoAnual: z.number().finite().positive('Informe um faturamento maior que zero.'), percentualServicos: percentual, percentualComercio: percentual.optional(), pisCofinsAtual: percentual.optional(), icmsAtual: percentual.optional(), issAtual: percentual.optional(), setor: z .enum(['geral', 'servicos', 'comercio', 'industria', 'saude', 'educacao', 'agro']) .optional(), }
  ```
- **rotuloProjecaoSchema** (`src/lib/tributario/projecao-reforma-salva.ts`, z.string):
  ```ts
  
  ```
- **benchmarkFormSchema** (`src/lib/tributario/benchmarks/benchmark-setorial.ts`, z.object, encadeia superRefine):
  ```ts
  { setor: z .string() .transform((s) => s.trim()) .pipe(z.string().min(2, 'Informe o setor (mínimo 2 caracteres).').max(160, 'Máximo de 160.')), cnae_prefix: z .string() .transform((s) => s.trim()) .pipe(z.string().regex(/^[0-9]{2,7}$/, 'O CNAE deve ter de 2 a 7 dígitos numéricos.')), regime: z.enum(REGIMES_BENCHMARK, { error: 'Selecione o regime.' }), carga_media_pct: percentualOpcional('A carga média').refine((n) => n !== null, { message: 'Informe a carga média (%).', }), carga_p25_pct: percentualOpcional('O P25'), mediana: percentualOpcional('A mediana'), carga_p75_pct: percentualOpcional('O P75'), vigencia_inicio: z.string().regex(REGEX_DATA, 'Informe o início da vigência.'), vigencia_fim: z.string().transform((s) => (s.trim() === '' ? null : s.trim())), fonte: z.string().transform((s) …
  ```
  - Regras cruzadas (refine): “Informe a carga média (%).” · “O P75 deve ser maior ou igual ao P25.”
- **percentualOpcional** (`src/lib/tributario/beneficios/beneficio-fiscal.ts`, z.string, encadeia transform):
  ```ts
  
  ```
- **criteriosJson** (`src/lib/tributario/beneficios/beneficio-fiscal.ts`, z.string, encadeia transform):
  ```ts
  
  ```
- **beneficioFormSchema** (`src/lib/tributario/beneficios/beneficio-fiscal.ts`, z.object, encadeia superRefine):
  ```ts
  { codigo: z .string() .transform((s) => s.trim()) .pipe(z.string().min(2, 'Informe o código (mínimo 2 caracteres).').max(60, 'Máximo de 60.')), nome: z .string() .transform((s) => s.trim()) .pipe(z.string().min(2, 'Informe o nome (mínimo 2 caracteres).').max(200, 'Máximo de 200.')), uf: z.string().refine((v) => (UFS_BENEFICIO as readonly string[]).includes(v), { message: 'Selecione a UF.', }), tipo: z.enum(TIPOS_BENEFICIO, { error: 'Selecione o tipo.' }), descricao: textoOpcional(2000), percentual: percentualOpcional, criterios: criteriosJson, base_legal: textoOpcional(500), vigente_de: z.string().regex(REGEX_DATA, 'Informe o início da vigência.'), vigente_ate: z.string().transform((s) => (s.trim() === '' ? null : s.trim())), }
  ```
  - Regras cruzadas (refine): “Selecione a UF.” · “Data inválida.”
- **emailSchema** (`src/pages/Auth.hooks.ts`, z.string):
  ```ts
  
  ```
- **loginPasswordSchema** (`src/pages/Auth.hooks.ts`, z.string):
  ```ts
  
  ```
- **budgetSchema** (`src/pages/orcamentos.types.ts`, z.object):
  ```ts
  { category: z.string().min(1, 'Selecione uma categoria'), budgeted_amount: z.number().min(0.01, 'Valor deve ser maior que zero'), period: z.string().min(7, 'Selecione o período'), }
  ```
- **naoNegativo** (`src/pages/tributario/CalculadoraTributaria.helpers.ts`, z.number):
  ```ts
  
  ```
- **camposSchema** (`src/pages/tributario/CalculadoraTributaria.helpers.ts`, z.object):
  ```ts
  { receitaBrutaAnual: receitasSchema.shape.receitaBrutaAnual, percentualServicos: receitasSchema.shape.percentualServicos, folhaAnual: folhaSchema.shape.folhaAnual, aliquotaRat: folhaSchema.shape.aliquotaRat, aliquotaTerceiros: folhaSchema.shape.aliquotaTerceiros, aliquotaIcms: estadualMunicipalSchema.shape.aliquotaIcms, aliquotaIss: estadualMunicipalSchema.shape.aliquotaIss, creditoIcmsCompras: estadualMunicipalSchema.shape.creditoIcmsCompras, prejuizoAcumulado: naoNegativo, adicoesLalur: lalurSchema.shape.adicoesOutras, exclusoesLalur: lalurSchema.shape.exclusoesOutras, creditoPisCofinsInsumos: creditosPisCofinsSchema.shape.insumos, creditoPisCofinsEnergia: creditosPisCofinsSchema.shape.energiaEletrica, creditoPisCofinsAlugueis: creditosPisCofinsSchema.shape.alugueisPj, creditoPisCofinsFr …
  ```
- **schema** (`supabase/functions/_shared/contract-response_test.ts`, z.object):
  ```ts
  { nome: z.string().trim().min(1), quantidade: z.number().int().positive(), }
  ```
- **result** (`supabase/functions/_shared/contract-response_test.ts`, z.object):
  ```ts
  { id: z.string() }
  ```
- **Schema** (`supabase/functions/_shared/contract-validator_test.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid() }
  ```
- **WebhookIdempotencySchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { id: z.string().optional(), provider: z.string().optional(), processed: z.boolean().default(false), error_message: z.string().optional().nullable(), }
  ```
- **AsaasWebhookSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { event: z.string(), // COB-06: os campos abaixo são usados para registrar o pagamento órfão // (sem vínculo local) em vez de descartá-lo. Todos opcionais: o Asaas muda // o payload entre versões e campo ausente não pode derrubar o evento. payment: z .object({ id: z.string(), status: z.string().optional(), customer: z.string().optional(), billingType: z.string().optional(), value: z.number().optional(), netValue: z.number().optional(), dueDate: z.string().optional(), paymentDate: z.string().optional(), confirmedDate: z.string().optional(), clientPaymentDate: z.string().optional(), description: z.string().optional(), externalReference: z.string().optional(), invoiceUrl: z.string().optional(), invoiceNumber: z.string().optional(), bankSlipUrl: z.string().optional(), }) .optional(), transfer: …
  ```
- **BlingWebhookSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { eventId: z.string().trim().min(1).optional(), date: z.string().datetime().optional(), version: z.union([z.string().trim().min(1), z.number()]).optional(), companyId: z.union([z.string().trim().min(1), z.number()]).optional(), event: z.string().trim().min(1), module: z.string().optional(), data: z.record(z.any()), retries: z.number().optional(), }
  ```
- **Bitrix24WebhookSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { event: z.string(), data: z.object({ FIELDS: z.record(z.any()), }), ts: z.string().optional(), auth: z .object({ domain: z.string().optional(), client_endpoint: z.string().optional(), server_endpoint: z.string().optional(), member_id: z.string().optional(), application_token: z.string().optional(), }) .optional(), }
  ```
- **AsaasProxySchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { action: z.string(), data: z.record(z.any()).optional(), }
  ```
- **BlingProxySchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { action: z.string(), }
  ```
- **AnalyzeDocumentSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { fileName: z.string(), fileType: z.string(), fileContent: z.string(), // base64 }
  ```
- **WhatsappWebhookSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { event: z.string(), messageId: z.string().optional(), status: z.string().optional(), from: z.string(), text: z.string().optional(), }
  ```
- **CnpjaLookupSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { cnpj: z.string().min(14), /** Reconsulta manual: ignora o cache e chama o provedor (o rate limit continua valendo). */ force: z.boolean().optional(), /** * Só responde do cache: não chama o provedor nem consome rate limit. * Usado para exibir a situação cadastral já conhecida ao abrir o cadastro. */ somenteCache: z.boolean().optional(), }
  ```
- **EnviarAlertaEmailSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { tipo: z.enum(['vencimento', 'inadimplencia', 'aprovacao', 'ruptura', 'asaas_failure']), destinatario: z.string().email(), dados: z.object({ titulo: z.string(), mensagem: z.string(), valor: z.number().optional(), dataVencimento: z.string().optional(), urlAcao: z.string().optional(), }), }
  ```
- **OptionalEmpresaIdSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid().optional().nullable(), }
  ```
- **BenchmarkingSetorialSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { metricas: z.record(z.any()), setor: z.string().optional(), }
  ```
- **ContabilizarEventoSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), tipo_evento: z.enum(['conta_pagar', 'conta_receber', 'movimentacao']), evento_id: z.string().uuid(), valor: z.number().positive(), data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), descricao: z.string().optional(), categoria_id: z.string().uuid().optional().nullable(), dry_run: z.boolean().optional(), ignore_rules: z.boolean().optional(), }
  ```
- **ExecutarRelatoriosSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { relatorio_id: z.string().uuid().optional().nullable(), }
  ```
- **WhatsappIaProativoSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { action: z.enum(['analisar-alertas', 'enviar-mensagem', 'gerar-resposta-ia', 'test']), data: z.record(z.any()).optional(), }
  ```
- **ExpertAgentSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { // Limite adicionado como mitigação GHSA-mrhx-c7xc-m3w5 (zod v3 DoS por array). messages: z .array( z.object({ role: z.string(), content: z.string(), }) ) .max(100), context: z.string().optional().nullable(), conversationSummary: z.string().optional().nullable(), }
  ```
- **CalculoIvaSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { faturamentoAnual: z.number(), ano: z.number().optional(), setor: z.string().optional(), }
  ```
- **uuid** (`supabase/functions/_shared/validation.ts`, z.string):
  ```ts
  
  ```
- **NfeVinculoProxySchema** (`supabase/functions/_shared/validation.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('suggest'), nfeId: uuid }).strict(), z.object({ action: z.literal('link'), nfeId: uuid, contaPagarId: uuid }).strict(), z.object({ action: z.literal('unlink'), nfeId: uuid }).strict(), z .object({ action: z.literal('create_from_nfe'), nfeId: uuid, dataVencimento: z .string() .regex(/^\d{4}-\d{2}-\d{2}$/) .optional() .nullable(), categoriaId: uuid.optional().nullable(), }) .strict(), ]
  ```
- **CompensacaoMetadadosSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { regra_id: uuid.optional().nullable(), compensacao_valor: z.number().optional().nullable(), compensacao_motivo: z.string().max(500).optional().nullable(), compensacao_classificacao: z.string().max(200).optional().nullable(), compensacao_regra: z.string().max(500).optional().nullable(), compensacao_evidencia_url: z.string().max(2000).optional().nullable(), }
  ```
- **ConciliacaoProxySchema** (`supabase/functions/_shared/validation.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z .object({ action: z.literal('confirmar'), transacaoId: uuid, contaPagarId: uuid.optional().nullable(), contaReceberId: uuid.optional().nullable(), // Sem `.int()`: apesar do nome, o valor trafega em reais (`-0.03`), que é // exatamente o que a tolerância de centavos produz. Exigir inteiro fazia // toda conciliação com ajuste ser rejeitada com 400 antes de chegar ao RPC. ajusteCentavos: z.number().optional().nullable(), metadados: CompensacaoMetadadosSchema.optional().nullable(), }) .strict(), z.object({ action: z.literal('desfazer'), transacaoId: uuid }).strict(), ]
  ```
- **CategorizarDespesaSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { // Limite adicionado como mitigação GHSA-mrhx-c7xc-m3w5 (zod v3 DoS por array). despesas: z .array( z.object({ id: z.string().optional(), descricao: z.string(), valor: z.number(), fornecedor_nome: z.string().optional(), data_vencimento: z.string().optional(), }) ) .max(500), }
  ```
- **FaturamentoMesSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { ano: z.number().int(), mes: z.number().int().min(0).max(11), receita_bruta: z.number().nonnegative(), }
  ```
- **FolhaMesSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { ano: z.number().int(), mes: z.number().int().min(0).max(11), valor: z.number().nonnegative(), }
  ```
- **ParametrosSimulacaoSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { faturamentoAnual: z.number().nonnegative(), faturamentoMensal: z.array(FaturamentoMesSchema).optional(), folhaAnual: z.number().nonnegative().optional(), folhaMensal: z.array(FolhaMesSchema).optional(), percentualServicos: z.number().min(0).max(100).optional(), margemLucro: z.number().optional(), setor: z.string().optional(), atividade: z.string().optional(), cnaePrincipal: z.string().optional(), custos: z.number().nonnegative().optional(), despesas: z.number().nonnegative().optional(), }
  ```
- **SimularSimplesRpcSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { faturamentoAnual: z.number().nonnegative(), rbt12: z.number().nonnegative().optional().nullable(), folha12m: z.number().nonnegative().optional().nullable(), percentualServicos: z.number().min(0).max(100).optional().nullable(), anexoForcado: z.string().optional().nullable(), }
  ```
- **DecidirRegimeSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { parametros: ParametrosSimulacaoSchema, ano: z.number().int().optional(), mes: z.number().int().min(1).max(12).optional(), regimeAtual: z.enum(['simples', 'presumido', 'real']).optional().nullable(), }
  ```
- **ProjecaoReformaSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { faturamentoAnual: z.number().nonnegative(), setor: z.string().optional(), cbsBase: z.number().optional(), ibsBase: z.number().optional(), anos: z.array(z.number().int()).optional(), }
  ```
- **PreverCargaSchema** (`supabase/functions/_shared/validation.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid().optional().nullable(), meses: z.number().int().min(1).max(24).optional(), horizonte: z.number().int().min(1).max(24).optional(), }
  ```
- **v1** (`supabase/functions/_shared/versioned-contract_test.ts`, z.object):
  ```ts
  { event: z.string().trim().min(1) }
  ```
- **comData** (`supabase/functions/_shared/versioned-contract_test.ts`, z.object):
  ```ts
  { event: z.string(), data: z.record(z.unknown()) }
  ```
- **tolerante** (`supabase/functions/_shared/versioned-contract_test.ts`, z.object):
  ```ts
  { event: z.string() }
  ```
- **pedidoV1** (`supabase/functions/_shared/versioned-contract_test.ts`, z.object):
  ```ts
  { valor: z.number() }
  ```
- **pedidoV2** (`supabase/functions/_shared/versioned-contract_test.ts`, z.object):
  ```ts
  { valor_centavos: z.number().int() }
  ```
- **pedidoV3** (`supabase/functions/_shared/versioned-contract_test.ts`, z.object):
  ```ts
  { valor_centavos: z.number().int(), moeda: z.literal('BRL') }
  ```
- **uuid** (`supabase/functions/_shared/credito/schemas.ts`, z.string):
  ```ts
  
  ```
- **modoFiscal** (`supabase/functions/_shared/credito/schemas.ts`, z.enum):
  ```ts
  ['remessa_e_venda_apos_entrega', 'venda_na_saida']
  ```
- **CreditoClienteSchema** (`supabase/functions/_shared/credito/schemas.ts`, z.object):
  ```ts
  { id: z.string().optional().nullable(), nome: z.string().max(200).optional().nullable(), empresa: z.string().max(200).optional().nullable(), email: z.string().max(200).optional().nullable(), telefone: z.string().max(40).optional().nullable(), cnpj: z.string().max(20).optional().nullable(), }
  ```
- **CreditoSolicitacaoSchema** (`supabase/functions/_shared/credito/schemas.ts`, z.object):
  ```ts
  { event: z.literal('credito.solicitado'), correlation_key: z.string().min(1).max(128), payload: z .object({ pedido_id: z.string().min(1).max(64), pedido_numero: z.string().max(64).optional().nullable(), valor_total: z.union([z.number(), z.string()]).optional().nullable(), cliente: CreditoClienteSchema, vendedor_email: z.string().max(200).optional().nullable(), origem: z.string().max(40).optional().nullable(), solicitado_em: z.string().optional().nullable(), // Ausente = o Finance trata como cliente novo e cobra o sinal. cliente_novo: z.boolean().optional().nullable(), // O que o vendedor sugeriu; quem define é o Financeiro. modo_fiscal_sugerido: modoFiscal.optional().nullable(), margem: z .object({ multiplo_custo: z.number().nonnegative().max(99999).optional().nullable(), abaixo_de_2x: z.b …
  ```
- **CreditoAnaliseSchema** (`supabase/functions/_shared/credito/schemas.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z .object({ action: z.literal('listar'), status: z.enum(['pendente', 'em_analise', 'aprovado', 'reprovado', 'todos']).optional(), limite: z.number().int().min(1).max(200).optional(), }) .strict(), z .object({ action: z.literal('decidir'), analise_id: uuid, decisao: z.enum(['aprovado', 'reprovado']), limite_aprovado: z.number().nonnegative().optional().nullable(), parcelas_max: z.number().int().positive().max(60).optional().nullable(), parecer: z.string().max(2000).optional().nullable(), // Obrigatórios conforme a decisão: ver `pendenciaDaDecisao`. sinal_percentual: z.number().positive().max(100).multipleOf(0.01).optional().nullable(), modo_fiscal: modoFiscal.optional().nullable(), modo_fiscal_alinhado: z.boolean().optional(), motivo_recusa: z.enum(['credito', 'margem', 'outro'] …
  ```
- **Uuid** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.string):
  ```ts
  
  ```
- **PedidoListarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('listar'), responsavel_id: Uuid, desde_seq: z.unknown().transform((v) => (typeof v === 'number' && v >= 0 ? v : 0)), }
  ```
- **PedidoAtualizarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('atualizar'), tarefa_id: Uuid, autor_id: Uuid, versao: z.number().int(), patch: z.record(z.unknown()), }
  ```
- **PedidoApiSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.discriminatedUnion):
  ```ts
  'acao', [PedidoListarSchema, PedidoAtualizarSchema]
  ```
- **EnvelopeSchema** (`supabase/functions/_shared/promo-tarefas/eventos.ts`, z.object):
  ```ts
  { evento_id: z.string().min(1).regex(UUID), tipo: z.string().min(1).regex(TIPO), dados: z.unknown() .transform((v) => v ?? {}) .pipe(z.record(z.unknown())), ids: z.unknown() .transform((v) => v ?? {}) .pipe( z.record(z.string()).superRefine((ids, ctx) => { for (const chave of Object.keys(ids)) { if (!NOME_ID.test(chave)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: chave, path: [chave] }); } }), ), ocorrido_em: z.unknown() .transform((v) => v ?? null) // "2026-02-30" e a data por extenso passam no Date.parse e caem no Postgres: era 500, e o remetente insistia à toa (0.23.4). .pipe(z.string().refine(dataLegivel).nullable()), versao: z.unknown().transform((v) => (typeof v === 'number' ? v : 1)), origem: z.unknown().transform((v) => (typeof v === 'string' ? v : null)), historico: z.un …
  ```
- **CampoInvalidoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object):
  ```ts
  { campo: z.string().min(1), motivo: z.enum(MOTIVOS_DE_CAMPO), mensagem: z.string().min(1), }
  ```
- **ErroDeValidacaoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object, encadeia refine):
  ```ts
  { erro: z.string().regex(/^[a-z][a-z0-9_]*$/), codigo: z.string().regex(/^[a-z][a-z0-9_]*$/), mensagem: z.string().min(1), campos: z.array(CampoInvalidoSchema), }
  ```
  - Regras cruzadas (refine): “erro_e_codigo_diferentes”
- **dataIso** (`supabase/functions/_shared/venda/schemas.ts`, z.string):
  ```ts
  
  ```
- **VendaAprovadaSchema** (`supabase/functions/_shared/venda/schemas.ts`, z.object):
  ```ts
  { // Duas grafias chegaram dos agentes que tocaram este fluxo: `pedido.criado` // (dispatch de produto do Champions) e `venda.aprovada` (PR #770). As duas // descrevem o mesmo fato de negócio e são aceitas. event: z.union([z.literal('pedido.criado'), z.literal('venda.aprovada')]), correlation_key: z.string().min(1).max(128), payload: z .object({ /** Id do item do pedido no Champions; é a chave de idempotência. */ os_id: z.string().min(1).max(64).optional().nullable(), /** Número do pedido no Champions (ordem legível). */ os_number: z.string().min(1).max(64).optional().nullable(), // Aliases do envelope `venda.aprovada` (PR #770). pedido_id: z.string().min(1).max(64).optional().nullable(), pedido_numero: z.string().max(64).optional().nullable(), // Grafias que o dispatcher do Champions real …
  ```
  - Regras cruzadas (refine): “informe os_id, pedido_id ou order_id”
- **valorV2** (`supabase/functions/_shared/venda/schemas.ts`, z.number, encadeia nullable, optional):
  ```ts
  
  ```
- **RequestSchema** (`supabase/functions/aceitar-convite/schema.ts`, z.object):
  ```ts
  { token: z .string() .trim() .regex(/^[a-f0-9]{64}$/, 'Token inválido'), }
  ```
- **RequestSchema** (`supabase/functions/analise-fluxo-ia/schema.ts`, z.object):
  ```ts
  { saldo_atual: z.number(), saldo_final: z.number(), total_receitas: z.number(), total_despesas: z.number(), dias_projecao: z.number().int(), dias_cobertura: z.number(), dias_negativos: z.number().int(), probabilidade_ruptura: z.number().min(0).max(100), cenario: z.string(), variacao_saldo: z.number(), margem_operacional: z.number(), }
  ```
- **RequestSchema** (`supabase/functions/api-keys-manage/schema.ts`, z.object, encadeia superRefine):
  ```ts
  { action: z.literal('create'), empresa_id: z.string().uuid(), name: z.string().trim().min(2).max(120), scopes: z.array(z.enum(ESCOPOS_PERMITIDOS)).min(1).max(ESCOPOS_PERMITIDOS.length), expires_at: z.string().datetime({ offset: true }).optional(), }
  ```
  - Regras cruzadas (refine): “A expiração deve estar no futuro.”
- **bodySchema** (`supabase/functions/ci-security-gate-log/schema.ts`, z.object):
  ```ts
  { git_sha: z.string().optional(), git_ref: z.string().optional(), workflow_run_url: z.string().optional(), migration_revision: z.string().optional(), failures: z .array( z.object({ matrix: z.string().optional(), function_name: z.string().optional(), role_tested: z.enum(['anon', 'authenticated', 'service_role']), expected_state: z.enum(['allow', 'deny']), observed_status: z.number().int().optional(), observed_code: z.string().nullable().optional(), observed_message: z.string().nullable().optional(), exception_notes: z.string().nullable().optional(), severity: z.enum(['info', 'warning', 'error', 'critical']).optional(), raw: z.record(z.unknown()).optional(), }) ) .max(500), }
  ```
- **RequestSchema** (`supabase/functions/comparar-benchmark-setorial/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid() }
  ```
- **TransacaoExtratoSchema** (`supabase/functions/conciliacao-ia/schema.ts`, z.object):
  ```ts
  { id: z.string(), data: z.string(), descricao: z.string(), valor: z.number(), tipo: z.enum(['credito', 'debito']), }
  ```
- **LancamentoSistemaSchema** (`supabase/functions/conciliacao-ia/schema.ts`, z.object):
  ```ts
  { id: z.string(), tipo: z.enum(['pagar', 'receber']), entidade: z.string(), descricao: z.string().optional(), valor: z.number(), dataVencimento: z.string(), documento: z.string().optional(), }
  ```
- **RequestSchema** (`supabase/functions/conciliacao-ia/schema.ts`, z.object):
  ```ts
  { transacoes: z.array(TransacaoExtratoSchema).max(500), lancamentos: z.array(LancamentoSistemaSchema).max(500), historicoFeedback: z.array(z.any()).max(200).optional(), }
  ```
- **ufSchema** (`supabase/functions/consulta-tributaria/schema.ts`, z.enum):
  ```ts
  UFS
  ```
- **boolish** (`supabase/functions/consulta-tributaria/schema.ts`, z.union, encadeia transform):
  ```ts
  [z.boolean(), z.enum(['true', 'false', '1', '0'])]
  ```
- **RequestSchema** (`supabase/functions/consulta-tributaria/schema.ts`, z.object):
  ```ts
  { recurso: z.enum(['uf', 'cnae', 'ncm']), uf: ufSchema.optional(), uf_destino: ufSchema.optional(), codigo: z.string().trim().min(1).max(20).optional(), categoria: z.string().trim().min(1).max(60).optional(), municipio: z.coerce.number().int().positive().optional(), monofasico: boolish.optional(), st: boolish.optional(), limite: z.coerce.number().int().min(1).max(200).optional().default(25), }
  ```
- **RequestSchema** (`supabase/functions/convidar-contador/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), email: z.string().trim().email().max(255), nome: z.string().trim().max(120).optional(), origin: z.string().url().optional(), }
  ```
- **PapelSchema** (`supabase/functions/convidar-usuario/schema.ts`, z.enum):
  ```ts
  ['admin', 'financeiro', 'operacional', 'visualizador']
  ```
- **ConviteSchema** (`supabase/functions/convidar-usuario/schema.ts`, z.object):
  ```ts
  { email: z.string().trim().email().max(255), role: PapelSchema, }
  ```
- **RequestSchema** (`supabase/functions/copilot-global/schema.ts`, z.object):
  ```ts
  { contexto_pagina: z.string().max(64).optional(), // N-199: recorte de empresa vindo do escopo do usuario (RLS segue mandando). empresa_id: z.string().uuid().optional().nullable(), messages: z .array( z.object({ role: z.enum(['system', 'user', 'assistant', 'tool']), content: z.string().max(20000).optional(), tool_call_id: z.string().optional(), tool_calls: z.array(z.unknown()).optional(), }) ) .max(50) .optional(), }
  ```
- **RequestSchema** (`supabase/functions/copilot-tributario/schema.ts`, z.object):
  ```ts
  { messages: z .array( z.object({ role: z.enum(['system', 'user', 'assistant']), content: z.string().max(20000), }) ) .min(1) .max(50), empresa_id: z.string().uuid().optional(), }
  ```
- **RequestSchema** (`supabase/functions/decidir-regime/schema.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), anoReferencia: z.number().int().optional().nullable(), mesReferencia: z.number().int().min(1).max(12).optional().nullable(), parametrosOverride: z.record(z.any()).optional().nullable(), regimeAtual: z .enum(['simples_nacional', 'lucro_presumido', 'lucro_real']) .optional() .nullable(), persist: z.boolean().optional(), }
  ```
- **RequestSchema** (`supabase/functions/detectar-anomalias-financeiras/schema.ts`, z.object):
  ```ts
  { run_id: z.string().uuid().optional(), }
  ```
- **RequestSchema** (`supabase/functions/digest-silenciamentos-erro/schema.ts`, z.object):
  ```ts
  { janelaHoras: z.union([z.number(), z.string().trim().min(1)]).optional(), minIntervaloHoras: z.union([z.number(), z.string().trim().min(1)]).optional(), }
  ```
- **RequestSchema** (`supabase/functions/entrar/schema.ts`, z.object):
  ```ts
  { email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(1).max(200), }
  ```
- **RequestSchema** (`supabase/functions/enviar-convite-organizacao/schema.ts`, z.object):
  ```ts
  { convite_id: z.string().uuid(), origin: z.string().url().max(300).optional(), }
  ```
- **RequestSchema** (`supabase/functions/enviar-digest-conformidade/schema.ts`, z.object):
  ```ts
  { /** Restringe o digest a uma empresa. */ empresaId: z.string().uuid().optional(), /** Destinatários explícitos; se ausente, usa as preferências dos usuários. */ destinatarios: z.array(z.string().email()).max(50).optional(), /** Ignora as preferências e envia um digest único aos administradores. */ forcarGlobal: z.boolean().default(false), /** Competência exibida no cabeçalho (AAAA-MM). */ competencia: z .string() .regex(/^\d{4}-(0[1-9]|1[0-2])$/) .optional(), /** Severidade mínima incluída no digest. */ severidadeMinima: z.enum(['baixa', 'media', 'alta', 'critica']).default('media'), /** Quando true, não envia e não marca alertas — apenas devolve a prévia. */ dryRun: z.boolean().default(false), /** Teto de alertas por execução (proteção contra payloads gigantes). */ limite: z.number().in …
  ```
- **RemetenteSchema** (`supabase/functions/enviar-sms-cobranca/schema.ts`, z.object):
  ```ts
  { conta_receber_id: z.string().uuid(), mensagem: z.string().trim().min(1).max(480).optional(), }
  ```
- **RequestSchema** (`supabase/functions/enviar-sms-cobranca/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), contas: z.array(RemetenteSchema).min(1).max(50), }
  ```
- **RequestSchema** (`supabase/functions/executar-fechamento-tributario/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), ano: z.number().int().min(2000).max(2100), mes: z.number().int().min(1).max(12), }
  ```
- **RequestSchema** (`supabase/functions/executar-regua-cobranca/schema.ts`, z.object):
  ```ts
  { dry_run: z.boolean().default(false) }
  ```
- **RequestSchema** (`supabase/functions/exportar-sped-contribuicoes/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), periodo: z.string().regex(/^\d{4}-\d{2}$/), }
  ```
- **RequestSchema** (`supabase/functions/gerar-acoes-recomendadas/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid().optional(), }
  ```
- **RequestSchema** (`supabase/functions/gerar-alertas/schema.ts`, z.object):
  ```ts
  { incluirMetas: z.boolean().optional(), userId: z.string().uuid().nullable().optional(), }
  ```
- **ForwardedBodySchema** (`supabase/functions/gerar-alertas-dispatcher/index.ts`, z.string):
  ```ts
  
  ```
- **RequestSchema** (`supabase/functions/gerar-dre-tributaria/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), periodo: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), }
  ```
- **RequestSchema** (`supabase/functions/gerar-heatmap-tributario/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), ano: z .number() .int() .min(2000) .max(2100) .default(() => new Date().getFullYear()), }
  ```
- **RequestSchema** (`supabase/functions/gerar-pacote-evidencias/schema.ts`, z.object):
  ```ts
  { periodo_inicio: z.string().min(1), periodo_fim: z.string().min(1), escopos: z.array(z.enum(['financeiro', 'tributario', 'sistema', 'conformidade'])).min(1), // Obrigatório quando o pacote inclui algum escopo com dado por empresa // (financeiro/tributario/conformidade). "sistema" (audit_logs) não tem // empresa_id — é trilha de plataforma, não de tenant. empresa_id: z.string().uuid().optional(), // FIN-08: o pacote tem até 50.000 linhas por escopo de trilha/dado // financeiro. Gerar sem justificativa registrada impedia saber por que // alguém tirou o dado da plataforma. justificativa: z.string().trim().min(10).max(500), }
  ```
- **RequestSchema** (`supabase/functions/gerar-pdf-tributario/schema.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), anoReferencia: z.number().int().min(2020).max(2100), mesReferencia: z.number().int().min(1).max(12), // Repassados ao decidir-regime; opcionais para o front que ainda não os envia. regimeAtual: z.enum(['simples_nacional', 'lucro_presumido', 'lucro_real']).optional().nullable(), parametrosOverride: z.record(z.any()).optional().nullable(), }
  ```
- **RequestSchema** (`supabase/functions/gerar-relatorio-anual/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), ano: z.number().int().min(2020).max(2100), }
  ```
- **RequestSchema** (`supabase/functions/gerar-resumo-executivo-semanal/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid().optional(), }
  ```
- **RequestSchema** (`supabase/functions/gerar-snapshots-conformidade/schema.ts`, z.object):
  ```ts
  { /** Competências AAAA-MM a recalcular. Se ausente, usa as últimas `meses`. */ competencias: z .array(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)) .max(24) .optional(), /** Quantidade de competências retroativas quando `competencias` não é informado. */ meses: z.number().int().min(1).max(24).default(3), /** Restringe a execução a uma empresa. */ empresaId: z.string().uuid().optional(), /** Regime considerado no calendário (default: catálogo completo do Lucro Real). */ regime: z.enum(['simples', 'presumido', 'real', 'todos']).default('real'), }
  ```
- **RequestSchema** (`supabase/functions/gerar-sped-ecd/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), ano_calendario: z.number().int().min(2000).max(2100), mode: z.enum(['validate', 'generate']).optional(), }
  ```
- **RequestSchema** (`supabase/functions/gerar-sped-ecf/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), ano_calendario: z.number().int().min(2000).max(2100), mode: z.enum(['validate', 'generate']).optional(), }
  ```
- **RequestSchema** (`supabase/functions/guardar-xml-nfe-autorizada/schema.ts`, z.object):
  ```ts
  { bling_nfe_id: z.number().int().positive(), empresa_id: z.string().uuid().optional().nullable(), }
  ```
- **RequestSchema** (`supabase/functions/insights-relatorio/schema.ts`, z.object):
  ```ts
  { dados: z.unknown(), contexto: z.string().max(500).optional(), }
  ```
- **RequestSchema** (`supabase/functions/mcp-query/schema.ts`, z.object):
  ```ts
  { sql: z.string().optional(), sql_b64: z.string().optional(), stmts_b64: z.string().optional(), limit: z.number().int().optional(), allow_all_rows: z.boolean().optional(), admin: z .object({ path: z.string(), method: z.string().optional(), body: z.unknown().optional(), }) .optional(), }
  ```
- **RequestSchema** (`supabase/functions/mfa-sessoes/schema.ts`, z.object):
  ```ts
  { acao: z.literal('registrar'), factor_id: z.string().uuid(), }
  ```
- **RequestSchema** (`supabase/functions/monitorar-erros-frontend/schema.ts`, z.object):
  ```ts
  { windowMinutes: z.union([z.number(), z.string().trim().min(1)]).optional(), threshold: z.union([z.number(), z.string().trim().min(1)]).optional(), cooldownMinutes: z.union([z.number(), z.string().trim().min(1)]).optional(), limit: z.union([z.number(), z.string().trim().min(1)]).optional(), }
  ```
- **ESQUEMA_EMPRESA_ID** (`supabase/functions/n8n-callback/schema.ts`, z.string):
  ```ts
  
  ```
- **corpo** (`supabase/functions/n8n-callback/schema.ts`, z.object):
  ```ts
  { action: z.enum(['create_task', 'create_alert', 'log']), payload: z.record(z.unknown()), /** E-179: chave de idempotência opcional; reentrega com o mesmo id não duplica. */ event_id: z.string().min(1).max(200).optional(), }
  ```
- **RequestSchema** (`supabase/functions/n8n-dispatch/schema.ts`, z.object):
  ```ts
  { event_type: z.string().min(1), risk_score: z.number().optional(), entity_id: z.string().optional(), payload: z.record(z.any()), }
  ```
- **RequestSchema** (`supabase/functions/nfe-upload-certificado/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), pfx_base64: z.string().min(100), password: z.string().min(1).max(256), ambiente: z.enum(['homologacao', 'producao']).default('homologacao'), uf: z.string().length(2), }
  ```
- **alertShape** (`supabase/functions/notify-performance-alert/schema.ts`, z.object):
  ```ts
  { id: z.string().optional(), source: z.string().optional(), alert_key: z.string().optional(), severity: z.string(), reason: z.string().nullable().optional(), current_value: z.number().nullable().optional(), baseline_value: z.number().nullable().optional(), ratio: z.number().nullable().optional(), sample_count: z.number().nullable().optional(), query_snippet: z.string().nullable().optional(), created_at: z.string().optional(), }
  ```
- **schema** (`supabase/functions/notify-performance-alert/schema.ts`, z.union):
  ```ts
  [z.object({ alert: alertShape }).passthrough(), alertShape]
  ```
- **RequestSchema** (`supabase/functions/notify-saved-filter/schema.ts`, z.object):
  ```ts
  { sourceRef: z.string().optional(), filterName: z.string().min(1), title: z.string().min(1), body: z.string(), channels: z.object({ inapp: z.boolean().optional(), email: z.boolean().optional(), push: z.boolean().optional(), }), metadata: z.record(z.any()).optional(), url: z.string().optional(), }
  ```
- **RotuloBaseline** (`supabase/functions/observabilidade-banco/schema.ts`, z.string):
  ```ts
  
  ```
- **CapturarBaselineSchema** (`supabase/functions/observabilidade-banco/schema.ts`, z.object):
  ```ts
  { acao: z.literal('capturar_baseline'), label: RotuloBaseline }
  ```
- **ListarBaselinesSchema** (`supabase/functions/observabilidade-banco/schema.ts`, z.object):
  ```ts
  { acao: z.literal('listar_baselines') }
  ```
- **ExecutarRpcSchema** (`supabase/functions/observabilidade-banco/schema.ts`, z.object):
  ```ts
  { acao: z.literal('executar_rpc'), funcao: z.enum(FUNCOES_RPC_PERMITIDAS) }
  ```
- **GateIndicesSchema** (`supabase/functions/observabilidade-banco/schema.ts`, z.object):
  ```ts
  { acao: z.literal('gate_indices'), min_dias: z.number().int().min(1).max(365).default(30), }
  ```
- **RegistrarExcecaoSchema** (`supabase/functions/observabilidade-banco/schema.ts`, z.object):
  ```ts
  { acao: z.literal('registrar_excecao'), index_name: z .string() .trim() .regex(/^[a-z_][a-z0-9_$]{0,62}$/, 'Nome de índice inválido'), motivo: z.string().trim().min(3).max(120), justificativa: z.string().trim().min(10).max(1000), }
  ```
- **RequestSchema** (`supabase/functions/observabilidade-banco/schema.ts`, z.discriminatedUnion):
  ```ts
  'acao', [ CapturarBaselineSchema, ListarBaselinesSchema, ExecutarRpcSchema, GateIndicesSchema, RegistrarExcecaoSchema, ]
  ```
- **RequestSchema** (`supabase/functions/open-finance/schema.ts`, z.object):
  ```ts
  { action: z.string().min(1), params: z.record(z.unknown()).optional(), }
  ```
- **RejeicaoSchema** (`supabase/functions/overlay-rejeicoes-auditoria/schema.ts`, z.object):
  ```ts
  { catalogo: z.enum([ 'icms', 'iss', 'ncm', 'monofasico', 'mva_st', 'interestaduais', 'faixas_simples', ]), identificador: z.string().min(1).max(120), descricao: z.string().max(300).nullable().optional(), campo: z.string().min(1).max(80), motivo: z.string().min(1).max(80), valorRecebido: z.string().max(300).nullable().optional(), severidade: z.enum(['critico', 'atencao']).default('critico'), }
  ```
- **RequestSchema** (`supabase/functions/overlay-rejeicoes-auditoria/schema.ts`, z.discriminatedUnion):
  ```ts
  'acao', [ z.object({ acao: z.literal('registrar'), // A tabela exige empresa_id (NOT NULL) e a RLS isola por empresa. empresaId: z.string().uuid(), referencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), rejeicoes: z.array(RejeicaoSchema).max(1000), }), z.object({ acao: z.literal('resolver'), id: z.string().uuid(), resolvido: z.boolean(), observacao: z.string().max(500).nullable().optional(), }), ]
  ```
- **RequestSchema** (`supabase/functions/perfil-sincronizar/schema.ts`, z.object):
  ```ts
  { full_name: z.string().optional(), avatar_url: z.string().url().nullable().optional(), telefone: z.string().nullable().optional(), }
  ```
- **PortalTokenSchema** (`supabase/functions/portal-cliente/schema.ts`, z.object):
  ```ts
  { token: z.string().trim().min(10).max(64), }
  ```
- **RequestSchema** (`supabase/functions/prever-carga-tributaria/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), meses_historico: z.number().int().min(3).max(24).default(12), }
  ```
- **RequestSchema** (`supabase/functions/processar-nf-ocr/schema.ts`, z.object, encadeia refine):
  ```ts
  { arquivo_url: z.string().optional(), arquivo_base64: z.string().optional(), arquivo_tipo: z.string().optional(), arquivo_nome: z.string().optional(), empresa_id: z.string().uuid(), }
  ```
  - Regras cruzadas (refine): “arquivo_base64 ou arquivo_url é obrigatório”
- **RequestSchema** (`supabase/functions/processar-solicitacao-lgpd/schema.ts`, z.object):
  ```ts
  { solicitacao_id: z.string().uuid() }
  ```
- **RequestSchema** (`supabase/functions/projecao-reforma/schema.ts`, z.object):
  ```ts
  { faturamentoAnual: z.number().nonnegative(), percentualServicos: z.number().min(0).max(100), pisCofinsAtual: z.number().optional(), icmsAtual: z.number().optional(), issAtual: z.number().optional(), setor: z.string().optional(), }
  ```
- **RequestSchema** (`supabase/functions/registro-operacional/schema.ts`, z.object):
  ```ts
  { action: z.enum(['registrar', 'consultar']).optional(), tipo: z.enum(TIPOS).optional(), empresaId: z.string().uuid(), titulo: z.string().min(1).max(300).optional(), resumo: z.string().max(4000).nullable().optional(), status: z.enum(['aberto', 'em_andamento', 'concluido', 'cancelado']).optional(), prioridade: z.enum(['baixa', 'media', 'alta', 'urgente']).optional(), origemTabela: z.string().max(80).nullable().optional(), origemId: z.string().uuid().nullable().optional(), valor: z.number().finite().nullable().optional(), dados: z.record(z.unknown()).optional(), responsavelId: z.string().uuid().nullable().optional(), // Mesma chave + mesmo fato = mesmo registro (reprocessar não duplica). chaveUnica: z.string().max(200).optional(), // Publica no barramento (default true). Alguns fatos são só …
  ```
- **RequestSchema** (`supabase/functions/relatorio-diario-anomalias/schema.ts`, z.object):
  ```ts
  { horas: z.number().positive().max(720).optional(), }
  ```
- **RequestSchema** (`supabase/functions/reprocessar-creditos-ibscbs/schema.ts`, z.object):
  ```ts
  { limite: z.coerce.number().int().positive().catch(LOTE_PADRAO), empresa_id: z.string().uuid().optional(), }
  ```
- **Texto** (`supabase/functions/scim-server/schema.ts`, z.string):
  ```ts
  
  ```
- **EmailSchema** (`supabase/functions/scim-server/schema.ts`, z.object):
  ```ts
  { value: Texto, primary: z.union([z.boolean(), z.string()]).nullish(), type: Texto }
  ```
- **UserSchema** (`supabase/functions/scim-server/schema.ts`, z.object):
  ```ts
  { schemas: z.array(z.string()).optional(), userName: Texto, externalId: Texto, displayName: Texto, active: z.union([z.boolean(), z.string()]).nullish(), emails: z.array(EmailSchema).nullish(), name: z .object({ formatted: Texto, givenName: Texto, familyName: Texto }) .passthrough() .nullish(), 'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User': z .object({ department: Texto }) .passthrough() .nullish(), }
  ```
- **PatchOpSchema** (`supabase/functions/scim-server/schema.ts`, z.object):
  ```ts
  { schemas: z.array(z.string()).optional(), Operations: z .array( z .object({ op: z.string().min(1), path: z.string().nullish(), value: z.unknown() }) .passthrough() ) .nonempty(), }
  ```
- **MemberSchema** (`supabase/functions/scim-server/schema.ts`, z.object):
  ```ts
  { value: Texto, display: Texto }
  ```
- **GroupSchema** (`supabase/functions/scim-server/schema.ts`, z.object):
  ```ts
  { schemas: z.array(z.string()).optional(), displayName: Texto, externalId: Texto, members: z.array(MemberSchema).nullish(), }
  ```
- **RequestSchema** (`supabase/functions/sefaz-dfe-puxar/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid().optional(), // Enviados pelo sefaz-dfe-dispatcher: restringe ao certificado do cursor elegível. cnpj: z.string().optional(), ambiente: z.enum(['producao', 'homologacao']).optional(), }
  ```
- **RequestSchema** (`supabase/functions/sefaz-manifestar/schema.ts`, z.object):
  ```ts
  { chave_acesso: z.string().length(44), tipo: z.enum(['210200', '210210', '210220', '210240']), justificativa: z.string().optional(), }
  ```
- **RequestSchema** (`supabase/functions/send-device-alert/schema.ts`, z.object):
  ```ts
  { userId: z.string().uuid(), email: z.string().email(), browser: z.string(), os: z.string(), deviceType: z.string(), timestamp: z.string(), }
  ```
- **RequestSchema** (`supabase/functions/send-push-notification/schema.ts`, z.object):
  ```ts
  { userId: z.string().uuid().optional(), title: z.string().min(1), body: z.string().min(1), icon: z.string().optional(), badge: z.string().optional(), tag: z.string().optional(), data: z.record(z.any()).optional(), prioridade: z.enum(['baixa', 'media', 'alta', 'critica']).optional(), }
  ```
- **bodySchema** (`supabase/functions/sincronizar-elisao-tarefa/schema.ts`, z.object):
  ```ts
  { tarefaId: z.string().uuid(), }
  ```
- **RequestSchema** (`supabase/functions/sincronizar-espelho-fontes/schema.ts`, z.object):
  ```ts
  {}
  ```
- **SamlFinalizeSchema** (`supabase/functions/sso-callback/schema.ts`, z.object):
  ```ts
  { kind: z.enum(['saml-finalize', 'saml_finalize']), provider_id: z.string().trim().min(1), }
  ```
- **OidcCallbackSchema** (`supabase/functions/sso-callback/schema.ts`, z.object):
  ```ts
  { code: z.string().min(1), state: z.string().min(1), verifier: z.string().nullable(), }
  ```
- **RequestSchema** (`supabase/functions/sso-generate-metadata/schema.ts`, z.object):
  ```ts
  { tipo: z.enum(['oidc', 'saml']), nome: z.string().optional() }
  ```
- **RequestSchema** (`supabase/functions/sso-initiate/schema.ts`, z.object):
  ```ts
  { provider_id: z.string().uuid(), redirect_to: z.string().url().optional().nullable(), }
  ```
- **RequestSchema** (`supabase/functions/sso-logout/schema.ts`, z.object):
  ```ts
  { provider_id: z.string().trim().min(1), return_origin: z.string().url().optional(), }
  ```
- **RequestSchema** (`supabase/functions/sso-test-login/schema.ts`, z.object):
  ```ts
  { mock_claims: z.record(z.any()), claim_mapping: z.record(z.any()).optional(), role_mappings: z.array(z.any()).optional(), default_role: z.string().optional(), allowed_domains: z.array(z.string()).optional(), provider_id: z.string().uuid().optional(), }
  ```
- **RequestSchema** (`supabase/functions/sso-validate-config/schema.ts`, z.object):
  ```ts
  { tipo: z.enum(['oidc', 'saml']), discovery_url: z.string().url().optional().nullable(), metadata_xml: z.string().optional().nullable(), metadata_url: z.string().url().optional().nullable(), sso_url: z.string().url().optional().nullable(), x509_cert: z.string().optional().nullable(), }
  ```
- **RequestSchema** (`supabase/functions/sync-aliquota-referencia/schema.ts`, z.object):
  ```ts
  { data: z.string().trim().optional(), escopo: z.enum(['uf', 'municipio', 'todos']).optional(), limite: z.coerce.number().int().positive().max(200).optional(), }
  ```
- **RequestSchema** (`supabase/functions/sync-catalogo-cclasstrib/schema.ts`, z.object):
  ```ts
  { data: z.string().trim().optional(), forcar: z.string().optional(), }
  ```
- **RequestSchema** (`supabase/functions/sync-catalogo-ncm-nbs/schema.ts`, z.object):
  ```ts
  { data: z.string().trim().optional() }
  ```
- **RequestSchema** (`supabase/functions/sync-fundamentacao-legal/schema.ts`, z.object):
  ```ts
  { data: z.string().trim().optional() }
  ```
- **RequestSchema** (`supabase/functions/sync-profile-to-bitrix/schema.ts`, z.object):
  ```ts
  { full_name: z.string().optional(), avatar_url: z.string().url().nullable().optional(), telefone: z.string().nullable().optional(), }
  ```
- **RequestSchema** (`supabase/functions/upload-anexo/schema.ts`, z.object, encadeia superRefine):
  ```ts
  { arquivo: z .instanceof(File, { message: 'Campo "arquivo" é obrigatório.' }) .superRefine((arquivo, ctx) => { if (arquivo.size === 0 || arquivo.size > TAMANHO_MAX) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Arquivo vazio ou acima de 10MB.', params: { status: 413, codigo: 'arquivo_tamanho' }, }); } else if (!MIME_RE.test(arquivo.type)) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Tipo MIME do arquivo inválido.', params: { status: 415, codigo: 'conteudo_invalido' }, }); } }), entidade_tipo: z.enum(ENTIDADES, { errorMap: () => ({ message: 'entidade_tipo fora da lista aceita.' }), }), entidade_id: z.string().regex(UUID_RE, 'entidade_id precisa ser UUID.'), finalidade: z .enum(FINALIDADES, { errorMap: () => ({ message: 'finalidade fora da lista aceita.' }) }) .default(' …
  ```
  - Regras cruzadas (refine): “Arquivo vazio ou acima de 10MB.” · “Comprovante de pagamento só se anexa a conta a pagar.”
- **_TokenSchema** (`supabase/functions/validar-token-contador/schema.ts`, z.object):
  ```ts
  { token: z.string().min(10) }
  ```
- **RequestSchema** (`supabase/functions/validate-ip-geo/schema.ts`, z.object):
  ```ts
  { email: z.string().email().max(254).optional(), session_id: z.string().uuid().optional(), }
  ```
- **RequestSchema** (`supabase/functions/verificar-conformidade-fiscal/schema.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), periodo: z .string() .regex(/^\d{4}-\d{2}$/) .optional(), }
  ```
- **RespostaAutenticacaoSchema** (`supabase/functions/webauthn-autenticacao/schema.ts`, z.object):
  ```ts
  { id: z.string().min(1).max(1024), rawId: z.string().min(1).max(1024), type: z.literal('public-key'), authenticatorAttachment: z.string().max(40).nullish(), clientExtensionResults: z.record(z.unknown()), response: z .object({ clientDataJSON: z.string().min(1).max(8192), authenticatorData: z.string().min(1).max(8192), signature: z.string().min(1).max(8192), userHandle: z.string().max(1024).nullish(), }) .passthrough(), }
  ```
- **RequestSchema** (`supabase/functions/webauthn-autenticacao/schema.ts`, z.discriminatedUnion):
  ```ts
  'acao', [ z.object({ acao: z.literal('opcoes') }), z.object({ acao: z.literal('verificar'), resposta: RespostaAutenticacaoSchema }), ]
  ```
- **RespostaRegistroSchema** (`supabase/functions/webauthn-registro/schema.ts`, z.object):
  ```ts
  { id: z.string().min(1).max(1024), rawId: z.string().min(1).max(1024), type: z.literal('public-key'), authenticatorAttachment: z.string().max(40).nullish(), clientExtensionResults: z.record(z.unknown()), response: z .object({ clientDataJSON: z.string().min(1).max(8192), attestationObject: z.string().min(1).max(65536), transports: z.array(z.string().max(30)).max(10).optional(), }) .passthrough(), }
  ```
- **RequestSchema** (`supabase/functions/webauthn-registro/schema.ts`, z.discriminatedUnion):
  ```ts
  'acao', [ z.object({ acao: z.literal('opcoes') }), z.object({ acao: z.literal('verificar'), nome: z.string().max(200).optional(), resposta: RespostaRegistroSchema, }), ]
  ```
- **RequestSchema** (`supabase/functions/webhook-replay/schema.ts`, z.object):
  ```ts
  { ids: z.array(z.string().uuid()).optional(), source: z.string().trim().min(1).optional(), status: z.string().trim().min(1).optional(), limit: z.number().int().min(1).max(500).optional(), }
  ```
- **RetryBodySchema** (`supabase/functions/webhook-retry-worker/schema.ts`, z.object):
  ```ts
  { trigger: z.enum(['cron', 'replay']).optional(), limit: z.number().int().min(1).max(200).optional(), }
  ```
- **RequestSchema** (`supabase/functions/webhook-simulator/schema.ts`, z.object):
  ```ts
  { run_id: z.string().uuid(), target_function: z.string().min(1), scenarios_count: z.number().int().positive().max(1000).optional(), mode: z.string().optional(), }
  ```
- **RequestSchema** (`supabase/functions/whatsapp-ai-analyzer/schema.ts`, z.object):
  ```ts
  { record: z.object({ id: z.union([z.string(), z.number()]), mensagem: z.string().min(1).max(4096), }), }
  ```

### F.2 react-hook-form (register/rules)

| Campo | Regras | Arquivo |
|---|---|---|
| `aliquota_rat` | `valueAsNumber: true` | `src/components/empresas/EmpresaForm.tsx` |
| `aliquota_terceiros` | `valueAsNumber: true` | `src/components/empresas/EmpresaForm.tsx` |
| `credito_icms` | `valueAsNumber: true` | `src/components/empresas/EmpresaForm.tsx` |

### F.3 Restrições em inputs HTML (required/min/max/pattern)

| Campo | Restrições | Arquivo |
|---|---|---|
| `n8n-min` | min, type=number, min=0, max=100, min | `src/components/admin/N8nWorkflowConfigsPanel.tsx` |
| `n8n-max` | max, type=number, min=0, max=100, max | `src/components/admin/N8nWorkflowConfigsPanel.tsx` |
| `n8n-retry` | type=number, min=0, max=10 | `src/components/admin/N8nWorkflowConfigsPanel.tsx` |
| `n8n-timeout` | type=number, min=1000, max=60000, step=500 | `src/components/admin/N8nWorkflowConfigsPanel.tsx` |
| `barramento-tentativas` | type=number, min=1, max=20, max | `src/components/admin/barramento/RotasBarramento.tsx` |
| `regra-intervalo` | min | `src/components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx` |
| `ausencia-inicio` | type=date, required, min=hoje | `src/components/aprovacoes/AusenciasDaAlcadaCard.tsx` |
| `ausencia-fim` | type=date, required, min=inicio \|\| hoje | `src/components/aprovacoes/AusenciasDaAlcadaCard.tsx` |
| `ausencia-motivo` | max | `src/components/aprovacoes/AusenciasDaAlcadaCard.tsx` |
| `valorMinimo` | type=number | `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx` |
| `aprovadores` | type=number | `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx` |
| `aud-de` | type=date | `src/components/asaas/AsaasAuditoriaPanel.tsx` |
| `aud-ate` | type=date | `src/components/asaas/AsaasAuditoriaPanel.tsx` |
| `cobranca-cartao-email` | type=email | `src/components/asaas/CobrancaCardForm.tsx` |
| `asaas-config-limite-de-tentativas` | type=number | `src/components/asaas/tabs/ConfigTab.tsx` |
| `asaas-config-intervalo-inicial-minutos` | min, type=number | `src/components/asaas/tabs/ConfigTab.tsx` |
| `asaas-config-multiplicador-backoff` | type=number, step=0.5 | `src/components/asaas/tabs/ConfigTab.tsx` |
| `asaas-config-multa-padrao` | type=number, step=0.1 | `src/components/asaas/tabs/ConfigTab.tsx` |
| `asaas-config-juros-mensais` | type=number, step=0.1 | `src/components/asaas/tabs/ConfigTab.tsx` |
| `asaas-config-limite-para-alerta-falhas-hora` | type=number | `src/components/asaas/tabs/ConfigTab.tsx` |
| `forgot-email` | type=email | `src/components/auth/ForgotPasswordForm.tsx` |
| `login-email` | type=email | `src/components/auth/LoginForm.tsx` |
| `mfa-codigo` | max | `src/components/auth/MfaChallenge.tsx` |
| `verify-code` | max | `src/components/auth/TwoFactorSetup.tsx` |
| `padrao-ncm` | max | `src/components/bling/ProdutoCclasstribDialog.tsx` |
| `padrao-cst` | max | `src/components/bling/ProdutoCclasstribDialog.tsx` |
| `padrao-cclasstrib` | max | `src/components/bling/ProdutoCclasstribDialog.tsx` |
| `valor` | type=number, step=0.01 | `src/components/boletos/NovoBoletoForm.tsx` |
| `vencimento` | type=date | `src/components/boletos/NovoBoletoForm.tsx` |
| `negativacao-valor` | type=number | `src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| `negativacao-valor-2` | type=number | `src/components/cobranca/NegativacoesProtestosPanel.tsx` |
| `valor-pago` | type=number, step=0.01, min=0, readOnly, disabled | `src/components/cobranca/ParcelasAcordoDialog.tsx` |
| `etapa-offset` | type=number, step=1 | `src/components/cobranca/ReguaEtapaFormDialog.tsx` |
| `vencimento-exemplo` | type=date | `src/components/cobranca/ReguaEtapasEditor.tsx` |
| `dr-inicio` | type=date | `src/components/compliance/DecisoesRegimeTrilha.tsx` |
| `dr-fim` | type=date | `src/components/compliance/DecisoesRegimeTrilha.tsx` |
| `data-recebimento` | type=date | `src/components/compras/ConferenciaRecebimento.tsx` |
| `conciliacao-tolerancia-r` | type=number, step=0.01 | `src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx` |
| `conciliacao-janela-de-dias` | type=number | `src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx` |
| `conciliacao-threshold` | type=number | `src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx` |
| `conciliacao-acima-de-qtd` | type=number | `src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx` |
| `ofx-file-upload` | accept=.ofx,.ofc,.csv,.txt,.xlsx,.xls | `src/components/conciliacao/ImportarExtratoDialogArquivoLocal.tsx` |
| `regra-dup-tempo` | type=number, min=TEMPO_BLOQUEIO_MIN_MINUTOS, max=TEMPO_BLOQUEIO_MAX_MINUTOS | `src/components/configuracoes/RegraDuplicidadeDialog.tsx` |
| `regra-prioridade` | type=number, min=0 | `src/components/configuracoes/RegraRoteamentoDialog.tsx` |
| `razao-inicio` | type=date | `src/components/contabilidade/LivroRazaoTab.tsx` |
| `razao-fim` | type=date | `src/components/contabilidade/LivroRazaoTab.tsx` |
| `bal-inicio` | type=date | `src/components/contabilidade/balancete/BalanceteToolbar.tsx` |
| `bal-fim` | type=date | `src/components/contabilidade/balancete/BalanceteToolbar.tsx` |
| `cenario-faturamento` | type=number | `src/components/contabilidade/elisao/NovaSimulacaoElisaoDialog.tsx` |
| `cenario-compras` | type=number | `src/components/contabilidade/elisao/NovaSimulacaoElisaoDialog.tsx` |
| `cenario-vendas` | type=number, min=0, max=100 | `src/components/contabilidade/elisao/NovaSimulacaoElisaoDialog.tsx` |
| `cenario-cbs-livre` | type=number, step=0.01 | `src/components/contabilidade/elisao/NovaSimulacaoElisaoDialog.tsx` |
| `tarefa-valor` | type=number, min=0, step=0.01 | `src/components/contabilidade/elisao/NovaTarefaElisaoDialog.tsx` |
| `tarefa-prazo` | type=date | `src/components/contabilidade/elisao/NovaTarefaElisaoDialog.tsx` |
| `idx-inicio` | type=date | `src/components/contabilidade/indices/IndicesToolbar.tsx` |
| `idx-fim` | type=date | `src/components/contabilidade/indices/IndicesToolbar.tsx` |
| `ocr-upload` | accept=application/pdf,image/*, disabled=isOcrProcessing | `src/components/contas-pagar/ContaPagarForm.tsx` |
| `comprovante-pagamento` | accept=.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg | `src/components/contas-pagar/RegistrarPagamentoDialog.tsx` |
| `retorno-upload` | accept=.ofx,.csv | `src/components/contas-receber/BaixaAutomaticaDialogUpload.tsx` |
| `plano-prazo` | type=date | `src/components/dashboard/PlanosAcaoDialog.tsx` |
| `devolucao-data` | type=date | `src/components/devolucoes/DevolucoesSinalPanel.tsx` |
| `cnpj` | max, disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `inscricao_estadual` | disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `razao_social` | disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `nome_fantasia` | disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `telefone` | max, disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `email` | type=email, disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `endereco` | disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `cnae_principal` | max, disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `aliquota_rat` | type=number, step=0.1, min=0, max=6, disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `aliquota_terceiros` | type=number, step=0.1, min=0, max=8, disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `credito_icms` | type=number, step=0.01, min=0, disabled=isLoading | `src/components/empresas/EmpresaForm.tsx` |
| `cidade` | disabled=isLoading | `src/components/empresas/EmpresaFormCidade.tsx` |
| `cep` | max, disabled=isLoading | `src/components/empresas/EmpresaFormCidade.tsx` |
| `file-upload` | disabled=uploading | `src/components/financeiro/AnexoList.tsx` |
| `pix-titular` | readOnly, disabled | `src/components/fornecedores/ChavePixFornecedorDialogs.tsx` |
| `whatsapp-phone-id` | disabled | `src/components/integracoes/WhatsAppConfigPanel.tsx` |
| `whatsapp-access-token` | type=password, disabled | `src/components/integracoes/WhatsAppConfigPanel.tsx` |
| `numeroInicial` | type=number | `src/components/nfe/InutilizacaoNFe.tsx` |
| `numeroFinal` | type=number | `src/components/nfe/InutilizacaoNFe.tsx` |
| `contingencia-prioridade` | type=number, min=1, max=10 | `src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx` |
| `contingencia-maximo-de-falhas-consecutivas` | max, type=number, min=1, max=20, max | `src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx` |
| `contingencia-latencia-maxima-ms` | max, type=number, min=1000, max=30000, step=500, max | `src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx` |
| `contingencia-tempo-de-indisponibilidade-minutos` | min, type=number, min=1, max=60 | `src/components/nfe/auto-contingencia/ContingenciaRuleDialog.tsx` |
| `pix-template-valor-padrao-r` | type=number, min=0, step=0.01 | `src/components/pix-hub/PixTemplates.tsx` |
| `value` | type=number | `src/components/quick-create/QuickCreateModal.tsx` |
| `valor` | type=number | `src/components/reforma-tributaria/CalculadoraTributos.tsx` |
| `aliquota-is` | type=number, min=0, step=0.01 | `src/components/reforma-tributaria/CalculadoraTributos.tsx` |
| `iva-faturamento` | type=number, min=0, step=0.01 | `src/components/reforma-tributaria/CalculoIvaPanel.tsx` |
| `credito-data` | type=date | `src/components/reforma-tributaria/CreditoManualDialog.tsx` |
| `credito-base` | type=number, min=0, step=0.01 | `src/components/reforma-tributaria/CreditoManualDialog.tsx` |
| `credito-aliquota` | type=number, min=0, step=0.01 | `src/components/reforma-tributaria/CreditoManualDialog.tsx` |
| `xml-input` | accept=.xml, multiple | `src/components/reforma-tributaria/ImportacaoXMLPanel.tsx` |
| `incentivo-ano-inicio` | type=number | `src/components/reforma-tributaria/IncentivosFiscaisPanel.tsx` |
| `incentivo-ano-fim-opcional` | type=number | `src/components/reforma-tributaria/IncentivosFiscaisPanel.tsx` |
| `incentivo-limite-opcional` | type=number, step=0.01 | `src/components/reforma-tributaria/IncentivosFiscaisPanel.tsx` |
| `incentivo-limite-r-opcional` | type=number, step=0.01 | `src/components/reforma-tributaria/IncentivosFiscaisPanel.tsx` |
| `geo-block-codigo` | max, disabled=form.id !== null | `src/components/security/GeoBlocksSection.tsx` |
| `geo-block-expira` | type=date, min=form.id === null ? hoje : undefined | `src/components/security/GeoBlocksSection.tsx` |
| `sub-rate-max` | max, type=number, min=1, max=100 | `src/components/shared/SubscriptionPopover.tsx` |
| `sub-rate-window` | type=number, min=1, max=1440 | `src/components/shared/SubscriptionPopover.tsx` |
| `nf-upload` | accept=image/*,application/pdf | `src/components/tributario/dashboard/UploadNotaFiscalOCR.tsx` |
| `contador-email` | type=email | `src/components/tributario/onboarding/StepConvidarContador.tsx` |
| `rotulo-projecao` | max | `src/components/tributario/projecao-reforma/SalvarProjecaoButton.tsx` |
| `regime-data-inicio` | type=date | `src/components/tributario/regime-tributario/RegimeTributarioFormDialog.tsx` |
| `faturamento-anual` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `margem` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `perc-servicos` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `perc-industria` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `perc-revenda` | type=number, max | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `perc-exportacao` | type=number, min=0, max=100 | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `folha-anual` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `compras-credito` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `despesas-op` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `aliq-icms` | type=number, step=0.01 | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `aliq-iss` | type=number, step=0.01 | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `sublimite` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `iss-retido` | type=number | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `aliquota-rat` | type=number, step=0.1 | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `aliquota-terceiros` | type=number, step=0.1 | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `prejuizo-fiscal` | type=number, min=0 | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `base-negativa-csll` | type=number, min=0 | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `checkboxId` | disabled, disabled | `src/components/ui/checkbox.tsx` |
| `radioId` | disabled, disabled | `src/components/ui/radio.tsx` |
| `orcamento-valor` | type=number, step=0.01 | `src/pages/OrcamentosFormDialog.tsx` |
| `corp-email` | type=email | `src/pages/auth/CorporateOnboarding.tsx` |
| `convite-email` | type=email | `src/pages/organizacoes/Organizacoes.parts.tsx` |
| `df-valor` | type=number, min=0 | `src/pages/tributario/DiferencialAliquotas.tsx` |
| `folha` | type=number, min=0 | `src/pages/tributario/FolhaEncargos.tsx` |
| `prolabore` | type=number, min=0 | `src/pages/tributario/FolhaEncargos.tsx` |
| `fap` | type=number, step=0.0001, min=FAP_MINIMO, max=FAP_MAXIMO | `src/pages/tributario/FolhaEncargos.tsx` |
| `receita` | type=number, min=0 | `src/pages/tributario/FolhaEncargos.tsx` |
| `id` | type=number, step=step ??  | `src/pages/tributario/NumberField.tsx` |
| `hoje` | type=date | `src/pages/tributario/ObrigacoesAcessorias.tsx` |
| `icms-hist-de` | type=date | `src/pages/tributario/OperacoesIcmsHistorico.tsx` |
| `icms-hist-ate` | type=date | `src/pages/tributario/OperacoesIcmsHistorico.tsx` |
| `prolabore-atual` | type=number, min=0, step=1000 | `src/pages/tributario/PfVinculada.tsx` |
| `prolabore` | type=number, min=0, step=1000 | `src/pages/tributario/PfVinculada.tsx` |
| `digest-max` | max, type=number, min=1, max=500, max | `src/pages/tributario/PreferenciasDigest.tsx` |
| `digest-email` | type=email | `src/pages/tributario/PreferenciasDigest.tsx` |
| `multa-prazo` | type=date | `src/pages/tributario/SimuladorMultaCard.tsx` |
| `multa-entrega` | type=date | `src/pages/tributario/SimuladorMultaCard.tsx` |
| `st-valor` | type=number, min=0 | `src/pages/tributario/SubstituicaoTributaria.tsx` |
| `st-frete` | type=number, min=0 | `src/pages/tributario/SubstituicaoTributaria.tsx` |
| `st-ipi` | type=number, min=0 | `src/pages/tributario/SubstituicaoTributaria.tsx` |
| `st-desc` | type=number, min=0 | `src/pages/tributario/SubstituicaoTributaria.tsx` |
| `st-ncm` | max | `src/pages/tributario/SubstituicaoTributaria.tsx` |
| `st-mva` | type=number, step=0.0001, min=0, disabled=usarProtocolo && resolucao.encontrado | `src/pages/tributario/SubstituicaoTributaria.tsx` |
| `st-pmpf` | type=number, min=0 | `src/pages/tributario/SubstituicaoTributaria.tsx` |
| `elisao-lucros-acumulados` | type=number, min=0 | `src/pages/tributario/oportunidades-elisao/ContextoForm.tsx` |
| `elisao-creditos-pis` | type=number, min=0 | `src/pages/tributario/oportunidades-elisao/ContextoForm.tsx` |
| `elisao-investimento-maquinas` | type=number, min=0 | `src/pages/tributario/oportunidades-elisao/ContextoForm.tsx` |

## G. Fórmulas e derivações (como valores são calculados)

### G.1 Colunas calculadas no banco

| Tabela | Coluna | Expressão |
|---|---|---|
| `contas_bancarias` | `saldo_disponivel` | `saldo_atual` |

### G.2 Views (consultas derivadas)

| View | SELECT |
|---|---|
| `mv_performance_alerts_weekly` | `WITH weekly AS ( SELECT date_trunc('week', created_at)::date AS week_start, source, severity, COUNT(*) AS alert_count, COUNT(DISTINCT alert_key) AS distinct_keys, ROUND(AVG(NULLIF(current_value, 0))::numeric, 2) AS avg_current_ms, ROUND(MAX(current_value)::numeric, 2) AS max_current_ms, ROUND(AVG(NU …` |
| `vw_edge_health` | `SELECT l.function_name, COUNT(*)::bigint AS total_calls, COUNT(*) FILTER (WHERE l.level = 'error' OR l.error_message IS NOT NULL OR l.status_code >= 500)::bigint AS error_count, ROUND(100.0 * COUNT(*) FILTER (WHERE l.level = 'error' OR l.error_message IS NOT NULL OR l.status_code >= 500) / NULLIF(CO …` |
| `drivers_safe_view` | `SELECT id, name, vehicle_type, status, rating, risk_score, risk_level, total_deliveries, completed_deliveries, failed_deliveries, cancelled_deliveries, success_rate, failure_rate, avg_delay_minutes, lalamove_id, vehicle_plate, photo_url, blacklisted, blacklist_reason, whitelisted, notes, last_active …` |
| `extratos_bancarios_importados` | `SELECT id, user_id, conta_bancaria_id, data, descricao, valor, tipo, numero_documento, numero_documento_banco, codigo_transacao, arquivo_origem, importado_de, importado_em, linha_arquivo, hash_transacao, saldo, conciliado, created_at FROM public.extrato_bancario` |
| `mcp_probe` | `SELECT 1 AS probe, CURRENT_TIMESTAMP AS ts` |
| `orders_operator_view` | `SELECT id, lalamove_id, status, pickup_address, delivery_address, CASE WHEN (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN customer_phone ELSE '***RESTRITO***'::text END AS customer_phone, customer_name, vehicle_type, total_cos …` |
| `orders_safe_view` | `SELECT id, lalamove_id, status, vehicle_type, customer_name, CASE WHEN (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN customer_phone ELSE '***RESTRITO***'::text END AS customer_phone, pickup_address, delivery_address, total_cos …` |
| `v_sefaz_observability` | `SELECT c.cnpj, c.ambiente, c.ultimo_nsu, c.max_nsu, c.ultima_consulta, c.ultimo_status, c.circuit_open, c.retry_count, c.next_run_at, (EXTRACT(epoch FROM (now() - c.ultima_consulta)))::integer AS seconds_since_last, COALESCE(n.nfe_24h, (0)::bigint) AS nfe_24h, COALESCE(n.nfe_7d, (0)::bigint) AS nfe_ …` |
| `v_table_bloat` | `SELECT schemaname, relname AS table_name, n_live_tup AS live_rows, n_dead_tup AS dead_rows, CASE WHEN ((n_live_tup + n_dead_tup) > 0) THEN round((((n_dead_tup)::numeric / ((n_live_tup + n_dead_tup))::numeric) * (100)::numeric), 2) ELSE (0)::numeric END AS dead_ratio_pct, pg_size_pretty(pg_total_rela …` |
| `vw_auditoria_tributaria_recente` | `SELECT a.id, a.empresa_id, e.razao_social AS empresa_nome, a.user_id, p.full_name AS user_nome, a.user_email, a.acao, a.entidade_tipo, a.entidade_id, a.payload_anterior, a.payload_novo, a.criado_em FROM ((public.auditoria_tributaria a LEFT JOIN public.empresas e ON ((e.id = a.empresa_id))) LEFT JOIN …` |
| `vw_contas_pagar_painel` | `SELECT cp.id, cp.descricao, cp.valor, cp.data_vencimento, cp.data_pagamento, cp.status, cp.fornecedor_id, cp.user_id, cp.created_at, cp.updated_at, cp.empresa_id, cp.categoria_id, cp.centro_custo_id, cp.forma_pagamento, cp.conta_bancaria_id, cp.numero_documento, cp.observacoes, cp.valor_pago, cp.jur …` |
| `vw_contas_receber_painel` | `SELECT cr.id, cr.descricao, cr.valor, cr.data_vencimento, cr.data_recebimento, cr.status, cr.cliente_id, cr.user_id, cr.created_at, cr.updated_at, cr.empresa_id, cr.categoria_id, cr.centro_custo_id, cr.forma_recebimento, cr.conta_bancaria_id, cr.numero_documento, cr.observacoes, cr.valor_recebido, c …` |
| `vw_dre_mensal` | `SELECT gen_random_uuid() AS id, id AS empresa_id, to_char(now(), 'YYYY-MM'::text) AS mes, 50000.00 AS receita_bruta, 30000.00 AS custos, 20000.00 AS lucro_bruto, 15000.00 AS despesas_operacionais, 5000.00 AS ebitda FROM public.empresas` |
| `vw_dso_aging` | `SELECT id AS empresa_id, 45 AS dso_atual, 5000.00 AS a_vencer, 2000.00 AS vencido_0_30, 1500.00 AS vencido_31_60, 1000.00 AS vencido_61_plus FROM public.empresas` |
| `vw_gastos_centro_custo` | `SELECT id AS centro_custo_id, nome AS nome_centro_custo, empresa_id, 0.0 AS total_gasto FROM public.centros_custo` |
| `vw_saldos_contas` | `SELECT gen_random_uuid() AS id, id AS empresa_id, 'Conta Corrente'::text AS nome_conta, 1000.00 AS saldo_atual, now() AS ultima_atualizacao FROM public.empresas` |
| `vw_transferencias_painel` | `SELECT t.id, t.empresa_id, e.razao_social, t.asaas_id, t.valor, t.status, t.tipo_chave, CASE WHEN public.pode_ver_dado_sensivel() THEN t.chave_pix ELSE public.mascarar_chave_pix(t.chave_pix) END AS chave_pix, t.descricao, t.created_at, t.updated_at FROM (public.asaas_transfers t LEFT JOIN public.emp …` |
| `vw_tributario_dashboard` | `SELECT e.id AS empresa_id, e.razao_social, COALESCE(e.regime_tributario, 'nao_informado'::text) AS regime_tributario, at_.ano, at_.mes, at_.competencia, COALESCE(at_.total_geral, (0)::numeric) AS total_tributos, COALESCE(at_.total_tributos_novos, (0)::numeric) AS tributos_novos, COALESCE(at_.total_t …` |
| `vw_webhooks_recentes` | `SELECT id, source AS endpoint, event_type AS evento, status AS status_code, created_at, error_message, attempts FROM public.webhooks_log wl ORDER BY created_at DESC LIMIT 100` |
| `vw_fluxo_caixa` | `SELECT e.id AS empresa_id, d.dia::date AS dia, COALESCE(r.valor, 0::numeric) AS receitas_previstas, COALESCE(p.valor, 0::numeric) AS despesas_previstas, COALESCE(r.valor, 0::numeric) - COALESCE(p.valor, 0::numeric) AS saldo_dia FROM public.empresas e CROSS JOIN generate_series(CURRENT_DATE::timestam …` |
| `vw_frontend_performance_24h` | `SELECT metric_name, avg(value) AS avg_value, count(*)::bigint AS count FROM public.frontend_performance_logs WHERE created_at >= now() - interval '24 hours' GROUP BY metric_name` |
| `vw_metricas_cobranca` | `SELECT empresa_id, date_trunc('month'::text, data_vencimento) AS mes, count(*) AS total_titulos, count(*) FILTER (WHERE status = ANY (ARRAY['pago'::text, 'recebido'::text])) AS titulos_recebidos, count(*) FILTER (WHERE status <> ALL (ARRAY['pago'::text, 'recebido'::text, 'cancelado'::text])) AS titu …` |
| `vw_fluxo_caixa_diario` | `SELECT md5(empresa_id::text \|\| dia::text)::uuid AS id, empresa_id, dia, entradas_reais, saidas_reais, entradas_reais - saidas_reais AS saldo_final FROM (SELECT empresa_id, data_movimentacao::date AS dia, COALESCE(sum(valor) FILTER (WHERE tipo = 'entrada'), 0::numeric) AS entradas_reais, COALESCE(sum …` |
| `evento_fila_saude` | `select d.nome as destino, d.ativo, count(*) filter (where e.status = 'pendente') as pendentes, count(*) filter (where e.status in ('erro', 'enviando') and e.ultimo_erro is not null) as com_erro, count(*) filter (where e.status = 'morto') as mortos, (select count(*) from public.evento_publicacao_falh …` |
| `vw_navegacao_7d` | `SELECT url, count(*)::bigint AS visitas, avg(value) AS permanencia_media_ms FROM public.frontend_performance_logs WHERE metric_name = 'nav_page_view' AND created_at >= now() - interval '7 days' GROUP BY url ORDER BY count(*) DESC` |
| `vw_navegacao_voltar_7d` | `SELECT url AS origem, rating AS metodo, count(*)::bigint AS voltas FROM public.frontend_performance_logs WHERE metric_name = 'nav_back' AND created_at >= now() - interval '7 days' GROUP BY url, rating ORDER BY count(*) DESC` |
| `evento_fila_motivos` | `select 'sem_destino'::text as motivo, null::text as destino, count(*)::bigint as quantidade, min(f.criado_em) as mais_antiga from public.evento_publicacao_falha f where f.motivo = 'sem_destino' and f.republicado_em is null group by 1 union all select 'entrega_morta', e.destino, count(*), min(e.proxi …` |
| `evento_rota_saude` | `select d.nome as destino, d.ativo, case when not d.ativo then 'desligado' when t.status is null then 'sem_teste' when t.status = 'entregue' then 'ok' when t.status in ('pendente', 'enviando') and t.ultimo_erro is null then 'aguardando' else 'falhando' end as situacao, t.pedido_em as ultimo_teste_em, …` |
| `evento_rota_entrada` | `select i.origem, max(i.recebido_em) as ultimo_teste_recebido_em, count(*)::bigint as testes_recebidos from public.evento_inbox i where i.tipo = 'kit.rota.teste' group by i.origem` |
| `evento_inbox_sem_tratador` | `select i.tipo, i.origem, count(*)::bigint as quantidade, min(i.recebido_em) as mais_antigo, max(i.recebido_em) as mais_recente from public.evento_inbox i where i.processado_em is null and (i.motivo = 'sem_tratador' or exists (select 1 from public.evento_inbox_erros x where x.evento_id = i.evento_id …` |
| `tarefa_inbox_sem_tratador` | `select i.tipo, i.origem, count(*)::bigint as quantidade, min(i.recebido_em) as mais_antigo, max(i.recebido_em) as mais_recente from public.tarefa_inbox i where i.processado_em is null and i.resultado->>'sem_tratador' = 'true' group by i.tipo, i.origem` |
| `vw_chaves_sem_dono` | `select tabela, entidade, coluna, dono, sem_chave, total, case when total = 0 then 0::numeric else round(100.0 * sem_chave / total, 2) end as pct_sem_chave from public.chaves_sem_dono()` |

### G.3 Funções de cálculo/decisão no código

- **valorLiteral(valor)** — `eslint-rules/icon-button-needs-label.js`
  ```
  if (!valor) return null; if (valor.type === 'Literal') return [valor.value]; if (valor.type === 'JSXExpressionContainer') return literaisDe(valor.expression); return null;
  ```
- **literaisDe(expr)** — `eslint-rules/icon-button-needs-label.js`
  ```
  if (!expr) return []; if (expr.type === 'Literal') return [expr.value]; if (expr.type === 'TemplateLiteral' && expr.expressions.length === 0) { return [expr.quasis[0].value.cooked]; } if (expr.type === 'ConditionalExpression') { return [...literaisDe(expr.consequent), ...literaisDe(expr.alternate)]; } if (expr.type === 'LogicalExpression') return literaisDe(expr.right); return [];
  ```
- **expressaoPodeSerTexto(expr)** — `eslint-rules/icon-button-needs-label.js`
  ```
  if (!expr || expr.type === 'JSXEmptyExpression') return false; if (expr.type === 'JSXElement' || expr.type === 'JSXFragment') return temNome(expr); if (expr.type === 'ConditionalExpression') { return expressaoPodeSerTexto(expr.consequent) || expressaoPodeSerTexto(expr.alternate); } if (expr.type === 'LogicalExpression') return expressaoPodeSerTexto(expr.right); if (expr.type === 'Literal') return typeof expr.value === 'string' && expr.value.trim() !== ''; // Identificador, chamada, template etc. …
  ```
- **aplicar()** — `src/components/admin/BackfillEmpresaSection.tsx`
  ```
  
  ```
- **urlValida(valor: string)** — `src/components/admin/N8nWorkflowConfigsPanel.tsx`
  ```
  try { const u = new URL(valor); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
  ```
- **applyClaimsFromBulk(claims: Record<string, unknown>, base: { provider_id?: string; claim_mapping?: { email?: string; full_name?: string; gro)** — `src/components/admin/sso/SSOSandboxPanel.tsx`
  ```
  setClaimsJson(JSON.stringify(claims, null, 2)); if (base.provider_id) { setProviderId(base.provider_id); setUseProviderConfig(true); } else { setUseProviderConfig(false); if (base.claim_mapping) { setManualEmail(base.claim_mapping.email ?? 'email'); setManualName(base.claim_mapping.full_name ?? 'name'); setManualGroups(base.claim_mapping.groups ?? 'groups'); } if (base.default_role) setManualRole(base.default_role as AppRole); if (base.allowed_domains) setManualDomains(base.allowed_domains.join( …
  ```
- **applyRun(run: SandboxRun)** — `src/components/admin/sso/SSOSandboxPanel.tsx`
  ```
  const input = run.input as { mock_claims?: unknown; provider_id?: string; claim_mapping?: { email?: string; full_name?: string; groups?: string }; default_role?: AppRole; allowed_domains?: string[]; role_mappings?: Array<{ idp_group: string; app_role: string }>; }; setProviderId(input.provider_id ?? ''); setUseProviderConfig(!!input.provider_id); if (input.mock_claims !== undefined) { setClaimsJson(JSON.stringify(input.mock_claims, null, 2)); } if (input.claim_mapping) { setManualEmail(input.cla …
  ```
- **applyAutofix(patch: AutoFix['patch'])** — `src/components/admin/sso/SSOWizardDialog.tsx`
  ```
  if (patch.allowed_domains !== undefined) { setForm((p) => ({ ...p, allowed_domains: patch.allowed_domains as string[] })); } if (patch.claim_mapping !== undefined) { setForm((p) => ({ ...p, claim_mapping: { ...p.claim_mapping, ...patch.claim_mapping, } as SSOProvider['claim_mapping'], })); } if (patch.default_role !== undefined) { setForm((p) => ({ ...p, default_role: patch.default_role as AppRole })); } if (patch.role_mappings !== undefined) { setRoleMappings(patch.role_mappings as Array<{ idp_ …
  ```
- **computeOutcome(result: SandboxResult)** — `src/components/admin/sso/sandbox/outcome.ts`
  ```
  const p = result.preview; if (!p.email) return 'sem_email'; const blocked = !p.domain_allowed || !!p.provision_blocked_reason || (result.errors?.length ?? 0) > 0; if (blocked) return 'bloqueado'; if (p.user_exists) return 'usuario_existente'; if (p.would_jit_provision) return 'seria_jit'; return 'bloqueado';
  ```
- **ValidacoesIpGeoPanel()** — `src/components/admin/telemetry/ValidacoesIpGeoPanel.tsx`
  ```
  const { eventos, total24h, totalBloqueios, isLoading, error, refetch } = useValidacoesIpGeo(); const porPais = useMemo(() => topPor(eventos, (e) => e.pais ?? 'sem país', 6), [eventos]); const porIp = useMemo(() => topPor(eventos, (e) => e.ip, 6), [eventos]); const negados = useMemo(() => eventos.filter((e) => e.success === false).slice(0, 10), [eventos]); return ( <Card> <CardHeader className="flex flex-row items-start justify-between gap-3"> <div> <CardTitle className="flex items-center gap-2 t …
  ```
- **Ranking({ titulo, linhas, total, mono, }: { titulo: string; linhas: [string, number][]; total: number; mono?: boolean; })** — `src/components/admin/telemetry/ValidacoesIpGeoPanel.tsx`
  ```
  return ( <section className="space-y-2"> <h3 className="text-sm font-medium">{titulo}</h3> <ul className="divide-y rounded-md border text-sm"> {linhas.map(([nome, n]) => ( <li key={nome} className="flex justify-between gap-2 px-3 py-2"> <span className={mono ? 'font-mono text-xs' : 'text-xs'}>{nome}</span> <span className="text-xs text-muted-foreground"> {n} ({Math.round((n / total) * 100)}%) </span> </li> ))} </ul> </section> );
  ```
- **validarRegra(f: RegraAlertaForm)** — `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts`
  ```
  const r = esquema.safeParse({ name: f.name, alert_type: f.alert_type, channel: f.channel, min_interval_seconds: f.min_interval_seconds.trim() === '' ? Number.NaN : Number(f.min_interval_seconds), message_template: f.message_template, recipients: listaDeTexto(f.recipients), whatsapp_numbers: listaDeTexto(f.whatsapp_numbers).map(soDigitos), email_addresses: listaDeTexto(f.email_addresses), slack_channels: listaDeTexto(f.slack_channels), sms_numbers: listaDeTexto(f.sms_numbers).map(soDigitos), n8n_ …
  ```
- **formatarValor(valor: number, unidade: IndicadorBenchmark['unidade'])** — `src/components/analytics/BenchmarkingSetorial.tsx`
  ```
  switch (unidade) { case 'percent': return `${valor.toFixed(1)}%`; case 'currency': return formatCurrency(valor); case 'days': return `${Math.round(valor)} dias`; case 'ratio': return valor.toFixed(2); }
  ```
- **aplicarSugestao()** — `src/components/bling/ProdutoCclasstribDialog.tsx`
  ```
  if (!sugestao) return; setCst(sugestao.cst); setCclasstrib(sugestao.cclasstrib);
  ```
- **calculateAggregatedBudget(node: TreeNode)** — `src/components/centros-custo/CentroCustoTree.tsx`
  ```
  previsto: number; realizado: number
  ```
- **podeReenviar(analise: AnaliseCredito, desvioRelogioMs = 0)** — `src/components/clientes/AnaliseCreditoPanel.tsx`
  ```
  
  ```
- **aplicarConsulta(resultado: CnpjaLookupResult)** — `src/components/clientes/ClienteFormFields.tsx`
  ```
  setConsulta(resultado); const { preenchidos, mantidos } = preencherCamposVazios( form, mapearCnpjParaCadastro(resultado.data), CAMPOS_DO_CNPJ ); if (preenchidos.length > 0) { toast.success(`Cadastro preenchido com os dados da Receita (${preenchidos.length} campo(s))`); } if (mantidos.length > 0) { toast.info('Campos já preenchidos foram mantidos. Use "Atualizar" para confirmar a troca.'); }
  ```
- **parseValorBRL(texto: string)** — `src/components/clientes/analiseCredito.utils.ts`
  ```
  if (!texto.trim()) return null; // Parser único do sistema: recusa separador ambíguo ("1,500.00") em vez de // gravar um limite mil vezes menor. const n = parseCurrency(texto, 'BRL'); return Number.isFinite(n) && n > 0 ? n : null;
  ```
- **scoreDisponivel(valor: number | null | undefined)** — `src/components/cobranca/CustomerDeepScore.tsx`
  ```
  
  ```
- **gerarPropostasIA(mensagemUsuario: string)** — `src/components/cobranca/NegociacaoIA.tsx`
  ```
  setIsLoading(true); const contexto = ` Cliente: ${clienteNome || 'Cliente'} Valor total em atraso: ${formatCurrency(valorTotal)} Número de títulos: ${contasVencidas.length} Dias médio de atraso: ${diasMedioAtraso} dias Títulos: ${contasVencidas.map((c) => `${c.cliente_nome} - ${formatCurrency(c.valor)} (${c.diasAtraso} dias)`).join(', ')} Você é um especialista em negociação de dívidas. Analise a situação e sugira propostas de acordo considerando: 1. Descontos progressivos baseados no tempo de a …
  ```
- **ParcelasAcordoDialog({ acordo, open, onOpenChange }: Props)** — `src/components/cobranca/ParcelasAcordoDialog.tsx`
  ```
  const queryClient = useQueryClient(); const { buscarParcelas, registrarPagamento, cancelarAcordo, isRegistrandoPagamento, isCancelando, } = useAcordosParcelamento(); const [parcelaAlvo, setParcelaAlvo] = useState<ParcelaAcordo | null>(null); const [valorPago, setValorPago] = useState(''); const [cancelarAberto, setCancelarAberto] = useState(false); const { data: parcelas = [], isLoading } = useQuery({ queryKey: ['parcelas-acordo', acordo?.id], queryFn: () => buscarParcelas(acordo!.id), enabled: …
  ```
- **invalidarParcelas()** — `src/components/cobranca/ParcelasAcordoDialog.tsx`
  ```
  void queryClient.invalidateQueries({ queryKey: ['acordos-parcelamento'] }); void queryClient.invalidateQueries({ queryKey: ['acordos-conta-receber'] });
  ```
- **calcularProbabilidadeAtraso(cliente: ClienteRiscoEntrada, contasPendentes: ContaPendenteEntrada[], historicoContas: HistoricoContaEntrada[])** — `src/components/cobranca/previsao/risco.ts`
  ```
  let score = 0; // `null` e desconhecido, nao bom: nao pontua, e `gerarFatoresRisco` avisa que // o score nao foi calculado. Zero e valor real e cai na pior faixa. const scoreCliente = cliente.score; if (scoreCliente != null) { if (scoreCliente < SCORE_RISCO_ALTO) score += 30; else if (scoreCliente < SCORE_RISCO_MEDIO) score += 20; else if (scoreCliente < SCORE_RISCO_BAIXO) score += 10; } const contasVencidas = historicoContas.filter(teveAtraso); const taxaAtraso = historicoContas.length > 0 ? (c …
  ```
- **gerarFatoresRisco(cliente: ClienteRiscoEntrada, contasPendentes: ContaPendenteEntrada[], historicoContas: HistoricoContaEntrada[])** — `src/components/cobranca/previsao/risco.ts`
  ```
  const fatores: string[] = []; if (cliente.score == null) { fatores.push('Score não calculado para este cliente'); } else if (cliente.score < SCORE_RISCO_BAIXO) { fatores.push(`Score baixo (${cliente.score} de 1000)`); } const contasVencidas = historicoContas.filter(teveAtraso); if (contasVencidas.length > 0) { fatores.push(`${contasVencidas.length} atraso(s) no histórico`); } const totalPendente = contasPendentes.reduce( (sum, c) => sum + c.valor - (c.valor_recebido || 0), 0 ); const limite = cl …
  ```
- **gerarAcaoSugerida(nivelRisco: 'alto' | 'medio' | 'baixo', fatores: string[])** — `src/components/cobranca/previsao/risco.ts`
  ```
  if (nivelRisco === 'alto') { if (fatores.some((f) => f.includes('atraso'))) { return 'Entrar em contato imediatamente para negociação preventiva'; } return 'Monitorar de perto e preparar régua de cobrança preventiva'; } if (nivelRisco === 'medio') { return 'Enviar lembrete amigável antes do vencimento'; } return 'Manter acompanhamento padrão';
  ```
- **podeAbrirRota(href: string, hasRole: HasRole)** — `src/components/command-palette/commandPaletteNavigation.ts`
  ```
  const papeis = getRouteMeta(caminhoBase(href))?.requiredRoles; return !papeis?.length || hasRole(papeis);
  ```
- **carregarFeedbackIA()** — `src/components/conciliacao/ConciliacaoExport.tsx`
  ```
  const { data, error } = await supabase .from('feedback_conciliacao_ia') .select('acao, motivo_rejeicao, created_at, transacao_bancaria_id') .order('created_at', { ascending: false }) .limit(1000); if (error) throw error; const rows = data ?? []; if (rows.length === 0) return []; const txIds = Array.from( new Set(rows.map((r) => r.transacao_bancaria_id).filter(Boolean) as string[]) ); if (txIds.length === 0) return []; const { data: txs, error: erroTxs } = await supabase .from('transacoes_bancari …
  ```
- **updateValor(index: number, valor: number)** — `src/components/conciliacao/ConciliacaoSplitDialog.tsx`
  ```
  setSplits((prev) => prev.map((s, i) => (i === index ? { ...s, valorParcial: valor } : s)));
  ```
- **aplicarCheckpoint(file: File, transacoes: TransacaoOFX[])** — `src/components/conciliacao/ImportarExtratoDialog.tsx`
  ```
  // Sem conta não há onde o extrato ser gravado: nada a retomar. if (!contaBancariaId) { setCheckpointKey(null); setRetomada(null); setSelectedTransacoes(new Set(transacoes.map((t) => t.id))); return; } const head = await file .slice(0, 64 * 1024) .text() .catch(() => ''); const empresa = getCurrentEmpresaId() ?? 'sem-empresa'; const key = `${empresa}:${contaBancariaId}:${file.name}:${file.size}:${quickHash(head)}`; setCheckpointKey(key); const prev = peekImportCheckpoint(key); const enviadas = n …
  ```
- **generatePreview()** — `src/components/conciliacao/RegrasConciliacaoPanel.tsx`
  ```
  setLoadingPreview(true); try { const { data, error } = await supabase .from('transacoes_bancarias') .select('id, data, descricao, valor, tipo, contas_bancarias(empresa_id)') .order('data', { ascending: false }) .limit(50); if (error) throw error; const extratoDaEmpresa = (data ?? []).filter((item) => { const cb = item.contas_bancarias as { empresa_id?: string } | null; return !currentEmpresaId || cb?.empresa_id === currentEmpresaId; }); if (extratoDaEmpresa.length === 0) { toast.info('Nenhuma tr …
  ```
- **ScoreBadgeIA({ score, confianca, size = 'default', }: { score: number; confianca: 'alta' | 'media' | 'baixa'; size?: 'default' | 'sm')** — `src/components/conciliacao/ia/ScoreBadgeIA.tsx`
  ```
  const isSmall = size === 'sm'; return ( <div className={cn( 'flex items-center gap-1 rounded-full font-mono font-bold', isSmall ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1', confianca === 'alta' && 'bg-success/20 text-success border border-success/30', confianca === 'media' && 'bg-warning/20 text-warning border border-warning/30', confianca === 'baixa' && 'bg-muted text-muted-foreground border border-border' )} > <Brain className={cn(isSmall ? 'h-3 w-3' : 'h-4 w-4')} /> {score}% </div> );
  ```
- **valorParaTexto(valor: unknown)** — `src/components/configuracoes/RegraRoteamentoDialog.tsx`
  ```
  if (Array.isArray(valor)) return valor.join(', '); if (valor == null) return ''; return String(valor);
  ```
- **scoreColor(score: number)** — `src/components/contabilidade/AuditoriaCFCPanel.helpers.ts`
  ```
  if (score >= 95) return { tone: 'text-success', bg: 'bg-success/10', border: 'border-success/20', label: 'Excelente', shadow: 'shadow-success/20', }; if (score >= 80) return { tone: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20', label: 'Bom', shadow: 'shadow-primary/20', }; if (score >= 60) return { tone: 'text-warning', bg: 'bg-warning/10', border: 'border-warning/20', label: 'Atenção', shadow: 'shadow-warning/20', }; return { tone: 'text-destructive', bg: 'bg-destructive/10' …
  ```
- **BalanceteTab({ empresaId, ano }: Props)** — `src/components/contabilidade/BalanceteTab.tsx`
  ```
  const { data: empresas = [] } = useEmpresas(); const [filters, setFilters] = useLocalStorageState<BalanceteFilters>( 'contabilidade:balancete-filtros', { dataInicio: `${ano}-01-01`, dataFim: `${ano}-12-31`, nivelMax: 'todos', apenasComMovimento: true, busca: '', } ); const setField = <K extends keyof BalanceteFilters>(key: K, value: BalanceteFilters[K]) => setFilters({ ...filters, [key]: value }); const nivelMax = filters.nivelMax === 'todos' ? null : Number(filters.nivelMax); const { data: rows …
  ```
- **calcularDiff(entry: PlanoContaAuditEntry)** — `src/components/contabilidade/PlanoContaHistoryPanel.tsx`
  ```
  const o = entry.old_data || {}; const n = entry.new_data || {}; const out: DiffField[] = []; for (const campo of CAMPOS_RELEVANTES) { const a = (o as Record<string, unknown>)[campo]; const b = (n as Record<string, unknown>)[campo]; if (JSON.stringify(a) !== JSON.stringify(b)) { out.push({ campo, antes: a, depois: b }); } } return out;
  ```
- **fmtValor(v: unknown)** — `src/components/contabilidade/PlanoContaHistoryPanel.tsx`
  ```
  if (v === null || v === undefined || v === '') return '—'; if (typeof v === 'boolean') return v ? 'sim' : 'não'; return String(v);
  ```
- **ValidacoesPreSpedDialog({ open, onOpenChange, arquivo, onDownloadTxt, onDownloadZip, }: Props)** — `src/components/contabilidade/ValidacoesPreSpedDialog.tsx`
  ```
  const [busca, setBusca] = useState(''); const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set()); const [isAiCorrecting, setIsAiCorrecting] = useState(false); const [isCopied, setIsCopied] = useState(false); const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); const erros = useMemo(() => arquivo?.validacoes?.erros ?? [], [arquivo]); const avisos = useMemo(() => arquivo?.validacoes?.avisos ?? [], [arquivo]); const isRejeitado = arquivo?.status === 'rejeitado'; …
  ```
- **Valor({ value, muted }: { value: number; muted?: boolean })** — `src/components/contabilidade/balancete/BalanceteTable.tsx`
  ```
  if (!value) return <span className="text-muted-foreground/80">—</span>; return ( <span className={cn('tabular-nums', muted && 'text-muted-foreground')}> {formatCurrency(value)} </span> );
  ```
- **BalanceteTable({ rows, totais, onSelectConta }: Props)** — `src/components/contabilidade/balancete/BalanceteTable.tsx`
  ```
  return ( <div className="rounded-3xl border border-border/40 overflow-hidden"> <Table> <TableHeader> <TableRow className="bg-muted/40"> <TableHead className="w-[10rem]">Conta</TableHead> <TableHead>Descrição</TableHead> <TableHead className="text-right">Saldo anterior</TableHead> <TableHead className="text-right">Débitos</TableHead> <TableHead className="text-right">Créditos</TableHead> <TableHead className="text-right">Saldo devedor</TableHead> <TableHead className="text-right">Saldo credor</Ta …
  ```
- **BalanceteToolbar({ values, setField, countLabel }: Props)** — `src/components/contabilidade/balancete/BalanceteToolbar.tsx`
  ```
  return ( <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5 items-end"> <div className="space-y-2"> <Label htmlFor="bal-inicio" className="text-[10px] font-black uppercase tracking-widest opacity-60" > Data inicial </Label> <Input id="bal-inicio" type="date" value={values.dataInicio} onChange={(e) => setField('dataInicio', e.target.value)} className="rounded-2xl" /> </div> <div className="space-y-2"> <Label htmlFor="bal-fim" className="text-[10px] font-black uppercase tracking-widest opaci …
  ```
- **exportBalanceteCSV(rows: BalanceteRow[], totais: BalanceteTotais, ctx: PeriodoCtx)** — `src/components/contabilidade/balancete/exporters.ts`
  ```
  const lines = headerLines('BALANCETE DE VERIFICAÇÃO', ctx); lines.push( ['Conta', 'Descrição', 'Saldo anterior', 'Débitos', 'Créditos', 'Saldo devedor', 'Saldo credor'] .map(csvEscape) .join(';') ); for (const r of rows) { const s = splitSaldo(r.saldo_final); lines.push( [ r.codigo, r.nome, dec(r.saldo_anterior), dec(r.debitos), dec(r.creditos), dec(s.devedor), dec(s.credor), ] .map(csvEscape) .join(';') ); } lines.push(''); lines.push( [ '', 'TOTAIS (analíticas)', '', dec(totais.debitos), dec(t …
  ```
- **exportBalancetePDF(rows: BalanceteRow[], totais: BalanceteTotais, ctx: PeriodoCtx)** — `src/components/contabilidade/balancete/exporters.ts`
  ```
  const { jsPDF, autoTable } = await carregarJsPDF(); const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' }); drawHeader(doc, 'BALANCETE DE VERIFICAÇÃO', ctx); autoTable(doc, { startY: 115, head: [ [ 'Conta', 'Descrição', 'Saldo anterior', 'Débitos', 'Créditos', 'Saldo devedor', 'Saldo credor', ], ], body: rows.map((r) => { const s = splitSaldo(r.saldo_final); return [ r.codigo, r.nome, formatCurrency(r.saldo_anterior), formatCurrency(r.debitos), formatCurrency(r.creditos), …
  ```
- **invalidateRegras()** — `src/components/contabilidade/contabilizacao-automatica/useContabilizacaoMutations.ts`
  ```
  qc.invalidateQueries({ queryKey: ['regras_contab', empresaId] });
  ```
- **ValidarNotasDialog({ ncm, empresaId, logs, onOpenChange }: Props)** — `src/components/contabilidade/elisao/ValidarNotasDialog.tsx`
  ```
  const queryClient = useQueryClient(); const notas = useMemo(() => (ncm ? logs.filter((l) => l.ncm === ncm) : []), [logs, ncm]); const decidir = useMutation({ mutationFn: async ({ id, status }: { id: string; status: 'aprovado' | 'rejeitado' }) => { const { error } = await supabase .from('elisao_creditos_auditoria') .update({ status_aprovacao: status, data_aprovacao: new Date().toISOString() }) .eq('id', id); if (error) throw error; }, onSuccess: (_d, variavel) => { toast.success(variavel.status = …
  ```
- **ValidacoesDialog({ row, onClose }: Props)** — `src/components/contabilidade/sped-ecf-historico/ValidacoesDialog.tsx`
  ```
  return ( <Dialog open={!!row} onOpenChange={(v) => { if (!v) onClose(); }} > <DialogContent className="max-w-2xl"> <DialogHeader> <DialogTitle className="flex items-center gap-2"> <ScrollText className="h-5 w-5" /> Validações — ECF {row?.ano_calendario} </DialogTitle> <DialogDescription> {row && format(new Date(row.created_at), "dd/MM/yyyy 'às' HH:mm")} {' · '} {row && formatCnpj(row.cnpj)} </DialogDescription> </DialogHeader> <ScrollArea className="max-h-[60vh] pr-4"> {(() => { if (!row) return …
  ```
- **AplicarDescontoDialog({ conta, open, onOpenChange }: AplicarDescontoDialogProps)** — `src/components/contas-receber/AplicarDescontoDialog.tsx`
  ```
  const [tipo, setTipo] = useState<'valor' | 'percentual'>('valor'); const [valorDesconto, setValorDesconto] = useState(0); const [motivo, setMotivo] = useState(''); const queryClient = useQueryClient(); const descontoReal = tipo === 'percentual' && conta ? Math.round(((conta.valor * valorDesconto) / 100) * 100) / 100 : valorDesconto; const valorFinal = conta ? conta.valor - descontoReal : 0; const mutation = useMutation({ mutationFn: async () => { if (!conta) throw new Error('Conta não encontrada …
  ```
- **CalculadoraJurosMulta({ valorOriginal, dataVencimento, valorRecebido = 0, jurosMensal = 1, multaPercentual = 2, }: CalculadoraJurosMultaProps)** — `src/components/contas-receber/CalculadoraJurosMulta.tsx`
  ```
  const calculo = useMemo(() => { const hoje = new Date(); const vencimento = parseISO(dataVencimento); const diasAtraso = differenceInDays(hoje, vencimento); if (diasAtraso <= 0) return null; const saldoDevedor = valorOriginal - valorRecebido; const multa = saldoDevedor * (multaPercentual / 100); const jurosDiario = jurosMensal / 30; const juros = saldoDevedor * (jurosDiario / 100) * diasAtraso; const totalCorrigido = saldoDevedor + multa + juros; return { diasAtraso, saldoDevedor, multa, juros, …
  ```
- **calcVariation(current: number, previous: number | undefined)** — `src/components/contas-receber/ContasReceberKPIs.tsx`
  ```
  text: string; positive: boolean
  ```
- **invalidarContaReceber(queryClient: QueryClient)** — `src/components/contas-receber/invalidarContaReceber.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['contas-receber'] }); queryClient.invalidateQueries({ queryKey: [...COBRANCAS_CONTA_RECEBER] }); queryClient.invalidateQueries({ queryKey: [...ACORDOS_CONTA_RECEBER] }); queryClient.invalidateQueries({ queryKey: [...BOLETOS_CONTA_RECEBER] }); queryClient.invalidateQueries({ queryKey: [...DASHBOARD_KPIS] });
  ```
- **ScoreCell({ conta }: { conta: ContaReceberWithRelations })** — `src/components/contas-receber/row/StatusCell.tsx`
  ```
  const clienteData = conta.clientes; if (!clienteData?.score) return <TableCell className="p-6" />; return ( <TableCell className="p-6"> <div className="flex flex-col items-center"> <div className={cn( 'text-lg font-black tabular-nums tracking-tighter leading-none', getScoreColor(clienteData.score) )} > {clienteData.score} </div> <span className="text-[8px] font-black uppercase tracking-[0.2em] text-muted-foreground/80 mt-1"> {getScoreLabel(clienteData.score)} </span> </div> </TableCell> );
  ```
- **ValorCell({ conta }: { conta: ContaReceberWithRelations })** — `src/components/contas-receber/row/ValorCell.tsx`
  ```
  const saldo = conta.valor - (conta.valor_recebido || 0); const percentualRecebido = conta.valor_recebido ? (conta.valor_recebido / conta.valor) * 100 : 0; return ( <TableCell className="p-6"> <div className="space-y-1"> <p className="text-xl font-black tabular-nums tracking-tighter text-foreground group-hover:scale-105 transition-transform origin-left"> {formatCurrency(conta.valor)} </p> {conta.valor_desconto && conta.valor_desconto > 0 && ( <p className="text-[10px] font-black text-warning uppe …
  ```
- **valorDe(def: CustomFieldDefinition)** — `src/components/custom-fields/CamposPersonalizados.tsx`
  ```
  
  ```
- **formatarValor(valor: AlertaCatalogo['valorMotor'])** — `src/components/dashboard/AlertasCatalogosFiscaisCard.tsx`
  ```
  if (valor === null || valor === undefined) return '—'; if (typeof valor === 'boolean') return valor ? 'sim' : 'não'; return String(valor);
  ```
- **scoreColor(score: number)** — `src/components/dashboard/HealthScoreCard.tsx`
  ```
  if (score >= 80) return 'text-success'; if (score >= 60) return 'text-warning'; return 'text-destructive';
  ```
- **scoreBg(score: number)** — `src/components/dashboard/HealthScoreCard.tsx`
  ```
  if (score >= 80) return 'bg-success/10'; if (score >= 60) return 'bg-warning/10'; return 'bg-destructive/10';
  ```
- **gerarAnalise()** — `src/components/dashboard/PrevisaoIA.tsx`
  ```
  setLoading(true); try { const { data, error } = await supabase.functions.invoke('analise-preditiva', { body: { empresa_id: currentEmpresaId }, }); if (error) throw error; if (data.error) throw new Error(data.error); setAnalise(data.analise); setGeradoEm(data.gerado_em); toast({ title: 'Análise concluída' }); } catch (error: unknown) { logger.error('Erro na análise preditiva:', error); toast({ title: 'Erro na análise', variant: 'destructive' }); } finally { setLoading(false); }
  ```
- **parseValor(valor: string)** — `src/components/dashboard/PrevisaoIA.tsx`
  ```
  if (!valor) return 0; return parseFloat(valor.replace(/[R$\s.]/g, '').replace(',', '.')) || 0;
  ```
- **SaldoPorBancoCard({ contasBancariasFiltradas, saldoTotal, }: SaldoPorBancoCardProps)** — `src/components/dashboard/SaldoPorBancoCard.tsx`
  ```
  return ( <motion.div variants={itemVariants}> <Card className="h-[400px] sm:h-[450px] md:h-[500px] overflow-hidden border-none bg-background/20 backdrop-blur-3xl shadow-xl ring-1 ring-line-2 rounded-[2.5rem]"> <CardHeader className="pb-4 p-6 sm:p-8 md:p-10"> <CardTitle className="text-lg sm:text-xl md:text-2xl font-black tracking-tighter flex items-center gap-4"> <div className="h-12 w-12 rounded-[1rem] bg-secondary/10 flex items-center justify-center shrink-0 shadow-2xl shadow-secondary/10"> <L …
  ```
- **kpisDoDashboard(metrics: MetricsParaExportacao, bloqueios?: BloqueiosParaExportacao)** — `src/components/dashboard/dashboard-executivo-export.ts`
  ```
  return [ { indicador: 'Saldo total em contas', valor: numero(metrics.saldoTotal), formato: 'moeda' }, { indicador: 'Receitas do mês', valor: numero(metrics.receitasMes), formato: 'moeda' }, { indicador: 'Despesas do mês', valor: numero(metrics.despesasMes), formato: 'moeda' }, { indicador: 'Total a receber', valor: numero(metrics.totalReceber), formato: 'moeda' }, { indicador: 'Total a pagar', valor: numero(metrics.totalPagar), formato: 'moeda' }, { indicador: 'Recebimentos vencidos', valor: num …
  ```
- **aplicarSugestoes()** — `src/components/demonstrativos/ContasNaoClassificadasDialog.tsx`
  ```
  const novas: Record<string, string> = { ...selecoes }; contas.forEach((c) => { if (c.conta_id && c.centro_resultado_sugerido && !novas[c.conta_id]) { novas[c.conta_id] = c.centro_resultado_sugerido; } }); setSelecoes(novas); toast.success('Sugestões aplicadas');
  ```
- **applyCnaeMask(valor: string)** — `src/components/empresas/empresa-form-model.ts`
  ```
  const d = valor.replace(/\D/g, '').slice(0, 7); if (d.length <= 4) return d; if (d.length <= 5) return `${d.slice(0, 4)}-${d.slice(4)}`; return `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5)}`;
  ```
- **calcularVariacao(saldoFinal: number)** — `src/components/fluxo-caixa/ResumosCenarios.tsx`
  ```
  if (saldoAtual === 0) return 0; return ((saldoFinal - saldoAtual) / saldoAtual) * 100;
  ```
- **ValidarChavePixDialog({ chave, onOpenChange }: ValidarChavePixDialogProps)** — `src/components/fornecedores/ChavePixFornecedorDialogs.tsx`
  ```
  const [ref, setRef] = useState(''); const validar = useValidarChavePix(); useEffect(() => { if (chave) setRef(''); }, [chave]); const refLimpa = ref.trim(); const refCurta = refLimpa.length > 0 && refLimpa.length < MIN_REF_VIDEO; const podeEnviar = refLimpa.length >= MIN_REF_VIDEO && !validar.isPending; const enviar = () => { if (!chave) return; validar.mutate( { chaveId: chave.id, fornecedorId: chave.fornecedor_id, videoValidacaoRef: refLimpa }, { onSuccess: () => onOpenChange(false) } ); }; re …
  ```
- **aplicarConsulta(resultado: CnpjaLookupResult)** — `src/components/fornecedores/form/FornecedorDadosBasicos.tsx`
  ```
  setConsulta(resultado); const { preenchidos, mantidos } = preencherCamposVazios( form, mapearCnpjParaCadastro(resultado.data), CAMPOS_DO_CNPJ ); if (preenchidos.length > 0) { toast.success(`Cadastro preenchido com os dados da Receita (${preenchidos.length} campo(s))`); } if (mantidos.length > 0) { toast.info('Campos já preenchidos foram mantidos. Use "Atualizar" para confirmar a troca.'); }
  ```
- **generatePDF()** — `src/components/nfe/DANFEGenerator.tsx`
  ```
  setGenerating(true); try { const { jsPDF, autoTable } = await carregarJsPDF(); const doc = new jsPDF(); const pageWidth = doc.internal.pageSize.getWidth(); // Header doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.rect(10, 10, pageWidth - 20, 25); doc.text('Espelho da NF-e - resumo interno (nao substitui o DANFE)', pageWidth / 2, 18, { align: 'center', }); doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.text('Documento de uso interno', pageWidth / 2, 24, { align: 'center' …
  ```
- **calcularBaseItem(item: ItemNFe)** — `src/components/nfe/NovaNFeForm.tsx`
  ```
  const { baseRG, avisos } = calcularBaseCalculo( { ...item, vProd: item.valorTotal }, ANO_REFERENCIA ); return { baseRG, avisos: item.valorTotal > 0 && item.vICMS === undefined ? [...avisos, 'ICMS não informado: a base do IBS/CBS pode estar acima do correto.'] : avisos, };
  ```
- **updateValorBase(index: number, campo: CampoBase, texto: string)** — `src/components/nfe/NovaNFeForm.tsx`
  ```
  const valor = Number.parseFloat(texto); setItens( itens.map((item, i) => i === index ? comGrupo( { ...item, [campo]: Number.isNaN(valor) ? undefined : valor }, enquadramentoDoItem(item) ) : item ) );
  ```
- **CalculadoraTributos()** — `src/components/reforma-tributaria/CalculadoraTributos.tsx`
  ```
  const { anoReferencia, calcularTributos, regimesEspeciais, impostosSeletivos, faseAtual } = useReformaTributaria(); // Estado do formulário const [valorOperacao, setValorOperacao] = useState<number>(10000); const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>('venda'); const [ufOrigem, setUfOrigem] = useState('SP'); const [ufDestino, setUfDestino] = useState('RJ'); const [cfop, setCfop] = useState('5102'); const [ncm, setNcm] = useState(''); const [regimeEspecial, setRegimeEspecial] = …
  ```
- **CalculoIvaPanel()** — `src/components/reforma-tributaria/CalculoIvaPanel.tsx`
  ```
  const [faturamento, setFaturamento] = useState(''); const [ano, setAno] = useState<AnoIva>(2026); const [setor, setSetor] = useState<string>('geral'); const { calcular, resultado, carregando, erro, jaCalculou } = useCalculoIva(); const valor = Number(faturamento); const faturamentoValido = faturamento.trim() !== '' && Number.isFinite(valor) && valor > 0; function onSubmit(e: React.FormEvent) { e.preventDefault(); if (!faturamentoValido || carregando) return; calcular({ faturamentoAnual: valor, a …
  ```
- **calcularMetricas({ apuracoesPeriodo, apuracoes, creditos, operacoes, periodoInicio, periodoMeses, }: MetricasInput)** — `src/components/reforma-tributaria/DashboardMetricasTributarias.helpers.ts`
  ```
  const totalTributosNovos = apuracoesPeriodo.reduce( (sum, a) => sum + (a.cbs_a_pagar || 0) + (a.ibs_a_pagar || 0) + (a.is_a_pagar || 0), 0 ); const totalTributosResiduais = apuracoesPeriodo.reduce( (sum, a) => sum + (a.pis_residual || 0) + (a.cofins_residual || 0) + (a.icms_residual || 0) + (a.iss_residual || 0), 0 ); const totalCreditos = apuracoesPeriodo.reduce( (sum, a) => sum + (a.cbs_creditos || 0) + (a.ibs_creditos || 0), 0 ); const totalDebitos = apuracoesPeriodo.reduce( (sum, a) => sum + …
  ```
- **calcularScoreSaude(criticos: number, metricas: MetricasTributarias)** — `src/components/reforma-tributaria/DashboardMetricasTributarias.helpers.ts`
  ```
  let score = 100; score -= criticos * 10; if (metricas.taxaAproveitamentoCreditos < 80) score -= (80 - metricas.taxaAproveitamentoCreditos) / 2; if (metricas.cargaEfetiva > 30) score -= metricas.cargaEfetiva - 30; if (metricas.percentualMigracao > 50) score += 5; return Math.max(0, Math.min(100, score));
  ```
- **scoreColor(score: number)** — `src/components/relatorios/InsightsIA.tsx`
  ```
  if (score >= 70) return 'text-success'; if (score >= 40) return 'text-warning'; return 'text-destructive';
  ```
- **scoreLabel(score: number)** — `src/components/relatorios/InsightsIA.tsx`
  ```
  if (score >= 80) return 'Excelente'; if (score >= 60) return 'Bom'; if (score >= 40) return 'Atenção'; return 'Crítico';
  ```
- **convertToCSV(tipo: string, data: Record<string, unknown>)** — `src/components/relatorios/VisualizarRelatorioDialog.tsx`
  ```
  switch (tipo) { case 'fluxo_caixa': { const r = data.receitas as | { previsto: number; realizado: number; pendente: number } | undefined; const d = data.despesas as | { previsto: number; realizado: number; pendente: number } | undefined; const s = data.saldo as { previsto: number; realizado: number } | undefined; return `Categoria,Previsto,Realizado,Pendente\nReceitas,${r?.previsto || 0},${r?.realizado || 0},${r?.pendente || 0}\nDespesas,${d?.previsto || 0},${d?.realizado || 0},${d?.pendente || …
  ```
- **formatarValor(valor: unknown)** — `src/components/security/EventoSegurancaDetalhe.tsx`
  ```
  if (valor === null || valor === undefined) return '—'; if (typeof valor === 'string') return valor; return JSON.stringify(valor, null, 2);
  ```
- **calcularSimulacaoAntecipacao(params: { taxa: number; recebiveis: RecebiveisDisponiveis[]; recebivelSelecionados: string[]; dataAntecipacao: string; })** — `src/components/simuladores/simulador-antecipacao.utils.ts`
  ```
  const { taxa, recebiveis, recebivelSelecionados, dataAntecipacao } = params; const selecionados = recebiveis.filter((r) => recebivelSelecionados.includes(r.id)); if (selecionados.length === 0) return null; const valorBruto = selecionados.reduce((sum, r) => sum + r.valor, 0); const hoje = new Date(dataAntecipacao); let taxaTotal = 0; let diasPonderados = 0; selecionados.forEach((r) => { const diasAntecipados = differenceInDays(parseDateOnly(r.data_vencimento), hoje); const taxaProRata = (taxa / 1 …
  ```
- **CalculadoraWidget()** — `src/components/tributario/dashboard/CalculadoraWidget.tsx`
  ```
  const { data } = useQuery({ queryKey: ['calculadora-ultimo-cenario'], queryFn: async () => { const { data: rows, error: erroRows } = await supabase .from('regimes_simulados') .select( 'regime_atual, regime_recomendado, cenarios, economia_anual_estimada, parametros, data_simulacao' ) .contains('parametros', { tipo_calculo: 'calculadora' }) .order('data_simulacao', { ascending: false }) .limit(1); if (erroRows) throw erroRows; return rows?.[0] ?? null; }, staleTime: 5 * 60 * 1000, }); const stats …
  ```
- **impostosNota(nf: NotaFiscalOCR)** — `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts`
  ```
  const bruto = asRecord(asRecord(nf.dados_extraidos).impostos); const porNome = new Map<string, number>(); for (const [k, v] of Object.entries(bruto)) { const valor = num(v); const nome = k.toUpperCase(); if (valor != null && !porNome.has(nome)) porNome.set(nome, valor); } const lista: ImpostoNF[] = []; for (const nome of IMPOSTOS_PRINCIPAIS) { const valor = porNome.get(nome); if (valor != null) { lista.push({ nome, valor }); porNome.delete(nome); } } for (const [nome, valor] of porNome) lista.pu …
  ```
- **fmtValor(v: number | null)** — `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts`
  ```
  (v == null ? '' : String(v).replace('.', ','));
  ```
- **validarForm(form: FormNF)** — `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts`
  ```
  const r = notaFiscalOCRSchema.safeParse(form); if (r.success) return { ok: true, dados: r.data }; const erros: Partial<Record<CampoNF, string>> = {}; for (const issue of r.error.issues) { const campo = issue.path[0] as CampoNF | undefined; if (campo && !erros[campo]) erros[campo] = issue.message; } return { ok: false, erros };
  ```
- **validarFormulario(values: RegimeFormValues)** — `src/components/tributario/regime-tributario/regimeTributario.helpers.ts`
  ```
  const r = regimeFormSchema.safeParse(values); if (!r.success) { const erros: ErrosFormulario = {}; for (const issue of r.error.issues) { const campo = issue.path[0] as keyof RegimeFormValues | undefined; if (campo && !erros[campo]) erros[campo] = issue.message; } return { erros }; } const d = r.data; return { payload: { regime_nome: nomeDoRegime(d.regime), reducao_cbs: d.reducao_cbs, reducao_ibs: d.reducao_ibs, data_inicio: d.data_inicio, ativo: d.ativo, }, };
  ```
- **valoresIniciais(row?: RegimeTributarioRow | null)** — `src/components/tributario/regime-tributario/regimeTributario.helpers.ts`
  ```
  return { regime: regimeCanonico(row?.regime_nome) ?? '', reducao_cbs: row?.reducao_cbs != null ? String(row.reducao_cbs) : '', reducao_ibs: row?.reducao_ibs != null ? String(row.reducao_ibs) : '', data_inicio: row?.data_inicio ?? '', ativo: row?.ativo ?? true, };
  ```
- **valoresDoPayload(p: RegimePayload)** — `src/components/tributario/regime-tributario/regimeTributario.helpers.ts`
  ```
  return { regime: regimeCanonico(p.regime_nome) ?? '', reducao_cbs: p.reducao_cbs != null ? String(p.reducao_cbs) : '', reducao_ibs: p.reducao_ibs != null ? String(p.reducao_ibs) : '', data_inicio: p.data_inicio, ativo: p.ativo, };
  ```
- **gerarRelatorioAnualPDF(p: RelatorioAnualPayload)** — `src/components/tributario/relatorios/RelatorioAnualTributarioPDF.ts`
  ```
  const { jsPDF, autoTable } = await carregarJsPDF(); const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const w = doc.internal.pageSize.getWidth(); // ============= CAPA ============= doc.setFillColor(30, 41, 59); doc.rect(0, 0, w, 90, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(28); doc.text('Relatório Anual Tributário', 15, 45); doc.setFontSize(14); doc.text(`Exercício ${p.ano}`, 15, 58); doc.setFontSize(10); doc.text('CBS · IBS · Imposto Seletivo · Residuais', 15, 70); doc.setText …
  ```
- **formatarValorCampo(valor: ValorCampo)** — `src/components/tributario/simulacoes-historico/formatacao.ts`
  ```
  if (valor === null) return '—'; return typeof valor === 'number' ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) : valor;
  ```
- **generateId()** — `src/components/ui/file-upload.tsx`
  ```
  Math.random().toString(36).substring(2, 9);
  ```
- **RankBadge({ rank, size = 'md', label, value, showIcon = true, showTrend, animate = true, className, }: RankBadgeProps)** — `src/components/ui/rank-badge.tsx`
  ```
  const config = rankConfig[rank]; const sizeStyles = sizeConfig[size]; const Icon = config.icon; const TrendIcon = showTrend === 'up' ? TrendingUp : showTrend === 'down' ? TrendingDown : Minus; const content = ( <span className={cn( 'inline-flex items-center rounded-lg font-semibold transition-all duration-200', sizeStyles.container, config.className, animate && rank === 'gold' && 'hover:animate-wiggle', className )} > {showIcon && <Icon className={cn(sizeStyles.icon, 'shrink-0')} />} <span>{labe …
  ```
- **RankLegend({ className }: RankLegendProps)** — `src/components/ui/rank-badge.tsx`
  ```
  return ( <div className={cn('flex flex-wrap items-center gap-2', className)}> <RankBadge rank="gold" size="sm" animate={false} /> <RankBadge rank="silver" size="sm" animate={false} /> <RankBadge rank="bronze" size="sm" animate={false} /> </div> );
  ```
- **runValidationRoadmap()** — `src/components/ui/ux-validator.tsx`
  ```
  setIsProcessing(true); toast.info('Iniciando regressão visual automática multi-breakpoint...'); const iframe = document.createElement('iframe'); iframe.style.position = 'fixed'; iframe.style.top = '-10000px'; iframe.style.left = '-10000px'; iframe.style.border = 'none'; document.body.appendChild(iframe); const breakpoints = [ { name: 'desktop', width: 1440, height: 1080 }, { name: 'tablet', width: 768, height: 1024 }, { name: 'mobile', width: 375, height: 812 }, ]; const captureRoute = (path: st …
  ```
- **aplicar()** — `src/contexts/EmpresaScopeContext.tsx`
  ```
  trocaDoUsuarioRef.current = true; aplicarEstado();
  ```
- **gerarId()** — `src/contexts/jobs-core.ts`
  ```
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') { return crypto.randomUUID(); } return `job-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  ```
- **validateAnomaliaPreferencesPatch(patch: AnomaliaPreferencesPatch)** — `src/hooks/anomaliaPreferencesValidation.ts`
  ```
  const issues: ValidationIssue[] = []; if (patch.toast_duracao_segundos !== undefined) { const d = patch.toast_duracao_segundos; if (!Number.isFinite(d) || !Number.isInteger(d)) { issues.push({ code: 'DURACAO_NAO_INTEIRA', field: 'toast_duracao_segundos', message: 'A duração do toast deve ser um número inteiro de segundos.', }); } else if (d < TOAST_DURACAO_MIN || d > TOAST_DURACAO_MAX) { issues.push({ code: 'DURACAO_FORA_DO_RANGE', field: 'toast_duracao_segundos', message: `A duração do toast de …
  ```
- **assertValidAnomaliaPreferencesPatch(patch: AnomaliaPreferencesPatch)** — `src/hooks/anomaliaPreferencesValidation.ts`
  ```
  const result = validateAnomaliaPreferencesPatch(patch); if (!result.ok) { const msg = result.issues.map((i) => i.message).join(' '); throw new Error(msg); }
  ```
- **checkShouldDispatch(input: DedupCheckInput)** — `src/hooks/savedFilterDedup.ts`
  ```
  // Defesa de permissão: rejeita silenciosamente se a assinatura não for do // usuário logado. Cobre o gap entre revogação no banco // (fn_revoke_orphan_saved_filter_subscriptions) e próxima sincronização do // cliente. if ( input.subscriptionUserId && input.currentUserId && input.subscriptionUserId !== input.currentUserId ) { return { shouldDispatch: false, reason: 'permission_revoked' }; } if (input.seen.has(input.rowId)) { return { shouldDispatch: false, reason: 'duplicate_in_session' }; } con …
  ```
- **validateSharing(input: SharingValidationInput)** — `src/hooks/savedFiltersValidation.ts`
  ```
  // Caso 1: usuário desligou o compartilhamento — sempre válido, // forçamos a limpeza dos campos derivados. if (!input.isShared) { return { isShared: false, sharedWithRoles: [], empresaId: null, }; } if (!input.empresaId) { throw new SavedFilterSharingError( 'Selecione uma empresa atual para compartilhar o filtro.', 'EMPRESA_REQUIRED' ); } const requested = normalizeRoles(input.sharedWithRoles); // Lista vazia = "todos do tenant"; é permitido por design, // mas se o tenant não tem nenhum papel a …
  ```
- **lancarParcelaNoCaixa(params: { parcelaId: string; contasIds: string[]; valorPago: number; data: string; observacoes: string; })** — `src/hooks/useAcordosParcelamento.caixa.ts`
  ```
  const refOrigem = `acordo:parcela:${params.parcelaId}`; const lancadas = await mustSucceed( supabase .from('movimentacoes') .select('conta_receber_id, valor') .eq('ref_origem', refOrigem) .is('deleted_at', null), 'conferir o que já foi lançado desta parcela' ); const restanteCents = valueToCents(params.valorPago) - lancadas.reduce((s, m) => s + valueToCents(m.valor), 0); if (restanteCents === 0 && lancadas.length > 0) return; const contas = await mustSucceed( supabase .from('contas_receber') .se …
  ```
- **simularParcelamento(params: { valorOriginal: number; descontoPercentual?: number; jurosPercentual?: number; numeroParcelas: number; })** — `src/hooks/useAcordosParcelamento.helpers.ts`
  ```
  const desconto = params.valorOriginal * ((params.descontoPercentual || 0) / 100); const valorComDesconto = params.valorOriginal - desconto; const juros = valorComDesconto * ((params.jurosPercentual || 0) / 100); const valorTotal = valorComDesconto + juros; const valorParcela = Math.ceil((valorTotal / params.numeroParcelas) * 100) / 100; return { valorOriginal: params.valorOriginal, desconto, juros, valorTotal, valorParcela, numeroParcelas: params.numeroParcelas, };
  ```
- **buscarParcelas(acordoId: string)** — `src/hooks/useAcordosParcelamento.ts`
  ```
  const { data, error } = await supabase .from('parcelas_acordo') .select('*') .eq('acordo_id', acordoId) .order('numero_parcela'); if (error) throw error; return data as ParcelaAcordo[];
  ```
- **parcela(s)** — `src/hooks/useAcordosParcelamento.ts`
  ```
  numero_parcela: number; valor: number; data_vencimento: string; status: string;
  ```
- **gerarAlertasAutomaticos()** — `src/hooks/useAlertas.ts`
  ```
  const hoje = todayISOLocal(); const emTresDias = toISOLocal(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)); // Buscar contas a pagar próximas do vencimento const { data: contasPagar, error: erroContasPagar } = await supabase .from('contas_pagar') .select('id, descricao, valor, data_vencimento, fornecedor_nome') .lte('data_vencimento', emTresDias) .gte('data_vencimento', hoje) .eq('status', 'pendente'); if (erroContasPagar) throw erroContasPagar; // Buscar contas a receber vencidas const { data: …
  ```
- **invalidar()** — `src/hooks/useAnalisesCredito.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['analises-credito'] });
  ```
- **shouldNotify(prefs: AnomaliaPreferences | null | undefined, anomalia: { severidade?: string | null; centro_custo_id?: string | null; )** — `src/hooks/useAnomaliaPreferences.ts`
  ```
  if (!prefs) return true; if (!prefs.toast_enabled) return false; if (prefs.silenciar_ate && new Date(prefs.silenciar_ate) > new Date()) return false; const sev = (anomalia.severidade ?? 'baixa') as Severidade; // Lista explícita de severidades ativas é a fonte da verdade if ( prefs.toast_severidades_ativas && prefs.toast_severidades_ativas.length > 0 && !prefs.toast_severidades_ativas.includes(sev) ) { return false; } if ( anomalia.centro_custo_id && prefs.centros_custo_silenciados.includes(anom …
  ```
- **validarEmissaoBoletoConfirmada(resposta: unknown)** — `src/hooks/useBoletos.helpers.ts`
  ```
  if (!resposta || typeof resposta !== 'object') { throw new Error('ASAAS não retornou confirmação da emissão.'); } const dados = resposta as Record<string, unknown>; const id = dados.id; const linhaDigitavel = dados.identificationField; const codigoBarras = dados.barCode; if (typeof id !== 'string' || id.trim() === '') { const mensagem = typeof dados.error === 'string' && dados.error.trim() ? dados.error : 'ASAAS não retornou identificador'; throw new Error(mensagem); } if ( typeof linhaDigitavel …
  ```
- **invalidarBoletos()** — `src/hooks/useBoletos.ts`
  ```
  invalidarContaReceber(queryClient); queryClient.invalidateQueries({ queryKey: ['boletos'] });
  ```
- **invalidar()** — `src/hooks/useCatalogoCclasstrib.ts`
  ```
  ultimoVencimentoInvalidado.current = assinatura; void queryClient.invalidateQueries({ queryKey: [CHAVE_CLASSIFICACAO_TRIBUTARIA] });
  ```
- **calcularLucroReal(params: ParametrosSimulacao)** — `src/hooks/useComparativoRegimes.ts`
  ```
  const aliquotas = ALIQUOTAS_TRANSICAO.find((a) => a.ano === params.ano) || ALIQUOTAS_TRANSICAO[0]; // Base de cálculo do IRPJ/CSLL = Lucro Contábil const lucroContabil = params.faturamentoAnual - params.despesasOperacionais - params.folhaPagamento; const baseCalculoIR = Math.max(0, lucroContabil); // IRPJ: 15% + adicional 10% sobre excedente de R$ 240.000/ano const irpjNormal = baseCalculoIR * 0.15; const irpjAdicional = Math.max(0, baseCalculoIR - 240000) * 0.1; const irpj = irpjNormal + irpjAd …
  ```
- **calcularLucroPresumido(params: ParametrosSimulacao)** — `src/hooks/useComparativoRegimes.ts`
  ```
  const aliquotas = ALIQUOTAS_TRANSICAO.find((a) => a.ano === params.ano) || ALIQUOTAS_TRANSICAO[0]; // Presunção de lucro: 8% comércio/indústria, 32% serviços const faturamentoMercadorias = params.faturamentoAnual * (1 - params.percentualServicos / 100); const faturamentoServicos = params.faturamentoAnual * (params.percentualServicos / 100); const basePresumidaMerc = faturamentoMercadorias * 0.08; const basePresumidaServ = faturamentoServicos * 0.32; const baseCalculoIR = basePresumidaMerc + base …
  ```
- **calcularSimplesNacional(params: ParametrosSimulacao)** — `src/hooks/useComparativoRegimes.ts`
  ```
  if (params.faturamentoAnual > 4800000) { return { regime: 'simples_nacional', nome: 'Simples Nacional', irpj: 0, csll: 0, pis: 0, cofins: 0, cbs: 0, ibs: 0, icms: 0, iss: 0, creditosRecuperaveis: 0, totalTributos: 0, cargaEfetiva: 0, baseCalculoIR: 0, observacoes: ['NÃO ELEGÍVEL - Faturamento acima de R$ 4,8 milhões'], }; } const anexo = params.atividadePrincipal === 'servicos' ? SIMPLES_ANEXO_III : SIMPLES_ANEXO_I; const faixaAtual = anexo.find((f) => params.faturamentoAnual <= f.ate) || anexo[ …
  ```
- **calcularPrioridadeAprovacao(conta: ContaPagarType)** — `src/hooks/useContasPagarLogic.calculos.ts`
  ```
  const precisaAprovacao = requerAprovacao(conta); const temSolicitacaoPendente = aprovacaoStatusMap.get(conta.id) === 'pendente'; const naoAprovado = !conta.aprovado_por && precisaAprovacao; const pendente = (temSolicitacaoPendente || (naoAprovado && !aprovacaoStatusMap.has(conta.id))) && conta.status !== 'pago' && conta.status !== 'cancelado'; if (!pendente) return 999; const dataVenc = parseDateOnly(conta.data_vencimento); const hoje = new Date(); hoje.setHours(0, 0, 0, 0); dataVenc.setHours(0, …
  ```
- **calcularStatusAprovacao(conta: ContaAprovacao, aprovacaoStatusMap: AprovacaoStatusMap, requerAprovacao: RequerAprovacao)** — `src/hooks/useContasPagarLogic.calculos.ts`
  ```
  const precisaAprovacao = requerAprovacao(conta); const aprovacaoStatus = aprovacaoStatusMap.get(conta.id); // Mesma precedência do diálogo: a solicitação mais recente decide — // pendente/rejeitada revoga uma aprovação antiga gravada na conta; // sem solicitação, vale o estado legado de aprovado_por. const estaAprovado = aprovacaoStatus ? aprovacaoStatus === 'aprovado' : !!conta.aprovado_por; const temSolicitacaoPendente = aprovacaoStatus === 'pendente'; const foiRejeitado = aprovacaoStatus === …
  ```
- **calcularKpisContasReceber(allContas: ContaReceberKpi[])** — `src/hooks/useContasReceberLogic.calculos.ts`
  ```
  const today = new Date(); today.setHours(0, 0, 0, 0); const endOfWeek = addDays(today, 7); const startOfPrevMonth = startOfMonth(subMonths(today, 1)); const endOfPrevMonth = endOfMonth(subMonths(today, 1)); const totalReceber = allContas.reduce( (sum, c) => c.status !== 'pago' && c.status !== 'recebido' && c.status !== 'cancelado' ? sum + (c.valor ?? 0) - (c.valor_recebido || 0) : sum, 0 ); const totalVencido = allContas .filter((c) => c.status === 'vencido') .reduce((sum, c) => sum + (c.valor ? …
  ```
- **formatCurrency(value: number)** — `src/hooks/useExpertContext.ts`
  ```
  
  ```
- **saldoReceber(c: { valor: number; valor_recebido?: number | null })** — `src/hooks/useFluxoCaixa.ts`
  ```
  
  ```
- **saldoPagar(c: { valor: number; valor_pago?: number | null })** — `src/hooks/useFluxoCaixa.ts`
  ```
  
  ```
- **invalidar()** — `src/hooks/useGeoBlocks.ts`
  ```
  queryClient.invalidateQueries({ queryKey: GEO_BLOCKS_KEY });
  ```
- **calcularPeriodoApuracao(tipo: 'trimestral' | 'anual' | 'estimativa', ano: number, trimestre?: number, mes?: number)** — `src/hooks/useIRPJCSLL.ts`
  ```
  periodo_inicio: string; periodo_fim: string
  ```
- **calcularEconomia(baseCalculo: number)** — `src/hooks/useIncentivosFiscais.ts`
  ```
  if (!incentivos) return 0; const incentivosAtivos = incentivos.filter((i) => i.ativo); let economiaTotal = 0; incentivosAtivos.forEach((incentivo) => { let economia = baseCalculo * (incentivo.limite_percentual / 100); if (incentivo.limite_valor && economia > incentivo.limite_valor) { economia = incentivo.limite_valor; } economiaTotal += economia; }); return economiaTotal;
  ```
- **invalidar()** — `src/hooks/useIpWhitelist.ts`
  ```
  queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  ```
- **invalidar()** — `src/hooks/useN8nWorkflowConfigs.ts`
  ```
  queryClient.invalidateQueries({ queryKey: CHAVE });
  ```
- **invalidar()** — `src/hooks/usePasskeys.ts`
  ```
  queryClient.invalidateQueries({ queryKey: chave });
  ```
- **calcularValorAtualizado(valorOriginal: number, dataOrigem: Date)** — `src/hooks/usePerDcomp.ts`
  ```
  const mesesDecorridos = Math.floor( (new Date().getTime() - dataOrigem.getTime()) / (1000 * 60 * 60 * 24 * 30) ); // Aproximação da SELIC mensal (0.9% ao mês) const taxaMensal = 0.009; const fatorCorrecao = Math.pow(1 + taxaMensal, mesesDecorridos); return valorOriginal * fatorCorrecao;
  ```
- **invalidar()** — `src/hooks/useProdutoCclasstribPadrao.ts`
  ```
  queryClient.invalidateQueries({ queryKey: CHAVE_PADRAO_CCLASSTRIB });
  ```
- **invalidate()** — `src/hooks/useRefetchAnomaliasOnFocus.ts`
  ```
  qc.invalidateQueries({ queryKey: ['anomalias-detectadas'] }); qc.invalidateQueries({ queryKey: ['anomalias-criticas-count'] }); if (anomaliaId) { qc.invalidateQueries({ queryKey: ['anomalia-detalhe', anomaliaId] }); }
  ```
- **aplicarRegras(descricaoExtrato: string)** — `src/hooks/useRegrasConciliacao.ts`
  ```
  const { data: regras, error: erroBusca } = await supabase .from('regras_conciliacao') .select('*') .eq('ativo', true) .order('vezes_aplicada', { ascending: false }); if (erroBusca) throw erroBusca; if (!regras?.length) return null; const descNorm = descricaoExtrato.toLowerCase(); for (const regra of regras) { if (regra.padrao_descricao && descNorm.includes(regra.padrao_descricao)) { // Increment usage const { error } = await supabase .from('regras_conciliacao') .update({ vezes_aplicada: (regra.v …
  ```
- **gerarPDF()** — `src/hooks/useRelatorioAnual.ts`
  ```
  try { const data = query.data; if (!data) { toast.error('Dados do relatório ainda não disponíveis'); return; } const doc = await gerarRelatorioAnualPDF(data); const filename = `relatorio-anual-tributario-${ano}-${data.empresa.razao_social.replace(/\s+/g, '_')}.pdf`; doc.save(filename); toast.success('Relatório anual gerado com sucesso! 🎉'); } catch (e) { toast.error(e instanceof Error ? e.message : 'Falha ao gerar PDF'); }
  ```
- **calcularProximoEnvio(frequencia: string, hora: string, diaSemana: number | null | undefined, diaMes: number | null | undefined)** — `src/hooks/useRelatoriosAgendados.ts`
  ```
  const agora = new Date(); const [horas, minutos] = hora.split(':').map(Number); const proximo = new Date(agora); proximo.setHours(horas, minutos, 0, 0); if (proximo <= agora) { switch (frequencia) { case 'diario': proximo.setDate(proximo.getDate() + 1); break; case 'semanal': proximo.setDate(proximo.getDate() + 7); break; case 'mensal': proximo.setMonth(proximo.getMonth() + 1); break; } } if (frequencia === 'semanal' && diaSemana !== null && diaSemana !== undefined) { const diaAtual = proximo.ge …
  ```
- **calcularRetencao(valorBase: number, tipoRetencao: TipoRetencao, dataFatoGerador: string, aliquotaCustom?: number)** — `src/hooks/useRetencoesFonte.ts`
  ```
  const aliquota = aliquotaCustom ?? aliquotaRetencao(tipoRetencao, dataFatoGerador); return { aliquota, valorRetido: valorBase * aliquota, };
  ```
- **generateToken()** — `src/hooks/useScimTokens.ts`
  ```
  const bytes = crypto.getRandomValues(new Uint8Array(32)); return ( 'scim_' + btoa(String.fromCharCode(...bytes)) .replace(/\+/g, '-') .replace(/\//g, '_') .replace(/=+$/, '') );
  ```
- **calcularScore(historico: DadosHistorico)** — `src/hooks/useScoringClientes.ts`
  ```
  score: number; fatores: FatorScore[]; classificacao: 'A' | 'B' | 'C' | 'D' | 'E'; risco: 'baixo' | 'medio' | 'alto' | 'critico';
  ```
- **calcularTendencia(contas: ContaReceberScoring[])** — `src/hooks/useScoringClientes.ts`
  ```
  const tresMesesAtras = subMonths(new Date(), 3); const contasRecentes = contas.filter((c) => new Date(c.created_at) >= tresMesesAtras); const contasAntigas = contas.filter((c) => new Date(c.created_at) < tresMesesAtras); if (contasRecentes.length < 2 || contasAntigas.length < 2) return 'estavel'; const taxaRecente = contasRecentes.filter((c) => c.status === 'pago').length / contasRecentes.length; const taxaAntiga = contasAntigas.filter((c) => c.status === 'pago').length / contasAntigas.length; c …
  ```
- **aplicarFiltros(q: QueryBuilder, tipo: TrilhaTipo, f: TrilhaFiltros)** — `src/hooks/useTrilhaAuditoria.ts`
  ```
  const cfg = TABELA_POR_TIPO[tipo]; if (f.inicio) q = q.gte(cfg.dateCol, `${f.inicio}T00:00:00`); if (f.fim) q = q.lte(cfg.dateCol, `${f.fim}T23:59:59`); if (f.acao && f.acao !== 'todas') { if (tipo === 'financeira') q = q.eq('operacao', f.acao); else if (tipo === 'tributaria') q = q.eq('acao', f.acao); else if (tipo === 'sistema') q = q.eq('action', f.acao); } if (f.usuario && cfg.userCol) { q = q.eq(cfg.userCol, f.usuario); } if (f.busca) { // Texto livre vai escapado (E-053): `,` `.` `(` `)` d …
  ```
- **generateChallenge()** — `src/hooks/useWebAuthn.ts`
  ```
  const array = new Uint8Array(32); crypto.getRandomValues(array); return btoa(String.fromCharCode(...array));
  ```
- **atualizarScoreCliente(clienteId: string, novoScore: number, queryClient: ReturnType<typeof useQueryClient>)** — `src/hooks/expert-actions/financial-actions.ts`
  ```
  const { data: cliente, error: findError } = await supabase .from('clientes') .select('razao_social, score') .eq('id', clienteId) .maybeSingle(); if (findError || !cliente) { return { success: false, message: `Cliente ${clienteId} não encontrado no banco local.` }; } const scoreAnterior = cliente.score || 0; const { error } = await supabase .from('clientes') .update({ score: novoScore }) .eq('id', clienteId); if (error) throw error; queryClient.invalidateQueries({ queryKey: ['clientes'] }); toast …
  ```
- **gerarBoleto(_contaId: string)** — `src/hooks/expert-actions/financial-actions.ts`
  ```
  return { success: false, message: BOLETO_EXPERT_INDISPONIVEL };
  ```
- **consultarSaldos()** — `src/hooks/expert-actions/query-actions.ts`
  ```
  const { data, error } = await supabase .from('contas_bancarias') .select('banco, agencia, conta, saldo_atual, saldo_disponivel, tipo_conta') .eq('ativo', true) .order('saldo_atual', { ascending: false }); if (error) throw error; if (!data || data.length === 0) return { success: false, message: 'Nenhuma conta bancária encontrada.' }; const saldoTotal = data.reduce((sum, c) => sum + Number(c.saldo_atual), 0); const saldoDisponivel = data.reduce((sum, c) => sum + Number(c.saldo_disponivel), 0); let …
  ```
- **gerarRelatorio(tipo: string)** — `src/hooks/expert-actions/report-actions.ts`
  ```
  switch (tipo) { case 'fluxo_caixa': { const { data: contasPagar, error: erroContasPagar } = await supabase .from('contas_pagar') .select('data_vencimento, valor, status') // 'vencido' incluido, igual ao lado de contas_receber logo abaixo. .in('status', ['pendente', 'vencido']) .order('data_vencimento'); if (erroContasPagar) throw erroContasPagar; const { data: contasReceber, error: erroContasReceber } = await supabase .from('contas_receber') .select('data_vencimento, valor, status') .in('status' …
  ```
- **validarCondicao(texto: string)** — `src/hooks/financial/useRiskRules.ts`
  ```
  ok: true; valor: NonNullable<Json>
  ```
- **computeDiff(before: Record<string, unknown> | null | undefined, after: Record<string, unknown> | null | undefined)** — `src/lib/audit-diff.ts`
  ```
  const a = before ?? {}; const b = after ?? {}; const keys = new Set([...Object.keys(a), ...Object.keys(b)]); const result: DiffResult = { added: [], removed: [], changed: [], unchanged: [] }; for (const key of keys) { const inA = key in a; const inB = key in b; const va = a[key]; const vb = b[key]; if (inA && !inB) { result.removed.push({ key, before: va, after: undefined, kind: 'removed' }); } else if (!inA && inB) { result.added.push({ key, before: undefined, after: vb, kind: 'added' }); } els …
  ```
- **calculaModulo10(bloco: string)** — `src/lib/barcode-parser.ts`
  ```
  let soma = 0; let peso = 2; for (let i = bloco.length - 1; i >= 0; i--) { let resultado = parseInt(bloco[i]) * peso; if (resultado > 9) { resultado = Math.floor(resultado / 10) + (resultado % 10); } soma += resultado; peso = peso === 2 ? 1 : 2; } const resto = soma % 10; return resto === 0 ? 0 : 10 - resto;
  ```
- **calculaModulo11(bloco: string)** — `src/lib/barcode-parser.ts`
  ```
  let soma = 0; let peso = 2; for (let i = bloco.length - 1; i >= 0; i--) { soma += parseInt(bloco[i]) * peso; peso = peso === 9 ? 2 : peso + 1; } const resto = soma % 11; if (resto === 0 || resto === 1 || resto === 10) return 1; return 11 - resto;
  ```
- **calculaModulo11Convenio(bloco: string)** — `src/lib/barcode-parser.ts`
  ```
  let soma = 0; let peso = 2; for (let i = bloco.length - 1; i >= 0; i--) { soma += parseInt(bloco[i]) * peso; peso = peso === 9 ? 2 : peso + 1; } const resto = soma % 11; return resto === 0 || resto === 1 ? 0 : 11 - resto;
  ```
- **validarCodigoBarras(codigo: string)** — `src/lib/barcode-parser.ts`
  ```
  const limpo = limparCodigo(codigo); return limpo.length === 44 || limpo.length === 47 || limpo.length === 48;
  ```
- **gerarProjecaoCenario(dadosBase: ProjecaoDiaria[], cenario: CenarioTipo, saldoInicial: number, opcoes: OpcoesProjecao = {})** — `src/lib/cashflow-scenarios.ts`
  ```
  const config = CENARIOS_CONFIG[cenario]; let saldoAcumulado = saldoInicial; return dadosBase.map((dia) => { // Aplicar multiplicadores e o fator de atraso DETERMINISTICO do dia const receitasAjustadas = dia.receitas * config.multiplicadorReceitas * (1 - config.probabilidadeAtraso * fatorAtrasoDeterministico(dia.data, cenario, opcoes.semente)); const despesasAjustadas = dia.despesas * config.multiplicadorDespesas; saldoAcumulado = saldoAcumulado + receitasAjustadas - despesasAjustadas; return { d …
  ```
- **gerarTodasProjecoes(dadosBase: ProjecaoDiaria[], saldoInicial: number, opcoes: OpcoesProjecao = {})** — `src/lib/cashflow-scenarios.ts`
  ```
  return { otimista: gerarProjecaoCenario(dadosBase, 'otimista', saldoInicial, opcoes), realista: gerarProjecaoCenario(dadosBase, 'realista', saldoInicial, opcoes), pessimista: gerarProjecaoCenario(dadosBase, 'pessimista', saldoInicial, opcoes), };
  ```
- **validarFormatoCFC(codigo: string | null | undefined)** — `src/lib/cfc-validator.ts`
  ```
  if (!codigo) return false; return REGEX_CFC.test(codigo.trim());
  ```
- **validarPrefixoNatureza(codigo: string | null | undefined, natureza: NaturezaConta | null | undefined)** — `src/lib/cfc-validator.ts`
  ```
  const atual = (codigo || '').trim().charAt(0) || ''; const key = (natureza || '').toLowerCase(); const esperado = PREFIXO_POR_NATUREZA[key] || []; if (esperado.length === 0) { // Natureza desconhecida: não conseguimos validar — considera OK para não gerar ruído. return { ok: true, esperado: [], atual }; } return { ok: esperado.includes(atual), esperado, atual };
  ```
- **validarHierarquiaCFC(codigo: string | null | undefined, nivelDeclarado: number | null | undefined)** — `src/lib/cfc-validator.ts`
  ```
  if (!codigo) return false; const nivel = codigo.trim().split('.').length; if (!nivelDeclarado) return true; return nivel === nivelDeclarado;
  ```
- **calculateCollectionStage(dueDate: string, status: string)** — `src/lib/collection-engine.ts`
  ```
  if (status === 'pago' || status === 'cancelado') return null; // Guard defensivo: dados do banco podem trazer null/vazio (defensive coding) if (!dueDate || typeof dueDate !== 'string') return null; const today = new Date(); today.setHours(0, 0, 0, 0); // dueDate e date-only ('YYYY-MM-DD'): parsear como LOCAL para evitar // off-by-one em fusos negativos (UTC midnight -> dia anterior em BRT) const partes = dueDate.slice(0, 10).split('-').map(Number); if (partes.length !== 3 || partes.some((n) => N …
  ```
- **calculateDynamicScore(history: { days_overdue: number }[])** — `src/lib/collection-engine.ts`
  ```
  if (history.length === 0) return 600; // Base score const avgDelay = history.reduce((sum, h) => sum + Math.max(0, h.days_overdue), 0) / history.length; const punctualityRate = history.filter((h) => h.days_overdue <= 0).length / history.length; let score = 600; score += punctualityRate * 400; // Up to 400 points for punctuality score -= avgDelay * 10; // Deduct for average delay return Math.min(1000, Math.max(0, Math.round(score)));
  ```
- **aplicarConciliacoesAutomaticas(params: { transacoes: TransacaoOFX[]; matches: Map<string, MatchSugestao[]>; config: ConfigConciliacaoConta; novasTransa)** — `src/lib/conciliacao-page-helpers.ts`
  ```
  Promise<unknown> };
  ```
- **calcularDivergenciasConciliacao({ competencia, aliquotas, operacoes, apuracao, creditos, agora = ()** — `src/lib/conciliacao-tributaria.ts`
  ```
  new Date(),
  ```
- **generateId(prefix?: string)** — `src/lib/correlation-id.ts`
  ```
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; return prefix ? `${prefix}:${rnd}` : rnd;
  ```
- **formatCurrency(value: number, currency: CurrencyCode = 'BRL', options: { showSymbol?: boolean; showCode?: boolean; compact?: boolean; })** — `src/lib/currency.ts`
  ```
  const { showSymbol = true, showCode = false, compact = false } = options; const info = currencies[currency]; if (compact && Math.abs(value) >= 1000) { return formatCompactCurrency(value, currency, showSymbol); } const absoluteValue = Math.abs(value); const isNegative = value < 0; const parts = absoluteValue.toFixed(info.decimalPlaces).split('.'); const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, info.thousandSeparator); const decimalPart = parts[1] || ''; let formatted = integerPart; …
  ```
- **calculatePercentage(value: number, percentage: number)** — `src/lib/currency.ts`
  ```
  return (value * percentage) / 100;
  ```
- **calculateDiscount(originalPrice: number, discountPercentage: number)** — `src/lib/currency.ts`
  ```
  discountAmount: number; finalPrice: number
  ```
- **calculateTax(value: number, taxPercentage: number, included: boolean = false)** — `src/lib/currency.ts`
  ```
  taxAmount: number; baseValue: number; total: number
  ```
- **calculateInstallments(totalValue: number, installments: number, interestRate: number = 0)** — `src/lib/currency.ts`
  ```
  installmentValue: number; totalWithInterest: number; interestAmount: number; installmentDetails: Array<{ number: number; value: number; balance: number }>;
  ```
- **installmentDetail(s)** — `src/lib/currency.ts`
  ```
  number: number; value: number; balance: number
  ```
- **roundCurrency(value: number, currency: CurrencyCode = 'BRL')** — `src/lib/currency.ts`
  ```
  const info = currencies[currency]; const multiplier = Math.pow(10, info.decimalPlaces); return Math.round(value * multiplier) / multiplier;
  ```
- **isValidCurrencyAmount(value: unknown)** — `src/lib/currency.ts`
  ```
  if (typeof value !== 'number') return false; if (Number.isNaN(value)) return false; if (!Number.isFinite(value)) return false; return true;
  ```
- **formatCurrencyRange(min: number, max: number, currency: CurrencyCode = 'BRL')** — `src/lib/currency.ts`
  ```
  const info = currencies[currency]; const formattedMin = formatCurrency(min, currency, { showSymbol: false }); const formattedMax = formatCurrency(max, currency, { showSymbol: false }); return `${info.symbol} ${formattedMin} - ${formattedMax}`;
  ```
- **dataValida(valor: string)** — `src/lib/custom-field-values.ts`
  ```
  const m = DATA_ISO.exec(valor); if (!m) return false; const [, ano, mes, dia] = m; const d = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia))); return ( d.getUTCFullYear() === Number(ano) && d.getUTCMonth() === Number(mes) - 1 && d.getUTCDate() === Number(dia) );
  ```
- **validarValorCampo(def: CustomFieldDefinition, bruto: string)** — `src/lib/custom-field-values.ts`
  ```
  const valor = (bruto ?? '').trim(); if (valor === '') { if (def.required) return { ok: false, message: 'Campo obrigatório' }; return { ok: true, value: null }; } const r = schemaDoTipo(def).safeParse(valor); if (!r.success) return { ok: false, message: r.error.issues[0]?.message ?? 'Valor inválido' }; return { ok: true, value: r.data };
  ```
- **validarValoresCampos(defs: CustomFieldDefinition[], rascunho: Record<string, string>)** — `src/lib/custom-field-values.ts`
  ```
  erros: Record<string, string>; valores: Record<string, string | null>
  ```
- **formatCurrency(value: number | null | undefined)** — `src/lib/formatters.ts`
  ```
  if (value == null || isNaN(value)) return 'R$ 0,00'; return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', }).format(value);
  ```
- **formatCurrencyCompact(value: number | null | undefined)** — `src/lib/formatters.ts`
  ```
  const v = value ?? 0; const abs = Math.abs(v); const sign = v < 0 ? '-' : ''; if (abs >= 1_000_000_000) { return `${sign}R$ ${(abs / 1_000_000_000).toFixed(1)}B`; } if (abs >= 1_000_000) { return `${sign}R$ ${(abs / 1_000_000).toFixed(1)}M`; } if (abs >= 1_000) { return `${sign}R$ ${(abs / 1_000).toFixed(1)}K`; } return formatCurrency(v);
  ```
- **calculateOverdueDays(date: Date | string)** — `src/lib/formatters.ts`
  ```
  const d = toLocalDate(date); const today = new Date(); today.setHours(0, 0, 0, 0); d.setHours(0, 0, 0, 0); const diff = today.getTime() - d.getTime(); return Math.floor(diff / (1000 * 60 * 60 * 24));
  ```
- **shouldLog(level: LogLevel)** — `src/lib/logger.ts`
  ```
  const levels: LogLevel[] = ['debug', 'info', 'warn', 'error']; return levels.indexOf(level) >= levels.indexOf(this.level);
  ```
- **validarMagicBytes(file: File, extensoesAceitas?: string[])** — `src/lib/magic-bytes.ts`
  ```
  // FileReader: único leitor que funciona igual no browser e no jsdom dos testes. const head = await new Promise<Uint8Array>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer)); r.onerror = () => reject(r.error); // 32 KiB: entradas iniciais do zip (Content_Types, mimetype e os // primeiros diretórios) precisam caber na janela lida para validar // a estrutura de pacotes de escritório. r.readAsArrayBuffer(file.slice(0, 32768)); }); c …
  ```
- **applyCnpjMask(value: string)** — `src/lib/masks.ts`
  ```
  const alnum = value .toUpperCase() .replace(/[^0-9A-Z]/g, '') .substring(0, 14); return alnum .replace(/([0-9A-Z]{2})([0-9A-Z])/, '$1.$2') .replace(/([0-9A-Z]{3})([0-9A-Z])/, '$1.$2') .replace(/([0-9A-Z]{3})([0-9A-Z])/, '$1/$2') .replace(/([0-9A-Z]{4})([0-9A-Z]{1,2})$/, '$1-$2');
  ```
- **applyPhoneMask(value: string)** — `src/lib/masks.ts`
  ```
  return maskPhone(value);
  ```
- **applyCepMask(value: string)** — `src/lib/masks.ts`
  ```
  const digits = value.replace(/\D/g, '').substring(0, 8); return digits.replace(/(\d{5})(\d{1,3})$/, '$1-$2');
  ```
- **validateCPF(cpf: string)** — `src/lib/masks.ts`
  ```
  const digits = cpf.replace(/\D/g, ''); if (digits.length !== 11) return false; // Check for known invalid patterns if (/^(\d)\1{10}$/.test(digits)) return false; // Validate first check digit let sum = 0; for (let i = 0; i < 9; i++) { sum += parseInt(digits[i]) * (10 - i); } let remainder = (sum * 10) % 11; if (remainder === 10 || remainder === 11) remainder = 0; if (remainder !== parseInt(digits[9])) return false; // Validate second check digit sum = 0; for (let i = 0; i < 10; i++) { sum += par …
  ```
- **validateCNPJ(cnpj: string)** — `src/lib/masks.ts`
  ```
  const alnum = cnpj.toUpperCase().replace(/[^0-9A-Z]/g, ''); if (alnum.length !== 14) return false; // Check for known invalid patterns if (/^(.)\1{13}$/.test(alnum)) return false; // Valor de cada caractere = ASCII - 48 (dígito mantém valor, A=17...Z=42) const charValue = (c: string) => c.charCodeAt(0) - 48; // Validate first check digit const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let sum = 0; for (let i = 0; i < 12; i++) { sum += charValue(alnum[i]) * weights1[i]; } let remainder = s …
  ```
- **validateCnpjCpf(value: string)** — `src/lib/masks.ts`
  ```
  valid: boolean; type: 'cpf' | 'cnpj' | null; message?: string;
  ```
- **calcularAtingimento(realizado: number, valorMeta: number)** — `src/lib/metas-realizado.ts`
  ```
  const meta = Number(valorMeta); if (!Number.isFinite(meta) || meta <= 0) return 0; const pct = (realizado / meta) * 100; if (!Number.isFinite(pct)) return 0; return Math.round(Math.max(0, pct) * 10) / 10;
  ```
- **taxaErro(total: number, falhas: number)** — `src/lib/observabilidade-banco.ts`
  ```
  if (!(total > 0)) return 0; return Math.min(1, Math.max(0, falhas / total));
  ```
- **rankearRegressoes(linhas: readonly LinhaComparacaoBaseline[], opcoes: { minChamadas?: number; minDeltaPct?: number; limite?: number } = {})** — `src/lib/observabilidade-banco.ts`
  ```
  const minChamadas = opcoes.minChamadas ?? 5; const minDeltaPct = opcoes.minDeltaPct ?? 20; const limite = opcoes.limite ?? 10; const regressoes: RegressaoQuery[] = []; for (const l of linhas) { const baselineMean = num(l.baseline_mean_ms); const currentMean = num(l.current_mean_ms); const currentCalls = num(l.current_calls); const baselineCalls = num(l.baseline_calls); if (baselineMean <= 0 || currentCalls < minChamadas) continue; const delta = l.mean_delta_pct !== null && l.mean_delta_pct !== u …
  ```
- **validarRotuloBaseline(rotulo: string)** — `src/lib/observabilidade-banco.ts`
  ```
  const t = rotulo.trim(); if (t.length < 3) return 'Informe um rótulo com pelo menos 3 caracteres.'; if (t.length > 64) return 'O rótulo pode ter no máximo 64 caracteres.'; if (!/^[\p{L}\p{N} _.:\-/]+$/u.test(t)) { return 'Use apenas letras, números, espaço e . _ : - /'; } return null;
  ```
- **validarExcecaoIndice(entrada: { index_name: string; motivo: string; justificativa: string; })** — `src/lib/observabilidade-banco.ts`
  ```
  const erros: ErrosExcecaoIndice = {}; if (!NOME_INDICE.test(entrada.index_name.trim())) { erros.index_name = 'Nome de índice inválido (minúsculas, números e _, até 63 caracteres).'; } if (entrada.motivo.trim().length < 3) erros.motivo = 'Informe o motivo (mín. 3 caracteres).'; else if (entrada.motivo.trim().length > 120) erros.motivo = 'Motivo: máximo 120 caracteres.'; if (entrada.justificativa.trim().length < 10) { erros.justificativa = 'Explique a justificativa (mín. 10 caracteres).'; } else i …
  ```
- **applyPdfLayout(doc: jsPDF, opts: PdfLayoutOptions)** — `src/lib/pdf-layout.ts`
  ```
  const pageCount = doc.getNumberOfPages(); for (let i = 1; i <= pageCount; i++) { doc.setPage(i); drawHeader(doc, opts); drawFooter(doc, opts, i, pageCount); } // Restaura defaults para callers que continuem desenhando doc.setFont('helvetica', 'normal'); doc.setTextColor(PDF_BRAND.foreground[0], PDF_BRAND.foreground[1], PDF_BRAND.foreground[2]);
  ```
- **codigoValido(codigo: string)** — `src/lib/plano-contas-csv-importer.ts`
  ```
  return /^\d+(\.\d+)*$/.test(codigo);
  ```
- **valorPostgrest(valor: string)** — `src/lib/postgrest-filtros.ts`
  ```
  return `"${valor.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  ```
- **shouldRetryQuery(error: unknown, failureCount: number)** — `src/lib/queryClient.ts`
  ```
  const e = error as { status?: unknown; code?: unknown; context?: { status?: unknown } | null; } | null; const status = typeof e?.status === 'number' ? e.status : e?.context?.status; if (typeof status === 'number' && status >= 400 && status < 500) return false; const code = typeof e?.code === 'string' ? e.code : undefined; if (code && CODIGOS_SEM_RETRY.test(code)) return false; return failureCount < 3;
  ```
- **gerarEventoId()** — `src/lib/sefaz-event-logger.ts`
  ```
  return `EVT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  ```
- **gerarFingerprint(dados: DadosNavegador)** — `src/lib/seguranca-dispositivos.ts`
  ```
  const base = `${dados.userAgent}|${dados.resolucao}|${dados.timezone}|${dados.idioma}|${dados.plataforma}`; let hash = 0; for (let i = 0; i < base.length; i++) { hash = (hash << 5) - hash + base.charCodeAt(i); hash = hash & hash; } return Math.abs(hash).toString(36);
  ```
- **mascararValor(valor: unknown, profundidade = 0)** — `src/lib/sentryPrivacidade.ts`
  ```
  if (typeof valor === 'string') return limparTexto(valor); if (valor === null || typeof valor !== 'object') return valor; if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]'; if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1)); const saida: Record<string, unknown> = {}; for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) { if (CHAVE_DESCARTADA.test(chave)) continue; if (CHAVE_SECRETA.test(chave)) saida[chave] = '[oculto]'; …
  ```
- **classificarValidacao(msg: string)** — `src/lib/sped-validacoes-categorias.ts`
  ```
  for (const { id, pattern } of PADROES) { if (pattern.test(msg)) return id; } return 'outros';
  ```
- **agruparValidacoes(erros: string[], avisos: string[])** — `src/lib/sped-validacoes-categorias.ts`
  ```
  const buckets = new Map<ValidacaoCategoriaId, { erros: string[]; avisos: string[] }>(); const ensure = (id: ValidacaoCategoriaId) => { if (!buckets.has(id)) buckets.set(id, { erros: [], avisos: [] }); return buckets.get(id)!; }; for (const m of erros) ensure(classificarValidacao(m)).erros.push(m); for (const m of avisos) ensure(classificarValidacao(m)).avisos.push(m); return CATEGORIAS_VALIDACAO.filter((c) => buckets.has(c.id)).map((c) => { const b = buckets.get(c.id)!; return { categoria: c, er …
  ```
- **gerarReadme(params: ZipParams)** — `src/lib/sped-zip.ts`
  ```
  const { fileName, hash, empresa, periodo, totalLinhas, totalLancamentos, tipo = 'ECD' } = params; const geradoEm = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }); const tituloLongo = tipo === 'ECD' ? 'SPED ECD — Escrituração Contábil Digital' : 'SPED ECF — Escrituração Contábil Fiscal'; const pvaNome = tipo === 'ECD' ? 'PVA-ECD' : 'PVA-ECF'; const linkPva = tipo === 'ECD' ? 'https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/download/pgd/sped-ecd' : 'https://www. …
  ```
- **validateEmail(email: string)** — `src/lib/validators.ts`
  ```
  if (typeof email !== 'string') return false; return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  ```
- **fatiarBalanceado(codigo: string, inicio: number, abre: string, fecha: string)** — `src/lib/arquitetura/escopo-empresa.ts`
  ```
  if (codigo[inicio] !== abre) return null; let profundidade = 0; let i = inicio; let aspas: string | null = null; while (i < codigo.length) { const c = codigo[i]; const anterior = codigo[i - 1]; if (aspas) { if (c === aspas && anterior !== '\\') aspas = null; i += 1; continue; } if (c === "'" || c === '"' || c === '`') { aspas = c; i += 1; continue; } if (c === '/' && codigo[i + 1] === '/') { const fim = codigo.indexOf('\n', i); i = fim === -1 ? codigo.length : fim; continue; } if (c === '/' && c …
  ```
- **calcularTaxas(e: EstatisticasCobrancas)** — `src/lib/asaas/estatisticas.ts`
  ```
  const baseCobrancas = Math.max(0, e.totalPagamentos - e.qtdCancelado); const baseValor = e.totalPago + e.totalPendente + e.totalVencido; return { baseCobrancas, taxaPagamento: percentual(e.qtdPago, baseCobrancas), taxaInadimplencia: percentual(e.qtdVencido, baseCobrancas), taxaPagamentoValor: percentual(e.totalPago, baseValor), tarifasRetidas: Math.max(0, Math.round((e.totalPago - e.valorLiquidoRecebido) * 100) / 100), };
  ```
- **doisDigitos(n: number)** — `src/lib/asaas/estatisticas.ts`
  ```
  return String(n).padStart(2, '0');
  ```
- **totalDePaginas(total: number, tamanho = TAMANHO_PAGINA_AUDITORIA)** — `src/lib/asaas/estatisticas.ts`
  ```
  return Math.max(1, Math.ceil(Math.max(0, total) / tamanho));
  ```
- **converte(d: string, hora: string)** — `src/lib/asaas/estatisticas.ts`
  ```
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null; const dt = new Date(`${d}T${hora}`); return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  ```
- **periodoValido(de: string, ate: string)** — `src/lib/asaas/estatisticas.ts`
  ```
  const { inicio, fim } = limitesDoPeriodo(de, ate); return !inicio || !fim || inicio <= fim;
  ```
- **validateBankAccount(bank: string, agency: string, account: string)** — `src/lib/brazilian-validators/bank.ts`
  ```
  const cleanBank = bank.replace(/\D/g, ''); const cleanAgency = agency.replace(/\D/g, ''); const cleanAccount = account.replace(/\D/g, ''); if (cleanBank.length !== 3) return false; if (cleanAgency.length < 4 || cleanAgency.length > 5) return false; if (cleanAccount.length < 5 || cleanAccount.length > 12) return false; return true;
  ```
- **validateCEP(cep: string)** — `src/lib/brazilian-validators/cep.ts`
  ```
  const cleanCEP = cep.replace(/\D/g, ''); return cleanCEP.length === 8 && /^\d{8}$/.test(cleanCEP);
  ```
- **validateCNPJ(cnpj: string)** — `src/lib/brazilian-validators/cnpj.ts`
  ```
  const cleanCNPJ = cnpj.toUpperCase().replace(/[^0-9A-Z]/g, ''); if (cleanCNPJ.length !== 14) return false; if (/^(.)\1{13}$/.test(cleanCNPJ)) return false; const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let sum = 0; for (let i = 0; i < 12; i++) sum += cnpjCharValue(cleanCNPJ.charAt(i)) * weights1[i]; let remainder = sum % 11; const digit1 = remainder < 2 ? 0 : 11 - remainder; if (digit1 !== parseInt(cleanCNPJ.charAt(12))) return false; const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3 …
  ```
- **generateCNPJ()** — `src/lib/brazilian-validators/cnpj.ts`
  ```
  const random = () => Math.floor(Math.random() * 10); const n = Array.from({ length: 8 }, random); n.push(0, 0, 0, 1); const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let sum = 0; for (let i = 0; i < 12; i++) sum += n[i] * weights1[i]; let remainder = sum % 11; n.push(remainder < 2 ? 0 : 11 - remainder); const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; sum = 0; for (let i = 0; i < 13; i++) sum += n[i] * weights2[i]; remainder = sum % 11; n.push(remainder < 2 ? 0 : 11 - remainder); …
  ```
- **validateCPF(cpf: string)** — `src/lib/brazilian-validators/cpf.ts`
  ```
  const cleanCPF = cpf.replace(/\D/g, ''); if (cleanCPF.length !== 11) return false; if (/^(\d)\1{10}$/.test(cleanCPF)) return false; let sum = 0; for (let i = 0; i < 9; i++) sum += parseInt(cleanCPF.charAt(i)) * (10 - i); let remainder = (sum * 10) % 11; if (remainder === 10 || remainder === 11) remainder = 0; if (remainder !== parseInt(cleanCPF.charAt(9))) return false; sum = 0; for (let i = 0; i < 10; i++) sum += parseInt(cleanCPF.charAt(i)) * (11 - i); remainder = (sum * 10) % 11; if (remainde …
  ```
- **generateCPF()** — `src/lib/brazilian-validators/cpf.ts`
  ```
  const random = () => Math.floor(Math.random() * 10); const n = Array.from({ length: 9 }, random); let sum = 0; for (let i = 0; i < 9; i++) sum += n[i] * (10 - i); let remainder = (sum * 10) % 11; if (remainder === 10 || remainder === 11) remainder = 0; n.push(remainder); sum = 0; for (let i = 0; i < 10; i++) sum += n[i] * (11 - i); remainder = (sum * 10) % 11; if (remainder === 10 || remainder === 11) remainder = 0; n.push(remainder); return formatCPF(n.join(''));
  ```
- **validateCPFOrCNPJ(document: string)** — `src/lib/brazilian-validators/documento.ts`
  ```
  const alnum = document.toUpperCase().replace(/[^0-9A-Z]/g, ''); const clean = document.replace(/\D/g, ''); // CPF nunca tem letra; CNPJ alfanumérico pode. if (!/[A-Z]/.test(alnum) && clean.length === 11) return validateCPF(clean); if (alnum.length === 14) return validateCNPJ(alnum); return false;
  ```
- **validateState(state: string)** — `src/lib/brazilian-validators/estados.ts`
  ```
  const up = state.toUpperCase(); return STATES.some((s) => s.abbr === up);
  ```
- **validatePhone(phone: string)** — `src/lib/brazilian-validators/phone.ts`
  ```
  const cleanPhone = phone.replace(/\D/g, ''); if (cleanPhone.length !== 10 && cleanPhone.length !== 11) return false; const ddd = parseInt(cleanPhone.substring(0, 2)); if (ddd < 11 || ddd > 99) return false; if (cleanPhone.length === 11 && cleanPhone.charAt(2) !== '9') return false; return true;
  ```
- **validatePIXKey(key: string, type?: 'cpf' | 'cnpj' | 'phone' | 'email' | 'random')** — `src/lib/brazilian-validators/pix.ts`
  ```
  const cleanKey = key.trim(); if (!type) { const cleanDigits = cleanKey.replace(/\D/g, ''); if (cleanDigits.length === 11 && validateCPF(cleanDigits)) return true; if (cleanDigits.length === 14 && validateCNPJ(cleanDigits)) return true; if ((cleanDigits.length === 10 || cleanDigits.length === 11) && validatePhone(cleanDigits)) { return true; } if (cleanKey.includes('@') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanKey)) return true; if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$ …
  ```
- **validarEtapasRegua(etapas: readonly EtapaRascunho[], templates: readonly TemplateRegua[])** — `src/lib/cobranca/reguaEtapas.ts`
  ```
  const problemas: ProblemaEtapa[] = []; const porTemplate = new Map(templates.map((t) => [t.id, t])); const add = ( indice: number, codigo: CodigoProblema, severidade: 'erro' | 'aviso', mensagem: string ) => problemas.push({ indice, codigo, severidade, mensagem }); etapas.forEach((etapa, i) => { const template = etapa.template_id ? porTemplate.get(etapa.template_id) : undefined; if (!etapa.template_id) { add(i, 'template_obrigatorio', 'erro', 'Escolha o template de mensagem da etapa.'); } else if …
  ```
- **normalizarTotalConciliados(total: number | null | undefined)** — `src/lib/conciliacao/sessoes.ts`
  ```
  if (typeof total !== 'number' || !Number.isFinite(total)) return 0; return Math.max(0, Math.trunc(total));
  ```
- **podeDesfazerConciliacao(transacao: Pick<TransacaoDaSessao, 'conciliada'>)** — `src/lib/conciliacao/sessoes.ts`
  ```
  return transacao.conciliada === true;
  ```
- **round2(value: number)** — `src/lib/contabil/balancete-utils.ts`
  ```
  return Math.round((value + Number.EPSILON) * 100) / 100;
  ```
- **computeBalanceteTotais(rows: readonly BalanceteRow[])** — `src/lib/contabil/balancete-utils.ts`
  ```
  const analiticas = rows.filter((r) => r.aceita_lancamento); let debitos = 0; let creditos = 0; let saldoDevedor = 0; let saldoCredor = 0; let linhasInvalidas = 0; for (const r of analiticas) { // `Number(x) || 0` transformava NaN/Infinity em zero e o balancete podia // FECHAR sobre valor inexistente (achado F09). A unica barreira era o Zod // de `useBalancete`, fora desta funcao pura: qualquer outro consumidor // (exportador, SPED, RPC nova, arquivo importado) reintroduzia o // "balanceado: true …
  ```
- **splitSaldo(saldo: number)** — `src/lib/contabil/balancete-utils.ts`
  ```
  devedor: number; credor: number
  ```
- **filterBalancete(rows: readonly BalanceteRow[], { nivelMax, apenasComMovimento, busca }: BalanceteFilterOptions = {})** — `src/lib/contabil/balancete-utils.ts`
  ```
  const termo = (busca ?? '').trim().toLowerCase(); return rows.filter((r) => { if (nivelMax != null && r.nivel > nivelMax) return false; if (apenasComMovimento) { const semMovimento = Math.abs(r.debitos) < TOLERANCIA && Math.abs(r.creditos) < TOLERANCIA && Math.abs(r.saldo_anterior) < TOLERANCIA && Math.abs(r.saldo_final) < TOLERANCIA; if (semMovimento) return false; } if (termo && !`${r.codigo} ${r.nome}`.toLowerCase().includes(termo)) return false; return true; });
  ```
- **round2(v: number)** — `src/lib/contabil/indices.helpers.ts`
  ```
  return Math.round((v + Number.EPSILON) * 100) / 100;
  ```
- **calcularIndices(a: AgregadosContabeis)** — `src/lib/contabil/indices.ts`
  ```
  return DEFS.map((d) => { const { valor, motivo } = d.calc(a); const seguro = valor === null || !Number.isFinite(valor) ? null : round2(valor); return { chave: d.chave, rotulo: d.rotulo, categoria: d.categoria, formato: d.formato, valor: seguro, faixa: seguro === null ? 'indefinido' : (d.faixa?.(seguro) ?? 'neutro'), formula: d.formula, interpretacao: d.interpretacao, ...(seguro === null ? { motivo: motivo ?? 'Base contábil insuficiente' } : {}), }; });
  ```
- **naturezaSaldo(saldo: number)** — `src/lib/contabil/livro-razao.ts`
  ```
  const v = round2(Number(saldo) || 0); if (v > 0) return 'D'; if (v < 0) return 'C'; return '';
  ```
- **calcularLivroRazao(saldoAnterior: number, movimentos: readonly MovimentoRazaoBruto[])** — `src/lib/contabil/livro-razao.ts`
  ```
  const inicial = Number.isFinite(Number(saldoAnterior)) ? round2(Number(saldoAnterior)) : 0; let saldo = inicial; let debitos = 0; let creditos = 0; let invalidas = 0; const linhas: LinhaRazao[] = []; for (const m of movimentos) { const valor = Number(m.valor); const tipo = (m.tipo ?? '').toLowerCase(); const ehDebito = tipo === 'debito' || tipo === 'd'; const ehCredito = tipo === 'credito' || tipo === 'c'; if (m.valor === null || !Number.isFinite(valor) || valor < 0 || (!ehDebito && !ehCredito)) …
  ```
- **calcularPorCompetencia(partidasPeriodo: PartidaRow[], partidasAteFim: PartidaRow[])** — `src/lib/contabilidade/demonstrativos-competencia.ts`
  ```
  // ---------- DRE (apenas período) ---------- const buckets = { receita_bruta: 0, deducoes: 0, cmv: 0, desp_admin: 0, desp_comercial: 0, desp_financeira: 0, rec_financeira: 0, ir_csll: 0, outras_op: 0, }; // Mapa de contas não classificadas (sem centro_resultado) const naoClassMap = new Map<string, ContaNaoClassificada>(); let totalNaoClassificado = 0; for (const p of partidasPeriodo) { if (!p.conta) continue; const tipo = p.conta.tipo.toLowerCase(); const isReceita = tipo === 'receita'; const i …
  ```
- **arredondar(v: number)** — `src/lib/contabilidade/fontes-contabeis.ts`
  ```
  Math.round(v * 100) / 100;
  ```
- **valorDaLinhaFolha(l: LinhaFolha)** — `src/lib/contabilidade/fontes-contabeis.ts`
  ```
  const total = Number(l.valor_total ?? l.total_folha ?? 0); if (total > 0) return total; return ( Number(l.salarios ?? 0) + Number(l.encargos ?? 0) + Number(l.beneficios ?? 0) + Number(l.pro_labore ?? 0) );
  ```
- **arredondar(v: number)** — `src/lib/contabilidade/simulacao-regimes.ts`
  ```
  Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
  ```
- **calcularCargaSimples(fontes: FontesContabeis, premissas: PremissasCenario)** — `src/lib/contabilidade/simulacao-regimes.ts`
  ```
  const percentualVendas = Math.min(100, Math.max(0, premissas.percentualVendas)); const percentualServicos = 100 - percentualVendas; const rbt12 = fontes.faturamento12m; const fatorR = rbt12 > 0 ? fontes.folha12m / rbt12 : 0; const misto = percentualServicos > 0 && percentualVendas > 0; // CPP patronal incide sobre a remuneração paga (salários + pró-labore), não sobre // os encargos lançados na folha; sem detalhamento cai na folha total. const remuneracao = fontes.remuneracao12m > 0 ? fontes.remu …
  ```
- **calcularCenario(fontes: FontesContabeis, premissas: PremissasCenario)** — `src/lib/contabilidade/simulacao-regimes.ts`
  ```
  const dados = montarDadosSimulacao(fontes, premissas); const resultado = simularComparativo(dados, premissas.anoReferencia); const avisos: string[] = []; const simples = premissas.regimeAtual === 'Simples Nacional' ? calcularCargaSimples(fontes, premissas) : null; let cargaAtual: number; if (simples && simples.elegivel) { cargaAtual = arredondar(simples.total); avisos.push(...simples.avisos); if ( premissas.sujeitoFatorR && fontes.folha12m <= 0 && (premissas.anexoSimples === 'III' || premissas.a …
  ```
- **podeCalcular(fontes: FontesContabeis | undefined | null)** — `src/lib/contabilidade/simulacao-regimes.ts`
  ```
  return !!fontes && fontes.faturamento12m > 0;
  ```
- **podeResolverBloqueio(status: string | null | undefined)** — `src/lib/duplicidade/bloqueios.ts`
  ```
  return normalizarStatusBloqueio(status) === 'ativo';
  ```
- **validarResolucaoBloqueio(acao: AcaoBloqueio, observacao: string | null | undefined)** — `src/lib/duplicidade/bloqueios.ts`
  ```
  const texto = (observacao ?? '').trim(); if (texto.length > OBSERVACAO_MAX) { return { ok: false, erro: `A observação pode ter no máximo ${OBSERVACAO_MAX} caracteres.` }; } if (acao === 'liberar' && texto.length < OBSERVACAO_LIBERACAO_MIN) { return { ok: false, erro: `Para liberar, explique o motivo (mínimo ${OBSERVACAO_LIBERACAO_MIN} caracteres).`, }; } return { ok: true, acao, observacao: texto || null };
  ```
- **validarRegraDuplicidade(entrada: EntradaRegraDuplicidade)** — `src/lib/duplicidade/regras.ts`
  ```
  const erros: string[] = []; const campos = normalizarCampos(entrada.campos); if (campos.length === 0) erros.push('Marque ao menos um campo para comparar.'); const bruto = typeof entrada.tempoMinutos === 'string' ? entrada.tempoMinutos.trim() : entrada.tempoMinutos; const minutos = bruto === '' ? Number.NaN : Number(bruto); if (!Number.isFinite(minutos) || !Number.isInteger(minutos)) { erros.push('Informe o tempo de bloqueio em minutos, como número inteiro.'); } else if (minutos < TEMPO_BLOQUEIO_ …
  ```
- **scorePagador(credito: CreditoExtrato, titulo: TituloCandidato)** — `src/lib/financeiro/conciliacao-extrato.ts`
  ```
  const cliente = (titulo.cliente_nome ?? '').trim(); if (!cliente) return 0; return calcularSimilaridadeTexto(textoDoCredito(credito), cliente).score;
  ```
- **saldoEmAberto(valor: number | null | undefined, jaQuitado: number | null | undefined)** — `src/lib/financeiro/saldo-em-aberto.ts`
  ```
  return centsToValue(Math.max(0, valueToCents(valor ?? 0) - valueToCents(jaQuitado ?? 0)));
  ```
- **valorRecebidoEfetivo(c: { valor_recebido?: number | null; valor?: number | null; metadata?: unknown; })** — `src/lib/financeiro/valor-recebido-efetivo.ts`
  ```
  if (c.valor_recebido == null) return c.valor ?? 0; if (c.valor_recebido === 0) { const meta = c.metadata && typeof c.metadata === 'object' && !Array.isArray(c.metadata) ? (c.metadata as Record<string, unknown>) : null; if (meta?.acordo_rateio == null) return c.valor ?? 0; } return c.valor_recebido;
  ```
- **calcularTributo(base: number, aliquota: number)** — `src/lib/nfe/grupo-ibscbs-item.ts`
  ```
  const centavos = Math.round(base * 100); const aliquotaEscala4 = Math.round(arredondarAliquota(aliquota) * 10_000); return centavosPorRegraDoPar(centavos * aliquotaEscala4, 1_000_000) / 100;
  ```
- **totaisDaNota(itens: readonly ItemComGrupo[])** — `src/lib/nfe/pre-validacao-nota.ts`
  ```
  vIBS: number; vCBS: number
  ```
- **preValidarIbscbs(ctx: ContextoValidacao)** — `src/lib/nfe/pre-validar-ibscbs.ts`
  ```
  const achados: AchadoValidacao[] = []; const { itens, totais, crt, dataEmissao } = ctx; const temGrupo = itens.some((i) => i.cst !== undefined && i.cst !== ''); const semGrupo = itens.filter((i) => i.cst === undefined || i.cst === ''); // UB12-10: CRT 3 a partir de 03/08/2026 não pode emitir nota sem o grupo. // A obrigatoriedade é por item: um item sem CST já basta para a rejeição. if (crt === 3 && dataEmissao >= INICIO_OBRIGATORIEDADE_IBSCBS && semGrupo.length > 0) { const todos = semGrupo.len …
  ```
- **parseValorMonetario(valorRaw: string)** — `src/lib/ofx-parser/utils.ts`
  ```
  const cleaned = valorRaw .trim() .replace(/^R\$\s*/i, '') .replace(/\s/g, ''); let normalized: string; if (/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(cleaned)) { normalized = cleaned.replace(/\./g, '').replace(',', '.'); } else if (/^-?\d+\.\d{1,2}$/.test(cleaned)) { // Extratos internacionais normalmente usam ponto decimal. So aceite essa // forma quando ela nao puder ser confundida com agrupamento BRL de milhar. normalized = cleaned; } else { throw new Error(`Valor inválido: ${valorRaw}`) …
  ```
- **podeConcederPapel(papelConvidante: OrgPapel, papelProposto: OrgPapel)** — `src/lib/organizacoes/convites.ts`
  ```
  if (papelProposto === 'RESPONSAVEL') return false; if (papelConvidante === 'RESPONSAVEL') return true; if (papelConvidante === 'ADMIN') return PESO_PAPEL[papelProposto] <= PESO_PAPEL.ADMIN; return false;
  ```
- **emailValido(email: string)** — `src/lib/organizacoes/convites.ts`
  ```
  const normalizado = normalizarEmail(email); return normalizado.length <= 255 && RE_EMAIL.test(normalizado);
  ```
- **gerarTokenConvite(aleatorio: (bytes: Uint8Array)** — `src/lib/organizacoes/convites.ts`
  ```
  Uint8Array = preencherAleatorio
  ```
- **calcularExpiracao(agora: Date, dias = DIAS_VALIDADE_CONVITE)** — `src/lib/organizacoes/convites.ts`
  ```
  const expira = new Date(agora.getTime()); expira.setUTCDate(expira.getUTCDate() + dias); return expira;
  ```
- **validarNomePasskey(nome: string)** — `src/lib/passkeys/regras.ts`
  ```
  const limpo = nome.trim(); if (limpo.length === 0) return 'Informe um nome para identificar este dispositivo.'; if (limpo.length > NOME_PASSKEY_MAX) { return `O nome pode ter no máximo ${NOME_PASSKEY_MAX} caracteres.`; } return null;
  ```
- **generateBenchmarkingPDF(concorrente: string, gaps: BenchmarkingGap[], roadmap: BenchmarkingRoadmap[])** — `src/lib/pdf-generator/benchmarking.ts`
  ```
  const w = openPrintWindow(); if (!w) return; const gapRows = gaps .map( (g) => ` <tr> <td>${g.feature}</td> <td><span class="badge ${g.status === 'ok' ? 'bg-green' : g.status === 'gap' ? 'bg-red' : 'bg-yellow'}">${g.status.toUpperCase()}</span></td> <td>${g.prioridade}</td> <td>${g.impacto}</td> <td>${g.esforço}</td> </tr> ` ) .join(''); const roadmapRows = roadmap .map( (r) => ` <tr> <td><strong>${r.quarter}</strong></td> <td>${r.item}</td> <td>${r.descricao}</td> </tr> ` ) .join(''); const htm …
  ```
- **generateBoletoPDF(boleto: BoletoData)** — `src/lib/pdf-generator/boleto.ts`
  ```
  const w = openPrintWindow(); if (!w) return; const barcodeHtml = generateBarcodeHTML(boleto.codigo_barras); const html = ` <!DOCTYPE html> <html> <head> <title>Boleto ${boleto.numero}</title> <style> * { margin: 0; padding: 0; box-sizing: border-box; } body { font-family: 'Courier New', monospace; padding: 20px; font-size: 12px; color: #000; background: #fff; } .boleto-container { border: 2px solid #000; max-width: 800px; margin: 0 auto; } .header { display: flex; border-bottom: 2px solid #000; …
  ```
- **generateConciliacaoAuditPDF(dados: ConciliacaoAuditRow[], filtros: ConciliacaoAuditFiltros)** — `src/lib/pdf-generator/conciliacao.ts`
  ```
  const w = openPrintWindow(); if (!w) return; const rows = dados .map( (d) => ` <tr> <td> <div class="font-bold">${d.evento}</div> <div class="text-[10px] text-gray-500">${d.classificacao || ''}</div> </td> <td class="valor ${d.valor >= 0 ? 'positivo' : 'negativo'}">${formatCurrency(d.valor)}</td> <td>${d.responsavel}</td> <td>${formatDate(d.data)}</td> <td class="text-xs">${d.regra}</td> <td class="text-center">${d.evidencia_url ? '<span class="text-blue-600">Sim</span>' : '<span class="text-gra …
  ```
- **generateFluxoCaixaPDF(dados: FluxoCaixaRow[], titulo: string = 'Fluxo de Caixa')** — `src/lib/pdf-generator/fluxo-caixa.ts`
  ```
  const w = openPrintWindow(); if (!w) return; const totalReceitas = dados.reduce((sum, d) => sum + d.receitas, 0); const totalDespesas = dados.reduce((sum, d) => sum + d.despesas, 0); const saldoFinal = dados.length > 0 ? dados[dados.length - 1].saldo : 0; const rows = dados .map( (d) => ` <tr> <td>${formatDate(d.data)}</td> <td class="valor positivo">${formatCurrency(d.receitas)}</td> <td class="valor negativo">${formatCurrency(d.despesas)}</td> <td class="valor ${d.receitas - d.despesas >= 0 ? …
  ```
- **generateFluxoCaixaCSV(dados: FluxoCaixaRow[])** — `src/lib/pdf-generator/fluxo-caixa.ts`
  ```
  const BOM = '\uFEFF'; const headers = ['Data', 'Receitas', 'Despesas', 'Líquido', 'Saldo Acumulado']; const rows = dados.map((d) => [ d.data, d.receitas.toString().replace('.', ','), d.despesas.toString().replace('.', ','), (d.receitas - d.despesas).toString().replace('.', ','), d.saldo.toString().replace('.', ','), ]); const csvContent = BOM + headers.map((h) => `"${h}"`).join(';') + '\n' + rows.map((r) => r.map((c) => `"${c}"`).join(';')).join('\n'); const blob = new Blob([csvContent], { type: …
  ```
- **generateBarcodeHTML(code: string)** — `src/lib/pdf-generator/utils.ts`
  ```
  return code .split('') .map((char, i) => { const width = parseInt(char) % 2 === 0 ? 2 : 1; const isBlack = i % 2 === 0; return `<div style="width: ${width}px; height: 100%; background: ${isBlack ? '#000' : '#fff'};"></div>`; }) .join('');
  ```
- **arredondar(valor: number, casas = 2)** — `src/lib/reforma-tributaria/arredondamento.ts`
  ```
  const fator = 10 ** casas; const escalado = Number((Math.abs(valor) * fator).toFixed(6)); const inteiro = Math.floor(escalado); const empate = Math.abs(escalado - inteiro - 0.5) < 1e-6; const arredondado = empate ? (inteiro % 2 === 0 ? inteiro : inteiro + 1) : Math.round(escalado); return (Math.sign(valor) * arredondado) / fator || 0;
  ```
- **arredondarBase(v: number)** — `src/lib/reforma-tributaria/arredondamento.ts`
  ```
  arredondar(v, 2);
  ```
- **arredondarAliquota(v: number)** — `src/lib/reforma-tributaria/arredondamento.ts`
  ```
  arredondar(v, 4);
  ```
- **calcularComArredondamento(base: number, aliquotaPercentual: number)** — `src/lib/reforma-tributaria/arredondamento.ts`
  ```
  const baseRound = arredondarBase(base); const aliqDecimal = arredondarAliquota(aliquotaPercentual / 100); return arredondar(baseRound * aliqDecimal, 2);
  ```
- **calcularBaseCalculo(campos: CamposBaseCalculo, anoReferencia: number)** — `src/lib/reforma-tributaria/base-calculo.ts`
  ```
  const avisos: string[] = []; // PIS/COFINS só deduzem em 2026 (ano-teste, art. 348 LC 214/2025) const vPIS = anoReferencia === 2026 ? (campos.vPIS ?? 0) : 0; const vCOFINS = anoReferencia === 2026 ? (campos.vCOFINS ?? 0) : 0; if (anoReferencia === 2026 && campos.vPIS === undefined && campos.vCOFINS === undefined) { avisos.push( '2026: vPIS/vCOFINS não informados — base pode estar ligeiramente acima do correto (art. 348 LC 214/2025).' ); } const baseRG = (campos.vProd ?? 0) + (campos.vFrete ?? 0) …
  ```
- **calcularCreditos(dados: DadosCredito)** — `src/lib/reforma-tributaria/creditos.ts`
  ```
  const anoReferencia = dados.anoReferencia ?? new Date().getFullYear(); const aliquotas = obterAliquotasTransicao(anoReferencia); const restricoes: string[] = []; // Alíquotas do ano da aquisição — base do crédito (art. 28 LC 214/2025) const aliquotaCBSCredito = aliquotas.cbs; const aliquotaIBSCredito = aliquotas.ibs; const creditoCBS = dados.valorAquisicao * (aliquotaCBSCredito / 100); const creditoIBS = dados.valorAquisicao * (aliquotaIBSCredito / 100); return { creditoCBS, creditoIBS, creditoT …
  ```
- **aplicarRegimeEspecial(aliquotaCBS: number, aliquotaIBS: number, regime?: RegimeEspecial, adicionais?: { reducaoCBS?: number; reducaoIBS?: numb)** — `src/lib/reforma-tributaria/regras.ts`
  ```
  cbs: number; ibs: number; reducaoEfetivaCBS: number; reducaoEfetivaIBS: number
  ```
- **totalizarTributos(itens: ItemTributavel[])** — `src/lib/reforma-tributaria/totalizar.ts`
  ```
  let totalCBS = 0; let totalIBSUF = 0; let totalIBSMun = 0; let totalIS = 0; for (const item of itens) { totalCBS += item.valorCBS; if (item.valorIBSUF !== undefined && item.valorIBSMun !== undefined) { totalIBSUF += item.valorIBSUF; totalIBSMun += item.valorIBSMun; } else { // Sem split explícito: 50/50 como fallback conservador totalIBSUF += item.valorIBS / 2; totalIBSMun += item.valorIBS / 2; } totalIS += item.valorIS ?? 0; } const totalIBS = totalIBSUF + totalIBSMun; const totalGeral = totalC …
  ```
- **validate(input: ScimUserInput)** — `src/lib/scim/userTemplate.ts`
  ```
  const issues: ValidationIssue[] = []; if (!input.userName) { issues.push({ field: 'userName', level: 'error', message: 'userName é obrigatório.' }); } else if (!EMAIL_RE.test(input.userName)) { issues.push({ field: 'userName', level: 'warning', message: 'userName não parece um e-mail (UPN). A maioria dos IdPs envia o UPN/e-mail aqui.', }); } if (!input.externalId) { issues.push({ field: 'externalId', level: 'error', message: 'externalId é obrigatório (use objectId / user.id).', }); } if (typeof …
  ```
- **shouldAutoDeactivate()** — `src/lib/sefaz-contingency/rules.ts`
  ```
  const config = getAutoContingencyConfig(); const state = getContingencyState(); const health = getSefazHealthStatus(); if (!config.autoDeactivateWhenOnline || !state.autoActivated || state.mode === 'normal') { return false; } // `online !== true` cobre o status desconhecido: sem medição não se devolve a // emissão ao modo normal automaticamente. if (health.online !== true || health.lastCheck === null) return false; if (state.pendingNFes.some((n) => n.status === 'pendente')) return false; const o …
  ```
- **generateContingencyXml(_nfeData: NFeData, mode: ContingencyMode, chaveAcesso: string)** — `src/lib/sefaz-contingency/xml.ts`
  ```
  const tpEmis = TIPO_EMISSAO[mode]?.code || '1'; const dhCont = new Date().toISOString(); return `<?xml version="1.0" encoding="UTF-8"?> <NFe xmlns="http://www.portalfiscal.inf.br/nfe"> <infNFe versao="4.00" Id="NFe${chaveAcesso}"> <ide> <tpEmis>${tpEmis}</tpEmis> <dhCont>${dhCont}</dhCont> <xJust>Emissão em contingência - ${TIPO_EMISSAO[mode]?.description || 'Modo offline'}</xJust> <!-- Demais campos da NF-e --> </ide> <!-- Conteúdo completo da NF-e em contingência --> </infNFe> </NFe>`;
  ```
- **calcularDV(chave: string)** — `src/lib/sefaz-simulator/utils.ts`
  ```
  const pesos = [2, 3, 4, 5, 6, 7, 8, 9]; let soma = 0; let pesoIndex = 0; for (let i = chave.length - 1; i >= 0; i--) { soma += parseInt(chave[i]) * pesos[pesoIndex % 8]; pesoIndex++; } const resto = soma % 11; return resto < 2 ? '0' : String(11 - resto);
  ```
- **gerarChaveAcesso(dados: NFEData)** — `src/lib/sefaz-simulator/utils.ts`
  ```
  const uf = getCodigoUF(dados.emitente.uf); const dataEmissao = new Date(dados.dataEmissao); const aamm = `${String(dataEmissao.getFullYear()).slice(2)}${String(dataEmissao.getMonth() + 1).padStart(2, '0')}`; const cnpj = dados.emitente.cnpj.replace(/\D/g, ''); const mod = '55'; const serie = String(dados.serie).padStart(3, '0'); const numero = String(dados.numero).padStart(9, '0'); const tpEmis = '1'; const cNF = String(Math.floor(Math.random() * 99999999)).padStart(8, '0'); const chaveBase = `$ …
  ```
- **gerarProtocolo(uf: string)** — `src/lib/sefaz-simulator/utils.ts`
  ```
  const codigoUF = getCodigoUF(uf); const ano = new Date().getFullYear().toString().slice(2); const sequencial = String(Math.floor(Math.random() * 9999999999)).padStart(10, '0'); return `${codigoUF}${ano}${sequencial}`;
  ```
- **gerarRecibo(uf: string)** — `src/lib/sefaz-simulator/utils.ts`
  ```
  const codigoUF = getCodigoUF(uf); const sequencial = String(Math.floor(Math.random() * 999999999999999)).padStart(15, '0'); return `${codigoUF}${sequencial}`;
  ```
- **validarNFE(dados: NFEData)** — `src/lib/sefaz-simulator/validacao.ts`
  ```
  valid: boolean; errors: string[]; cStat?: string
  ```
- **gerarXMLAutorizado(dados: NFEData, chaveAcesso: string, protocolo: string)** — `src/lib/sefaz-simulator/xml.ts`
  ```
  const dataRecebimento = new Date().toISOString(); const docLen = dados.destinatario.cpfCnpj.replace(/\D/g, '').length; const tag = docLen === 11 ? 'CPF' : 'CNPJ'; return `<?xml version="1.0" encoding="UTF-8"?> <nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"> <NFe xmlns="http://www.portalfiscal.inf.br/nfe"> <infNFe versao="4.00" Id="NFe${chaveAcesso}"> <ide> <cUF>${getCodigoUF(dados.emitente.uf)}</cUF> <cNF>${chaveAcesso.slice(35, 43)}</cNF> <natOp>${dados.naturezaOperacao}</nat …
  ```
- **podeExportar(dados: DadosSessao)** — `src/lib/seguranca/exportacao-auditada.ts`
  ```
  if (dados.admin) return true; return dados.papeis.some((p) => (PAPEIS_QUE_EXPORTAM as readonly string[]).includes(p));
  ```
- **calcularExpiracao(emissao: Date, ttlMinutos: number)** — `src/lib/seguranca/tokens-conta.ts`
  ```
  return new Date(emissao.getTime() + ttlMinutos * 60_000);
  ```
- **podeReenviarVerificacao(ultimaEmissao: string | null | undefined, agora: Date, cooldownSegundos = REENVIO_VERIFICACAO_COOLDOWN_S)** — `src/lib/seguranca/tokens-conta.ts`
  ```
  if (!ultimaEmissao) return { pode: true, aguardarSegundos: 0 }; const decorrido = (agora.getTime() - new Date(ultimaEmissao).getTime()) / 1000; const falta = Math.ceil(cooldownSegundos - decorrido); return falta > 0 ? { pode: false, aguardarSegundos: falta } : { pode: true, aguardarSegundos: 0 };
  ```
- **formatarValorSPED(valor: number, casasDecimais: number = 2)** — `src/lib/sped-generator/core.ts`
  ```
  return valor.toFixed(casasDecimais).replace('.', ',');
  ```
- **gerarLinhaSPED(registro: RegistroSPED)** — `src/lib/sped-generator/core.ts`
  ```
  return `|${registro.tipo}|${registro.campos.join('|')}|`;
  ```
- **gerarEFD_Contribuicoes(empresa: DadosEmpresa, competencia: string, operacoes: OperacaoTributavel[], _creditos: CreditoTributario[])** — `src/lib/sped-generator/efd-contribuicoes.ts`
  ```
  const linhas: string[] = []; const [ano, mes] = competencia.split('-'); const dataInicio = `01${mes}${ano}`; const dataFim = format(new Date(Number(ano), Number(mes), 0), 'ddMMyyyy'); linhas.push( gerarLinhaSPED({ tipo: '0000', campos: [ '006', '0', dataInicio, dataFim, empresa.razaoSocial.substring(0, 100), formatarCNPJ(empresa.cnpj), // FIS-19: UF vazia não pode virar 'SP' — o arquivo mentiria sobre a // origem e a entrega seria rejeitada. Sem UF, o campo fica vazio e a // UI bloqueia a geraçã …
  ```
- **validarArquivoSPED(conteudo: string)** — `src/lib/sped-generator/io.ts`
  ```
  valido: boolean; erros: string[]
  ```
- **validateSSOConfig(input: SSOConfigInput)** — `src/lib/sso/consistency.ts`
  ```
  const issues: ConsistencyIssue[] = []; const cm = input.claim_mapping ?? {}; const domains = input.allowed_domains ?? []; const mappings = input.role_mappings ?? []; const defaultRole = input.default_role ?? ''; const autoProvision = !!input.auto_provision_users; const forceSso = !!input.force_sso_for_domains; const preset = input.preset ?? ''; // ----- claim_mapping ----- if (!cm.email || !cm.email.trim()) { issues.push({ id: 'cm.email.missing', severity: 'error', scope: 'claim_mapping', field: …
  ```
- **converterContasPagarParaLancamentos(contasPagar: Array<{ id: string; descricao: string; valor: number; valor_pago?: number | null; data_vencimento: string; )** — `src/lib/transaction-matcher/converters.ts`
  ```
  return contasPagar.map((cp) => ({ id: cp.id, tipo: 'pagar' as const, descricao: cp.descricao, valor: cp.status === 'parcial' ? Math.max(0, cp.valor - Number(cp.valor_pago || 0)) : cp.valor, dataVencimento: parseDateOnly(cp.data_vencimento), entidade: cp.fornecedor_nome, entidadeNome: cp.fornecedores?.nome_fantasia || cp.fornecedores?.razao_social, status: cp.status, numeroDocumento: cp.numero_documento || undefined, }));
  ```
- **converterContasReceberParaLancamentos(contasReceber: Array<{ id: string; descricao: string; valor: number; valor_recebido?: number | null; data_vencimento: st)** — `src/lib/transaction-matcher/converters.ts`
  ```
  return contasReceber.map((cr) => ({ id: cr.id, tipo: 'receber' as const, descricao: cr.descricao, valor: cr.status === 'parcial' ? Math.max(0, cr.valor - Number(cr.valor_recebido || 0)) : cr.valor, dataVencimento: parseDateOnly(cr.data_vencimento), entidade: cr.cliente_nome, entidadeNome: cr.clientes?.nome_fantasia || cr.clientes?.razao_social, status: cr.status, numeroDocumento: cr.numero_documento || undefined, }));
  ```
- **calcularSimilaridadeTexto(texto1: string, texto2: string)** — `src/lib/transaction-matcher/similarity.ts`
  ```
  score: number; tipo: 'exato' | 'parcial' | 'nenhum'
  ```
- **calcularSimilaridadeValor(valor1: number, valor2: number, tolerancia: number)** — `src/lib/transaction-matcher/similarity.ts`
  ```
  score: number; tipo: 'exato' | 'proximo' | 'diferente'
  ```
- **calcularSimilaridadeData(data1: Date, data2: Date, toleranciaDias: number)** — `src/lib/transaction-matcher/similarity.ts`
  ```
  const diffMs = Math.abs(data1.getTime() - data2.getTime()); const diffDias = diffMs / (1000 * 60 * 60 * 24); if (diffDias <= 1) return 1; if (diffDias <= toleranciaDias) return 1 - (diffDias / toleranciaDias) * 0.5; if (diffDias <= toleranciaDias * 2) { return 0.3 - (diffDias - toleranciaDias) / (toleranciaDias * 4); } return 0;
  ```
- **calcularEstatisticasMatch(transacoes: TransacaoOFX[], matches: Map<string, MatchSugestao[]>)** — `src/lib/transaction-matcher/stats.ts`
  ```
  let confiancaAlta = 0; let confiancaMedia = 0; let confiancaBaixa = 0; let valorTotalMatcheado = 0; for (const transacao of transacoes) { const sugestoes = matches.get(transacao.id); if (sugestoes && sugestoes.length > 0) { const melhor = sugestoes[0]; if (melhor.confianca === 'alta') { confiancaAlta++; valorTotalMatcheado += Math.abs(transacao.valor); } else if (melhor.confianca === 'media') { confiancaMedia++; valorTotalMatcheado += Math.abs(transacao.valor); } else { confiancaBaixa++; } } } r …
  ```
- **podeRevogarConvite(status: StatusConvite)** — `src/lib/tributario/convites-contador.ts`
  ```
  return status === 'pendente' || status === 'aceito';
  ```
- **calcularFatorR(folha12m: number, rbt12: number)** — `src/lib/tributario/fator-r.ts`
  ```
  if (!rbt12 || rbt12 <= 0) return 0; return folha12m / rbt12;
  ```
- **calcularFolha12m(folhaHistorico: FolhaMes[], anoReferencia: number, mesReferencia: number)** — `src/lib/tributario/fator-r.ts`
  ```
  if (!folhaHistorico || folhaHistorico.length === 0) return 0; const ordenado = [...folhaHistorico].sort((a, b) => { if (a.ano !== b.ano) return b.ano - a.ano; return b.mes - a.mes; }); const anteriores = ordenado.filter((f) => { if (f.ano < anoReferencia) return true; if (f.ano === anoReferencia && f.mes < mesReferencia) return true; return false; }); const ultimos12 = anteriores.slice(0, 12); const soma = ultimos12.reduce((acc, f) => acc + (f.total_folha || 0), 0); if (ultimos12.length < 12 && …
  ```
- **calcularIRPFMMensal(params: ParametrosIRPFM)** — `src/lib/tributario/irpfm.ts`
  ```
  const dividendos = Math.max(0, Number(params.dividendosMensais) || 0); const outros = Math.max(0, Number(params.outrosRendimentosIsentos) || 0); const irrf = Math.max(0, Number(params.irrfRetido) || 0); const baseTotal = dividendos + outros; const observacoes: string[] = [ 'Cálculo conforme Lei 15.270/2025 (IRPFM — Imposto Mínimo PF).', 'Vigência: 2026.', ]; if (baseTotal <= IRPFM_LIMITE_ISENCAO_MENSAL) { observacoes.push( `Recebimento dentro do limite de isenção (R$ ${IRPFM_LIMITE_ISENCAO_MENSA …
  ```
- **calcularIRPFMAnual(meses: ParametrosIRPFM[])** — `src/lib/tributario/irpfm.ts`
  ```
  totalDividendos: number; totalImposto: number; totalLiquido: number; detalhePorMes: ResultadoIRPFM[]; alertas: string[];
  ```
- **valorMovimento(mov: MovimentoMargem)** — `src/lib/tributario/margem-por-empresa.ts`
  ```
  for (const valor of [mov.valor_efetivo, mov.valor_final, mov.valor]) { if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0) return valor; } return 0;
  ```
- **calcularIrrfDividendosMes(dividendosMes: number)** — `src/lib/tributario/pf-vinculada.ts`
  ```
  const valor = sanitizar(dividendosMes); return valor > PF_LIMITE_IRRF_DIVIDENDOS_MENSAL ? valor * PF_ALIQUOTA_IRRF_DIVIDENDOS : 0;
  ```
- **calcularInssMensal(proLaboreMensal: number)** — `src/lib/tributario/pf-vinculada.ts`
  ```
  return Math.min(proLaboreMensal * 0.11, PF_INSS_TETO_MENSAL);
  ```
- **calcularIrpfMensal(rendimentoBrutoMensal: number)** — `src/lib/tributario/pf-vinculada.ts`
  ```
  const bruto = sanitizar(rendimentoBrutoMensal); const base = bruto - Math.max(PF_IRPF_DESCONTO_SIMPLIFICADO_MENSAL, calcularInssMensal(bruto)); const faixa = PF_IRPF_TABELA_MENSAL.find((f) => base <= f.ate)!; const imposto = base * faixa.aliquota - faixa.deducao; let reducao = 0; if (bruto <= PF_IRPF_ISENCAO_MENSAL) reducao = 312.89; else if (bruto <= PF_IRPF_LIMITE_REDUTOR_MENSAL) reducao = 978.62 - 0.133145 * bruto; // Em centavos: em R$ 5.000 o resíduo de ponto flutuante viraria imposto. retu …
  ```
- **calcularAliquotaIrpfm(rendaTotalAnual: number)** — `src/lib/tributario/pf-vinculada.ts`
  ```
  const renda = sanitizar(rendaTotalAnual); if (renda > PF_IRPFM_TETO_ANUAL) return PF_IRPFM_ALIQUOTA_MAXIMA; if (renda > PF_IRPFM_PISO_ANUAL) { return ((renda - PF_IRPFM_PISO_ANUAL) / 60_000) * 0.01; } return 0;
  ```
- **gerarAlertasPF(proLaboreMensal: number, dividendosMensais: number, rendaTotalAnual: number)** — `src/lib/tributario/pf-vinculada.ts`
  ```
  const alertas: AlertaPF[] = []; if (proLaboreMensal <= 0 && rendaTotalAnual > 0) { alertas.push({ tipo: 'SEM_PRO_LABORE', severidade: 'alta', mensagem: 'Sócio administrador sem pró-labore. A ausência de remuneração configura risco de autuação previdenciária.', }); } else if (proLaboreMensal < 3_000 && rendaTotalAnual > 200_000) { alertas.push({ tipo: 'PRO_LABORE_BAIXO', severidade: 'alta', mensagem: 'Pró-labore muito baixo para o volume distribuído. Risco fiscal de desconsideração (pejotização). …
  ```
- **valorDaConta(conta: ContaRecebidaRbt12)** — `src/lib/tributario/rbt12-por-empresa.ts`
  ```
  const candidatos = [conta.valor_recebido, conta.valor_final, conta.valor]; for (const valor of candidatos) { if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0) return valor; } return 0;
  ```
- **calcularRBT12(faturamentoHistorico: FaturamentoMes[], anoReferencia: number, mesReferencia: number)** — `src/lib/tributario/rbt12.ts`
  ```
  if (!faturamentoHistorico || faturamentoHistorico.length === 0) return 0; // Ordena do mais recente para o mais antigo const ordenado = [...faturamentoHistorico].sort((a, b) => { if (a.ano !== b.ano) return b.ano - a.ano; return b.mes - a.mes; }); // Filtra apenas meses anteriores ao mês de referência const anteriores = ordenado.filter((f) => { if (f.ano < anoReferencia) return true; if (f.ano === anoReferencia && f.mes < mesReferencia) return true; return false; }); if (anteriores.length === 0) …
  ```
- **calcularRBA(faturamentoHistorico: FaturamentoMes[], ano: number)** — `src/lib/tributario/rbt12.ts`
  ```
  return faturamentoHistorico .filter((f) => f.ano === ano) .reduce((acc, f) => acc + (f.receita_bruta || 0), 0);
  ```
- **calcularHashInputs(inputs: InputsSimulacao)** — `src/lib/tributario/simulacoes-historico.ts`
  ```
  return sha256Hex(canonicalizar(inputs));
  ```
- **arredondar(valor: number, casas: number)** — `src/lib/tributario/simulacoes-historico.ts`
  ```
  const f = 10 ** casas; return Math.round(valor * f) / f;
  ```
- **totalPaginas(total: number, tamanho: number)** — `src/lib/tributario/simulacoes-historico.ts`
  ```
  if (!Number.isFinite(total) || total <= 0 || tamanho <= 0) return 1; return Math.ceil(total / tamanho);
  ```
- **validarItemFiscal(item: ItemFiscalValidavel, referencias: ReferenciasFiscais)** — `src/lib/tributario/validador-ncm-cst.ts`
  ```
  const divergencias: DivergenciaFiscal[] = []; const ncm = soDigitos(item.ncm); const cst = soDigitos(item.cstIbscbs); const cClassTrib = soDigitos(item.cClassTrib); // Formato do NCM ? verific?vel sem cat?logo: a RFB usa 8 d?gitos. // '00' ? o c?digo do leiaute para item sem produto (servi?o, frete, seguro): // n?o ? erro de digita??o e n?o pode gerar alerta. if (ncm.length > 0 && ncm !== '00' && ncm.length !== 8) { divergencias.push({ codigo: 'REG-010', campo: 'NCM', mensagem: `NCM ${item.ncm} …
  ```
- **validarItensFiscais(itens: ItemFiscalValidavel[], referencias: ReferenciasFiscais)** — `src/lib/tributario/validador-ncm-cst.ts`
  ```
  const divergencias = itens.flatMap((item, indice) => validarItemFiscal(item, referencias).map((d) => ({ ...d, item: indice + 1 })) ); const penalidade = divergencias.reduce( (total, d) => total + (d.codigo === 'REG-010' ? 10 : 15), 0 ); return { score: Math.max(0, 100 - penalidade), divergencias };
  ```
- **validarConsistenciaNcmCst(ncm: string, cst: string)** — `src/lib/tributario/validador-ncm-cst.ts`
  ```
  const ncmLimpo = soDigitos(ncm); const divergencias: DivergenciaFiscal[] = []; if (ncmLimpo.length !== 8) { divergencias.push({ codigo: 'REG-010', campo: 'NCM', mensagem: 'NCM com tamanho inválido (esperado 8 dígitos).', }); } // `cst` ? aceito por compatibilidade de assinatura e n?o pontua: sem o // cat?logo n?o existe CST de refer?ncia para comparar. void cst; return { score: divergencias.length > 0 ? 90 : 100, divergencias };
  ```
- **validarBenchmarkForm(form: BenchmarkFormValues)** — `src/lib/tributario/benchmarks/benchmark-setorial.ts`
  ```
  const r = benchmarkFormSchema.safeParse(form); if (r.success) { const d = r.data; return { ok: true, valor: { setor: d.setor, cnae_prefix: d.cnae_prefix, regime: d.regime, carga_media_pct: d.carga_media_pct as number, carga_p25_pct: d.carga_p25_pct, mediana: d.mediana, carga_p75_pct: d.carga_p75_pct, vigencia_inicio: d.vigencia_inicio, vigencia_fim: d.vigencia_fim, fonte: d.fonte, }, }; } const erros: ErrosBenchmarkForm = {}; for (const issue of r.error.issues) { const campo = issue.path[0] as k …
  ```
- **validarBeneficioForm(form: BeneficioFormValues)** — `src/lib/tributario/beneficios/beneficio-fiscal.ts`
  ```
  const r = beneficioFormSchema.safeParse(form); if (r.success) { const d = r.data; return { ok: true, valor: { codigo: d.codigo, nome: d.nome, uf: d.uf as UfBeneficio, tipo: d.tipo, descricao: d.descricao, percentual: d.percentual, criterios: d.criterios, base_legal: d.base_legal, vigente_de: d.vigente_de, vigente_ate: d.vigente_ate, }, }; } const erros: ErrosBeneficioForm = {}; for (const issue of r.error.issues) { const campo = issue.path[0] as keyof BeneficioFormValues | undefined; if (campo & …
  ```
- **calcularTodosRegimes(input: InputCalculadora)** — `src/lib/tributario/calculadora/index.ts`
  ```
  const cenarios: ResultadoRegime[] = []; if (input.simples) cenarios.push(calcularSimplesNacional(input.simples)); if (input.lucroPresumido) cenarios.push(calcularLucroPresumido(input.lucroPresumido)); if (input.lucroReal) cenarios.push(calcularLucroReal(input.lucroReal)); if (input.reforma) cenarios.push(calcularReformaTributaria(input.reforma)); const elegiveis = cenarios.filter((c) => c.elegivel && c.regime !== 'reforma'); const melhorCenario = elegiveis.length > 0 ? elegiveis.reduce((a, b) => …
  ```
- **calcularLucroPresumido(input: InputLucroPresumido)** — `src/lib/tributario/calculadora/lucro-presumido.ts`
  ```
  const memoria: LinhaMemoria[] = []; const alertas: string[] = []; const receitaBruta = input.receitas.receitaBrutaAnual; if (receitaBruta > LIMITE_ANUAL) { return { regime: 'lucro_presumido', nome: 'Lucro Presumido', elegivel: false, motivoInelegibilidade: `Receita > R$ ${LIMITE_ANUAL.toLocaleString('pt-BR')}`, tributos: [], retencoesCompensadas: 0, totalTributos: 0, totalAPagar: 0, receitaBase: receitaBruta, cargaEfetiva: 0, memoria: [], alertas: ['Obrigatório Lucro Real acima de R$ 78 mi.'], } …
  ```
- **calcularLucroReal(input: InputLucroReal)** — `src/lib/tributario/calculadora/lucro-real.ts`
  ```
  const memoria: LinhaMemoria[] = []; const alertas: string[] = []; const receitaBruta = input.receitas.receitaBrutaAnual; const receitaLiquida = Math.max( 0, receitaBruta - (input.receitas.devolucoes ?? 0) - (input.receitas.descontosIncondicionais ?? 0) ); // === LALUR Parte A === const somaAdicoes = (input.lalur.adicoesMultas ?? 0) + (input.lalur.adicoesBrindes ?? 0) + (input.lalur.adicoesProvisoes ?? 0) + (input.lalur.adicoesDoacoes ?? 0) + (input.lalur.adicoesOutras ?? 0); const somaExclusoes …
  ```
- **calcularReformaTributaria(input: InputReforma)** — `src/lib/tributario/calculadora/reforma-tributaria.ts`
  ```
  const memoria: LinhaMemoria[] = []; const alertas: string[] = []; const ano = input.anoReferencia; const fase = obterFase(ano); const reducao = input.regimeEspecialReducao ?? 0; const receita = input.receitas.receitaBrutaAnual; const creditos = input.creditos ?? 0; const cbsAliq = (input.aliquotaCbsAlvo ?? fase.cbs) * (1 - reducao); const ibsAliq = (input.aliquotaIbsAlvo ?? fase.ibs) * (1 - reducao); const cbsDebito = receita * cbsAliq; const ibsDebito = receita * ibsAliq; const cbsCredito = cre …
  ```
- **calcularAliquotaEfetiva(rbt12: number, faixas: FaixaSimples[])** — `src/lib/tributario/calculadora/simples-nacional.ts`
  ```
  aliq: number; faixa: FaixaSimples
  ```
- **calcularSimplesNacional(input: InputSimples)** — `src/lib/tributario/calculadora/simples-nacional.ts`
  ```
  const memoria: LinhaMemoria[] = []; const alertas: string[] = []; const receitaBruta = input.receitas.receitaBrutaAnual; if (input.rbt12 > LIMITE_ANUAL) { return { regime: 'simples_nacional', nome: 'Simples Nacional', elegivel: false, motivoInelegibilidade: `RBT12 > R$ ${LIMITE_ANUAL.toLocaleString('pt-BR')}`, tributos: [], retencoesCompensadas: 0, totalTributos: 0, totalAPagar: 0, receitaBase: receitaBruta, cargaEfetiva: 0, memoria: [], alertas: ['Exclusão obrigatória do Simples.'], }; } // Fat …
  ```
- **gerarAlertasCatalogos(entrada: EntradaAlertasCatalogos)** — `src/lib/tributario/catalogos/alertas.ts`
  ```
  const { ufs, interestaduais, faixas, itensIss, ncms } = entrada; const alertas: AlertaCatalogo[] = []; const vazio = (catalogo: CatalogoId, registros: number): boolean => { if (registros > 0) return false; alertas.push( montar( catalogo, TITULOS_CATALOGO[catalogo], 'catalogo_vazio', null, 0, `${TITULOS_CATALOGO[catalogo]}: catálogo sem registros no banco — o motor opera apenas com as tabelas embarcadas` ) ); return true; }; // --- UFs ------------------------------------------------------------- …
  ```
- **validarMarcadorFcp(ufsBanco: readonly UfCatalogo[])** — `src/lib/tributario/catalogos/coerencia-ufs.ts`
  ```
  return ufsBanco .filter((u) => u.possui_fcp !== Number(u.aliquota_fcp) > 0) .map((u) => `${u.sigla}: possui_fcp=${u.possui_fcp} mas aliquota_fcp=${u.aliquota_fcp}`);
  ```
- **validarInterestaduais(ufs: readonly UfCatalogo[], aliquotas: readonly AliquotaInterestadualCatalogo[])** — `src/lib/tributario/catalogos/painel.ts`
  ```
  const problemas: string[] = []; const porSigla = new Map(ufs.map((u) => [u.sigla, u])); const vistos = new Set<string>(); for (const a of aliquotas) { const chave = `${a.uf_origem}->${a.uf_destino}`; if (vistos.has(chave)) { problemas.push(`${chave}: par duplicado no catálogo`); continue; } vistos.add(chave); if (a.uf_origem === a.uf_destino) { problemas.push(`${chave}: operação interna não deve constar no catálogo interestadual`); continue; } const origem = porSigla.get(a.uf_origem); const dest …
  ```
- **serializarValor(valor: number | string | null | undefined)** — `src/lib/tributario/catalogos/rejeicoes-auditoria.ts`
  ```
  if (valor === null || valor === undefined) return null; return String(valor);
  ```
- **calcularSaudeCatalogos(entrada: EntradaSaudeCatalogos)** — `src/lib/tributario/catalogos/saude.ts`
  ```
  const maxExemplos = entrada.maxExemplos ?? 3; const criticos = Math.max(0, entrada.alertas?.criticos ?? 0); const atencoes = Math.max(0, entrada.alertas?.atencoes ?? 0); const divergencias = Math.max(0, entrada.alertas?.total ?? criticos + atencoes); const catalogosAfetados = entrada.alertas?.catalogosAfetados ?? []; const rejeicoesPorOverlay: RejeicaoOverlayResumo[] = (Object.keys(TITULOS_OVERLAY) as OverlayId[]) .map((overlay) => { const mensagens = entrada.rejeicoes?.[overlay] ?? []; return { …
  ```
- **calcularVencimento(periodoApuracao: string, regra: RegraVencimento)** — `src/lib/tributario/darf/vencimento.ts`
  ```
  const [ano, mes] = parsePeriodo(periodoApuracao); const proximo = new Date(Date.UTC(ano, mes, 1)); // mês seguinte (mes é 1-based) let alvo: Date; if (regra === 'ultimo_dia_util_mes_seguinte') { alvo = new Date(Date.UTC(proximo.getUTCFullYear(), proximo.getUTCMonth() + 1, 0)); } else { const dia = regra === 'dia_25_mes_seguinte' ? 25 : 20; alvo = new Date(Date.UTC(proximo.getUTCFullYear(), proximo.getUTCMonth(), dia)); } return toISO(anteciparDiaUtil(alvo));
  ```
- **calcularAcrescimos(params: { readonly principal: number; readonly vencimento: string; readonly dataPagamento: string; readonly selicMensal?)** — `src/lib/tributario/darf/vencimento.ts`
  ```
  const { principal, vencimento, dataPagamento, selicMensal, selicPadraoMensal } = params; const dias = diasAtraso(vencimento, dataPagamento); const base = Math.max(0, principal); if (dias === 0 || base === 0) { return { diasAtraso: dias, multaMora: 0, percentualMulta: 0, juros: 0, percentualJuros: 0 }; } const percentualMulta = Math.min(dias * MULTA_MORA_DIARIA, MULTA_MORA_TETO); const percentualJuros = selicAcumulada( vencimento, dataPagamento, selicMensal, selicPadraoMensal ?? SELIC_PADRAO_MENS …
  ```
- **round2(v: number)** — `src/lib/tributario/darf/vencimento.ts`
  ```
  return Math.round((v + Number.EPSILON) * 100) / 100;
  ```
- **validarNcmExatoRegra(ncm: string)** — `src/lib/tributario/elisao/regras-creditos.ts`
  ```
  if (ncm.trim() === '') return null; if (!/^[\d.\s]+$/.test(ncm)) return 'NCM deve conter apenas dígitos (ex.: 3923.50.00)'; const d = soDigitos(ncm); if (d.length !== NCM_TAMANHO) return 'NCM deve ter 8 dígitos'; return null;
  ```
- **validarPrefixoNcmRegra(prefixo: string)** — `src/lib/tributario/elisao/regras-creditos.ts`
  ```
  if (prefixo.trim() === '') return null; if (!/^[\d.\s]+$/.test(prefixo)) return 'Prefixo deve conter apenas dígitos (ex.: 3923)'; const d = soDigitos(prefixo); if (d.length < PREFIXO_NCM_MIN || d.length > NCM_TAMANHO) { return `Prefixo deve ter de ${PREFIXO_NCM_MIN} a ${NCM_TAMANHO} dígitos`; } return null;
  ```
- **validarCstCsosnRegra(cst: string)** — `src/lib/tributario/elisao/regras-creditos.ts`
  ```
  const t = cst.trim(); if (t === '') return null; return /^\d{2,3}$/.test(t) ? null : 'CST deve ter 2 dígitos ou CSOSN 3 dígitos';
  ```
- **calcularCreditoRegra(valorBase: number, aliquota: number | null | undefined)** — `src/lib/tributario/elisao/regras-creditos.ts`
  ```
  if (aliquota === null || aliquota === undefined || !Number.isFinite(aliquota)) return null; if (!Number.isFinite(valorBase) || valorBase <= 0) return 0; return Math.round(((valorBase * aliquota) / 100 + Number.EPSILON) * 100) / 100;
  ```
- **aplicarRegraAoCredito(credito: CreditoParaRegra, regras: readonly RegraCreditoCalculavel[])** — `src/lib/tributario/elisao/regras-creditos.ts`
  ```
  const escolhida = selecionarRegra(regras, credito); if (!escolhida) return null; const { regra } = escolhida; const calculado = credito.valor_base > 0 ? calcularCreditoRegra(credito.valor_base, regra.aliquota) : null; return { regra_id: regra.id, metodologia_aplicada: regra.metodologia?.trim() || regra.nome, valor_credito_calculado: calculado, especificidade: escolhida.especificidade, };
  ```
- **arredondar(valor: number)** — `src/lib/tributario/folha/encargos.ts`
  ```
  Math.round(valor * 100) / 100;
  ```
- **calcularRatAjustado(ratNominal: number, fap?: number)** — `src/lib/tributario/folha/encargos.ts`
  ```
  const bruto = ratNominal * normalizarFap(fap); return Math.min(RAT_AJUSTADO_MAXIMO, Math.max(RAT_AJUSTADO_MINIMO, bruto));
  ```
- **calcularEncargosPatronais(input: InputEncargosPatronais, cnae?: string | null)** — `src/lib/tributario/folha/encargos.ts`
  ```
  const alertas: string[] = []; const linhas: LinhaEncargo[] = []; const proLabore = sanitizar(input.proLabore); const folhaTotal = sanitizar(input.folha); // Pró-labore integra a CPP, mas não RAT/Terceiros/FGTS (IN RFB 2.110/22, art. 32). const baseRatTerceiros = Math.max(0, folhaTotal - Math.min(proLabore, folhaTotal)); const baseCpp = folhaTotal; const ratNominal = resolverRatNominal(input, cnae); const fap = normalizarFap(input.fap); const ratAjustado = calcularRatAjustado(ratNominal, input.fa …
  ```
- **arredondar(v: number)** — `src/lib/tributario/icms/overlay-mva.ts`
  ```
  return Math.round(v * 1e6) / 1e6;
  ```
- **aplicarOverlayMvaSt(entrada: EntradaOverlayMva)** — `src/lib/tributario/icms/overlay-mva.ts`
  ```
  const referencia = entrada.referencia ?? null; const rejeitadas: RejeicaoMva[] = []; const bloqueadas: BloqueioMva[] = []; const aplicadas: EntradaMvaSt[] = []; const indice: IndiceMvaSt = {}; // 1) Signatárias por protocolo — sem UF válida o protocolo não produz efeito. const origensPorProtocolo = new Map<string, Set<UF>>(); const destinosPorProtocolo = new Map<string, Set<UF>>(); for (const registro of entrada.ufs ?? []) { const protocolo = (registro?.protocolo_id ?? '').toString().trim(); if …
  ```
- **arredondar(v: number)** — `src/lib/tributario/icms/overlay.ts`
  ```
  return Math.round(v * 1e6) / 1e6;
  ```
- **aplicarOverlayUfs(registros: readonly RegistroUfBanco[], base: Record<UF, AliquotaUf> = ALIQUOTAS_UF)** — `src/lib/tributario/icms/overlay.ts`
  ```
  const tabela = Object.fromEntries( Object.entries(base).map(([uf, dados]) => [uf, { ...dados }]) ) as Record<UF, AliquotaUf>; const aplicadas: AplicacaoOverlay[] = []; const rejeitadas: RejeicaoOverlay[] = []; const vistos = new Set<string>(); for (const registro of registros) { const sigla = (registro?.sigla ?? '').toString().trim().toUpperCase(); if (!isUF(sigla)) { rejeitadas.push({ sigla, motivo: 'uf_desconhecida', valor: registro?.aliquota_interna_padrao ?? null, }); continue; } if (vistos. …
  ```
- **round2(valor: number)** — `src/lib/tributario/icms/st.ts`
  ```
  if (!Number.isFinite(valor)) return 0; return Math.round((valor + Number.EPSILON) * 100) / 100;
  ```
- **calcularMvaAjustada(input: InputMvaAjustada)** — `src/lib/tributario/icms/st.ts`
  ```
  const mvaOriginal = Math.max(0, Number.isFinite(input.mvaOriginal) ? input.mvaOriginal : 0); const inter = rate(input.aliquotaInterestadual); const intra = rate(input.aliquotaInterna); // Alíquota interna de 100% tornaria o denominador nulo — degrada para a MVA original. if (intra >= 1) return mvaOriginal; // Interestadual maior que a interna produziria MVA menor que a original; // a fórmula continua válida, mas nunca deve gerar MVA negativa. const ajustada = ((1 + mvaOriginal) * (1 - inter)) / …
  ```
- **calcularIcmsSt(input: InputIcmsSt)** — `src/lib/tributario/icms/st.ts`
  ```
  const alertas: string[] = []; const linhas: LinhaIcms[] = []; const valorProduto = money(input.valorProduto); const frete = money(input.frete); const seguro = money(input.seguro); const outras = money(input.outrasDespesas); const ipi = money(input.ipi); const descontos = money(input.descontos); const operacaoInterestadual = input.ufOrigem !== input.ufDestino; const bruto = valorProduto + frete + seguro + outras; if (descontos > bruto) { alertas.push('Desconto informado supera o valor da operação …
  ```
- **calcularDifal(input: InputDifal)** — `src/lib/tributario/icms/st.ts`
  ```
  const alertas: string[] = []; const linhas: LinhaIcms[] = []; const valorOperacao = money(input.valorOperacao); const operacaoInterestadual = input.ufOrigem !== input.ufDestino; const contribuinte = input.destinatarioContribuinte ?? false; const aliquotaInterestadual = input.aliquotaInterestadual !== undefined ? rate(input.aliquotaInterestadual) : resolverAliquotaInterestadual(input.ufOrigem, input.ufDestino, input.origem); const aliquotaInternaDestino = input.aliquotaInternaDestino !== undefine …
  ```
- **round2(v: number)** — `src/lib/tributario/ipi-iss/ipi.ts`
  ```
  Math.round((v + Number.EPSILON) * 100) / 100;
  ```
- **calcularIpi(input: InputIpi)** — `src/lib/tributario/ipi-iss/ipi.ts`
  ```
  const alertas: string[] = []; const memoria: LinhaMemoria[] = []; const valorProduto = nonNeg(input.valorProduto); const frete = nonNeg(input.frete); const seguro = nonNeg(input.seguro); const outras = nonNeg(input.outrasDespesas); const descontos = nonNeg(input.descontosIncondicionais); const contribuinte = input.contribuinte ?? true; const tipi = input.ncm ? buscarTipi(input.ncm) : undefined; if (input.ncm && !tipi) { alertas.push( `NCM ${normalizarNcm(input.ncm)} não catalogado na TIPI embarc …
  ```
- **round2(v: number)** — `src/lib/tributario/ipi-iss/iss.ts`
  ```
  Math.round((v + Number.EPSILON) * 100) / 100;
  ```
- **calcularIss(input: InputIss)** — `src/lib/tributario/ipi-iss/iss.ts`
  ```
  const alertas: string[] = []; const memoria: LinhaMemoria[] = []; const item = buscarItemLc116(input.itemLc116); if (!item) { throw new Error( `Item ${input.itemLc116} não encontrado na lista anexa da LC 116/2003 embarcada.` ); } const valorServico = nonNeg(input.valorServico); const materiais = nonNeg(input.materiais); const subempreitadas = nonNeg(input.subempreitadas); let deducoes = 0; if (item.permiteDeducaoMateriais) { deducoes = Math.min(materiais + subempreitadas, valorServico); if (mate …
  ```
- **arredondar(v: number)** — `src/lib/tributario/ipi-iss/overlay-ncm.ts`
  ```
  return Math.round(v * 1e6) / 1e6;
  ```
- **aplicarOverlayNcm(registros: readonly RegistroNcmBanco[], base: readonly ItemTipi[] = TIPI)** — `src/lib/tributario/ipi-iss/overlay-ncm.ts`
  ```
  const tabela: Record<string, ItemTipi> = {}; for (const item of base) tabela[normalizarNcm(item.ncm)] = { ...item }; const aplicadas: AplicacaoNcm[] = []; const adicionados: string[] = []; const rejeitadas: RejeicaoNcm[] = []; const vistos = new Set<string>(); for (const registro of registros ?? []) { const bruto = (registro?.codigo ?? '').toString(); const codigo = normalizarNcm(bruto); if (codigo.length !== 8) { rejeitadas.push({ ncm: bruto.trim(), motivo: 'codigo_invalido', valor: codigo.leng …
  ```
- **round2(v: number)** — `src/lib/tributario/irpj-csll/apurar.ts`
  ```
  Math.round((v + Number.EPSILON) * 100) / 100;
  ```
- **calcularAdicional(base: number, meses: number)** — `src/lib/tributario/irpj-csll/apurar.ts`
  ```
  const limite = LIMITE_ADICIONAL_MENSAL * Math.max(1, meses); return round2(positivo(base - limite) * ALIQUOTA_ADICIONAL_IRPJ);
  ```
- **round2(v: number)** — `src/lib/tributario/monofasico/calcular.ts`
  ```
  Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
  ```
- **calcularItemMonofasico(item: ItemMonofasico, posicaoPadrao: PosicaoCadeia, regime: RegimeApuracaoPisCofins)** — `src/lib/tributario/monofasico/calcular.ts`
  ```
  const posicao = item.posicao ?? posicaoPadrao; const receita = Number.isFinite(item.receita) && item.receita > 0 ? item.receita : 0; const normal = aliquotasRegimeNormal(regime); const totalRegimeNormal = round2(receita * (normal.pis + normal.cofins)); const classificacao = classificarNcmMonofasico(item.ncm); if (!classificacao) { const pis = round2(receita * normal.pis); const cofins = round2(receita * normal.cofins); return { ncm: item.ncm, descricao: item.descricao ?? 'NCM não monofásico', re …
  ```
- **calcularMixMonofasico(itens: ItemMonofasico[], posicaoPadrao: PosicaoCadeia = 'revenda', regime: RegimeApuracaoPisCofins = 'presumido')** — `src/lib/tributario/monofasico/calcular.ts`
  ```
  const resultados = itens.map((i) => calcularItemMonofasico(i, posicaoPadrao, regime)); const alertas: string[] = []; let receitaTotal = 0; let receitaMonofasica = 0; let pisMonofasico = 0; let cofinsMonofasico = 0; let totalSeRegimeNormal = 0; for (const r of resultados) { receitaTotal += r.receita; if (r.monofasico) { receitaMonofasica += r.receita; pisMonofasico += r.pis; cofinsMonofasico += r.cofins; totalSeRegimeNormal += r.totalRegimeNormal; } if (r.alerta) alertas.push(r.alerta); } const t …
  ```
- **aplicarOverlayMonofasico(registros: readonly RegistroNcmMonofasicoBanco[])** — `src/lib/tributario/monofasico/overlay-monofasico.ts`
  ```
  const override: Record<string, boolean> = {}; const descricoes: Record<string, string> = {}; const inclusoes: InclusaoMonofasica[] = []; const exclusoes: ExclusaoMonofasica[] = []; const rejeitadas: RejeicaoMonofasico[] = []; const vistos = new Set<string>(); for (const registro of registros ?? []) { const bruto = (registro?.codigo ?? '').toString(); const codigo = normalizarNcm(bruto); if (codigo.length !== 8) { rejeitadas.push({ ncm: bruto.trim(), motivo: 'codigo_invalido', valor: codigo.lengt …
  ```
- **calcularRBT12(hist: FaturamentoMes[], ano: number, mes: number)** — `src/lib/tributario/motor/base.ts`
  ```
  if (!hist?.length) return 0; const ord = [...hist].sort((a, b) => (a.ano !== b.ano ? b.ano - a.ano : b.mes - a.mes)); const ant = ord.filter((f) => f.ano < ano || (f.ano === ano && f.mes < mes)); if (!ant.length) return 0; const u12 = ant.slice(0, 12); const soma = u12.reduce((a, f) => a + (f.receita_bruta || 0), 0); return u12.length < 12 ? (soma / u12.length) * 12 : soma;
  ```
- **calcularFolha12m(hist: FolhaMes[], ano: number, mes: number)** — `src/lib/tributario/motor/base.ts`
  ```
  if (!hist?.length) return 0; const ord = [...hist].sort((a, b) => (a.ano !== b.ano ? b.ano - a.ano : b.mes - a.mes)); const ant = ord.filter((f) => f.ano < ano || (f.ano === ano && f.mes < mes)); const u12 = ant.slice(0, 12); const soma = u12.reduce((a, f) => a + (f.total_folha || 0), 0); return u12.length < 12 && u12.length > 0 ? (soma / u12.length) * 12 : soma;
  ```
- **round1(v: number)** — `src/lib/tributario/obrigacoes/alertas.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **round2(v: number)** — `src/lib/tributario/obrigacoes/alertas.ts`
  ```
  Math.round(v * 100) / 100;
  ```
- **calcularPrazo(obrigacao: Obrigacao, competencia: string)** — `src/lib/tributario/obrigacoes/calendario.ts`
  ```
  const regra = obrigacao.regra; if (regra.tipo === 'dia_fixo_anual') { const ano = Number(/^(\d{4})/.exec(competencia.trim())?.[1]); if (!Number.isFinite(ano)) throw new Error(`Exercício inválido: "${competencia}"`); return toISO(ultimoDiaUtil(ano + 1, regra.mes)); } // Marco de data fixa (RT: NF-e com grupo, CBS plena, etc.) if (regra.tipo === 'data_fixa') { return regra.data; } const [ano, mes] = parsePeriodo(competencia); const alvoMes = mes + regra.mesesApos; // 1-based, pode extrapolar 12 co …
  ```
- **gerarCalendario(params: GerarCalendarioParams)** — `src/lib/tributario/obrigacoes/calendario.ts`
  ```
  const { competencias, regime, hoje, entregues, somente } = params; const filtro = somente ? new Set(somente) : null; const itens: ItemCalendario[] = []; const vistos = new Set<string>(); for (const obrigacao of OBRIGACOES) { if (filtro && !filtro.has(obrigacao.id)) continue; const aplicavel = regime === 'todos' || obrigacao.regimes.includes('todos') || obrigacao.regimes.includes(regime); if (!aplicavel) continue; for (const competencia of competencias) { if (!/^\d{4}-\d{2}$/.test(competencia)) c …
  ```
- **calcularMultaAtraso(params: { readonly obrigacaoId: string; readonly prazo: string; readonly dataEntrega: string; /** Faturamento do período)** — `src/lib/tributario/obrigacoes/calendario.ts`
  ```
  const obrigacao = buscarObrigacao(params.obrigacaoId); if (!obrigacao) throw new Error(`Obrigação desconhecida: ${params.obrigacaoId}`); const diasAtraso = Math.max(0, diasEntre(params.prazo, params.dataEntrega)); if (diasAtraso === 0) { return { diasAtraso: 0, mesesAtraso: 0, percentual: 0, valorCalculado: 0, valorDevido: 0, aplicouPiso: false, aplicouTeto: false, }; } const mesesAtraso = Math.ceil(diasAtraso / 30); const base = Math.max(0, params.baseCalculo ?? 0); if (obrigacao.baseMulta === …
  ```
- **round1(v: number)** — `src/lib/tributario/obrigacoes/comparativo.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **round1(v: number)** — `src/lib/tributario/obrigacoes/conformidade.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **round2(v: number)** — `src/lib/tributario/obrigacoes/conformidade.ts`
  ```
  Math.round(v * 100) / 100;
  ```
- **calcularConformidade(itens: readonly ItemCalendario[], registros: readonly RegistroEntrega[] = [])** — `src/lib/tributario/obrigacoes/conformidade.ts`
  ```
  const indice = new Map<string, RegistroEntrega>(); for (const r of registros) indice.set(chave(r.obrigacaoId, r.competencia), r); let entregues = 0; let dispensadas = 0; let retificadas = 0; let entreguesComAtraso = 0; let vencidasPendentes = 0; let venceHoje = 0; let pendentesNoPrazo = 0; let multaRegistrada = 0; let pesoObtido = 0; const porOrgao = new Map<Orgao, { total: number; vencidas: number; peso: number }>(); const criticos: ItemCalendario[] = []; for (const item of itens) { const regis …
  ```
- **round1(v: number)** — `src/lib/tributario/obrigacoes/historico.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **round2(v: number)** — `src/lib/tributario/obrigacoes/historico.ts`
  ```
  Math.round(v * 100) / 100;
  ```
- **competenciaValida(valor: string)** — `src/lib/tributario/obrigacoes/historico.ts`
  ```
  return COMPETENCIA_RE.test(valor);
  ```
- **emailValido(valor: unknown)** — `src/lib/tributario/obrigacoes/preferencias-digest.ts`
  ```
  if (typeof valor !== 'string') return ''; const limpo = valor.trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) ? limpo : '';
  ```
- **round1(v: number)** — `src/lib/tributario/obrigacoes/projecao.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **round3(v: number)** — `src/lib/tributario/obrigacoes/projecao.ts`
  ```
  Math.round(v * 1000) / 1000;
  ```
- **round1(v: number)** — `src/lib/tributario/obrigacoes/serie-comparativa.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **scoreValido(valor: unknown)** — `src/lib/tributario/obrigacoes/serie-comparativa.ts`
  ```
  const n = typeof valor === 'number' ? valor : Number(valor); if (!Number.isFinite(n)) return null; return round1(Math.min(100, Math.max(0, n)));
  ```
- **round2(v: number)** — `src/lib/tributario/pis-cofins/creditos.ts`
  ```
  Math.round((v + Number.EPSILON) * 100) / 100;
  ```
- **validarPadrao(entrada: { cst?: string | null; cclasstrib?: string | null; ncm?: string | null; })** — `src/lib/tributario/produtos/cclasstrib-padrao.ts`
  ```
  const cst = normalizarCodigo(entrada.cst, 3); const cclasstrib = normalizarCodigo(entrada.cclasstrib, 6); if (cst.length !== 3) return 'Informe o CST com 3 digitos.'; if (cclasstrib.length !== 6) return 'Informe o cClassTrib com 6 digitos.'; const ncm = (entrada.ncm ?? '').replace(/\D/g, ''); if (ncm.length !== 0 && ncm.length !== 8) return 'NCM deve ter 8 digitos (ou ficar vazio).'; return null;
  ```
- **validarCoerenciaCst(entrada: { cst?: string | null; cclasstrib?: string | null }, opcoes: readonly { cst: string; cclasstrib: string }[])** — `src/lib/tributario/produtos/cclasstrib-padrao.ts`
  ```
  const cclasstrib = normalizarCodigo(entrada.cclasstrib, 6); if (cclasstrib.length !== 6 || opcoes.length === 0) return null; const referencia = opcoes.find((o) => normalizarCodigo(o.cclasstrib, 6) === cclasstrib); if (!referencia) return null; const cst = normalizarCodigo(entrada.cst, 3); const cstReferencia = normalizarCodigo(referencia.cst, 3); if (cst === cstReferencia) return null; return `O cClassTrib ${cclasstrib} usa CST ${cstReferencia} no catalogo da RFB (informado: ${cst || 'vazio'}).` …
  ```
- **totalAlertas(nfes: NotaComAlertas[])** — `src/lib/tributario/relatorio-pdf/alertas-fiscais.ts`
  ```
  
  ```
- **gerarAlertasFiscaisPdf(nfes: NotaComAlertas[])** — `src/lib/tributario/relatorio-pdf/alertas-fiscais.ts`
  ```
  const { jsPDF, autoTable } = await carregarJsPDF(); const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' }); const largura = doc.internal.pageSize.getWidth(); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('Alertas fiscais da importacao de XML', 14, 16); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); const resumo = `${totalAlertas(nfes)} alerta(s) em ${nfes.length} nota(s)`; doc.text(resumo, 14, 22); doc.text( 'Fundamentacao: …
  ```
- **gerarGraficoComparativoBase64(decisao: ResultadoDecisao)** — `src/lib/tributario/relatorio-pdf/charts.ts`
  ```
  if (typeof document === 'undefined') return null; const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 400; const ctx = canvas.getContext('2d'); if (!ctx) return null; const cenarios = decisao.cenarios.filter((c) => c.elegivel); if (cenarios.length === 0) return null; const maxValor = Math.max(...cenarios.map((c) => c.totalTributos)); const padding = { top: 60, right: 40, bottom: 40, left: 200 }; const chartW = canvas.width - padding.left - padding.right; const ch …
  ```
- **gerarTimelineReformaBase64(parametros: ParametrosSimulacao)** — `src/lib/tributario/relatorio-pdf/charts.ts`
  ```
  if (typeof document === 'undefined') return null; const proj = projetarReforma({ faturamentoAnual: parametros.faturamentoAnual, percentualServicos: parametros.percentualServicos ?? 50, pisCofinsAtual: 9.25, icmsAtual: 18, issAtual: 5, }); const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 380; const ctx = canvas.getContext('2d'); if (!ctx) return null; const padding = { top: 60, right: 40, bottom: 50, left: 60 }; const chartW = canvas.width - padding.left - padd …
  ```
- **gerarRelatorioPdfExecutivo(opts: OpcoesRelatorio)** — `src/lib/tributario/relatorio-pdf/executivo.ts`
  ```
  const { jsPDF, autoTable } = await carregarJsPDF(); const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const pageWidth = doc.internal.pageSize.getWidth(); const pageHeight = doc.internal.pageSize.getHeight(); // ============================================ // CAPA — Branding empresa // ============================================ doc.setFillColor(15, 23, 42); doc.rect(0, 0, pageWidth, pageHeight, 'F'); doc.setFillColor(59, 130, 246); doc.rect(0, 80, pageWidth, 4, 'F'); doc.setTextColor(255, 25 …
  ```
- **gerarPdfMemorialCalculo(resultado: ResultadoCalculadora, ativo: ResultadoRegime, empresa: DadosEmpresa)** — `src/lib/tributario/relatorio-pdf/memorial.ts`
  ```
  const { jsPDF, autoTable } = await carregarJsPDF(); const doc = new jsPDF({ unit: 'mm', format: 'a4' }); // Capa doc.setFontSize(18); doc.setTextColor(30, 30, 30); doc.text('Memorial de Cálculo Tributário', 20, 25); doc.setFontSize(10); doc.setTextColor(90, 90, 90); doc.text(`Empresa: ${empresa.nome}`, 20, 35); if (empresa.cnpj) doc.text(`CNPJ: ${empresa.cnpj}`, 20, 41); doc.text(`Período: ${empresa.periodo ?? new Date().getFullYear()}`, 20, 47); doc.text(`Regime analisado: ${ativo.nome}`, 20, 5 …
  ```
- **scoreColor(score: number)** — `src/pages/BenchmarkingSetorial.tsx`
  ```
  if (score >= 70) return 'text-success'; if (score >= 40) return 'text-warning'; return 'text-destructive';
  ```
- **matchesScore(()** — `src/pages/Clientes.tsx`
  ```
  if (scoreFilter === 'all') return true; const score = c.score || 0; switch (scoreFilter) { case 'excelente': return score >= 800; case 'bom': return score >= 600 && score < 800; case 'regular': return score >= 400 && score < 600; case 'critico': return score < 400; default: return true; }
  ```
- **calc(pred: (dias: number)** — `src/pages/DashboardReceber.tsx`
  ```
  boolean) =>
  ```
- **gerarModelo(modelo: ModeloRelatorio)** — `src/pages/Relatorios.tsx`
  ```
  if (!MODELOS_EXPORTAVEIS.includes(modelo.id)) return; void handleExport('pdf');
  ```
- **validate()** — `src/pages/ResetPassword.tsx`
  ```
  const newErrors: { password?: string; confirm?: string } = {}; if (!password) { newErrors.[REDACTED]; } else { const erro = erroSenhaForte(password); if (erro) newErrors.password = erro; } if (!confirmPassword) { newErrors.confirm = 'Confirmação de senha é obrigatória'; } else if (password !== confirmPassword) { newErrors.confirm = 'As senhas não coincidem'; } setErrors(newErrors); return Object.keys(newErrors).length === 0;
  ```
- **applyPreset(dias: number)** — `src/pages/admin/AuditSsoProfileSync.tsx`
  ```
  setFromIso(subDays(new Date(), dias).toISOString()); setToIso(new Date().toISOString());
  ```
- **computeDivergence(d?: DiagnosticState)** — `src/pages/configuracoes/filtros-salvos/helpers.ts`
  ```
  if (!d || d.remote === 'loading' || d.syncing) return { direction: 'unknown', reason: 'Carregando…' }; if (d.remote === 'error') return { direction: 'unknown', reason: 'Erro ao ler conta' }; const hasRemote = d.remote === 'ok'; const hasLocal = d.local === 'ok'; if (!hasRemote && !hasLocal) return { direction: 'none', reason: 'Sem filtros salvos' }; if (hasRemote && !hasLocal) return { direction: 'remote-only', reason: 'Existe na conta, ausente neste dispositivo' }; if (!hasRemote && hasLocal) r …
  ```
- **validarCampos(f: CampoInput)** — `src/pages/tributario/CalculadoraTributaria.helpers.ts`
  ```
  const r = camposSchema.safeParse(f); if (r.success) return []; const campos = r.error.issues.map((i) => i.path[0] as keyof CampoInput); return [ ...new Set(campos.map((c) => FAIXA_ACEITA[c] ?? 'Valores em R$ não podem ser negativos')), ];
  ```
- **CalculadoraTributaria()** — `src/pages/tributario/CalculadoraTributaria.tsx`
  ```
  const [form, setForm] = useState<CampoInput>(DEFAULT_INPUT); const [regimeSelecionado, setRegimeSelecionado] = useState<string>('lucro_real'); const [salvando, setSalvando] = useState(false); const [usarDadosReais, setUsarDadosReais] = useState(false); const queryClient = useQueryClient(); const empresasQuery = useAllEmpresas(); const empresas = empresasQuery.data ?? []; const [empresaId, setEmpresaId] = useState<string | undefined>(); const empresaSelecionada = empresas.find((e) => e.id === emp …
  ```
- **CalculoIvaPage()** — `src/pages/tributario/CalculoIva.tsx`
  ```
  return ( <div className="relative min-h-screen"> <PageBackground /> <div className="container mx-auto p-6 relative z-10"> <PageHeader title="Calculadora de IVA" subtitle="CBS e IBS sobre o faturamento anual, ano a ano do cronograma da LC 214/2025." badge="Reforma Tributária" icon={Calculator} gradientFrom="from-blue-600" gradientVia="via-primary" gradientTo="to-emerald-500" /> <CalculoIvaPanel /> </div> </div> );
  ```
- **emailValido(valor: string)** — `src/pages/tributario/PreferenciasDigest.tsx`
  ```
  valor === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
  ```
- **formatarValor(chave: string, valor: Json)** — `src/pages/tributario/oportunidades-elisao/catalogo/catalogo-schema.ts`
  ```
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não'; if (typeof valor === 'number') { return chave === 'custo_estimado' || chave.includes('minim') ? valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : valor.toLocaleString('pt-BR'); } if (Array.isArray(valor)) return valor.map((i) => String(i)).join(', '); return String(valor);
  ```
- **aplicarSugerida()** — `src/pages/tributario/oportunidades-elisao/regras-creditos/RegraAplicadaCredito.tsx`
  ```
  const aplicacao = aplicarRegraAoCredito(credito, ativas); if (aplicacao) aplicar.mutate({ id: credito.id, empresaId: credito.empresa_id, aplicacao });
  ```
- **aplicarOrdemBeneficios(reducoes: number[])** — `src/types/reforma-tributaria/regimes.ts`
  ```
  let base = 1; for (const r of reducoes) { base = base * (1 - r / 100); } return (1 - base) * 100;
  ```
- **normalizeValidationFields(error: unknown)** — `supabase/functions/_shared/contract-response.ts`
  ```
  if (isZodError(error)) return error.issues.map(normalizeIssue); if (Array.isArray(error)) { return error.flatMap((item) => { if (typeof item !== 'object' || item === null) return []; const candidate = item as Partial<ContractFieldError>; if (!candidate.message) return []; return [ { path: candidate.path ?? '$', message: candidate.message, code: candidate.code ?? 'custom', }, ]; }); } return [];
  ```
- **createValidationErrorResponse(error: unknown, headers: Record<string, string> = {}, message = 'Payload inválido')** — `supabase/functions/_shared/contract-response.ts`
  ```
  const body: ContractValidationError = { code: VALIDATION_ERROR_CODE, message, fields: normalizeValidationFields(error), }; return new Response(JSON.stringify(body), { status: 422, headers: { ...headers, 'Content-Type': 'application/json' }, });
  ```
- **arredondar(valor: number)** — `supabase/functions/_shared/dre-tributaria.ts`
  ```
  return Math.round(valor);
  ```
- **calcularDreTributaria({ receitaBruta, valorImpostos, esfera, }: EntradaDreTributaria)** — `supabase/functions/_shared/dre-tributaria.ts`
  ```
  const receita = Math.max(0, Number(receitaBruta) || 0); const tributos = Math.max(0, Number(valorImpostos) || 0); const usaEsfera = esferaConfiavel(esfera, receita, tributos); const total = usaEsfera ? Number(esfera!.total_tributos) : tributos; const federal = usaEsfera ? Number(esfera!.impostos_federais) : 0; const municipal = usaEsfera ? Number(esfera!.impostos_municipais) : 0; const observacoes: string[] = [ 'CBS, IBS, Imposto Seletivo, PIS, COFINS, ICMS e ISS não são calculados aqui: ' + 'fa …
  ```
- **cancel(reason)** — `supabase/functions/_shared/edge-observability.ts`
  ```
  registrar('cancel', typeof reason === 'string' ? reason : undefined); // Cancela o reader (e não a origem direta): a mesma referência usada // pelo pull é liberada e propaga o cancelamento ao produtor. void reader.cancel(reason);
  ```
- **generateGeneralInvalidPayloads()** — `supabase/functions/_shared/fuzzer.ts`
  ```
  return [ {}, // Empty { unexpected_field: 'malicious_data' }, // Unknown field null, undefined, 'not-even-an-object', Array(100).fill('garbage'), // Large array { id: 'not-a-uuid' }, // Invalid format { amount: 'not-a-number' }, // Invalid type { data: "<script>alert('xss')</script>" }, // Injection attempt { data: "' OR '1'='1" }, // SQLi attempt { payload: 'A'.repeat(10000) }, // Large payload ];
  ```
- **generateSchemaSpecificInvalidPayloads(schema: ZodAnyObject)** — `supabase/functions/_shared/fuzzer.ts`
  ```
  const shape = schema.shape as Record<string, ZodAnyField>; const payloads: FuzzPayload[] = []; // 1. Missing required fields for (const key of Object.keys(shape)) { const payload: Record<string, unknown> = {}; for (const otherKey of Object.keys(shape)) { if (otherKey !== key) { payload[otherKey] = this.getSampleValidValue(shape[otherKey]); } } payloads.push(payload); } // 2. Wrong types for fields for (const key of Object.keys(shape)) { const payload: Record<string, unknown> = {}; for (const k o …
  ```
- **validarZipDiretorioCompleto(nome: string, entradas: string[])** — `supabase/functions/_shared/magic-bytes.ts`
  ```
  if (entradas.some((e) => e === 'META-INF/MANIFEST.MF' || e.endsWith('.class'))) { return `${nome}: zip com estrutura de executável Java não é permitido`; } return null;
  ```
- **validarMagicBytesServidor(nome: string, head: Uint8Array)** — `supabase/functions/_shared/magic-bytes.ts`
  ```
  const tipo = detectarTipo(head); if (EXECUTAVEIS.has(tipo)) { return `${nome}: conteúdo executável não é permitido em uploads`; } const ext = nome.split('.').pop()?.toLowerCase() ?? ''; if (EXTENSOES_BLOQUEADAS.has(ext)) { return `${nome}: extensão .${ext} não é permitida em uploads`; } const esperados = EXTENSAO_PARA_TIPOS[ext]; if (esperados && !esperados.includes(tipo)) { return `${nome}: conteúdo (${tipo}) não corresponde à extensão .${ext}`; } if (tipo === 'zip') { const entradas = entradas …
  ```
- **mascararValor(valor: unknown, profundidade = 0, comSegredos = false)** — `supabase/functions/_shared/sentry-mascara.ts`
  ```
  const texto = comSegredos ? mascararTextoLivro : mascararTexto; if (typeof valor === 'string') return texto(valor); if (valor === null || typeof valor !== 'object') return valor; if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]'; if (Array.isArray(valor)) { return valor.map((item) => mascararValor(item, profundidade + 1, comSegredos)); } if (valor instanceof Error) return { name: valor.name, message: texto(valor.message) }; const saida: Record<string, unknown> = {}; for (const [chave, …
  ```
- **validarChamadasSelect(statement: string)** — `supabase/functions/_shared/sql-write-guard.ts`
  ```
  let alvo = statement; const idxSelect = encontrarKeywordNoNivelSuperior(statement, 'select'); if (idxSelect >= 0) { alvo = statement.slice(idxSelect); } for (const chamada of extrairChamadasDeFuncao(alvo)) { if (chamada.nome === 'pg_sleep') { return 'Função pg_sleep não é permitida no MCP'; } if (chamada.schema && chamada.schema !== 'pg_catalog') { return `Função ${chamada.schema}.${chamada.nome} não está allowlisted para SELECT no MCP`; } const allowlisted = FUNCOES_SELECT_ALLOWLIST.has(chamada …
  ```
- **validarWhereEstrito(statementOriginal: string, statementNormalizado: string)** — `supabase/functions/_shared/sql-write-guard.ts`
  ```
  const where = extrairFaixaWhere(statementOriginal, statementNormalizado); if (!where) return 'Escrita sem WHERE'; if (!where.normalizado) return 'Escrita sem WHERE'; if (/\bor\b/i.test(where.normalizado)) { return 'WHERE com OR exige allow_all_rows:true'; } if (/\b(select|exists)\b/i.test(where.normalizado)) { return 'Subconsulta em escrita exige allow_all_rows:true'; } if (ehTautologia(where.normalizado)) return 'WHERE tautológico'; const termos = separarNoNivelSuperiorComFaixas(where.normaliza …
  ```
- **validarEscritaEscopada(sql: string)** — `supabase/functions/_shared/sql-write-guard.ts`
  ```
  const analise = analisarSqlMcp(sql); if (analise.motivoBloqueio) return analise.motivoBloqueio; if (!analise.escrita) return null; const statement = sql.trim().replace(/;\s*$/, ''); if (analise.comando === 'insert') { if (encontrarKeywordNoNivelSuperior(analise.sqlNormalizado, 'select') < 0) { return null; } const motivoWhere = validarWhereEstrito(statement, analise.sqlNormalizado); if (motivoWhere) { return 'INSERT ... SELECT amplo exige allow_all_rows:true'; } return null; } const motivoWhere …
  ```
- **calcularRBT12(hist: FaturamentoMes[], ano: number, mes: number)** — `supabase/functions/_shared/tributario-logic.ts`
  ```
  if (!hist?.length) return 0; const ord = [...hist].sort((a, b) => (a.ano !== b.ano ? b.ano - a.ano : b.mes - a.mes)); const ant = ord.filter((f) => f.ano < ano || (f.ano === ano && f.mes < mes)); if (!ant.length) return 0; const u12 = ant.slice(0, 12); const soma = u12.reduce((a, f) => a + (f.receita_bruta || 0), 0); return u12.length < 12 ? (soma / u12.length) * 12 : soma;
  ```
- **calcularFolha12m(hist: FolhaMes[], ano: number, mes: number)** — `supabase/functions/_shared/tributario-logic.ts`
  ```
  if (!hist?.length) return 0; const ord = [...hist].sort((a, b) => (a.ano !== b.ano ? b.ano - a.ano : b.mes - a.mes)); const ant = ord.filter((f) => f.ano < ano || (f.ano === ano && f.mes < mes)); const u12 = ant.slice(0, 12); const soma = u12.reduce((a, f) => a + (f.total_folha || 0), 0); return u12.length < 12 && u12.length > 0 ? (soma / u12.length) * 12 : soma;
  ```
- **depoisDoSunset()** — `supabase/functions/_shared/versioned-contract_test.ts`
  ```
  Date.parse(SUNSET_V1);
  ```
- **validarChallengeConsumido(registro: ChallengeArmazenado | null | undefined, esperado: { tipo: TipoChallenge; userId: string }, agora: Date)** — `supabase/functions/_shared/webauthn-regras.ts`
  ```
  ok: true
  ```
- **validarContador(armazenado: number, informado: number)** — `supabase/functions/_shared/webauthn-regras.ts`
  ```
  ok: true; novo: number
  ```
- **validaTimestamp(req: Request)** — `supabase/functions/_shared/webhook-auth.ts`
  ```
  ok: true
  ```
- **valorDoSinal(valorPedido: number | null | undefined, percentual: number | null | undefined)** — `supabase/functions/_shared/credito/regras.ts`
  ```
  if (valorPedido == null || percentual == null) return null; // Em centavos inteiros: 1.005 * 100 em ponto flutuante perderia um centavo. const centavos = Math.round(valorPedido * 100); return Math.round((centavos * Math.round(percentual * 100)) / 10_000) / 100;
  ```
- **arredondar(n: number)** — `supabase/functions/_shared/nfe/itens.ts`
  ```
  return Math.round(n * 100) / 100;
  ```
- **calcularTotais(itens: ItemNFeExtraido[])** — `supabase/functions/_shared/nfe/itens.ts`
  ```
  const soma = (f: (i: ItemNFeExtraido) => number | undefined) => arredondar(itens.reduce((acc, i) => acc + (f(i) ?? 0), 0)); return { vBcIbsCbs: soma((i) => i.vBcIbsCbs), vIbs: soma((i) => i.vIbs), vIbsUf: soma((i) => i.vIbsUf), vIbsMun: soma((i) => i.vIbsMun), vCbs: soma((i) => i.vCbs), vIs: soma((i) => i.vIs), };
  ```
- **round1(v: number)** — `supabase/functions/_shared/obrigacoes/alertas.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **round2(v: number)** — `supabase/functions/_shared/obrigacoes/alertas.ts`
  ```
  Math.round(v * 100) / 100;
  ```
- **calcularPrazo(obrigacao: Obrigacao, competencia: string)** — `supabase/functions/_shared/obrigacoes/calendario.ts`
  ```
  const regra = obrigacao.regra; if (regra.tipo === 'dia_fixo_anual') { const ano = Number(/^(\d{4})/.exec(competencia.trim())?.[1]); if (!Number.isFinite(ano)) throw new Error(`Exercício inválido: "${competencia}"`); return toISO(ultimoDiaUtil(ano + 1, regra.mes)); } // Marco de data fixa (RT: NF-e com grupo, CBS plena, etc.) if (regra.tipo === 'data_fixa') { return regra.data; } const [ano, mes] = parsePeriodo(competencia); const alvoMes = mes + regra.mesesApos; // 1-based, pode extrapolar 12 co …
  ```
- **gerarCalendario(params: GerarCalendarioParams)** — `supabase/functions/_shared/obrigacoes/calendario.ts`
  ```
  const { competencias, regime, hoje, entregues, somente } = params; const filtro = somente ? new Set(somente) : null; const itens: ItemCalendario[] = []; const vistos = new Set<string>(); for (const obrigacao of OBRIGACOES) { if (filtro && !filtro.has(obrigacao.id)) continue; const aplicavel = regime === 'todos' || obrigacao.regimes.includes('todos') || obrigacao.regimes.includes(regime); if (!aplicavel) continue; for (const competencia of competencias) { if (!/^\d{4}-\d{2}$/.test(competencia)) c …
  ```
- **calcularMultaAtraso(params: { readonly obrigacaoId: string; readonly prazo: string; readonly dataEntrega: string; /** Faturamento do período)** — `supabase/functions/_shared/obrigacoes/calendario.ts`
  ```
  const obrigacao = buscarObrigacao(params.obrigacaoId); if (!obrigacao) throw new Error(`Obrigação desconhecida: ${params.obrigacaoId}`); const diasAtraso = Math.max(0, diasEntre(params.prazo, params.dataEntrega)); if (diasAtraso === 0) { return { diasAtraso: 0, mesesAtraso: 0, percentual: 0, valorCalculado: 0, valorDevido: 0, aplicouPiso: false, aplicouTeto: false, }; } const mesesAtraso = Math.ceil(diasAtraso / 30); const base = Math.max(0, params.baseCalculo ?? 0); if (obrigacao.baseMulta === …
  ```
- **round1(v: number)** — `supabase/functions/_shared/obrigacoes/conformidade.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **round2(v: number)** — `supabase/functions/_shared/obrigacoes/conformidade.ts`
  ```
  Math.round(v * 100) / 100;
  ```
- **calcularConformidade(itens: readonly ItemCalendario[], registros: readonly RegistroEntrega[] = [])** — `supabase/functions/_shared/obrigacoes/conformidade.ts`
  ```
  const indice = new Map<string, RegistroEntrega>(); for (const r of registros) indice.set(chave(r.obrigacaoId, r.competencia), r); let entregues = 0; let dispensadas = 0; let retificadas = 0; let entreguesComAtraso = 0; let vencidasPendentes = 0; let venceHoje = 0; let pendentesNoPrazo = 0; let multaRegistrada = 0; let pesoObtido = 0; const porOrgao = new Map<Orgao, { total: number; vencidas: number; peso: number }>(); const criticos: ItemCalendario[] = []; for (const item of itens) { const regis …
  ```
- **round2(v: number)** — `supabase/functions/_shared/obrigacoes/dias-uteis.ts`
  ```
  return Math.round((v + Number.EPSILON) * 100) / 100;
  ```
- **emailValido(valor: unknown)** — `supabase/functions/_shared/obrigacoes/preferencias-digest.ts`
  ```
  if (typeof valor !== 'string') return ''; const limpo = valor.trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) ? limpo : '';
  ```
- **iguaisEmTempoConstante(a: string, b: string)** — `supabase/functions/_shared/promo-tarefas/assinatura.ts`
  ```
  if (a.length !== b.length) return false; let diferenca = 0; for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i); return diferenca === 0;
  ```
- **validarContrato(tipo: string, versao: number, payload: unknown)** — `supabase/functions/_shared/promo-tarefas/contrato.ts`
  ```
  const esquema = ESQUEMAS[chaveDoContrato(tipo, versao)] as Esquema | undefined; if (!esquema) throw new Error(`contrato_nao_registrado: ${tipo} v${versao}`); const c: Coletor = { erros: [], falhas: [] }; conferir(esquema, payload, 'payload', c); return { ok: c.erros.length === 0, erros: c.erros, falhas: c.falhas };
  ```
- **valorNoCaminho(entrada: unknown, caminho: ReadonlyArray<string | number>)** — `supabase/functions/_shared/promo-tarefas/validacao.ts`
  ```
  let atual = entrada; for (const passo of caminho) { if (atual === null || typeof atual !== 'object') return undefined; atual = (atual as Record<string | number, unknown>)[passo]; } return atual;
  ```
- **calcularDigitoVerificadorChave(chave: string)** — `supabase/functions/_shared/sefaz/parser.ts`
  ```
  const pesos = [2, 3, 4, 5, 6, 7, 8, 9]; let soma = 0; for (let i = chave.length - 1, peso = 0; i >= 0; i--, peso++) { soma += Number(chave[i]) * pesos[peso % 8]; } const resto = soma % 11; return resto < 2 ? '0' : String(11 - resto);
  ```
- **payloadValido(schema: ZodTypeAny, dicas: Dicas = {}, caminho = '')** — `supabase/functions/_shared/testing/payload-valido.ts`
  ```
  if (caminho in dicas) return dicas[caminho]; const sub = (s: ZodTypeAny, chave: string) => payloadValido(s, dicas, caminho ? `${caminho}.${chave}` : chave); if (schema instanceof z.ZodEffects) return payloadValido(schema.innerType(), dicas, caminho); if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) { return payloadValido(schema.unwrap(), dicas, caminho); } if (schema instanceof z.ZodCatch) { return payloadValido(schema.removeCatch(), dicas, caminho); } if (schema instanceo …
  ```
- **converterValor(bruto: unknown)** — `supabase/functions/_shared/venda/regras.ts`
  ```
  if (bruto === null || bruto === undefined || bruto === '') return null; const n = typeof bruto === 'number' ? bruto : Number(String(bruto).replace(',', '.')); if (!Number.isFinite(n) || n < 0) return null; return Math.round(n * 100) / 100;
  ```
- **gerarAnaliseFallback(dados: DadosFluxo)** — `supabase/functions/analise-fluxo-ia/index.ts`
  ```
  const insights: Insight[] = []; const acoes: string[] = []; let score = 70; // Análise de cobertura if (dados.dias_cobertura < 7) { insights.push({ tipo: 'alerta', titulo: 'Cobertura de Caixa Crítica', descricao: `Apenas ${dados.dias_cobertura} dias de cobertura. Risco alto de ruptura de caixa.`, impacto: 'Pode comprometer operações essenciais', prioridade: 'alta', }); acoes.push('Antecipar recebíveis com desconto ou negociar linha de crédito emergencial'); score -= 25; } else if (dados.dias_cob …
  ```
- **gerarChaveApi()** — `supabase/functions/api-keys-manage/index.ts`
  ```
  const bytes = crypto.getRandomValues(new Uint8Array(32)); return `pfv2_${bytesParaBase64Url(bytes)}`;
  ```
- **invalidarCredencialBling(adminClient: any, token: any, motivo: string)** — `supabase/functions/bling-proxy/index.ts`
  ```
  const { error } = await adminClient .from('bling_tokens') .update({ invalidado_em: new Date().toISOString(), invalidado_motivo: motivo }) .eq('id', token.id); if (error) { log.error('Falha ao marcar credencial do Bling como inválida:', { error_message: error.message, }); } try { await criarAlerta( adminClient, { tipo: 'integracao', titulo: 'Reconecte o Bling', mensagem: 'O acesso ao Bling desta empresa expirou ou foi revogado. Reconecte a integração para ' + 'voltar a sincronizar notas, contatos …
  ```
- **calcularEmpresa(client: ReturnType<typeof createClient>, empresaId: string | null)** — `supabase/functions/calcular-health-score-operacional/index.ts`
  ```
  // 1) Tributário: % apurações com status finalizado nos últimos 3 meses let scoreTrib = 50; try { const { data: aps } = await client .from('apuracoes_tributarias') .select('status') .eq('empresa_id', empresaId) .gte( 'competencia', new Date(new Date().setMonth(new Date().getMonth() - 3)).toISOString().slice(0, 10) ); if (aps && aps.length > 0) { const ok = aps.filter((a: { status: string | null }) => a.status === 'finalizado').length; scoreTrib = clamp((ok / aps.length) * 100); } else { scoreTri …
  ```
- **gerarInsightsIA(score: Record<string, number>)** — `supabase/functions/calcular-health-score-operacional/index.ts`
  ```
  const apiKey = Deno.env.get('DEEPSEEK_API_KEY'); if (!apiKey) return '_IA indisponível._'; try { const { response: resp, text: respText } = await fetchComTimeout(IA_CHAT_URL, { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', }, body: JSON.stringify({ ...IA_PADRAO, messages: [ { role: 'system', content: 'Você é consultor financeiro/tributário sênior. Gere 3 insights priorizados em markdown (use ✅/⚠️/🚨), curtos e acionáveis em português.', }, { rol …
  ```
- **aplicarLimite(alvo: Analise, limite: number)** — `supabase/functions/credito-analise/index.ts`
  ```
  let gravou = false; if (alvo.cnpj) { let query = admin .from('clientes') .update({ limite_credito: limite }) .or(filtroCnpjCliente(alvo.cnpj)); // Quem autoriza o analista é a empresa da análise: crédito de cadastro // de outra empresa não muda por aqui. if (alvo.empresa_id) { query = query.eq('empresa_id', alvo.empresa_id); } else { const empresas = await empresasAcessiveis(admin, guard.dados.userId).catch(() => []); query = query.in('empresa_id', empresas); } const r = await query.select('id') …
  ```
- **calcularProximoEnvio(freq: Agendamento['frequencia'], dia: number)** — `supabase/functions/enviar-relatorios-tributarios-agendados/index.ts`
  ```
  const d = new Date(); d.setUTCHours(6, 0, 0, 0); if (freq === 'mensal') d.setUTCMonth(d.getUTCMonth() + 1); else if (freq === 'trimestral') d.setUTCMonth(d.getUTCMonth() + 3); else d.setUTCFullYear(d.getUTCFullYear() + 1); d.setUTCDate(Math.min(dia, 28)); return d.toISOString();
  ```
- **calcularRetentativa()** — `supabase/functions/enviar-relatorios-tributarios-agendados/index.ts`
  ```
  return new Date(Date.now() + 30 * 60 * 1000).toISOString();
  ```
- **gerarPdf(payload: Record<string, unknown>, empresa: string, ano: number)** — `supabase/functions/enviar-relatorios-tributarios-agendados/index.ts`
  ```
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold); const page = pdf.addPage([595, 842]); const { height } = page.getSize(); let y = height - 60; page.drawText('Relatório Anual Tributário', { x: 50, y, size: 22, font: fontBold, color: rgb(0.1, 0.2, 0.5), }); y -= 30; page.drawText(`${empresa} · Ano ${ano}`, { x: 50, y, size: 12, font, color: rgb(0.3, 0.3, 0.3) }); y -= 40; const kpis …
  ```
- **montarScoreHistorico(d: ScoreHistoricoEntrada)** — `supabase/functions/executar-analise-preditiva/payload.ts`
  ```
  return { empresa_id: d.empresaId, score: d.score, data_calculo: d.dataCalculo ?? new Date().toISOString().slice(0, 10), detalhes: { indicadores: d.indicadores ?? null, resumo_executivo: d.resumoExecutivo ?? null, }, };
  ```
- **aplicarVariaveis(texto: string, dados: DadosMensagem)** — `supabase/functions/executar-regua-cobranca/domain.ts`
  ```
  return texto .replaceAll('{{cliente}}', dados.cliente) .replaceAll('{{nome_cliente}}', dados.cliente) .replaceAll('{{valor}}', dados.valor) .replaceAll('{{vencimento}}', dados.vencimento) .replaceAll('{{data_vencimento}}', dados.vencimento);
  ```
- **gerarDadosRelatorio(supabase: any, relatorio: any)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  const empresaFilter = relatorio.empresa_id; const centroCustoFilter = relatorio.centro_custo_id; // relatorios_agendados.empresa_id é nullable e as consultas abaixo só aplicam o // filtro quando ele existe (`if (empresaId) query = query.eq(...)`). Um relatório // gravado sem empresa_id somava todas as empresas do banco no mesmo PDF. Falhar // alto é melhor que entregar número de outra empresa ao cliente. if (!empresaFilter) { throw new Error( `Relatório ${relatorio.id ?? relatorio.nome} sem empr …
  ```
- **gerarFluxoCaixa(supabase: any, empresaId: string | null)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  const hoje = new Date(); const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0]; const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).toISOString().split('T')[0]; let queryReceber = supabase .from('contas_receber') .select('valor, valor_recebido, status, data_vencimento') .gte('data_vencimento', inicioMes) .lte('data_vencimento', fimMes); let queryPagar = supabase .from('contas_pagar') .select('valor, valor_pago, status, data_vencimento') .g …
  ```
- **gerarContasPagar(supabase: any, empresaId: string | null, centroCustoId: string | null)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  let query = supabase .from('contas_pagar') .select( 'id, descricao, fornecedor_nome, valor, valor_pago, status, data_vencimento, data_pagamento' ) .order('data_vencimento', { ascending: true }) .limit(100); if (empresaId) query = query.eq('empresa_id', empresaId); if (centroCustoId) query = query.eq('centro_custo_id', centroCustoId); const { data, error } = await query; if (error) throw error; const resumo = { total: data?.length || 0, valor_total: data?.reduce((acc: number, c: any) => acc + Num …
  ```
- **gerarContasReceber(supabase: any, empresaId: string | null, centroCustoId: string | null)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  let query = supabase .from('contas_receber') .select( 'id, descricao, cliente_nome, valor, valor_recebido, status, data_vencimento, data_recebimento' ) .order('data_vencimento', { ascending: true }) .limit(100); if (empresaId) query = query.eq('empresa_id', empresaId); if (centroCustoId) query = query.eq('centro_custo_id', centroCustoId); const { data, error } = await query; if (error) throw error; const resumo = { total: data?.length || 0, valor_total: data?.reduce((acc: number, c: any) => acc …
  ```
- **gerarDRE(supabase: any, empresaId: string | null)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  const hoje = new Date(); const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0]; const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).toISOString().split('T')[0]; let queryReceber = supabase .from('contas_receber') .select('valor_recebido') .eq('status', 'pago') .gte('data_recebimento', inicioMes) .lte('data_recebimento', fimMes); let queryPagar = supabase .from('contas_pagar') .select('valor_pago') .eq('status', 'pago') .gte('data_pagamento …
  ```
- **gerarBalanco(supabase: any, empresaId: string | null)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  let queryContas = supabase.from('contas_bancarias').select('saldo_atual, saldo_disponivel'); let queryReceber = supabase .from('contas_receber') // 'vencido' incluido: um recebivel em atraso continua sendo ativo circulante. // A rotina marcar_contas_vencidas() passa 'pendente' -> 'vencido' no vencimento. .select('valor, valor_recebido') .in('status', ['pendente', 'vencido', 'parcial']); let queryPagar = supabase .from('contas_pagar') // 'vencido' incluido: uma divida em atraso continua sendo pas …
  ```
- **gerarInadimplencia(supabase: any, empresaId: string | null)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  const hoje = new Date().toISOString().split('T')[0]; let query = supabase .from('contas_receber') .select('id, cliente_nome, valor, valor_recebido, data_vencimento, status') .eq('status', 'vencido') .lt('data_vencimento', hoje); if (empresaId) query = query.eq('empresa_id', empresaId); const { data: vencidos, error } = await query; if (error) throw error; let queryTotal = supabase.from('contas_receber').select('valor'); if (empresaId) queryTotal = queryTotal.eq('empresa_id', empresaId); const { …
  ```
- **calcularProximoEnvio(frequencia: string, hora: string, diaSemana: number | null, diaMes: number | null)** — `supabase/functions/executar-relatorios/index.ts`
  ```
  const agora = new Date(); const [horas, minutos] = hora.split(':').map(Number); let proximo = new Date(agora); proximo.setHours(horas, minutos, 0, 0); // Sempre avançar para o próximo período switch (frequencia) { case 'diario': proximo.setDate(proximo.getDate() + 1); break; case 'semanal': proximo.setDate(proximo.getDate() + 7); if (diaSemana !== null) { const diaAtual = proximo.getDay(); const diff = (diaSemana - diaAtual + 7) % 7; proximo.setDate(proximo.getDate() + diff); } break; case 'mens …
  ```
- **valorDoRegistro(linhas: string[], tipo: string)** — `supabase/functions/exportar-sped-contribuicoes/layout_test.ts`
  ```
  const linha = linhas.find((l) => l.startsWith(`|${tipo}|`)); if (!linha) throw new Error(`registro ${tipo} não encontrado`); return linha.split('|')[2];
  ```
- **validateExternalDataContract()** — `supabase/functions/external-data/validate_contract.ts`
  ```
  const url = Deno.env.get('SUPABASE_URL'); const anonKey = Deno.env.get('SUPABASE_ANON_KEY'); if (!url || !anonKey) { console.warn('⚠️ Ambiente local incompleto. Pulando validação de contrato real.'); return; } console.log('🧪 Iniciando validação de contrato: external-data...'); try { const supabase = createClient(url, anonKey); // Testa o comportamento de fallback (sem auth real ou sem config externa) const { data, error } = await supabase.functions.invoke('external-data', { method: 'GET', query_ …
  ```
- **gerarResumoEmpresa(supabase: any, DEEPSEEK_API_KEY: string, empresaId: string, semanaInicio: string, semanaFim: string)** — `supabase/functions/gerar-resumo-executivo-semanal/index.ts`
  ```
  // semanaFimExclusive = dia seguinte a semanaFim, para incluir o dia // inteiro de semanaFim nos filtros de created_at (timestamptz). const semanaFimExclusive = new Date(semanaFim + 'T00:00:00Z'); semanaFimExclusive.setUTCDate(semanaFimExclusive.getUTCDate() + 1); const semanaFimExclusiveIso = semanaFimExclusive.toISOString(); // Agrega KPIs últimos 7 dias const { data: receitas, error: errReceitas } = await supabase .from('contas_receber') .select('valor') .eq('empresa_id', empresaId) .gte('dat …
  ```
- **calcularApuracaoEcf(input: Pick<EcfInput, 'plano' | 'lancamentos'>)** — `supabase/functions/gerar-sped-ecf/layout.ts`
  ```
  const { plano, lancamentos } = input; const naturezaDe = (cid: string) => plano.find((c) => c.id === cid)?.natureza; const receitas = lancamentos .flatMap((l) => l.partidas) .filter((p) => naturezaDe(p.conta_id) === 'receita') .reduce((s, p) => s + (p.tipo === 'C' ? Number(p.valor) : -Number(p.valor)), 0); const despesas = lancamentos .flatMap((l) => l.partidas) .filter((p) => naturezaDe(p.conta_id) === 'despesa') .reduce((s, p) => s + (p.tipo === 'D' ? Number(p.valor) : -Number(p.valor)), 0); c …
  ```
- **validarCargaBase64(payload: string, maxBytes: number, label: string)** — `supabase/functions/mcp-query/index.ts`
  ```
  if (medirBytes(payload) > maxBytes) { return `${label} excede o limite de ${maxBytes} bytes codificados`; } return null;
  ```
- **validarAdminPath(path: string)** — `supabase/functions/mcp-query/index.ts`
  ```
  if (!ADMIN_PATH.test(path)) { return 'admin.path deve começar com storage/v1/ ou auth/v1/'; } // O parser de URL do fetch descarta TAB/CR/LF e espaço final: `.<TAB>.` vira `..`. const temControle = [...path].some((c) => c.charCodeAt(0) < 0x20) || path.endsWith(' '); if (temControle || path.includes('\\') || path.includes('%')) { return 'admin.path contém caracteres não permitidos'; } const segmentos = path.split('/'); if (segmentos.some((segmento) => segmento === '' || segmento === '.' || segmen …
  ```
- **validarAdminMetodoERota(path: string, method: string)** — `supabase/functions/mcp-query/index.ts`
  ```
  const permitido = ADMIN_ALLOWLIST.some( (entrada) => entrada.method === method && entrada.pattern.test(path) ); return permitido ? null : 'admin.path/admin.method fora da allowlist do MCP';
  ```
- **validarContratoAdmin(path: string, method: string, payload: unknown)** — `supabase/functions/mcp-query/index.ts`
  ```
  if (method === 'DELETE' && /^storage\/v1\/object\/[a-z0-9._-]+$/i.test(path)) { if ( !payload || typeof payload !== 'object' || Array.isArray(payload) || !('prefixes' in payload) ) { return 'admin.body deve conter { prefixes: string[] } para DELETE storage/v1/object/<bucket>'; } const prefixes = (payload as Record<string, unknown>).prefixes; if ( !Array.isArray(prefixes) || prefixes.length === 0 || !prefixes.every((prefix) => typeof prefix === 'string' && prefix.trim().length > 0) ) { return 'ad …
  ```
- **validarModo(body: z.infer<typeof RequestSchema>)** — `supabase/functions/mcp-query/index.ts`
  ```
  const temAdmin = body.admin !== undefined; const temTransacao = body.stmts_b64 !== undefined; const temSql = body.sql !== undefined; const temSqlB64 = body.sql_b64 !== undefined; if (Number(temSql) + Number(temSqlB64) > 1) { return 'sql e sql_b64 são mutuamente exclusivos'; } const modos = Number(temAdmin) + Number(temTransacao) + Number(temSql || temSqlB64); if (modos !== 1) { return 'request deve informar exatamente um modo: admin, stmts_b64 ou sql/sql_b64'; } return null;
  ```
- **validarCargaTransacional(stmts: string[])** — `supabase/functions/mcp-query/index.ts`
  ```
  if (stmts.length > MAX_TRANSACTION_STATEMENTS) { return `transação excede o limite de ${MAX_TRANSACTION_STATEMENTS} statements`; } const totalBytes = stmts.reduce((acc, stmt) => acc + medirBytes(stmt), 0); if (totalBytes > MAX_TRANSACTION_BYTES) { return `transação excede o limite de ${MAX_TRANSACTION_BYTES} bytes`; } if (stmts.every((stmt) => stmt.trim().length === 0)) { return 'transação deve conter ao menos um statement não vazio'; } return null;
  ```
- **aplicarLimitePadrao(sql: string, limiteSeguro: number)** — `supabase/functions/mcp-query/sql-policy.ts`
  ```
  const analise = analisarSqlMcp(sql); if (!analise.somenteLeitura) return sql; const semPontoEVirgula = sql.replace(/;\s*$/, ''); return `SELECT * FROM (${semPontoEVirgula}) AS __mcp_limited LIMIT ${limiteSeguro}`;
  ```
- **ipValido(valor: string | null | undefined)** — `supabase/functions/portal-cliente/index.ts`
  ```
  if (!valor) return null; const v = valor.trim(); if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return v; if (/^[0-9a-f:]+$/i.test(v) && v.includes(':')) return v; return null;
  ```
- **parcela(atual: number | null, total: number | null)** — `supabase/functions/portal-cliente/index.ts`
  ```
  if (!total || total <= 1) return null; return `${atual ?? 1}/${total}`;
  ```
- **corpoValido(extra: Record<string, unknown> = {})** — `supabase/functions/receber-venda-aprovada/reenvio_test.ts`
  ```
  
  ```
- **applyPatchOps(ops: any[])** — `supabase/functions/scim-server/index.ts`
  ```
  const out: UserPatchResult = { empresaUpdates: {}, profileUpdates: {}, newRoleHint: null, newEmail: null, invalidPath: null, invalidOp: null, }; for (const op of ops || []) { const action = String(op?.op || '').toLowerCase(); if (!['add', 'replace', 'remove'].includes(action)) { out.invalidOp = op?.op ?? '(missing)'; return out; } const rawPath = String(op?.path ?? ''); const normalized = normalizePath(rawPath); const path = normalized.toLowerCase(); const value = op?.value; // ---------- PATCH …
  ```
- **applyMemberRole(admin: SupabaseClient, empresaId: string, linkId: string, role: AppRole)** — `supabase/functions/scim-server/index.ts`
  ```
  const { data: link } = await admin .from('user_empresas') .select('user_id') .eq('id', linkId) .eq('empresa_id', empresaId) .maybeSingle(); if (!link) return; await admin.from('user_empresas').update({ role }).eq('id', linkId); await syncUserRole(admin, link.user_id as string, role);
  ```
- **applyOutcome(cursor: CursorState, outcome: PullOutcome, now: number)** — `supabase/functions/sefaz-dfe-dispatcher/policy.ts`
  ```
  if (outcome.kind === 'success') { return { ...cursor, retry_count: 0, next_run_at: now + BASE_INTERVAL_MS, last_error_at: cursor.last_error_at, circuit_open: false, ultima_consulta: now, }; } // Falha neutra: só marca consulta, não penaliza o CNPJ. if (outcome.neutral) { return { ...cursor, ultima_consulta: now }; } const retry = cursor.retry_count + 1; const shouldOpen = retry >= CIRCUIT_OPEN_THRESHOLD; return { ...cursor, retry_count: retry, next_run_at: now + backoffMs(retry), last_error_at: …
  ```
- **isEligible(cursor: CursorState, now: number)** — `supabase/functions/sefaz-dfe-dispatcher/policy.ts`
  ```
  if (cursor.circuit_open) return false; if (cursor.next_run_at > now) return false; return true;
  ```
- **applyBatchTransactional(admin: SupabaseClient, cert: CertificadoRow, novoNsu: number, maxNsu: number, status: string, erro: string | null, docs:)** — `supabase/functions/sefaz-dfe-puxar/index.ts`
  ```
  novos: number; eventos: number; ignorados: number; cursor_depois: number
  ```
- **gerarPromptMensagem(alerta: AlertaProativo)** — `supabase/functions/whatsapp-ia-proativo/index.ts`
  ```
  const dados = alerta.dados; switch (alerta.tipo) { case 'vencimento': return `Gere uma mensagem de lembrete amigável para ${alerta.cliente_nome} sobre uma conta de R$ ${dados.valor} que vence em ${dados.vencimento}. Ofereça ajuda caso precise de boleto ou outras formas de pagamento.`; case 'inadimplencia': return `Gere uma mensagem cordial de cobrança para ${alerta.cliente_nome} sobre uma conta de R$ ${dados.valor} vencida há ${dados.dias_atraso} dias. Ofereça opções de negociação e parcelamento …
  ```
- **gerarMensagemFallback(alerta: AlertaProativo)** — `supabase/functions/whatsapp-ia-proativo/index.ts`
  ```
  const dados = alerta.dados; switch (alerta.tipo) { case 'vencimento': return `Olá ${alerta.cliente_nome}! Lembrando que sua conta de R$ ${dados.valor} vence em ${dados.vencimento}. Precisa de boleto atualizado? Estamos à disposição!`; case 'inadimplencia': return `Olá ${alerta.cliente_nome}! Identificamos uma pendência de R$ ${dados.valor}. Podemos ajudar com opções de pagamento? Entre em contato conosco.`; default: return `Olá ${alerta.cliente_nome}! Entre em contato conosco para mais informaçõ …
  ```

### G.4 Percentuais e multiplicadores no código

| Trecho | Arquivo |
|---|---|
| `* Onda 1 da promoção. Cada spec listada aqui roda 100% offline — qualquer` | `playwright.financeiro.config.ts` |
| `// 71,76% linhas / 70,58% statements / 63,57% funções / 64,70% branches.` | `vitest.config.ts` |
| `// Os pisos anteriores (6/6/18/50) vinham de uma medição de ~6,8% que há` | `vitest.config.ts` |
| `// muito deixou de valer: a cobertura podia despencar de 71% para 7% sem` | `vitest.config.ts` |
| `// Regime fora do escopo do IBS/CBS: "n/a" em vez de 100%, que sinalizava` | `src/components/admin/FiscalHealthBadge.tsx` |
| `de 20% de erro nas últimas 2 horas.` | `src/components/admin/VigiaSaudePanel.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/admin/sso/SSOProvidersList.tsx` |
| `(média ≥ 20% pior, ao menos 5 chamadas agora; ordenadas pelo tempo extra acumulado)` | `src/components/admin/telemetry/BaselineQueriesPanel.tsx` |
| `transition={{ delay: 0.3 + i * 0.1 }}` | `src/components/alertas/AlertaComponents.tsx` |
| `Estimado via IA (72% de confiança)` | `src/components/analytics/InadimplenciaKpis.tsx` |
| `{formatCurrency((totaisRamo?.valor_vencido \|\| 0) * 0.72)}` | `src/components/analytics/InadimplenciaKpis.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/analytics/InadimplenciaSegmentada.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/components/analytics/PredicaoTab.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/aprovacoes/AprovacoesPendentes.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/components/aprovacoes/HistoricoAprovacoes.tsx` |
| `transition={{ delay: 0.7 + i * 0.1, type: 'spring' }}` | `src/components/auth/AuthBackground.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/bi/BIEmpresasTab.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/boletos/BoletoHistorico.tsx` |
| `transition={{ delay: idx * 0.02 }}` | `src/components/clientes/ScoringClientesPanel.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/cobranca/MetricasPorCanal.tsx` |
| `economia: valorTotal * 0.08,` | `src/components/cobranca/NegociacaoIA.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/components/cobranca/NegociacaoIA.tsx` |
| `valorProposto: valorTotal * 0.92,` | `src/components/cobranca/NegociacaoIA.tsx` |
| `clientesMedioRisco.reduce((sum, c) => sum + c.totalPendente, 0) * 0.5,` | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/cobranca/ReguaCobrancaVisual.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/cobranca/WhatsAppProativoPanel.tsx` |
| `const isCloseMatch = valorDiff < transacao.valor * 0.05;` | `src/components/conciliacao/ConciliacaoManualDialog.tsx` |
| `≥80%. Esta ação conciliará automaticamente as transações selecionadas.` | `src/components/conciliacao/ia/AprovarTodosDialog.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/configuracoes/RegrasRoteamentoTab.tsx` |
| `<AlertTitle>Plano de contas 100% conforme!</AlertTitle>` | `src/components/contabilidade/AuditoriaCFCPanel.tsx` |
| `transition={{ delay: idx * 0.005 }}` | `src/components/contabilidade/LancamentosTabConteudo.tsx` |
| `transition={{ delay: idx * 0.005 }}` | `src/components/contabilidade/PlanoContasTabConteudo.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/contabilidade/PreValidacaoSpedPanel.tsx` |
| `transition={{ delay: idx * 0.005 }}` | `src/components/contabilidade/VerificacaoIntegracoesPanel.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/contabilidade/VerificacaoIntegracoesPanelConteudo.tsx` |
| `transition={{ delay: index * 0.02 }}` | `src/components/contabilidade/dre-balanco/BalancoView.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/contabilidade/dre-balanco/DreView.tsx` |
| `Comércio usa Anexo I. Serviços usam III (Fator R ≥ 28% sobre a folha apurada) ou V,` | `src/components/contabilidade/elisao/NovaSimulacaoElisaoDialog.tsx` |
| `V com folha abaixo de 28% e ao Anexo III a partir de 28%. Desligue para atividades` | `src/components/contabilidade/elisao/NovaSimulacaoElisaoDialog.tsx` |
| `transition={{ delay: (idx % 10) * 0.05 }}` | `src/components/contabilidade/razao-diario/RazaoList.tsx` |
| `transition={{ delay: i * 0.03, duration: 0.2 }}` | `src/components/contabilidade/sped-ecf-wizard/Step3DownloadParts.tsx` |
| `transition={{ delay: index * 0.05, type: 'spring', stiffness: 300, damping: 24 }}` | `src/components/contas-pagar/ContasPagarKPIs.tsx` |
| `jurosMensal?: number; // default 1% ao mês` | `src/components/contas-receber/CalculadoraJurosMulta.tsx` |
| `multaPercentual?: number; // default 2%` | `src/components/contas-receber/CalculadoraJurosMulta.tsx` |
| `transition={{ delay: index * 0.05, type: 'spring', stiffness: 300, damping: 24 }}` | `src/components/contas-receber/ContasReceberKPIs.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/contas-receber/ContasReceberKanban.tsx` |
| `transition: { delay: index * 0.02 },` | `src/components/contas-receber/ContasReceberTableRow.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/dashboard/AlertasPreditivosPanel.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/dashboard/CentroAcoesInteligentes.tsx` |
| `transition={{ delay: 0.2 + i * 0.05 }}` | `src/components/dashboard/DashboardSkeleton.tsx` |
| `transition={{ delay: 0.3 + i * 0.05, duration: 0.5, ease: 'easeOut' }}` | `src/components/dashboard/DashboardSkeleton.tsx` |
| `transition={{ delay: index * 0.1, duration: 0.5 }}` | `src/components/dashboard/DashboardSkeleton.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/dashboard/MetasFinanceirasPanel.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/components/dashboard/MetasFinanceirasPanel.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/dashboard/PlanosAcaoPanel.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/dashboard/SaldoPorBancoCard.tsx` |
| `transition={{ delay: index * 0.05, duration: 0.4 }}` | `src/components/dashboard/SecondaryKPICards.tsx` |
| `transition={{ delay: index * 0.04 }}` | `src/components/dashboard/TopClientesLeaderboard.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/dashboard-receber/ReceberCharts.tsx` |
| `transition={{ delay: idx * 0.04 }}` | `src/components/demonstrativos/BalancoDesequilibrioIndicator.tsx` |
| `delay: index * 0.01,` | `src/components/demonstrativos/BalancoPatrimonial.tsx` |
| `transition={{ duration: 1, delay: 0.5 + index * 0.01 }}` | `src/components/demonstrativos/BalancoPatrimonial.tsx` |
| `delay: index * 0.01,` | `src/components/demonstrativos/DREStatement.tsx` |
| `transition={{ duration: 1, delay: 0.5 + index * 0.01 }}` | `src/components/demonstrativos/DREStatement.tsx` |
| `delay: index * 0.01,` | `src/components/demonstrativos/FluxoCaixaContabil.tsx` |
| `RAT 1%, 2% ou 3% ajustado pelo FAP (0,5 a 2,0) — limite 6%.` | `src/components/empresas/EmpresaForm.tsx` |
| `Utilizados no cálculo de encargos patronais (CPP 20% + RAT/FAP + Terceiros) nas` | `src/components/empresas/EmpresaForm.tsx` |
| `transition={{ delay: 0.2 + index * 0.1 }}` | `src/components/expert/ExpertWelcomeScreen.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/expert/ExpertWelcomeScreen.tsx` |
| `// 'vencido', uma carteira 100% vencida deixa totalReceber em 0 e o guard` | `src/components/expert/ProactiveSuggestions.tsx` |
| `// antigo devolvia taxa 0% — suprimindo o alerta exatamente no pior caso,` | `src/components/expert/ProactiveSuggestions.tsx` |
| `// ja que ele so dispara acima de 10%.` | `src/components/expert/ProactiveSuggestions.tsx` |
| `if (vencimentosProximos.length >= 5 && totalVencimentosProximos > saldoAtual * 0.5) {` | `src/components/expert/ProactiveSuggestions.tsx` |
| `} else if (saldoProjetado < saldoAtual * 0.3) {` | `src/components/expert/ProactiveSuggestions.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/fluxo-caixa/AlertasRuptura.tsx` |
| `return { min: min * 0.9, max: max * 1.1 };` | `src/components/fluxo-caixa/GraficoCenarios.tsx` |
| `transition={{ delay: 0.3 + idx * 0.1 }}` | `src/components/fluxo-caixa/InsightsFluxoIA.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/components/fluxo-caixa/InsightsFluxoIA.tsx` |
| `transition={{ delay: index * 0.02 }}` | `src/components/fluxo-caixa/ProjecaoDiariaGrid.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/fluxo-caixa/ResumosCenarios.tsx` |
| `// Calcular variabilidade histórica (simulando com +/- 20% de variação)` | `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx` |
| `1.000 simulações com variação de ±20% nas receitas e ±15% nas despesas. O` | `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx` |
| `intervalo de confiança de 80% mostra a faixa entre os percentis 10 e 90. A` | `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx` |
| `percentil10.push(saldosDia[Math.floor(numSimulacoes * 0.1)]);` | `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx` |
| `percentil50.push(saldosDia[Math.floor(numSimulacoes * 0.5)]);` | `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx` |
| `percentil90.push(saldosDia[Math.floor(numSimulacoes * 0.9)]);` | `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx` |
| `transition={{ delay: idx * 0.1 }}` | `src/components/layout/KeyboardShortcutsDialog.tsx` |
| `transition={{ delay: idx * 0.03 }}` | `src/components/nfe/BlingNFePanel.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/components/nfe/EventosHistorico.tsx` |
| `// `null` enquanto nenhuma verificação real aconteceu: 100% seria uptime` | `src/components/nfe/SefazMonitor.tsx` |
| `// Sem evento nenhum no período, taxa e tempo não existem: exibir 0,0% de sucesso` | `src/components/nfe/sefaz-analytics/SefazAnalyticsKPIs.tsx` |
| `delay: Math.random() * 0.5,` | `src/components/onboarding/OnboardingChecklist.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/onboarding/OnboardingChecklist.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/orcamento/OrcamentoCardsView.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/pagamentos-recorrentes/PagamentosRecorrentesList.tsx` |
| `const isApproving = offsetX > SWIPE_THRESHOLD * 0.5;` | `src/components/pix-hub/AprovacaoRapidaMobile.tsx` |
| `const isRejecting = offsetX < -SWIPE_THRESHOLD * 0.5;` | `src/components/pix-hub/AprovacaoRapidaMobile.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/quick-create/QuickCreateModal.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/reforma-tributaria/AlertasTributarios.tsx` |
| `Em branco usa o padrão: ICMS 18%, ISS 5%, PIS 1,65% e COFINS 7,6%.` | `src/components/reforma-tributaria/CalculadoraTributos.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/reforma-tributaria/CronogramaTransicao.tsx` |
| `transition={{ delay: 0.3 + i * 0.1 }}` | `src/components/reforma-tributaria/ProgressoMigracao.tsx` |
| `O cálculo usou o padrão do motor — ICMS 18%, ISS 5%, PIS 1,65%, COFINS 7,6% —, então` | `src/components/reforma-tributaria/ResultadoTributos.tsx` |
| `Limite de compensação: 30% do lucro real` | `src/components/reforma-tributaria/irpj-csll/IRPJCSLLCalculadora.tsx` |
| `Alíquota: {(aliquotaIRPJ * 100).toFixed(0)}% + 10% adicional` | `src/components/reforma-tributaria/irpj-csll/IRPJCSLLResumoCards.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/components/relatorios/InsightsIA.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/relatorios/RelatorioDrillLevels.tsx` |
| `transition={{ duration: 1, delay: 0.5 + i * 0.1 }}` | `src/components/relatorios/RelatoriosVisaoGeral.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/relatorios/agendados/AgendamentoCard.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/simuladores/SimuladorAntecipacao.tsx` |
| `const sugestaoValor = Math.min(maior.saldo * 0.2, maior.saldo - menor.saldo);` | `src/components/tesouraria/FluxoInterEmpresas.tsx` |
| `if (maior.saldo > 0 && menor.saldo < maior.saldo * 0.1) {` | `src/components/tesouraria/FluxoInterEmpresas.tsx` |
| `atraso pontuam 60%.` | `src/components/tributario/ConformidadeCard.tsx` |
| `Regressão linear sobre o histórico, com banda de previsão de ~95%.` | `src/components/tributario/ProjecaoConformidadeCard.tsx` |
| `214/2025). Em 2026, ano-teste, as colunas divergem: o cronograma aplica CBS de 0,9% e` | `src/components/tributario/catalogos/AliquotasReferenciaTab.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/tributario/dashboard/AssistenteFechamentoMensal.tsx` |
| `// nenhum lancamento. A funcao devolvia 6.8% fixos justamente para evitar` | `src/components/tributario/dashboard/BenchmarkSetorialCard.tsx` |
| `transition={{ delay: i * 0.02 }}` | `src/components/tributario/dashboard/HeatmapTributarioAnual.tsx` |
| `folha_total_anual: p.kpis.faturamento_anual * 0.15,` | `src/components/tributario/relatorios/RelatorioAnualTributarioPDF.ts` |
| `lucro_liquido: p.kpis.faturamento_anual * 0.1,` | `src/components/tributario/relatorios/RelatorioAnualTributarioPDF.ts` |
| `patrimonio_liquido: p.kpis.faturamento_anual * 0.3,` | `src/components/tributario/relatorios/RelatorioAnualTributarioPDF.ts` |
| `trava dos 30% (Lei 9.065/95).` | `src/components/tributario/simulacao/LucroTrimestralFields.tsx` |
| `* atual em vez de degradar em silêncio para o piso de 1%.` | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `// transporte de cargas 8%/12%, passageiros 16%/12%, serviços em geral 32%.` | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `Compensação limitada a 30% do lucro do período (Lei 9.065/95, arts. 15 e 16).` | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `Compõe a CPP patronal (20% + RAT) recolhida fora do DAS no Anexo IV e a folha em` | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `INCRA, SEBRAE, Salário-Educação e Sistema S (padrão 5,8% — FPAS 507). Não se aplica ao` | `src/components/tributario/simulacao/ParametrosForm.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/ui/input.tsx` |
| `transition={{ duration: 1, delay: i * 0.1, ease: 'easeOut' }}` | `src/components/ui/micro-interactions.tsx` |
| `transition={{ repeat: Infinity, repeatType: 'reverse', duration: 0.4, delay: i * 0.15 }}` | `src/components/ui/micro-interactions.tsx` |
| `animationDelay: `${i * 0.1}s`,` | `src/components/ui/skeleton.tsx` |
| `transition={{ delay: 0.4 + i * 0.1 }}` | `src/components/ui/skeleton.tsx` |
| `transition={{ delay: fields * 0.1 }}` | `src/components/ui/skeleton.tsx` |
| `transition={{ delay: i * 0.08 }}` | `src/components/ui/skeleton.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/components/ui/skeleton.tsx` |
| `transition={{ delay: rowIndex * 0.05 }}` | `src/components/ui/skeleton.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/vendedores/VendedorDashboard.tsx` |
| `* `REF_CBS_2027`: 10,5%, fixada para 2027 pela Resolução do Senado nº 61/2026` | `src/config/reforma-tributaria.ts` |
| `.reduce((acc, d) => acc + d.valor * 0.02, 0); // 2% de desconto estimado` | `src/hooks/useAlertasPreditivos.ts` |
| `dados.saldoAtual > dados.despesasPrevistas.reduce((acc, d) => acc + d.valor, 0) * 0.5` | `src/hooks/useAlertasPreditivos.ts` |
| `impactoFinanceiro: (ap.total_geral \|\| 0) * 0.2,` | `src/hooks/useAuditoriaCompliance.ts` |
| `// Validação IP/Geo agora é feita 100% no servidor pela edge function` | `src/hooks/useAuthValidation.ts` |
| `// Estimativa conservadora de crédito ICMS 18% sobre compras` | `src/hooks/useCalculadoraDadosReais.ts` |
| `const creditoIcmsCompras = baseCompras * 0.18;` | `src/hooks/useCalculadoraDadosReais.ts` |
| `// CPP: 20% sobre folha` | `src/hooks/useComparativoRegimes.ts` |
| `// CSLL: 9%` | `src/hooks/useComparativoRegimes.ts` |
| `// CSLL: Base diferente (12% merc, 32% serv)` | `src/hooks/useComparativoRegimes.ts` |
| `// IRPJ: 15% + adicional` | `src/hooks/useComparativoRegimes.ts` |
| `// IRPJ: 15% + adicional 10% sobre excedente de R$ 240.000/ano` | `src/hooks/useComparativoRegimes.ts` |
| `// Presunção de lucro: 8% comércio/indústria, 32% serviços` | `src/hooks/useComparativoRegimes.ts` |
| `cofins: totalTributos * 0.112,` | `src/hooks/useComparativoRegimes.ts` |
| `const baseCSLLMerc = faturamentoMercadorias * 0.12;` | `src/hooks/useComparativoRegimes.ts` |
| `const baseCSLLServ = faturamentoServicos * 0.32;` | `src/hooks/useComparativoRegimes.ts` |
| `const basePresumidaMerc = faturamentoMercadorias * 0.08;` | `src/hooks/useComparativoRegimes.ts` |
| `const basePresumidaServ = faturamentoServicos * 0.32;` | `src/hooks/useComparativoRegimes.ts` |
| `const cofins = params.faturamentoAnual * 0.03 * (aliquotas.cofinsResidual / 100);` | `src/hooks/useComparativoRegimes.ts` |
| `const cofinsAntigo = params.faturamentoAnual * 0.076;` | `src/hooks/useComparativoRegimes.ts` |
| `const cpp = params.folhaPagamento * 0.2;` | `src/hooks/useComparativoRegimes.ts` |
| `const creditosPisCofins = (params.comprasCredito + params.servicosCredito) * 0.0925;` | `src/hooks/useComparativoRegimes.ts` |
| `// zero real por 95% do mês atual. ContasPagarKPIs.tsx:30 já exige` | `src/hooks/useContasPagarLogic.calculos.ts` |
| `// Sem `\|\| totalRecebidoMes * 0.95`: o fallback disparava exatamente quando` | `src/hooks/useContasReceberLogic.calculos.ts` |
| `// falsy), trocando o zero real por 95% do mês atual.` | `src/hooks/useContasReceberLogic.calculos.ts` |
| `// totalVencido * 1.1 fazia o cartão de vencidos mostrar sempre ≈ -9%,` | `src/hooks/useContasReceberLogic.calculos.ts` |
| `const deducoes = receitaBruta * 0.0925;` | `src/hooks/useDemonstrativosContabeis.ts` |
| `const irCs = lucroAntesIR > 0 ? lucroAntesIR * 0.15 : 0;` | `src/hooks/useDemonstrativosContabeis.ts` |
| `const obrTrib = cpPend * 0.1;` | `src/hooks/useDemonstrativosContabeis.ts` |
| `// Sem isto, uma carteira 100% vencida reportava inadimplencia 0% e` | `src/hooks/useExpertContext.ts` |
| `* zero fazia a ausencia virar vale do ano e variacao de -100% no mes seguinte.` | `src/hooks/useHeatmapTributario.ts` |
| `// IRPJ Adicional (10% sobre excedente)` | `src/hooks/useIRPJCSLL.ts` |
| `const limiteCompensacao = Math.max(0, lucroRealAntesComp * 0.3);` | `src/hooks/useIRPJCSLL.ts` |
| `// Aproximação da SELIC mensal (0.9% ao mês)` | `src/hooks/usePerDcomp.ts` |
| `const tolPct = receitaDre * 0.01; // 1% de tolerância para arredondamento e classificação` | `src/hooks/usePreValidacaoSped.ts` |
| `// Dados 100% reais (operacoes_tributaveis + apuracoes_tributarias)` | `src/hooks/useReformaTributaria.ts` |
| `csrf: 0.0465, // 4.65%` | `src/hooks/useRetencoesFonte.ts` |
| `inss: 0.11, // 11%` | `src/hooks/useRetencoesFonte.ts` |
| `irrf: 0.015, // 1.5%` | `src/hooks/useRetencoesFonte.ts` |
| `iss: 0.05, // 5% (varia por município)` | `src/hooks/useRetencoesFonte.ts` |
| `if (deltaX > threshold && deltaY < deltaX * 0.5 && elapsed < 500) {` | `src/hooks/useSwipeBack.ts` |
| `// falha de cron em 2 execuções consecutivas e taxa de erro de webhook > 20%` | `src/hooks/useVigiaSaude.ts` |
| `* o boot em 100% das sessões (regressão P0 corrigida em 2026-07).` | `src/integrations/supabase/client.ts` |
| `multiplicadorDespesas: 0.95, // -5% despesas` | `src/lib/cashflow-scenarios.ts` |
| `multiplicadorDespesas: 1.1, // +10% despesas` | `src/lib/cashflow-scenarios.ts` |
| `multiplicadorReceitas: 0.8, // -20% receitas` | `src/lib/cashflow-scenarios.ts` |
| `multiplicadorReceitas: 1.15, // +15% receitas` | `src/lib/cashflow-scenarios.ts` |
| `probabilidadeAtraso: 0.05, // 5% de atrasos` | `src/lib/cashflow-scenarios.ts` |
| `probabilidadeAtraso: 0.15, // 15% de atrasos` | `src/lib/cashflow-scenarios.ts` |
| `probabilidadeAtraso: 0.3, // 30% de atrasos` | `src/lib/cashflow-scenarios.ts` |
| `diferenca: totalCreditosCbs - totalCbs * 0.5,` | `src/lib/conciliacao-tributaria.ts` |
| `if (totalCreditosCbs > 0 && Math.abs(totalCreditosCbs - totalCbs * 0.5) > 100) {` | `src/lib/conciliacao-tributaria.ts` |
| `valorEsperado: totalCbs * 0.5,` | `src/lib/conciliacao-tributaria.ts` |
| `/** Remove o checkpoint manualmente (ex.: ao concluir 100% com sucesso). */` | `src/lib/import-checkpoint.ts` |
| `if (parsed.total && total && Math.abs(parsed.total - total) > Math.max(5, total * 0.05)) {` | `src/lib/import-checkpoint.ts` |
| `* evita que uma query rara com +500% passe à frente de uma quente com +80%.` | `src/lib/observabilidade-banco.ts` |
| `* --border 35 18% 82% → #DAD2C7` | `src/lib/pdf-layout.ts` |
| `* --foreground 225 35% 8% → #0D1424` | `src/lib/pdf-layout.ts` |
| `* --muted-foreground 225 22% 38% → #4B5775` | `src/lib/pdf-layout.ts` |
| `* --primary 24 95% 46% → #E66A0A (laranja)` | `src/lib/pdf-layout.ts` |
| `* --secondary 215 90% 42% → #0B5FCB (azul)` | `src/lib/pdf-layout.ts` |
| `} else if (rejeicoesUltimaHora < rejeicoesHoraAnterior * 0.5) {` | `src/lib/sefaz-rejection-monitor.ts` |
| `gainNode.gain.linearRampToValueAtTime(config.volume * 0.3, startTime + 0.01);` | `src/lib/sound-feedback.ts` |
| `// existe mais na tabela. Falha 100% das vezes, em toda linha.` | `src/lib/supabase-write.ts` |
| `particleCount: Math.floor(config.particleCount! * 0.5),` | `src/lib/toast-confetti.tsx` |
| `// DD-136 (decisão do dono, 08/12/2026): quantidade recebida ±3% do pedido passa.` | `src/lib/compras/conferencia-recebimento.ts` |
| `// Quantidade: ±3% do pedido passa (aritmética inteira: \|dif\| × 100 ≤ 3 × pedido).` | `src/lib/compras/conferencia-recebimento.ts` |
| `// de ponto flutuante nas bordas (3% vs 3,01%; R$ 0,50 vs R$ 0,51; R$ 50,00 vs R$ 50,01).` | `src/lib/compras/conferencia-recebimento.ts` |
| `* ainda incompleto) infla ou derruba o ratio na fronteira dos 28%.` | `src/lib/contabilidade/fontes-contabeis.ts` |
| `// CPP patronal (20% + RAT) incide sobre a remuneração paga — salários e pró-labore —,` | `src/lib/contabilidade/fontes-contabeis.ts` |
| `* Anexo IV a CPP patronal é recolhida **fora** do DAS (20% + RAT sobre a folha)` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `* I, II, III e V e 42,10% de ISS no Anexo IV (LC 123/2006, Anexos I a V). Nas faixas` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `* Parcela de ICMS/ISS que a 6ª faixa do Simples ainda reserva ao DAS: 0% nos Anexos` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `* respeitado mesmo com folha abaixo de 28%, sem migrar para o Anexo V.` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `// 2026 é ano-teste (LC 214/2025 art. 348): CBS 0,9% e IBS 0,1% são compensados/` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `// Anexo III com Fator R de 28% ou mais e para o Anexo V abaixo disso — a escolha` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `// então seguem com 0,9% + 0,1% como no cronograma puro.` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `const ALIQ_CPP_PATRONAL = 0.22; // 20% + RAT padrão de 2% do motor do Simples` | `src/lib/contabilidade/tributos-detalhados.ts` |
| `// de fato" (cota zero do rateio de acordo com 100% de desconto ou` | `src/lib/financeiro/valor-recebido-efetivo.ts` |
| `* Reducao do catalogo nunca extrapola 0-100%: valor ausente ou corrompido vira` | `src/lib/nfe/grupo-ibscbs-item.ts` |
| `// (ver cronograma-oficial.ts). Antes de 2029 valem 100%, ou seja, o tributo` | `src/lib/reforma-tributaria/calcular-tributos.ts` |
| `// antigo continua 100% cobrado e a carga cresce; tratar como base zerava` | `src/lib/reforma-tributaria/calcular-tributos.ts` |
| `/** CBS e IBS (estadual + municipal) do ano como fração: 0.112 = 11,2%. */` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsMun: (REF_IBS * 0.1) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsMun: (REF_IBS * 0.2) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsMun: (REF_IBS * 0.3) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsMun: (REF_IBS * 0.4) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsUf: (REF_IBS * 0.1) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsUf: (REF_IBS * 0.2) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsUf: (REF_IBS * 0.3) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `ibsUf: (REF_IBS * 0.4) / 2,` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `* não em 90%. Somar os percentuais é o erro que esta função existe para evitar.` | `src/lib/reforma-tributaria/regras.ts` |
| `* sobre a base remanescente depois do anterior — 60% + 30% resulta em 72%,` | `src/lib/reforma-tributaria/regras.ts` |
| `const cofinsAntigoDebito = dados.faturamentoAnual * 0.076;` | `src/lib/reforma-tributaria/simulador.ts` |
| `const cofinsCreditoAntigo = baseCreditos * 0.076;` | `src/lib/reforma-tributaria/simulador.ts` |
| `const icmsAntigo = faturamentoVendas * 0.18;` | `src/lib/reforma-tributaria/simulador.ts` |
| `const issAntigo = faturamentoServicos * 0.05;` | `src/lib/reforma-tributaria/simulador.ts` |
| `const pisAntigoDebito = dados.faturamentoAnual * 0.0165;` | `src/lib/reforma-tributaria/simulador.ts` |
| `const pisCreditoAntigo = baseCreditos * 0.0165;` | `src/lib/reforma-tributaria/simulador.ts` |
| `<vICMS>${(dados.valorTotal * 0.18).toFixed(2)}</vICMS>` | `src/lib/sefaz-simulator/xml.ts` |
| `<vICMS>${(item.valorTotal * 0.18).toFixed(2)}</vICMS>` | `src/lib/sefaz-simulator/xml.ts` |
| `diffValor > lancamento.valor * 0.1` | `src/lib/transaction-matcher/matcher.ts` |
| `const scoreFinal = Math.max(jaccard, scoreParcial * 0.8);` | `src/lib/transaction-matcher/similarity.ts` |
| `if (diffDias <= toleranciaDias) return 1 - (diffDias / toleranciaDias) * 0.5;` | `src/lib/transaction-matcher/similarity.ts` |
| `return { score: 1 - (percentDiff / tolerancia) * 0.3, tipo: 'proximo' };` | `src/lib/transaction-matcher/similarity.ts` |
| `* 30% (Lei 9.065/95). É por isso que o trimestral costuma ser mais caro que o` | `src/lib/tributario/apuracao.ts` |
| `* Compensação de prejuízos fiscais / base negativa com a trava dos 30%.` | `src/lib/tributario/apuracao.ts` |
| `* Lei 9.430/96, art. 4º: o adicional de 10% incide sobre a parcela da base que` | `src/lib/tributario/apuracao.ts` |
| `* até ~10,8 p.p. e invertia a recomendação em ~15% dos cenários simulados.` | `src/lib/tributario/apuracao.ts` |
| `* fica limitada a 30% do lucro real (ou da base positiva) do período corrente.` | `src/lib/tributario/apuracao.ts` |
| `const limite = base * 0.3;` | `src/lib/tributario/apuracao.ts` |
| `csll += Math.max(0, cc.baseAjustada) * 0.09;` | `src/lib/tributario/apuracao.ts` |
| `return b * 0.15 + (b > 240000 ? (b - 240000) * 0.1 : 0);` | `src/lib/tributario/apuracao.ts` |
| `return b * 0.15 + (b > 60000 ? (b - 60000) * 0.1 : 0);` | `src/lib/tributario/apuracao.ts` |
| `* Alíquota RAT/FAP aplicada à folha (fração). Limitada a 6% — teto legal do` | `src/lib/tributario/encargos-folha.ts` |
| `* Padrão 5,8% para o FPAS 507 (comércio/indústria/serviços em geral). Empresas` | `src/lib/tributario/encargos-folha.ts` |
| `* coerência). Divisões ausentes usam o padrão 5,8% (FPAS 507).` | `src/lib/tributario/encargos-folha.ts` |
| `* parâmetros; na ausência, deriva do CNAE principal; por fim usa 5,8%.` | `src/lib/tributario/encargos-folha.ts` |
| `* - acima → 10% (teto Lei 15.270/2025)` | `src/lib/tributario/irpfm.ts` |
| `* - excede até R$ 200k → 7,5%` | `src/lib/tributario/irpfm.ts` |
| `* - excede até R$ 50k (total mensal R$ 100k) → 5%` | `src/lib/tributario/irpfm.ts` |
| `* Progressão linear: 0% em R$ 600.000 → 10% em R$ 1.200.000 (1 p.p. a cada R$ 60.000).` | `src/lib/tributario/pf-vinculada.ts` |
| `/** INSS de 11% retido do pró-labore, limitado ao teto. */` | `src/lib/tributario/pf-vinculada.ts` |
| `/** IRRF de 10% sobre o valor integral quando o pagamento do mês supera o limite. */` | `src/lib/tributario/pf-vinculada.ts` |
| `/** Teto da faixa linear: acima disso a alíquota mínima é fixa em 10%. */` | `src/lib/tributario/pf-vinculada.ts` |
| `/** Teto mensal do INSS do pró-labore em 2026: 11% do teto previdenciário de R$ 8.475,55. */` | `src/lib/tributario/pf-vinculada.ts` |
| `// 2. IRRF de 10% sobre dividendos quando o pagamento mensal da mesma fonte excede R$ 50.000;` | `src/lib/tributario/pf-vinculada.ts` |
| `// 3. IRPFM (Imposto de Renda Pessoa Física Mínimo) — alíquota LINEAR de 0% a 10% para renda` | `src/lib/tributario/pf-vinculada.ts` |
| `// total anual entre R$ 600.000 e R$ 1.200.000, e 10% acima disso, com o IR já pago no ano` | `src/lib/tributario/pf-vinculada.ts` |
| `return ((renda - PF_IRPFM_PISO_ANUAL) / 60_000) * 0.01;` | `src/lib/tributario/pf-vinculada.ts` |
| `return Math.min(proLaboreMensal * 0.11, PF_INSS_TETO_MENSAL);` | `src/lib/tributario/pf-vinculada.ts` |
| `* Aplica redutor setorial (cesta básica, saúde, educação, agro têm redução de 60% — EC 132).` | `src/lib/tributario/projecao-reforma.ts` |
| `/** Alíquota efetiva atual de PIS+COFINS (default 9,25% Lucro Real / 3,65% Presumido) */` | `src/lib/tributario/projecao-reforma.ts` |
| `return 0.4; // 60% de redução` | `src/lib/tributario/projecao-reforma.ts` |
| `const LIMITE_SIMPLES_ALERTA = 4_320_000; // 90% — janela de risco de desenquadramento` | `src/lib/tributario/recomendar-empresa.ts` |
| `* A compensação é limitada a 30% do lucro real do período (Lei 9.065/95, art. 15).` | `src/lib/tributario/types.ts` |
| `* Compensação limitada a 30% da base positiva (Lei 9.065/95, art. 16).` | `src/lib/tributario/types.ts` |
| `// Serviços hospitalares (8%/12% exige estrutura hospitalar — IN RFB 1.700/17, art. 33)` | `src/lib/tributario/calculadora/atividade-cnae.ts` |
| `// A parcela de serviços só cai na presunção geral de 32% quando a atividade` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `// LUCRO PRESUMIDO — Trimestral com adicional 10%, PIS/COFINS cumulativo` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `// hospitalares 8%/12% — Lei 9.249/95, arts. 15 e 20) mantêm o seu percentual` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `// percentual próprio (transporte de cargas 8%/12%, passageiros 16%/12%,` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `const cofins = baseNormalPisCofins * 0.03 + (mono?.cofinsMonofasico ?? 0);` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `const csll = baseCsll * 0.09;` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `const irpjAdicional = excedenteTrim * 0.1;` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `const irpjBase = baseIrpj * 0.15;` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `const pis = baseNormalPisCofins * 0.0065 + (mono?.pisMonofasico ?? 0);` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `if (receitaBruta > LIMITE_ANUAL * 0.9)` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `valor: baseNormalPisCofins * 0.0065,` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `valor: baseNormalPisCofins * 0.03,` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `// === IRPJ + adicional 10% ===` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `// Compensação de prejuízo fiscal — limite 30%` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `compensacao = Math.min(prejuizo, lucroAntesCompensacao * 0.3);` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `const cofinsCredito = baseCreditos * 0.076;` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `const cofinsDebito = baseNormalPisCofins * 0.076;` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `const irpjAdicional = excedente * 0.1;` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `const irpjBase = lucroReal * 0.15;` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `const pisCredito = baseCreditos * 0.0165;` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `const pisDebito = baseNormalPisCofins * 0.0165;` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `if (baseCreditos < receitaLiquida * 0.3)` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `const cofinsAntigo = receita * 0.076 * fase.cofinsResidual;` | `src/lib/tributario/calculadora/reforma-tributaria.ts` |
| … +210 linhas — lista completa em `context.json` | |

## H. Parâmetros de negócio (constantes, prazos, limites)

### H.1 Constantes

| Constante | Valor | Arquivo |
|---|---|---|
| `FUSO` | `'America/Sao_Paulo'` | `playwright.financeiro.config.ts` |
| `API_CACHE_MAX_AGE` | `5` | `public/sw.js` |
| `ENTITY_TYPE` | `'anomalias_detectadas'` | `src/components/admin/AnomaliasDetectadasPanel.helpers.ts` |
| `TRIBUTARIO_JOB` | `'gerar-alertas-tributarios-diario'` | `src/components/admin/CronJobsStatus.tsx` |
| `MESES_PADRAO` | `12` | `src/components/admin/ManutencaoBancoPanel.tsx` |
| `TODAS` | `'todas'` | `src/components/admin/N8nDispatchLogsPanel.tsx` |
| `MIN_CONFIRMAR` | `10` | `src/components/admin/anomalias-review-queue/types.ts` |
| `MIN_FALSO_POSITIVO` | `15` | `src/components/admin/anomalias-review-queue/types.ts` |
| `TODOS` | `'todos'` | `src/components/admin/sso/SSOUserGroupsTab.tsx` |
| `SCIM_SP_CONFIG_SCHEMA` | `'urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig'` | `src/components/admin/sso/ScimSetupGuide.helpers.ts` |
| `MIN_DIAS` | `30` | `src/components/admin/telemetry/IndicesExcecoesPanel.tsx` |
| `FONTE_BENCHMARK` | `'Referência de mercado do setor (estimativa interna)'` | `src/components/analytics/BenchmarkingSetorial.tsx` |
| `DIAS` | `90` | `src/components/aprovacoes/ComprasEncerradasCard.tsx` |
| `TODOS` | `'__todos__'` | `src/components/asaas/AsaasAuditoriaPanel.tsx` |
| `LIMITE_OPCOES` | `200` | `src/components/bling/ProdutoCclasstribDialog.tsx` |
| `CALLBACK_EM_CURSO_MS` | `2` | `src/components/clientes/AnaliseCreditoPanel.tsx` |
| `IDS_POR_LOTE` | `100` | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| `SCORE_RISCO_ALTO` | `300` | `src/components/cobranca/previsao/risco.ts` |
| `SCORE_RISCO_MEDIO` | `500` | `src/components/cobranca/previsao/risco.ts` |
| `SCORE_RISCO_BAIXO` | `700` | `src/components/cobranca/previsao/risco.ts` |
| `GRUPO_AVULSO` | `'Navegação'` | `src/components/command-palette/commandPaletteNavigation.ts` |
| `POR_PAGINA` | `25` | `src/components/compliance/DecisoesRegimeTrilha.tsx` |
| `ALPHA` | `0.3` | `src/components/contabilidade/ImportLancamentosCSVDialog.tsx` |
| `VALIDADE_DOWNLOAD_SEGUNDOS` | `10` | `src/components/contabilidade/SpedEcfHistorico.tsx` |
| `COR_ATUAL` | `'#64748b'` | `src/components/contabilidade/elisao/ElisaoDashboardCharts.tsx` |
| `COR_SIMULADA` | `'#10b981'` | `src/components/contabilidade/elisao/ElisaoDashboardCharts.tsx` |
| `TITULO` | `'ÍNDICES ECONÔMICO-FINANCEIROS'` | `src/components/contabilidade/indices/exporters.ts` |
| `LIMITE_PARTIDAS` | `1000` | `src/components/contabilidade/razao-diario/DiarioTable.tsx` |
| `MSG_REQUER_APROVACAO` | `'Este pagamento requer aprovação antes de ser efetuado.'` | `src/components/contas-pagar/RegistrarPagamentoDialog.helpers.ts` |
| `SEM_CONTA` | `'sem-conta'` | `src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| `COOLDOWN` | `60000` | `src/components/contas-receber/ContasReceberKPIs.tsx` |
| `LIMITE_SEM_BUSCA` | `200` | `src/components/contas-receber/VincularManualmenteDialog.tsx` |
| `LIMITE_COM_BUSCA` | `50` | `src/components/contas-receber/VincularManualmenteDialog.tsx` |
| `TAMANHO_MINIMO_BUSCA` | `2` | `src/components/contas-receber/VincularManualmenteDialog.tsx` |
| `DEBOUNCE_BUSCA_MS` | `300` | `src/components/contas-receber/VincularManualmenteDialog.tsx` |
| `PAGINA_DLQ` | `20` | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| `SEM_EMPRESA` | `'sem-empresa'` | `src/components/copilot/CopilotGlobalFloat.tsx` |
| `LIMITE_DIAS` | `30` | `src/components/fluxo-caixa/RealizadoDiario.tsx` |
| `LIMITE` | `100` | `src/components/integracoes/WebhookEventsPanel.tsx` |
| `LIMITE_LISTA` | `50` | `src/components/integracoes/WebhookReplayPanel.tsx` |
| `LIMITE_LOTE` | `500` | `src/components/integracoes/WebhookReplayPanel.tsx` |
| `MENSAGEM_TESTE` | `'Teste de integracao WhatsApp - Promo Finance'` | `src/components/integracoes/WhatsAppConfigPanel.tsx` |
| `DEFAULT_DURATION` | `350` | `src/components/layout/transitions/presets.ts` |
| `DEFAULT_DISTANCE` | `24` | `src/components/layout/transitions/presets.ts` |
| `SWIPE_THRESHOLD` | `100` | `src/components/pix-hub/AprovacaoRapidaMobile.tsx` |
| `DEVICE_DATE_FMT` | `"dd/MM/yyyy '` | `src/components/security/KnownDevicesPanel.tsx` |
| `TAXA_EMPRESTIMO_COMPARATIVO` | `4` | `src/components/simuladores/simulador-antecipacao.config.ts` |
| `SALDO_MINIMO_ALERTA` | `1000` | `src/components/tesouraria/TesourariaCentralizada.tsx` |
| `DEFAULT_THEME` | `'dark'` | `src/components/theme/ThemeProvider.tsx` |
| `DIAS_ALERTA_VENCIMENTO` | `30` | `src/components/tributario/CertificadosDigitaisTab.tsx` |
| `TODOS` | `'__todos'` | `src/components/tributario/beneficios/BeneficiosFiscaisTab.tsx` |
| `TITULO` | `'REGIME MONOFÁSICO DE PIS/COFINS'` | `src/components/tributario/monofasico/exporters.ts` |
| `MAX_COMPARACAO` | `2` | `src/components/tributario/simulacoes-historico/HistoricoSimulacoesRegimePanel.tsx` |
| `SIDEBAR_COOKIE_MAX_AGE` | `60` | `src/components/ui/sidebar.tsx` |
| `SIDEBAR_WIDTH` | `'16rem'` | `src/components/ui/sidebar.tsx` |
| `SIDEBAR_WIDTH_MOBILE` | `'18rem'` | `src/components/ui/sidebar.tsx` |
| `JOBS_TTL_MS` | `10` | `src/contexts/jobs-core.ts` |
| `MAX_JOBS` | `30` | `src/contexts/jobs-core.ts` |
| `MOBILE_BREAKPOINT` | `768` | `src/hooks/use-mobile.tsx` |
| `LIMITE_ALERTAS` | `50` | `src/hooks/useAlertas.ts` |
| `LIMITE_ALERTAS_HEADER` | `20` | `src/hooks/useAlertas.ts` |
| `DIAS_PENDENCIA_CONCILIACAO` | `7` | `src/hooks/useAlertasPendenciaConciliacao.ts` |
| `FUNCAO` | `'credito-analise'` | `src/hooks/useAnalisesCredito.ts` |
| `TOAST_DURACAO_MIN` | `3` | `src/hooks/useAnomaliaPreferences.ts` |
| `TOAST_DURACAO_MAX` | `30` | `src/hooks/useAnomaliaPreferences.ts` |
| `TOAST_DURACAO_DEFAULT` | `12` | `src/hooks/useAnomaliaPreferences.ts` |
| `RECONNECT_DELAY_MS` | `5000` | `src/hooks/useAprovacoesPendentesCount.ts` |
| `PAGINA` | `1000` | `src/hooks/useApuracoesTributarias.ts` |
| `ESPERA_TESTE_MS` | `15` | `src/hooks/useAvisosExternos.ts` |
| `LIMITE_LINHAS` | `400` | `src/hooks/useBloatSnapshots.ts` |
| `FUNCAO` | `'calculo-iva'` | `src/hooks/useCalculoIva.ts` |
| `CHAVE` | `'pedidos-cancelar-transferencia'` | `src/hooks/useCancelarTransferencia.ts` |
| `TTL_CATALOGO_MS` | `30` | `src/hooks/useCatalogoCclasstrib.ts` |
| `MAX_AGENDAMENTO_MS` | `2` | `src/hooks/useCatalogoCclasstrib.ts` |
| `MIN_REF_VIDEO` | `8` | `src/hooks/useChavesPixFornecedor.ts` |
| `LIMITE_LINHAS` | `600` | `src/hooks/useCronJobLogs.ts` |
| `JANELA_PREVISAO_DIAS` | `90` | `src/hooks/useDadosAlertasPreditivos.ts` |
| `SEM_ENTIDADE` | `'Não informado'` | `src/hooks/useDadosAlertasPreditivos.ts` |
| `CHAVE` | `'pagamentos-da-conta'` | `src/hooks/useDesfazerPagamento.ts` |
| `CHAVE_PEDIDOS` | `'pedidos-desfazer-pagamento'` | `src/hooks/useDesfazerPagamento.ts` |
| `FILTRO_TODOS` | `'all'` | `src/hooks/useEventosSeguranca.ts` |
| `LIMITE_TIPOS` | `1000` | `src/hooks/useEventosSeguranca.ts` |
| `DIAS` | `30` | `src/hooks/useExigenciaFornecedor.ts` |
| `MOVIMENTACOES_PAGE_SIZE` | `1000` | `src/hooks/useFinancialOperations.ts` |
| `MOVIMENTACOES_SAFETY_CAP` | `5000` | `src/hooks/useFinancialOperations.ts` |
| `LIMITE_LINHAS` | `100` | `src/hooks/useGateSegurancaCi.ts` |
| `JUSTIFICATIVA_MIN` | `10` | `src/hooks/useGerarEvidenciasStream.ts` |
| `LIMITE_ADICIONAL_MES` | `20000` | `src/hooks/useIRPJCSLL.ts` |
| `ALIQUOTA_IRPJ` | `0.15` | `src/hooks/useIRPJCSLL.ts` |
| `ALIQUOTA_IRPJ_ADICIONAL` | `0.1` | `src/hooks/useIRPJCSLL.ts` |
| `ALIQUOTA_CSLL` | `0.09` | `src/hooks/useIRPJCSLL.ts` |
| `FUSO_PADRAO_BR` | `'America/Sao_Paulo'` | `src/hooks/useImportacaoXMLNFe.ts` |
| `ANO_INICIO_APROPRIACAO` | `2027` | `src/hooks/useImportacaoXMLNFe.ts` |
| `LIMITE_LINHAS` | `2000` | `src/hooks/useIndexUsage.ts` |
| `DISMISS_TTL_MS` | `1000` | `src/hooks/useInstallPrompt.ts` |
| `SEM_LINHAS` | `'Sem permissão ou registro inexistente: nada foi alterado.'` | `src/hooks/useIpWhitelist.ts` |
| `DEFAULT_CONCURRENCY` | `6` | `src/hooks/useLancamentosContabeis.ts` |
| `CONCURRENCY_MIN` | `1` | `src/hooks/useLancamentosContabeis.ts` |
| `CONCURRENCY_MAX` | `16` | `src/hooks/useLancamentosContabeis.ts` |
| `PAYLOAD_VERSION` | `1` | `src/hooks/useManagedFilters.ts` |
| `DEBOUNCE_MS` | `500` | `src/hooks/useManagedFilters.ts` |
| `LIMITE_LOGS_N8N` | `100` | `src/hooks/useN8nDispatchLogs.ts` |
| `TABELA` | `'n8n_workflow_configs'` | `src/hooks/useN8nWorkflowConfigs.ts` |
| `LIMITE_EVENTOS` | `500` | `src/hooks/useNfeEventos.ts` |
| `LOTE_CHAVES` | `50` | `src/hooks/useNfeEventos.ts` |
| `SEM_PERMISSAO` | `'Sem permissão para esta operação ou nota não encontrada'` | `src/hooks/useNotasFiscaisOCRGestao.ts` |
| `LIMITE_METRICAS_RPC` | `1000` | `src/hooks/useObservabilidadeBanco.ts` |
| `TOLERANCIA` | `0.01` | `src/hooks/usePreValidacaoSped.ts` |
| `ANO_MIN` | `2026` | `src/hooks/useProjecoesReforma.ts` |
| `ANO_MAX` | `2033` | `src/hooks/useProjecoesReforma.ts` |
| `CARGA_MAX` | `200` | `src/hooks/useProjecoesReforma.ts` |
| `CHAVE` | `'projecoes-reforma'` | `src/hooks/useProjecoesReformaSalvas.ts` |
| `DEBOUNCE_MS` | `800` | `src/hooks/useRascunhoEstado.ts` |
| `DEBOUNCE_MS` | `800` | `src/hooks/useRascunhoFormulario.ts` |
| `ID_TTL_MS` | `5` | `src/hooks/useRealtimeAuditToasts.ts` |
| `SIG_WINDOW_MS` | `10` | `src/hooks/useRealtimeAuditToasts.ts` |
| `MAX_IDS` | `500` | `src/hooks/useRealtimeAuditToasts.ts` |
| `SEM_EMPRESA` | `'sem-empresa'` | `src/hooks/useRecentItems.ts` |
| `MAX_RECENT` | `5` | `src/hooks/useRecentItems.ts` |
| `EMPRESA_TODAS` | `'all'` | `src/hooks/useReformaTributaria.ts` |
| `LIMITE_HISTORICO` | `200` | `src/hooks/useRegrasAlerta.ts` |
| `CHAVE_ETAPAS` | `'regua-cobranca-etapas'` | `src/hooks/useReguaEtapas.ts` |
| `CHAVE_HISTORICO` | `'regua-cobranca-historico'` | `src/hooks/useReguaEtapas.ts` |
| `LIMITE_HISTORICO` | `10` | `src/hooks/useRiscoCreditoCliente.ts` |
| `LIMITE_LINHAS_ERROS` | `500` | `src/hooks/useRuntimeErrorLogs.ts` |
| `SKIPPED_FLAG` | `'bitrix24-anomalia-skipped-warned'` | `src/hooks/useSincronizarAnomaliaBitrix.ts` |
| `JANELA_DIAS` | `7` | `src/hooks/useSlowQueryAlerts.ts` |
| `LIMITE_LINHAS` | `200` | `src/hooks/useSlowQueryAlerts.ts` |
| `SSO_USER_GROUPS_LIMIT` | `1000` | `src/hooks/useSsoUserGroups.ts` |
| `EXPORT_CAP` | `5000` | `src/hooks/useTrilhaAuditoria.ts` |
| `DEFAULT_PAGE` | `1` | `src/hooks/useUrlPage.ts` |
| `AMOSTRA` | `500` | `src/hooks/useValidacoesIpGeo.ts` |
| `LIMITE_LINHAS` | `50` | `src/hooks/useVigiaSaude.ts` |
| `TETO_LINHAS` | `500` | `src/hooks/admin/useBarramento.ts` |
| `MSG_FALTA_EMPRESA` | `'Escolha a empresa da conta.'` | `src/hooks/expert-actions/financial-actions.ts` |
| `PAGINA_CONTAS_PAGAR` | `1000` | `src/hooks/financial/useContasPagar.ts` |
| `MAX_PAGINAS_CONTAS_PAGAR` | `10` | `src/hooks/financial/useContasPagar.ts` |
| `PAGINA_CONTAS_RECEBER` | `1000` | `src/hooks/financial/useContasReceber.ts` |
| `MAX_PAGINAS_CONTAS_RECEBER` | `10` | `src/hooks/financial/useContasReceber.ts` |
| `ANOMALIA_DRAWER_EVENT` | `'open-anomalia-drawer'` | `src/lib/anomalia-routes.ts` |
| `CICLO_DIAS` | `9000` | `src/lib/barcode-parser.ts` |
| `TOLERANCIA` | `1` | `src/lib/conciliacao-tributaria.ts` |
| `MARCA` | `'DUPLICIDADE_DETECTADA:'` | `src/lib/contaDuplicada.ts` |
| `CUSTOM_FIELD_TEXT_MAX` | `500` | `src/lib/custom-field-values.ts` |
| `CHAVE_HISTORICO_GATES` | `'db-gates:ultima-execucao'` | `src/lib/db-gates.ts` |
| `CONTRACT_VERSION_HEADER` | `'x-contract-version'` | `src/lib/edge-function-error.ts` |
| `BOM` | `'\uFEFF'` | `src/lib/export-utils.ts` |
| `BUFFER_MAX` | `100` | `src/lib/filterHydrationTelemetry.ts` |
| `MAX_VALUE_LEN` | `32` | `src/lib/format-filter-value.ts` |
| `DEFAULT_TTL_MS` | `7` | `src/lib/import-checkpoint.ts` |
| `PALAVRA_CONFIRMA_BACKFILL` | `'APLICAR'` | `src/lib/manutencao-banco.ts` |
| `PAGINA` | `1000` | `src/lib/paginar-postgrest.ts` |
| `MAX_LINHAS` | `50` | `src/lib/paginar-postgrest.ts` |
| `MAX_REQUISICOES` | `500` | `src/lib/paginar-postgrest.ts` |
| `HEADER_HEIGHT` | `22` | `src/lib/pdf-layout.ts` |
| `FOOTER_HEIGHT` | `14` | `src/lib/pdf-layout.ts` |
| `MARGIN_X` | `14` | `src/lib/pdf-layout.ts` |
| `CHAVE_ULTIMA_RECARGA` | `'preload-error:ultima-recarga'` | `src/lib/preload-error-reload.ts` |
| `JANELA_ANTI_LACO_MS` | `60` | `src/lib/preload-error-reload.ts` |
| `TEXTO_VERSAO_NOVA` | `'Uma versão nova do sistema foi publicada.'` | `src/lib/preload-error-reload.ts` |
| `SCROLL_MEMORY_MAX_ENTRIES` | `30` | `src/lib/scrollMemory.ts` |
| `MAX_EVENTOS` | `1000` | `src/lib/sefaz-event-logger.ts` |
| `PROFUNDIDADE_MAXIMA` | `6` | `src/lib/sentryPrivacidade.ts` |
| `TETO_EVENTOS_POR_JANELA` | `20` | `src/lib/sentryPrivacidade.ts` |
| `TETO_REPETICAO_POR_ABA` | `2` | `src/lib/sentryPrivacidade.ts` |
| `JANELA_DO_TETO_MS` | `60` | `src/lib/sentryPrivacidade.ts` |
| `MAXIMO_DE_ASSINATURAS` | `500` | `src/lib/sentryPrivacidade.ts` |
| `SHARED_FILTERS_BUNDLE_VERSION` | `1` | `src/lib/sharedFiltersExport.ts` |
| `BUCKET_FINANCEIRO` | `'financeiro'` | `src/lib/storage-path.ts` |
| `EMAIL_SUPORTE` | `'ti@promobrindes.com.br'` | `src/lib/suporte.ts` |
| `ASSUNTO_SUPORTE` | `'Ajuda - Promo Finance'` | `src/lib/suporte.ts` |
| `DURACAO_MAXIMA_MS` | `2` | `src/lib/task-funnel.ts` |
| `MAX_BREADCRUMBS` | `20` | `src/lib/telemetry.ts` |
| `MAX_QUEUE` | `50` | `src/lib/telemetry.ts` |
| `FLUSH_DEBOUNCE_MS` | `2000` | `src/lib/telemetry.ts` |
| `KEEPALIVE_ORCAMENTO_BYTES` | `60` | `src/lib/telemetry.ts` |
| `MODAL_HISTORY_MARKER` | `'__modal_history__'` | `src/lib/unsaved-guard.ts` |
| `UNSAVED_GUARD_SENTINEL` | `'__unsaved_guard__'` | `src/lib/unsaved-guard.ts` |
| `OPEN_DIALOG_SELECTOR` | `'[role="` | `src/lib/unsaved-guard.ts` |
| `TEXTO_MAX` | `2000` | `src/lib/zappWeb.ts` |
| `TAMANHO_PAGINA_AUDITORIA` | `25` | `src/lib/asaas/estatisticas.ts` |
| `DIAS_OFFSET_MIN` | `-365` | `src/lib/cobranca/reguaEtapas.ts` |
| `DIAS_OFFSET_MAX` | `365` | `src/lib/cobranca/reguaEtapas.ts` |
| `EVENTO_ETAPA_SIMULADA` | `'regua_etapa_simulada'` | `src/lib/cobranca/reguaEtapas.ts` |
| `MS_DIA` | `86` | `src/lib/compras/conferencia-recebimento.ts` |
| `TOLERANCIA` | `0.005` | `src/lib/contabil/balancete-utils.ts` |
| `EPS` | `1` | `src/lib/contabil/indices.helpers.ts` |
| `TAMANHO_PAGINA` | `1000` | `src/lib/contabilidade/fontes-contabeis.ts` |
| `MAX_PAGINAS` | `100` | `src/lib/contabilidade/fontes-contabeis.ts` |
| `SUBLIMITE_ESTADUAL` | `3` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `FATOR_R_CORTE` | `0.28` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `RAT_PADRAO` | `0.02` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `ALIQ_ICMS_FORA_DAS` | `0.18` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `ALIQ_ISS_FORA_DAS` | `0.05` | `src/lib/contabilidade/simulacao-regimes.ts` |
| `ALIQ_ICMS` | `0.18` | `src/lib/contabilidade/tributos-detalhados.ts` |
| `ALIQ_ISS` | `0.05` | `src/lib/contabilidade/tributos-detalhados.ts` |
| `ALIQ_PIS` | `0.0165` | `src/lib/contabilidade/tributos-detalhados.ts` |
| `ALIQ_COFINS` | `0.076` | `src/lib/contabilidade/tributos-detalhados.ts` |
| `ALIQ_CPP_PATRONAL` | `0.22` | `src/lib/contabilidade/tributos-detalhados.ts` |
| `OBSERVACAO_LIBERACAO_MIN` | `10` | `src/lib/duplicidade/bloqueios.ts` |
| `OBSERVACAO_MAX` | `500` | `src/lib/duplicidade/bloqueios.ts` |
| `TEMPO_BLOQUEIO_MIN_MINUTOS` | `1` | `src/lib/duplicidade/regras.ts` |
| `TEMPO_BLOQUEIO_MAX_MINUTOS` | `43200` | `src/lib/duplicidade/regras.ts` |
| `TEMPO_BLOQUEIO_PADRAO_MINUTOS` | `60` | `src/lib/duplicidade/regras.ts` |
| `MARGIN` | `40` | `src/lib/export-contabil/livro-oficial.ts` |
| `BOM` | `'\uFEFF'` | `src/lib/export-contabil/utils.ts` |
| `TOLERANCIA_VALOR` | `0.05` | `src/lib/financeiro/conciliacao-extrato.ts` |
| `TOLERANCIA_DIAS` | `5` | `src/lib/financeiro/conciliacao-extrato.ts` |
| `SIMILARIDADE_PAGADOR` | `0.3` | `src/lib/financeiro/conciliacao-extrato.ts` |
| `SIMILARIDADE_IDENTIFICACAO` | `0.6` | `src/lib/financeiro/conciliacao-extrato.ts` |
| `MILISSEGUNDOS_POR_DIA` | `86` | `src/lib/financeiro/conciliacao-extrato.ts` |
| `STATUS_RECEBER_QUITADO` | `'pago'` | `src/lib/financeiro/status-titulo.ts` |
| `INICIO_OBRIGATORIEDADE_IBSCBS` | `'2026-08-03'` | `src/lib/nfe/pre-validar-ibscbs.ts` |
| `CENTAVOS` | `100` | `src/lib/nfe/pre-validar-ibscbs.ts` |
| `STORE` | `'fila'` | `src/lib/offline/fila-offline.ts` |
| `DB_VERSION` | `1` | `src/lib/offline/fila-offline.ts` |
| `STORE` | `'consultas'` | `src/lib/offline/fiscal-cache.ts` |
| `DB_VERSION` | `1` | `src/lib/offline/fiscal-cache.ts` |
| `TTL_PADRAO_MS` | `7` | `src/lib/offline/fiscal-cache.ts` |
| `DIAS_VALIDADE_CONVITE` | `7` | `src/lib/organizacoes/convites.ts` |
| `BOM` | `'\uFEFF'` | `src/lib/pdf-generator/fluxo-caixa.ts` |
| `TOLERANCIA_PADRAO` | `1` | `src/lib/reforma-tributaria/conciliacao-nota.ts` |
| `FUNDAMENTO_PLENO` | `'ADCT (EC 132/2023) — regime definitivo a partir de 2033'` | `src/lib/reforma-tributaria/cronograma-oficial.ts` |
| `SCIM_USER_SCHEMA` | `'urn:ietf:params:scim:schemas:core:2.0:User'` | `src/lib/scim/userTemplate.ts` |
| `HEALTH_VERSAO` | `2` | `src/lib/sefaz-contingency/storage.ts` |
| `RESET_TTL_MINUTOS` | `60` | `src/lib/seguranca/tokens-conta.ts` |
| `VERIFICACAO_EMAIL_TTL_HORAS` | `24` | `src/lib/seguranca/tokens-conta.ts` |
| `REENVIO_VERIFICACAO_COOLDOWN_S` | `60` | `src/lib/seguranca/tokens-conta.ts` |
| `BULK_MAX_USERS` | `200` | `src/lib/sso/sandbox-bulk-runner.ts` |
| `SISTEMA_TAREFAS` | `'finance'` | `src/lib/tarefas/registrarTarefas.ts` |
| `TOLERANCIA_CENTAVOS` | `0.5` | `src/lib/transaction-matcher/types.ts` |
| `LIMITE_SIMPLES_NACIONAL` | `4` | `src/lib/tributario/aliquotas-simples.ts` |
| `TOLERANCIA` | `0.01` | `src/lib/tributario/conciliacao-extrato.ts` |
| `EPSILON` | `1` | `src/lib/tributario/diagnostico-parametros.ts` |
| `AVISO_REGIME_AUSENTE` | `'Regime tributário não cadastrado — pontuada como Lucro Real'` | `src/lib/tributario/empresa-candidata.ts` |
| `TERCEIROS_PADRAO` | `0.058` | `src/lib/tributario/encargos-folha.ts` |
| `IRPFM_LIMITE_ISENCAO_MENSAL` | `50` | `src/lib/tributario/irpfm.ts` |
| `IRPFM_LIMITE_ANUAL_BASE` | `600` | `src/lib/tributario/irpfm.ts` |
| `NATUREZA_VENDA_DENTRO_ESTADO` | `'VENDAS DE MERCADORIAS DENTRO DO ESTADO'` | `src/lib/tributario/natureza-operacao.ts` |
| `NATUREZA_VENDA_FORA_ESTADO` | `'VENDAS DE MERCADORIAS FORA DO ESTADO'` | `src/lib/tributario/natureza-operacao.ts` |
| `CFOP_VENDA_DENTRO_ESTADO` | `'5102'` | `src/lib/tributario/natureza-operacao.ts` |
| `CFOP_VENDA_FORA_ESTADO` | `'6102'` | `src/lib/tributario/natureza-operacao.ts` |
| `PF_LIMITE_IRRF_DIVIDENDOS_MENSAL` | `50` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_ALIQUOTA_IRRF_DIVIDENDOS` | `0.1` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_IRPFM_PISO_ANUAL` | `600` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_IRPFM_TETO_ANUAL` | `1` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_IRPFM_ALIQUOTA_MAXIMA` | `0.1` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_IRPF_ISENCAO_MENSAL` | `5` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_IRPF_LIMITE_REDUTOR_MENSAL` | `7` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_INSS_TETO_MENSAL` | `932.31` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_IRPF_DESCONTO_SIMPLIFICADO_MENSAL` | `607.2` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_ALIQUOTA_OUTRAS_RENDAS` | `0.15` | `src/lib/tributario/pf-vinculada.ts` |
| `PF_SALARIO_MINIMO_2026` | `1` | `src/lib/tributario/pf-vinculada.ts` |
| `ANO_BASE_CARGA_ATUAL` | `2025` | `src/lib/tributario/projecao-reforma-salva.ts` |
| `LIMITE_SIMPLES` | `4` | `src/lib/tributario/recomendar-empresa.ts` |
| `LIMITE_SIMPLES_ALERTA` | `4` | `src/lib/tributario/recomendar-empresa.ts` |
| `TIPO_SIMULACAO_REGIMES` | `'comparativo_regimes'` | `src/lib/tributario/simulacoes-historico.ts` |
| `VERSAO_MOTOR_TRIBUTARIO` | `'3.8.0'` | `src/lib/tributario/versao.ts` |
| `INDICADOR_PADRAO` | `'carga_tributaria_total'` | `src/lib/tributario/benchmarks/benchmark-setorial.ts` |
| `LIMITE_ANUAL` | `78` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `LIMITE_ADICIONAL_TRIMESTRAL` | `60` | `src/lib/tributario/calculadora/lucro-presumido.ts` |
| `LIMITE_ADICIONAL_ANUAL` | `240` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `LIMITE_ADICIONAL_TRIMESTRAL` | `60` | `src/lib/tributario/calculadora/lucro-real.ts` |
| `LIMITE_ANUAL` | `4` | `src/lib/tributario/calculadora/simples-nacional.ts` |
| `SUBLIMITE_PADRAO` | `3` | `src/lib/tributario/calculadora/simples-nacional.ts` |
| `FATOR_R_CORTE` | `0.28` | `src/lib/tributario/calculadora/simples-nacional.ts` |
| `LOTE_CODIGOS` | `300` | `src/lib/tributario/catalogos/cclasstrib.ts` |
| `MS_POR_DIA` | `24` | `src/lib/tributario/catalogos/classificacao-offline.ts` |
| `ISS_PISO_LEGAL` | `0.02` | `src/lib/tributario/catalogos/coerencia-iss.ts` |
| `ISS_TETO_LEGAL` | `0.05` | `src/lib/tributario/catalogos/coerencia-iss.ts` |
| `EPSILON` | `1` | `src/lib/tributario/catalogos/coerencia-iss.ts` |
| `EPSILON` | `1` | `src/lib/tributario/catalogos/coerencia-mva.ts` |
| `MVA_MAXIMO` | `3` | `src/lib/tributario/catalogos/coerencia-ncm.ts` |
| `EPSILON` | `1` | `src/lib/tributario/catalogos/coerencia-ncm.ts` |
| `EPSILON` | `1` | `src/lib/tributario/catalogos/coerencia-ufs.ts` |
| `EPSILON` | `1` | `src/lib/tributario/catalogos/coerencia.ts` |
| `LOTE_CODIGOS` | `300` | `src/lib/tributario/catalogos/fundamentacao-legal.ts` |
| `CONJUNTO_AMPLO` | `'CBS e IBS'` | `src/lib/tributario/catalogos/fundamentacao-legal.ts` |
| `UFS_ESPERADAS` | `27` | `src/lib/tributario/catalogos/painel.ts` |
| `EPSILON` | `1` | `src/lib/tributario/catalogos/painel.ts` |
| `PESO_CRITICO` | `12` | `src/lib/tributario/catalogos/saude.ts` |
| `PESO_ATENCAO` | `4` | `src/lib/tributario/catalogos/saude.ts` |
| `PESO_REJEICAO` | `6` | `src/lib/tributario/catalogos/saude.ts` |
| `DIAS_ALERTA_CATALOGO_RFB` | `7` | `src/lib/tributario/catalogos/saude.ts` |
| `DIAS_ALERTA_CATALOGO_RFB_SEMANAL` | `9` | `src/lib/tributario/catalogos/saude.ts` |
| `MS_POR_DIA` | `86` | `src/lib/tributario/catalogos/saude.ts` |
| `VALOR_MINIMO_DARF` | `10` | `src/lib/tributario/darf/tabelas.ts` |
| `VALOR_MINIMO_QUOTA` | `1000` | `src/lib/tributario/darf/tabelas.ts` |
| `MULTA_MORA_DIARIA` | `0.0033` | `src/lib/tributario/darf/tabelas.ts` |
| `MULTA_MORA_TETO` | `0.2` | `src/lib/tributario/darf/tabelas.ts` |
| `SELIC_PADRAO_MENSAL` | `0.0089` | `src/lib/tributario/darf/tabelas.ts` |
| `MS_DIA` | `86` | `src/lib/tributario/darf/vencimento.ts` |
| `PERCENTUAL_LIMITE_JCP` | `0.5` | `src/lib/tributario/elisao/detectar-jcp.ts` |
| `ALIQUOTA_ECONOMIA_JCP` | `0.34` | `src/lib/tributario/elisao/detectar-jcp.ts` |
| `ALIQUOTA_IRRF_JCP` | `0.15` | `src/lib/tributario/elisao/detectar-jcp.ts` |
| `PL_MINIMO_JCP` | `100` | `src/lib/tributario/elisao/detectar-jcp.ts` |
| `NCM_TAMANHO` | `8` | `src/lib/tributario/elisao/regras-creditos.ts` |
| `PESO_NCM_EXATO` | `1000` | `src/lib/tributario/elisao/regras-creditos.ts` |
| `PESO_CST` | `1` | `src/lib/tributario/elisao/regras-creditos.ts` |
| `TJLP_ANUAL` | `0.0712` | `src/lib/tributario/elisao/types.ts` |
| … +273 linhas — lista completa em `context.json` | | |

### H.2 Prazos, expirações e janelas de tempo

| Trecho | Arquivo |
|---|---|
| `timeout: 120 * 1000,` | `playwright.config.ts` |
| `timeout: 30 * 1000,` | `playwright.config.ts` |
| `timeout: 5000,` | `playwright.config.ts` |
| `timeout: 120 * 1000,` | `playwright.critical.config.ts` |
| `timeout: 30 * 1000,` | `playwright.critical.config.ts` |
| `timeout: 5000,` | `playwright.critical.config.ts` |
| `timeout: 120 * 1000,` | `playwright.destructive.config.ts` |
| `timeout: 30 * 1000,` | `playwright.destructive.config.ts` |
| `timeout: 5000,` | `playwright.destructive.config.ts` |
| `expect: { timeout: 7_000 },` | `playwright.financeiro.config.ts` |
| `timeout: 120_000,` | `playwright.financeiro.config.ts` |
| `timeout: 45_000,` | `playwright.financeiro.config.ts` |
| `const API_CACHE_MAX_AGE = 5 * 60 * 1000; // 5 minutes` | `public/sw.js` |
| `else setTimeout(cb, 2500);` | `src/main.tsx` |
| `if (typeof ric === 'function') ric(cb, { timeout: 4000 });` | `src/main.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/admin/FiscalHealthBadge.tsx` |
| `const last7 = attempts.filter((a) => new Date(a.created_at) >= subDays(new Date(), 7));` | `src/components/admin/sso/SSOMetricsPanel.tsx` |
| `const timeout = setTimeout(() => controller.abort(), 8000);` | `src/components/admin/sso/ScimSetupGuide.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/admin/telemetry/CatalogosTributariosHistoryPanel.tsx` |
| `return 30 * 60 * 1000; // 30 min` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `return 5 * 60 * 1000; // 5 min` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `return 6 * 60 * 60 * 1000; // 6 horas (7d/custom)` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `return 60 * 60 * 1000; // 1 hora` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `.gte('data_vencimento', format(subMonths(hoje, 6), 'yyyy-MM-dd'));` | `src/components/analytics/BenchmarkingSetorial.tsx` |
| `return sum + diff / (1000 * 60 * 60 * 24);` | `src/components/analytics/BenchmarkingSetorial.tsx` |
| `setTimeout(() => setCopied(null), 2000);` | `src/components/api/DocumentacaoAPI.tsx` |
| `const desde = new Date(Date.now() - DIAS * 24 * 60 * 60 * 1000).toISOString();` | `src/components/aprovacoes/ComprasEncerradasCard.tsx` |
| `const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));` | `src/components/asaas/ExtratoAsaasPanel.tsx` |
| `window.setTimeout(() => setCopied(false), 2000);` | `src/components/audit/AuditDiffView.tsx` |
| `setTimeout(() => setCopied(null), 2000);` | `src/components/boletos/BoletoBarcode.tsx` |
| `setTimeout(() => setCopied(false), 2000);` | `src/components/boletos/BoletoPreviewPanel.tsx` |
| `setTimeout(() => setCopiedId(null), 2000);` | `src/components/clientes/PortalClientePanel.tsx` |
| `const em30Dias = addDays(hoje, 30);` | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/compliance/TrilhaTable.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/conciliacao/ConciliacaoDashboard.tsx` |
| `ini = startOfDay(subDays(hoje, 29));` | `src/components/contabilidade/LancamentosTab.tsx` |
| `ini = startOfDay(subDays(hoje, 6));` | `src/components/contabilidade/LancamentosTab.tsx` |
| `window.setTimeout(() => { iframe.remove(); URL.revokeObjectURL(url); }, 1000);` | `src/components/contabilidade/LivroRazaoTab.tsx` |
| `ini = toIsoDate(startOfDay(subDays(hoje, 29)));` | `src/components/contabilidade/RazaoDiarioTab.tsx` |
| `ini = toIsoDate(startOfDay(subDays(hoje, 6)));` | `src/components/contabilidade/RazaoDiarioTab.tsx` |
| `copyTimer.current = setTimeout(() => setHashCopied(false), 2000);` | `src/components/contabilidade/SpedEcdWizardStep3.tsx` |
| `copyTimerRef.current = setTimeout(() => setIsCopied(false), 2000);` | `src/components/contabilidade/ValidacoesPreSpedDialog.tsx` |
| `const t = setTimeout(() => setRascunhoRestaurado(false), 4000);` | `src/components/contabilidade/sped-contabil/useSpedContabilState.ts` |
| `setTimeout(() => setExportStatus('idle'), 4000);` | `src/components/contabilidade/sped-contabil/useSpedContabilState.ts` |
| `setTimeout(() => setExportStatus('idle'), 5000);` | `src/components/contabilidade/sped-contabil/useSpedContabilState.ts` |
| `window.setTimeout(() => el.classList.remove('row-highlight-flash'), 3000);` | `src/components/contabilidade/sped-ecf-wizard/crosscheck.ts` |
| `copyTimer.current = setTimeout(() => setHashCopied(false), 2000);` | `src/components/contabilidade/sped-ecf-wizard/useSpedEcfWizardState.ts` |
| `(1000 * 60 * 60 * 24)` | `src/components/dashboard/DashboardExecutivo.tsx` |
| `await new Promise((r) => setTimeout(r, 1500));` | `src/components/design-system-debug/DesignSystemAudit.tsx` |
| `toast.promise(new Promise((resolve) => setTimeout(resolve, 2000)), {` | `src/components/design-system-debug/DesignSystemAudit.tsx` |
| `setTimeout(() => this.setState({ copied: false }), 2000);` | `src/components/error/ErrorBoundary.tsx` |
| `? conversationDate < subDays(new Date(), 30)` | `src/components/expert/expertPageSupport.ts` |
| `setTimeout(() => setCopied(false), 2000);` | `src/components/nfe/NFePreview.tsx` |
| `'24h': 24 * 60 * 60 * 1000,` | `src/components/nfe/SefazAnalytics.tsx` |
| `'30d': 30 * 24 * 60 * 60 * 1000,` | `src/components/nfe/SefazAnalytics.tsx` |
| `'7d': 7 * 24 * 60 * 60 * 1000,` | `src/components/nfe/SefazAnalytics.tsx` |
| `'90d': 90 * 24 * 60 * 60 * 1000,` | `src/components/nfe/SefazAnalytics.tsx` |
| `const timer = setTimeout(() => { setShowReconnected(false); setWasOffline(false); }, 3000);` | `src/components/offline/OfflineBanner.tsx` |
| `const timer = setTimeout(() => setShowWelcome(true), 2000);` | `src/components/onboarding/GuidedTour.tsx` |
| `setTimeout(() => setJustCompleted(null), 1500);` | `src/components/onboarding/OnboardingChecklist.tsx` |
| `setTimeout(() => { setShowCelebration(true); setTimeout(() => setShowCelebration(false), 4000);` | `src/components/onboarding/OnboardingChecklist.tsx` |
| `window.setTimeout(() => observer.disconnect(), 5000);` | `src/components/providers/NavigationTracker.tsx` |
| `const dias = Math.floor((alvo - Date.now()) / (1000 * 60 * 60 * 24));` | `src/components/tributario/CertificadosDigitaisTab.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/tributario/dashboard/CalculadoraWidget.tsx` |
| `setTimeout(() => resolve(lazyImport()), 1000 * Math.pow(2, retryCount - 1))` | `src/components/ui/lazy-load.utils.tsx` |
| `end: subDays(startOfDay(new Date()), 1),` | `src/components/ui/quick-date-filters.tsx` |
| `start: startOfDay(subDays(new Date(), 29)),` | `src/components/ui/quick-date-filters.tsx` |
| `start: startOfDay(subDays(new Date(), 6)),` | `src/components/ui/quick-date-filters.tsx` |
| `await new Promise((r) => setTimeout(r, 1500));` | `src/components/ui/ux-validator.tsx` |
| `export const JOBS_TTL_MS = 10 * 60 * 1000;` | `src/contexts/jobs-core.ts` |
| `const emTresDias = toISOLocal(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));` | `src/hooks/useAlertas.ts` |
| `(new Date(d.dataVencimento).getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)` | `src/hooks/useAlertasPreditivos.ts` |
| `dataPrevisao: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),` | `src/hooks/useAlertasPreditivos.ts` |
| `(dataExpiracao.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)` | `src/hooks/useAuditoriaCompliance.ts` |
| `(hoje.getTime() - competencia.getTime()) / (1000 * 60 * 60 * 24)` | `src/hooks/useAuditoriaCompliance.ts` |
| `staleTime: 30 * 60 * 1000,` | `src/hooks/useBenchmarkSetorial.ts` |
| `const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);` | `src/hooks/useBlingNFe.ts` |
| `.lt('data_pagamento', toISOLocal(addMonths(parseDateOnly(`${period}-01`), 1)));` | `src/hooks/useBudget.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useCalculadoraDadosReais.ts` |
| `const TTL_CATALOGO_MS = 30 * 60 * 1000;` | `src/hooks/useCatalogoCclasstrib.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/hooks/useCatalogoIssMunicipal.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useCatalogosFiscais.ts` |
| `gcTime: 60 * 60 * 1000,` | `src/hooks/useCnaes.ts` |
| `staleTime: 30 * 60 * 1000,` | `src/hooks/useCnaes.ts` |
| `const trintaDiasAtras = toISOLocal(subDays(new Date(), 30));` | `src/hooks/useCobrancas.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useConformidadeFiscal.ts` |
| `const diffDias = Math.ceil((dataVenc.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));` | `src/hooks/useContasPagarLogic.calculos.ts` |
| `const endOfPrevMonth = endOfMonth(subMonths(today, 1));` | `src/hooks/useContasPagarLogic.calculos.ts` |
| `const startOfPrevMonth = startOfMonth(subMonths(today, 1));` | `src/hooks/useContasPagarLogic.calculos.ts` |
| `return Math.ceil((dataVenc.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));` | `src/hooks/useContasPagarLogic.calculos.ts` |
| `const endOfPrevMonth = endOfMonth(subMonths(today, 1));` | `src/hooks/useContasReceberLogic.calculos.ts` |
| `const endOfWeek = addDays(today, 7);` | `src/hooks/useContasReceberLogic.calculos.ts` |
| `const startOfPrevMonth = startOfMonth(subMonths(today, 1));` | `src/hooks/useContasReceberLogic.calculos.ts` |
| `return new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useCronJobLogs.ts` |
| `staleTime: 30 * 60 * 1000,` | `src/hooks/useDRETributaria.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useDadosAlertasPreditivos.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useDashboardTributario.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useDemonstrativosContabeis.ts` |
| `const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useDigestEnviosLog.ts` |
| `const desde = new Date(Date.now() - DIAS * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useExigenciaFornecedor.ts` |
| `const em30Dias = addDays(hoje, 30);` | `src/hooks/useExpertContext.ts` |
| `const em7Dias = addDays(inicioHoje, 7);` | `src/hooks/useExpertContext.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/hooks/useFinancialOperations.ts` |
| `staleTime: 2 * 60 * 1000,` | `src/hooks/useFinancialOperations.ts` |
| `const limite30d = format(addDays(new Date(), 30), 'yyyy-MM-dd');` | `src/hooks/useFluxoCaixa.ts` |
| `const STORAGE_TTL_MS = 10 * 60 * 1000;` | `src/hooks/useGerarEvidenciasStream.ts` |
| `staleTime: 10 * 60 * 1000,` | `src/hooks/useHeatmapTributario.ts` |
| `(1000 * 60 * 60 * 24)` | `src/hooks/useInadimplenciaSegmentada.ts` |
| `const desde24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useInsightsIA.ts` |
| `const DISMISS_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days` | `src/hooks/useInstallPrompt.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useMetricasAprendizadoIA.ts` |
| `(new Date().getTime() - dataOrigem.getTime()) / (1000 * 60 * 60 * 24 * 30)` | `src/hooks/usePerDcomp.ts` |
| `staleTime: 30 * 60 * 1000,` | `src/hooks/usePlanoContas.ts` |
| `const timer = setTimeout(prefetchRelatedRoutes, 1500);` | `src/hooks/usePrefetchRoutes.ts` |
| `if (age < 2 * 60 * 1000) {` | `src/hooks/usePrefetchRoutes.ts` |
| `staleTime: 2 * 60 * 1000,` | `src/hooks/usePrefetchRoutes.ts` |
| `window.requestIdleCallback(prefetch, { timeout: 3000 });` | `src/hooks/usePrefetchRoutes.ts` |
| `{ timeout: 2000 }` | `src/hooks/usePrefetchRoutes.ts` |
| `staleTime: 30 * 60 * 1000,` | `src/hooks/usePrevisaoTributaria.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useProdutoCclasstribPadrao.ts` |
| `const ID_TTL_MS = 5 * 60 * 1000; // mesmo id nunca repete em 5 min` | `src/hooks/useRealtimeAuditToasts.ts` |
| `staleTime: 30 * 60 * 1000,` | `src/hooks/useRelatorioAnual.ts` |
| `const mesAnterior = subMonths(mesAtual, 12); // Mesmo mês do ano anterior` | `src/hooks/useRelatoriosData.ts` |
| `(parseDateOnly(r.data_vencimento).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)` | `src/hooks/useRetencoesFonte.ts` |
| `const since = new Date(Date.now() - diasJanela * 24 * 60 * 60 * 1000)` | `src/hooks/useSLOMetrics.ts` |
| `const tresMesesAtras = subMonths(new Date(), 3);` | `src/hooks/useScoringClientes.ts` |
| `staleTime: 5 * 60 * 1000, // Cache por 5 minutos` | `src/hooks/useScoringClientes.ts` |
| `return new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useSlowQueryAlerts.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useUsuarioTarefasId.ts` |
| `return new Date(Date.now() - horas * 60 * 60 * 1000).toISOString();` | `src/hooks/useValidacoesIpGeo.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useVendedores.ts` |
| `const desde = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useViews.ts` |
| `return new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useVigiaSaude.ts` |
| `timeout: 60000,` | `src/hooks/useWebAuthn.ts` |
| `refetchInterval: 5 * 60 * 1000,` | `src/hooks/bling/useOAuth.ts` |
| `staleTime: 2 * 60 * 1000,` | `src/hooks/bling/useOAuth.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/financial/useClientesFornecedores.ts` |
| `(dataEvento.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)` | `src/lib/cashflow-scenarios.ts` |
| `const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));` | `src/lib/collection-engine.ts` |
| `setTimeout(() => { signOutInFlight = false; }, 5000);` | `src/lib/edge-function-error.ts` |
| `return Math.ceil(diff / (1000 * 60 * 60 * 24));` | `src/lib/formatters.ts` |
| `return Math.floor(diff / (1000 * 60 * 60 * 24));` | `src/lib/formatters.ts` |
| `config: 5 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `financial: 2 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `gcTime: 10 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `normal: 10 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `staleTime: 2 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `static: 10 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `static: 30 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `volatile: 5 * 60 * 1000,` | `src/lib/queryClient.ts` |
| `const duasHorasAtras = new Date(Date.now() - 2 * 60 * 60 * 1000);` | `src/lib/sefaz-rejection-monitor.ts` |
| `const umaHoraAtras = new Date(Date.now() - 60 * 60 * 1000);` | `src/lib/sefaz-rejection-monitor.ts` |
| `new Date().getTime() - a.dataDetectado.getTime() < 5 * 60 * 1000` | `src/lib/sefaz-rejection-monitor.ts` |
| `export const JANELA_DO_TETO_MS = 60 * 60 * 1000;` | `src/lib/sentryPrivacidade.ts` |
| `const DURACAO_MAXIMA_MS = 2 * 60 * 60 * 1000;` | `src/lib/task-funnel.ts` |
| `export const TTL_PADRAO_MS = 7 * 24 * 60 * 60 * 1000;` | `src/lib/offline/fiscal-cache.ts` |
| `(Date.now() - new Date(dados.dataEmissao).getTime()) / (1000 * 60 * 60 * 24)` | `src/lib/sefaz-simulator/validacao.ts` |
| `descricao: `Data próxima ao vencimento (${Math.floor(Math.abs(transacao.data.getTime() - lancamento.dataVencimento.getTime()) / (1000 * 60 * 60 * 24))} dias)`,` | `src/lib/transaction-matcher/matcher.ts` |
| `const diffDias = diffMs / (1000 * 60 * 60 * 24);` | `src/lib/transaction-matcher/similarity.ts` |
| `const MS_POR_DIA = 24 * 60 * 60 * 1000;` | `src/lib/tributario/catalogos/classificacao-offline.ts` |
| `return { from: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(), to };` | `src/pages/AdminTelemetria.tsx` |
| `return { from: new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString(), to };` | `src/pages/AdminTelemetria.tsx` |
| `return { from: new Date(now.getTime() - 60 * 60 * 1000).toISOString(), to };` | `src/pages/AdminTelemetria.tsx` |
| `return { from: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(), to };` | `src/pages/AdminTelemetria.tsx` |
| `from: subDays(new Date(), 7),` | `src/pages/AuditLogs.tsx` |
| `const t = setTimeout(() => sessionStorage.removeItem('sso-slo-done-shown'), 5000);` | `src/pages/Auth.hooks.ts` |
| `const lastMonth = subMonths(new Date(), 1);` | `src/pages/BI.tsx` |
| `dataInicioIso: subDays(new Date(), 30).toISOString(),` | `src/pages/DashboardReceber.helpers.ts` |
| `const em30dias = format(addDays(hoje, 30), 'yyyy-MM-dd');` | `src/pages/DashboardReceber.tsx` |
| `const em7dias = format(addDays(hoje, 7), 'yyyy-MM-dd');` | `src/pages/DashboardReceber.tsx` |
| `else if (value === '30') ini = subDays(hoje, 30);` | `src/pages/DashboardReceber.tsx` |
| `else if (value === '365') ini = subDays(hoje, 365);` | `src/pages/DashboardReceber.tsx` |
| `else if (value === '90') ini = subDays(hoje, 90);` | `src/pages/DashboardReceber.tsx` |
| `if (value === '7') ini = subDays(hoje, 7);` | `src/pages/DashboardReceber.tsx` |
| `let ini = subDays(hoje, 30);` | `src/pages/DashboardReceber.tsx` |
| `setTimeout(() => setCopiedId(null), 2000);` | `src/pages/Expert.tsx` |
| `setTimeout(() => setCopiado(null), 2000);` | `src/pages/PortalClientePublico.tsx` |
| `setTimeout(() => setCopied(false), 2000);` | `src/pages/admin/ApiManagement.tsx` |
| `const [fromIso, setFromIso] = useState<string>(subDays(new Date(), 30).toISOString());` | `src/pages/admin/AuditSsoProfileSync.tsx` |
| `fromIso: subDays(new Date(), 30).toISOString(),` | `src/pages/admin/SSOJitEvents.tsx` |
| `setTimeout(async () => { // Libera a trava ANTES do flush: uma nova falha dentro dele precisa // poder agendar a próxima tentativa. reenvioAgendado = null; try …` | `supabase/functions/_shared/console-persist.ts` |
| `setTimeout(async () => { try { await flush(); } finally { agendado = null; resolve(); } }, 2000);` | `supabase/functions/_shared/console-persist.ts` |
| `post(await cabecalhosAssinados(SEGREDO, CORPO, Date.now() - 10 * 60 * 1000))` | `supabase/functions/_shared/eventos-supply_test.ts` |
| `"DELETE FROM public.alertas WHERE user_id = 42 AND created_at < now() - interval '90 days'",` | `supabase/functions/_shared/sql-write-guard_test.ts` |
| `export const CHALLENGE_TTL_MS = 5 * 60 * 1000;` | `supabase/functions/_shared/webauthn-regras.ts` |
| `export const MFA_VERIFICACAO_JANELA_MS = 5 * 60 * 1000;` | `supabase/functions/_shared/webauthn-regras.ts` |
| `return new Date(verificadoEm.getTime() + MFA_SESSAO_TTL_HORAS * 60 * 60 * 1000);` | `supabase/functions/_shared/webauthn-regras.ts` |
| `assertEquals(avaliarVerificacaoMfa({ aal: 'aal2', totpEm: t - 60 * 60 * 1000 }, AGORA), {` | `supabase/functions/_shared/webauthn-regras_test.ts` |
| `export const JANELA_TIMESTAMP_MS = 5 * 60 * 1000;` | `supabase/functions/_shared/webhook-auth.ts` |
| `'x-webhook-timestamp': String(Date.now() - 10 * 60 * 1000),` | `supabase/functions/_shared/webhook-auth_test.ts` |
| `if (expiresAt.getTime() - now.getTime() < 30 * 60 * 1000) {` | `supabase/functions/bling-proxy/index.ts` |
| `const expiresAt = new Date(fetchedAt.getTime() + CACHE_TTL_DAYS * 24 * 60 * 60 * 1000);` | `supabase/functions/cnpja-lookup/index.ts` |
| `const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);` | `supabase/functions/convidar-contador/index.ts` |
| `expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),` | `supabase/functions/decidir-regime/index.ts` |
| `.gte('started_at', new Date(Date.now() - 10 * 60 * 1000).toISOString())` | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| `.lt('created_at', new Date(Date.now() - 5 * 60 * 1000).toISOString());` | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| `.createSignedUrl(path, 7 * 24 * 60 * 60);` | `supabase/functions/enviar-relatorios-tributarios-agendados/index.ts` |
| `return new Date(Date.now() + 30 * 60 * 1000).toISOString();` | `supabase/functions/enviar-relatorios-tributarios-agendados/index.ts` |
| `const ontemISO = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `supabase/functions/gerar-alertas/index.ts` |
| `const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `supabase/functions/gerar-resumo-financeiro-diario/index.ts` |
| `connect_timeout: 10,` | `supabase/functions/mcp-query/index.ts` |
| `idle_timeout: 20,` | `supabase/functions/mcp-query/index.ts` |
| `.gte('created_at', new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString());` | `supabase/functions/monitor-health/index.ts` |
| `const COOLDOWN_ALERTA_MS = 2 * 60 * 60 * 1000;` | `supabase/functions/monitor-health/index.ts` |
| `const JANELA_REAVISO_MS = 24 * 60 * 60 * 1000;` | `supabase/functions/notify-performance-alert/index.ts` |
| `const IDEMPOTENCY_WINDOW_MS = 5 * 60 * 1000; // pula CNPJ consultado nos últimos 5min` | `supabase/functions/sefaz-dfe-dispatcher/index.ts` |
| `export const BASE_INTERVAL_MS = 15 * 60 * 1000;` | `supabase/functions/sefaz-dfe-dispatcher/policy.ts` |
| `export const MAX_BACKOFF_MS = 4 * 60 * 60 * 1000;` | `supabase/functions/sefaz-dfe-dispatcher/policy.ts` |
| `const TICK_MS = 15 * 60 * 1000;` | `supabase/functions/sefaz-dfe-dispatcher/policy_test.ts` |
| `TEXTO.encode(JSON.stringify({ aud: audiencia, exp: agora + 12 * 60 * 60, sub: opcoes.subject }))` | `supabase/functions/send-push-notification/webpush.ts` |
| `exp: 1_700_000_000 + 12 * 60 * 60,` | `supabase/functions/send-push-notification/webpush_test.ts` |
| `const SSO_FINALIZE_JANELA_MS = 10 * 60 * 1000;` | `supabase/functions/sso-callback/index.ts` |
| `const t = setTimeout(() => ctrl.abort(), 2500);` | `supabase/functions/validate-ip-geo/index.ts` |
| `timeout: 60_000,` | `supabase/functions/webauthn-autenticacao/index.ts` |
| `timeout: 60_000,` | `supabase/functions/webauthn-registro/index.ts` |
| `(Date.now() - new Date(conta.data_vencimento).getTime()) / (1000 * 60 * 60 * 24)` | `supabase/functions/whatsapp-ia-proativo/index.ts` |
| `const em3Dias = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];` | `supabase/functions/whatsapp-ia-proativo/index.ts` |
| `expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '1 year')` | `supabase/migrations/20251224125624_0eb2207e-9bdf-4fb2-b860-f6e5aca1603c.sql` |
| `AND nf.data_emissao >= (now() - interval '12 months')` | `supabase/migrations/20260508140814_1110b4ea-128f-4bad-9f92-68612f12eead.sql` |
| `AND updated_at > now() - interval '1 hour';` | `supabase/migrations/20260508180618_16cffdc0-06f0-436d-863d-2191485e652b.sql` |
| `AND data_vencimento BETWEEN (p_transaction_date - interval '3 days') AND (p_transaction_date + interval '3 days')` | `supabase/migrations/20260508182118_515e611e-628d-442c-a830-e4ce09f11abb.sql` |
| `AND created_at > now() - interval '24 months'` | `supabase/migrations/20260508195736_b880b70f-497f-491d-888a-57851d990304.sql` |
| `v_end := (v_start + interval '1 month')::date;` | `supabase/migrations/20260711164339_65d9f8e7-58ad-4550-8f21-3bfd3f4abcc4.sql` |
| `v_end := (v_start + interval '1 month')::date;` | `supabase/migrations/20260711164516_923d4d0b-293a-4591-b260-b080678d4f4d.sql` |
| `AND created_at > now() - interval '7 days'` | `supabase/migrations/20260723120954_26546526-ca79-48e8-b067-571d2d02a16d.sql` |
| `COUNT(*) FILTER (WHERE created_at > now() - interval '24 hours') AS nfe_24h,` | `supabase/migrations/20260723120954_26546526-ca79-48e8-b067-571d2d02a16d.sql` |
| `COUNT(*) FILTER (WHERE created_at > now() - interval '7 days') AS nfe_7d` | `supabase/migrations/20260723120954_26546526-ca79-48e8-b067-571d2d02a16d.sql` |
| `OR (circuit_open = true AND updated_at < now() - interval '2 hours')` | `supabase/migrations/20260723120954_26546526-ca79-48e8-b067-571d2d02a16d.sql` |
| `WHERE (ultima_consulta IS NULL OR ultima_consulta < now() - interval '6 hours')` | `supabase/migrations/20260723120954_26546526-ca79-48e8-b067-571d2d02a16d.sql` |
| `WHERE called_at < now() - interval '30 days';` | `supabase/migrations/20260723123927_a8400102-ff92-427c-acd8-458bf4149ff6.sql` |
| `WHERE called_at >= now() - interval '24 hours'` | `supabase/migrations/20260723123927_a8400102-ff92-427c-acd8-458bf4149ff6.sql` |
| `WHERE called_at >= now() - interval '7 days'` | `supabase/migrations/20260723123927_a8400102-ff92-427c-acd8-458bf4149ff6.sql` |
| `AND created_at > now() - interval '7 days'` | `supabase/migrations/20260728111542_b546a7d5-dcd7-418a-84ed-37b63bcbe941.sql` |
| `OR (circuit_open = true AND updated_at < now() - interval '2 hours')` | `supabase/migrations/20260728111542_b546a7d5-dcd7-418a-84ed-37b63bcbe941.sql` |
| `WHERE (ultima_consulta IS NULL OR ultima_consulta < now() - interval '6 hours')` | `supabase/migrations/20260728111542_b546a7d5-dcd7-418a-84ed-37b63bcbe941.sql` |
| `date_trunc('hour', now()), ARRAY['nfe_sefaz'], interval '3 hours'` | `supabase/migrations/20260728114032_4199afd5-60e2-4b8d-a222-47f6d7afa4f5.sql` |
| `CREATE OR REPLACE FUNCTION public.escalate_stale_integrity_alerts(p_age interval DEFAULT interval '24 hours')` | `supabase/migrations/20260728114948_14c7ac2c-04a6-4849-b885-3c3ce64a2351.sql` |
| `date_trunc('hour', now()), ARRAY['nfe_sefaz'], interval '3 hours'` | `supabase/migrations/20260728114948_14c7ac2c-04a6-4849-b885-3c3ce64a2351.sql` |
| `v_esc := public.escalate_stale_integrity_alerts(interval '24 hours');` | `supabase/migrations/20260728114948_14c7ac2c-04a6-4849-b885-3c3ce64a2351.sql` |
| `date_trunc('hour', now()), ARRAY['nfe_sefaz'], interval '3 hours'` | `supabase/migrations/20260728122339_3830e7ef-be38-411c-ad3c-c952ea97ab89.sql` |
| `v_esc := public.escalate_stale_integrity_alerts(interval '24 hours');` | `supabase/migrations/20260728122339_3830e7ef-be38-411c-ad3c-c952ea97ab89.sql` |
| `WHERE resolved_at >= now() - interval '24 hours'` | `supabase/migrations/20260728131439_9193257a-d6a1-464f-bd82-cb22804fd5b3.sql` |
| `WHERE a.created_at >= v_ini - interval '7 days' AND a.created_at < v_ini` | `supabase/migrations/20260728215339_6826151d-0a53-40bf-bcaa-0d19c896e505.sql` |
| `WHERE a.created_at >= v_ini - interval '7 days' AND a.created_at < v_ini` | `supabase/migrations/20260729152009_bb6c9b65-6c80-48ea-a66d-de17e67adaf7.sql` |
| `WHERE a.created_at >= v_ini - interval '7 days' AND a.created_at < v_ini` | `supabase/migrations/20260825100000_reconciliar_schema_completo.sql` |
| `AND created_at > now() - interval '7 days'` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `AND last_attempt_at > now() - interval '1 hour';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `AND last_attempt_at > now() - interval '10 minutes';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `IF v_lockout_duration > interval '15 minutes' THEN` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `IF v_record IS NOT NULL AND v_record.first_attempt_at < now() - interval '24 hours' THEN` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `IF v_record.first_attempt_at < now() - interval '24 hours' THEN` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `NEW.expires_at := now() + interval '2 hours';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `VALUES (p_ip_address, 'Excesso de tentativas de login', now() + interval '1 hour')` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `WHERE a.created_at >= v_ini - interval '7 days' AND a.created_at < v_ini` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `expires_at = now() + interval '1 hour',` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_end := (v_start + interval '1 month')::date;` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_lockout_duration := (30 * power(2, LEAST(v_new_count - 5, 5)))::integer * interval '1 second';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_lockout_duration := interval '1 hour';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_lockout_duration := interval '1 minute';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_lockout_duration := interval '15 minutes';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_lockout_duration := interval '2 hours';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_lockout_duration := interval '30 minutes';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `v_lockout_duration := interval '5 minutes';` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `OR (circuit_open = true AND updated_at < now() - interval '2 hours')` | `supabase/migrations/20260826020000_fix_cron_source_check_e23_e24.sql` |
| `WHERE (ultima_consulta IS NULL OR ultima_consulta < now() - interval '6 hours')` | `supabase/migrations/20260826020000_fix_cron_source_check_e23_e24.sql` |
| `AND created_at > now() - interval '24 hours';` | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `WHERE resolved_at >= now() - interval '24 hours'` | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `WHERE snapshot_date < current_date - interval '180 days';` | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `WHERE a.created_at >= v_ini - interval '7 days' AND a.created_at < v_ini` | `supabase/migrations/20260903000700_fix_auditar_cross_tenant_coalesce_ativo.sql` |
| `v_end := (v_start + interval '1 month')::date;` | `supabase/migrations/20261113114335_ensure_monthly_partitions_ignora_pai_nao_particionado.sql` |
| `date_trunc('hour', now()), ARRAY['nfe_sefaz'], interval '3 hours'` | `supabase/migrations/20261129060000_trilha_auditoria_e_monitor_integridade.sql` |
| `v_esc := public.escalate_stale_integrity_alerts(interval '24 hours');` | `supabase/migrations/20261129060000_trilha_auditoria_e_monitor_integridade.sql` |
| `WHERE created_at >= now() - interval '24 hours'` | `supabase/migrations/20261204340000_vw_frontend_performance_24h.sql` |
| `AND a.created_at < now() - interval '1 minute'` | `supabase/migrations/20261208094000_fix_criterio_encerramento_watch_cron_failures.sql` |
| `AND created_at > now() - interval '1 hour';` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `AND created_at > now() - interval '1 minute') >= 120 THEN` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `AND created_at > now() - interval '10 minutes';` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `AND last_attempt_at > now() - interval '24 hours'` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `ELSE interval '2 hours'` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `WHEN v_conta = 3 THEN interval '1 minute'` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `WHEN v_conta = 4 THEN interval '5 minutes'` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `WHEN v_conta = 5 THEN interval '15 minutes'` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `WHEN v_conta = 6 THEN interval '30 minutes'` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `WHEN v_conta = 7 THEN interval '1 hour'` | `supabase/migrations/20261209100000_r2_top5_bloqueio_por_tentativas.sql` |
| `'liberada_em', v_chave.cadastrada_em + interval '24 hours');` | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `IF v_chave.cadastrada_em > now() - interval '24 hours' THEN` | `supabase/migrations/20261213100000_trava_pix_fornecedor_alcada.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1))::int, 64) * interval '1 minute' end,` | `supabase/migrations/20261214100000_promo_eventos.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261214100000_promo_eventos.sql` |
| `WHERE ev.user_id = v_uid AND ev.created_at > now() - interval '60 seconds'` | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `now() + interval '24 hours'` | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `lido = case when a.created_at < now() - interval '7 days' then true else a.lido end` | `supabase/migrations/20261214160000_alertas_empresa_id_fallback_user_empresas.sql` |
| `AND a.created_at > now() - interval '7 days'` | `supabase/migrations/20261214170000_alertas_pendencia_conciliacao.sql` |
| `CASE WHEN p.data < CURRENT_DATE - interval '15 days' THEN 'alta' ELSE 'media' END AS prioridade` | `supabase/migrations/20261214170000_alertas_pendencia_conciliacao.sql` |
| `'liberada_em', v_chave.cadastrada_em + interval '24 hours');` | `supabase/migrations/20261214180100_reservar_pix_checa_parcela_liberada.sql` |
| `IF v_chave.cadastrada_em > now() - interval '24 hours' THEN` | `supabase/migrations/20261214180100_reservar_pix_checa_parcela_liberada.sql` |
| `and (t.status not in ('done', 'cancelled') or t.updated_at > now() - interval '30 days')` | `supabase/migrations/20261221115000_promo_tarefas_modelo.sql` |
| `c_abre constant interval := interval '8 hours'; -- 08:00` | `supabase/migrations/20261221115000_promo_tarefas_modelo.sql` |
| `c_fecha constant interval := interval '18 hours'; -- 18:00` | `supabase/migrations/20261221115000_promo_tarefas_modelo.sql` |
| `from (select d::date as dia from generate_series(v_ini::date, v_fim::date, interval '1 day') as d) g` | `supabase/migrations/20261221115000_promo_tarefas_modelo.sql` |
| … +109 linhas — lista completa em `context.json` | |

### H.3 Limites de paginação

| Limite | Arquivo |
|---|---|
| 50 | `src/components/admin/AnomaliaToastHistorico.tsx` |
| 1 | `src/components/admin/FiscalHealthBadge.tsx` |
| 1 | `src/components/admin/telemetry/CatalogosTributariosHealthPanel.tsx` |
| 120 | `src/components/admin/telemetry/CatalogosTributariosHealthPanel.tsx` |
| 200 | `src/components/asaas/TransacaoPixDialog.tsx` |
| 50 | `src/components/centros-custo/CentroCustoHistorico.tsx` |
| 1000 | `src/components/conciliacao/ConciliacaoExport.tsx` |
| 50 | `src/components/conciliacao/RegrasConciliacaoPanel.tsx` |
| 20 | `src/components/configuracoes/SecuritySettings.tsx` |
| 50 | `src/components/contabilidade/contabilizacao-automatica/useContabilizacaoQueries.ts` |
| 1 | `src/components/contas-pagar/RegistrarPagamentoDialog.tsx` |
| 20 | `src/components/contas-receber/ContaReceberDetailDrawer.tsx` |
| 10 | `src/components/contas-receber/WebhookConfigPanel.tsx` |
| 10 | `src/components/profile/VerificacaoEmailCard.tsx` |
| 1 | `src/components/security/GeoRestrictionPanel.tsx` |
| 50 | `src/components/tesouraria/FluxoInterEmpresas.tsx` |
| 20 | `src/components/tributario/calculadora/HistoricoCenariosCalculadora.tsx` |
| 1 | `src/components/tributario/dashboard/CalculadoraWidget.tsx` |
| 5 | `src/hooks/useAcoesRecomendadas.ts` |
| 200 | `src/hooks/useAnomaliaAuditHistory.ts` |
| 100 | `src/hooks/useAnomaliaDetalhe.ts` |
| 20 | `src/hooks/useAnomaliaDetalhe.ts` |
| 1 | `src/hooks/useAnomaliaDetectionRun.ts` |
| 500 | `src/hooks/useAnomaliasCriticasCount.ts` |
| 200 | `src/hooks/useAnomaliasDetectadas.ts` |
| 500 | `src/hooks/useAnomaliasDetectadas.ts` |
| 2000 | `src/hooks/useAnomaliasReabertasIndex.ts` |
| 1 | `src/hooks/useAprovacoes.ts` |
| 200 | `src/hooks/useAsaasFilaAuditoria.ts` |
| 500 | `src/hooks/useAsaasFilaAuditoria.ts` |
| 500 | `src/hooks/useAuditoriaIA.ts` |
| 1 | `src/hooks/useBoletos.helpers.ts` |
| 1 | `src/hooks/useBoletos.ts` |
| 1 | `src/hooks/useChavesPixFornecedor.ts` |
| 20 | `src/hooks/useComplianceKpis.ts` |
| 1 | `src/hooks/useConformidadeFiscal.ts` |
| 20000 | `src/hooks/useDemonstrativosContabeis.ts` |
| 20 | `src/hooks/useDevolucoesSinal.ts` |
| 200 | `src/hooks/useDevolucoesSinal.ts` |
| 2000 | `src/hooks/useDigestEnviosLog.ts` |
| 50 | `src/hooks/useEvidenciasPack.ts` |
| 50 | `src/hooks/useExpertConversations.ts` |
| 100 | `src/hooks/useExtratoWebhooks.ts` |
| 50 | `src/hooks/useExtratoWebhooks.ts` |
| 500 | `src/hooks/useExtratoWebhooks.ts` |
| 200 | `src/hooks/useFinancialOperations.ts` |
| 500 | `src/hooks/useFinancialOperations.ts` |
| 10 | `src/hooks/useFornecedorDaConta.ts` |
| 50 | `src/hooks/useFrontendErrorLogs.ts` |
| 1 | `src/hooks/useHealthScoreOperacional.ts` |
| 100 | `src/hooks/useHistoricoConciliacaoIA.ts` |
| 1 | `src/hooks/useHistoricoSimulacoesRegime.ts` |
| 1 | `src/hooks/useIndexUsage.ts` |
| 1 | `src/hooks/useLastSsoProfileSync.ts` |
| 15 | `src/hooks/useManutencaoBanco.ts` |
| 20 | `src/hooks/useMetasFinanceiras.ts` |
| 30 | `src/hooks/useMetasFinanceiras.ts` |
| 10 | `src/hooks/useMetricasAprendizadoIA.ts` |
| 20 | `src/hooks/useMfaSessoes.ts` |
| 500 | `src/hooks/useNfeRecebidas.ts` |
| 500 | `src/hooks/useObservabilidadeBanco.ts` |
| 500 | `src/hooks/useOperacoesTributaveis.ts` |
| 12 | `src/hooks/useOportunidadesElisao.ts` |
| 500 | `src/hooks/useOverlayRejeicoesAuditoria.ts` |
| 100 | `src/hooks/usePortalCliente.ts` |
| 100 | `src/hooks/useProcessarNFOCR.ts` |
| 64 | `src/hooks/useProjecoesReforma.ts` |
| 500 | `src/hooks/useRateLimitLogs.ts` |
| 200 | `src/hooks/useReguaCobranca.ts` |
| 100 | `src/hooks/useReguaEtapas.ts` |
| 50 | `src/hooks/useReguaEtapas.ts` |
| 50 | `src/hooks/useRelatoriosAgendados.ts` |
| 20 | `src/hooks/useResumosExecutivos.ts` |
| 1000 | `src/hooks/useSSOJitEvents.ts` |
| 100 | `src/hooks/useSecurityAlerts.ts` |
| 100 | `src/hooks/useSefazObservability.ts` |
| 10 | `src/hooks/useSimulacaoRegimes.ts` |
| 24 | `src/hooks/useSimulacaoRegimes.ts` |
| 1 | `src/hooks/useSlowQueryAlerts.ts` |
| 50 | `src/hooks/useSpedContabil.ts` |
| 50 | `src/hooks/useSpedEcfHistorico.ts` |
| 0 | `src/hooks/useStartupDiagnostic.ts` |
| 1 | `src/hooks/useStartupDiagnostic.ts` |
| 1000 | `src/hooks/useTrilhaAuditoria.ts` |
| 1 | `src/hooks/useUserEmpresas.ts` |
| 2000 | `src/hooks/useVerificacaoIntegracoes.ts` |
| 100 | `src/hooks/useViews.ts` |
| 5000 | `src/hooks/useViews.ts` |
| 200 | `src/hooks/useWhatsAppCobrancaHistory.ts` |
| 100 | `src/hooks/bling/useSyncLogs.ts` |
| 50 | `src/hooks/bling/useSyncLogs.ts` |
| 200 | `src/hooks/financial/useClientesFornecedores.ts` |
| 1000 | `src/hooks/financial/useContasPagar.ts` |
| 1000 | `src/hooks/financial/useContasReceber.ts` |
| 1 | `src/hooks/financial/useRegrasDuplicidade.ts` |
| 1 | `src/lib/tributario/catalogos/cclasstrib.ts` |
| 50 | `src/pages/AdminEdgeHealth.tsx` |
| 500 | `src/pages/AdminTelemetria.tsx` |
| 500 | `src/pages/AuditLogs.tsx` |
| 500 | `src/pages/RegistroOperacional.tsx` |
| 500 | `src/pages/admin/ScimAudit.tsx` |
| 200 | `src/pages/configuracoes/HistoricoNotificacoes.tsx` |
| 1 | `supabase/functions/_shared/alertas-integracao.ts` |
| 1 | `supabase/functions/_shared/empresa-usuario.ts` |
| 1 | `supabase/functions/_shared/validation.ts` |
| 1 | `supabase/functions/asaas-proxy/index.ts` |
| 10 | `supabase/functions/asaas-proxy/index.ts` |
| 20 | `supabase/functions/asaas-proxy/index.ts` |
| 2 | `supabase/functions/asaas-webhook/index.ts` |
| 1 | `supabase/functions/bling-proxy/index.ts` |
| 1 | `supabase/functions/calcular-health-score-operacional/snapshot.ts` |
| 12 | `supabase/functions/comparar-benchmark-setorial/index.ts` |
| 1 | `supabase/functions/consulta-tributaria/index.ts` |
| 1 | `supabase/functions/copilot-global/index.ts` |
| 10 | `supabase/functions/copilot-global/index.ts` |
| 5 | `supabase/functions/copilot-global/index.ts` |
| 1 | `supabase/functions/credito-analise/index.ts` |
| 1 | `supabase/functions/credito-solicitacao/index.ts` |
| 24 | `supabase/functions/decidir-regime/index.ts` |
| 1 | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| 2000 | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| 500 | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| 5000 | `supabase/functions/detectar-anomalias-financeiras/index.ts` |
| 50 | `supabase/functions/enviar-relatorios-tributarios-agendados/index.ts` |
| 1 | `supabase/functions/executar-fechamento-tributario/index.ts` |
| 1 | `supabase/functions/executar-regua-cobranca/index.ts` |
| 100 | `supabase/functions/executar-relatorios/index.ts` |
| 1 | `supabase/functions/gerar-acoes-recomendadas/index.ts` |
| 10 | `supabase/functions/gerar-acoes-recomendadas/index.ts` |
| 5 | `supabase/functions/gerar-acoes-recomendadas/index.ts` |
| 1 | `supabase/functions/gerar-alertas-tributarios/index.ts` |
| 5 | `supabase/functions/gerar-alertas-tributarios/index.ts` |
| 50000 | `supabase/functions/gerar-pacote-evidencias/index.ts` |
| 12 | `supabase/functions/gerar-snapshots-conformidade/index.ts` |
| 1 | `supabase/functions/gerar-sped-ecf/index.ts` |
| 1 | `supabase/functions/health/index.ts` |
| 1 | `supabase/functions/monitor-health/index.ts` |
| 1 | `supabase/functions/notify-performance-alert/index.ts` |
| 1 | `supabase/functions/observabilidade-banco/index.ts` |
| 500 | `supabase/functions/portal-cliente/index.ts` |
| 1000 | `supabase/functions/processar-solicitacao-lgpd/index.ts` |
| 1 | `supabase/functions/receber-venda-aprovada/index.ts` |
| 1000 | `supabase/functions/relatorio-diario-anomalias/index.ts` |
| 2000 | `supabase/functions/relatorio-diario-anomalias/index.ts` |
| 1 | `supabase/functions/scim-server/index.ts` |
| 1 | `supabase/functions/sefaz-manifestar/index.ts` |
| 1 | `supabase/functions/sso-callback/index.ts` |
| 1 | `supabase/functions/sync-catalogo-cclasstrib/index.ts` |
| 1000 | `supabase/functions/sync-catalogo-cclasstrib/index.ts` |
| 1 | `supabase/functions/verificar-conformidade-fiscal/index.ts` |
| 12 | `supabase/functions/verificar-conformidade-fiscal/index.ts` |
| 1 | `supabase/functions/whatsapp-webhook/index.ts` |
| 5 | `supabase/functions/whatsapp-webhook/index.ts` |
| 1000 | `supabase/migrations/20260905000200_add_totais_contas_pagar_receber.sql` |

## I. Regras implícitas em mensagens de erro/validação

| Mensagem | Arquivo |
|---|---|
| Dependência não autorizada: ${nome} | `docs/auditoria-20260912/reproduzir-lacunas.cjs` |
| E2E_NONADMIN_EMAIL/E2E_NONADMIN_PASSWORD ausentes em CI | `e2e/auth/admin-rbac.e2e.ts` |
| Autenticação E2E rejeitada pelo Supabase Auth (HTTP ${response.status()}).  | `e2e/auth/auth.setup.ts` |
| Pré-flight do logout destrutivo falhou: variável obrigatória ausente (${name}). | `e2e/auth/logout-real.e2e.ts` |
| falha fixture | `scripts/automation.unit.mjs` |
| ALERTS_EMAIL_FROM | `scripts/generate-env-manifest.mjs` |
| ${raiz} não é a raiz do repositório (src/lib/arquitetura/modulos.ts ausente) | `scripts/gerar-grafo-arquitetura.ts` |
| não é canal RGB:  | `scripts/a11y/contrast.mjs` |
| não é tripla HSL:  | `scripts/a11y/contrast.mjs` |
| token --${nome} ausente | `scripts/a11y/contrast.mjs` |
| ${msg}: esperado ${JSON.stringify(b)} obtido ${JSON.stringify(a)} | `scripts/ai-context/cenarios.mjs` |
| esperado um objeto JSON | `scripts/ai-context/gerar.mjs` |
| Plano não contém exatamente as etapas 001–100 na ordem. | `scripts/auditoria-financeira/consolidar.mjs` |
| Fixture de autenticação inválida; navegação protegida não validada. | `scripts/auditoria-financeira/navegacao.mjs` |
| ${metodo} ${caminho} -> ${r.status} | `scripts/ci/actions-kpi.mjs` |
| ${metodo} ${caminho} -> falha de rede (${erro.name}: ${erro.message}) | `scripts/ci/actions-kpi.mjs` |
| fetch failed | `scripts/ci/actions-kpi.unit.mjs` |
| rede não pode ser tocada | `scripts/ci/audit-env.unit.mjs` |
| PR sem headRefName | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas não é um array | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas veio cheia (${dados.length} >= limite ${limite}); pode haver PR que não veio | `scripts/ci/branch-podaveis.mjs` |
| argumento inválido: ${chave} | `scripts/ci/branch-podaveis.mjs` |
| falta --${obrigatorio} | `scripts/ci/branch-podaveis.mjs` |
| fonte ausente: ${p} | `scripts/ci/check-chave-invalidada.unit.mjs` |
| URL inesperada: ${url} | `scripts/ci/check-colisao-migration.unit.mjs` |
| github-settings-baseline.json sem branch_protection_main.required_status_checks (lista de nomes) | `scripts/ci/fila-merge.mjs` |
| rede caiu | `scripts/ci/fila-merge.unit.mjs` |
| Glob com sintaxe não suportada por este script: ${glob} | `scripts/ci/listar-specs-quarentena.ts` |
| config quebrado | `scripts/ci/listar-specs-quarentena.unit.mjs` |
| bloco  | `scripts/ci/render-workflow-docs.mjs` |
| shaDeployado precisa ser um sha de 40 hex: recebido  | `scripts/edge-deploy/deployment-record.mjs` |
| status exige o id do deployment | `scripts/edge-deploy/deployment-record.mjs` |
| ${argv[i]} exige um valor | `scripts/edge-deploy/health-check.mjs` |
| --project-ref obrigatório | `scripts/edge-deploy/health-check.mjs` |
| --threshold precisa ser uma fração entre 0 e 1 (ex.: 0.10 = 10%) | `scripts/edge-deploy/health-check.mjs` |
| --wait-ms precisa ser inteiro >= 0 | `scripts/edge-deploy/health-check.mjs` |
| Apenas o projeto canônico é aceito | `scripts/edge-deploy/health-check.mjs` |
| Argumento desconhecido: ${argv[i]} | `scripts/edge-deploy/health-check.mjs` |
| Management API devolveu corpo inesperado na consulta de analytics | `scripts/edge-deploy/health-check.mjs` |
| Management API devolveu erro na consulta de analytics | `scripts/edge-deploy/health-check.mjs` |
| Management API retornou HTTP ${res.status} na consulta de analytics | `scripts/edge-deploy/health-check.mjs` |
| slug de função inválido para a consulta: ${JSON.stringify(invalido)} | `scripts/edge-deploy/health-check.mjs` |
| caminho fora da base permitida (${raiz}): ${arquivo} | `scripts/edge-deploy/redigir-log.mjs` |
| caminho resolve para fora da base via link (${raizReal}): ${arquivo} | `scripts/edge-deploy/redigir-log.mjs` |
| ${caminho} -> ${r.status} ${(await r.text()).slice(0, 200)} | `scripts/edge-deploy/register-deployment.mjs` |
| GITHUB_REPOSITORY ausente ou fora do formato dono/repo | `scripts/edge-deploy/register-deployment.mjs` |
| GITHUB_TOKEN ausente | `scripts/edge-deploy/register-deployment.mjs` |
| caminho recusado (precisa começar com / e não conter ..): ${c} | `scripts/edge-deploy/register-deployment.mjs` |
| destino não permitido (allowlist): host ${destino.host} | `scripts/edge-deploy/register-deployment.mjs` |
| destino não permitido (exige https, recebido ${destino.protocol}, host ${destino.host}): ${base} | `scripts/edge-deploy/register-deployment.mjs` |
| destino recusado (URL inválida): ${base} | `scripts/edge-deploy/register-deployment.mjs` |
| fetch failed | `scripts/edge-deploy/register-deployment.unit.mjs` |
| rede não pode ser tocada | `scripts/edge-deploy/register-deployment.unit.mjs` |
| Argumento desconhecido: ${key} | `scripts/edge-deploy/smoke-functions.mjs` |
| Argumento obrigatório ausente: ${required} | `scripts/edge-deploy/smoke-functions.mjs` |
| Argumento obrigatório ausente: --functions-list (JSON plano com { functions: [{ name, verify_jwt }] }) | `scripts/edge-deploy/smoke-functions.mjs` |
| concurrency precisa ser inteiro entre 1 e 20 | `scripts/edge-deploy/smoke-functions.mjs` |
| nenhuma origem canônica em allowed-origins.json (exact) — preflight positivo impossível | `scripts/edge-deploy/smoke-functions.mjs` |
| retries precisa ser inteiro entre 1 e 5 | `scripts/edge-deploy/smoke-functions.mjs` |
| timeout-ms precisa ser inteiro entre 100 e 120000 | `scripts/edge-deploy/smoke-functions.mjs` |
| verify_jwt ausente no config.toml para a função  | `scripts/edge-deploy/smoke-functions.mjs` |
| verify_jwt inválido no config.toml para a função  | `scripts/edge-deploy/smoke-functions.mjs` |
| --expected precisa ser {  | `scripts/edge-deploy/verify-remote.mjs` |
| --expected tem função sem  | `scripts/edge-deploy/verify-remote.mjs` |
| --remote precisa ser a saída JSON de \ | `scripts/edge-deploy/verify-remote.mjs` |
| Argumento desconhecido: ${key} | `scripts/edge-deploy/verify-remote.mjs` |
| Argumento obrigatório ausente: ${required} | `scripts/edge-deploy/verify-remote.mjs` |
| Arquivo de casos precisa ser uma lista não vazia. | `scripts/graphify/benchmark.py` |
| Cada caso precisa de profile, term e expectedSource em texto. | `scripts/graphify/benchmark.py` |
| Corpus preservado da execução não foi encontrado. | `scripts/graphify/benchmark.py` |
| Mediana exige ao menos uma repetição. | `scripts/graphify/benchmark.py` |
| ripgrep ( | `scripts/graphify/benchmark.py` |
| Nenhuma Edge Function rastreada foi encontrada. | `scripts/graphify/edge_inventory.py` |
| supabase/config.toml inválido:  | `scripts/graphify/edge_inventory.py` |
| Evidência não contém inventário de arquivos. | `scripts/graphify/graph_quality.py` |
| Evidência não está validada. | `scripts/graphify/graph_quality.py` |
| Evidência não vincula os artefatos da execução. | `scripts/graphify/graph_quality.py` |
| Evidência pertence a outro commit. | `scripts/graphify/graph_quality.py` |
| Inventário de arquivos inválido. | `scripts/graphify/graph_quality.py` |
| Nome de perfil inválido. | `scripts/graphify/graph_quality.py` |
| Orçamento de nós deve ser positivo. | `scripts/graphify/graph_quality.py` |
| Arquivo excede o orçamento do piloto. | `scripts/graphify/run.py` |
| Corpus excede o orçamento total de bytes. | `scripts/graphify/run.py` |
| Corpus vazio ou acima do limite de arquivos. | `scripts/graphify/run.py` |
| Diretório de saída não pode ser link simbólico. | `scripts/graphify/run.py` |
| Extração parcial: existem arquivos selecionados sem representação. | `scripts/graphify/run.py` |
| Grafo com aresta sem nó de origem/destino. | `scripts/graphify/run.py` |
| Grafo vazio ou com identificadores duplicados. | `scripts/graphify/run.py` |
| Lista de arquivos inválida, vazia ou duplicada. | `scripts/graphify/run.py` |
| Nome de perfil inválido. | `scripts/graphify/run.py` |
| Perfil sem arquivos ou prefixos permitidos. | `scripts/graphify/run.py` |
| Prefixos do perfil inválidos. | `scripts/graphify/run.py` |
| Comentário de bloco não fechado. | `scripts/graphify/sql_inventory.py` |
| Nenhuma migration SQL encontrada. | `scripts/graphify/sql_inventory.py` |
| SQL com string, comentário ou dollar-quote não fechado. | `scripts/graphify/sql_inventory.py` |
| Nenhuma execução completa para o perfil: p | `scripts/graphify/test_benchmark.py` |
| falha sintética de cópia | `scripts/graphify/test_run.py` |
| canal indisponível | `scripts/healthcheck/03_realtime.unit.mjs` |
| ${a} exige o caminho de um arquivo | `scripts/inventario/gerar-banco.mjs` |
| --functions so vale junto com --entrada | `scripts/inventario/gerar-banco.mjs` |
| SUPABASE_PROJECT_REF=${ref} nao e o banco oficial (${PROJETO_OFICIAL}). | `scripts/inventario/gerar-banco.mjs` |
| a lista de edge functions publicadas nao e uma lista de objetos com  | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao parece ser do banco oficial: ${comuns} tabelas em comum com types.ts  | `scripts/inventario/gerar-banco.mjs` |
| a saida tem algo com cara de credencial; nada foi gravado. Revise banco.sql. | `scripts/inventario/gerar-banco.mjs` |
| argumento desconhecido: ${a}\n${USO} | `scripts/inventario/gerar-banco.mjs` |
| entrada com  | `scripts/inventario/gerar-banco.mjs` |
| entrada com tabela sem  | `scripts/inventario/gerar-banco.mjs` |
| entrada sem as chaves: ${faltando.join( | `scripts/inventario/gerar-banco.mjs` |
| entrada sem tabelas | `scripts/inventario/gerar-banco.mjs` |
| format_version ${dado.format_version} desconhecido (esperado 1) | `scripts/inventario/gerar-banco.mjs` |
| sem --entrada e sem SUPABASE_ACCESS_TOKEN: nada para ler (veja o cabecalho do script). | `scripts/inventario/gerar-banco.mjs` |
| types.ts sem o bloco  | `scripts/inventario/gerar-banco.mjs` |
| nenhuma edge function em supabase/functions/*/index.ts: inventario vazio recusado. | `scripts/inventario/gerar-repo.mjs` |
| ripgrep (rg) falhou com exit ${status}; o inventario nao foi gerado. | `scripts/inventario/gerar-repo.mjs` |
| ripgrep (rg) nao encontrado; o inventario nao pode ser gerado com seguranca. | `scripts/inventario/gerar-repo.mjs` |
| ${ARQUIVO_ROTAS} sem bloco <Routes>...</Routes>: o roteador mudou de lugar e o inventario nao tem o que ler. | `scripts/inventario/gerar-rotas.mjs` |
| ${ARQUIVO_ROTAS} tem <Routes> mas nenhuma <Route path>: inventario vazio recusado. | `scripts/inventario/gerar-rotas.mjs` |
| menu lateral sem nenhum href (${ARQUIVOS_MENU.join( | `scripts/inventario/gerar-rotas.mjs` |
| INVENTARIO_REF invalida: ${ref} | `scripts/inventario/mudou-conteudo.mjs` |
| arquivo(s) gerado(s) ausente(s): ${ausentes.join( | `scripts/inventario/mudou-conteudo.mjs` |
| failed | `scripts/maintenance/lib.mjs` |
| missing_dependencies | `scripts/maintenance/lib.mjs` |
| skipped_busy | `scripts/maintenance/lib.mjs` |
| formatter fixture failed | `scripts/maintenance/maintenance.unit.mjs` |
| blocked_network_sandbox | `scripts/maintenance/run.mjs` |
| pending_patch | `scripts/maintenance/run.mjs` |
| Descrição é obrigatória | `scripts/regras_negocio/test_generate.py` |
| Erro do script de apoio | `scripts/regras_negocio/test_generate.py` |
| Pedido não encontrado | `scripts/regras_negocio/test_generate.py` |
| Token inválido para {token} | `scripts/regras_negocio/test_generate.py` |
| ACL divergente em funções sensíveis: ${failures.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Constraint performance_alerts_source_check esperada em 1 linha, recebidas ${rows.length}. | `scripts/security/test-canonical-db-gates.mjs` |
| Constraint performance_alerts_source_check sem o valor obrigatório  | `scripts/security/test-canonical-db-gates.mjs` |
| Funções sensíveis ausentes no canônico: ${missingFunctions.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Grants de escrita anônima fora do baseline: ${parts.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Management API (${queryName}) falhou com HTTP ${response.status}: ${detail}. | `scripts/security/test-canonical-db-gates.mjs` |
| Management API (${queryName}) respondeu JSON inválido com HTTP ${response.status}. | `scripts/security/test-canonical-db-gates.mjs` |
| Management API (${queryName}) retornou formato inesperado; esperava array de linhas. | `scripts/security/test-canonical-db-gates.mjs` |
| Migrations obrigatórias ausentes no canônico: ${ausentes.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Policies com escape empresa_id IS NULL fora do baseline: ${parts.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Policies com pertencimento inline fora do baseline: ${problemas.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Policies corrigidas divergentes: ${failures.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Policies literal-true fora do baseline: ${parts.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Policy de escrita sem papel anulando policy com papel: ${violacoes.join( | `scripts/security/test-canonical-db-gates.mjs` |
| Projeto incorreto para o gate canônico: esperado ${EXPECTED_PROJECT_REF}, recebido ${projectRef}. | `scripts/security/test-canonical-db-gates.mjs` |
| SUPABASE_ACCESS_TOKEN ausente. | `scripts/security/test-canonical-db-gates.mjs` |
| SUPABASE_PROJECT_REF ausente. | `scripts/security/test-canonical-db-gates.mjs` |
| fetch indisponível para consultar a Management API do Supabase. | `scripts/security/test-canonical-db-gates.mjs` |
| Falha ao obter token authenticated: ${res.status} ${JSON.stringify(body)} | `scripts/security/test-rpc-runtime.ts` |
| , )   _DESLIGA = re.compile(r | `scripts/security/test-supabase-config.py` |
| Management API indisponível | `scripts/supabase_snapshot/test_snapshot.py` |
| O teste offline não permite consultas ao banco | `scripts/supabase_snapshot/test_snapshot.py` |
| banco indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| catálogo indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| permission denied for schema auth | `scripts/supabase_snapshot/test_snapshot.py` |
| relation  | `scripts/supabase_snapshot/test_snapshot.py` |
| seção fora do escopo do teste | `scripts/supabase_snapshot/test_snapshot.py` |
| statement timeout simulado | `scripts/supabase_snapshot/test_snapshot.py` |
| view removida depois da consulta ao catálogo | `scripts/supabase_snapshot/test_snapshot.py` |
| view sem permissão na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| [promo-finance] Elemento #root não encontrado no index.html — não é possível montar a aplicação. | `src/main.tsx` |
| Falha ao marcar como lida | `src/components/admin/AnomaliaDrillDownDrawer.tsx` |
| Não foi possível copiar | `src/components/admin/AnomaliaDrillDownDrawer.tsx` |
| Sem histórico para exportar | `src/components/admin/AnomaliaHistoricoSection.tsx` |
| Falha: ${e instanceof Error ? e.message :  | `src/components/admin/AutomacoesTab.tsx` |
| ; import { Button } from  | `src/components/admin/AvisoAlertasSemSair.tsx` |
| ; import { useAuth } from  | `src/components/admin/AvisoFaixaSemAprovador.tsx` |
| Erro ao carregar permissões | `src/components/admin/GerenciadorPermissoes.tsx` |
| Erro ao salvar permissões | `src/components/admin/GerenciadorPermissoes.tsx` |
| Limpeza falhou: ${l.error_message ??  | `src/components/admin/ManutencaoBancoPanel.tsx` |
| ; import {   Select,   SelectContent,   SelectItem,   SelectTrigger,   SelectValue, } from  | `src/components/admin/N8nDispatchLogsPanel.tsx` |
| ; import {   Dialog,   DialogContent,   DialogDescription,   DialogFooter,   DialogHeader,   DialogTitle, } from  | `src/components/admin/N8nWorkflowConfigsPanel.tsx` |
| ; import { Button } from  | `src/components/admin/SilenciamentosExpirando.tsx` |
| Falha ao iniciar simulação:  | `src/components/admin/WebhookSimulator.tsx` |
| Simulação falhou no processamento. | `src/components/admin/WebhookSimulator.tsx` |
| Usuário não autenticado | `src/components/admin/WebhookSimulator.tsx` |
| Selecione ao menos 1 severidade ou desative os toasts | `src/components/admin/anomalia-preferences/useSaveAnomaliaPreferences.ts` |
|        aria-live= | `src/components/admin/anomalias-review-queue/ConflitoBannerCard.tsx` |
|  className= | `src/components/admin/anomalias-review-queue/ReviewActionsBar.tsx` |
| Comentário muito curto para confirmar | `src/components/admin/anomalias-review-queue/atalhos.ts` |
| Comentário muito curto para falso positivo | `src/components/admin/anomalias-review-queue/atalhos.ts` |
| Anomalia [${alvo.severidade.toUpperCase()} · ${TIPO_LABEL[alvo.tipo_anomalia]}] foi removida | `src/components/admin/anomalias-review-queue/useReviewQueue.ts` |
| Anomalia removida do sistema | `src/components/admin/anomalias-review-queue/useReviewQueue.ts` |
| Falha ao registrar revisão | `src/components/admin/anomalias-review-queue/useReviewQueue.ts` |
| Outro revisor já resolveu esta anomalia | `src/components/admin/anomalias-review-queue/useReviewQueue.ts` |
| ; import { Badge } from  | `src/components/admin/sso/SSODocumentacao.tsx` |
| ; import { Collapsible, CollapsibleContent, CollapsibleTrigger } from  | `src/components/admin/sso/SSOSandboxPanel.tsx` |
| Erro ao simular | `src/components/admin/sso/SSOSandboxPanel.tsx` |
| JSON inválido | `src/components/admin/sso/SSOSandboxPanel.tsx` |
| Simulação encontrou problemas | `src/components/admin/sso/SSOSandboxPanel.tsx` |
| ; import { ExternalLink } from  | `src/components/admin/sso/SSOStepConexao.tsx` |
| ; import { Switch } from  | `src/components/admin/sso/SSOStepValidacao.tsx` |
| ; import { Badge } from  | `src/components/admin/sso/ScimSetupGuide.tsx` |
| ; import { Dialog, DialogContent, DialogHeader, DialogTitle } from  | `src/components/admin/sso/ScimTokensTab.tsx` |
| Informe o nome do token | `src/components/admin/sso/ScimTokensTab.tsx` |
| Selecione a empresa alvo | `src/components/admin/sso/ScimTokensTab.tsx` |
| Selecione o papel padrão | `src/components/admin/sso/ScimTokensTab.tsx` |
| ; import { Badge } from  | `src/components/admin/sso/ScimUserJsonGenerator.tsx` |
| Corrija os erros antes de copiar | `src/components/admin/sso/ScimUserJsonGenerator.tsx` |
| Falha ao copiar para a área de transferência | `src/components/admin/sso/ScimUserJsonGenerator.tsx` |
| Falha ao iniciar SSO | `src/components/admin/sso/SsoLoginButtons.tsx` |
| ; import {   Tabs as InnerTabs,   TabsContent as InnerTabsContent,   TabsList as InnerTabsList,   TabsTrigger as InnerTabsTrigger, } from  | `src/components/admin/sso/sandbox/SandboxBulkPanel.tsx` |
| Corrija os erros de parsing antes de executar | `src/components/admin/sso/sandbox/SandboxBulkPanel.tsx` |
| Erro ao executar lote | `src/components/admin/sso/sandbox/SandboxBulkPanel.tsx` |
| Lote cancelado | `src/components/admin/sso/sandbox/SandboxBulkPanel.tsx` |
| Máximo ${BULK_MAX_USERS} usuários por lote | `src/components/admin/sso/sandbox/SandboxBulkPanel.tsx` |
| Nenhum usuário para simular | `src/components/admin/sso/sandbox/SandboxBulkPanel.tsx` |
| Erro ao remover | `src/components/admin/sso/sandbox/SandboxHistory.tsx` |
|  className= | `src/components/admin/telemetry/AcessosSuspeitosPanel.tsx` |
| Falha ao resolver: ${e.message} | `src/components/admin/telemetry/IntegrityAlertsPanel.tsx` |
| ⚠️ Novo aviso de performance | `src/components/admin/telemetry/PerformanceAlertsPanel.tsx` |
| 🚨 Regressão crítica detectada | `src/components/admin/telemetry/PerformanceAlertsPanel.tsx` |
| 🚨 Regressão crítica em tempo real | `src/components/admin/telemetry/PerformanceAlertsPanel.tsx` |
|  className= | `src/components/admin/telemetry/RegrasAlertaPanel.tsx` |
| Falha ao atualizar o erro: ${e.message} | `src/components/admin/telemetry/RuntimeErrorsPanel.tsx` |
|  className= | `src/components/admin/telemetry/regras-alerta/HistoricoEnviosTab.tsx` |
|  className= | `src/components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx` |
| Falha ao gerar PDF | `src/components/admin/telemetry/weekly-trend/exportUtils.ts` |
| Não foi possível copiar o link | `src/components/admin/telemetry/weekly-trend/exportUtils.ts` |
| >             <AlertCircle className= | `src/components/aprovacoes/AuditoriaResetSenha.tsx` |
| Erro ao aprovar reset de senha | `src/components/aprovacoes/PasswordResetApprovals.tsx` |
| Erro ao rejeitar solicitação | `src/components/aprovacoes/PasswordResetApprovals.tsx` |
| Informe o motivo da rejeição | `src/components/aprovacoes/PasswordResetApprovals.tsx` |
| ; import { Badge } from  | `src/components/asaas/AsaasAuditoriaPanel.tsx` |
| ; import { useAsaasPaymentStats } from  | `src/components/asaas/AsaasEstatisticasCards.tsx` |
| Preencha todos os campos obrigatórios | `src/components/asaas/AssinaturaDialog.tsx` |
| Valor deve ser entre R$ 0,01 e ${formatCurrency(valorOriginal)} | `src/components/asaas/EstornoDialog.tsx` |
| Preencha nome e valor | `src/components/asaas/LinkPagamentoDialog.tsx` |
| Erro ao buscar links:  | `src/components/asaas/LinksListPanel.tsx` |
| CPF deve ter 11 dígitos ou CNPJ deve ter 14 dígitos | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Data de vencimento não pode ser no passado | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Parcelas devem ser entre 2 e 12 | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Preencha nome e CPF/CNPJ | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Preencha todos os campos obrigatórios | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Preencha todos os dados do cartão de crédito | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Valor deve ser maior que zero | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Erro ao buscar QR Code | `src/components/asaas/PixQrCodeDialog.tsx` |
| Informe a nova data de vencimento | `src/components/asaas/SegundaViaDialog.tsx` |
|                  className= | `src/components/asaas/TransacaoPixDialog.tsx` |
| A chave Pix informada não é um ${tipoChave} válido | `src/components/asaas/TransacaoPixDialog.tsx` |
| Empresa não identificada | `src/components/asaas/TransacaoPixDialog.tsx` |
| Escolha o título (conta a pagar) que este PIX está pagando | `src/components/asaas/TransacaoPixDialog.tsx` |
| O valor não pode ser maior que o saldo do título (${formatCurrency(teto)}) | `src/components/asaas/TransacaoPixDialog.tsx` |
| Preencha valor e chave Pix corretamente | `src/components/asaas/TransacaoPixDialog.tsx` |
| Erro ao gerar relatório:  | `src/components/asaas/tabs/ConfigTab.tsx` |
| Falha ao copiar resumo | `src/components/audit/AuditDiffView.tsx` |
| ; import { Button } from  | `src/components/audit/AuditSecurityAlerts.tsx` |
| ; import { Progress } from  | `src/components/auth/AccountLockoutBanner.tsx` |
| ; import { Separator } from  | `src/components/auth/LoginForm.tsx` |
| Erro ao conectar com Google | `src/components/auth/LoginForm.tsx` |
| Erro ao entrar com Google:  | `src/components/auth/LoginForm.tsx` |
|  className= | `src/components/auth/MfaChallenge.tsx` |
| ; import { useMfaSessoes } from  | `src/components/auth/MfaSessoesPanel.tsx` |
| ; import { ShieldX } from  | `src/components/auth/PermissionGate.tsx` |
| >           <CardHeader className= | `src/components/auth/ProtectedRoute.tsx` |
| ; import { Button } from  | `src/components/auth/SloFailureBanner.tsx` |
| Falha ao limpar dados locais. Atualize a página e tente novamente. | `src/components/auth/SloFailureBanner.tsx` |
| Não foi possível encerrar a sessão no ${providerLabel}. Tente novamente em instantes. | `src/components/auth/SloFailureBanner.tsx` |
| Não há provedor SSO associado para tentar novamente. | `src/components/auth/SloFailureBanner.tsx` |
| Sessão ainda ativa após a limpeza. Atualize a página e tente novamente. | `src/components/auth/SloFailureBanner.tsx` |
| Digite o código de 6 dígitos | `src/components/auth/TwoFactorSetup.tsx` |
| ; import {   Dialog,   DialogContent,   DialogHeader,   DialogTitle,   DialogDescription, } from  | `src/components/auth/WebAuthnManager.tsx` |
| Informe um valor maior que zero | `src/components/boletos/NovoBoletoForm.tsx` |
| Selecione a empresa e conta bancária | `src/components/boletos/NovoBoletoForm.tsx` |
| Cliente não encontrado | `src/components/clientes/ClienteForm.tsx` |
| Empresa não selecionada | `src/components/clientes/ClienteForm.tsx` |
| Erro ao atualizar cliente | `src/components/clientes/ClienteForm.tsx` |
| Erro ao cadastrar cliente | `src/components/clientes/ClienteForm.tsx` |
|  className= | `src/components/clientes/DialogoAnaliseCredito.tsx` |
| Erro ao gerar propostas | `src/components/cobranca/NegociacaoIA.tsx` |
|            className= | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| ; import { Badge } from  | `src/components/cobranca/ReguaEtapasSimulacao.tsx` |
| Erro ao analisar alertas | `src/components/cobranca/WhatsAppProativoPanel.tsx` |
| Erro ao enviar mensagem | `src/components/cobranca/WhatsAppProativoPanel.tsx` |
| >               <p className= | `src/components/compliance/DecisoesRegimeTrilha.tsx` |
| ; import { toast } from  | `src/components/compliance/EvidenciaStatusDialog.tsx` |
| Descreva a finalidade do pacote (mínimo ${JUSTIFICATIVA_MIN} caracteres). | `src/components/compliance/EvidenciasTab.tsx` |
| Nada para exportar com os filtros atuais. | `src/components/compliance/EvidenciasTab.tsx` |
| Selecione uma empresa para incluir trilhas financeira/tributária/conformidade. | `src/components/compliance/EvidenciasTab.tsx` |
| Exportação limitada a ${cap.toLocaleString( | `src/components/compliance/TrilhaTable.tsx` |
| Falha ao exportar | `src/components/compliance/TrilhaTable.tsx` |
| Nada para exportar com os filtros atuais. | `src/components/compliance/TrilhaTable.tsx` |
| Registro de auditoria não encontrado | `src/components/compliance/TrilhaTable.tsx` |
| ; import { Progress } from  | `src/components/compliance/VerificarIntegridadeTab.tsx` |
| Arquivo não parece um manifest.json válido. | `src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts` |
| Falha ao ler ZIP: ${e instanceof Error ? e.message :  | `src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts` |
| JSON inválido: ${e instanceof Error ? e.message :  | `src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts` |
| manifest.json não encontrado ou inválido dentro do ZIP. | `src/components/compliance/verificar-integridade/useIntegridadeVerifier.ts` |
| Erro ao criar pedido:  | `src/components/compras/PedidoCompraForm.tsx` |
| Usuário não autenticado | `src/components/compras/PedidoCompraForm.tsx` |
| Erro ao analisar  | `src/components/comprovantes/ComprovanteOCR.tsx` |
| Tipo não suportado: ${file.name}. Use PNG, JPG ou PDF. | `src/components/comprovantes/ComprovanteOCR.tsx` |
| Erro ao exportar relatório | `src/components/conciliacao/ConciliacaoExport.tsx` |
| Valor não confere: transação ${formatCurrency(Math.abs(transacao.valor))} × título ${formatCurrency(lancamento.valor)} (diferença ${formatCurrency(valorDiff)}). | `src/components/conciliacao/ConciliacaoManualDialog.tsx` |
| A soma dos valores parciais deve ser igual ao valor da transação | `src/components/conciliacao/ConciliacaoSplitDialog.tsx` |
| Cada lançamento parcial deve ter um valor maior que zero | `src/components/conciliacao/ConciliacaoSplitDialog.tsx` |
| Erro ao salvar conciliação parcial | `src/components/conciliacao/ConciliacaoSplitDialog.tsx` |
| Falha ao atualizar a transação e ao reverter os vínculos parciais | `src/components/conciliacao/ConciliacaoSplitDialog.tsx` |
| Erro ao salvar configurações | `src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx` |
| Não foi possível salvar o layout | `src/components/conciliacao/ExtratoLayoutCsvEditor.tsx` |
| … +1051 linhas — lista completa em `context.json` | |

## J. Controle de acesso no código (checagens de perfil/permissão)

| Valor comparado | Arquivo |
|---|---|
| `admin` | `db/functions/webhooks/reprocess_dlq.sql` |
| `admin` | `src/components/admin/DbGatesPanel.tsx` |
| `admin` | `src/components/admin/GerenciadorPermissoes.tsx` |
| `permissionId` | `src/components/admin/GerenciadorPermissoes.tsx` |
| `role` | `src/components/admin/GerenciadorPermissoes.tsx` |
| `admin` | `src/components/admin/ManutencaoBancoPanel.tsx` |
| `papel` | `src/components/admin/sso/SSOUserGroupsTab.tsx` |
| `undefined` | `src/components/admin/sso/SSOWizardDialog.tsx` |
| `financeiro` | `src/components/clientes/RiscoCreditoCard.tsx` |
| `user` | `src/components/cobranca/NegociacaoIA.tsx` |
| `denied` | `src/components/configuracoes/NotificacoesConfig.tsx` |
| `admin` | `src/components/configuracoes/RetencaoDadosPanel.tsx` |
| `admin` | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| `assistant` | `src/components/copilot/CopilotGlobalFloat.tsx` |
| `user` | `src/components/copilot/CopilotGlobalFloat.tsx` |
| `assistant` | `src/components/expert/ExpertChatMessages.tsx` |
| `user` | `src/components/expert/ExpertChatMessages.tsx` |
| `financeiro` | `src/components/fornecedores/ChavePixFornecedorCard.tsx` |
| `admin` | `src/components/integracoes/WebhookEventsPanel.tsx` |
| `admin` | `src/components/integracoes/WebhookReplayPanel.tsx` |
| `r` | `src/components/shared/saved-filters-bar/RoleCheckboxGroup.tsx` |
| `admin` | `src/components/tributario/beneficios/BeneficiosFiscaisTab.tsx` |
| `assistant` | `src/components/tributario/dashboard/CopilotTributarioFloat.tsx` |
| `user` | `src/components/tributario/dashboard/CopilotTributarioFloat.tsx` |
| `financeiro` | `src/components/tributario/dashboard/nf-ocr/NotasFiscaisOCRLista.tsx` |
| `admin` | `src/components/tributario/onboarding/ConvitesContadorLista.tsx` |
| `financeiro` | `src/components/tributario/onboarding/ConvitesContadorLista.tsx` |
| `financeiro` | `src/components/tributario/regime-tributario/RegimeTributarioSection.tsx` |
| `admin` | `src/hooks/AuthProvider.tsx` |
| `effectiveRole` | `src/hooks/AuthProvider.tsx` |
| `admin` | `src/hooks/useBenchmarksSetoriais.ts` |
| `admin` | `src/hooks/useBeneficiosFiscais.ts` |
| `admin` | `src/hooks/useBloatSnapshots.ts` |
| `granted` | `src/hooks/usePushNotifications.ts` |
| `admin` | `src/lib/seguranca/exportacao-auditada.ts` |
| `admin` | `src/lib/sso/consistency.ts` |
| `false` | `src/pages/AdminEdgeHealth.tsx` |
| `null` | `src/pages/AdminEdgeHealth.tsx` |
| `true` | `src/pages/AdminEdgeHealth.tsx` |
| `false` | `src/pages/AdminSystemHealth.tsx` |
| `null` | `src/pages/AdminSystemHealth.tsx` |
| `true` | `src/pages/AdminSystemHealth.tsx` |
| `admin` | `src/pages/Usuarios.tsx` |
| `financeiro` | `src/pages/Usuarios.tsx` |
| `operacional` | `src/pages/Usuarios.tsx` |
| `null` | `src/pages/admin/SRECommandCenter.tsx` |
| `roleFilter` | `src/pages/admin/SSOJitEvents.tsx` |
| `false` | `src/pages/admin/ScimAudit.tsx` |
| `null` | `src/pages/admin/ScimAudit.tsx` |
| `true` | `src/pages/admin/ScimAudit.tsx` |
| `admin` | `src/pages/tributario/AuditoriaOverlay.tsx` |
| `financeiro` | `src/pages/tributario/AuditoriaOverlay.tsx` |
| `admin` | `supabase/functions/_shared/auth-guard.ts` |
| `admin` | `supabase/functions/asaas-proxy/index.ts` |
| `admin` | `supabase/functions/enviar-digest-conformidade/index.ts` |
| `true` | `supabase/functions/enviar-digest-conformidade/index.ts` |
| `admin` | `supabase/functions/executar-fechamento-tributario/index.ts` |
| `financeiro` | `supabase/functions/executar-fechamento-tributario/index.ts` |
| `true` | `supabase/functions/gerar-snapshots-conformidade/index.ts` |
| `admin` | `supabase/functions/gerar-sped-ecd/index.ts` |
| `admin` | `supabase/functions/gerar-sped-ecf/index.ts` |
| `admin` | `supabase/functions/nfe-upload-certificado/index.ts` |
| `contador_readonly` | `supabase/functions/validar-token-contador/index.ts` |
| `admin` | `supabase/migrations/20260728113435_bc544e1e-db22-4084-896c-c00772e968b7.sql` |
| `admin` | `supabase/migrations/20260728180105_c26feff5-1235-4ef4-9b18-b43cdefaadd2.sql` |
| `admin` | `supabase/migrations/20260825100000_reconciliar_schema_completo.sql` |
| `admin` | `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql` |
| `admin` | `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql` |
| `admin` | `supabase/migrations/20260902200000_fix_rls_cross_tenant_leak_grupo_c.sql` |
| `admin` | `supabase/migrations/20260903000900_fix_export_asaas_audit_csv_idor.sql` |
| `admin` | `supabase/migrations/20261101120500_rls_elisao_catalogo.sql` |
| `admin_global` | `supabase/migrations/20261101120500_rls_elisao_catalogo.sql` |
| `admin` | `supabase/migrations/20261213110000_rls_admin_escopo_empresa_gate25.sql` |
| `financeiro` | `supabase/migrations/20261214001000_aposenta_rotulos_app_role.sql` |
| `admin` | `supabase/migrations/20261214100300_tokens_reset_senha_verificacao_email.sql` |
| `admin` | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql` |
| `admin` | `supabase/migrations/20261228143000_vincula_criador_da_empresa.sql` |
| `financeiro` | `supabase/migrations/20261228143000_vincula_criador_da_empresa.sql` |
| `admin` | `supabase/migrations/20261228160300_vincula_criador_da_empresa.sql` |
| `financeiro` | `supabase/migrations/20261228160300_vincula_criador_da_empresa.sql` |
| `admin` | `supabase/migrations/20261229170100_fornecedor_cadastrado_para_pagar.sql` |

## K. Testes como especificação (8323 testes em 888 arquivos — nomes completos em `context.json`)

| Arquivo | Testes | Exemplos do que o sistema DEVE fazer |
|---|---|---|
| `src/lib/__tests__/brazilian-validators.test.ts` | 80 | validateCPF · CPF válido · CPF válido sem formatação · CPF inválido - dígito errado … |
| `src/lib/__tests__/emitTelemetry.test.ts` | 80 | emitTelemetry: severity classification · 0ms → normal · 1ms → normal · 100ms → normal … |
| `src/lib/__tests__/formatters.test.ts` | 80 | formatCurrency · formata valor positivo · formata zero · formata null … |
| `supabase/functions/_shared/promo-tarefas/contrato.test.ts` | 76 | o registro tem os 117 contratos da espinha e dos acrescimos · cada contrato diz quem e o dono e para quem vai · tipo ou versao sem contrato registrado levanta erro (nunca passa calado) · pedido.criado com todos os ids e aprovado … |
| `src/pages/__tests__/AdminTelemetria.test.tsx` | 68 | formatDuration · formats 0ms · formats 1ms · formats 500ms … |
| `src/components/contas-receber/__tests__/ContasReceberTableRow.test.tsx` | 61 | ContasReceberTableRow · Gap #14 - Coluna Empresa · mostra coluna empresa quando showEmpresa=true · não mostra coluna empresa quando showEmpresa=false … |
| `src/lib/__tests__/reforma-tributaria-calculator.test.ts` | 54 | Reforma Tributária Calculator · determinarFaseTransicao · 2025 → 2026_teste · 2026 → 2026_teste … |
| `src/lib/tributario/obrigacoes/__tests__/calendario.test.ts` | 52 | postergarDiaUtil · não mexe em data que já é dia útil · empurra sábado e domingo para o próximo dia útil · não altera a data recebida (devolve cópia) … |
| `src/lib/contabil/__tests__/indices.test.ts` | 50 | safeDiv / round2 · divide normalmente · retorna null para divisor zero · retorna null para divisor infinitesimal … |
| `src/pages/__tests__/admin-telemetria-logica.test.ts` | 50 | Severity classification thresholds · < 3000ms = no color class · >= 3000ms = yellow · >= 8000ms = destructive … |
| `src/lib/tributario/obrigacoes/__tests__/projecao.test.ts` | 48 | somarCompetencia · soma e subtrai meses atravessando o ano · é identidade para n = 0 e trunca n fracionário · devolve a entrada intacta quando o formato não é AAAA-MM … |
| `src/lib/__tests__/currency.formatacao.test.ts` | 46 | formatCurrency — separadores por moeda · BRL usa ponto de milhar e vírgula decimal, com símbolo · USD e GBP invertem os separadores · EUR e ARS seguem o padrão latino … |
| `src/hooks/__tests__/useDebounce.test.tsx` | 43 | useDebounce · devolve o valor inicial de imediato · só propaga o novo valor depois do delay · digitação contínua reinicia a contagem: só o último valor chega … |
| `src/lib/__tests__/masks.test.ts` | 42 | maskCnpjCpf · aplica máscara CPF parcial · aplica máscara CPF completo · aplica máscara CNPJ … |
| `scripts/security/test-canonical-db-gates.test.mjs` | 41 | evaluateRequiredMigrations falha quando uma migration obrigatória some · evaluateRequiredMigrations tolera migration introduzida pelo próprio PR · evaluateRequiredMigrations ainda falha para migration ausente que o PR não introduziu · pendingPrMigrations extrai versões dos arquivos adicionados pelo PR … |
| `src/lib/compras/__tests__/conferencia-recebimento.test.ts` | 41 | conferirRecebimento — DD-136 · constantes da decisão do dono · tudo igual: aprovado e paga o total da nota · quantidade ±3% … |
| `src/lib/tributario/produtos/__tests__/cclasstrib-padrao.test.ts` | 41 | normalizarNcm · aceita NCM com mascara e devolve so digitos · recusa NCM incompleto, vazio ou ausente · normalizarCodigo … |
| `src/lib/__tests__/error-tracking.test.ts` | 40 | redactPath · mascara o token de /convite/ e /contador/, em qualquer caixa · remove query string e fragmento por completo · decodifica URL-encoding antes de mascarar … |
| `src/lib/__tests__/telemetry.test.ts` | 38 | sanitizeBreadcrumbData · devolve undefined quando não há dado · redige as chaves de URL conhecidas, em qualquer caixa · redige dentro de listas e objetos sob chave de URL … |
| `src/lib/tributario/obrigacoes/__tests__/preferencias-digest.test.ts` | 38 | normalizarPreferencia · aplica todos os defaults numa linha vazia · trata ativo ausente e nulo como ativo, e só true como ativo explícito · aceita as frequências e severidades do domínio e descarta o resto … |
| `src/lib/contabilidade/__tests__/simulacao-regimes.test.ts` | 36 | montarDadosSimulacao · distribui vendas e serviços conforme o percentual informado · trava o percentual de vendas no intervalo 0..100 · só envia alíquota CBS livre quando o cenário é livre … |
| `src/components/ui/__tests__/file-upload.test.tsx` | 35 | FileUpload — área de soltar · mostra o texto padrão, o limite de tamanho e os formatos aceitos · aceita texto de placeholder próprio · o clique na área abre o seletor de arquivos … |
| `src/lib/__tests__/webauthn-regras.test.ts` | 35 | challenge WebAuthn: expiração e uso único · expira em minutos (5) a partir da emissão · aceita desafio do tipo e do dono corretos dentro da validade · recusa desafio vencido (inclusive no instante exato do vencimento) … |
| `src/lib/financeiro/__tests__/divergencias-pendentes.test.ts` | 35 | origemDoExtrato · usa banco, agência e conta do arquivo como identidade · devolve null quando o arquivo não traz o número da conta · origemDaTransacao … |
| `src/lib/tributario/elisao/__tests__/regras-creditos.test.ts` | 34 | normalização e validação de NCM/CST da regra · NCM exato: 8 dígitos, com ou sem máscara; curinga e inválido viram null · prefixo: 2 a 8 dígitos · mensagens de validação do formulário … |
| `src/lib/tributario/__tests__/simulacoes-historico.test.ts` | 33 | sha256Hex · bate com os vetores de teste do NIST · trata UTF-8 multibyte · canonicalizar … |
| `src/lib/tributario/catalogos/__tests__/repositorio.test.ts` | 33 | hojeIso e normalizarReferencia · hojeIso devolve a data local em ISO · entrada vazia, nula ou indefinida cai em hoje · ISO válido passa intacto, com espaços em volta aparados … |
| `src/lib/cobranca/__tests__/reguaEtapas.test.ts` | 32 | descreverOffset · descreve antes, no dia e depois · somarDias / vencimentoAlvoHoje · soma dias atravessando mês e ano sem depender do fuso … |
| `src/lib/tributario/__tests__/historico-simulacao.test.ts` | 32 | normalizarParametrosSnapshot · aceita objeto com faturamentoAnual numérico finito · rejeita %s · coage faturamento persistido como string numérica … |
| `src/components/contas-receber/__tests__/ContasReceberKPIs.test.tsx` | 31 | ContasReceberKPIs · Gap #4 - Comparativo temporal · exibe variação positiva com seta para cima · exibe variação negativa corretamente … |
| `src/components/tributario/dashboard/nf-ocr/__tests__/nfOcr.utils.test.ts` | 31 | resumoNota · lê todos os campos das chaves canônicas da Edge Function · aceita as variantes antigas das colunas dropadas, para não perder o gravado · a chave canônica vence a variante antiga … |
| `src/lib/__tests__/cashflow-scenarios.test.ts` | 31 | Cashflow Scenarios Engine · CENARIOS_CONFIG · contém 3 cenários · otimista tem multiplicador receitas > 1 … |
| `src/lib/tributario/__tests__/monofasico.test.ts` | 31 | normalizarNcm · remove pontuação e limita a 8 dígitos · classificarNcmMonofasico · classifica cerveja em BEBIDAS_FRIAS … |
| `src/lib/tributario/__tests__/obrigacoes-acessorias.test.ts` | 31 | obrigações acessórias — dias úteis · postergarDiaUtil pula fim de semana e feriado · enesimoDiaUtil retorna sempre um dia útil dentro do mês · enesimoDiaUtil é monotônico crescente … |
| `supabase/functions/sso-callback/claims.test.ts` | 31 | OIDC: extrai picture como avatar_url quando claim padrão presente · OIDC: extrai phone_number como telefone quando claim padrão presente · OIDC: avatar_url vazio retorna null (não sobrescreve valor existente) · OIDC: phone_number só com espaços retorna null … |
| `src/hooks/__tests__/useContasReceberLogic.test.ts` | 30 | useContasReceberLogic - KPI calculation · Gap #5 - Cálculo vence hoje · identifica contas que vencem hoje · exclui contas pagas do vence hoje … |
| `src/lib/__tests__/observabilidade-banco.test.ts` | 30 | percentil · interpola como percentile_cont · não depende da ordem de entrada nem muta o array · devolve null sem amostras e ignora valores não finitos … |
| `src/lib/tributario/__tests__/motor.test.ts` | 30 | Motor Tributário · RBT12 · calcula soma simples para 12+ meses · proporcionaliza para empresa com <13 meses (início de atividade) … |
| `supabase/functions/_shared/promo-tarefas/horasUteis.test.ts` | 30 | somarDiasUteis / subtrairDiasUteis: fim de semana não conta: sexta + 1 = segunda; sábado + 1 = segunda · somarDiasUteis / subtrairDiasUteis: feriado no meio da semana é pulado · somarDiasUteis / subtrairDiasUteis: feriado na sexta + na segunda: quinta + 1 = terça · somarDiasUteis / subtrairDiasUteis: virada de ano: 31/12 + 1 = 02/01 com 01/01 feriado … |
| `src/components/cobranca/__tests__/ReguaCobrancaConfig.test.tsx` | 29 | ReguaCobrancaConfig · Renderização da régua · exibe título da configuração · exibe etapa Preventiva … |
| `src/lib/__tests__/ofx-parser.test.ts` | 29 | OFX/CSV Parser · parseOFX · arquivo vazio retorna erro · arquivo sem transações retorna erro … |
| `src/lib/__tests__/queryClient.keys.test.ts` | 29 | queryConfig e as tabelas de tempo · devolve o par staleTime/gcTime de cada domínio · as faixas seguem a regra documentada: realtime < dashboard < financial < config < static · catálogos usam a faixa estática e saldos/alertas a de tempo real … |
| `src/lib/tributario/__tests__/catalogos-rfb-frescor.test.ts` | 29 | avaliarFrescorCatalogosRfb · marca como critico o catalogo nunca sincronizado · mantem em dia o catalogo carregado hoje · trata o dia do limite como em dia e o excedente (mesmo parcial) como alerta … |
| `src/lib/tributario/__tests__/conformidade-historico.test.ts` | 29 | competenciaValida · aceita apenas AAAA-MM válido · construirHistorico · retorna série vazia sem itens … |
| `supabase/functions/_shared/promo-tarefas/contrato.endpoints.test.ts` | 29 | tarefas-api válido: listar e atualizar passam, com resposta de forma fixa · tarefas-api válido: desde_seq ausente, negativo ou texto vira 0 (como sempre foi) · tarefas-api válido: chave fora do contrato é descartada, não recusada · tarefas-api: acao ausente, null, tipo errado, vazia ou desconhecida → 422 acao_desconhecida … |
| `src/components/reforma-tributaria/__tests__/EmptyStateTributario.test.tsx` | 28 | EmptyStateTributario · Tipo: apuracoes · exibe título correto · exibe botão primário Criar Apuração … |
| `src/components/reforma-tributaria/__tests__/GlossarioTooltip.test.tsx` | 28 | GlossarioTooltip · Termos conhecidos · renderiza termo CBS com dashed underline · renderiza termo IBS … |
| `src/hooks/__tests__/useContasPagarLogic.aprovacao.test.ts` | 28 | ordenarContasPagar · não altera o array recebido · ordena por vencimento, crescente e decrescente · ordena por valor, do maior e do menor … |
| `src/lib/__tests__/plano-contas-csv-importer.test.ts` | 28 | parsePlanoContasCsv — cabeçalho e formato · rejeita arquivo vazio · rejeita cabeçalho sem colunas obrigatórias · aceita  … |
| `src/lib/tributario/__tests__/ipi-iss.test.ts` | 28 | TIPI — catálogo · não possui NCM duplicado e todos têm 8 dígitos · normaliza NCM com máscara · IPI … |
| `src/lib/__tests__/barcode-parser.test.ts` | 27 | Barcode Parser · parseBoleto · código inválido com poucos dígitos retorna erros · 44 dígitos é reconhecido como código de barras … |
| `src/lib/duplicidade/__tests__/regras.test.ts` | 27 | normalizarCampos · remove repetidos e desconhecidos e segue a ordem do catálogo · aceita null/undefined · camposDesconhecidos … |
| `src/lib/tributario/__tests__/cobertura-extra.test.ts` | 27 | fator-r — calcularFolha12m · retorna 0 com histórico vazio · soma os 12 meses anteriores quando há histórico completo · proporcionaliza para empresa em início de atividade … |
| `src/lib/tributario/__tests__/folha-encargos.test.ts` | 27 | folha — FAP e RAT ajustado · normaliza o FAP dentro do intervalo legal · aplica RAT ajustado = RAT × FAP respeitando piso e teto · resolve o RAT nominal por override, grau de risco e CNAE … |
| `src/hooks/__tests__/anomaliaPreferencesValidation.test.ts` | 26 | validateAnomaliaPreferencesPatch — duração · aceita range válido · rejeita fora do range: %s · rejeita não-inteiro: %s … |
| `src/lib/__tests__/supabase-write.test.ts` | 26 | mustSucceed · devolve data quando não há erro · aceita o builder thenable do PostgREST, não só Promise · lança SupabaseWriteError com o contexto de negócio na mensagem … |
| `src/lib/tributario/__tests__/iss-overlay.test.ts` | 26 | normalização · aceita fração, percentual e string com vírgula · rejeita valores não numéricos ou negativos · normaliza nomes de município para busca tolerante … |
| `src/hooks/__tests__/useContasPagarLogic.calculos.test.ts` | 25 | calcularKpisContasPagar — totais · totalPagar ignora pago e cancelado e desconta o já pago · totalVencido só soma os vencidos, também descontando o pago parcial · totalPagoMes soma só pagamentos do mês corrente … |
| `src/lib/__tests__/import-checkpoint.test.ts` | 25 | import-checkpoint · createImportCheckpoint · confirma refs e persiste após microtask · ignora refs vazias e duplicadas … |
| `src/lib/asaas/__tests__/estatisticas.test.ts` | 25 | parseEstatisticas · converte o jsonb da RPC · aceita números como texto e trata ausentes como 0/null · rejeita o que não é objeto … |
| `src/lib/organizacoes/__tests__/convites.test.ts` | 25 | convites: token e validade · gera token hexadecimal de 64 caracteres · gera tokens distintos em 500 execuções (sem colisão) · respeita gerador determinístico injetado … |
| `src/lib/sso/__tests__/consistency.test.ts` | 25 | validateSSOConfig — happy path · configuração consistente: nenhum issue · summarizeIssues: hasBlocker=false quando sem erros · claim_mapping … |
| `supabase/functions/_shared/promo-tarefas/envelope.test.ts` | 25 | lerChaves: vazio nao devolve chave nenhuma (fail-closed) · lerChaves: formato v1 (texto e virgula) continua valendo · lerChaves: JSON com nomes · lerChaves: JSON por sistema vira sistema.nome … |
| `src/lib/tributario/__tests__/overlay-ncm.test.ts` | 24 | normalizarAliquotaIpi · aceita fração, percentual e string com vírgula · trata 1 como 100% em fração e 100 como 100% em percentual · rejeita valores não numéricos, negativos e nulos … |
| `src/lib/tributario/__tests__/pf-vinculada.test.ts` | 24 | Tributação PF vinculada — Lei 15.270/2025 · isenta IRPF até R$ 5.000/mês · limita o INSS a 11% do teto previdenciário de 2026 · arredonda a restituição em centavos, sem resíduo de ponto flutuante … |
| `src/lib/tributario/relatorio-pdf/__tests__/executivo.test.ts` | 24 | gerarRelatorioPdfExecutivo — capa · traz título, nome da empresa, CNPJ formatado e regime recomendado · omite a linha de CNPJ quando ele não é informado · mostra a economia anual só quando é positiva … |
| `src/components/reforma-tributaria/__tests__/HeroKPIs.test.tsx` | 23 | HeroKPIs · Renderização dos cards · exibe carga tributária efetiva · exibe alíquotas CBS e IBS como badges … |
| `src/lib/contabilidade/__tests__/fontes-contabeis.test.ts` | 23 | janela12Competencias · pega as 12 competencias fechadas anteriores ao mes de apuracao · fecha a janela no primeiro dia do mes mesmo em 31 de marco · buscarFontesContabeis … |
| `src/lib/tributario/__tests__/darf-consolidacao.test.ts` | 23 | darf/tabelas — calendário · reconhece fins de semana e feriados nacionais · antecipa sempre para um dia útil · não possui códigos de receita duplicados … |
| `src/lib/tributario/__tests__/icms-st-difal.test.ts` | 23 | icms — tabelas e alíquotas interestaduais · cobre as 27 unidades federativas com parâmetros consistentes · valida UFs e identifica mercadoria importada pela origem · aplica 7% de S/SE para N/NE/CO e ES … |
| `src/lib/tributario/__tests__/periodicidade-apuracao.test.ts` | 23 | IRPJ por período de apuração · não aplica adicional até R$ 60 mil no trimestre · aplica 10% sobre o excedente trimestral · usa limite de R$ 240 mil no período anual … |
| `src/lib/tributario/__tests__/pis-cofins-creditos.test.ts` | 23 | base de cálculo da receita (Tema 69) · exclui ICMS, IPI e descontos incondicionais · nunca retorna base negativa · ignora valores inválidos ou negativos … |
| `src/lib/tributario/__tests__/validador-ncm-cst.test.ts` | 23 | validarItemFiscal · REG-011: NCM 02013000 com cClassTrib 200035 e CST divergente · n?o acusa quando o CST declarado bate com o do cat?logo · REG-013: cClassTrib fora do cat?logo vigente … |
| `supabase/functions/sync-catalogo-ncm-nbs/__tests__/montar_test.ts` | 23 | montarNcms grava so NCM de 8 digitos e mantem a vigencia base · montarNcms usa a descricao da ocorrencia util quando a primeira vem vazia · montarNcms aceita a chave  · montarNbs aceita codigo de 2 a 9 digitos e descarta o resto … |
| `src/components/contas-pagar/__tests__/RegistrarPagamentoDialog.alcada.test.tsx` | 22 | RegistrarPagamentoDialog — empresa da alcada · consulta a alcada da empresa do titulo, nao a do filtro global · conta de fornecedor abaixo da faixa também pede aprovação · parcela que espera a mercadoria: diz o motivo e não deixa pagar … |
| `src/components/contas-receber/__tests__/EnviarCobrancaDialog.test.tsx` | 22 | EnviarCobrancaDialog · Gap #2 - Enviar Cobrança funcional · renderiza dialog quando open=true · não renderiza quando conta é null … |
| `src/lib/__tests__/navigation.test.ts` | 22 | getRouteMeta · resolve rotas exatas · resolve rotas com parâmetro · retorna undefined para rota desconhecida … |
| `src/lib/contabil/__tests__/balancete-utils.test.ts` | 22 | round2 · elimina ruído de ponto flutuante · splitSaldo · classifica saldo positivo como devedor … |
| `src/lib/tributario/calculadora/__tests__/regimes.test.ts` | 22 | calcularLucroPresumido · comércio presume 8% IRPJ / 12% CSLL · rejeita receita > R$ 78 mi · PIS/COFINS cumulativo (0,65% + 3%) … |
| `src/lib/tributario/elisao/__tests__/novas-estrategias.test.ts` | 22 | detectarDeliberacaoLucros · é aplicável dentro da janela com saldo e sem ata registrada · não é aplicável após 31/12/2025 · não é aplicável quando a ata já foi registrada … |
| `src/components/admin/telemetry/__tests__/performance-alerts-deeplink.test.ts` | 21 | performance-alerts-deeplink · isSeverity · aceita valores válidos · rejeita valores inválidos … |
| `src/components/contas-receber/__tests__/baixa-automatica-confirmacao.test.tsx` | 21 | BaixaAutomaticaDialog — vínculo manual e confirmação do lote · liquida o título vinculado pelo valor real do crédito e alerta só a divergência · registra o lançamento bancário com o valor efetivamente creditado · aborta o lote quando o título deixou de estar elegível na escrita … |
| `src/components/layout/sidebar/SidebarNavGroups.test.tsx` | 21 | SidebarNavGroups - destaque do item ativo (N-051) · aplica fundo e barra à esquerda no item da rota ativa · item inativo do mesmo grupo não recebe o destaque · rótulos do menu × ROUTE_META (N-082) … |
| `src/hooks/__tests__/useAprovacoes.test.tsx` | 21 | useComentariosAprovacao (contrato real user_id/comentario) · busca comentarios com select simples (sem embed profiles — FK inexistente) · propaga erro do supabase · useConfiguracaoAprovacao (alcada com varias faixas ativas) … |
| `src/hooks/financial/__tests__/useContasReceberPagar.test.tsx` | 21 | useContasReceber · consulta a view vw_contas_receber_painel ordenando por data_vencimento asc e primeira pagina · agrega todas as paginas: totais deixam de parar nos primeiros 1.000 titulos · passa de 20.000 titulos sem truncar: o fim vem do count do servidor … |
| `src/lib/__tests__/sentryPrivacidade.test.ts` | 21 | mascararTexto · troca e-mail, CPF, telefone e token por marcadores · esconde o valor da chave em erro do Postgres, qualquer que seja a coluna · bateria de cenários: dado de pessoa nunca passa … |
| `src/lib/tributario/elisao/__tests__/detectar-jcp.test.ts` | 21 | detectarJCP · deve identificar oportunidade aplicável para empresa Lucro Real com PL e lucro positivos · deve limitar JCP a 50% do lucro se o limite do PL for superior · não deve ser aplicável para empresas fora do Lucro Real … |
| `src/components/admin/telemetry/__tests__/RegrasAlertaPanel.test.tsx` | 20 | RegrasAlertaPanel · lista as regras da empresa ativa filtrando por empresa_id · mostra estado vazio · mostra erro de carga com botão de nova tentativa … |
| `src/components/nfe/__tests__/nova-nfe-form-troca-de-sku.test.tsx` | 20 | NovaNFeForm ao trocar de SKU · troca o NCM herdado do SKU anterior pelo NCM do SKU novo · limpa o NCM herdado quando o SKU novo nao tem padrao · marca o total de IBS/CBS como parcial quando o padrao do SKU nao esta no catalogo … |
| `src/hooks/__tests__/useChavesPixFornecedor.test.tsx` | 20 | somenteDigitos · tira pontuação do CNPJ — é o formato que o banco compara · chaveVigente · ignora as revogadas e devolve a que vale … |
| `src/lib/seguranca/__tests__/tokens-conta.test.ts` | 20 | avaliarToken · ativo antes da expiração · expirado na expiração exata e depois · uso único: usado vence a expiração … |
| `supabase/functions/_shared/promo-tarefas/chaveNegocio.test.ts` | 20 | todo formato declarado no registro é legível por este módulo · os 4 formatos do plano estão declarados nos tipos certos · formato mal escrito é recusado, não compilado em silêncio · {ciclo} e {k} só aceitam número; {id} aceita uuid e código … |
| `src/components/admin/telemetry/__tests__/ObservabilidadeBancoPanels.test.tsx` | 19 | BaselineQueriesPanel · mostra estado vazio sem baselines · valida o rótulo antes de capturar · captura com o rótulo aparado … |
| `src/lib/financeiro/__tests__/conciliacao-extrato.test.ts` | 19 | titulosCompativeis · aceita diferença de até R$ 0,05 e 5 dias · ehMesmoPagador · reconhece o cliente escrito na descrição do crédito … |
| `src/lib/tributario/__tests__/conformidade-fiscal.test.ts` | 19 | classificarConformidade · mapeia as quatro faixas nos limites exatos · calcularConformidade — casos unitários · retorna 100 para conjunto vazio (sem obrigações, sem risco) … |
| `src/lib/tributario/__tests__/empresa-candidata.test.ts` | 19 | regimeTributarioValido · aceita os três regimes do union · rejeita nulo, vazio e texto fora do union · rbt12Valido … |
| `src/components/ui/__tests__/card.test.tsx` | 18 | Card · renders children · has default classes · applies custom className … |
| `src/lib/__tests__/audit-priority.test.ts` | 18 | audit-priority · classifyAuditPriority · mapeia actions base corretamente · tabela sensível eleva para high … |
| `src/lib/__tests__/currency.test.ts` | 18 | Currency Utilities - Robustness & Regression · Floating Point Precision · deve somar valores decimais corretamente evitando erros de precisão IEEE 754 · deve lidar com somas complexas com muitos decimais … |
| `src/lib/__tests__/db-gates.test.ts` | 18 | classificarSeveridade · vazamento entre empresas em RPC/view é crítico · policy (gate 25): escrita é crítica, leitura é alta · search_path e PII são altos; índice de empresa e retenção são médios … |
| `src/lib/__tests__/passkeys-regras.test.ts` | 18 | nome da passkey · recusa vazio e acima do limite; aceita nome normal · normaliza espaços e rotula passkey sem nome · rotula o tipo conforme o autenticador … |
| `src/components/providers/__tests__/NavigationTracker.test.tsx` | 17 | NavigationTracker — restauração de scroll (N-019) · Voltar restaura a posição salva mesmo depois de a memória do módulo zerar (reload) · NavigationTracker — recente guarda o filtro da tela (N-197) · entrega a query ao abrir a tela e quando o filtro muda … |
| `src/components/reforma-tributaria/__tests__/NavigationTributaria.test.tsx` | 17 | NavigationTributaria · Renderização de grupos · renderiza grupos na versão mobile · Badge de alertas dinâmico … |
| `src/hooks/__tests__/savedFiltersValidation.test.ts` | 17 | savedFiltersValidation > isAppRole · aceita os 4 papéis canônicos · rejeita valor inválido %p · savedFiltersValidation > normalizeRoles … |
| `src/hooks/__tests__/useConciliacaoPage.importacao.test.tsx` | 17 | useConciliacaoPage — carregamento inicial · sem conta selecionada não consulta transações e mantém a lista vazia · normaliza receita e despesa ao carregar transações bancárias · notifica erro de consulta e não mantém dados parciais … |
| `src/hooks/__tests__/useNotasFiscaisLocais.test.ts` | 17 | notas fiscais locais — leitura real do banco · traduz o status TEXT da tabela para o enum da tela · usa a URL de arquivo que existe e devolve undefined quando não há arquivo · recusa URL de origem desconhecida gravada na nota … |
| `src/lib/__tests__/cfc-validator.test.ts` | 17 | validarFormatoCFC · aceita 4 níveis · aceita 5 níveis com subconta 1-3 dígitos · rejeita formatos inválidos … |
| `src/lib/__tests__/csv-importer.test.ts` | 17 | csv-importer — faturamento · parse UTF-8 com separador  · parse com separador  · parse com separador TAB … |
| `src/lib/__tests__/edge-function-error.test.ts` | 17 | EdgeFunctionError flags · classifica status em auth/forbidden/client/server · normalizeEdgeError · usa mensagem do body quando presente em FunctionsHttpError … |
| `src/lib/__tests__/ofx-parser-xlsx-valor.test.ts` | 17 | parseExcel — valor monetario BRL · nao perde a grandeza de 1.234,56 (antes virava 1.234) · preserva a grandeza do negativo e o classifica como debito · rejeita celula nao numerica em vez de criar transacao NaN … |
| `src/lib/conciliacao/__tests__/sessoes.test.ts` | 17 | status da sessão · reconhece só o vocabulário válido · rotula em PT-BR e preserva status desconhecido · só permite fechar sessão aberta … |
| `src/lib/nfe/__tests__/pre-validar-ibscbs.test.ts` | 17 | preValidarIbscbs · nota regular completa passa sem achados · UB12-10: CRT 3 a partir de 03/08/2026 sem grupo bloqueia o envio · UB12-10 não vale antes de 03/08/2026 … |
| `src/lib/reforma-tributaria/__tests__/regras-tipos.test.ts` | 17 | LinhaCronograma — shape e campos obrigatórios (etapa 13) · todos os 10 campos obrigatórios presentes em cada linha · cobertura: há linhas para cada ano de 2026 a 2033 · 2026 — ibsMun=0 (ano-teste, art. 343 LC 214/2025) … |
| `src/lib/tributario/elisao/__tests__/orquestrador-elisao.e2e.test.ts` | 17 | E2E orquestrador-elisao — cobertura das 9 estratégias · Lucro Real maximiza estratégias aplicáveis vs Lucro Presumido vs Simples · JCP só é aplicável em Lucro Real com PL e lucro suficientes · REINTEGRA aplicável apenas com receita de exportação > 0 … |
| `supabase/functions/n8n-callback/index.test.ts` | 17 | n8n-callback: OPTIONS responde 200 sem tocar body ou DB · n8n-callback: 405 para método inválido · n8n-callback: 503 quando o segredo não está configurado · n8n-callback: 401 com segredo incorreto … |
| `src/components/contas-receber/__tests__/ContasReceberFilters.test.tsx` | 16 | ContasReceberFilters · Busca textual · renderiza input de busca · chama onSearchChange ao digitar … |
| `src/components/ui/__tests__/alert.test.tsx` | 16 | Alert · renders with children · has role= · renders default variant with bg-muted … |
| `src/hooks/__tests__/useBulkActions.test.ts` | 16 | useBulkActions · toggle adiciona e remove id da seleção · selectAll seleciona todos e limpa quando já estão todos selecionados · deselectAll/clearSelection limpa a seleção … |
| `src/lib/__tests__/regua-cobranca-template.contract.test.ts` | 16 | executar-regua-cobranca — usa o template real · consulta templates_cobranca · carrega o template em cada envio (chamada real, não código morto) · seleciona assunto e corpo do template … |
| `src/lib/__tests__/task-funnel.test.ts` | 16 | iniciarTarefa (N-157) · grava o evento iniciar em frontend_performance_logs com o session_id na url · não reinicia a mesma tentativa em re-render/StrictMode · concluirTarefa (N-157) … |
| `src/lib/contabil/__tests__/livro-razao.test.ts` | 16 | calcularLivroRazao · acumula saldo a partir do saldo anterior (débito soma, crédito subtrai) · saldo final = saldo anterior + débitos - créditos, sem deriva de ponto flutuante · período sem movimento mantém o saldo anterior … |
| `src/lib/contabilidade/__tests__/tributos-detalhados.test.ts` | 16 | regimeParaEnum · mapeia os rotulos do dialogo para o enum do banco · recusa regime desconhecido em vez de gravar valor invalido · montarLinhasTributos … |
| `src/lib/tributario/__tests__/catalogos-coerencia-iss.test.ts` | 16 | normalizarItemIss · padroniza zeros à esquerda e espaços · devolve o valor original quando o formato é inesperado · compararItensIssComCatalogo … |
| `src/lib/tributario/__tests__/icms-overlay-mva.test.ts` | 16 | overlay de MVA/ST — validação defensiva · normaliza MVA em percentual e indexa por NCM · rejeita NCM fora do formato, MVA acima do teto e duplicidade · rejeita vínculo sem UF signatária válida … |
| `src/lib/tributario/benchmarks/__tests__/benchmark-setorial.test.ts` | 16 | validarBenchmarkForm · aceita o mínimo (p25/mediana/p75 vazios) e normaliza vírgula, espaços e vazios · aceita faixa coerente p25 <= média <= p75 · rejeita percentuais fora de 0–100 e não numéricos … |
| `supabase/functions/registro-operacional/index.test.ts` | 16 | registro-operacional: sem Authorization responde 401 · registro-operacional: JWT recusado pelo GoTrue responde 401 · registro-operacional: usuario sem vinculo ativo na empresa recebe 403 · registro-operacional: registrar cria o fato, a timeline e publica no barramento … |
| `scripts/security/test-index-drift.test.mjs` | 15 | produção medida em 2026-12-05 passa em todos os apelidos · apelido reprova quando o índice real muda de coluna · apelido reprova quando o índice real some · a lista de ausências só tem as FKs das migrations ainda não aplicadas … |
| `src/components/contas-receber/__tests__/AplicarDescontoDialog.test.tsx` | 15 | AplicarDescontoDialog · Gap #12 - Aplicar desconto · renderiza dialog quando open=true · não renderiza quando conta é null … |
| `src/components/navigation/__tests__/BackButton.test.tsx` | 15 | BackButton · renders on non-home pages · does NOT render on home page · does NOT render on /dashboard … |
| `src/components/ui/__tests__/button.test.tsx` | 15 | Button · renders with text · renders default variant with bg-acc-strong (Vela, E-101) · renders destructive variant … |
| `src/components/ui/__tests__/input.test.tsx` | 15 | Input · renders with placeholder · renders default variant with border · renders filled variant … |
| `src/hooks/__tests__/savedFilterDedup.test.ts` | 15 | savedFilterDedup > checkShouldDispatch · aceita evento novo nunca visto · rejeita duplicata in-session via Set · rejeita evento mais antigo ou igual ao last_seen_at (cross-refresh) … |
| `src/hooks/__tests__/useAcordosParcelamento.pagamento.test.tsx` | 15 | registrarPagamento · grava data_pagamento e valor_pago na parcela · quita o acordo quando todas as parcelas estão pagas · quitar encerra as contas do acordo sem gravar valor recebido à mão … |
| `src/hooks/expert-actions/__tests__/query-actions.fluxo.test.ts` | 15 | analisarFluxo · projeta saldo e distribui receitas e despesas por semana · usa 30 dias quando o período não é número · alerta quando o saldo projetado fica negativo e marca a semana no vermelho … |
| `src/hooks/expert-actions/__tests__/query-actions.test.ts` | 15 | consultarSaldos · soma os saldos e detalha conta por conta · só considera conta ativa, ordenada por saldo · avisa quando não há conta cadastrada … |
| `src/lib/__tests__/lancamentos-csv-importer.template.test.ts` | 15 | parseLancamentosCsv — plano de contas · recusa conta inexistente, conta sintética e código vazio; avisa sobre conta inativa · ignora conta do plano sem código e casa o código com espaços em volta · parseLancamentosCsv — agrupamento e balanceamento … |
| `src/lib/__tests__/lancamentos-csv-importer.test.ts` | 15 | parseLancamentosCsv — cabeçalho, separador e codificação · reclama de arquivo vazio ou só com cabeçalho · lista as colunas obrigatórias que faltam e não processa nada · detecta ponto e vírgula, vírgula e tabulação … |
| `src/lib/__tests__/zappWeb.test.ts` | 15 | zappBaseUrl · cai no endereço de produção sem VITE_ZAPP_URL · normalizarTelefoneZapp · celular de 11 dígitos ganha o 55 … |
| `src/lib/nfe/__tests__/grupo-ibscbs-item.test.ts` | 15 | calcularGrupoIbscbs · sem reducao aplica a aliquota cheia de 2026 · reducao de 60% corta a aliquota efetiva, nao o valor de base · arredonda o valor destacado em 2 casas (politica ABNT NBR 5891) … |
| `src/lib/tributario/__tests__/comparativo-conformidade.test.ts` | 15 | comparativo multiempresa — invariantes estruturais · mantém invariantes em 400 grupos pseudoaleatórios · é determinístico: mesma entrada ⇒ mesma saída · comparativo multiempresa — regras de negócio … |
| `src/lib/tributario/__tests__/irpj-csll.test.ts` | 15 | IRPJ/CSLL — Lucro Real · aplica 15% + adicional 10% sobre o excedente trimestral · não gera adicional quando a base fica no limite de R$ 20 mil/mês · respeita a trava de 30% na compensação de prejuízo … |
| `src/lib/tributario/__tests__/overlay-monofasico.test.ts` | 15 | aplicarOverlayMonofasico · não gera override quando o banco confirma o catálogo embarcado · registra inclusão de NCM não coberto pelo motor · registra exclusão de NCM classificado pelo motor … |
| `src/lib/tributario/__tests__/robustness-consistency.test.ts` | 15 | Testes de Robustez e Casos de Borda Tributários · Valores Extremos e Arredondamentos · deve lidar com faturamento zero corretamente · deve lidar com margem de lucro de 100% corretamente … |
| `src/lib/tributario/beneficios/__tests__/beneficio-fiscal.test.ts` | 15 | validarBeneficioForm · aceita, normaliza e converte percentual (0 a 100) para fração · percentual vazio vira null · exige a UF: benefício sem UF não aparece em nenhuma consulta … |
| `src/components/contabilidade/validacoes-pre-sped/__tests__/exportUtils.test.ts` | 14 | exportarJson · baixa o arquivo completo com metadados, totais e listas · no modo filtrado exporta só o recorte, marca o termo e muda o nome do arquivo · completa o período e os opcionais ausentes a partir do ano-calendário … |
| `src/hooks/useBoletos.validation.test.ts` | 14 | validarEmissaoBoletoConfirmada · aceita uma confirmação completa do provedor · impede criar boleto sem identificador externo · impede criar boleto sem instrumentos de pagamento … |
| `src/hooks/__tests__/usePasskeys.test.tsx` | 14 | usePasskeys: leitura · lista só as passkeys do próprio usuário, da mais nova para a mais antiga · erro de leitura vira erro da consulta, não lista vazia · sem usuário logado não consulta o banco … |
| `src/hooks/__tests__/usePreferenciasSistema.test.tsx` | 14 | usePreferenciasSistema — estados de leitura · carregado=false enquanto a leitura está pendente · carregado=true com os defaults quando não há registro · carrega o payload salvo mesclado aos defaults … |
| `src/lib/__tests__/collection-engine.test.ts` | 14 | collection-engine :: calculateCollectionStage · retorna null para status pago ou cancelado · classifica como PREVENTIVA quando ainda não venceu · classifica como LEMBRETE entre 0 e 5 dias de atraso … |
| `src/lib/__tests__/manutencao-banco.test.ts` | 14 | confirmações · drop exige o nome exato da tabela (ignora espaços nas pontas) · backfill exige APLICAR em maiúsculas · retenção em meses: inteiro de 1 a 240 … |
| `src/lib/arquitetura/__tests__/escopo-querykey.test.ts` | 14 | detector de escopo de empresa · fatia blocos balanceados ignorando strings e comentários · extrai a queryKey de cada useQuery · chave da fábrica queryKeys (mesmo em várias linhas) é lida pelos argumentos (E-049) … |
| `src/lib/contabil/__tests__/termos-livro.test.ts` | 14 | formatarDataIso · converte ISO para dd/MM/yyyy · não altera entrada inválida · dataPorExtenso … |
| `src/lib/sso/__tests__/sandbox-bulk-runner.test.ts` | 14 | runBulk — classification · classifica seria_jit para usuário novo elegível · classifica usuario_existente quando user_exists=true · classifica sem_email quando email vazio … |
| `src/lib/tributario/__tests__/alertas-conformidade.test.ts` | 14 | avaliarAlertasConformidade — regras isoladas · não emite alertas para série vazia · não emite alertas quando o score está saudável e estável · emite score_baixo abaixo do mínimo e escala para crítica … |
| `src/lib/tributario/__tests__/icms-nao-cumulativo.test.ts` | 14 | apurarIcmsNaoCumulativo · compensa o crédito das aquisições contra o débito das saídas · nunca devolve ICMS negativo: excedente vira saldo credor · não credita compras de empresa exclusivamente prestadora de serviços … |
| `src/lib/tributario/__tests__/imunidade-exportacao.test.ts` | 14 | Lucro Presumido — imunidade das exportações · zera PIS/COFINS quando toda a receita é exportada · mantém IRPJ e CSLL integralmente devidos sobre a receita exportada · reduz PIS/COFINS proporcionalmente à fatia exportada … |
| `src/lib/tributario/__tests__/projecao-reforma-transicao.test.ts` | 14 | Cronograma transição CBS/IBS · 2026: CBS 0,9% + IBS 0,1% (fase teste) · 2027: CBS = REF_CBS_2027 − 0,1, PIS/COFINS extintos · 2029: ICMS/ISS começam a reduzir (90% residual) … |
| `src/lib/tributario/catalogos/__tests__/classificacao-offline.test.ts` | 14 | pacote offline de classificacao tributaria (etapa 84) · sem rede mas com cache: serve o pacote guardado e marca offline · sem rede e sem cache: catalogo vazio, nada de cache e nada gravado · falha na fundamentacao nao regrava o cache e mantem o texto guardado … |
| `src/lib/tributario/catalogos/__tests__/repositorio.protocolos.test.ts` | 14 | buscarAliquotasIssMunicipais · extrai o código do item do join e aceita item nulo (alíquota geral) · aceita vigência indefinida nas duas pontas · exclui registro revogado antes da referência … |
| `src/lib/webhooks/__tests__/eventos.test.ts` | 14 | condicoesDoFiltro · sem filtro não restringe nada · traduz tipo e situação · situacaoDoEvento … |
| `supabase/functions/sso-test-login/pipeline.test.ts` | 14 | pipeline: JIT + role por grupo (usuário não existe) · pipeline: usuário JÁ existe → não provisiona · pipeline: auto_provision_users=false bloqueia JIT com motivo · pipeline: múltiplos grupos — primeiro match vence, demais  … |
| `supabase/functions/sync-catalogo-cclasstrib/__tests__/montar_test.ts` | 14 | normalizarData — aceita ISO valida e cai para hoje em Brasilia no resto · fracaoReducao — pontos percentuais viram fracao 0-1 · mapearCst — junta CST pelas situacoes e descarta codigo em duas situacoes · mapearCst — terceira ocorrencia nao ressuscita codigo ambiguo … |
| `supabase/functions/sync-fundamentacao-legal/__tests__/montar_test.ts` | 14 | payload fora do contrato vira lista vazia · linha valida vai para a tabela com vigencia e versao da base · codigo fora do formato e descartado, nao gravado · pontuacao no codigo e normalizada antes da checagem de tamanho … |
| `scripts/security/test-migration-ddl-silenciado.test.mjs` | 13 | migration nova com EXCEPTION ... THEN NULL em volta de CREATE INDEX reprova · migration nova com DDL dentro de DO $$ IF EXISTS (...) THEN reprova · DDL nu com IF NOT EXISTS aprova · DO $$ que só suspende trigger (caso legítimo de 20261117232000) aprova … |
| `src/components/reforma-tributaria/__tests__/AnimatedCounter.test.tsx` | 13 | AnimatedCounter · Renderização inicial · renderiza com classe tabular-nums · renderiza prefix … |
| `src/components/tributario/dashboard/nf-ocr/__tests__/NotasFiscaisOCRLista.test.tsx` | 13 | NotasFiscaisOCRLista · lista as notas da empresa filtrando por empresa_id · não consulta sem empresa ativa · mostra estado vazio … |
| `src/components/ui/__tests__/badge.test.tsx` | 13 | Badge · renders with children · renders default variant with bg-acc-strong (Vela) · renders secondary variant … |
| `src/hooks/__tests__/useConciliacaoPage.test.tsx` | 13 | useConciliacaoPage — seleção, lote, filtros e KPIs · não confirma em lote sem lançamento vinculado · handleBulkIgnorar só abre a confirmação — não persiste antes da confirmação (E-022) · remove em lote somente após cada persistência confirmada … |
| `src/hooks/__tests__/useIndicesContabeis.test.ts` | 13 | normalizarAgregados · aceita retorno em array (RPC set-returning) · preenche zeros quando o campo está ausente · nunca produz NaN a partir de lixo … |
| `src/hooks/__tests__/useRascunhoFormulario.test.tsx` | 13 | useRascunhoFormulario (N-127) · grava os valores 800 ms depois da última alteração, só com form sujo · form limpo não grava nada · ao abrir com rascunho oferece recuperar; recuperar restaura e deixa o form sujo … |
| `src/hooks/admin/__tests__/useBarramento.test.ts` | 13 | useBarramento — nunca toca a tabela direto · toda leitura passa por RPC, nenhuma por supabase.from · toda escrita passa por RPC, nenhuma por supabase.from · useBarramentoFila — argumentos que a RPC aceita … |
| `src/lib/__tests__/audit-diff.test.ts` | 13 | audit-diff · computeDiff · objetos vazios ou nulos → diff vazio · classifica added/removed/changed/unchanged … |
| `src/lib/__tests__/magic-bytes.test.ts` | 13 | detectarTipo · identifica PDF, PNG e ZIP/XLSX pelas assinaturas · identifica executáveis: PE, ELF e shebang · identifica texto UTF-8 e XML … |
| `src/lib/arquitetura/__tests__/conformidade-arquitetura.test.ts` | 13 | manifesto de arquitetura · declara exatamente 12 módulos e 4 camadas · não possui ids duplicados · distribui os módulos entre todas as camadas … |
| `src/lib/reforma-tributaria/__tests__/cronograma-oficial.test.ts` | 13 | cronograma-oficial · 2029-2032: residual de ICMS/ISS + fração de IBS (sobre REF_IBS) fecham em 100% · 2029-2032: CBS sem o desconto de transição (REF_CBS_2027 pleno, art. 347 só vale 2027/2028) · 2026 e 2027-2028: IBS total (UF+Mun) é 0,1% … |
| `src/lib/reforma-tributaria/__tests__/regimes-ordem-beneficios.test.ts` | 13 | aplicarOrdemBeneficios (art. 7o-A da LC 214/2025) · compõe reduções em cascata em vez de somar percentuais · devolve a redução isolada quando há um único benefício · não reduz nada sem benefício e satura em 100% … |
| `src/lib/tributario/__tests__/catalogos-coerencia-mva.test.ts` | 13 | coerência do catálogo de MVA/ST · não acusa divergência quando o catálogo está íntegro · acusa NCM sujeito à ST sem protocolo vigente · acusa MVA fora dos limites defensivos … |
| `src/lib/tributario/__tests__/conciliacao-extrato.test.ts` | 13 | conciliacao-extrato (etapa 89) · parseCsv · parseia CSV com virgula · parseia CSV com ponto-e-virgula … |
| `src/lib/tributario/__tests__/digest-conformidade.test.ts` | 13 | digest de conformidade — utilitários · escapa os cinco caracteres perigosos · normaliza severidades desconhecidas para baixa · formata competência e tolera formatos inesperados … |
| `src/lib/tributario/__tests__/fundamentacao-legal.test.ts` | 13 | buscarFundamentosLegais · indexa apenas as linhas vigentes na data de referencia · sem codigo nao consulta e devolve o vazio · escolherFundamento … |
| `src/lib/tributario/__tests__/snapshot-normalizacao.test.ts` | 13 | normalizarParametrosSnapshot — contrato · rejeita payloads que não são objeto · rejeita snapshot sem faturamento anual finito · coage faturamento anual persistido como string numérica … |
| `src/lib/tributario/relatorio-pdf/__tests__/charts.test.ts` | 13 | gerarGraficoComparativoBase64 · desenha uma barra por regime elegível e devolve o PNG em base64 · ignora os regimes inelegíveis · devolve null quando nenhum regime é elegível … |
| `src/pages/tributario/oportunidades-elisao/__tests__/CatalogoEstrategiasTab.test.tsx` | 13 | CatalogoEstrategiasTab · lista as estratégias com risco, economia e status · mostra a cobertura do motor: quantas estratégias ele avalia sozinho · marca em cada linha se o motor avalia sozinho ou se exige análise manual … |
| `src/pages/tributario/oportunidades-elisao/__tests__/catalogo-schema.test.ts` | 13 | criarEstrategiaSchema · aceita um formulário válido e converte economia % para fração · rejeita código já existente (sem diferenciar caixa) · rejeita risco fora do enum, economia negativa/não numérica/acima de 100 … |
| `supabase/functions/_shared/promo-tarefas/versionamento.test.ts` | 13 | lerData: só AAAA-MM-DD de calendário vira data; o resto some (env mal escrita não vira cabeçalho) · lerModoEnvelope: v1 (padrão), v2 e transicao; qualquer outra coisa é v1 · cabeçalhos: Deprecation @epoch (RFC 9745), Sunset em data HTTP (RFC 8594), datas mais cedo vencem · registro: a marca vale só para a versão marcada; a v2 e os outros tipos seguem em dia … |
| `supabase/functions/notify-performance-alert/index.test.ts` | 13 | notify-performance-alert: OPTIONS responde 200 sem guard nem I/O · notify-performance-alert: 405 em método inválido · notify-performance-alert: preserva falha de misconfig do guard e não toca body/fetch/DB · notify-performance-alert: 401 do guard bloqueia efeitos antes do body … |
| `supabase/functions/scim-server/index.test.ts` | 13 | scim-server: discovery é público · scim-server: sem token, token inválido e token expirado são 401 · scim-server: ${nome} → 400 invalidValue · scim-server: corpo que não é JSON é 400 invalidSyntax … |
| `supabase/functions/sync-aliquota-referencia/__tests__/montar_test.ts` | 13 | paraFracao converte pontos percentuais em fracao de 4 casas · paraFracao recusa ausencia, valor invalido e o que nao cabe em numeric(5,4) · montarUniao grava CBS nacional sem ente · montarUniao devolve null quando a aliquota nao foi publicada … |
| `src/components/configuracoes/__tests__/RegrasRiscoTab.test.tsx` | 12 | RegrasRiscoTab · mostra a regra real com impacto, condição e data em PT-BR · persiste o liga/desliga da regra · pede confirmação antes de excluir … |
| `src/components/contas-receber/__tests__/ContasReceberKanban.test.tsx` | 12 | ContasReceberKanban · Gap #21 - Modo Kanban · renderiza 4 colunas: Pendente, Vencido, Parcial, Pago · agrupa contas por status corretamente … |
| `src/components/contas-receber/__tests__/WebhookDlqPanel.test.tsx` | 12 | WebhookDlqPanel · lista so as falhas em aberto, da tabela webhook_dlq · erro de leitura NAO vira fila vazia · usuario sem papel admin NAO ve  … |
| `src/components/contas-receber/__tests__/vincular-manualmente-baixa.test.tsx` | 12 | VincularManualmenteDialog · consulta os títulos em aberto da empresa, ignorando pagos, recebidos e cancelados · ordena pelo título de valor mais próximo da entrada bancária · não oferece títulos já vinculados no mesmo lote … |
| `src/components/custom-fields/__tests__/CamposPersonalizados.test.tsx` | 12 | CamposPersonalizados · não renderiza nem consulta no cadastro novo (sem entityId) · não renderiza nada quando a entidade não tem campos definidos (vazio) · mostra erro quando as definições não carregam … |
| `src/components/empresas/__tests__/EmpresaForm.test.tsx` | 12 | EmpresaForm · cadastra empresa nova convertendo percentual em fração · sugere a sigla pelo nome na criação, permite editar e envia no payload · não envia sigla quando em branco (mantém o padrão do banco) … |
| `src/components/tributario/regime-tributario/__tests__/RegimeTributarioSection.test.tsx` | 12 | RegimeTributarioSection · lista o histórico filtrado pela empresa e mostra o regime atual do cadastro · mostra estado vazio · mostra erro de carga com botão de nova tentativa … |
| `src/hooks/__tests__/escopoEmpresa.e052.test.tsx` | 12 | E-052 — escopo de empresa fail-closed · sem empresa ativa → supabase.from não é chamado · com empresa ativa → toda consulta filtra pela empresa · useExpertContext: sem empresa o resumo enviado à IA fica vazio … |
| `src/hooks/__tests__/useAcordosParcelamento.criacao.test.tsx` | 12 | criarAcordo — vencimentos e centavos · grava a primeira parcela no dia informado, não no dia anterior · parcela no dia 31 volta ao dia 31 depois de fevereiro · divide 100,00 em 3 parcelas inteiras com a sobra nas primeiras … |
| `src/hooks/__tests__/useAsaas.test.tsx` | 12 | useAsaas — transferirPix · envia a action transferir_pix com o payload intacto e invalida asaas-transfers · em erro chama handleEdgeError e não anuncia sucesso · useAsaas — estornarCobranca … |
| `src/hooks/expert-actions/__tests__/financial-actions.aprovacao.test.ts` | 12 | aprovarPagamento · aprova as duas tabelas numa transação só, sem escrita do cliente · usa o fornecedor lido dentro da transação, não o retrato anterior · não confirma ao usuário quando a função recusa a gravação … |
| `src/lib/__tests__/filterHydrationTelemetry.test.ts` | 12 | filterHydrationTelemetry · registra evento com timestamp ISO · filtra falhas via getHydrationFailures · mantém buffer FIFO limitado a 100 eventos … |
| `src/lib/__tests__/sefaz-rejection-monitor.test.ts` | 12 | sefaz-rejection-monitor · retorna null quando não há rejeições suficientes · gera alerta tipo aviso ao atingir limite mínimo · gera alerta crítico ao atingir limite superior … |
| `src/lib/__tests__/sefaz-sem-status-fabricado.test.ts` | 12 | SEFAZ não fabrica status (F11) · sem nada gravado, o status é desconhecido — não  · status gravado sem lastCheck não vira 01/01/1970 · registro gravado pela versão que sorteava status é descartado na leitura … |
| `src/lib/sso/__tests__/sandbox-csv.test.ts` | 12 | parseBulkCsv · parse cabeçalho + groups com pipe · detecta delimitador ; · reporta erro quando faltam colunas … |
| `src/lib/tributario/__tests__/alertas-fiscais-pdf.test.ts` | 12 | linhasAlertas · gera uma linha por alerta com nota, regra e fundamento · distingue dois itens da mesma nota com o mesmo cClassTrib · sem alerta nao gera linha … |
| `src/lib/tributario/__tests__/catalogos-coerencia-ncm.test.ts` | 12 | coerência NCM — catálogo espelho · não acusa divergência quando o banco espelha a TIPI · catálogo vazio acusa todos os NCMs da TIPI como ausentes · coerência NCM — detecção de drift … |
| `src/lib/tributario/__tests__/serie-comparativa.test.ts` | 12 | comparativo temporal — utilitários · formata rótulos do eixo e tolera lixo · gera dataKeys válidas e únicas · comparativo temporal — casos de borda … |
| `src/lib/tributario/__tests__/simular-real.test.ts` | 12 | simularReal · sempre é elegível · IRPJ 15% sobre lucro + adicional 10% sobre excedente de R$ 240k · CSLL 9% sobre lucro … |
| `src/lib/tributario/elisao/__tests__/regras-creditos-schema.test.ts` | 12 | criarRegraCreditoSchema · aceita regra mínima e converte vazios em null · código: obrigatório, formato e unicidade (sem diferenciar caixa) · alíquota deve estar entre 0 e 100 e aceita vírgula … |
| `src/pages/__tests__/ResetPassword.test.tsx` | 12 | ResetPassword (E-034) · usuário logado por senha (sem link de recuperação) vê  · sessão recente com amr %s (ex.: login SSO por magic link) vê  · evento PASSWORD_RECOVERY libera o formulário … |
| `src/pages/tributario/oportunidades-elisao/__tests__/RegrasCreditosTab.test.tsx` | 12 | RegrasCreditosTab · lista as regras com NCM, CST, alíquota e status · busca filtra a lista · mostra estado de carregamento, erro e vazio … |
| `supabase/functions/asaas-webhook/index.test.ts` | 12 | Asaas Webhook: v1 inválido retorna 422 com header de versão · Asaas Webhook: v2 JSON malformado retorna 422 · Asaas Webhook: PAYMENT_RECEIVED atualiza a cobrança e baixa a conta a receber · Asaas Webhook: E-169 chave extra do payload real não vira 422 … |
| `supabase/functions/consulta-tributaria/index.test.ts` | 12 | somenteDigitos normaliza NCM e CNAE formatados · vigenteEm trata vigência aberta como válida · vigentes filtra registros fora da janela · prefixosHierarquicos gera do mais específico ao mais genérico … |
| `supabase/functions/observabilidade-banco/index.test.ts` | 12 | sem papel admin: 403 e nenhum acesso ao repositório · GET é recusado com 405 · capturar_baseline devolve linhas capturadas · executar_rpc fora da lista permitida: 422 sem executar … |
| `supabase/functions/upload-anexo/index.test.ts` | 12 | upload-anexo: 405 fora de POST · upload-anexo: anônimo não chega ao Zod nem ao banco · upload-anexo: corpo que não é multipart vira 422 (antes 500) · upload-anexo: ${nome} → ${status} ${codigo} … |
| `supabase/functions/validar-token-contador/index.test.ts` | 12 | validar-token-contador: token ausente ou curto é 422 de contrato · validar-token-contador: assinatura com outra chave é 401 (E-166) · validar-token-contador: sem nenhuma chave configurada falha fechado (401) · validar-token-contador: com a chave dedicada, a service role não valida … |
| `src/components/__tests__/GeoBlocksSection.test.tsx` | 11 | GeoBlocksSection · nomePais resolve código ISO e rejeita inválido · lista bloqueios com tipo, motivo e expiração · estado vazio … |
| `src/components/cobranca/__tests__/ParcelasAcordoDialog.test.tsx` | 11 | etapa 149 — parcelas do acordo visíveis · lista as parcelas com cabeçalho e valor formatado · avisa quando o acordo não tem parcelas em vez de quebrar · etapa 150 — registrar pagamento da parcela … |
| `src/components/configuracoes/__tests__/RegrasBloqueioDuplicidadePanel.test.tsx` | 11 | RegrasBloqueioDuplicidadePanel · mostra as regras gravadas com campos, tempo e situação · marca regra repetida (as 4 linhas de produção são 2 regras duplicadas) · sem regra ativa avisa que vale a configuração antiga … |
| `src/components/contabilidade/elisao/__tests__/nova-simulacao-elisao.test.tsx` | 11 | NovaSimulacaoElisaoDialog · preenche faturamento e compras com os dados reais do periodo · nao conta folha nem impostos como compras (nao geram credito de CBS/IBS) · nao soma notas de compra (sem cliente) ao faturamento … |
| `src/components/integracoes/__tests__/WebhookReplayPanel.test.tsx` | 11 | WebhookReplayPanel · lê webhooks_log só nos status que a função aceita reenfileirar · monta o visualizador de eventos recebidos na mesma aba · mostra o motivo da restrição a quem não é admin global, em vez de fila vazia … |
| `src/components/security/__tests__/EventosSegurancaTab.test.tsx` | 11 | EventosSegurancaTab · lista eventos com tipo, severidade, e-mail e IP, e consulta a tabela certa paginada · estado vazio explica que a tabela está vazia e que ninguém grava nela · mostra o erro da consulta e permite tentar de novo … |
| `src/components/tributario/beneficios/__tests__/BeneficiosFiscaisTab.test.tsx` | 11 | BeneficiosFiscaisTab · lista UF, nome/código, tipo, percentual, base legal, vigência e situação · marca como inativo o benefício encerrado e não oferece encerrar de novo · mostra carregando, erro e vazio … |
| `src/hooks/__tests__/useAsaasEstatisticas.test.tsx` | 11 | useAsaasPaymentStats · chama a RPC com a empresa e tipa o retorno · sem empresa não consulta · propaga o erro da RPC (ex.: sem permissão) … |
| `src/hooks/__tests__/useConciliacaoPage.mutations.test.tsx` | 11 | useConciliacaoPage — confirmação e conciliação manual · persiste conta a pagar e só então exibe o estado que o servidor gravou · etapa 163: o cliente NÃO reescreve a lista quando o servidor não confirmou na releitura · fluxo manual: o diálogo já persistiu — handleManualSuccess NÃO confirma de novo, só atualiza o estado … |
| `src/hooks/__tests__/useImportacaoXMLNFe.ibscbs.test.tsx` | 11 | useImportacaoXMLNFe — grupo IBS/CBS/IS (etapa 41) · lê o grupo IBSCBS e IS destacado no item da nota 2026 · lê os totais IBSCBSTot e ISTot da nota 2026 · não quebra nota antiga sem grupo IBSCBS/IS … |
| `src/hooks/__tests__/useImportacaoXMLNFe.validacao.test.tsx` | 11 | importarNFes ? valida??o contra cat?logo (etapa 46) · consulta cclasstrib e catalogo_ncm uma vez por lote · anexa REG-011 ? nota e ainda assim a importa · catálogo vazio não gera alerta (carga da RFB ainda não rodou) … |
| `src/hooks/financial/__tests__/useRiskRules.test.tsx` | 11 | useRiskRules · lê risk_rules filtrando pela empresa · não consulta sem empresa ativa · propaga o erro do banco em vez de devolver lista vazia … |
| `src/lib/__tests__/correlation-id.test.ts` | 11 | correlation-id · CORRELATION_HEADER usa o nome padrão x-request-id · newCorrelationId aplica prefixo quando fornecido · newCorrelationId sem prefixo não contém dois-pontos como separador … |
| `src/lib/__tests__/metas-realizado.test.ts` | 11 | resumirRealizadoPorPeriodo · soma apenas o período e normaliza entrada/receita e saida/despesa · período sem movimento devolve zeros (estado vazio explícito) · ignora valores não numéricos sem quebrar a soma … |
| `src/lib/__tests__/sped-generator.test.ts` | 11 | SPED Generator · gerarEFD_Contribuicoes · gera arquivo válido · escreve C170 e M200 com as operações da competência … |
| `src/lib/arquitetura/__tests__/drift-imports.test.ts` | 11 | analisador de imports — primitivas · extrai imports estáticos, re-exports e imports dinâmicos · marca corretamente imports somente de tipo · resolve alias @/ e caminhos relativos, ignorando pacotes externos … |
| `src/lib/tributario/__tests__/catalogos-painel.test.ts` | 11 | painel de catálogos fiscais · reconhece o cenário 100% coerente · aplica a regra constitucional de 7% e 12% · detecta alíquota interestadual adulterada … |
| `src/lib/tributario/__tests__/decidir-regime.test.ts` | 11 | decidirRegime · retorna 3 cenários (Simples, Presumido, Real) · recomenda o cenário de menor carga entre os elegíveis · faturamento > R$ 4,8 mi torna Simples inelegível … |
| `src/lib/tributario/__tests__/fpas-terceiros.test.ts` | 11 | FPAS / Terceiros por CNAE · tabela é internamente coerente (soma das parcelas = alíquota total) · divisaoCnae normaliza formatações diversas · enquadra atividades conhecidas … |
| `src/lib/tributario/__tests__/icms-overlay.test.ts` | 11 | normalizarAliquota · aceita fração, percentual e string com vírgula · rejeita valores não numéricos ou negativos · aplicarOverlayUfs … |
| `src/lib/tributario/__tests__/icms-st-difal.difal.test.ts` | 11 | icms — DIFAL (EC 87/2015 e LC 190/2022) · aplica base dupla para consumidor final não contribuinte · aplica base única para destinatário contribuinte · base dupla é sempre maior ou igual à base única … |
| `src/lib/tributario/calculadora/__tests__/lucro-real.test.ts` | 11 | calcularLucroReal · calcula IRPJ com adicional 10% acima de R$ 240k anual · CSLL padrão 9% · CSLL 15% quando flag financeira … |
| `src/pages/tributario/__tests__/ProjecaoReforma.salvas.test.tsx` | 11 | ProjecaoReforma — projeções salvas · mostra estado vazio e consulta só a empresa ativa · mostra erro de carregamento · sem empresa não consulta e pede seleção … |
| `supabase/functions/_shared/carga-tributaria.test.ts` | 11 | carga: soma receita e tributo e devolve o percentual com uma decimal · carga: tributo zero com receita positiva devolve null, nao 0% · carga: receita zero devolve null em vez de dividir por zero · carga: lista vazia devolve null … |
| `supabase/functions/_shared/nfe/__tests__/ibscbs_test.ts` | 11 | procNFe completo extrai item com CST, cClassTrib e CBS destacada · procNFe completo extrai o grupo IS do item · procNFe completo extrai os totais do grupo · resNFe (resumo) nao produz grupo IBS/CBS nem credito … |
| `supabase/functions/_shared/promo-tarefas/assinatura.compativel.test.ts` | 11 | dialeto do kit: carimbo + corpo · dialeto do corpo só passa no modo transicao · aceita hex cru, sem o prefixo sha256= · recusa corpo alterado nos dois dialetos … |
| `supabase/functions/webhook-retry-worker/index.test.ts` | 11 | webhook-retry-worker: 405 fora de POST (E-166) · webhook-retry-worker: sem credencial interna é 401 e não desenfileira · webhook-retry-worker: limit fora do contrato é 422 · webhook-retry-worker: reenvia o Asaas com o token e marca sucesso … |
| `src/__tests__/validators.test.ts` | 10 | Validators · validateCPF · should return true for valid CPF · should return false for invalid CPF … |
| `src/components/cobranca/__tests__/PrevisaoInadimplencia.dados.test.tsx` | 10 | PrevisaoInadimplencia — escala do score e atraso no historico · score 250 (escala 0-1000) pontua risco, e nao passa por cliente bom · score nulo e exibido como nao calculado, sem inventar 100 · titulo sem cadastro de cliente NAO derruba a previsao dos demais … |
| `src/components/cobranca/__tests__/ReguaEtapasEditor.test.tsx` | 10 | ReguaEtapasEditor · lista as etapas com deslocamento, template e canal · mostra a linha do tempo e o histórico · ativa/desativa a etapa pelo switch … |
| `src/components/financeiro/__tests__/AnexoList.storage.test.tsx` | 10 | AnexoList — remoção · remove o objeto do storage usando o caminho extraído da URL · não apaga a linha quando o storage recusa a remoção · falha quando o delete do banco não atinge linha alguma … |
| `src/components/layout/sidebar/__tests__/MobileBottomNav.ativo.test.tsx` | 10 | MobileBottomNav — item ativo (N-065) · rota exata marca o item como página atual · rota filha mantém o item-pai marcado, como  · nunca marca dois itens, nem duas  … |
| `src/components/security/__tests__/IpWhitelistPanel.test.tsx` | 10 | IpWhitelistPanel · lista IP, CIDR, descrição e avisa que a lista é só cadastro · mostra estado vazio · mostra erro de carregamento … |
| `src/contexts/__tests__/JobsContext.test.tsx` | 10 | JobsContext · registra job em andamento com empresa e conclui com URL · marca falha com mensagem e persiste no localStorage · não perde jobs em andamento ao limpar concluídos … |
| `src/hooks/useSelectiveEmpresaInvalidation.test.tsx` | 10 | deveRemoverNaTrocaDeEmpresa · remove queries escopadas por empresa · remove chaves que a heurística antiga deixava passar · preserva identidade do usuário e catálogos nacionais … |
| `src/hooks/__tests__/useBeneficiosFiscais.test.tsx` | 10 | useBeneficiosFiscais · lista da tabela, ordenada por UF e código, normalizando numeric em string · expõe o erro da consulta · criar grava o payload e invalida o catálogo e a consulta rápida … |
| `src/hooks/__tests__/useContratos.test.tsx` | 10 | useContratos (listagem) · nao consulta sem empresa e lista com join quando ha empresa · aplica filtro eq(empresa_id) quando empresaId é informado · propaga erro da listagem … |
| `src/hooks/__tests__/useRegrasConciliacao.test.ts` | 10 | aprenderRegra · ignora padrão curto após normalização · incrementa contador quando regra já existe · insere nova regra quando não encontra padrão … |
| `src/hooks/__tests__/useRetencoesFonte.darf.test.tsx` | 10 | gerarDARF · emite a guia e marca as retenções numa única transação · não soma valores no cliente: o valor da guia não viaja no payload · id repetido não vira lote parcial … |
| `src/hooks/financial/__tests__/useRegrasRoteamento.test.tsx` | 10 | useRegrasRoteamento · lê a tabela real ordenada por prioridade · filtra por empresa quando o escopo não é  · propaga o erro do banco em vez de devolver lista vazia … |
| `src/lib/__tests__/anomalia-routes.test.ts` | 10 | anomalia-routes · getEntidadeUrl · fallback para drill-down quando faltam dados · roteia %s → %s … |
| `src/lib/__tests__/format-filter-value.test.ts` | 10 | formatFilterValue · valores vazios viram travessão · booleans · números pt-BR … |
| `src/lib/__tests__/sso-slo-state.test.ts` | 10 | sso-slo-state · persiste e recupera snapshot com timestamp · readSloFailure retorna null quando vazio · readSloFailure retorna null para JSON inválido … |
| `src/lib/nfe/__tests__/parse-ibscbs.test.ts` | 10 | parse-ibscbs (etapa 41) · retorna undefined para item sem grupo IBSCBS · lê o grupo IBSCBS do item com percentuais convertidos para fração · lê o grupo IS do item … |
| `src/lib/tributario/__tests__/catalogos-coerencia-ufs.test.ts` | 10 | coerência das UFs entre catálogo e motor ICMS · cobre as 27 unidades federativas · não acusa divergência quando o catálogo espelha o motor · detecta alíquota interna divergente (regressão MA/PI/RN) … |
| `src/lib/tributario/__tests__/projecao-reforma-salva.test.ts` | 10 | montarLinhasProjecao · gera uma linha por ano 2026-2033 dentro das constraints da tabela · mapeia o resultado do cálculo sem alterá-lo · guarda lote, rótulo e parâmetros em detalhes … |
| `src/lib/tributario/__tests__/sanitizacao-parametros.test.ts` | 10 | sanitizarParametros — domínio legal dos parâmetros · limita percentuais ao intervalo [0, 100] · renormaliza o mix quando serviços + indústria + revenda excede 100% · neutraliza NaN, Infinity e valores negativos … |
| `src/lib/tributario/calculadora/__tests__/atividade-cnae.test.ts` | 10 | normalizarCnae · normaliza %s para %s · rejeita entrada inválida %s · derivarAtividadePresumido … |
| `src/pages/__tests__/erro-de-consulta.test.tsx` | 10 | erro de consulta não vira lista vazia (E-118) · Alertas · Financeiro (uma das três consultas falhando já bloqueia os KPIs) · Empresas … |
| `src/pages/tributario/OnboardingTributario.retomada.test.tsx` | 10 | passoComApoio · recua para o passo que tem dado de apoio · OnboardingTributario - retomada do rascunho (N-121) · rascunho no passo 2 com cnpjData salvo retoma direto no passo 2 … |
| `supabase/functions/_shared/promo-tarefas/remetente.test.ts` | 10 | só o DP, com a chave dele, provisiona acesso; dizer que é o DP no envelope não adianta · histórico (0.23.4): a marca do envelope chega às duas portas; acesso, falta de data e marca em  · quem se identifica só manda o que publica; teste de rota e aviso do kit todos mandam · chave comum continua valendo na transição, e deixa de valer em exigir … |
| `supabase/functions/convidar-usuario/index.test.ts` | 10 | convite de usuário: preflight não exige autenticação · convite de usuário: anônimo não alcança Auth nem banco · convite de usuário: payload inválido devolve 422 com os campos e não cria convite · convite de usuário: rate limit bloqueia antes de consultar ou convidar … |
| `supabase/functions/sso-callback/build-profile-sync-delta.test.ts` | 10 | idempotência: incoming idêntico ao current → changes/updates vazios · idempotência: espaços extras nas pontas (incoming) são ignorados · idempotência: espaços extras no current também são ignorados · idempotência: incoming vazio/whitespace-only nunca sobrescreve … |
| `src/components/admin/telemetry/__tests__/FunilTarefasPanel.test.tsx` | 9 | percentil · devolve null sem amostra e o próprio valor com uma amostra · interpola linearmente entre os vizinhos · resumirFunil … |
| `src/components/admin/telemetry/__tests__/TelemetryCharts.test.tsx` | 9 | TelemetryCharts · renders nothing when rows is empty · renders three chart cards when rows have data · renders without error for timeFilter=%s … |
| `src/components/aprovacoes/__tests__/AusenciasDaAlcadaCard.test.tsx` | 9 | AusenciasDaAlcadaCard · quem não tem papel na alçada não vê o cartão · marca a própria ausência com início, fim e motivo · titular e reserva escolhem a pessoa; substituto, não … |
| `src/components/auth/__tests__/WebAuthnManager.test.tsx` | 9 | WebAuthnManager · lista a passkey com tipo e  · sem passkeys: mostra o estado vazio e desabilita o teste · erro de leitura mostra alerta com nova tentativa (e não a lista vazia) … |
| `src/components/integracoes/__tests__/WebhookEventsPanel.test.tsx` | 9 | WebhookEventsPanel · não consulta a tabela para quem não é admin global · lista os eventos de webhook_events, mais recentes primeiro · mostra o payload formatado com o segredo mascarado … |
| `src/components/layout/Header.test.tsx` | 9 | Header - nomes acessíveis (E-091) · idioma, tema e notificações têm aria-label e title · contagem de não lidas entra no nome do sino e numa região viva · axe: nenhum botão sem nome no Header … |
| `src/components/layout/sidebar/sidebarNavState.test.ts` | 9 | isSidebarNavItemActive · exige hash correspondente quando o link aponta para uma âncora · mantém rotas sem hash ativas no mesmo pathname · mantém o item-pai ativo em rotas filhas (detalhe/edição) … |
| `src/components/navigation/__tests__/UnsavedGuardProvider.test.tsx` | 9 | UnsavedGuardProvider (N-164) · estado sujo empilha a sentinela de histórico · clique em link interno é interceptado até confirmar · Voltar do browser estoura a sentinela e pede confirmação … |
| `src/components/tributario/benchmarks/__tests__/BenchmarksSetoriaisTab.test.tsx` | 9 | BenchmarksSetoriaisTab · lista cnae/setor, regime, média, ausentes como travessão, vigência, fonte e situação · marca como inativo o benchmark com vigência encerrada e não oferece encerrar de novo · mostra carregando, erro e vazio … |
| `src/components/tributario/dashboard/__tests__/fiscal-sem-dado.test.tsx` | 9 | heatmap tributario — ano sem faturamento · renderiza o estado vazio em vez de quebrar no insights.mes_pico · resposta sem a chave insights ainda renderiza (nao le antes da guarda) · heatmap tributario — ano parcial … |
| `src/components/tributario/onboarding/ConvitesContadorLista.test.tsx` | 9 | ConvitesContadorLista · lista convites com status derivado e Revogar só para pendente/aceito · estado vazio · estado de erro não vira lista vazia … |
| `src/contexts/__tests__/EmpresaScopeContext.guardaTroca.test.tsx` | 9 | EmpresaScopeContext + guarda de não salvos (N-123) · sidebar: trocar empresa com formulário sujo pede confirmação; cancelar mantém · sidebar: confirmar troca a empresa · sidebar: sem alterações pendentes troca direto … |
| `src/hooks/__tests__/supabaseErroPropagado.test.tsx` | 9 | E-055 — falha do Supabase vira erro, não zero · useDashboardKPIs (count em variável) · useComplianceKpis (Promise.all) · useInsightsIAKpis (Promise.all) … |
| `src/hooks/__tests__/use-toast.test.ts` | 9 | use-toast (adapter sonner) · variant default delega para sonner com title e description · variant destructive delega para sonner.error · propaga duration … |
| `src/hooks/__tests__/useAcordosParcelamento.pagamento-rateio.test.tsx` | 9 | registrarPagamento — a parcela entra no caixa · lança a parcela na hora, mesmo com outras pendentes, pela rotina de recebimento · rateia pelo saldo devedor de cada conta · conta que saiu do acordo não recebe; o valor todo vai para as que ficaram … |
| `src/hooks/__tests__/useAsaasFilaAuditoria.test.tsx` | 9 | useAsaasFila · consulta a fila pela empresa do pagamento e deriva as estatísticas · não consulta a fila para quem não é admin (RLS só libera admin) · reprocessar chama sincronizar_pagamento com payment_id e motivo … |
| `src/hooks/__tests__/useCashbackSimulador.test.ts` | 9 | useCashbackSimulador · estado inicial: elegível, cesta padrão e alíquotas de 2026 · calcula cashback por categoria conforme LC 214/2025 · inelegível quando renda acima do limite (3 salários mínimos) … |
| `src/hooks/__tests__/useConsultaTributaria.test.tsx` | 9 | consultarTributos · propaga erro de transporte da edge function · propaga erro lógico devolvido no corpo (status 200 com { error }) · encaminha os parâmetros no body da invocação … |
| `src/hooks/__tests__/useDashboardMetrics.test.ts` | 9 | useDashboardMetrics · soma saldoTotal corretamente · repassa totalReceber calculado pela RPC totais_contas_receber · calcula inadimplência como percentual de vencidas sobre total a receber … |
| `src/hooks/__tests__/useKeyboardShortcuts.test.ts` | 9 | useKeyboardShortcuts · registra o listener de keydown UMA única vez mesmo com re-renders · remove o listener de keydown no unmount · Alt+D navega para o dashboard … |
| `src/lib/__tests__/custom-field-values.test.ts` | 9 | validarValorCampo · vazio opcional vira null; vazio obrigatório é erro · texto aceita até 500 caracteres e apara espaços · número aceita vírgula decimal e rejeita lixo … |
| `src/lib/__tests__/export-utils.seguranca.test.ts` | 9 | escapeHtml · escapa caracteres que abrem HTML · exportToCSV · neutraliza fórmulas vindas de texto (CSV injection) … |
| `src/lib/__tests__/formatters.preferencias.test.ts` | 9 | formatDate — formato escolhido em Configurações → Sistema · mantém dd/MM/yyyy quando nada foi escolhido · usa yyyy-MM-dd quando a preferência é essa · usa MM/dd/yyyy quando a preferência é essa … |
| `src/lib/__tests__/helloWeb.test.ts` | 9 | helloBaseUrl · cai no endereço de produção sem VITE_HELLO_URL · buildHelloChamadaUrl · monta a rota de chamada com telefone e origem … |
| `src/lib/__tests__/paginar-postgrest.test.ts` | 9 | paginarTudo · le tudo quando cabe numa pagina · le todas as paginas quando o total passa de uma · servidor que devolve menos que a janela: avanca pelo RECEBIDO … |
| `src/lib/__tests__/regua-cobranca-mensagem.test.ts` | 9 | executar-regua-cobranca — texto da cobrança · substitui as variáveis do catálogo no corpo e no assunto · mantém o texto quando o assunto não tem variável · normaliza os dias de gatilho (inteiros, faixa, sem repetição, ordenado) … |
| `src/lib/__tests__/sefaz-contingency-state.test.ts` | 9 | sefaz-contingency :: state · activateContingency salva modo, motivo e activatedAt · deactivateContingency reseta modo e contadores · registerCommunicationFailure ativa offline após 3 falhas … |
| `src/lib/__tests__/sharedFiltersExport.test.ts` | 9 | sharedFiltersExport > buildBundle · constrói bundle limpo, ignorando papéis inválidos · sharedFiltersExport > parseBundle · aceita bundle válido e higieniza papéis … |
| `src/lib/__tests__/storage-path.test.ts` | 9 | caminhoNoStorage · extrai o caminho de uma URL pública · extrai o caminho de uma URL assinada, descartando o token · decodifica nomes com espaço e acento … |
| `src/lib/__tests__/transaction-matcher-multi.test.ts` | 9 | encontrarTodosMatches - alocação gulosa · não reutiliza lançamento já matcheado com score alto · ordena transações por valor absoluto decrescente · mantém sugestão sem consumir lançamento quando score < 80 … |
| `src/lib/offline/__tests__/fiscal-cache.test.ts` | 9 | fiscal-cache · gera chave determinística e independente da ordem das propriedades · degrada com segurança quando IndexedDB não está disponível (jsdom) · vigencia do dado (etapa 85) … |
| `src/lib/offline/__tests__/useOfflineSync.test.ts` | 9 | fila offline (UX-04) · executarOperacaoOffline · executa insert na tabela permitida · propaga erro do Supabase para o item voltar para a fila … |
| … +588 linhas — lista completa em `context.json` | | |

## L. Eventos de webhook tratados (contratos com sistemas externos)

| Evento | Arquivo |
|---|---|
| `pagar` | `src/components/boletos/NovoBoletoForm.tsx` |
| `receber` | `src/components/boletos/NovoBoletoForm.tsx` |
| `confirmar` | `supabase/functions/conciliacao-proxy/index.ts` |
| `desfazer` | `supabase/functions/conciliacao-proxy/index.ts` |
| `name.familyname` | `supabase/functions/scim-server/index.ts` |
| `name.formatted` | `supabase/functions/scim-server/index.ts` |
| `name.givenname` | `supabase/functions/scim-server/index.ts` |

## M. Efeitos colaterais (e-mail, SMS, cobrança, fila — não são idempotentes por padrão)

| Chamada | Arquivo |
|---|---|
| `invoke(` | `src/components/admin/AutomacoesTab.tsx` |
| `asaas` | `src/components/admin/WebhookSimulator.tsx` |
| `invoke(` | `src/components/admin/WebhookSimulator.tsx` |
| `invoke(` | `src/components/admin/sso/SsoLoginButtons.tsx` |
| `notify_email` | `src/components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx` |
| `notify_n8n_webhook` | `src/components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx` |
| `notify_slack` | `src/components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx` |
| `notify_sms` | `src/components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx` |
| `notify_whatsapp` | `src/components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx` |
| `notify_email` | `src/components/admin/telemetry/regras-alerta/RegrasAlertaLista.tsx` |
| `notify_n8n_webhook` | `src/components/admin/telemetry/regras-alerta/RegrasAlertaLista.tsx` |
| `notify_slack` | `src/components/admin/telemetry/regras-alerta/RegrasAlertaLista.tsx` |
| `notify_sms` | `src/components/admin/telemetry/regras-alerta/RegrasAlertaLista.tsx` |
| `notify_whatsapp` | `src/components/admin/telemetry/regras-alerta/RegrasAlertaLista.tsx` |
| `notify_` | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| `notify_email` | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| `notify_n8n_webhook` | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| `notify_slack` | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| `notify_sms` | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| `notify_whatsapp` | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| `asaas` | `src/components/asaas/AsaasAuditoriaPanel.tsx` |
| `asaas` | `src/components/asaas/AsaasEstatisticasCards.tsx` |
| `asaas` | `src/components/asaas/AssinaturaDialog.tsx` |
| `asaas` | `src/components/asaas/AssinaturasListPanel.tsx` |
| `invoke(` | `src/components/asaas/AssinaturasListPanel.tsx` |
| `asaas` | `src/components/asaas/ClientesAsaasDialog.tsx` |
| `asaas` | `src/components/asaas/EstornoDialog.tsx` |
| `asaas` | `src/components/asaas/LinksListPanel.tsx` |
| `invoke(` | `src/components/asaas/LinksListPanel.tsx` |
| `asaas` | `src/components/asaas/NovaCobrancaDialog.tsx` |
| `asaas` | `src/components/asaas/NovaCobrancaDialogVincularContaReceber.tsx` |
| `asaas` | `src/components/asaas/PixQrCodeDialog.tsx` |
| `asaas` | `src/components/asaas/SegundaViaDialog.tsx` |
| `asaas` | `src/components/asaas/TransacaoPixDialog.tsx` |
| `asaas` | `src/components/asaas/TransacaoPixHistoryPanel.tsx` |
| `asaas` | `src/components/asaas/WebhooksLogPanel.tsx` |
| `asaas` | `src/components/asaas/tabs/CobrancasTab.tsx` |
| `asaas` | `src/components/asaas/tabs/CobrancasTab.types.ts` |
| `asaas` | `src/components/asaas/tabs/CobrancasTabConteudo.tsx` |
| `asaas` | `src/components/asaas/tabs/ConfigTab.tsx` |
| `invoke(` | `src/components/asaas/tabs/ConfigTab.tsx` |
| `asaas` | `src/components/asaas/tabs/FilaTab.tsx` |
| `invoke(` | `src/components/auth/SloFailureBanner.tsx` |
| `asaas` | `src/components/boletos/BoletoPreviewPanel.tsx` |
| `asaas` | `src/components/boletos/NovoBoletoForm.tsx` |
| `asaas` | `src/components/clientes/RiscoCreditoCard.tsx` |
| `invoke(` | `src/components/cobranca/NegociacaoIA.tsx` |
| `invoke(` | `src/components/cobranca/WhatsAppProativoPanel.tsx` |
| `invoke(` | `src/components/comprovantes/ComprovanteOCR.tsx` |
| `.add('row-highlight-flash'` | `src/components/contabilidade/sped-ecf-wizard/crosscheck.ts` |
| `invoke(` | `src/components/contas-pagar/RegistrarPagamentoDialog.tsx` |
| `invoke(` | `src/components/contas-receber/EnviarCobrancaDialog.tsx` |
| `invoke(` | `src/components/dashboard/PrevisaoIA.tsx` |
| `invoke(` | `src/components/expert/DocumentAnalyzer.tsx` |
| `invoke(` | `src/components/financeiro/AnexoList.tsx` |
| `invoke(` | `src/components/fluxo-caixa/InsightsFluxoIA.tsx` |
| `invoke(` | `src/components/integracoes/WhatsAppConfigPanel.tsx` |
| `asaas` | `src/components/layout/sidebar/sidebarNavGroupsData.ts` |
| `notify` | `src/components/navigation/UnsavedGuardProvider.tsx` |
| `notifyOnActivation` | `src/components/nfe/ContingenciaNFe.tsx` |
| `notifyOnDeactivation` | `src/components/nfe/ContingenciaNFe.tsx` |
| `notifyOnActivation` | `src/components/nfe/auto-contingencia/ContingenciaGlobalSettings.tsx` |
| `asaas` | `src/components/pix-hub/PixDashboardRealtime.tsx` |
| `asaas` | `src/components/pix-hub/PixRecebimento.tsx` |
| `invoke(` | `src/components/relatorios/InsightsIA.tsx` |
| `invoke(` | `src/components/relatorios/RelatoriosAgendados.tsx` |
| `invoke(` | `src/components/relatorios/RelatoriosResumosSemanais.tsx` |
| `notifyEmail` | `src/components/shared/SubscriptionPopover.tsx` |
| `notifyInapp` | `src/components/shared/SubscriptionPopover.tsx` |
| `notifyPush` | `src/components/shared/SubscriptionPopover.tsx` |
| `notify_email` | `src/components/shared/SubscriptionPopover.tsx` |
| `notify_inapp` | `src/components/shared/SubscriptionPopover.tsx` |
| `notify_push` | `src/components/shared/SubscriptionPopover.tsx` |
| `invoke(` | `src/components/tributario/onboarding/StepConvidarContador.tsx` |
| `invoke(` | `src/components/usuarios/ConviteUsuarioDialog.tsx` |
| `invoke(` | `src/hooks/AuthProvider.tsx` |
| `invoke(` | `src/hooks/useAcoesRecomendadas.ts` |
| `invoke(` | `src/hooks/useAlertasPreditivos.ts` |
| `invoke(` | `src/hooks/useAnomaliaDetectionRun.ts` |
| `invoke(` | `src/hooks/useAnomaliasDetectadas.ts` |
| `invoke(` | `src/hooks/useApiKeys.ts` |
| `notify` | `src/hooks/useAprovacoes.ts` |
| `asaas` | `src/hooks/useAsaas.helpers.ts` |
| `asaas` | `src/hooks/useAsaas.ts` |
| `asaas` | `src/hooks/useAsaas.types.ts` |
| `asaas` | `src/hooks/useAsaasEstatisticas.ts` |
| `asaas` | `src/hooks/useAsaasFilaAuditoria.ts` |
| `asaas` | `src/hooks/useAsaasWebhookReplay.ts` |
| `notify` | `src/hooks/useAusenciaAlcada.ts` |
| `invoke(` | `src/hooks/useAuthValidation.ts` |
| `invoke(` | `src/hooks/useBenchmarkSetorial.ts` |
| `invoke(` | `src/hooks/useBlingNFe.ts` |
| `asaas` | `src/hooks/useBoletos.helpers.ts` |
| `asaas` | `src/hooks/useBoletos.ts` |
| `invoke(` | `src/hooks/useBoletos.ts` |
| `notify` | `src/hooks/useBoletos.ts` |
| `asaas` | `src/hooks/useBoletos.types.ts` |
| `notify` | `src/hooks/useBulkActions.ts` |
| `invoke(` | `src/hooks/useCategorizacaoIA.ts` |
| `notify` | `src/hooks/useChavesPixFornecedor.ts` |
| `invoke(` | `src/hooks/useCnpjaLookup.ts` |
| `invoke(` | `src/hooks/useConciliacaoIA.ts` |
| `invoke(` | `src/hooks/useConformidadeFiscal.ts` |
| `invoke(` | `src/hooks/useConsultaTributaria.ts` |
| `invoke(` | `src/hooks/useDRETributaria.ts` |
| `invoke(` | `src/hooks/useDecidirRegimeServer.ts` |
| `invoke(` | `src/hooks/useDeviceDetection.ts` |
| `notify` | `src/hooks/useDevolucoesSinal.ts` |
| `invoke(` | `src/hooks/useEvidenciasPack.ts` |
| `invoke(` | `src/hooks/useFechamentoTributario.ts` |
| `invoke(` | `src/hooks/useHealthScoreOperacional.ts` |
| `invoke(` | `src/hooks/useHeatmapTributario.ts` |
| `.add('row-highlight-flash'` | `src/hooks/useHighlightFromUrl.ts` |
| `asaas` | `src/hooks/useNotasFiscaisLocais.ts` |
| `invoke(` | `src/hooks/useObservabilidadeBanco.ts` |
| `invoke(` | `src/hooks/useOpenFinance.ts` |
| `invoke(` | `src/hooks/useOportunidadesElisao.ts` |
| `invoke(` | `src/hooks/useOrganizacoes.ts` |
| `invoke(` | `src/hooks/useOverlayRejeicoesAuditoria.ts` |
| `invoke(` | `src/hooks/usePdfTributario.ts` |
| `invoke(` | `src/hooks/usePrevisaoTributaria.ts` |
| `invoke(` | `src/hooks/useProcessarNFOCR.ts` |
| `invoke(` | `src/hooks/usePushNotifications.ts` |
| `invoke(` | `src/hooks/useReguaCobranca.ts` |
| `invoke(` | `src/hooks/useRelatorioAnual.ts` |
| `invoke(` | `src/hooks/useResumosExecutivos.ts` |
| `asaas` | `src/hooks/useRiscoCreditoCliente.ts` |
| `invoke(` | `src/hooks/useSSO.ts` |
| `notify` | `src/hooks/useSavedFilterSubscriptions.ts` |
| `notifyEmail` | `src/hooks/useSavedFilterSubscriptions.ts` |
| `notifyInapp` | `src/hooks/useSavedFilterSubscriptions.ts` |
| `notifyPush` | `src/hooks/useSavedFilterSubscriptions.ts` |
| `notify_email` | `src/hooks/useSavedFilterSubscriptions.ts` |
| `notify_inapp` | `src/hooks/useSavedFilterSubscriptions.ts` |
| `notify_push` | `src/hooks/useSavedFilterSubscriptions.ts` |
| `invoke(` | `src/hooks/useSecurityAlerts.ts` |
| `invoke(` | `src/hooks/useSessions.ts` |
| `invoke(` | `src/hooks/useSituacaoCadastral.ts` |
| `invoke(` | `src/hooks/useSolicitacoesLGPD.ts` |
| `invoke(` | `src/hooks/useSpedContabil.ts` |
| `asaas` | `src/hooks/useVerificacaoIntegracoes.ts` |
| `invoke(` | `src/hooks/bling/client.ts` |
| `invoke(` | `src/hooks/saved-filter-alerts/useEntitySavedFilterAlerts.ts` |
| `notify` | `src/hooks/saved-filter-alerts/useEntitySavedFilterAlerts.ts` |
| `notify_email` | `src/hooks/saved-filter-alerts/useEntitySavedFilterAlerts.ts` |
| `notify_inapp` | `src/hooks/saved-filter-alerts/useEntitySavedFilterAlerts.ts` |
| `notify_push` | `src/hooks/saved-filter-alerts/useEntitySavedFilterAlerts.ts` |
| `invoke(` | `src/lib/correlation-id.ts` |
| `notify` | `src/lib/filterHydrationTelemetry.ts` |
| `asaas` | `src/lib/navigation.ts` |
| `notifyNavStack` | `src/lib/navigation.ts` |
| `notify` | `src/lib/notify.ts` |
| `notify` | `src/lib/toast-confetti.tsx` |
| `asaas` | `src/lib/asaas/estatisticas.ts` |
| `notifyOnActivation` | `src/lib/sefaz-contingency/constants.ts` |
| `notifyOnDeactivation` | `src/lib/sefaz-contingency/constants.ts` |
| `notifyOnActivation` | `src/lib/sefaz-contingency/types.ts` |
| `notifyOnDeactivation` | `src/lib/sefaz-contingency/types.ts` |
| `invoke(` | `src/lib/sso/sandbox-bulk-runner.ts` |
| `asaas` | `src/pages/Asaas.parts.tsx` |
| `asaas` | `src/pages/Asaas.tsx` |
| `asaas` | `src/pages/AsaasQueueHistoryDialog.tsx` |
| `invoke(` | `src/pages/BenchmarkingSetorial.tsx` |
| `asaas` | `src/pages/BoletosHeader.tsx` |
| `asaas` | `src/pages/Configuracoes.tsx` |
| `invoke(` | `src/pages/ContadorReadonly.tsx` |
| `asaas` | `src/pages/ContasPagar.tsx` |
| `asaas` | `src/pages/Integracoes.tsx` |
| `asaas` | `src/pages/PixHub.tsx` |
| `invoke(` | `src/pages/PortalClientePublico.tsx` |
| `asaas` | `src/pages/StatusPage.tsx` |
| `invoke(` | `src/pages/StatusPage.tsx` |
| `invoke(` | `src/pages/auth/CorporateOnboarding.hook.ts` |
| `notify_email` | `src/pages/configuracoes/SinoNotificacoesFiltros.parts.tsx` |
| `notify_inapp` | `src/pages/configuracoes/SinoNotificacoesFiltros.parts.tsx` |
| `notify_push` | `src/pages/configuracoes/SinoNotificacoesFiltros.parts.tsx` |
| `notifyInapp` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx` |
| `notifyPush` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx` |
| `notify_email` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx` |
| `notify_inapp` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx` |
| `notify_push` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx` |
| `asaas` | `src/routes/financeiroRoutes.tsx` |
| `asaas` | `supabase/functions/stress_test.ts` |
| `asaas` | `supabase/functions/_shared/asaas-config.ts` |
| `asaas` | `supabase/functions/_shared/asaas-config_test.ts` |
| `asaas` | `supabase/functions/_shared/asaas-conta_test.ts` |
| `asaas` | `supabase/functions/_shared/compat-harness.ts` |
| `asaas` | `supabase/functions/_shared/comprovante-transferencia.ts` |
| `asaas` | `supabase/functions/_shared/comprovante-transferencia_test.ts` |
| `asaas` | `supabase/functions/_shared/contract-coverage_test.ts` |
| `notify` | `supabase/functions/_shared/contract-coverage_test.ts` |
| `asaas` | `supabase/functions/_shared/contract-exaustivo_test.ts` |
| `notify` | `supabase/functions/_shared/contract-exaustivo_test.ts` |
| `asaas` | `supabase/functions/_shared/contract-schemas_test.ts` |
| `invoke(` | `supabase/functions/_shared/contract_matrix_test.ts` |
| `asaas` | `supabase/functions/_shared/cors.ts` |
| `notify` | `supabase/functions/_shared/create-handler-gate_test.ts` |
| `enqueue(` | `supabase/functions/_shared/edge-observability.ts` |
| `enqueue(` | `supabase/functions/_shared/edge-observability_test.ts` |
| `asaas` | `supabase/functions/_shared/rate-limit.ts` |
| `asaas` | `supabase/functions/_shared/rate-limit_test.ts` |
| `asaas` | `supabase/functions/_shared/resilience.ts` |
| `asaas` | `supabase/functions/_shared/resilience_test.ts` |
| `notify` | `supabase/functions/_shared/sql-write-guard.ts` |
| `asaas` | `supabase/functions/_shared/validation.ts` |
| `asaas` | `supabase/functions/_shared/validation_test.ts` |
| `notify` | `supabase/functions/_shared/zapp-aviso.ts` |
| `notify` | `supabase/functions/_shared/zapp-notify_test.ts` |
| `enqueue(` | `supabase/functions/_shared/sefaz/__mocks__/soap-mock.ts` |
| `asaas` | `supabase/functions/_shared/testing/contract-harness.ts` |
| `invoke(` | `supabase/functions/_shared/testing/contract-harness.ts` |
| `asaas` | `supabase/functions/_shared/testing/contract-harness_test.ts` |
| `invoke(` | `supabase/functions/_shared/testing/contract-harness_test.ts` |
| `asaas` | `supabase/functions/_shared/testing/contracts.fixtures_test.ts` |
| `invoke(` | `supabase/functions/_shared/testing/contracts.fixtures_test.ts` |
| `asaas` | `supabase/functions/_shared/testing/contracts.registry.ts` |
| `notify` | `supabase/functions/_shared/testing/contracts.registry.ts` |
| `asaas` | `supabase/functions/_shared/testing/security_matrix_test.ts` |
| `invoke(` | `supabase/functions/_shared/testing/security_matrix_test.ts` |
| `asaas` | `supabase/functions/asaas-proxy/index.ts` |
| `invoke(` | `supabase/functions/asaas-proxy/index.ts` |
| `asaas` | `supabase/functions/asaas-proxy/test_plan.ts` |
| `asaas` | `supabase/functions/asaas-webhook/compat_test.ts` |
| `asaas` | `supabase/functions/asaas-webhook/index.ts` |
| `asaas` | `supabase/functions/bling-proxy/index.ts` |
| `invoke(` | `supabase/functions/conciliacao-proxy/index_test.ts` |
| `enqueue(` | `supabase/functions/copilot-global/index.ts` |
| `asaas` | `supabase/functions/enviar-alerta-email/html.ts` |
| `asaas` | `supabase/functions/enviar-alerta-email/index.ts` |
| `invoke(` | `supabase/functions/enviar-relatorios-tributarios-agendados/index.ts` |
| `notify_sms` | `supabase/functions/enviar-sms-cobranca/index.ts` |
| `invoke(` | `supabase/functions/executar-analise-preditiva/index.ts` |
| `invoke(` | `supabase/functions/executar-regua-cobranca/index.ts` |
| `invoke(` | `supabase/functions/external-data/validate_contract.ts` |
| `enqueue(` | `supabase/functions/gerar-pacote-evidencias/index.ts` |
| `asaas` | `supabase/functions/gerar-resumo-financeiro-diario/index.ts` |
| `invoke(` | `supabase/functions/gerar-resumo-financeiro-diario/index.ts` |
| `asaas` | `supabase/functions/health/index.ts` |
| `notify` | `supabase/functions/monitor-health/index.ts` |
| `notify` | `supabase/functions/notify-performance-alert/index.ts` |
| `notify` | `supabase/functions/notify-saved-filter/index.ts` |
| `invoke(` | `supabase/functions/processar-fila-cobrancas/index.ts` |
| `notify` | `supabase/functions/registro-operacional/index.ts` |
| `invoke(` | `supabase/functions/sefaz-dfe-dispatcher/index.ts` |
| `asaas` | `supabase/functions/sefaz-manifestar/index.ts` |
| `fcm.` | `supabase/functions/send-push-notification/webpush_test.ts` |
| `asaas` | `supabase/functions/webhook-retry-worker/index.ts` |
| `asaas` | `supabase/functions/webhook-simulator/index.ts` |
| `asaas` | `supabase/functions/whatsapp-webhook/index.ts` |
| `asaas` | `supabase/migrations/20251214170739_b7e0e8b0-39a4-42c5-844e-0a57a5e3916d.sql` |
| `asaas` | `supabase/migrations/20251214203338_8ba6f383-577f-4aaa-93f9-c11cf2ed9f60.sql` |
| `asaas` | `supabase/migrations/20251220014622_3bf7d2d0-fbb2-4814-972b-1a2d7d18b1d4.sql` |
| `asaas` | `supabase/migrations/20251220131549_438366a4-7d67-4db1-b4c1-d1e23032db41.sql` |
| `asaas` | `supabase/migrations/20251231024248_d10755f4-69dc-4236-a95d-6e006762381c.sql` |
| `asaas` | `supabase/migrations/20260315192305_dda7f758-e9e6-4e3a-b719-df70afd40ca4.sql` |
| `asaas` | `supabase/migrations/20260317000749_a5a47522-0909-46d5-bc2e-1ee69a61a744.sql` |
| `asaas` | `supabase/migrations/20260317000817_da859349-1cb7-47b0-bfeb-9778ec6eb75b.sql` |
| `asaas` | `supabase/migrations/20260317124844_96993a1e-2350-4a46-8a81-21125e50deef.sql` |
| `asaas` | `supabase/migrations/20260317125441_706a518a-22f2-405a-8490-9d9a45468eab.sql` |
| `asaas` | `supabase/migrations/20260418144137_f011cbc3-54a2-4dce-ab15-ab21a2398463.sql` |
| `asaas` | `supabase/migrations/20260421123700_26d4bd4b-8ec6-422d-9f6b-0800a6b95659.sql` |
| `notify_inapp` | `supabase/migrations/20260422120756_9ff79b5f-4781-4825-9569-dffd8d06df9f.sql` |
| `notify_push` | `supabase/migrations/20260422120756_9ff79b5f-4781-4825-9569-dffd8d06df9f.sql` |
| `notify_email` | `supabase/migrations/20260423124916_3466a19d-5926-4247-9aae-5e06edfbc1de.sql` |
| `asaas` | `supabase/migrations/20260508172800_ea6782c5-97bc-432e-adbd-5a1ba4e5c949.sql` |
| `asaas` | `supabase/migrations/20260508173615_2c2a2eb6-cf9f-483d-936c-979dd4810862.sql` |
| `asaas` | `supabase/migrations/20260508174109_1869af74-cad5-4c86-91e2-e3ede3924eb7.sql` |
| `asaas` | `supabase/migrations/20260508175709_38aae5b2-0c32-4395-93d2-bd0f85873ebb.sql` |
| `asaas` | `supabase/migrations/20260508180618_16cffdc0-06f0-436d-863d-2191485e652b.sql` |
| `notify` | `supabase/migrations/20260508180618_16cffdc0-06f0-436d-863d-2191485e652b.sql` |
| `asaas` | `supabase/migrations/20260508181512_4b79f7b1-c790-4c0e-b93a-106129f2702d.sql` |
| `asaas` | `supabase/migrations/20260508182118_515e611e-628d-442c-a830-e4ce09f11abb.sql` |
| `asaas` | `supabase/migrations/20260508182405_3517c955-2a46-4e28-9a37-57343cb6d4b3.sql` |
| `asaas` | `supabase/migrations/20260508182508_bf3a308d-06e5-4e06-8871-c04550e6b679.sql` |
| `asaas` | `supabase/migrations/20260508182729_2ec579f3-cc14-484a-8bab-77615672187e.sql` |
| `asaas` | `supabase/migrations/20260508183450_c4ca14b2-f842-41df-947d-52937e50e713.sql` |
| `asaas` | `supabase/migrations/20260508184054_dbb638c7-dded-4511-80ed-35ec7846cf29.sql` |
| `asaas` | `supabase/migrations/20260508184223_493814c4-d44d-4ef5-954f-da399cf47c21.sql` |
| `asaas` | `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql` |
| `asaas` | `supabase/migrations/20260509132829_55841dda-6108-4acd-88b5-07d9eced49ae.sql` |
| `asaas` | `supabase/migrations/20260509163954_a42bcd0a-1b48-423e-be5e-ba67d42a6422.sql` |
| `asaas` | `supabase/migrations/20260518165422_5d19ef90-1069-47a2-9850-897c841223f5.sql` |
| `asaas` | `supabase/migrations/20260518171036_b4a383dd-c765-4933-b464-7ff660b98069.sql` |
| `asaas` | `supabase/migrations/20260518171340_6777b0e0-6572-4932-a1ea-97291a1d31b9.sql` |
| `asaas` | `supabase/migrations/20260518171613_cd715539-b99e-4b37-883d-315ae970ecc7.sql` |
| `asaas` | `supabase/migrations/20260518172812_52b52fb1-15af-4387-aed5-98bf813bea0f.sql` |
| `asaas` | `supabase/migrations/20260518190304_430602f1-8324-46d3-b373-04cac640714d.sql` |
| `asaas` | `supabase/migrations/20260519160203_92103c43-7306-4099-91a3-faaa35d63b52.sql` |
| `asaas` | `supabase/migrations/20260619145930_fd0213c6-5928-4562-8e3e-c0db3d6f24a1.sql` |
| `asaas` | `supabase/migrations/20260712161138_a1de1561-be77-4608-86b5-d719b37a29cd.sql` |
| `notify` | `supabase/migrations/20260712194415_c4e0a8ab-3005-4479-9858-77678c1e8a88.sql` |
| `notify_performance_alert_trigger` | `supabase/migrations/20260712194415_c4e0a8ab-3005-4479-9858-77678c1e8a88.sql` |
| `notify_performance_alert_trigger` | `supabase/migrations/20260712194438_59fca68e-c1d7-46ba-98c1-b84f68d4c48f.sql` |
| `asaas` | `supabase/migrations/20260712215738_9b315482-89ce-40b1-8d45-d8307a89edd9.sql` |
| `notify_bitrix24_task` | `supabase/migrations/20260712223141_stub-alerts-tables.sql` |
| `notify_email` | `supabase/migrations/20260712223141_stub-alerts-tables.sql` |
| `notify_n8n_webhook` | `supabase/migrations/20260712223141_stub-alerts-tables.sql` |
| `notify_slack` | `supabase/migrations/20260712223141_stub-alerts-tables.sql` |
| `notify_sms` | `supabase/migrations/20260712223141_stub-alerts-tables.sql` |
| `notify_whatsapp` | `supabase/migrations/20260712223141_stub-alerts-tables.sql` |
| … +95 linhas — lista completa em `context.json` | |

## N. Regras citadas em comentários do código

| Comentário | Arquivo |
|---|---|
| é foco interno do componente, não o autofocus de página que a regra mira. | `eslint.config.js` |
| Dívida herdada (medida em 2026-12-01 com `eslint . --rule`): | `eslint.config.js` |
| Arquivos gerados ou de configuração — sem limite de tamanho | `eslint.config.js` |
| Ao encostar em qualquer arquivo destes diretórios você DEVE tipar | `eslint.config.js` |
| Revoga sessões do usuário de teste — deve rodar sozinho, após os shards. | `playwright.config.ts` |
| Porta própria: o gate não pode reaproveitar um `vite` já rodando com as | `playwright.financeiro.config.ts` |
| Ativo somente quando SENTRY_AUTH_TOKEN, SENTRY_ORG e SENTRY_PROJECT estão | `vite.config.ts` |
| "Reached heap limit" em CI). | `vitest.config.ts` |
| em memória. Mantemos apenas text/json/lcov para o gate e tooling. | `vitest.config.ts` |
| heap em CI (FATAL ERROR: Reached heap limit) e travando o teardown | `vitest.config.ts` |
| localmente. Usamos apenas o reporter padrão. | `vitest.config.ts` |
| * Regra ESLint: icon-button-needs-label (E-093) | `eslint-rules/icon-button-needs-label.js` |
| tela anuncia apenas "botão", e quem navega por voz não tem como chamá-lo. | `eslint-rules/icon-button-needs-label.js` |
| * Spread de props (`{...props}`) pode trazer o nome — nesse caso a regra não | `eslint-rules/icon-button-needs-label.js` |
| sob `strict` (TS7016) e o teste deixa de provar a forma da regra. | `eslint-rules/index.d.ts` |
| * Regra ESLint: no-date-only-constructor | `eslint-rules/no-date-only-constructor.js` |
| * A regra proíbe `new Date(x)` quando `x` é um identificador ou propriedade | `eslint-rules/no-date-only-constructor.js` |
| * Regra ESLint: no-floating-supabase-write | `eslint-rules/no-floating-supabase-write.js` |
| * A regra obriga uma decisão explícita em cada escrita: | `eslint-rules/no-floating-supabase-write.js` |
| escrita solta, ainda que não tenha `await`. A regra não julga o corpo do | `eslint-rules/no-floating-supabase-write.js` |
| * Regra ESLint: no-literal-query-key (E-049) | `eslint-rules/no-literal-query-key.js` |
| (src/lib/query-keys.ts). A regra recusa `queryKey: [ ... ]` literal — em | `eslint-rules/no-literal-query-key.js` |
| * A adoção é progressiva: eslint.config.js liga a regra como erro na lista de | `eslint-rules/no-literal-query-key.js` |
| * Regra ESLint: no-locale-sem-idioma | `eslint-rules/no-locale-sem-idioma.js` |
| * A regra exige o locale explícito e aponta os helpers de `src/lib/formatters` | `eslint-rules/no-locale-sem-idioma.js` |
| * Regra ESLint: no-raw-white-alpha (E-141) | `eslint-rules/no-raw-white-alpha.js` |
| * Regra ESLint: no-unchecked-supabase-result (E-055) | `eslint-rules/no-unchecked-supabase-result.js` |
| * Regra ESLint: no-unescaped-postgrest-or (E-053) | `eslint-rules/no-unescaped-postgrest-or.js` |
| * Regra ESLint: query-handles-error (E-118) | `eslint-rules/query-handles-error.js` |
| Service Worker mínimo para Web Push (P10) | `public/sw-push.js` |
| * Uma assinatura está silenciada apenas enquanto o prazo não expirou. */ | `src/components/admin/AlertasProativosErros.tsx` |
| Bootstrap: aplica preset padrão somente se URL e localStorage não trazem estado | `src/components/admin/AnomaliasDetectadasPanel.tsx` |
| Persiste termos pesquisados (apenas quando aplicados e não vazios) | `src/components/admin/AnomaliasDetectadasPanel.tsx` |
| Apenas os campos consumidos por este indicador são declarados — o payload | `src/components/admin/FiscalHealthBadge.tsx` |
| usuários sem permissão o componente degrada silenciosamente (não renderiza). | `src/components/admin/FiscalHealthBadge.tsx` |
| Sem permissão ou RPC indisponível: não poluímos o cabeçalho com erro. | `src/components/admin/FiscalHealthBadge.tsx` |
| Revogar permissão tira acesso de todos os usuários do papel: pede | `src/components/admin/GerenciadorPermissoes.tsx` |
| Sonner mostra no máximo 1 ação principal + 1 cancel; aqui ilustramos | `src/components/admin/PreviewAnomaliaToastDrawer.tsx` |
| * Texto do prazo: negativo significa que o silenciamento já venceu. */ | `src/components/admin/SilenciamentosExpirando.tsx` |
| real ("permission denied for table alertas") sumiria atrás de um genérico. | `src/components/admin/VigiaSaudePanel.tsx` |
| * Mensagem de validação do comentário (mínimo de caracteres por ação). */ | `src/components/admin/anomalias-review-queue/helpers.ts` |
| de validação (ex.: comentário curto) nem conflito de concorrência. | `src/components/admin/anomalias-review-queue/retry.ts` |
| * Mensagem do servidor primeiro: as regras de negócio do barramento (somente | `src/components/admin/barramento/barramentoUi.ts` |
| * Aba somente leitura: quem recebeu qual papel via SSO e por quê (auditoria de acesso). */ | `src/components/admin/sso/SSOUserGroupsTab.tsx` |
| Step 3: Validação */} | `src/components/admin/sso/SSOWizardDialog.tsx` |
| * Uma leitura por catálogo (limit 1, ordenada pela carga) mais o último run | `src/components/admin/telemetry/CatalogosTributariosHealthPanel.tsx` |
| O cron municipal roda aos domingos: o prazo de 7 dias não dá margem | `src/components/admin/telemetry/CatalogosTributariosHealthPanel.tsx` |
| para a rodada terminar, então este escopo usa o limite semanal. | `src/components/admin/telemetry/CatalogosTributariosHealthPanel.tsx` |
| (run_integrity_cycle). Sem este painel os alertas ficavam apenas no banco. | `src/components/admin/telemetry/IntegrityAlertsPanel.tsx` |
| Alerta já encerrado é histórico: nunca deve gerar notificação. | `src/components/admin/telemetry/PerformanceAlertsPanel.tsx` |
| Os contadores refletem apenas incidentes abertos — encerrados não pesam no topo. | `src/components/admin/telemetry/PerformanceAlertsPanel.tsx` |
| entregas (public.alerts_sent, somente leitura). As ações exibidas seguem as | `src/components/admin/telemetry/RegrasAlertaPanel.tsx` |
| * { "<tabela>": <linhas removidas> } — apenas chaves numéricas do resultado. */ | `src/components/admin/telemetry/RetentionHistoryPanel.tsx` |
| o que foi purgado por tabela — antes essa informação existia apenas dentro de | `src/components/admin/telemetry/RetentionHistoryPanel.tsx` |
| * Estado do formulário: listas e JSON ficam como texto até a validação. */ | `src/components/admin/telemetry/regras-alerta/regraAlertaModel.ts` |
| Ajuste para prazo desde emissão | `src/components/analytics/BenchmarkingSetorial.tsx` |
| * Compras que fecharam por menos: com menos peças, com desconto de ocorrência, ou os dois. */ | `src/components/aprovacoes/ComprasEncerradasCard.tsx` |
| Desconto que foi retirado deixa a compra pelo valor cheio: não há o que mostrar. | `src/components/aprovacoes/ComprasEncerradasCard.tsx` |
| andam juntas (senao o limite salvo nao faz efeito) e as faixas de outro | `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx` |
| Valor Mínimo */} | `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx` |
| DIALOG: Estorno de Cobrança ASAAS | `src/components/asaas/EstornoDialog.tsx` |
| Juros, Multa, Desconto | `src/components/asaas/NovaCobrancaDialog.tsx` |
| Valor, Vencimento e Parcelas */} | `src/components/asaas/NovaCobrancaDialogVincularContaReceber.tsx` |
| * Busca a recusa de negócio que o asaas-proxy devolve em `motivo`. A mensagem | `src/components/asaas/TransacaoPixDialog.tsx` |
| producao). Sem motivo de negocio o erro virava toast e o dialogo se fechava | `src/components/asaas/TransacaoPixDialog.tsx` |
| Abrir pelo título já escolhido (linha da lista) não pode zerar o que o | `src/components/asaas/TransacaoPixDialog.tsx` |
| Recusa de negócio: a mensagem do servidor já diz o motivo (chave | `src/components/asaas/TransacaoPixDialog.tsx` |
| reconectar) mantém os dados anteriores e não pode derrubar a página | `src/components/auth/EmpresaGuard.tsx` |
| E-056: erro de consulta não pode virar "nenhuma sessão ativa". */} | `src/components/auth/MFASettings.tsx` |
| * HOC de permissão para componentes que só devem montar para quem tem a | `src/components/auth/PermissionGate.hoc.tsx` |
| permissão. Mantido como API pública: `PermissionGate` cobre o caso inline, | `src/components/auth/PermissionGate.hoc.tsx` |
| No permission specified, allow access | `src/components/auth/PermissionGate.tsx` |
| Provedor sem end_session_endpoint — apenas confirmamos sucesso local. | `src/components/auth/SloFailureBanner.tsx` |
| * A versao anterior fabricava os dois a partir de banco + valor + vencimento + | `src/components/boletos/BoletoBarcode.tsx` |
| vencimento FEBRABAN passou de 9999 em fev/2025: qualquer vencimento futuro | `src/components/boletos/BoletoBarcode.tsx` |
| * Mesmo prazo da edge function: aviso 'pendente' recém-gravado pode estar em curso. */ | `src/components/clientes/AnaliseCreditoPanel.tsx` |
| * N-028: sair de um cadastro preenchido não pode ser silencioso. `isDirty` | `src/components/clientes/ClienteForm.tsx` |
| Limite de Crédito */} | `src/components/clientes/ClienteFormFields.tsx` |
| gravar um limite mil vezes menor. | `src/components/clientes/analiseCredito.utils.ts` |
| leitura final evita desconto/data errados que o cliente final enxerga. | `src/components/cobranca/AcordoParcelamentoDialog.tsx` |
| Proposta 1: Desconto à vista | `src/components/cobranca/NegociacaoIA.tsx` |
| estourariam o limite de URI. | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| varios titulos no mesmo vencimento, janelas diferentes podiam | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| Erro de consulta NAO pode virar "nenhum cliente em risco": a tela | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| -- passa do limite de URI do gateway e derruba a previsao inteira | `src/components/cobranca/PrevisaoInadimplencia.tsx` |
| * Editor das etapas da régua de cobrança (dias antes/depois do vencimento + template), | `src/components/cobranca/ReguaEtapasEditor.tsx` |
| Validação do formulário: o rascunho entra no conjunto das demais etapas da régua. | `src/components/cobranca/ReguaEtapasEditor.tsx` |
| (o arquivo bateu no limite de 400 linhas do eslint), e util separado porque | `src/components/cobranca/previsao/risco.ts` |
| * Titulo em atraso: vencido, aberto depois do vencimento, ou recebido depois do | `src/components/cobranca/previsao/risco.ts` |
| vencimento. | `src/components/cobranca/previsao/risco.ts` |
| sem recebimento: aberto apos o vencimento (o historico ja filtra por isso) | `src/components/cobranca/previsao/risco.ts` |
| vez de limite excedido (achado P1 do Codex na PR #404). | `src/components/cobranca/previsao/risco.ts` |
| Sem credito autorizado, qualquer pendencia excede o limite. | `src/components/cobranca/previsao/risco.ts` |
| não pode ser apresentada como falha caso esse enriquecimento falhe. | `src/components/conciliacao/ConciliacaoManualDialog.tsx` |
| * Pendências antigas de conciliação (regra de negócio que estava só no banco, | `src/components/conciliacao/PendenciasConciliacaoCard.tsx` |
| sem porta de entrada): mostra quantas transações passaram do prazo, quantos | `src/components/conciliacao/PendenciasConciliacaoCard.tsx` |
| Permission Status */} | `src/components/configuracoes/NotificacoesConfig.tsx` |
| tempo bloquear e se a regra está ativa. O banco (`avaliar_regras_duplicidade_pagar`) | `src/components/configuracoes/RegrasBloqueioDuplicidadePanel.tsx` |
| + Gate #35 do CI) e não tinha nenhuma tela: a regra que apaga dado do | `src/components/configuracoes/RetencaoDadosPanel.tsx` |
| cliente era invisível. Painel somente de leitura, porque a tabela só tem | `src/components/configuracoes/RetencaoDadosPanel.tsx` |
| * Rótulos compartilhados entre a aba de roteamento e o diálogo da regra. */ | `src/components/configuracoes/regra-roteamento.rotulos.ts` |
| Painel visual de pré-validação cruzada Razão × DRE para SPED ECD/ECF. | `src/components/contabilidade/PreValidacaoSpedPanel.tsx` |
| empresa e ano, mesmo prazo de 7 dias (N-126): rascunho de obrigação antiga | `src/components/contabilidade/useSpedEcdRascunho.ts` |
| O schema `ContabilizarEventoSchema` (supabase/functions/_shared/validation.ts) | `src/components/contabilidade/contabilizacao-automatica/useContabilizacaoMutations.ts` |
| * Detalhe por tributo de um cenário: lê `simulacao_tributos_detalhados`, somente leitura. */ | `src/components/contabilidade/elisao/TributosDetalhadosCenario.tsx` |
| localStorage. Também expõe os handlers de negócio (gerar, copiar hash, baixar | `src/components/contabilidade/sped-ecf-wizard/useSpedEcfWizardState.ts` |
| mexer no form — resposta tardia da conta A não pode pisar na conta B. | `src/components/contas-pagar/ContaPagarForm.tsx` |
| As listas sao normalizadas para o shape minimo nao-nulo que ele consome. | `src/components/contas-pagar/ContaPagarForm.tsx` |
| Delta apenas com dado real do mês anterior (sem simulação decorativa) | `src/components/contas-pagar/ContasPagarKPIs.tsx` |
| Show "Request Approval" button if approval is required but not granted */} | `src/components/contas-pagar/RegistrarPagamentoDialog.tsx` |
| * Liberado por dois substitutos, à espera do prazo para sair. */ | `src/components/contas-pagar/registrar-pagamento/PagamentoApprovalAlert.tsx` |
| * Aprovada antes, mas a soma do dia passou do limite de quem assinou. */ | `src/components/contas-pagar/registrar-pagamento/PagamentoApprovalAlert.tsx` |
| arquivo não pode voltar ao lote — o título dele já saiu das candidatas e | `src/components/contas-receber/BaixaAutomaticaDialog.refs.ts` |
| Valor e vencimento sozinhos não dizem quem pagou: os títulos são | `src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| vencimento — a confiança exibida precisa dizer isso. | `src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| Um lote com créditos de contas diferentes não pode lançar todos no mesmo | `src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| liquidação — o título foi processado e não pode contar como "não | `src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| identidade interna de deduplicação — o alerta mostra apenas a origem da | `src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| A divergência não pode ficar registrada em lugar nenhum: a tela de | `src/components/contas-receber/BaixaAutomaticaDialog.tsx` |
| mexer no form — resposta tardia da conta A não pode pisar na conta B. | `src/components/contas-receber/ContaReceberForm.tsx` |
| bloqueado no Safari (ativação transitória expira no fetch assíncrono). | `src/components/contas-receber/DrawerAnexosTab.tsx` |
| Juros/Multa Calculator for overdue */} | `src/components/contas-receber/DrawerDetailsTab.tsx` |
| Nulo apenas se a linha vier sem empresa (RLS nunca deixa passar), e nesse | `src/components/contas-receber/EnviarCobrancaDialog.tsx` |
| Calculadora de Juros/Multa para títulos vencidos */} | `src/components/contas-receber/RegistrarRecebimentoDialog.tsx` |
| apenas `webhooks_log` -- os webhooks que CHEGARAM. Resultado: uma cobranca do | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| "permission denied for table webhook_dlq") atras do texto genérico. Mesmo | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| Paginacao por `range`, nao por `limit` crescente: o PostgREST corta a | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| resposta em 1.000 linhas, entao aumentar o limite nunca traria a falha | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| Reprocessar reentrega um evento real (cobranca, baixa, estorno), entao | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| Falha de reprocessamento nao pode sumir: alem do toast, o motivo fica na | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| * Falha de leitura NAO pode virar "nenhuma falha": era justamente esse | `src/components/contas-receber/WebhookDlqPanel.tsx` |
| * Enter dentro do campo não pode submeter o formulário da entidade que hospeda o bloco. */ | `src/components/custom-fields/CamposPersonalizados.tsx` |
| Delta do recebido: último mês vs anterior (apenas com base real > 0) | `src/components/dashboard-receber/ReceberKpis.tsx` |
| A derivação é apenas uma sugestão: o usuário pode sobrescrever ambos manualmente. | `src/components/empresas/EmpresaForm.tsx` |
| Ensure required fields are present | `src/components/empresas/EmpresaForm.tsx` |
| cobre apenas Terceiros). Só aplica quando o usuário editou o CNAE agora. | `src/components/empresas/EmpresaForm.tsx` |
| (useWhatsAppIA.ts:37-62) apenas INSERE em `whatsapp_conversas` com | `src/components/financeiro/cobranca/WhatsAppHistoryIA.tsx` |
| Saldo Mínimo */} | `src/components/fluxo-caixa/ResumosCenarios.tsx` |
| A semente entra na simulação (não apenas como gatilho de recálculo): | `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx` |
| Reabrir o diálogo não deve mostrar o que foi digitado na tentativa anterior. | `src/components/fornecedores/ChavePixFornecedorDialogs.tsx` |
| * N-028: sair de um cadastro preenchido não pode ser silencioso. `isDirty` | `src/components/fornecedores/FornecedorForm.tsx` |
| *Regra:** ${d.regra}`); | `src/components/insights-ia/anomalia/ExportarEvidenciasButton.tsx` |
| * Teto do próprio contrato da função (`limit: z.number().max(500)`). */ | `src/components/integracoes/WebhookReplayPanel.tsx` |
| Checar só `instanceof Error` esconderia o motivo real (ex.: "permission | `src/components/integracoes/WebhookReplayPanel.tsx` |
| e invalidaria os dois `useMemo` abaixo (regra react-hooks/exhaustive-deps). | `src/components/integracoes/WebhookReplayPanel.tsx` |
| Renderiza somente quando explicitamente solicitado para evitar contaminar a UI do app. | `src/components/layout/VisualCorrectionOverlay.tsx` |
| * When true, parent container must apply perspective */ | `src/components/layout/transitions/types.ts` |
| do header de 56px. As classes `sm` (28px) ficavam abaixo do mínimo e são | `src/components/navigation/BackButton.tsx` |
| Apenas [role="dialog"]: alertdialogs ficam fora de propósito — exigem | `src/components/navigation/ModalHistoryManager.tsx` |
| sentinela não pode remover o marcador do dialog de baixo. | `src/components/navigation/ModalHistoryManager.tsx` |
| dele não pode ser reinterpretado como nova tentativa de sair. | `src/components/navigation/UnsavedGuardProvider.tsx` |
| saída não pode mais ser confundido com nova tentativa de sair. | `src/components/navigation/UnsavedGuardProvider.tsx` |
| (mínimo 15 caracteres)</Label> | `src/components/nfe/InutilizacaoNFe.tsx` |
| outras despesas, menos desconto, ICMS, FCP e (em 2026) PIS/COFINS. | `src/components/nfe/NovaNFeForm.tsx` |
| * O par CST + cClassTrib e uma decisao fiscal (padrao do produto, regra por NCM | `src/components/nfe/NovaNFeForm.tsx` |
| So o padrao herdado do SKU anterior sai de cena, e a regra por NCM | `src/components/nfe/NovaNFeForm.tsx` |
| * Achados da pré-validação IBS/CBS do contexto atual (etapa 54 do plano RT/RFB). */ | `src/components/nfe/NovaNFeForm.tsx` |
| Must be rendered inside QueryClientProvider and AuthProvider. | `src/components/providers/DataPrefetcher.tsx` |
| aproveitável ou é apenas informativo (ano de teste de 2026). | `src/components/reforma-tributaria/ImportacaoXMLPanel.tsx` |
| a mensagem de cada regra para o usuário conferir com o contador. | `src/components/reforma-tributaria/ImportacaoXMLPanel.tsx` |
| A validação só roda na gravação: na prévia a ausência de alertas não | `src/components/reforma-tributaria/ImportacaoXMLPanel.tsx` |
| CBS/IBS compensável não entra, então a % não pode incluir esses valores. | `src/components/reforma-tributaria/ResultadoTributos.tsx` |
| Achado 9 do ADR-003: alíquota antiga assumida pelo motor não pode passar em silêncio */} | `src/components/reforma-tributaria/ResultadoTributos.tsx` |
| Desabilitado enquanto o documento não tem 14 caracteres; o hook já avisa erro e rate limit. | `src/components/shared/BotaoBuscarCnpj.tsx` |
| * Apenas colunas visíveis (já filtradas pelo chamador) */ | `src/components/shared/ViewExportButton.tsx` |
| o nominal: a convenção líquida é a regra do projeto e este arquivo era | `src/components/tesouraria/ProjectedCashFlowChart.tsx` |
| Preview, validação e UPSERT em lote | `src/components/tributario/CsvImportDialog.tsx` |
| curta. Nenhuma regra de conformidade é reimplementada aqui — o componente é | `src/components/tributario/dashboard/ConformidadeTendenciaWidget.tsx` |
| Falha de leitura não deve alarmar como se fosse divergência fiscal: | `src/components/tributario/dashboard/SaudeCatalogosBadge.tsx` |
| Function; as variantes antigas sao aceitas SOMENTE na leitura, para nao | `src/components/tributario/dashboard/nf-ocr/nfOcr.utils.ts` |
| (mesma regra de `sync_regime_tributario_empresa`), senão o trigger não propaga o regime. | `src/components/tributario/regime-tributario/regimeTributario.helpers.ts` |
| * Apenas os ajustes de severidade crítica que motivaram o bloqueio. */ | `src/components/tributario/simulacao/ConfirmarSalvamentoAjustesDialog.tsx` |
| Aplicável apenas ao Lucro Real (Lei 9.430/96 — opção irretratável no ano). | `src/components/tributario/simulacao/PeriodicidadeComparativoCard.tsx` |
| Período de Vencimento */} | `src/components/ui/advanced-filters.tsx` |
| INPUT WITH VALIDATION | `src/components/ui/input.tsx` |
| Confetti color palette (hex required by canvas-confetti library) | `src/components/ui/micro-interactions.helpers.ts` |
| * O mínimo de um resultado do TanStack Query que o boundary lê | `src/components/ui/query-boundary.tsx` |
| Ferramenta interna de QA visual (captura/diff de tela, roadmap de validação); | `src/components/ui/ux-validator.tsx` |
| nunca deve aparecer para o usuário final em produção. | `src/components/ui/ux-validator.tsx` |
| mudou: eles só reagem a estes eventos, disparados historicamente apenas pelo | `src/contexts/EmpresaScopeContext.tsx` |
| leem `currentEmpresaId`. Use `ids` apenas para escolher alvos de ação | `src/contexts/useEmpresaScope.ts` |
| não pode depender da identidade de `user`. Entre o commit que grava o | `src/hooks/AuthProvider.tsx` |
| - Severidades: somente valores conhecidos. Lista vazia só é aceita se o | `src/hooks/anomaliaPreferencesValidation.ts` |
| * True quando o evento deve gerar notificação. */ | `src/hooks/savedFilterDedup.ts` |
| * Decide se um evento de realtime deve gerar notificação para uma assinatura. | `src/hooks/savedFilterDedup.ts` |
| Defesa de permissão: rejeita silenciosamente se a assinatura não for do | `src/hooks/savedFilterDedup.ts` |
| Distingue ausência (null/undefined/NaN) de 0 — apenas o primeiro caso | `src/hooks/savedFilterDedup.ts` |
| recebe o default; 0 é valor explícito que deve ser clampado para o | `src/hooks/savedFilterDedup.ts` |
| mínimo permitido (1), espelhando o trigger do banco. | `src/hooks/savedFilterDedup.ts` |
| * Decide se o cliente deve despachar agora os itens acumulados de uma | `src/hooks/savedFilterDispatchSchedule.ts` |
| 1. Garantir que apenas papéis pertencentes ao enum global da aplicação | `src/hooks/savedFiltersValidation.ts` |
| tinha como saber se o problema era permissão, dado faltando ou concorrência. | `src/hooks/useAcordosParcelamento.helpers.ts` |
| o vencimento e todas as parcelas saíam um dia antes. | `src/hooks/useAcordosParcelamento.ts` |
| era apenas logado, de modo que a régua seguia cobrando o cliente. | `src/hooks/useAcordosParcelamento.ts` |
| desconto ele fica menor que o título, e é isso mesmo que entrou. | `src/hooks/useAcordosParcelamento.ts` |
| Zero linhas acima pode ser o certo (conta já paga). O que não pode é sobrar | `src/hooks/useAcordosParcelamento.ts` |
| Função utilitária para gerar alertas automáticos baseados em regras de negócio | `src/hooks/useAlertas.ts` |
| Buscar contas a pagar próximas do vencimento | `src/hooks/useAlertas.ts` |
| dias sem conciliar. A regra vive em `gerar_alertas_pendencias_conciliacao` | `src/hooks/useAlertasPendenciaConciliacao.ts` |
| * Roda a regra agora; a própria função deduplica em 7 dias por transação. */ | `src/hooks/useAlertasPendenciaConciliacao.ts` |
| Apenas alertas de alta prioridade ou ruptura | `src/hooks/useAlertasPreditivos.ts` |
| 0.02, 0); // 2% de desconto estimado | `src/hooks/useAlertasPreditivos.ts` |
| * Só vem em `decidir`: `false` = aprovado sem conseguir gravar o limite. */ | `src/hooks/useAnalisesCredito.ts` |
| Aprovado com limite que nenhum cadastro pôde receber: a decisão vale, | `src/hooks/useAnalisesCredito.ts` |
| não pode esconder o botão depois que o servidor já aceita o reenvio. | `src/hooks/useAnalisesCredito.ts` |
| Validação client-side espelha o trigger Postgres + regras de UX. | `src/hooks/useAnomaliaPreferences.ts` |
| limite salvo nao faz efeito; | `src/hooks/useAprovacoes.ts` |
| limite fica gravado, o erro aparece, e a nova | `src/hooks/useAprovacoes.ts` |
| // Entao em vez de adivinhar, a gravacao RECUSA o que nao pode virar o | `src/hooks/useAprovacoes.ts` |
| limite efetivo, e diz qual faixa esta no caminho. Nao perde dado, nao | `src/hooks/useAprovacoes.ts` |
| Subir o limite ACIMA de outra faixa ativa nao muda o limite efetivo. | `src/hooks/useAprovacoes.ts` |
| * O PostgREST devolve no máximo 1000 linhas por request. Um mês com mais de | `src/hooks/useApuracoesTributarias.ts` |
| 2026: resultado é apenas informativo (art. 348 LC 214/2025 dispensa recolhimento) | `src/hooks/useApuracoesTributarias.ts` |
| Validação IP/Geo agora é feita 100% no servidor pela edge function | `src/hooks/useAuthValidation.ts` |
| recusado por RLS antes do login (`permission denied`): as policies só | `src/hooks/useAuthValidation.ts` |
| Só `authenticated` executa a limpeza; se o RPC faltar, o login não pode falhar por isso. | `src/hooks/useAuthValidation.ts` |
| * IP/país da última validação no servidor (para registrar o dispositivo logo após o login). */ | `src/hooks/useAuthValidation.ts` |
| Channel name must be unique per (mount, accountId) so we don't | `src/hooks/useBankAccounts.ts` |
| * Traduz violações de constraint do Postgres em mensagem de negócio. */ | `src/hooks/useBenchmarksSetoriais.ts` |
| * Traduz violações de constraint do Postgres em mensagem de negócio. */ | `src/hooks/useBeneficiosFiscais.ts` |
| If less than limit returned, we've reached the last page | `src/hooks/useBlingNFe.ts` |
| gravação roda em segundo plano e falhar aqui não pode desfazer o | `src/hooks/useBlingNFe.ts` |
| * Aceita somente uma resposta que permita pagar o boleto de fato. Não é uma | `src/hooks/useBoletos.helpers.ts` |
| validação de dígitos bancários: essa responsabilidade é do emissor, que | `src/hooks/useBoletos.helpers.ts` |
| `invalidarContaReceber` cobre apenas as leituras por conta. | `src/hooks/useBoletos.ts` |
| VAL-GAP-04: proxy não lança em 400/422 (negócio ASAAS) — sem esta | `src/hooks/useBoletos.ts` |
| validação o boleto nasceria sem vínculo ASAAS silenciosamente. | `src/hooks/useBoletos.ts` |
| * Tabelas de negócio: apagar de vez significa reescrever o histórico de | `src/hooks/useBulkActions.ts` |
| passar `tableName` para ligar apagamento em lote de dado de negocio. | `src/hooks/useBulkActions.ts` |
| nao pode apagar em massa (FIN-16): fica sem acao destrutiva, mas mantem | `src/hooks/useBulkActions.ts` |
| FIN-16: so tabela de negocio chega aqui, e apenas arquivando. | `src/hooks/useBulkActions.ts` |
| para apagar dado de negocio sem volta. | `src/hooks/useBulkActions.ts` |
| * @default false — deve ser true apenas com resposta SEFAZ homologada real */ | `src/hooks/useCancelamentoNFe.ts` |
| Leitura vazia significa "nao consegui carregar" e nao pode apagar um | `src/hooks/useCatalogoCclasstrib.ts` |
| catalogo ou da norma). Quando o vencimento chega com a aba aberta, a consulta | `src/hooks/useCatalogoCclasstrib.ts` |
| prazo, custo de implantação e impacto da Reforma de cada estratégia. | `src/hooks/useCatalogoEstrategiasElisao.ts` |
| Somente valores já validados pelo overlay chegam aqui. | `src/hooks/useCatalogosFiscais.ts` |
| ISS: somente registros dentro do piso/teto da LC 116 chegam ao motor. | `src/hooks/useCatalogosFiscais.ts` |
| IPI: o catálogo `ncms` sobrepõe a TIPI embarcada após validação de | `src/hooks/useCatalogosFiscais.ts` |
| Soft delete - apenas desativa | `src/hooks/useCentrosCusto.ts` |
| * As regras de negócio moram no banco e NÃO são reimplementadas aqui — a UI só | `src/hooks/useChavesPixFornecedor.ts` |
| * Mínimo que o banco aceita em `video_validacao_ref`. */ | `src/hooks/useChavesPixFornecedor.ts` |
| * Mensagem de negócio para cada `ERRCODE`/mensagem que as duas funções levantam. | `src/hooks/useChavesPixFornecedor.ts` |
| * Catálogo de CNAEs (somente leitura). | `src/hooks/useCnaes.ts` |
| * Responde só do cache: não chama o provedor nem consome rate limit. */ | `src/hooks/useCnpjaLookup.ts` |
| Tentar extrair detalhe (rate limit etc.) do contexto da resposta | `src/hooks/useCnpjaLookup.ts` |
| Filtrar as que foram pagas após o vencimento | `src/hooks/useCobrancas.ts` |
| Sem permissão a RLS não devolve erro, só nenhuma linha: `maybeSingle` pega esse caso. | `src/hooks/useCobrancas.ts` |
| o ranking são feitos pelo motor puro `compararConformidade`, mantendo a regra | `src/hooks/useComparativoConformidade.ts` |
| de negócio fora da camada de dados. | `src/hooks/useComparativoConformidade.ts` |
| @param limitePorEmpresa nº máximo de competências consideradas por empresa | `src/hooks/useComparativoConformidade.ts` |
| Respeita o limite por empresa mesmo com volumes desiguais entre elas. | `src/hooks/useComparativoConformidade.ts` |
| `contas_receber.transacao_conciliada_id` — nada disso precisa (nem deve) | `src/hooks/useConciliacao.ts` |
| o limite de tamanho do projeto (max-lines). | `src/hooks/useConciliacaoIgnorarActions.ts` |
| confirmação; a mutação em si roda apenas em `confirmarIgnorar`/ | `src/hooks/useConciliacaoIgnorarActions.ts` |
| Validação de Saldo e Auditoria (Melhorado) | `src/hooks/useConciliacaoPage.ts` |
| positivo visual; o operador deve abrir a conciliação de cada item. | `src/hooks/useConciliacaoPage.ts` |
| `null` é uma remoção explícita e deve limpar a seleção local anterior. | `src/hooks/useConciliacaoPageState.ts` |
| trocar de conta deve mostrar o estado de carregamento, não a lista da | `src/hooks/useConciliacaoPageState.ts` |
| Hook: validação de conformidade fiscal | `src/hooks/useConformidadeFiscal.ts` |
| Recebe pontos já calculados pelo motor determinístico — nenhuma regra de | `src/hooks/useConformidadeSnapshots.ts` |
| negócio é reimplementada aqui. | `src/hooks/useConformidadeSnapshots.ts` |
| * Invoca a edge function de consulta tributária. Erros de rede/validação são | `src/hooks/useConsultaTributaria.ts` |
| * Campos que a regra de alçada lê. */ | `src/hooks/useContasPagarLogic.calculos.ts` |
| * Regra de alçada da tela (getApprovalStatus do hook). Fica aqui, pura, para a | `src/hooks/useContasPagarLogic.calculos.ts` |
| ação em massa decidir pela MESMA regra da lista em vez de uma cópia. | `src/hooks/useContasPagarLogic.calculos.ts` |
| e isso não pode apagar o ?page= da URL. Só troca real volta à página 1. | `src/hooks/useContasPagarLogic.ts` |
| e isso não pode apagar o ?page= da URL. Só troca real volta à página 1. | `src/hooks/useContasReceberLogic.ts` |
| Aplicar desconto (#12) | `src/hooks/useContasReceberLogic.ts` |
| recebido/pago (só estorno para parcial) e 'cancelado' é terminal. Pular | `src/hooks/useContasReceberLogic.ts` |
| destacado, mas o crédito é apenas informativo. | `src/hooks/useCreditosTributarios.ts` |
| Inadimplência já materializada: título em aberto com vencimento no passado. | `src/hooks/useDadosAlertasPreditivos.ts` |
| janela e atraso acumulado (vencimento até o limite, sem piso). | `src/hooks/useDadosAlertasPreditivos.ts` |
| * Debounce um valor - atualiza apenas após o delay | `src/hooks/useDebounce.ts` |
| * Throttle uma função - executa no máximo uma vez por intervalo | `src/hooks/useDebounce.ts` |
| * Hook para input numérico com validação debounced | `src/hooks/useDebounce.ts` |
| Permite apenas números, vírgula e ponto | `src/hooks/useDebounce.ts` |
| Lançamento cancelado é versão substituída (estorno/ajuste de | `src/hooks/useDemonstrativosContabeis.ts` |
| * Etapa T — Leitura do log de envios do digest (somente admin, via RLS). | `src/hooks/useDigestEnviosLog.ts` |
| calculado no cliente porque o filtro é apenas de exibição — a RLS já garante | `src/hooks/useDigestEnviosLog.ts` |
| e grava apenas a própria. O hook faz upsert por `user_id`, o que torna a | `src/hooks/useDigestPreferences.ts` |
| Soft delete - apenas desativa | `src/hooks/useEmpresas.ts` |
| * Trilha `public.security_audit_logs` (somente leitura). SELECT é restrito a | `src/hooks/useEventosSeguranca.ts` |
| * yyyy-MM-dd (input type="date"); vazio = sem limite */ | `src/hooks/useEventosSeguranca.ts` |
| * Nome de quem mudou; nulo na regra inicial, gravada pelo sistema. */ | `src/hooks/useExigenciaFornecedor.ts` |
| * Regra "pagar exige fornecedor cadastrado": chave do bloqueio, dispensas e histórico. */ | `src/hooks/useExigenciaFornecedor.ts` |
| ${projectId}.supabase.co/functions/v1/external-data?tabela=clientes&limit=20`; | `src/hooks/useExpertContext.ts` |
| 'pendente' apenas. | `src/hooks/useExpertContext.ts` |
| Real-time subscription for billing rule failures | `src/hooks/useFinancialAlerts.tsx` |
| Antes: `.limit(500)` fixo — além de truncar silenciosamente resultados | `src/hooks/useFinancialOperations.ts` |
| declara essa regra para o próprio projeto. | `src/hooks/useFluxoCaixa.ts` |
| pendente, inclusive vencimento de anos à frente. As linhas de | `src/hooks/useFluxoCaixa.ts` |
| hoje): só o limite superior deixaria passar título vencido com | `src/hooks/useFluxoCaixa.ts` |
| vencimento no passado, e os dois números da mesma tela divergiriam. | `src/hooks/useFluxoCaixa.ts` |
| E-118: falha em qualquer das duas consultas (a tela não pode projetar com saldo 0). | `src/hooks/useFluxoCaixaPage.ts` |
| `horas_restantes` é negativo quando o prazo já venceu. | `src/hooks/useFrontendErrorLogs.ts` |
| * Mínimo aceito pelo servidor (zod `.min(10)`) — validado antes do request. */ | `src/hooks/useGerarEvidenciasStream.ts` |
| por 10 minutos, então o snapshot não deve prometer mais que isso. | `src/hooks/useGerarEvidenciasStream.ts` |
| permissão, ou registro removido). Avisa e limpa o param. | `src/hooks/useHighlightFromUrl.ts` |
| Limite de isenção do adicional de IRPJ por mês | `src/hooks/useIRPJCSLL.ts` |
| … +982 linhas — lista completa em `context.json` | |
