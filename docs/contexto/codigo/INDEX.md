# Contexto do projeto para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Publicado pelo workflow .github/workflows/contexto.yml em docs/contexto/codigo/ da branch gerada `contexto`. Índice único em docs/contexto/00-INDEX.md. Ler: git fetch origin contexto && git show origin/contexto:docs/contexto/00-INDEX.md Gere local com `node scripts/ai-context/gerar.mjs`. Commit-base: `66a7c12134bc328054bc33801aaf8845f43d6691` (2027-01-02T07:39:17-03:00).

## Como usar (leia antes de planejar ou executar qualquer tarefa)
1. **Tela/rota/menu** → `rotas.json` (url/vista/menu → arquivo → hooks → tabelas → edges; `rotas_http_backend` para APIs) e `modulos.json` (módulo inteiro + dependências entre módulos).
2. **Hook/serviço/lógica** → `hooks.json`, `logica.json` (quem usa, o que toca, se tem teste).
3. **Edge function / serverless** → `edge-functions.json` (verify_jwt, tabelas, env, quem chama, órfãs).
4. **Banco** → `banco.json` (colunas, RLS, policies, índices, FKs, triggers, cron jobs, buckets, drift migration×types, uso no código) — visão do código; para o banco vivo use o MCP.
5. **Antes de criar arquivo** → `convencoes.json` (onde ficam as coisas, nomenclatura, alias), `componentes.json` (nomes duplicados, órfãos), `grafo.json` (hubs, ciclos de import) e `grafo-graphify.json` (grafo por AST: comunidades, símbolos mais chamados, comunidade de cada arquivo).
6. **CI/scripts/deploy/env/integrações/permissões/flags** → `ferramentas.json` e `scripts.json`.
7. **Antes de abrir PR** → `testes.json` (o que tem e não tem teste, onde os testes ficam), `baseline.json` (alertas, TODOs, hotspots, últimos commits).
Os JSONs são grandes: filtre com `grep`/`jq` pelo caminho/arquivo/tabela da sua tarefa; não carregue tudo.

## Stack
- linguagens: TypeScript (3527), SQL (1516), Markdown (284), JSON (118), JavaScript (109), Python (47), YAML (32), Shell (30)
- linguagem_principal: TypeScript
- framework: React
- backend_http: n/d
- bundler: Vite
- roteador: react-router
- banco: Supabase
- testes: vitest, playwright
- ui: tailwind, radix/shadcn
- estado: react-query
- gerenciador_pacotes: bun
- node: >=22.12.0
- python: n/d
- deploy: vercel
- monorepo: n/d
- pastas_fonte: src

## Números
| item | qtd |
|---|---|
| arquivos_total | 5733 |
| arquivos_codigo | 3680 |
| linhas_codigo | 613988 |
| rotas | 138 |
| rotas_http_backend | 25 |
| vistas_por_id | 0 |
| itens_menu | 31 |
| modulos | 144 |
| componentes | 1118 |
| hooks | 368 |
| edge_functions | 127 |
| tabelas | 399 |
| migrations | 1337 |
| cron_jobs | 42 |
| testes | 1173 |
| workflows | 25 |
| scripts | 140 |
| docs_md | 284 |

## Onde ficam as coisas
- telas: src/pages (135)
- componentes: src/components (886), src/pages (225), src/contexts (2)
- hooks: src/hooks (328), src/components (28), src/pages (6)
- servicos_logica: src/lib (355), scripts/graphify (7), src/integrations (3)
- testes: co-localizado (__tests__) (772), outro (170), co-localizado (*.test) (132)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/integrity (23), scripts/ci (22), scripts/security (21)
- docs: docs (65), (raiz) (22), .github (2)
- nomenclatura: {"componentes":"PascalCase (92%)","hooks":"use + PascalCase","servicos":"kebab-case (52%)","edge_functions":"kebab-case (98%)","tabelas":"snake_case (82%)"}
- instruções para agentes no repo: .claude/CLAUDE.md, .github/copilot-instructions.md, AGENTS.md, CLAUDE.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas/rotas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components/admin | 0 | 0 | 133 | 140 | 14 | 77 |
| components/analytics | 0 | 0 | 6 | 14 | 0 | 14 |
| components/aprovacoes | 0 | 0 | 14 | 37 | 0 | 15 |
| components/asaas | 0 | 0 | 28 | 20 | 3 | 20 |
| components/audit | 0 | 0 | 10 | 3 | 0 | 3 |
| components/auth | 0 | 0 | 15 | 17 | 6 | 9 |
| components/bi | 0 | 0 | 6 | 7 | 0 | 5 |
| components/bling | 0 | 0 | 14 | 45 | 2 | 22 |
| components/boletos | 0 | 0 | 5 | 9 | 0 | 9 |
| components/clientes | 0 | 0 | 10 | 42 | 3 | 19 |
| components/cobranca | 0 | 0 | 25 | 58 | 3 | 31 |
| components/compliance | 0 | 0 | 17 | 9 | 1 | 9 |
| components/conciliacao | 0 | 0 | 33 | 50 | 3 | 33 |
| components/configuracoes | 0 | 0 | 15 | 36 | 2 | 14 |
| components/contabilidade | 0 | 0 | 111 | 58 | 5 | 36 |
| components/contas-bancarias | 0 | 0 | 6 | 33 | 1 | 21 |
| components/contas-pagar | 0 | 0 | 23 | 65 | 4 | 29 |
| components/contas-receber | 0 | 0 | 40 | 50 | 4 | 32 |
| components/dashboard | 0 | 0 | 28 | 101 | 9 | 47 |
| components/demonstrativos | 0 | 0 | 9 | 27 | 1 | 17 |
| components/empresas | 0 | 0 | 9 | 25 | 0 | 14 |
| components/expert | 0 | 0 | 7 | 13 | 2 | 13 |
| components/fluxo-caixa | 0 | 0 | 12 | 13 | 1 | 13 |
| components/fornecedores | 0 | 0 | 9 | 39 | 2 | 18 |
| components/insights-ia | 0 | 0 | 15 | 14 | 3 | 11 |
| components/integracoes | 0 | 0 | 7 | 2 | 3 | 6 |
| components/layout | 0 | 0 | 29 | 39 | 0 | 14 |
| components/navigation | 0 | 0 | 6 | 8 | 0 | 4 |
| components/nfe | 0 | 0 | 33 | 35 | 4 | 31 |
| components/reforma-tributaria | 0 | 0 | 73 | 39 | 1 | 35 |
| components/relatorios | 0 | 0 | 22 | 31 | 4 | 18 |
| components/security | 0 | 0 | 11 | 18 | 2 | 13 |
| components/shared | 0 | 0 | 20 | 6 | 1 | 6 |
| components/tesouraria | 0 | 0 | 6 | 24 | 1 | 17 |
| components/tributario | 0 | 0 | 79 | 71 | 13 | 52 |
| components/ui | 0 | 0 | 94 | 18 | 0 | 5 |
| hooks | 0 | 0 | 312 | 626 | 63 | 241 |
| hooks/bling | 0 | 0 | 11 | 40 | 2 | 9 |
| hooks/financial | 0 | 0 | 15 | 38 | 1 | 18 |
| lib | 0 | 0 | 103 | 17 | 5 | 14 |
| lib/brazilian-validators | 0 | 0 | 9 | 0 | 0 | 0 |
| lib/contabil | 0 | 0 | 6 | 0 | 0 | 0 |
| lib/export-contabil | 0 | 0 | 8 | 0 | 0 | 0 |
| lib/financeiro | 0 | 0 | 6 | 0 | 0 | 2 |
| lib/ofx-parser | 0 | 0 | 6 | 0 | 0 | 0 |
| lib/pdf-generator | 0 | 0 | 5 | 0 | 0 | 0 |
| lib/reforma-tributaria | 0 | 0 | 10 | 0 | 0 | 0 |
| lib/sefaz-contingency | 0 | 0 | 6 | 0 | 0 | 0 |
| lib/sefaz-simulator | 0 | 0 | 6 | 0 | 0 | 0 |
| lib/transaction-matcher | 0 | 0 | 6 | 0 | 0 | 0 |
| lib/tributario | 0 | 0 | 139 | 1 | 0 | 14 |
| pages | 11 | 67 | 113 | 495 | 54 | 215 |
| pages/admin | 0 | 17 | 26 | 170 | 18 | 89 |
| pages/auth | 0 | 1 | 2 | 5 | 1 | 2 |
| pages/bloqueios-duplicidade | 0 | 0 | 10 | 3 | 0 | 4 |
| pages/clientes | 0 | 3 | 6 | 28 | 1 | 16 |
| pages/configuracoes | 0 | 4 | 14 | 6 | 0 | 7 |
| pages/dev | 0 | 1 | 1 | 2 | 0 | 0 |
| pages/organizacoes | 0 | 2 | 3 | 16 | 2 | 8 |
| pages/tributario | 0 | 43 | 98 | 128 | 21 | 75 |
| routes | 0 | 0 | 17 | 654 | 74 | 260 |
| types/reforma-tributaria | 0 | 0 | 13 | 0 | 0 | 0 |

