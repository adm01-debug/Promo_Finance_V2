# Runbook Operacional — Promo Finance

Procedimentos de resposta a incidentes para os fluxos críticos do sistema.

---

## 1. Cron job falhou ou não executa

**Sintoma**: Alertas tributários não foram gerados; usuários reclamam de avisos atrasados.

**Diagnóstico**:
1. Acessar painel admin → Configurações → Cron Jobs.
2. Inspecionar histórico via `get_cron_run_history('gerar-alertas-tributarios-diario', 20)`.
3. Verificar coluna `status` (`succeeded` / `failed`) e `return_message`.

**Resolução**:
- **Job inativo**: chamar `toggle_cron_job(jobid, true)`.
- **Erro de permissão (`pg_net`)**: validar que a extensão está habilitada no schema `extensions` (ver `mem://security/manual-configuration-requirements`).
- **Edge Function falhando**: ver seção 2 abaixo.
- **Backlog acumulado**: chamar manualmente `gerar_alertas_vencimento()` para forçar execução.

---

## 2. Edge Function timeout ou erro 500

**Sintoma**: Operações tributárias travam; logs frontend mostram falha em chamadas a `gerar-alertas-tributarios`, `simular-regimes`, etc.

**Diagnóstico**:
1. Logs da Edge Function via painel Lovable Cloud → Backend → Functions.
2. Procurar `JSON.stringify({level: "error", ...})` (logging estruturado).
3. Validar `frontend_error_logs` para correlacionar com erros do cliente.

**Resolução**:
- **Timeout em chamada externa**: a função usa `AbortController` com 30s; se persiste, aumentar timeout ou ativar fallback.
- **Erro 429 (rate limit)**: já há retry com backoff exponencial (3 tentativas: 500ms, 1s, 2s). Verificar quotas.
- **Erro 500 inesperado**: o `try/catch` top-level garante CORS sempre. Inspecionar `return_message` no payload de erro.

---

## 3. RLS bloqueando usuário legítimo

**Sintoma**: Usuário relata "permission denied" ou tela em branco em página onde deveria ter acesso.

**Diagnóstico**:
1. Confirmar role atual via `SELECT * FROM user_roles WHERE user_id = '<uid>'`.
2. Inspecionar policies da tabela bloqueada via Supabase → Authentication → Policies.
3. Validar uso correto de `has_role()` e `has_any_role()` (security definer).

**Resolução**:
- **Role faltando**: `INSERT INTO user_roles (user_id, role) VALUES ('<uid>', 'financeiro')`.
- **Policy mal definida**: jamais usar `auth.uid()` dentro de subquery em policy — sempre via função security definer.
- **Cache de sessão**: pedir ao usuário fazer logout/login para refresh do JWT.

---

## 4. Telemetria de erros frontend (`frontend_error_logs`)

**Como consultar**:
```sql
-- Erros mais recentes (admin only)
SELECT created_at, message, url, severity, user_id
FROM frontend_error_logs
ORDER BY created_at DESC
LIMIT 50;

-- Top 10 erros por frequência
SELECT message, COUNT(*) as ocorrencias
FROM frontend_error_logs
WHERE created_at > now() - INTERVAL '7 days'
GROUP BY message
ORDER BY ocorrencias DESC
LIMIT 10;
```

**Limpeza**: admins podem `DELETE FROM frontend_error_logs WHERE created_at < now() - INTERVAL '90 days'`.

---

## 5. Integrações externas (Bling, ASAAS, Bitrix)

Cada integração tem sua própria estratégia de resiliência (ver `mem://integrations/bling-erp-v3-estrategia-e-resiliencia`).

**Diagnóstico geral**:
- `bling_sync_logs`, `bling_webhook_events`, `asaas_payments`, `bitrix_sync_logs`.
- Status `falhou` + `mensagem_erro` indica causa.

**Resolução**:
- **Token expirado (Bling/Bitrix)**: refresh automático configurado; se persiste, regerar via OAuth.
- **Webhook não recebido**: validar URL configurada no provedor + secret token.

---

## 6. Rotação de secrets (vault Lovable Cloud)

Secrets em produção **não** vivem em arquivos `.env` — ficam no vault do Lovable Cloud (Backend → Secrets). O `.env.example` documenta apenas o formato para desenvolvimento local.

**Secrets ativos no vault (auditoria 2026-07-17)**:

