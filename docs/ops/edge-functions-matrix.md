# Matriz de Edge Functions

Gerada a partir de `supabase/config.toml` e `supabase/functions/`.

- **Total de funções:** 123
- **`verify_jwt = true` (rejeitam anônimo):** 55
- **`verify_jwt = false` (webhooks/cron públicos):** 68
- **Sem entrada no `config.toml`:** 0

O smoke não-mutante é o `scripts/edge-deploy/smoke-functions.mjs` (preflight CORS + 401 anônimo
apenas nas `verify_jwt=true`; webhooks e crons públicos nunca recebem requisição de negócio).

| Função | verify_jwt | Risco de exposição |
|---|---|---|
| `aceitar-convite` | true | gateway exige JWT |
| `analise-fluxo-ia` | false | público: autenticar por assinatura/segredo no corpo |
| `analise-preditiva` | true | gateway exige JWT |
| `analyze-document` | false | público: autenticar por assinatura/segredo no corpo |
| `api-keys-manage` | false | público: autenticar por assinatura/segredo no corpo |
| `asaas-proxy` | false | público: autenticar por assinatura/segredo no corpo |
| `asaas-webhook` | false | público: autenticar por assinatura/segredo no corpo |
| `benchmarking-setorial` | false | público: autenticar por assinatura/segredo no corpo |
| `bitrix24-sync` | true | gateway exige JWT |
| `bitrix24-webhook` | false | público: autenticar por assinatura/segredo no corpo |
| `bling-proxy` | false | público: autenticar por assinatura/segredo no corpo |
| `bling-webhook` | false | público: autenticar por assinatura/segredo no corpo |
| `calcular-health-score-operacional` | true | gateway exige JWT |
| `calcular-slo-metrics-diario` | false | público: autenticar por assinatura/segredo no corpo |
| `calculo-iva` | true | gateway exige JWT |
| `categorizar-despesa` | false | público: autenticar por assinatura/segredo no corpo |
| `ci-security-gate-log` | false | público: autenticar por assinatura/segredo no corpo |
| `cnpja-lookup` | false | público: autenticar por assinatura/segredo no corpo |
| `comparar-benchmark-setorial` | true | gateway exige JWT |
| `compare-schemas` | false | público: autenticar por assinatura/segredo no corpo |
| `conciliacao-ia` | true | gateway exige JWT |
| `conciliacao-proxy` | true | gateway exige JWT |
| `consulta-tributaria` | true | gateway exige JWT |
| `contabilizar-evento` | true | gateway exige JWT |
| `convidar-contador` | true | gateway exige JWT |
| `convidar-usuario` | false | público: autenticar por assinatura/segredo no corpo |
| `copilot-global` | true | gateway exige JWT |
| `copilot-tributario` | true | gateway exige JWT |
| `credito-analise` | false | público: autenticar por assinatura/segredo no corpo |
| `credito-solicitacao` | false | público: autenticar por assinatura/segredo no corpo |
| `decidir-regime` | false | público: autenticar por assinatura/segredo no corpo |
| `detectar-anomalias-financeiras` | true | gateway exige JWT |
| `digest-silenciamentos-erro` | false | público: autenticar por assinatura/segredo no corpo |
| `enviar-alerta-email` | false | público: autenticar por assinatura/segredo no corpo |
| `enviar-bitrix24-tributario` | false | público: autenticar por assinatura/segredo no corpo |
| `enviar-convite-organizacao` | true | gateway exige JWT |
| `enviar-digest-conformidade` | true | gateway exige JWT |
| `enviar-relatorios-tributarios-agendados` | false | público: autenticar por assinatura/segredo no corpo |
| `enviar-sms-cobranca` | false | público: autenticar por assinatura/segredo no corpo |
| `eventos-despachante` | false | público: autenticar por assinatura/segredo no corpo |
| `eventos-inbox` | false | público: autenticar por assinatura/segredo no corpo |
| `executar-analise-preditiva` | false | público: autenticar por assinatura/segredo no corpo |
| `executar-fechamento-tributario` | true | gateway exige JWT |
| `executar-regua-cobranca` | false | público: autenticar por assinatura/segredo no corpo |
| `executar-relatorios` | false | público: autenticar por assinatura/segredo no corpo |
| `expert-agent` | false | público: autenticar por assinatura/segredo no corpo |
| `exportar-sped-contribuicoes` | true | gateway exige JWT |
| `external-data` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-acoes-recomendadas` | true | gateway exige JWT |
| `gerar-alertas` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-alertas-dispatcher` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-alertas-tributarios` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-dre-tributaria` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-heatmap-tributario` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-pacote-evidencias` | true | gateway exige JWT |
| `gerar-pdf-tributario` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-relatorio-anual` | false | público: autenticar por assinatura/segredo no corpo |
| `gerar-resumo-executivo-semanal` | true | gateway exige JWT |
| `gerar-resumo-financeiro-diario` | true | gateway exige JWT |
| `gerar-snapshots-conformidade` | true | gateway exige JWT |
| `gerar-sped-ecd` | true | gateway exige JWT |
| `gerar-sped-ecf` | true | gateway exige JWT |
| `get-mapbox-token` | true | gateway exige JWT |
| `get-vapid-key` | false | público: autenticar por assinatura/segredo no corpo |
| `guardar-xml-nfe-autorizada` | false | público: autenticar por assinatura/segredo no corpo |
| `health` | false | público: autenticar por assinatura/segredo no corpo |
| `insights-relatorio` | false | público: autenticar por assinatura/segredo no corpo |
| `log-sped-bitrix24` | true | gateway exige JWT |
| `mcp-query` | false | público: autenticar por assinatura/segredo no corpo |
| `mfa-sessoes` | true | gateway exige JWT |
| `monitor-health` | false | público: autenticar por assinatura/segredo no corpo |
| `monitorar-erros-frontend` | false | público: autenticar por assinatura/segredo no corpo |
| `n8n-callback` | false | público: autenticar por assinatura/segredo no corpo |
| `n8n-dispatch` | true | gateway exige JWT |
| `nfe-upload-certificado` | true | gateway exige JWT |
| `nfe-vinculo-proxy` | true | gateway exige JWT |
| `notify-performance-alert` | false | público: autenticar por assinatura/segredo no corpo |
| `notify-saved-filter` | true | gateway exige JWT |
| `observabilidade-banco` | true | gateway exige JWT |
| `open-finance` | true | gateway exige JWT |
| `overlay-rejeicoes-auditoria` | true | gateway exige JWT |
| `prever-carga-tributaria` | false | público: autenticar por assinatura/segredo no corpo |
| `processar-fila-cobrancas` | true | gateway exige JWT |
| `processar-nf-ocr` | true | gateway exige JWT |
| `processar-solicitacao-lgpd` | true | gateway exige JWT |
| `projecao-reforma` | true | gateway exige JWT |
| `receber-venda-aprovada` | false | público: autenticar por assinatura/segredo no corpo |
| `relatorio-diario-anomalias` | true | gateway exige JWT |
| `reprocessar-creditos-ibscbs` | false | público: autenticar por assinatura/segredo no corpo |
| `scim-server` | false | público: autenticar por assinatura/segredo no corpo |
| `sefaz-dfe-dispatcher` | false | público: autenticar por assinatura/segredo no corpo |
| `sefaz-dfe-puxar` | false | público: autenticar por assinatura/segredo no corpo |
| `sefaz-manifestar` | true | gateway exige JWT |
| `send-device-alert` | false | público: autenticar por assinatura/segredo no corpo |
| `send-push-notification` | false | público: autenticar por assinatura/segredo no corpo |
| `simular-presumido` | true | gateway exige JWT |
| `simular-real` | true | gateway exige JWT |
| `simular-simples` | true | gateway exige JWT |
| `sincronizar-anomalia-bitrix24` | true | gateway exige JWT |
| `sincronizar-espelho-fontes` | false | público: autenticar por assinatura/segredo no corpo |
| `sso-callback` | false | público: autenticar por assinatura/segredo no corpo |
| `sso-generate-metadata` | true | gateway exige JWT |
| `sso-initiate` | false | público: autenticar por assinatura/segredo no corpo |
| `sso-logout` | false | público: autenticar por assinatura/segredo no corpo |
| `sso-test-login` | true | gateway exige JWT |
| `sso-validate-config` | true | gateway exige JWT |
| `sync-aliquota-referencia` | false | público: autenticar por assinatura/segredo no corpo |
| `sync-catalogo-cclasstrib` | false | público: autenticar por assinatura/segredo no corpo |
| `sync-catalogo-ncm-nbs` | false | público: autenticar por assinatura/segredo no corpo |
| `sync-fundamentacao-legal` | false | público: autenticar por assinatura/segredo no corpo |
| `sync-profile-to-bitrix` | true | gateway exige JWT |
| `upload-anexo` | true | gateway exige JWT |
| `validar-token-contador` | false | público: autenticar por assinatura/segredo no corpo |
| `validate-ip-geo` | false | público: autenticar por assinatura/segredo no corpo |
| `verificar-conformidade-fiscal` | true | gateway exige JWT |
| `webauthn-autenticacao` | true | gateway exige JWT |
| `webauthn-registro` | true | gateway exige JWT |
| `webhook-replay` | false | público: autenticar por assinatura/segredo no corpo |
| `webhook-retry-worker` | false | público: autenticar por assinatura/segredo no corpo |
| `webhook-simulator` | true | gateway exige JWT |
| `whatsapp-ai-analyzer` | true | gateway exige JWT |
| `whatsapp-ia-proativo` | false | público: autenticar por assinatura/segredo no corpo |
| `whatsapp-webhook` | false | público: autenticar por assinatura/segredo no corpo |