## Rotas (url → arquivo)
- `/` [tela] → src/pages/Index.tsx (protegida)
- `/__especimes` [tela] → src/pages/dev/Especimes.tsx
- `/*` [tela] → src/pages/NotFound.tsx
- `/admin/alcada-pagamento` [tela] → src/pages/admin/AlcadaPagamentoAdmin.tsx (protegida)
- `/admin/api` [tela] → src/pages/admin/ApiManagement.tsx (protegida)
- `/admin/auditoria-ia` [tela] → src/pages/admin/AuditoriaIA.tsx (protegida)
- `/admin/barramento` [tela] → src/pages/admin/AdminBarramento.tsx (protegida)
- `/admin/bloat-monitor` [tela] → src/pages/admin/AdminBloatMonitor.tsx (protegida)
- `/admin/campos-customizados` [tela] → src/pages/admin/CustomFieldsAdmin.tsx (protegida)
- `/admin/compliance` [tela] → src/pages/admin/ComplianceAuditoria.tsx (protegida)
- `/admin/edge-health` [tela] → src/pages/AdminEdgeHealth.tsx (protegida)
- `/admin/erros-frontend` [tela] → src/pages/admin/AdminErrosFrontend.tsx (protegida)
- `/admin/filtros-compartilhados` [tela] → src/pages/admin/SharedFiltersAdmin.tsx (protegida)
- `/admin/insights-ia` [tela] → src/pages/admin/InsightsIA.tsx (protegida)
- `/admin/insights-ia/anomalia/:id` [tela] → src/pages/admin/AnomaliaDetalhe.tsx (protegida)
- `/admin/scim-audit` [tela] → src/pages/admin/ScimAudit.tsx (protegida)
- `/admin/sre` [tela] → src/pages/admin/SRECommandCenter.tsx (protegida)
- `/admin/sso` [tela] → src/pages/admin/SSOAdmin.tsx (protegida)
- `/admin/sso-events` [tela] → src/pages/admin/SsoEvents.tsx (protegida)
- `/admin/sso-jit-events` [tela] → src/pages/admin/SSOJitEvents.tsx (protegida)
- `/admin/system-health` [tela] → src/pages/AdminSystemHealth.tsx (protegida)
- `/admin/telemetria` [tela] → src/pages/AdminTelemetria.tsx (protegida)
- `/alertas` [tela] → src/pages/Alertas.tsx (protegida)
- `/aprovacoes` [tela] → src/pages/Aprovacoes.tsx (protegida)
- `/asaas` [tela] → src/pages/Asaas.tsx (protegida)
- `/assinatura-digital` [tela] → src/pages/AssinaturaDigital.tsx (protegida)
- `/audit-logs` [tela] → src/pages/AuditLogs.tsx (protegida)
- `/audit-sso-profile-sync` [tela] → src/pages/admin/AuditSsoProfileSync.tsx (protegida)
- `/auth` [tela] → src/pages/Auth.tsx
- `/auth/corporate` [tela] → src/pages/auth/CorporateOnboarding.tsx
- `/benchmarking` [tela] → src/pages/BenchmarkingSetorial.tsx (protegida)
- `/bi` [tela] → src/pages/BI.tsx (protegida)
- `/bling` [tela] → src/pages/Bling.tsx (protegida)
- `/boletos` [tela] → src/pages/Boletos.tsx (protegida)
- `/categorias` [tela] → src/pages/Categorias.tsx (protegida)
- `/centro-custos` [tela] → src/pages/CentroCustos.tsx (protegida)
- `/clientes` [tela] → src/pages/Clientes.tsx (protegida)
- `/clientes/analise-credito` [tela] → src/pages/clientes/AnaliseCredito.tsx (protegida)
- `/clientes/portal-tokens` [tela] → src/pages/clientes/PortalTokens.tsx (protegida)
- `/clientes/scoring` [tela] → src/pages/clientes/ScoringClientes.tsx (protegida)
- `/cobrancas` [tela] → src/pages/Cobrancas.tsx (protegida)
- `/compras` [tela] → src/pages/Compras.tsx (protegida)
- `/comprovante-ocr` [tela] → src/pages/ComprovanteOCR.tsx (protegida)
- `/conciliacao` [tela] → src/pages/Conciliacao.tsx (protegida)
- `/configuracoes` [tela] → src/pages/Configuracoes.tsx (protegida)
- `/configuracoes/filtros-salvos` [tela] → src/pages/configuracoes/FiltrosSalvos.tsx (protegida)
- `/configuracoes/notificacoes/historico` [tela] → src/pages/configuracoes/HistoricoNotificacoes.tsx (protegida)
- `/configuracoes/notificacoes/sino` [tela] → src/pages/configuracoes/SinoNotificacoesFiltros.tsx (protegida)
- `/configuracoes/preferencias` [tela] → src/pages/configuracoes/MinhasPreferencias.tsx (protegida)
- `/configuracoes/privacidade` [tela] → src/pages/CentroPrivacidadeLGPD.tsx (protegida)
- `/contabilidade` [tela] → src/pages/Contabilidade.tsx (protegida)
- `/contador/:token` [tela] → src/pages/ContadorReadonly.tsx
- `/contas-bancarias` [tela] → src/pages/ContasBancarias.tsx (protegida)
- `/contas-pagar` [tela] → src/pages/ContasPagar.tsx (protegida)
- `/contas-pagar/bloqueios` [tela] → src/pages/BloqueiosDuplicidade.tsx (protegida)
- `/contas-receber` [tela] → src/pages/ContasReceber.tsx (protegida)
- `/contratos` [tela] → src/pages/Contratos.tsx (protegida)
- `/convite/:token` [tela] → src/pages/organizacoes/AceitarConvite.tsx
- `/dashboard` [tela] → src/pages/Index.tsx (protegida)
- `/dashboard-empresa` [tela] → src/pages/DashboardEmpresa.tsx (protegida)
- `/dashboard-receber` [tela] → src/pages/DashboardReceber.tsx (protegida)
- `/demonstrativos` [tela] → src/pages/Demonstrativos.tsx (protegida)
- `/design-system-debug` [tela] → src/pages/design-system-debug.tsx
- `/devolucoes-sinal` [tela] → src/pages/DevolucoesSinal.tsx (protegida)
- `/empresas` [tela] → src/pages/Empresas.tsx (protegida)
- `/expert` [tela] → src/pages/Expert.tsx (protegida)
- `/financeiro` [tela] → src/pages/Financeiro.tsx (protegida)
- `/fluxo-caixa` [tela] → src/pages/FluxoCaixa.tsx (protegida)
- `/fornecedores` [tela] → src/pages/Fornecedores.tsx (protegida)
- `/integracoes` [tela] → src/pages/Integracoes.tsx (protegida)
- `/inteligencia` [tela] → src/pages/InteligenciaOperacional.tsx (protegida)
- `/metas` [tela] → src/pages/MetasFinanceiras.tsx (protegida)
- `/meu-perfil` [tela] → src/pages/MeuPerfil.tsx (protegida)
- `/movimentacoes` [tela] → src/pages/Movimentacoes.tsx (protegida)
- `/notas-fiscais` [tela] → src/pages/NotasFiscais.tsx (protegida)
- `/orcamento-evento` [tela] → src/pages/OrcamentoEvento.tsx (protegida)
- `/orcamentos` [tela] → src/pages/Orcamentos.tsx (protegida)
- `/organizacoes` [tela] → src/pages/organizacoes/Organizacoes.tsx (protegida)
- `/pagamentos-recorrentes` [tela] → src/pages/PagamentosRecorrentes.tsx (protegida)
- `/pix-hub` [tela] → src/pages/PixHub.tsx (protegida)
- `/portal/:token` [tela] → src/pages/PortalClientePublico.tsx
- `/reforma-tributaria` [tela] → src/pages/ReformaTributaria.tsx (protegida)
- `/reforma-tributaria/:tab` [tela] → src/pages/ReformaTributaria.tsx (protegida)
- `/registro-operacional` [tela] → src/pages/RegistroOperacional.tsx (protegida)
- `/relatorios` [tela] → src/pages/Relatorios.tsx (protegida)
- `/reset-password` [tela] → src/pages/ResetPassword.tsx
- `/seguranca` [tela] → src/pages/Seguranca.tsx (protegida)
- `/simulador-antecipacao` [tela] → src/pages/SimuladorAntecipacao.tsx (protegida)
- `/status` [tela] → src/pages/StatusPage.tsx (protegida)
- `/style-guide` [tela] → src/pages/StyleGuide.tsx (protegida)
- `/tarefas` [tela] → src/pages/Tarefas.tsx (protegida)
- `/tesouraria` [tela] → src/pages/Tesouraria.tsx (protegida)
- `/theme-diagnostics` [tela] → src/pages/ThemeDiagnostics.tsx
- `/tributario` [tela] → src/pages/tributario/DashboardTributario.tsx (protegida)
- `/tributario/arquitetura` [tela] → src/pages/tributario/ArquiteturaModular.tsx (protegida)
- `/tributario/auditoria` [tela] → src/pages/tributario/AuditoriaCompliance.tsx (protegida)
- `/tributario/auditoria-overlay` [tela] → src/pages/tributario/AuditoriaOverlay.tsx (protegida)
- `/tributario/calculadora` [tela] → src/pages/tributario/CalculadoraTributaria.tsx (protegida)
- `/tributario/calculo-iva` [tela] → src/pages/tributario/CalculoIva.tsx (protegida)
- `/tributario/cashback` [tela] → src/pages/tributario/CashbackSimulador.tsx (protegida)
- `/tributario/catalogos-fiscais` [tela] → src/pages/tributario/CatalogosFiscais.tsx (protegida)
- `/tributario/certificados-digitais` [tela] → src/pages/tributario/CertificadosDigitais.tsx (protegida)
- `/tributario/comparativo` [tela] → src/pages/tributario/ComparativoRegimes.tsx (protegida)
- `/tributario/comparativo-conformidade` [tela] → src/pages/tributario/ComparativoConformidade.tsx (protegida)
- `/tributario/conciliacao` [tela] → src/pages/tributario/ConciliacaoTributaria.tsx (protegida)
- `/tributario/consulta-rapida` [tela] → src/pages/tributario/ConsultaRapidaFiscal.tsx (protegida)
- `/tributario/darf` [tela] → src/pages/tributario/DarfConsolidado.tsx (protegida)
- `/tributario/dashboard` [tela] → src/pages/tributario/DashboardTributario.tsx (protegida)
- `/tributario/fechamento-mensal` [tela] → src/pages/tributario/FechamentoMensal.tsx (protegida)
- `/tributario/folha-encargos` [tela] → src/pages/tributario/FolhaEncargos.tsx (protegida)
- `/tributario/glossario` [tela] → src/pages/tributario/GlossarioTributario.tsx (protegida)
- `/tributario/historico-financeiro` [tela] → src/pages/tributario/HistoricoFinanceiro.tsx (protegida)
- `/tributario/historico-simulacoes` [tela] → src/pages/tributario/HistoricoSimulacoesRegime.tsx (protegida)
- `/tributario/icms-st` [tela] → src/pages/tributario/IcmsStDifal.tsx (protegida)
- `/tributario/importacao-xml` [tela] → src/pages/tributario/ImportacaoXML.tsx (protegida)
- `/tributario/incentivos` [tela] → src/pages/tributario/IncentivosFiscais.tsx (protegida)
- `/tributario/ipi-iss` [tela] → src/pages/tributario/IpiIss.tsx (protegida)
- `/tributario/irpj-csll` [tela] → src/pages/tributario/IrpjCsllLucroReal.tsx (protegida)
- `/tributario/monofasico` [tela] → src/pages/tributario/Monofasico.tsx (protegida)
- `/tributario/nfe-recebidas` [tela] → src/pages/tributario/NfeRecebidas.tsx (protegida)
- `/tributario/obrigacoes` [tela] → src/pages/tributario/ObrigacoesAcessorias.tsx (protegida)
- `/tributario/observabilidade-digest` [tela] → src/pages/tributario/ObservabilidadeDigest.tsx (protegida)
- `/tributario/onboarding` [tela] → src/pages/tributario/OnboardingTributario.tsx (protegida)
- `/tributario/oportunidades-elisao` [tela] → src/pages/tributario/OportunidadesElisao.tsx (protegida)
- `/tributario/per-dcomp` [tela] → src/pages/tributario/PerDcomp.tsx (protegida)
- `/tributario/pf-vinculada` [tela] → src/pages/tributario/PfVinculada.tsx (protegida)
- `/tributario/pis-cofins` [tela] → src/pages/tributario/PisCofinsCreditos.tsx (protegida)
- `/tributario/preferencias-digest` [tela] → src/pages/tributario/PreferenciasDigest.tsx (protegida)
- `/tributario/projecao-reforma` [tela] → src/pages/tributario/ProjecaoReforma.tsx (protegida)
- `/tributario/recomendacao` [tela] → src/pages/tributario/RecomendacaoExecutiva.tsx (protegida)
- `/tributario/relatorios-contabeis` [tela] → src/pages/tributario/RelatoriosContabeis.tsx (protegida)
- `/tributario/retencoes` [tela] → src/pages/tributario/RetencoesFonte.tsx (protegida)
- `/tributario/sefaz-observabilidade` [tela] → src/pages/tributario/SefazObservabilidade.tsx (protegida)
- `/tributario/simulacao-regimes` [tela] → src/pages/tributario/SimulacaoRegimes.tsx (protegida)
- `/tributario/sped` [tela] → src/pages/tributario/SpedExport.tsx (protegida)
- `/tributario/split-payment` [tela] → src/pages/tributario/SplitPayment.tsx (protegida)
- `/usuarios` [tela] → src/pages/Usuarios.tsx (protegida)
- `/vendedores` [tela] → src/pages/Vendedores.tsx (protegida)

