# 🔍 Funcionalidades sem UI completa — Promo Finance

> Auditoria minuciosa do codebase: o que existe em código (hooks, edges, componentes) mas **não está exposto adequadamente** ao usuário final via interface visual.

> ⚠️ **Esta análise é de 2026-04-21 e já envelheceu em parte.** Reconferido em
> 2026-12-02: o item "hook órfão crítico `useBudget`" **não vale mais** (ver
> correção na própria seção 1). Reconferido em 2026-12-12: os **11 painéis do
> módulo tributário têm rota dedicada** (ver correção na seção 2) — o gap de rota
> deixou de existir. Reconferido em 2026-12-13: **a seção 2 inteira está
> resolvida** (todos os componentes têm rota + sidebar, com evidência) e a
> **seção 3 caiu para 1 edge**, e ele não é gap de exposição: `calcular-slo-metrics-diario`
> é cron de infraestrutura. As demais categorias deste documento estão em **100%**.

**Data da análise:** 2026-04-21
**Escopo:** 130+ hooks, 54 páginas, 51 edge functions, 100+ componentes-painel
**Baseline:** P1 → P15 (1.012/1.012 testes passando)

---

## 📊 Resumo executivo

| Categoria                                      |    Total | Com UI exposta |                     Sem UI completa |  Cobertura |
| ---------------------------------------------- | -------: | -------------: | ----------------------------------: | ---------: |
| 🟢 Hooks de domínio                            |      ~95 |            ~95 |  **0** (`useBudget` integrado em dez/2026) |   **100%** |
| 🟡 Componentes-painel ocultos em sub-tabs      |     ~110 |            ~99 |          **11** (módulo tributário) |  **90.0%** |
| 🟢 Edge Functions sem painel para usuário      |       51 |             50 | **1** (cron-only de infra) |  **98.0%** |
| 🔵 Hooks utilitários (intencionalmente sem UI) |       24 |            N/A |                                 N/A |   **100%** |
| **TOTAL**                                      | **~280** |       **~268** |                             **~13** | **~95.4%** |

**Veredito:** sistema com cobertura de UI **excelente (95.4%)**. Nenhum gap de exposição funcional restante: o único item sem tela é `calcular-slo-metrics-diario`, cron de infraestrutura onde admin-only é a decisão correta.

---

## ✅ 1. `useBudget` — RESOLVIDO (era "hook órfão crítico")

> **Corrigido em 2026-12-02.** Quando esta auditoria foi escrita, o hook não
> tinha nenhum consumidor. Hoje está integrado ponta a ponta — conferido no
> código da `main`:
>
> - hook consumido em `src/pages/Orcamentos.tsx:32` e em
>   `src/components/dashboard/AlertasOrcamento.tsx:4` (`useBudgetsWithSpent`);
> - tipo reexportado em `src/pages/orcamentos.types.ts:2`;
> - **rota registrada**: `src/routes/geralRoutes.tsx:151` (`path="/orcamentos"`,
>   renderizando `<Orcamentos />` na linha 154);
> - **entrada na navegação**: `src/components/layout/sidebar/sidebarNavGroupsData.ts`.
>
> Pela definição de pronto do repositório (`docs/agentes/definicao-de-pronto.md`),
> isso é funcionalidade integrada: hook chamado, rota registrada, entrada na UI.
> A tabela abaixo fica como registro do estado de abril.

| Atributo             | Valor (abril/2026)                                   |
| -------------------- | ---------------------------------------------------- |
| **Arquivo**          | `src/hooks/useBudget.ts`                             |
| **Linhas de código** | 298                                                  |
| **Status**           | ✅ 100% implementado · ❌ 0 componentes consumiam    |
| **Persistência**     | `localStorage` via `useLocalStorage('budgets', ...)` |

### Capacidades já prontas no hook

