# Deployment Guide

## Pré-requisitos

- Node.js 22.12+ (`package.json` `engines`); Vercel roda Node 24.x
- Bun
- Conta Vercel (time `promo-brindes-2027`)
- Projeto Supabase: `bwwbeyolnnzppeuhgkcd`

## Deploy Vercel (produção)

O projeto está linkado ao repositório `adm01-debug/Promo_Finance_V2`.
Qualquer merge em `main` dispara deploy automático.

### Variáveis de ambiente necessárias

Apenas as listadas em `src/config/env.ts` entram no bundle.
Configure no painel Vercel (Settings → Environment Variables):

```
VITE_SUPABASE_URL                  # obrigatória — valida com Zod no boot
VITE_SUPABASE_PUBLISHABLE_KEY      # obrigatória — chave sb_publishable_…
VITE_SUPABASE_PROJECT_ID           # obrigatória — ref 20 chars
VITE_BLING_CLIENT_ID               # opcional — OAuth Bling
VITE_VAPID_PUBLIC_KEY              # opcional — web push; privada vai no vault
```

> **Não adicione variáveis de backend (SMTP, Bitrix24, etc.) na Vercel.**
> Este é um SPA Vite estático — não existe runtime Node.js na Vercel.
> Variáveis de edge functions vivem no vault do Supabase.

### Deploy manual (emergencial)

```bash
bun install --frozen-lockfile
bun run build
# Upload dist/ para Vercel via CLI ou dashboard
```

### Deploy Automático

Cada push em `main` dispara workflow:
1. Run tests
2. Build production
3. Deploy Vercel via integração GitHub

## Supabase Edge Functions

Secrets das edge functions vivem no vault:
`supabase.com/dashboard/project/bwwbeyolnnzppeuhgkcd/settings/vault`

Inventory completo em `.env.example` (seção EDGE FUNCTIONS).

### O deploy de função NÃO é automático (e isso já custou 68 versões paradas)

`functions-deploy.yml` só roda por `workflow_dispatch`, uma função por vez
(`scripts/migrate-functions.sh --only <fn>`). Merge na `main` **não** publica
edge function: o código novo fica no repositório e a produção continua na versão
antiga, sem aviso.

Medição de 2026-12-14: 68 das 123 funções ativas rodavam o build de 2026-12-01,
enquanto a `main` já tinha correções mescladas e verdes — inclusive
`external-data` com 1.466 erros em 7 dias (`count: 'exact'` estourando o
statement timeout, corrigido na #987 e nunca publicado). O lote foi publicado
com `scripts/migrate-functions.sh` (68/68 OK, `STOP_ON_FAIL=1`), e desde então
não houve erro de edge function nem cron falho.

O schema de produção estava em dia na mesma data: 1.244 migrations aplicadas
para 1.244 no repositório, sem diferença de versão — o atraso era só de código.

Antes de publicar lote, rode o mesmo pré-check do workflow:
`bash scripts/security/test-functions-deploy.sh` e
`python3 scripts/security/test-supabase-config.py`.

## GitHub Actions

Secrets necessários para o CI (`.github/workflows/README.md`):
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_ACCESS_TOKEN` (PAT sbp\_… para CLI)
- `CI_GATE_LOG_SECRET` (par com vault do Supabase)
- `E2E_USER_EMAIL`, `E2E_USER_PASSWORD`