## Rotas HTTP de backend
- `GET /{t}` → scripts/ai-context/cenarios.mjs
- `GET /a` → scripts/ai-context/cenarios.mjs
- `GET /a` → scripts/ai-context/cenarios.mjs
- `POST /b` → scripts/ai-context/cenarios.mjs
- `POST /b` → scripts/ai-context/cenarios.mjs
- `DELETE /c` → scripts/ai-context/cenarios.mjs
- `PUT /d` → scripts/ai-context/cenarios.mjs
- `GET /items` → scripts/ai-context/gerar.unit.mjs
- `GET /u` → scripts/ai-context/cenarios.mjs
- `GET /users` → scripts/ai-context/cenarios.mjs
- `POST /users/:id` → scripts/ai-context/cenarios.mjs
- `GET /x` → scripts/ai-context/cenarios.mjs
- `DJANGO prod` → scripts/data/test_data_migrate_pg_scenarios.py
- `DJANGO prod` → scripts/data/test_data_migrate_pg_scenarios.py
- `DJANGO prod` → scripts/data/test_data_migrate_pg_scenarios.py
- `DJANGO prod` → scripts/data/test_data_migrate_pg_scenarios.py
- `DJANGO prod` → scripts/data/test_data_migrate_pg_scenarios.py
- `DJANGO prod` → scripts/data/test_data_migrate_pg_scenarios.py
- `DJANGO stg` → scripts/data/test_data_migrate_pg_scenarios.py
- `DJANGO stg` → scripts/healthcheck/test_healthcheck_scenarios.py
- `DJANGO stg` → scripts/integrity/test_integrity_pg_scenarios.py
- `DJANGO stg` → scripts/integrity/test_integrity_pg_scenarios.py
- `DJANGO stg` → scripts/integrity/test_integrity_pg_scenarios.py
- `DJANGO stg` → scripts/integrity/test_integrity_pg_scenarios.py
- `DJANGO stg` → scripts/integrity/test_integrity_pg_scenarios.py

## Vistas por id (menu/ViewRouter → arquivo)
- (nenhum)

