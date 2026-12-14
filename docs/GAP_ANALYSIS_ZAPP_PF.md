# GAP ANALYSIS — Zapp_Web_V2 -> Promo_Finance_V2

Comparação dos ativos de engenharia (scripts, workflows e scripts npm) do
`Zapp_Web_V2` contra o `Promo_Finance_V2`. Objetivo: recuperar ferramentas de
CI/automação que existem no projeto irmão e ainda faltam aqui, sem importar
nada específico do domínio WhatsApp.

Dados coletados em 2026-12-13 a partir de:

- `~/projetos/Zapp_Web_V2/scripts` (2223 arquivos)
- `~/projetos/Promo_Finance_V2/scripts` (247 arquivos)
- `.github/workflows/*.yml` de ambos
- `scripts` de `package.json` de ambos (37 vs 52 entradas)

## 1. Diretórios de scripts

Presentes nos dois lados:

`ai-context`, `ci`, `db`, `edge-deploy`, `graphify`, `inventario`, `maintenance`,
`regras_negocio`, `supabase_snapshot`

Só no Promo_Finance_V2 (não replicar de volta):

`a11y`, `admin`, `auditoria-financeira`, `data`, `healthcheck`, `integrity`,
`rfb`, `security`

Só no Zapp_Web_V2:

| Diretorio | Classificação | Observação |
| --- | --- | --- |
| `mutation` | **falta** | `run-mapa.mjs` gera mapa de mutação dos testes; útil para medir cobertura real |
| `recuperacao-branches` | **falta** | rotina de resgate de trabalho em branches órfãs, alinhada à regra de zero perda |
| `db-audit` | **falta** | `supabase-usage-guard.mjs` + `check-migration-drift.mjs`; o PF cobre parte com `schema-drift.yml` e `supabase-linter.yml`, mas não o guard de uso de client |
| `db-tests` | **falta** | testes de banco isolados |
| `e2e-isolated` | **falta** | execução e2e com banco isolado; o PF tem specs mas sem harness próprio |
| `eslint` | parcial | o PF roda eslint direto no `ci.yml` com catraca `lint:strict` |
| `qa` | **falta** | checklists automatizados de QA |
| `ui-audit` | parcial | o PF tem `scripts/a11y` |
| `catalog` | não-aplica | valida plano de catálogo WhatsApp |
| `talkx` | não-aplica | domínio WhatsApp |
| `team-chat` | não-aplica | domínio WhatsApp |
| `tarefas` | não-aplica (verificar) | dependente de `check-promo-tarefas`, que já existe no PF |
| `vercel` | parcial | PF usa Vercel apenas via secrets do workflow |
| `docs`, `ia`, `lib` | não-aplica | utilitários internos do Zapp |

## 2. Scripts npm ausentes no Promo_Finance_V2

Foram adicionados nesta rodada (todos com alvo já existente no repo):

- `typecheck` -> `tsc --noEmit`
- `check:promo-tarefas` -> `node scripts/check-promo-tarefas.mjs`
- `contexto:ia` -> `node scripts/ai-context/gerar.mjs --out docs/contexto/codigo`
- `contexto:ia:test` -> `node --test scripts/ai-context/gerar.unit.mjs`

Continuam ausentes por dependerem de código que só existe no Zapp:

| Script npm | Alvo no Zapp | Motivo para não portar agora |
| --- | --- | --- |
| `db:guard` | `scripts/db-audit/*` | requer portar o diretório inteiro |
| `implicit-any-check` | `scripts/ci/implicit-any-ratchet.mjs` | PF usa `scripts/ci/typecheck-strict-baseline.sh` |
| `mutation:mapa` | `scripts/mutation/run-mapa.mjs` | requer portar o diretório |
| `test:contracts` | `vitest.contracts.config.ts` | PF tem matriz de conformidade em `scripts/ci` |
| `graph:setup` / `graph:update` | `graphify` CLI | PF usa `scripts/graphify` + `graphify.yml` |
| `ci:local` / `ci:local:rapido` | `scripts/ci/ci-local.mjs` | conveniência local; não bloqueia CI |
| `test:watch` | `vitest --watch` | conveniência local |

## 3. Workflows

Somente no Zapp_Web_V2:

| Workflow | Classificação |
| --- | --- |
| `branch-hygiene-audit.yml` | **portado na PR #991** — auditoria semanal de branches órfas (regra de zero perda) |
| `db-guard.yml`, `db-live-guard.yml` | parcial — `schema-drift.yml` cobre o drift; falta só o guard de uso do client |
| `e2e-baselines.yml`, `e2e-logado.yml`, `e2e-logado-isolado.yml` | **falta** — baselines visuais e e2e autenticado |
| `notifica-falha-main.yml` | **falta** — notificação de falha na main |
| `scorecard.yml` | **falta** — scorecard de saúde do repo |
| `types-sync.yml` | **já coberto** — `schema-drift.yml` regenera os tipos e abre PR quando divergem |
| `vercel-env-cleanup.yml` | **falta** — limpeza de env na Vercel |
| `front-release-targets.yml` | parcial — PF não usa release targets |
| `e2e-talkx.yml`, `talkx-status-regen.yml`, `check-talkx-pr-body.yml`, `crm-sync-worker.yml` | não-aplica |
| `deploy-functions.yml` | equivalente a `functions-deploy.yml` |
| `db-migrate.yml` | equivalente a `prod-migrate.yml` + `staging-migrate.yml` |
| `targeted-ledger-evidence.yml` | equivalente a `migration-ledger.yml` |

Somente no Promo_Finance_V2 (mais maduro, manter):

`actionlint.yml`, `deno-tests.yml`, `estado-real.yml`, `inventario-estado.yml`,
`rfb-upstream-watch.yml`, `schema-drift.yml`, `supabase-admin-ops.yml`,
`supabase-linter.yml`, `staging-migrate.yml`, `prod-migrate.yml`

## 4. Ações recomendadas (ordem de impacto)

1. ~~Portar `branch-hygiene-audit.yml`~~ — **feito na PR #991**.
2. **Não portar** `scripts/mutation/run-mapa.mjs`: apesar do nome genérico, o
   arquivo é específico do módulo de mapa do Zapp (alvos
   `src/components/inbox/location-picker/**` e `src/lib/mapbox*`, mutações
   E21-M1/E21-M3/E21-M4/F3-abort/F3-empty/F3-retry, `EQUIVALENTES_DECLARADOS`
   próprios). Portar o arquivo não mede nada aqui. O que vale é a
   **metodologia** — baseline obrigatório, INFRA/INCONCLUSIVO nunca contam como
   mutante morto, sobrevivente reprova a rodada, restauração byte a byte — que
   exige um alvo novo no Promo_Finance_V2 (candidato natural:
   `src/lib/tributario/motor/**`, que tem suíte e regra de negócio densa). Isso é
   trabalho novo, não recuperação de outro agente; fica registrado como tal.
3. **Não portar** `scripts/db-audit`: são 6 MB de shell acoplados ao schema do
   Zapp (`admin-cron-jobs-rpc.test.sh`, `*_zapp*.sh`), gerariam falso positivo
   aqui. O valor real — drift de migration — já está em `schema-drift.yml`, e
   o lint de RLS em `supabase-linter.yml`.
4. ~~Portar `types-sync.yml`~~ — **já coberto** por `schema-drift.yml`, que
   regenera `src/integrations/supabase/types.ts` e abre PR no diff.