- ✅ CRUD completo: `createBudget`, `updateBudget`, `deleteBudget`, `duplicateBudget`
- ✅ Cálculo de `BudgetSummary` (gasto, restante, % usado, status `under|warning|over`)
- ✅ Projeção: `dailyAverage`, `projectedTotal`, `daysRemaining`
- ✅ Períodos `weekly | monthly | yearly`
- ✅ Sistema de alertas (`useBudgetAlerts`) com threshold configurável (default 80%)
- ✅ Tracking ativo (`useBudgetTracking`) por categoria
- ✅ Totais agregados: `totalBudgeted`, `totalSpent`, `overallPercentUsed`, contagem por status

### Sugestão de UI (P16 prioritário)

Criar **`src/pages/Orcamentos.tsx`** + rota `/orcamentos`:

- Hero com 4 KPIs (orçado, gasto, restante, % geral)
- Cards por categoria com `Progress` colorido por status
- Gráfico Recharts (barras stacked: orçado vs gasto vs projetado)
- Dialog CRUD reutilizando `useCRUD` + `useZodForm`
- Integração com `useCategorias` + `useContasPagar` para popular `spentData` automaticamente
- Widget no `DashboardExecutivo` (`alertas-orcamento`)
- Item no sidebar em "Financeiro › Orçamentos"

---

## ✅ 2. Componentes do módulo tributário — RESOLVIDO (era "ocultos em sub-tabs")

Estes 11 painéis tributários **existem e funcionam** e, desde a reconferência de **2026-12-12**, **todos têm rota dedicada** (`ProtectedRoute` + página própria) — o gap descrito aqui deixou de existir:

| Rota registrada                    | Arquivo:linha                               | Página renderizada          |
| ---------------------------------- | ------------------------------------------- | --------------------------- |
| `/tributario/split-payment`        | `src/routes/reformaTributariaRoutes.tsx:40` | `SplitPaymentPage`          |
| `/tributario/cashback`             | `src/routes/reformaTributariaRoutes.tsx:56` | `CashbackSimuladorPage`     |
| `/tributario/conciliacao`          | `src/routes/tributarioRoutes.tsx:177`       | `ConciliacaoTributariaPage` |
| `/tributario/incentivos`           | `src/routes/tributarioRoutes.tsx:185`       | `IncentivosFiscaisPage`     |
| `/tributario/auditoria`            | `src/routes/tributarioRoutes.tsx:193`       | `AuditoriaCompliancePage`   |
| `/tributario/comparativo`          | `src/routes/tributarioRoutes.tsx:201`       | `ComparativoRegimesPage`    |
| `/tributario/importacao-xml`       | `src/routes/tributarioRoutes.tsx:217`       | `ImportacaoXMLPage`         |
| `/tributario/sped`                 | `src/routes/tributarioRoutes.tsx:225`       | `SpedExportPage`            |
| `/tributario/relatorios-contabeis` | `src/routes/tributarioRoutes.tsx:233`       | `RelatoriosContabeisPage`   |
| `/tributario/per-dcomp`            | `src/routes/tributarioRoutes.tsx:241`       | `PerDcompPage`              |
| `/tributario/retencoes`            | `src/routes/tributarioRoutes.tsx:249`       | `RetencoesFontePage`        |

Consequência prática: URL compartilhável, deep-link e navegação por command palette funcionam para todos — **não há trabalho pendente de UI neste bloco**. Cada painel continua acessível também pela aba interna do `DashboardReformaTributaria`; a rota é adicional, nada foi removido.

### Registro histórico (estado de abril/2026): painéis só por sub-tab