## Edge functions
- `aceitar-convite` — tabelas: convites, organizacao_membros, organizacoes; chamada por 1 arquivo(s) do front
- `analise-fluxo-ia` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `analise-preditiva` — tabelas: clientes, contas_bancarias, contas_pagar, contas_receber, transacoes_bancarias; chamada por 1 arquivo(s) do front
- `analyze-document` (verify_jwt=false) — tabelas: -; chamada por 2 arquivo(s) do front
- `api-keys-manage` (verify_jwt=false) — tabelas: api_keys, user_empresas; chamada por 1 arquivo(s) do front
- `asaas-proxy` (verify_jwt=false) — tabelas: asaas_audit_trail, asaas_config, asaas_credit_risk_analysis, asaas_customers, asaas_payment_links, asaas_payments, asaas_reconciliation_suggestions, asaas_sync_queue, asaas_transfers, clientes, contas_receber, empresas, user_empresas, user_roles; chamada por 4 arquivo(s) do front
- `asaas-webhook` (verify_jwt=false) — tabelas: asaas_audit_trail, asaas_customers, asaas_payments, asaas_transfers, contas_receber, empresas; chamada por 0 arquivo(s) do front
- `benchmarking-setorial` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `bitrix24-webhook` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `bling-proxy` (verify_jwt=false) — tabelas: bling_tokens, user_roles; chamada por 2 arquivo(s) do front
- `bling-webhook` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `calcular-health-score-operacional` — tabelas: alertas, apuracoes_tributarias, contas_bancarias, contas_receber, empresas, solicitacoes_lgpd, transacoes_bancarias, user_empresas; chamada por 1 arquivo(s) do front, por SQL/cron
- `calcular-slo-metrics-diario` (verify_jwt=false) — tabelas: slo_metrics_diarias, vw_edge_health; chamada por 0 arquivo(s) do front, por SQL/cron
- `calculo-iva` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `categorizar-despesa` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `ci-security-gate-log` (verify_jwt=false) — tabelas: ci_security_gate_events; chamada por 0 arquivo(s) do front
- `cnpja-lookup` (verify_jwt=false) — tabelas: cnpja_cache; chamada por 2 arquivo(s) do front
- `comparar-benchmark-setorial` — tabelas: benchmarks_setoriais, empresas, faturamento_mensal, user_empresas; chamada por 1 arquivo(s) do front
- `compare-schemas` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `conciliacao-ia` — tabelas: -; chamada por 1 arquivo(s) do front
- `conciliacao-proxy` — tabelas: -; chamada por 1 arquivo(s) do front
- `consulta-tributaria` — tabelas: aliquotas_interestaduais, aliquotas_internas_uf, aliquotas_iss_municipal, beneficios_fiscais, cnaes, ncms, protocolos_st_ncms, protocolos_st_ufs; chamada por 1 arquivo(s) do front
- `contabilizar-evento` — tabelas: eventos_contabilizacao_log, lancamentos_contabeis, partidas_contabeis, regras_contabilizacao_automatica, user_empresas, user_roles; chamada por 1 arquivo(s) do front
- `convidar-contador` — tabelas: convites_contador, user_empresas; chamada por 1 arquivo(s) do front
- `convidar-usuario` (verify_jwt=false) — tabelas: profiles, user_roles; chamada por 1 arquivo(s) do front
- `copilot-global` — tabelas: acoes_recomendadas, alertas, contas_bancarias, contas_pagar, contas_receber, health_scores_operacionais, user_roles; chamada por 1 arquivo(s) do front
- `copilot-tributario` — tabelas: empresas, user_roles; chamada por 1 arquivo(s) do front
- `credito-analise` (verify_jwt=false) — tabelas: acesso_usuario, analises_credito, analises_credito_historico, clientes, user_empresas; chamada por 0 arquivo(s) do front
- `credito-solicitacao` (verify_jwt=false) — tabelas: analises_credito, clientes; chamada por 0 arquivo(s) do front
- `decidir-regime` (verify_jwt=false) — tabelas: empresas, faturamento_mensal, folha_pagamento, regime_decision_cache, tax_audit_trail; chamada por 1 arquivo(s) do front
- `detectar-anomalias-financeiras` — tabelas: anomalia_detection_runs, anomalias_detectadas, contas_pagar, empresas, movimentacoes, regime_decision_cache, transacoes_bancarias; chamada por 2 arquivo(s) do front, por SQL/cron
- `digest-silenciamentos-erro` (verify_jwt=false) — tabelas: profiles, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `entrar` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `enviar-alerta-email` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `enviar-convite-organizacao` — tabelas: convites, organizacao_membros, organizacoes; chamada por 1 arquivo(s) do front
- `enviar-digest-conformidade` — tabelas: alertas_tributarios, digest_envios_log, empresas, integration_secrets, profiles, user_digest_preferences, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `enviar-relatorios-tributarios-agendados` (verify_jwt=false) — tabelas: empresas, relatorios_tributarios_agendados; chamada por 0 arquivo(s) do front, por SQL/cron
- `enviar-sms-cobranca` (verify_jwt=false) — tabelas: clientes, contas_receber, execucoes_cobranca; chamada por 1 arquivo(s) do front
- `eventos-despachante` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `eventos-inbox` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front, por SQL/cron
- `executar-analise-preditiva` (verify_jwt=false) — tabelas: alertas_preditivos, clientes, contas_bancarias, contas_pagar, contas_receber, empresas, historico_analises_preditivas, historico_score_saude, metas_financeiras, recomendacoes_metas_ia, transacoes_bancarias, user_empresas; chamada por 0 arquivo(s) do front
- `executar-fechamento-tributario` — tabelas: apuracoes_tributarias, contas_bancarias, darfs, empresas, fechamentos_tributarios, regime_decision_cache, sped_contabil_arquivos, transacoes_bancarias, user_roles, verificacoes_conformidade; chamada por 1 arquivo(s) do front
- `executar-regua-cobranca` (verify_jwt=false) — tabelas: contas_receber, execucoes_regua_cobranca, regua_cobranca, templates_cobranca; chamada por 0 arquivo(s) do front, por SQL/cron
- `executar-relatorios` (verify_jwt=false) — tabelas: contas_bancarias, contas_pagar, contas_receber, historico_relatorios, relatorios_agendados, user_empresas; chamada por 1 arquivo(s) do front
- `expert-agent` (verify_jwt=false) — tabelas: -; chamada por 2 arquivo(s) do front
- `exportar-sped-contribuicoes` — tabelas: apuracoes_tributarias, empresas, user_empresas, user_roles; chamada por 1 arquivo(s) do front
- `external-data` (verify_jwt=false) — tabelas: companies, query_telemetry, user_empresas, user_roles; chamada por 2 arquivo(s) do front
- `gerar-acoes-recomendadas` — tabelas: acoes_recomendadas, alertas_tributarios, anomalias_detectadas, apuracoes_tributarias, empresas, health_scores_operacionais, solicitacoes_lgpd; chamada por 1 arquivo(s) do front, por SQL/cron
- `gerar-alertas` (verify_jwt=false) — tabelas: alertas, contas_pagar, contas_receber, metas_financeiras; chamada por 0 arquivo(s) do front, por SQL/cron
- `gerar-alertas-dispatcher` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `gerar-alertas-tributarios` (verify_jwt=false) — tabelas: alertas_tributarios, apuracoes_tributarias, benchmarks_setoriais, edge_function_logs, empresas, faturamento_mensal, folha_pagamento, movimentacoes, notas_fiscais; chamada por 0 arquivo(s) do front, por SQL/cron
- `gerar-dre-tributaria` (verify_jwt=false) — tabelas: empresas, faturamento_mensal, user_empresas, vw_dre_mensal; chamada por 1 arquivo(s) do front
- `gerar-heatmap-tributario` (verify_jwt=false) — tabelas: apuracoes_irpj_csll, apuracoes_tributarias, faturamento_mensal, user_empresas; chamada por 1 arquivo(s) do front
- `gerar-pacote-evidencias` — tabelas: evidencias_pacotes, user_empresas, user_roles; chamada por 2 arquivo(s) do front
- `gerar-pdf-tributario` (verify_jwt=false) — tabelas: apuracoes_tributarias, empresas, user_empresas; chamada por 1 arquivo(s) do front
- `gerar-relatorio-anual` (verify_jwt=false) — tabelas: alertas_tributarios, empresas, user_empresas, vw_tributario_dashboard; chamada por 1 arquivo(s) do front
- `gerar-resumo-executivo-semanal` — tabelas: alertas_tributarios, contas_pagar, contas_receber, empresas, relatorios_tributarios_agendados, resumos_executivos_semanais; chamada por 2 arquivo(s) do front, por SQL/cron
- `gerar-resumo-financeiro-diario` — tabelas: asaas_config, asaas_payments, asaas_sync_queue, empresas; chamada por 1 arquivo(s) do front
- `gerar-snapshots-conformidade` — tabelas: alertas_tributarios, conformidade_snapshots, empresas, entregas_obrigacoes, integration_secrets; chamada por 0 arquivo(s) do front, por SQL/cron
- `gerar-sped-ecd` — tabelas: empresas, lancamentos_contabeis, plano_contas, sped_contabil_arquivos, user_empresas, user_roles; chamada por 1 arquivo(s) do front
- `gerar-sped-ecf` — tabelas: empresas, lancamentos_contabeis, plano_contas, sped_contabil_arquivos, user_empresas, user_roles; chamada por 1 arquivo(s) do front
- `get-mapbox-token` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `get-vapid-key` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `guardar-xml-nfe-autorizada` (verify_jwt=false) — tabelas: empresas; chamada por 1 arquivo(s) do front
- `health` (verify_jwt=false) — tabelas: asaas_config; chamada por 1 arquivo(s) do front
- `indicadores-360` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `insights-relatorio` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `mcp-query` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `mfa-sessoes` — tabelas: mfa_sessions; chamada por 1 arquivo(s) do front
- `monitor-health` (verify_jwt=false) — tabelas: alertas, cron_job_logs, profiles, webhooks_log; chamada por 0 arquivo(s) do front, por SQL/cron
- `monitorar-erros-frontend` (verify_jwt=false) — tabelas: profiles, user_roles; chamada por 0 arquivo(s) do front
- `n8n-callback` (verify_jwt=false) — tabelas: empresas; chamada por 0 arquivo(s) do front
- `n8n-dispatch` — tabelas: n8n_dispatch_logs, n8n_workflow_configs; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `nfe-upload-certificado` — tabelas: sefaz_dfe_cursor; chamada por 1 arquivo(s) do front
- `nfe-vinculo-proxy` — tabelas: -; chamada por 1 arquivo(s) do front
- `notify-performance-alert` (verify_jwt=false) — tabelas: performance_alerts; chamada por 0 arquivo(s) do front, por SQL/cron
- `notify-saved-filter` — tabelas: notification_history; chamada por 1 arquivo(s) do front
- `observabilidade-banco` — tabelas: index_usage_snapshots, indices_uso_excecoes, pg_stat_statements_baseline; chamada por 1 arquivo(s) do front
- `open-finance` — tabelas: contas_bancarias, open_finance_consents, transacoes_bancarias; chamada por 1 arquivo(s) do front
- `overlay-rejeicoes-auditoria` — tabelas: overlay_rejeicoes_auditoria; chamada por 1 arquivo(s) do front
- `perfil-sincronizar` — tabelas: audit_logs, profiles; chamada por 1 arquivo(s) do front
- `portal-cliente` (verify_jwt=false) — tabelas: clientes, contas_receber, portal_cliente_acessos, portal_cliente_tokens; chamada por 1 arquivo(s) do front
- `prever-carga-tributaria` (verify_jwt=false) — tabelas: faturamento_mensal, user_empresas; chamada por 1 arquivo(s) do front
- `processar-fila-cobrancas` — tabelas: execucoes_cobranca, fila_cobrancas; chamada por 1 arquivo(s) do front
- `processar-nf-ocr` — tabelas: notas_fiscais_ocr; chamada por 1 arquivo(s) do front
- `processar-solicitacao-lgpd` — tabelas: alertas, audit_logs, auditoria_tributaria, profiles, solicitacoes_lgpd; chamada por 1 arquivo(s) do front
- `projecao-reforma` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `receber-venda-aprovada` (verify_jwt=false) — tabelas: clientes, contas_receber, vendas_recebidas; chamada por 0 arquivo(s) do front
- `registro-operacional` — tabelas: audit_logs, registro_operacional, registro_operacional_eventos, user_empresas; chamada por 5 arquivo(s) do front
- `relatorio-diario-anomalias` — tabelas: anomalias_detectadas, profiles, user_roles; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `reprocessar-creditos-ibscbs` (verify_jwt=false) — tabelas: nfe_recebidas; chamada por 0 arquivo(s) do front, por SQL/cron
- `scim-server` (verify_jwt=false) — tabelas: profiles, scim_operations_log, scim_tokens, sso_providers, sso_role_mappings, user_empresas, user_roles; chamada por 2 arquivo(s) do front
- `sefaz-dfe-dispatcher` (verify_jwt=false) — tabelas: cron_job_logs, empresas_certificados, sefaz_dfe_cursor; chamada por 0 arquivo(s) do front
- `sefaz-dfe-puxar` (verify_jwt=false) — tabelas: empresas_certificados, query_telemetry, sefaz_dfe_cursor; chamada por 0 arquivo(s) do front
- `sefaz-manifestar` — tabelas: empresas_certificados, nfe_eventos, nfe_recebidas, user_empresas; chamada por 1 arquivo(s) do front
- `send-device-alert` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `send-push-notification` (verify_jwt=false) — tabelas: alertas, push_subscriptions; chamada por 4 arquivo(s) do front, por SQL/cron
- `simular-presumido` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `simular-real` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `simular-simples` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `sincronizar-elisao-tarefa` (verify_jwt=false) — tabelas: acesso_usuario, elisao_tarefas_acionaveis, tarefas; chamada por 1 arquivo(s) do front
- `sincronizar-espelho-fontes` (verify_jwt=false) — tabelas: espelho_cargos, espelho_colaboradores, espelho_contatos, espelho_empresas, espelho_produtos, sync_fontes; chamada por 0 arquivo(s) do front, por SQL/cron
- `sso-callback` (verify_jwt=false) — tabelas: audit_logs, profiles, sso_login_attempts, sso_providers, sso_role_mappings, sso_user_groups, user_empresas, user_roles; chamada por 2 arquivo(s) do front
- `sso-generate-metadata` — tabelas: -; chamada por 1 arquivo(s) do front
- `sso-initiate` (verify_jwt=false) — tabelas: sso_login_attempts, sso_providers; chamada por 2 arquivo(s) do front
- `sso-logout` (verify_jwt=false) — tabelas: audit_logs, sso_login_attempts, sso_providers; chamada por 2 arquivo(s) do front
- `sso-test-login` — tabelas: sso_providers, sso_role_mappings, user_roles; chamada por 2 arquivo(s) do front
- `sso-validate-config` — tabelas: -; chamada por 1 arquivo(s) do front
- `sync-aliquota-referencia` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `sync-catalogo-cclasstrib` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `sync-catalogo-ncm-nbs` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `sync-fundamentacao-legal` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `sync-profile-to-bitrix` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `tarefas-api` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `tarefas-inbox` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `upload-anexo` — tabelas: anexos_financeiros, user_empresas; chamada por 2 arquivo(s) do front
- `validar-token-contador` (verify_jwt=false) — tabelas: convites_contador, empresas; chamada por 1 arquivo(s) do front
- `validate-ip-geo` (verify_jwt=false) — tabelas: auth_logs, user_sessions; chamada por 2 arquivo(s) do front
- `verificar-conformidade-fiscal` — tabelas: alertas_tributarios, apuracoes_tributarias, contas_pagar, empresas, notas_fiscais, regime_decision_cache, relatorios_tributarios_agendados, user_empresas, user_roles, verificacoes_conformidade; chamada por 1 arquivo(s) do front
- `webauthn-autenticacao` — tabelas: user_passkeys; chamada por 1 arquivo(s) do front
- `webauthn-registro` — tabelas: user_passkeys; chamada por 1 arquivo(s) do front
- `webhook-replay` (verify_jwt=false) — tabelas: webhooks_log; chamada por 2 arquivo(s) do front
- `webhook-retry-worker` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `webhook-simulator` — tabelas: webhook_simulation_results, webhook_simulation_runs; chamada por 1 arquivo(s) do front
- `whatsapp-ai-analyzer` — tabelas: historico_cobranca_whatsapp; chamada por 0 arquivo(s) do front, por SQL/cron
- `whatsapp-ia-proativo` (verify_jwt=false) — tabelas: clientes, contas_receber, historico_cobranca_whatsapp, user_empresas; chamada por 2 arquivo(s) do front
- `whatsapp-webhook` (verify_jwt=false) — tabelas: asaas_audit_trail, execucoes_cobranca, historico_cobranca; chamada por 0 arquivo(s) do front