| Secret | Escopo | Cadência | Como rotacionar |
|---|---|---|---|
| `DEEPSEEK_API_KEY` | Gateway de IA (17 Edge Functions de IA) | 90 dias ou incidente | platform.deepseek.com -> API keys -> `supabase secrets set DEEPSEEK_API_KEY=...` -> confirmar a funcao de IA respondendo -> so entao revogar a chave antiga |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Injetados automaticamente | Não rotacionar manualmente | Gerenciados pela conexão Cloud |
| `EXTERNAL_SUPABASE_URL` / `EXTERNAL_SUPABASE_SERVICE_ROLE_KEY` | Proxy CRM externo | 180 dias | Gerar nova service_role no projeto externo → `update_secret` no vault |
| `RESEND_API_KEY` | Envio de email transacional/relatórios | 180 dias | Dashboard Resend → API Keys → Create → revogar antiga → `update_secret` |
| `MAPBOX_ACCESS_TOKEN` | Geocoding / mapas / heatmap | 365 dias | Dashboard Mapbox → Tokens → Rotate → `update_secret` |
| `ASAAS_WEBHOOK_TOKEN` | HMAC do webhook Asaas | 90 dias ou incidente | Gerar UUID v4 → configurar no painel Asaas → `update_secret` no mesmo turno |
| `BLING_WEBHOOK_SECRET` | HMAC do webhook Bling | 90 dias ou incidente | Idem Asaas, no painel Bling |
| `BITRIX24_WEBHOOK_TOKEN` | HMAC do webhook Bitrix24 | 90 dias ou incidente | Idem, no painel Bitrix24 |
| `ZAPP_AVISO_SEGREDO` | HMAC do aviso de falha no chat interno do Zapp | 180 dias ou incidente | Gerar valor novo → gravar aqui e em `AVISO_SISTEMA_SEGREDO_FINANCE` no Zapp no mesmo turno → usar "Testar agora" na tela inicial do administrador |
| `ZAPP_MENSAGENS_SECRET` | Autentica o recado da máquina (`x-cron-secret`) na porta única de mensagens do Zapp Web V2 | 180 dias ou incidente | Gerar novo valor no Zapp (`EXTERNAL_SEND_SECRET`) → `update_secret` aqui e lá no mesmo turno → confirmar um recado de teste → revogar o antigo |

**Procedimento padrão de rotação**:
1. Gerar novo valor no provedor externo (mantém o antigo ativo).
2. `update_secret` no vault com o novo valor.
3. Aguardar propagação (~30s) e testar Edge Function afetada.
4. Revogar valor antigo no provedor.
5. Registrar no changelog interno (data, secret, operador).

**Rotação de emergência (secret comprometido)**:
1. Revogar imediatamente no provedor (invalida o antigo).
2. `update_secret` com o novo valor.
3. Auditar `webhook_events`, `webhooks_log`, `auth_logs` das últimas 24h.
4. Notificar equipe de segurança.

**Nunca**: commitar valores reais em `.env`, colar em chat, expor em logs (`console.log` de secrets já é bloqueado por `console-guard.ts` em produção).

---

## Contatos

- Banco de dados: painel Supabase do projeto.
- Logs Edge Functions: painel Lovable Cloud → Backend.
- Suporte interno: equipe DevOps Promo Brindes.


---

## §7 · Migração de schema entre projetos Supabase

Para clonar schema + RLS/policies + índices de um projeto Supabase para outro (sem dados, sem Edge Functions), seguir o passo a passo em [`docs/MIGRATION_CHECKLIST.md`](./MIGRATION_CHECKLIST.md).

Resumo das 8 fases:
1. Preparação da origem (lint, diff, snapshot, listar extensions/publications)
2. Preparação do destino (link CLI, habilitar extensions, backup vazio)
3. Aplicação das 356 migrations via `supabase db push`
4. Validação de RLS/policies (linter + pgTAP)
5. Validação de índices (contagem, parciais, `ANALYZE`)
6. Partições mensais + publications do Realtime
7. Diff schema-only origem × destino
8. Rollback controlado se qualquer validação reprovar

Rodar sempre em janela de manutenção a partir da Fase 3.

---

## §8 · Deploy de Edge Functions + Cron Jobs em projeto destino

Complementa §7. Após schema aplicado e secrets criados no destino, usar os scripts em [`scripts/`](../scripts/README.md):

1. **Edge Functions (87)** — `scripts/migrate-functions.sh`
   - Env: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, opcional `REQUIRED_SECRETS`
   - Descobre functions em `supabase/functions/*`, respeita `verify_jwt` do `config.toml`
   - Log JSONL em `/tmp/deploy-log-*.jsonl`
   - Suporta `--dry-run` e `--only fn1,fn2`

2. **Cron Jobs (13)** — `scripts/migrate-cron-jobs.sh` + `migrate-cron-jobs.sql`
   - Env: `DEST_DB_URL`, `PROJECT_REF`, `ANON_KEY`
   - Idempotente (unschedule condicional antes de recriar)
   - Valida ao final que `cron.job` contém as 13 entradas