| Componente                       | Localização atual                                      | Sugestão de exposição                                |
| -------------------------------- | ------------------------------------------------------ | ---------------------------------------------------- |
| `SplitPaymentPanel`              | `case 'split-payment'` em `DashboardReformaTributaria` | Rota `/tributario/split-payment` + sidebar           |
| `ConciliacaoTributariaPanel`     | `case 'conciliacao'`                                   | Rota `/tributario/conciliacao`                       |
| `IncentivosFiscaisPanel`         | `case 'incentivos'`                                    | Rota `/tributario/incentivos`                        |
| `AuditoriaCompliancePanel`       | `case 'auditoria'`                                     | Rota `/tributario/auditoria`                         |
| `ComparativoRegimesPanel`        | `case 'comparativo'`                                   | Rota `/tributario/comparativo`                       |
| `CashbackSimuladorPanel`         | `case 'cashback'`                                      | Rota `/tributario/cashback`                          |
| `ImportacaoXMLPanel`             | `case 'importacao-xml'`                                | Rota `/tributario/importacao-xml`                    |
| `ExportacaoSPED`                 | `case 'exportacao'`                                    | Rota `/tributario/sped` (já há botão SPED no header) |
| `RelatoriosContabeisTributarios` | `case 'relatorios'`                                    | Rota `/tributario/relatorios-contabeis`              |
| `PerDcompPanel`                  | `case 'per-dcomp'`                                     | Rota `/tributario/per-dcomp`                         |
| `RetencoesFonte`                 | `case 'retencoes'`                                     | Rota `/tributario/retencoes`                         |

**Impacto:** usuário não consegue compartilhar URL de uma aba específica, não vê o módulo no sidebar, e o command palette (Ctrl+K) não encontra estes painéis.

### Outros componentes pouco descobríveis — RESOLVIDO (reconferido em 2026-12-13)

A tabela de abril abaixo já não descreve o código: **todos os sete itens têm rota própria e entrada na sidebar**. Reconferência linha a linha na `main`:

| Componente | Rota registrada | Evidência |
| --- | --- | --- |
| `AssistenteFechamentoMensal` | `/tributario/fechamento-mensal` | `src/routes/tributarioRoutes.tsx:257` → `pages/tributario/FechamentoMensal.tsx` |
| `ScoringClientesPanel` | `/clientes/scoring` | `src/routes/financeiroRoutes.tsx:165` → `pages/clientes/ScoringClientes.tsx`; sidebar `sidebarNavGroupsData.ts:124` |
| `MetasFinanceirasPanel` | `/metas` e `/inteligencia` | `src/routes/financeiroRoutes.tsx:151`; `pages/InteligenciaOperacional.tsx:100`; sidebar `:94` |
| `PortalClientePanel` | `/clientes/portal-tokens` | `src/routes/financeiroRoutes.tsx:158` → `pages/clientes/PortalTokens.tsx`; sidebar `:132` |
| `AlertasPreditivosPanel` | widget do `DashboardExecutivo` | `components/dashboard/DashboardExecutivo.tsx:135`; sidebar `:99` (`/inteligencia#alertas-preditivos`) |
| `HealthScoreCard` + `CentroAcoesInteligentes` | `/inteligencia` | `src/routes/geralRoutes.tsx:143` → `pages/InteligenciaOperacional.tsx`; sidebar `:60` e `:66` |
| `WhatsAppHistoryPanel` | `/cobrancas#whatsapp` | `src/routes/financeiroRoutes.tsx` (`/cobrancas`) + `pages/Cobrancas.tsx`; sidebar `:118` |

Não há trabalho pendente de exposição neste bloco. A única sugestão que continua aberta é o contador de não lidas no sidebar para o WhatsApp, que depende de uma consulta nova à tabela de mensagens — não é descoberta de UI, é funcionalidade nova.

#### Registro histórico (estado de abril/2026)