## Cron jobs (pg_cron / vercel)
- `calcular-slo-metrics-diario` 55 23 * * * → edge calcular-slo-metrics-diario (20261219120100_cron_slo_com_authorization.sql)
- `capture-index-usage-daily` 20 4 * * * (20260729153623_f4950fa7-9942-486b-a971-7d6bd864836c.sql)
- `capture-slow-queries` */15 * * * * (20260711153310_67e3959b-15ec-494d-869f-285ec3a9e765.sql)
- `cleanup-rpc-obs-metrics-daily` 17 3 * * * (20260723123927_a8400102-ff92-427c-acd8-458bf4149ff6.sql)
- `cron-failure-watch` 10 * * * * (20260825130000_fixes_phd_validation.sql)
- `daily-log-cleanup` 40 3 * * * (20260728110011_3239bd8f-24ff-4511-8e42-e028edd7cd87.sql)
- `daily-log-retention` 0 3 * * * (20260825130000_fixes_phd_validation.sql)
- `digest-silenciamentos-erro` 0 11 * * 1 → edge digest-silenciamentos-erro (20260728183119_5fa30fdd-f9ad-40b1-b372-c22b511306f4.sql)
- `enviar-digest-conformidade-horario` 30 * * * * → edge enviar-digest-conformidade (20260726180529_06dcfab8-b837-491e-b01c-84859005e05b.sql)
- `enviar-relatorios-tributarios` 5 * * * * → edge enviar-relatorios-tributarios-agendados (20261126122000_cron_tributarios_alertas_relatorios.sql)
- `eventos-despachante-1min` * * * * * → edge eventos-despachante (20261214190000_agenda_eventos_despachante.sql)
- `executar-regua-cobranca-diaria` 0 12 * * * (20260822115000_agendar_regua_cobranca.sql)
- `gerar-alertas-pendencia-conciliacao-diario` 20 8 * * * (20261214170000_alertas_pendencia_conciliacao.sql)
- `gerar-alertas-tributarios-diario` 15 6 * * * → edge gerar-alertas-tributarios (20261126122000_cron_tributarios_alertas_relatorios.sql)
- `gerar-alertas-vencimento-diario` 0 8 * * * (20260825130000_fixes_phd_validation.sql)
- `gerar-contas-recorrentes-diario` 35 3 * * * (20260825130000_fixes_phd_validation.sql)
- `gerar-snapshots-conformidade-mensal` 0 4 5 * * → edge gerar-snapshots-conformidade (20261219120200_cron_conformidade_com_authorization.sql)
- `integrity-invariants-hourly` 5 * * * * (20260722173817_3d8a2d6a-06b3-4eeb-bde3-93eeed3c6c06.sql)
- `maintain-monthly-partitions` 10 3 * * * (20260728110011_3239bd8f-24ff-4511-8e42-e028edd7cd87.sql)
- `marcar-contas-vencidas` 5 3 * * * (20261117010000_marcar_contas_vencidas.sql)
- `monitor-health-check` */30 * * * * → edge monitor-health (20261101200000_monitor_health_cron.sql)
- `monitor-table-bloat-daily` 15 3 * * * (20260712161351_668a148c-f3c1-4a32-a54b-4cf682666699.sql)
- `p13-detectar-anomalias` */30 * * * * → edge detectar-anomalias-financeiras (20261208092000_agenda_p13_restantes.sql)
- `p13-gerar-acoes-recomendadas` 0 6 * * * → edge gerar-acoes-recomendadas (20261208092000_agenda_p13_restantes.sql)
- `p13-health-score-diario` 0 7 * * * → edge calcular-health-score-operacional (20261208091000_agenda_p13_health_score.sql)
- `p13-resumo-executivo-semanal` 0 18 * * 0 → edge gerar-resumo-executivo-semanal (20261208092000_agenda_p13_restantes.sql)
- `pgss_baseline_cleanup` 0 4 1 * * (20260712220428_307d75db-6942-4dc3-9416-60e40dce8334.sql)
- `pgss-weekly-baseline` 0 4 * * 0 (20260825130000_fixes_phd_validation.sql)
- `processar-regua-cobranca-diario` 0 9 * * * (20260825130000_fixes_phd_validation.sql)
- `promo-tarefas-robos` * * * * * (20261221115000_promo_tarefas_modelo.sql)
- `promo-tarefas-varrer-atrasos` 15 11 * * 1-5 (20261221115000_promo_tarefas_modelo.sql)
- `recarregar-seeds-fiscais-diario` 0 0 * * * (20261218100000_cron_recarregar_seeds_fiscais_real.sql)
- `refresh-benchmark-setorial-weekly` 0 3 * * 0 (20260418140233_7d5861e9-57bc-4df3-827b-b9fda80cc806.sql)
- `refresh-performance-alerts-weekly` 45 3 * * * (20260712194623_6779ec03-860d-4d19-89b2-044aa6594ba8.sql)
- `reprocessar-creditos-ibscbs` 20 * * * * → edge reprocessar-creditos-ibscbs (20261122150000_cron_reprocessar_creditos_ibscbs.sql)
- `sefaz-observability-hourly` 5 * * * * (20260723120954_26546526-ca79-48e8-b067-571d2d02a16d.sql)
- `sincronizar-espelho-fontes` 0 */4 * * * (20261211170000_agendar_sincronizar_espelho.sql)
- `sync-aliquota-referencia-municipio` 50 8 * * 0 → edge sync-aliquota-referencia (20261126080000_cron_sync_aliquota_referencia.sql)
- `sync-aliquota-referencia-uf` 20 8 * * * → edge sync-aliquota-referencia (20261126080000_cron_sync_aliquota_referencia.sql)
- `sync-catalogo-cclasstrib` 40 7 * * * → edge sync-catalogo-cclasstrib (20261126100000_cron_sync_catalogo_cclasstrib_utc.sql)
- `sync-catalogo-ncm-nbs` 0 8 * * * → edge sync-catalogo-ncm-nbs (20261126060000_cron_sync_catalogo_ncm_nbs.sql)
- `sync-fundamentacao-legal` 30 8 * * * → edge sync-fundamentacao-legal (20261126111000_cron_sync_fundamentacao_legal.sql)