Ordem obrigatória: **§7 (schema)** → **§6 (secrets)** → **§8 functions** → **§8 crons**.

Validação pós-corte:
- `supabase functions list --project-ref $REF` → 87 funções
- `SELECT jobname, active FROM cron.job` → 13 linhas, todas `active = true`
- Smoke test HTTP em uma function pública (ex.: `cnpja-lookup`) retorna 200

---

## §9 · Fluxo de migração para staging com testes de integridade

Automatiza §7 + §8 e adiciona uma suite de validação pós-deploy que trava o pipeline se schema, RLS ou endpoints críticos divergirem.

Detalhes completos em [`docs/STAGING_MIGRATION.md`](./STAGING_MIGRATION.md).

**Entrypoint:** `scripts/staging-migrate.sh` (também disponível via GitHub Actions em `.github/workflows/staging-migrate.yml`).

Fases: `preflight → baseline → schema → secrets → functions → crons → integrity → summary`.

Suite de integridade (`scripts/integrity/`):
- `01_schema.sql` — contagens, extensões, partições
- `02_rls.sql` — RLS 100%, sem `USING (true)`, tabelas escopadas com `auth.uid`/`has_role`
- `03_grants.sql` — matriz role × privilege
- `04_endpoints.sh` — smoke HTTP de 7 Edge Functions críticas
- `05_crons.sql` — 14 jobs ativos, schedules e execução recente

Status possíveis: `pass`, `fail` (trava CI), `unverified` (nunca declarado como aprovado).

Baselines versionados em `scripts/integrity/baseline/`. Qualquer PR de schema/RLS/GRANT deve regerar via `scripts/integrity/dump-baseline.sh` e commitar no mesmo PR.

## §10 · Migração de dados PROD → STAGING (opcional)

Cópia seletiva de dados com allowlist declarativa, blacklist automática de logs/telemetria, checkpoint por tabela e rollback via snapshot.

Detalhes completos em [`docs/DATA_MIGRATION.md`](./DATA_MIGRATION.md).

**Entrypoint:** `scripts/data-migrate.sh` (também disponível via `staging-migrate.sh --with-data`).

Fluxo: `preflight → plan → init-run → snapshot+copy → verify → finalize`.

Componentes:
- `scripts/data/tables.yaml` — allowlist por grupo (catálogos, identidade, cadastros, transacional 90d)
- `scripts/data/checkpoint.sql` — schema `_migration` (runs, checkpoints, snapshots, gc)
- `scripts/data/copy-table.sh` — worker `COPY … TO STDOUT | COPY … FROM STDIN`
- `scripts/data/rollback.sh` — `TRUNCATE + INSERT SELECT` do snapshot, por tabela
- `scripts/data/verify.sh` — count + hash md5 amostra + estrutura de FK

Guard-rails: `PROD_DB_URL` é somente leitura; aborta se `PROD_DB_URL == STAGING_DB_URL` ou `STAGING_PROJECT_REF == PROD_PROJECT_REF`. PII sensível na blacklist por padrão.

## §11 · Healthcheck pós-corte (comportamental)

Última fase do `staging-migrate.sh`, executada após `integrity`. Enquanto a suite de integridade valida **estrutura** (schema, RLS, grants), o healthcheck valida **comportamento** — em execução real, com relógio e efeitos observáveis.

Detalhes completos em [`docs/HEALTHCHECK.md`](./HEALTHCHECK.md).

**Entrypoint:** `scripts/healthcheck/run.sh` (também via `staging-migrate.sh`, opt-out `--skip-healthcheck`).

Checks:
- `01_webhooks.sh` — POST válido → 2xx, POST inválido → 401/403, persistência em `webhooks_log`, DLQ vazia (asaas, bitrix24, whatsapp, bling)
- `02_crons.sql` — `cron.job` ativo + execuções `succeeded` em `cron.job_run_details` (15 min), sem `failed/failure`
- `03_realtime.mjs` — assina `postgres_changes` em `webhook_events` e `alerts`, insere linha sintética via service_role, mede latência (teto 5s)
- `04_events.sh` — publica evento em `webhook_events` e verifica propagação para `n8n_dispatch_logs` / `alerts` (30s)

Guard-rails: aborta se `STAGING_PROJECT_REF == PROD_PROJECT_REF`; todo dado sintético carrega `healthcheck_run_id = $RUN_ID` (UUID por run); `trap cleanup EXIT` remove essas linhas de `webhook_events`, `webhooks_log`, `alerts`, `n8n_dispatch_logs`.

`unverified` (sem secret do provedor, cron de baixa frequência sem tick na janela, service_role indisponível) nunca conta como aprovação, mas não trava — é sinal para provisionar o pré-requisito.