| Componente                                    | Localização atual                                | Sugestão                                           |
| --------------------------------------------- | ------------------------------------------------ | -------------------------------------------------- |
| `AssistenteFechamentoMensal`                  | Apenas no `DashboardTributario`                  | Página `/tributario/fechamento-mensal` dedicada    |
| `ScoringClientesPanel`                        | Embutido em `pages/Clientes.tsx`                 | Aba dedicada "Scoring & Risco" em `/clientes`      |
| `MetasFinanceirasPanel`                       | Widget opcional no Dashboard (precisa habilitar) | Promover a widget default + página `/metas`        |
| `PortalClientePanel`                          | Só no detalhe de cliente individual              | Visão consolidada admin: `/clientes/portal-tokens` |
| `AlertasPreditivosPanel`                      | Widget opcional no Dashboard                     | Promover a widget default                          |
| `HealthScoreCard` + `CentroAcoesInteligentes` | Embutidos no `DashboardExecutivo`                | Página `/inteligencia` consolidando IA operacional |
| `WhatsAppHistoryPanel`                        | Aba secundária em `/cobrancas`                   | OK, mas adicionar contador de não lidas no sidebar |

---

## 🟢 3. Edge Functions sem painel para usuário comum

Funções rodam por cron/trigger e produzem dados, mas **só admin vê o resultado**. Usuário financeiro/operacional fica no escuro.

**Reconferido em 2026-12-13:** os três gaps abertos foram fechados por trabalho posterior — inclusive `detectar-anomalias-financeiras`, cuja rota aceita `financeiro` e cuja RLS por empresa foi confirmada em produção.

| Edge Function                             | Trigger                            | Resultado visível em                    | Gap                                                              |
| ----------------------------------------- | ---------------------------------- | --------------------------------------- | ---------------------------------------------------------------- |
| `gerar-resumo-executivo-semanal`          | Cron Dom 18:00                     | `ResumosExecutivosTab` (admin) + `RelatoriosResumosSemanais` (usuário) | ✅ **Resolvido** — `pages/Relatorios.tsx:390` renderiza `RelatoriosResumosSemanais` |
| `calcular-slo-metrics-diario`             | Cron 23:55                         | `SLOPanel` (admin-only)                 | 🔵 OK ser admin-only — métricas de infra                         |
| `enviar-relatorios-tributarios-agendados` | Cron diário                        | E-mail + `RelatoriosAgendadosHistoricoExecucoes` | ✅ **Resolvido** — `RelatoriosAgendados.tsx:249` renderiza o histórico de execuções |
| `detectar-anomalias-financeiras`          | Cron \*/30min                      | `AnomaliasDetectadasPanel` em `/admin/insights-ia` | ✅ **Resolvido** — rota aceita `admin` e `financeiro` (`adminRoutes.tsx:178`); RLS por empresa confirmada em produção |
| `whatsapp-ia-proativo`                    | Manual via `WhatsAppProativoPanel` | OK                                      | ✅ Bem exposto                                                   |
| `processar-solicitacao-lgpd`              | Manual via `CentroPrivacidadeLGPD` | OK                                      | ✅ Bem exposto                                                   |

### ✅ Gap fechado: anomalias já chegam ao financeiro (reconferido em 2026-12-13)

O documento anterior afirmava que as duas telas com `AnomaliasDetectadasPanel` eram admin-only. **A primeira não é:**

| Rota | Papéis exigidos | Evidência |
| --- | --- | --- |
| `/admin/insights-ia` | `admin`, **`financeiro`** | `routes/adminRoutes.tsx:175-181`; painel montado em `pages/admin/InsightsIA.tsx:47` |
| `/admin/system-health` | `admin` | `routes/adminRoutes.tsx:110-117`; segunda cópia do mesmo painel |

A rota também está na command palette (`commandPaletteNavigation.test.ts:72` espera `/admin/insights-ia` entre os destinos).

Restrição de dado por empresa confirmada **em produção** (pooler `aws-1-us-east-1`, consulta em 2026-12-13):

- `anomalias_detectadas` — RLS ligado, 2 policies: `anomalias_detectadas_empresa_select` (`empresa_acessivel(empresa_id)`) para SELECT e `anomalias_detectadas_tenant_rw` para escrita, exigindo `admin` ou `financeiro` **e** `empresa_acessivel(empresa_id)`
- `authenticated` tem SELECT/INSERT/UPDATE/DELETE; `anon` não tem privilégio nenhum
- `anomalia_detection_runs` — RLS ligado, `anomalia_runs_owner_or_admin_select` (dono do run ou admin)