## Integrações externas
- SDKs: Sentry, Supabase, i18next, react-query, zod
- hosts mais citados: test.supabase.co, api.resend.com, www.portalfiscal.inf.br, app.promo-finance.com, exemplo.com, x.supabase.co, api.asaas.com, api.supabase.com, bwwbeyolnnzppeuhgkcd.supabase.co, app.test, app.zappweb.app.br, exemplo.test, x.test, idp.acme, app.local
- webhooks recebidos: analise-fluxo-ia, analyze-document, api-keys-manage, asaas-proxy, asaas-webhook, benchmarking-setorial, bitrix24-webhook, bling-proxy, bling-webhook, calcular-slo-metrics-diario, categorizar-despesa, ci-security-gate-log, cnpja-lookup, compare-schemas, convidar-usuario, credito-analise, credito-solicitacao, decidir-regime, digest-silenciamentos-erro, entrar, enviar-alerta-email, enviar-relatorios-tributarios-agendados, enviar-sms-cobranca, eventos-despachante, eventos-inbox, executar-analise-preditiva, executar-regua-cobranca, executar-relatorios, expert-agent, external-data, gerar-alertas, gerar-alertas-dispatcher, gerar-alertas-tributarios, gerar-dre-tributaria, gerar-heatmap-tributario, gerar-pdf-tributario, gerar-relatorio-anual, get-vapid-key, guardar-xml-nfe-autorizada, health, indicadores-360, insights-relatorio, mcp-query, monitor-health, monitorar-erros-frontend, n8n-callback, notify-performance-alert, portal-cliente, prever-carga-tributaria, receber-venda-aprovada, reprocessar-creditos-ibscbs, scim-server, sefaz-dfe-dispatcher, sefaz-dfe-puxar, send-device-alert, send-push-notification, sincronizar-elisao-tarefa, sincronizar-espelho-fontes, sso-callback, sso-initiate, sso-logout, sync-aliquota-referencia, sync-catalogo-cclasstrib, sync-catalogo-ncm-nbs, sync-fundamentacao-legal, tarefas-api, tarefas-inbox, validar-token-contador, validate-ip-geo, webhook-replay, webhook-retry-worker, whatsapp-ia-proativo, whatsapp-webhook
- env de integração (só nomes): ASAAS_API_KEY, ASAAS_WEBHOOK_TOKEN, BLING_CLIENT_ID, BLING_CLIENT_SECRET, CHAMPIONS_CREDITO_CALLBACK_SECRET, CI_GATE_LOG_SECRET, CNPJA_API_KEY, CRON_DISPATCH_SECRET, DEEPSEEK_API_KEY, EDGE_SENTRY_DSN, MAPBOX_ACCESS_TOKEN, N8N_DISPATCH_SECRET, OPEN_FINANCE_CLIENT_ID, PROMO_EVENTOS_CRON_SECRET, PROMO_EVENTOS_WEBHOOK_SECRETS, PROMO_TAREFAS_WEBHOOK_SECRETS, REGUA_CRON_SECRET, RESEND_API_KEY, RESEND_FROM, SEFAZ_CRON_SECRET, SENTRY_DSN, SENTRY_ENVIRONMENT, SLACK_WEBHOOK_URL, SUPABASE_JWT_SECRET, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, VITE_BLING_CLIENT_ID, VITE_SENTRY_DSN, WEBHOOK_AUTH_LEGADO, ZAPP_MENSAGENS_SECRET, ZENVIA_TOKEN

## Permissões / papéis
- papéis no código: admin (56), alert (48), status (28), user (26), financeiro (22), system (19), visualizador (11), list (8), presentation (8), assistant (7), AMBOS (5), ORIGEM (5), progressbar (5), authenticated (4), combobox (4), dialog (4), group (4), img (4), region (4), DESTINO (3), anon (3), button (3), contador_readonly (3), diretora_financeira (3), manager (3), RESPONSAVEL (2), analista_financeiro (2), operacional (2), MEMBRO (1), admins (1), agent (1), checkbox (1), cliente (1), contador (1), editor (1), fornecedor (1), link (1), listbox (1), listitem (1), note (1), option (1), papel_inexistente (1), radiogroup (1), root (1), separator (1), service_role (1), socio (1), sup (1), tool (1), treeitem (1), usuario (1)
- enums de papel: app_role: admin|financeiro|operacional|visualizador|financeiro|operacional|visualizador|financeiro|operacional|visualizador|contador|viewer|manager|operator|viewer; org_papel: RESPONSAVEL|ADMIN|MEMBRO|LEITOR
- guards: src/components/auth/EmpresaGuard.tsx, src/components/auth/ProtectedRoute.tsx, src/components/navigation/UnsavedGuardProvider.tsx, src/routes/layoutRoutes.tsx · rotas protegidas: 128 · públicas: /__especimes, /*, /auth, /auth/corporate, /contador/:token, /convite/:token, /design-system-debug, /portal/:token, /reset-password, /theme-diagnostics
- feature flags: ENABLE_AUTHENTICATED_VISUAL_SNAPSHOTS, ENABLE_PRODUCTION_SIMULATION_AUDIT, FEATURE_X, nova-tela, novo-inbox

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 0
- componentes_ambiguos: 0
- menu_sem_destino: 20 — ex.: Apuração IBS/CBS -> apuracao, Auditoria -> auditoria, Calculadora -> calculadora
- edges_orfas: 9 — ex.: calculo-iva, get-mapbox-token, n8n-dispatch
- edges_chamadas_sem_pasta: 2 — ex.: aviso-sistema, receive-credit-decision
- tabelas_sem_rls: 0
- tabelas_usadas_sem_definicao: 1 — ex.: companies
- tabelas_com_drift_migration_vs_types: 158 — ex.: acesso_papeis, acesso_usuario, acessos_suspeitos
- rpcs_sem_definicao: 1 — ex.: pg_try_advisory_lock
- componentes_orfaos: 23 — ex.: src/components/compras/ConferenciaRecebimento.tsx, src/components/compras/PedidoCompraForm.tsx, src/components/nfe/SefazStatusPanel.tsx
- componentes_com_nome_duplicado: 35 — ex.: Accordion, AccordionItem, Alertas
- scripts_orfaos: 3 — ex.: scripts/db/test-vw-fluxo-caixa.sql, scripts/integrity/17_drift_132_138_142.sql, scripts/integrity/17_drift_20260508200043.sql
- env_usadas_nao_declaradas: 7 — ex.: DEV, MODE, NODE_ENV
- ciclos_de_import: 7
- possiveis_segredos_no_codigo: 0

## Grafo de código (graphify)
- não gerado neste run. Neste repo NÃO execute `graphify update .` (proibido por AGENTS.md, seção Graphify). O fluxo autorizado é o piloto: `npm run graphify:pilot`, ou `npm run graphify:analyze -- --profile NOME` (revise antes com `npm run graphify:inventory -- --profile NOME`). Resultados privados em graphify-out/piloto-*/; consulte apenas grafo cuja evidencia.json tenha piloto validado e hashes compatíveis com os arquivos atuais.

## Hotspots (arquivos mais alterados, 90 dias)
- env.manifest.json (17)
- package.json (15)
- src/integrations/supabase/types.ts (15)
- bun.lock (13)
- .github/workflows/ci.yml (10)
- scripts/integrity/baseline/schema-counts.json (10)
- .env.example (8)
- src/hooks/useConciliacaoTributaria.ts (8)
- src/pages/Relatorios.tsx (8)
- supabase/functions/_shared/create-handler-gate_test.ts (8)
- supabase/functions/_shared/testing/contracts.registry.ts (8)
- docs/ci/README.md (7)
- scripts/integrity/baseline/expected-policies.json (7)
- src/components/reforma-tributaria/ExportacaoSPED.tsx (7)
- src/pages/admin/AlcadaPagamentoAdmin.tsx (7)

## Workflows
- `actionlint.yml` — Workflow Linter (actionlint + zizmor) (pull_request, push, workflow_dispatch)
- `auto-update-pr-branch.yml` — Auto Update PR Branches (push, schedule, workflow_dispatch, workflow_run; cron 11,41 * * * *)
- `automation-local.yml` — Automação local (pull_request, push, workflow_dispatch)
- `aviso-ci-vermelha.yml` — Aviso de CI vermelha na main (workflow_run)
- `branch-hygiene-audit.yml` — Branch Hygiene Audit (schedule, workflow_dispatch; cron 56 7 * * 1)
- `ci.yml` — CI Pipeline (pull_request, push, workflow_dispatch)
- `codeql.yml` — CodeQL Analysis (pull_request, push, schedule; cron 17 3 * * 1)
- `colisao-migration.yml` — Colisao de migration (pull_request, workflow_dispatch)
- `contexto.yml` — Contexto para agentes de IA (10 min) (pull_request, push, schedule, workflow_dispatch; cron 7 * * * *)
- `deno-tests.yml` — Deno Edge Function Tests (pull_request, push, workflow_dispatch)
- `dependency-review.yml` — Dependency Review (pull_request)
- `estado-real.yml` — Estado real (CI e edge functions) (push, schedule, workflow_dispatch; cron 38 11 * * 1)
- `freio-atualizacoes.yml` — Freio de atualização em massa (push, schedule, workflow_dispatch; cron 13,28,43,58 * * * *)
- `functions-deploy.yml` — Deploy controlado de Edge Function (workflow_dispatch)
- `graphify-diario.yml` — Grafo do Graphify (diario) (schedule, workflow_dispatch; cron 17 6 * * *)
- `graphify.yml` — Graphify — mapas privados (pull_request, push, workflow_dispatch)
- `inventario-estado.yml` — Inventário do estado real (semanal) (pull_request, push, schedule, workflow_dispatch; cron 41 9 * * 1)
- `migration-ledger.yml` — Migration Ledger Check (workflow_dispatch)
- `prod-migrate.yml` — prod-migrate (workflow_dispatch)
- `rfb-upstream-watch.yml` — Vigilância de versões RFB (upstream watch) (schedule, workflow_dispatch; cron 23 9 * * 1)
- `schema-drift.yml` — Schema drift (types + migrations) (schedule, workflow_dispatch; cron 0 6 * * 1)
- `settings-guard.yml` — Settings Guard (schedule, workflow_dispatch; cron 19 7 * * *)
- `staging-migrate.yml` — staging-migrate (workflow_dispatch)
- `supabase-admin-ops.yml` — Ops administrativas do Supabase canônico (workflow_dispatch)
- `supabase-linter.yml` — Supabase Linter (RLS/GRANT gate) (pull_request, push, workflow_dispatch)

