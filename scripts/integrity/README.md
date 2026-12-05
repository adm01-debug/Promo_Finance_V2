# Integrity Suite

Testes pós-deploy contra o projeto Supabase de **staging**. Executados via `run.sh` ou pelo orquestrador `../staging-migrate.sh`.

## Estrutura

| Arquivo                                   | O que valida                                                                                                                                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01_schema.sql`                           | Contagens de tabelas/views/índices/funções/policies, extensões, partições mensais                                                                                                                              |
| `02_rls.sql`                              | RLS habilitado em 100%, sem policies `true`, tabelas escopadas referenciam `auth.uid`/`has_role`, views com `security_invoker=true`                                                                            |
| `03_grants.sql`                           | `anon` só com `SELECT` em whitelist; `service_role` com privilégios completos; `authenticated` com `SELECT` onde há policy                                                                                     |
| `04_endpoints.sh`                         | Smoke HTTP das Edge Functions críticas (`health`, `cnpja-lookup`, `expert-agent`, `asaas-webhook`, `get-mapbox-token`)                                                                                         |
| `05_crons.sql`                            | 33 jobs ativos, schedules batendo com o baseline, execução recente do job de 1 min                                                                                                                             |
| `06_secdef.sql` … `15_views_pii_rpcs.sql` | Gates #27–#35 e regressões de hardening (SECURITY DEFINER, EXECUTE por allowlist `baseline/allowed-secdef-exec.json`, escopo de tenant, views, índices, PII, retenção)                                         |
| `16_isolamento_empresa.sql`               | Inventário do isolamento multi-empresa (ACH-DB-01): tabelas com `empresa_id` cujas policies não citam `empresa_acessivel(`. Baseline 51, medido em 2026-12-03                                                  |
| `17_drift_20260508200043.sql`             | Drift da migration `20260508200043` (ACH-INT-02): mede, objeto por objeto (coluna, índice, função, trigger, policy), o que o arquivo promete e o banco não entregou. `fail` é o esperado até as etapas 139–141 |
| `run.sh`                                  | Executa todos os passos `NN_*.sql\|sh` em ordem e agrega JSONL. Exit code = número de fails (teto 255); passo que não roda vira `<passo>.execucao` em `fail`                                                   |
| `dump-baseline.sh`                        | Regera `baseline/*.json` a partir de `PROD_DB_URL` (somente leitura)                                                                                                                                           |

## Rodar manualmente

```bash
export STAGING_DB_URL=... STAGING_PROJECT_REF=... STAGING_ANON_KEY=...
export TEST_ADMIN_JWT=...  # opcional — sem ele, endpoints autenticados ficam "unverified"
bash scripts/integrity/run.sh
```

Status possíveis: `pass`, `fail`, `unverified`. `unverified` nunca é declarado como aprovado — o relatório mostra separadamente.

## Baselines

Arquivos em `baseline/` são **versionados**. Qualquer PR que altere schema/RLS/GRANT deve regerar via `dump-baseline.sh` e commitar as mudanças no mesmo PR, caso contrário staging quebra.

A `allowed-public-tables.json` é uma whitelist **manual** — só tabelas explicitamente públicas (catálogo, health, etc.). Nunca sobrescrita pelo dump.

## Quem roda no CI

| Passo                                            | Workflow                                                                                                                                                                |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `02_rls.sql`                                     | `.github/workflows/ci.yml` · step **Gate #29 — Cobertura de RLS e default-deny**                                                                                        |
| `07_exec_grants.sql`                             | `.github/workflows/ci.yml` · step **Gate #28 — Superfície de execução das SECURITY DEFINER**                                                                            |
| `14_retencao.sql`                                | `.github/workflows/ci.yml` · step **Gate #35 — Governança de retenção de dados**                                                                                        |
| `01`, `03`–`06`, `08`–`13`, `15`–`17` e `run.sh` | **não ligados** — ver `docs/qa/04-PLANO.md` (etapas 038 e seguintes). O `17` é medidor de drift: em CI ele só vira gate depois que as etapas 139–141 fecharem os `fail` |

`02_rls.sql` recebe `-v allow_public` e `07_exec_grants.sql` recebe `-v allowed_secdef`; sem essas variáveis o psql aborta no passo (ver `run.sh`). Os steps falham o build com `grep -P '\tfail\t'`, e sem o secret `PROD_DB_URL` o workflow registra os gates como **inconclusivos** — nunca como aprovados.