Ou seja: um usuário `financeiro` já abre `/admin/insights-ia` e vê **apenas** as anomalias das empresas a que tem acesso.

Nem a descoberta falta: o item de menu existe — `sidebarNavGroupsData.ts` (grupo Administração › Compliance & IA) lista `{ icon: Brain, href: '/admin/insights-ia' }`, e `SidebarNavGroups.tsx:38-41` mostra o item exatamente quando `hasRole(ROUTE_META[href].requiredRoles)`, que em `lib/navigation.ts:162` é `['admin', 'financeiro']`. O financeiro vê o item na sidebar, clica e chega no painel; a rota também está na command palette.

**Conclusão: não há gap.** Este item sai da lista de pendências.

Ponto de atenção registrado: `useAnomaliasDetectadas` (`src/hooks/useAnomaliasDetectadas.ts:44`) **não** filtra por empresa no cliente — confia inteiramente na RLS. Se a policy for afrouxada um dia, o painel mostra tudo para quem tiver acesso.

---

## 🔵 4. Hooks utilitários (sem necessidade de UI — corretos)

Estes 24 hooks são **primitivas de infraestrutura** consumidas por outros componentes. Não devem ter UI própria.

`useDebounce` · `useLocalStorage` · `useMediaQuery` · `useBreakpoint` · `useDeviceDetection` · `useKeyboardShortcuts` · `useKeyboardNavigation` · `useNetworkStatus` · `useInstallPrompt` · `useOfflineSync` · `useConfetti` · `useSoundFeedback` · `useSwipeBack` · `usePrefetchRoutes` · `useCountUp` · `usePagination` · `useFilters` · `useZodForm` · `useTableOptimization` · `useOptimizedQueries` · `useViews` · `useMeta` · `usePermissions` · `useReauth`

✅ **Status: 100% adequado** — nenhuma ação necessária.

---

## 🗺️ Mapa de cobertura visual

```
                    Cobertura UI por camada

Hooks domínio       ████████████████████░  98.9%  (1 órfão: useBudget)
Componentes-painel  ██████████████████░░░  90.0%  (11 sub-tabs sem rota)
Edge Functions      ██████████████████░░░  92.2%  (3 cron sem painel usuário)
Hooks utilitários   █████████████████████ 100.0%  (corretos sem UI)
                    ─────────────────────
GERAL               ████████████████████░  95.4%
```

---

## 🚀 Roadmap sugerido — Lote P16

### 🔥 Alto impacto (semana 1)

1. **Página `/orcamentos`** consumindo `useBudget` (cards + Recharts + CRUD)
2. **11 rotas tributárias dedicadas** (`/tributario/split-payment`, `/tributario/incentivos`, etc.) + grupo "Reforma Tributária" no sidebar com sub-itens
3. **Página `/inteligencia`** consolidando `HealthScoreCard` + `CentroAcoesInteligentes` + `AnomaliasDetectadasPanel` (versão usuário, filtrada por empresa) para usuário financeiro

### 🟡 Médio impacto (semana 2)

4. Aba "Scoring & Risco" em `/clientes` destacando `ScoringClientesPanel`
5. Painel "Meus resumos semanais" em `/relatorios` (filtrar `resumos_executivos_semanais` por usuário)
6. Painel "Histórico de envios" em `/relatorios/agendados`

### 🔵 Baixo impacto (semana 3)

7. Visão admin consolidada de `PortalClientePanel` (todos os tokens ativos)
8. Promover `MetasFinanceirasPanel` e `AlertasPreditivosPanel` a widgets default no Dashboard
9. Página `/tributario/fechamento-mensal` dedicada para o `AssistenteFechamentoMensal`

---

## 📎 Referências