## Scripts npm
- `maintenance:doctor`: `sh scripts/maintenance/run.sh doctor --root .`
- `maintenance:check`: `sh scripts/maintenance/run.sh check --root . --ref origin/main`
- `maintenance:heal`: `sh scripts/maintenance/run.sh heal --root . --ref origin/main`
- `test:maintenance`: `node --test scripts/maintenance/maintenance.unit.mjs`
- `graphify:inventory`: `python3 scripts/graphify/run.py inventory`
- `graphify:pilot`: `python3 scripts/graphify/run.py pilot`
- `graphify:analyze`: `python3 scripts/graphify/run.py analyze`
- `graphify:sql-inventory`: `python3 scripts/graphify/sql_inventory.py`
- `graphify:code-references`: `python3 scripts/graphify/code_references.py`
- `graphify:edge-inventory`: `python3 scripts/graphify/edge_inventory.py`
- `graphify:quality`: `python3 scripts/graphify/graph_quality.py`
- `graphify:benchmark`: `python3 scripts/graphify/benchmark.py`
- `graphify:test`: `python3 -m unittest discover -s scripts/graphify -p 'test_*.py' -v`
- `dev`: `vite`
- `build`: `vite build`
- `build:dev`: `vite build --mode development`
- `preview`: `vite preview`
- `lint`: `cross-env ESLINT_USE_FLAT_CONFIG=true eslint . --report-unused-disable-directives`
- `lint:strict`: `cross-env ESLINT_USE_FLAT_CONFIG=true eslint . --report-unused-disable-directives --max-warnings 0`
- `lint:fix`: `cross-env ESLINT_USE_FLAT_CONFIG=true eslint . --fix`
- `format`: `prettier --write "src/**/*.{ts,tsx,css,json}" "supabase/functions/**/*.ts"`
- `format:check`: `prettier --check "src/**/*.{ts,tsx,css,json}" "supabase/functions/**/*.ts"`
- `type-check`: `tsc --noEmit`
- `type-check:e2e`: `tsc -p tsconfig.e2e.json`
- `type-check:test`: `tsc -p tsconfig.test.json`
- `test`: `vitest`
- `test:run`: `cross-env NODE_OPTIONS=--max-old-space-size=8192 vitest run`
- `test:changed`: `cross-env NODE_OPTIONS=--max-old-space-size=8192 vitest run --changed origin/main --passWithNoTests`
- `test:coverage`: `cross-env NODE_OPTIONS=--max-old-space-size=8192 vitest run --coverage`
- `test:ui`: `vitest --ui`
- `test:e2e`: `playwright test`
- `test:e2e:ui`: `playwright test --ui`
- `test:e2e:report`: `playwright show-report`
- `prepare`: `husky`
- `db:migrate`: `supabase db push`
- `db:reset`: `supabase db reset`
- `db:seed`: `supabase db seed`
- `storybook`: `storybook dev -p 6006`
- `build-storybook`: `storybook build`
- `build:types`: `tsc && vite build`
- `scan:secrets`: `gitleaks git --no-banner --redact --baseline-path .gitleaks-baseline.json`
- `scan:secrets:tree`: `gitleaks dir . --no-banner --redact --baseline-path .gitleaks-baseline.json`
- `type-check:strict`: `bash scripts/ci/typecheck-strict-baseline.sh`
- `automation:doctor`: `node scripts/automation.mjs doctor`
- `automation:test`: `node scripts/automation.mjs test`
- `automation:check`: `node scripts/automation.mjs check --ref HEAD`
- `automation:heal`: `node scripts/automation.mjs heal --ref origin/main`
- `automation:nightly`: `node scripts/automation.mjs nightly --ref origin/main`
- `automation:graph`: `node scripts/automation.mjs graph`
- `automation:status`: `node scripts/automation.mjs graph status`
- `automation:install-hooks`: `node scripts/automation.mjs install-hooks`
- `automation:uninstall-hooks`: `node scripts/automation.mjs uninstall-hooks`
- `check:branch-podaveis`: `node --test scripts/ci/branch-podaveis.unit.mjs`
- `typecheck`: `tsc --noEmit`
- `check:promo-tarefas`: `node scripts/check-promo-tarefas.mjs`
- `contexto:ia`: `node scripts/ai-context/gerar.mjs --out docs/contexto/codigo`
- `contexto:ia:test`: `node --test scripts/ai-context/gerar.unit.mjs`