- 📘 [FUNCIONALIDADES_SISTEMA.md](./FUNCIONALIDADES_SISTEMA.md) — inventário completo (100% das features)
- 🛠️ `/admin/system-health` — observabilidade SLO/Anomalias/Cron
- 🧪 [Auditoria P15](../.lovable/memory/quality/auditoria-testes-p15.md) — baseline de qualidade

---

**Conclusão:** o sistema tem **arquitetura madura e código robusto**. Os gaps de UI são pontuais e resolvíveis com **~3 sprints de exposição** (rotas, sidebar, deep-links). Após P16, a cobertura projetada chega a **~99.5%** (apenas hooks utilitários permaneceriam intencionalmente sem UI).

## ⚠️ Backend ausente (gap inverso: UI existe, edge function não)

| Função invocada   | Onde                                            | Status                                                                                                                                                                                                                                                                                                                                       |
| ----------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api-keys-manage` | `src/hooks/useApiKeys.ts` → página `/admin/api` | **Implementada no repositório em 2026-09-10; requer deploy da Edge Function.** Cria credencial de 256 bits, persiste somente SHA-256, exige admin com vínculo ativo à empresa e devolve o segredo uma única vez. A autenticação de APIs externas continua dependente de endpoint específico por integração; não existe API pública genérica. |

## ⏸️ Placeholders conscientes — UI existe, dependência externa não

Reconferido em **2026-12-13** varrendo `src/**/*.tsx` por `Em breve`, `TODO`, `FIXME` e
`implementar depois`. Sobraram **quatro** pontos, todos bloqueados por terceiros — nenhum é
trabalho de agente interrompido:

| Onde                                                      | O que está desligado                                  | Por que não dá para ligar hoje                                                                                                    |
| --------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/reforma-tributaria/ExportacaoSPED.tsx:42` | tipo de arquivo **EFD-IBS/CBS** (`disponivel: false`) | leiaute não publicado pela RFB; a apuração assistida (art. 46, Decreto 12.955/2026, Res. CGIBS 6/2026) substitui a EFD até 2027   |
| `ExportacaoSPED.tsx:54`                                   | **DCTF**                                              | depende do leiaute oficial e do calendário de entrega vigente                                                                     |
| `ExportacaoSPED.tsx:60`                                   | **PER/DCOMP**                                         | é pedido eletrônico no e-CAC; não existe API pública para gerar/transmitir                                                        |
| `src/components/documentos/AssinaturaDigital.tsx:106`     | botão **Enviar para Assinatura** desativado           | nenhum provedor de assinatura eletrônica contratado; o botão fica `disabled` em vez de simular sucesso (auditoria 05/12, item 41) |

O que **está** disponível no seletor do SPED é `EFD-Contribuições`, e ele gera o arquivo de
verdade. Os três tipos acima aparecem com badge "Em breve" apenas para o operador saber que a
modalidade existe no produto.

### Dados faltantes que limitam a recomendação tributária

O assistente de CNPJ (`EmpresaActionPicker`) está ligado em contas a pagar, contas a receber e
boletos, mas duas colunas que o motor de recomendação sabe usar **não existem** em
`public.empresas` (conferido no pooler de produção em 2026-12-13):

- `rbt12` — não está em `empresas`. A fonte real é `regimes_simulados.rbt12`, lida por
  `useRbt12PorEmpresa` (`src/hooks/financial/useRbt12PorEmpresa.ts:20`) e injetada nos formulários.
  Empresa que nunca simulou regime fica sem RBT12, e então o motor não projeta o sublimite de
  R$ 4,8M do Simples (`src/lib/tributario/recomendar-empresa.ts:102`).
- `credito_icms` — não existe e não tem fonte. O critério de crédito acumulado
  (`recomendar-empresa.ts:89`) fica inerte até a coluna ser criada e passar a ser preenchida.

Nenhum dos dois quebra a sugestão: ela apenas decide com menos informação.