## Documentos (raiz e docs/)
- `.github/PULL_REQUEST_TEMPLATE.md` (21 linhas)
- `.github/copilot-instructions.md` (1 linhas)
- `AGENTS.md` — AGENTS.md — Promo_Finance_V2 (79 linhas)
- `AI_RULES.md` — AI_RULES (78 linhas)
- `AUDITORIA.md` — AUDITORIA — Promo Finance V2 (647 linhas)
- `CHANGELOG.md` — Changelog (123 linhas)
- `CLAUDE.md` (1 linhas)
- `CONTRIBUTING.md` — 🤝 Guia de Contribuição (285 linhas)
- `ENSAIO-1494.md` — Ensaio da correcao da #1494 (laudo do Comex) (58 linhas)
- `ENSAIO-E266-VIDEO.md` — ENSAIO — E266 (ressalva do Comex na #1497): chave sem video nao derruba o lote (71 linhas)
- `ENSAIO-E266.md` — Ensaio E266 — chave do Singu sem titular não derruba a sincronização (35 linhas)
- `ESTADO_ATUAL.md` — ESTADO ATUAL DO SISTEMA — Promo Finance v2 (778 linhas)
- `EXECAO_RESTYLE_METRONIC_V9.md` — EXCEÇÃO FORMAL: Epic de Restyle Metronic v9 (118 linhas)
- `EXECAO_VELA_DARK.md` — EXCEÇÃO FORMAL: Epic de Restyle Vela-dark (137 linhas)
- `HANDOFF_VELA_DARK.md` — HANDOFF — Epic Vela-dark Promo_Finance_V2 (227 linhas)
- `PENDENCIAS.md` — PENDÊNCIAS — Promo Finance V2 (310 linhas)
- `PLANO_100.md` (560 linhas)
- `PLANO_50.md` — PLANO_50 — 50 etapas de melhoria e correção (484 linhas)
- `README.md` — Promo Finance (65 linhas)
- `RELATORIO_ACEITE_VELA_DARK.md` — RELATÓRIO DE ACEITE — Epic Vela-dark · Promo_Finance_V2 (100 linhas)
- `RELATORIO_CI.md` — RELATÓRIO CI — Promo Finance V2 (342 linhas)
- `RELATORIO_IMPLEMENTACAO_EXAUSTIVO.md` — RELATÓRIO DE IMPLEMENTAÇÃO EXAUSTIVO — Epic Vela-dark (180 linhas)
- `SECURITY.md` — Política de Segurança — Promo Finance V2 (50 linhas)
- `SECURITY_RULES.md` — SECURITY_RULES (103 linhas)
- `docs/ACCESSIBILITY.md` — ♿ Guia de Acessibilidade - Promo Finance (310 linhas)
- `docs/ADR-001-LALAMOVE-FORA-DE-ESCOPO.md` — ADR-001 — Exclusão do módulo de logística/Lalamove (56 linhas)
- `docs/ADR-002-FUNCOES-ESSENCIAIS-PROMO-FINANCE.md` — ADR-002 — Funções essenciais do Promo Finance V2 (56 linhas)
- `docs/ADR-003-PAPEIS-POR-EMPRESA.md` — ADR-003 — Modelo de papéis e escopo de empresa (129 linhas)
- `docs/ARCHITECTURE.md` — Arquitetura — Promo Finance (111 linhas)
- `docs/ARCHITECTURE_GRAPH.md` — Grafo de Arquitetura — Promo Finance V2 (399 linhas)
- `docs/AUDITORIA_FINANCEIRA_EVIDENCIAS_2026-09-10.md` — Auditoria financeiro-funcional — evidências de 10/09/2026 (156 linhas)
- `docs/AUDITORIA_PLANEJADO_X_EXECUTADO_2026-10-12.md` — Auditoria exaustiva — Planejado × Executado (Promo Finance V2) (1382 linhas)
- `docs/AUDITORIA_SINCRONIA_2026-09-17.md` — Auditoria de Sincronia — Local ↔ GitHub ↔ Banco (2026-09-17) (79 linhas)
- `docs/AUDITORIA_TECNICA_20261223.md` — Auditoria técnica exaustiva — Promo_Finance_V2 (3339 linhas)
- `docs/AUDITORIA_TECNICA_EXAUSTIVA_2026-09-02_R2_LIVE.md` — Auditoria Técnica Exaustiva R2 (validação live) — Promo Finance V2 (323 linhas)
- `docs/AUDITORIA_UX_NAVEGACAO.md` — Auditoria de UX e Navegabilidade — Promo_Finance_V2 (794 linhas)
- `docs/AUTOMACAO_LOCAL.md` — Automação local — Promo_Finance_V2 (178 linhas)
- `docs/BRANCHES_OBSOLETAS_AUDITORIA.md` — Branches obsoletas — registro de auditoria (95 linhas)
- `docs/COMPONENTS.md` — Documentação dos Componentes UI Aprimorados (499 linhas)
- `docs/CSP_REVISAO.md` — Revisão CSP — Content Security Policy (86 linhas)
- `docs/DATA_MIGRATION.md` — Runbook — Migração de Dados PROD → STAGING (170 linhas)
- `docs/DB_HEALTH.md` — DB_HEALTH — Painel de Saúde do Banco (316 linhas)
- `docs/DEPLOYMENT.md` — Deployment Guide (81 linhas)
- `docs/DIAGRAMA_ER.md` — Diagrama ER — núcleo financeiro (155 linhas)
- `docs/EDGE_FUNCTIONS_CATALOG.md` — Catálogo de Edge Functions (129 linhas)
- `docs/FUNCIONALIDADES_SEM_UI.md` — 🔍 Funcionalidades sem UI completa — Promo Finance (288 linhas)
- `docs/FUNCIONALIDADES_SISTEMA.md` — 📋 Funcionalidades do Sistema — Promo Finance (359 linhas)
- `docs/GAPS_ENTERPRISE.md` — 🌐 Análise de Gaps Enterprise — Promo Finance (325 linhas)
- `docs/GAP_ANALYSIS_ZAPP_PF.md` — GAP ANALYSIS — Zapp_Web_V2 -> Promo_Finance_V2 (110 linhas)
- `docs/GETTING-STARTED.md` — Getting Started - Promo Finance (45 linhas)
- `docs/GRAPHIFY_PLANO_50_ETAPAS.md` — Graphify no Promo Finance V2 — implementação em 50 etapas (420 linhas)
- `docs/GRAPHIFY_VALIDACAO_2026-09-11.md` — Validação Graphify e catálogo canônico — 11/09/2026 (202 linhas)
- `docs/HEALTHCHECK.md` — Healthcheck pós-corte (68 linhas)
- `docs/INVENTARIO_FUNCIONALIDADES.md` — 📋 Inventário Completo de Funcionalidades e Ferramentas (591 linhas)
- `docs/INVENTARIO_REPOSITORIO.md` — 📋 INVENTÁRIO COMPLETO DO PROJETO FINANCEIRO (181 linhas)
- `docs/MATRIZ_PAPEIS.md` — Matriz papel × rota × acesso a dados (106 linhas)
- `docs/MIGRATIONS_ADR.md` — ADR — Migrations Consolidadas (356 migrations) (79 linhas)
- `docs/MIGRATION_CHECKLIST.md` — Checklist de Migração — Schema, RLS/Policies e Índices entre Projetos Supabase (201 linhas)
- `docs/MODULARIZATION_REPORT.md` — Relatório de Modularização (>400 linhas) (41 linhas)
- `docs/N8N_WORKFLOWS.md` — Integração n8n — Triagem, Tarefas e Roteamento por Score (61 linhas)
- `docs/ORFAOS_TRIAGEM.md` — Órfãos triados — Promo Finance V2 (2026-12-13) (93 linhas)
- `docs/PERFORMANCE.md` — ⚡ Guia de Performance - Promo Finance (279 linhas)
- `docs/PLANO_AUDITORIA_FINANCEIRA_100_ETAPAS_2026-09-10.md` — Auditoria funcional e financeira — plano de melhorias em 100 etapas (204 linhas)
- `docs/PLANO_CORRECAO_FRONTEND_2026-12-25.md` — Plano de correção do front-end (2026-12-25) (81 linhas)
- `docs/PLANO_EXCELENCIA_10_10.md` — Plano de Excelência 10/10 — Promo Finance (72 linhas)
- `docs/PLANO_FRONTEND_190_ETAPAS_2026-11-22.md` — Plano Front-End — 190 etapas de correção e melhoria (2026-11-22) (1414 linhas)
- `docs/PLANO_MELHORIAS_50_ETAPAS_2026-09-13.md` — Plano de Melhorias e Correções — 50 Etapas (741 linhas)
- `docs/PLANO_RTC_RECEITAFEDERAL_100_ETAPAS.md` — PLANO — Incorporação do RTC (Regime Tributário de Caixa) ao módulo tributário do Promo_Finance_V2 (176 linhas)
- `docs/PLANO_UX_NAVEGACAO_200_ETAPAS_2026-11-22.md` — Plano UX de Navegação — 200 etapas (2026-11-22) (1403 linhas)
- `docs/PLANO_WORKFLOWS_100_ETAPAS_2026-09-27.md` — Plano de correções e melhorias — GitHub Workflows (100 etapas) (192 linhas)
- `docs/QA_EXHAUSTIVE_REPORT.md` — Relatório QA Exaustivo — 2026-07-22 (68 linhas)
- `docs/QA_VALIDATION_REPORT.md` — QA Validation Report — Auditoria Exaustiva (123 linhas)
- `docs/REAUDITORIA_FINAL.md` — Re-Auditoria Final — Plano 50 Etapas (147 linhas)
- `docs/RECONCILIACAO_ONLINE_2026-08-31.md` — Reconciliação online — 2026-08-31 (137 linhas)
- `docs/REMOTE_ONLY_MIGRATIONS_STRATEGY.md` — Estratégia para 5 migrations só no remoto (43 linhas)
- `docs/REVISAO_PLANO_IMPLEMENTACOES_2026-09-12.md` — Revisão do plano e das implementações — 12/09/2026 (579 linhas)
- `docs/RLS_MATRIZ_NEGATIVA.md` — Matriz RLS negativa — o que o banco DEVE negar (137 linhas)
- `docs/RUNBOOK.md` — Runbook Operacional — Promo Finance (236 linhas)
- `docs/SCENARIOS.md` — Scenario Harness (102 linhas)
- `docs/SECURITY.md` — Segurança (74 linhas)
- `docs/SECURITY_DEFINER_ATTESTATION.md` — SECURITY DEFINER — Attestation & Justificativas (257 linhas)
- `docs/STAGING_MIGRATION.md` — Runbook — Migração para Staging (137 linhas)
- `docs/TESTING.md` — Guia de Testes (67 linhas)
- `docs/VALIDACAO_EXAUSTIVA_R2_2026-09-03.md` — Validação Exaustiva R2 — 2026-09-03 (209 linhas)
- `docs/VALIDACAO_SEGURANCA_GATEWAY_2026-08-27.md` — Validação de segurança dos gateways — 2026-08-27 (49 linhas)
- `docs/auditoria-branches-261231.md` — Auditoria de branches — 2026-12-31 (242 linhas)
- `docs/contract-conformance-summary.md` — Conformidade de Contratos — Edge Functions (136 linhas)
- `docs/prod-readiness.md` — Prontidão para produção — Promo_Finance_V2 (941 linhas)
- `docs/testing-architecture.md` — Freight Quest Testing Architecture (38 linhas)
- subpastas de docs/: docs/auditoria (17), docs/archive (16), docs/agentes (13), docs/receitafederal (11), docs/guides (9), docs/qa (8), docs/contratos (6), docs/migracao (6), docs/execucao-cline (5), docs/runbooks (5), docs/auditoria-design (4), docs/adr (3), docs/auditoria-financeira-20260910 (2), docs/ci (2), docs/contexto (2), docs/plano-execucao-2026-12-25 (2), docs/api (1), docs/auditoria-20260912 (1), docs/evidencias (1), docs/garimpo (1), docs/ops (1), docs/resgate-bd-docker (1), docs/tributario (1)
- CHANGELOG topo: [Unreleased]

## Últimos commits
- 2027-01-02 `66a7c12` fix(e155): telas deixam de prometer o que não fazem (SPED, offline, API, auditoria, portal) [DDL] (#1591)
- 2027-01-01 `dcf7797` fix(deps): devolve o deno.lock que o teste local reescreveu na #1587 (#1590)
- 2027-01-01 `106d8c1` feat(e272): cria champions e contabilidade desligados no barramento (#1589)
- 2027-01-01 `1348706` fix: contexto do pagamento entrega 'valor' e a R-01 passa a criar a tarefa (#1588)
- 2027-01-01 `d0a3105` fix(e722): cobrança avulsa e assinatura desligam os avisos do Asaas no cliente (#1587)
- 2027-01-01 `2e1e5a4` fix: análise preditiva volta a gravar alertas e recomendações (#1567)
- 2027-01-01 `849b39c` fix: conformidade, evidências, ações recomendadas e trilhas voltam a gravar (#1566)
- 2027-01-01 `527689f` fix: cobranças e alertas enviados pelo servidor ficam registrados (#1565)
- 2027-01-01 `52694b8` fix: contabilização manual e histórico do SPED voltam a gravar (#1564)
- 2027-01-01 `c045d60` fix: login SSO, grupos e usuários vindos do provedor voltam a gravar (#1563)
- 2027-01-01 `355b4c9` fix: nota de saúde financeira volta a ser gravada todo dia (#1557)
- 2027-01-01 `d035205` feat(e708): alçada de pagamento não se forja (#1574)
- 2027-01-01 `2256622` feat(e272): nf.autorizada chega ao champions e ao supply (#1528)
- 2027-01-01 `1666237` feat(e725): sinal de pedido cancelado depois da compra vira crédito do cliente [DDL] (#1573)
- 2027-01-01 `59ecb2e` fix: acordo cancelado devolve o título para a cobrança (#1550)

## Arquivos deste diretório
- `docs/contexto/codigo/rotas.json`
- `docs/contexto/codigo/modulos.json`
- `docs/contexto/codigo/componentes.json`
- `docs/contexto/codigo/hooks.json`
- `docs/contexto/codigo/edge-functions.json`
- `docs/contexto/codigo/banco.json`
- `docs/contexto/codigo/ferramentas.json`
- `docs/contexto/codigo/scripts.json`
- `docs/contexto/codigo/testes.json`
- `docs/contexto/codigo/logica.json`
- `docs/contexto/codigo/grafo.json`
- `docs/contexto/codigo/grafo-arestas.json`
- `docs/contexto/codigo/convencoes.json`
- `docs/contexto/codigo/grafo-graphify.json`
- `docs/contexto/codigo/baseline.json`
- `docs/contexto/codigo/manifest.json` (commit, data, hashes, erros — único arquivo com data/hora)
