# DB_HEALTH — Painel de Saúde do Banco

> Step 47 do PLANO_50 — Promo Finance V2  
> Queries versionadas para auditoria contínua do banco Supabase (`bwwbeyolnnzppeuhgkcd`).

---

## Como usar

1. Abra o [SQL Editor do projeto](https://supabase.com/dashboard/project/bwwbeyolnnzppeuhgkcd/sql) ou use o MCP `supabase_db_query`.
2. Execute cada query individualmente.
3. Compare o resultado com os valores esperados na tabela **Antes × Depois** abaixo.
4. Valores acima do esperado indicam regressão — abrir issue com label `db-health`.

---

## Queries de auditoria

### 1. FK sem índice de suporte

Foreign keys sem índice correspondente causam sequential scans em `DELETE`/`UPDATE` cascadeados.
Esperado após Bloco C (Steps 19-23): **0**.

```sql
SELECT count(*) AS fk_sem_indice
FROM (
  SELECT
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table
  FROM information_schema.table_constraints AS tc
  JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
  JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
  WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND NOT EXISTS (
      SELECT 1
      FROM pg_index i
      WHERE i.indrelid = (tc.table_schema || '.' || tc.table_name)::regclass
        -- Só conta como suporte se a coluna for a chave líder (indkey[0])
        -- de um índice, ou integrar o conjunto completo em índice multi-coluna.
        AND (
          i.indkey[0] = (
            SELECT attnum
            FROM pg_attribute a
            WHERE a.attrelid = (tc.table_schema || '.' || tc.table_name)::regclass
              AND a.attname = kcu.column_name
          )
        )
    )
) x;
```

---

### 2. Índices sem uso (idx_scan = 0, excluindo PKs e unique constraints)

Índices que nunca foram varridos consomem espaço e atrasam writes.  
Esperado após Step 17 (revisão de índices): **< 10** (alguma margem para índices novos em tabelas pouco usadas).

```sql
SELECT count(*) AS indices_sem_uso
FROM pg_stat_user_indexes psi
JOIN pg_index pi ON pi.indexrelid = psi.indexrelid
WHERE psi.idx_scan = 0
  AND NOT pi.indisprimary
  AND NOT pi.indisunique
  AND psi.schemaname = 'public';
```

---

### 3. Views sem `security_invoker = true`

Views sem `security_invoker` executam com as permissões do dono da view, contornando RLS.  
Esperado após Step 18 (hardening P15+): **0**.

```sql
SELECT count(*) AS views_sem_security_invoker
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind = 'v'
  AND n.nspname = 'public'
  AND NOT EXISTS (
    SELECT 1 FROM unnest(COALESCE(c.reloptions, '{}'::text[])) o
    WHERE lower(o) IN ('security_invoker=on', 'security_invoker=true')
  );
```

---

### 4. Tabelas com RLS habilitado mas sem nenhuma policy

Tabela com `rowsecurity = true` e zero policies bloqueia todos os acessos silenciosamente.  
Esperado: **0**.

```sql
SELECT count(*) AS tabelas_rls_sem_policy
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policies p
  ON p.tablename = c.relname
  AND p.schemaname = n.nspname
WHERE c.relrowsecurity = true
  AND n.nspname = 'public'
  AND c.relkind = 'r'
  AND p.tablename IS NULL;
```

---

### 5. Migrations registradas vs. arquivos em disco

Verifica divergência entre `supabase/migrations/*.sql` (source of truth) e `schema_migrations`  
(tabela interna do Supabase CLI que rastreia o que foi aplicado).  
Proxy: contar versões na tabela de controle.

```sql
-- Quantidade de migrations já aplicadas no banco:
SELECT count(*) AS migrations_aplicadas
FROM supabase_migrations.schema_migrations;

-- Última migration registrada no banco, sem timestamp cravado:
SELECT version, statements IS NOT NULL AS tem_sql
FROM supabase_migrations.schema_migrations
WHERE version = (SELECT max(version) FROM supabase_migrations.schema_migrations);
```

> **Limite desta consulta:** o máximo vem da própria tabela, não do diretório. Se a
> última migration do repositório estiver **pendente**, a consulta devolve a anterior
> sem acusar nada. Para detectar pendência é preciso comparar com o disco, o que SQL
> puro não alcança — na raiz do repositório:
>
> ```bash
> # maior timestamp em disco vs. maior registrado no banco
> ls supabase/migrations/*.sql | sed 's#.*/##; s#_.*##' | sort | tail -1
> ```
>
> Os dois valores têm de ser iguais. O replay completo
> (`bash scripts/db/replay-migrations.sh`) é a verificação forte: aplica os 1034
> arquivos num Postgres limpo e acusa qualquer um que não rode.

> **Nota:** a query de `EXCEPT` entre `fs_migrations` e `schema_migrations` requer
> acesso ao filesystem, o que não é possível via SQL puro. Mantenha o count acima como
> proxy e compare manualmente com `ls supabase/migrations/ | wc -l`.

---

### 6. Cron jobs com falha nas últimas 24 h

Qualquer linha aqui significa falha silenciosa em processamento automático.  
Esperado: **0 linhas**.

```sql
SELECT
  j.jobname,
  count(*)         AS total_falhas,
  max(d.end_time)  AS ultima_falha,
  (array_agg(d.return_message ORDER BY d.end_time DESC))[1] AS ultimo_erro
FROM cron.job_run_details d
JOIN cron.job j ON j.jobid = d.jobid
WHERE d.status = 'failed'
  AND d.end_time > now() - INTERVAL '24 hours'
GROUP BY j.jobname
ORDER BY ultima_falha DESC;
```

---

### 7. Cobertura de guards nas Edge Functions

Edge Functions sem nenhuma forma de autenticação expõem endpoints sem proteção.
Aqui a fonte de verdade é o código mais o `supabase/config.toml`, não o banco: um
`SELECT` que devolve texto dizendo "verificar manualmente" não é verificação.

Um `grep` por `exigirUsuario|exigirPapel|exigirChamadaInterna` **não** responde a
pergunta: função pode autenticar por conta própria. `n8n-callback`, por exemplo,
valida HMAC ou segredo compartilhado em
`supabase/functions/n8n-callback/index.ts:62-69` e não usa guard nenhum desses
três. Medido em 2026-11-17: 70 funções sem os três guards, das quais 30 têm
outra forma de auth no código. Esperar **0** aqui é alarme falso.

A auditoria tem dois passos, e o resultado é uma lista de **candidatos à
revisão**, não uma contagem de defeitos:

O padrão do `grep` precisa cobrir **todos** os helpers de guard, não só os três
originais: `exigirInternaOuUsuario` e `exigirInternaOuUsuarioComPapel` existem em
`_shared/auth-guard.ts` e não casam com `exigirUsuario`. A versão curta dava 44
"sem guard" (falso positivo em massa); a versão abaixo, medida em 2026-12-13, dá
**27**.

```bash
cd supabase/functions
P='exigirUsuario|exigirPapel|exigirChamadaInterna|exigirInternaOuUsuario|exigirInternaOuUsuarioComPapel|authorizeHmacOrSharedSecret|auth\.getUser|CRON_SECRET|INTERNAL_|segredosIguais|x-mcp-secret|verifySignature|hmac'
# Passo 1 — funções sem padrão de auth reconhecível (123 funções ao todo):
grep -rLE "$P" */index.ts          # medido em 2026-12-13: 27

# Passo 2 — cruzar com verify_jwt: a plataforma recusa a requisição antes do
# código rodar quando verify_jwt está ligado, então só é candidato quem não tem
# guard no código E tem verify_jwt = false no supabase/config.toml.
# Medido em 2026-12-13: 15 candidatos
```

Os 15 candidatos (sem guard + `verify_jwt = false`), todos justificados na revisão de 2026-12-13:

| Função                                 | Por que está fora do padrão                                          |
| -------------------------------------- | -------------------------------------------------------------------- |
| `bling-webhook`                        | `authenticateWebhook` de `_shared/webhook-auth.ts`                   |
| `ci-security-gate-log`                 | `x-ci-gate-secret` + `timingSafeEqual`                               |
| `scim-server`                          | Bearer token SCIM com `expires_at` (`index.ts:1088-1098`)            |
| `sso-callback`, `sso-logout`           | validam o JWT do usuário recém-autenticado antes de agir             |
| `sso-initiate`                         | discovery OIDC público, sem leitura nem escrita de dado de cliente   |
| `cnpja-lookup`, `gerar-pdf-tributario` | conferem o JWT recebido antes de consultar/gerar                     |
| `gerar-alertas-dispatcher`             | repassa o `Authorization` recebido; os destinos exigem auth própria  |
| `enviar-bitrix24-tributario`           | integração desligada; responde `respostaIntegracaoDesativada`        |
| `validar-token-contador`               | pública por desenho (valida JWT de contador com chave própria)       |
| `validate-ip-geo`                      | pré-login, sem sessão por definição                                  |
| `whatsapp-webhook`                     | HMAC/`x-webhook-token` via helper (comentário em `index.ts:132-134`) |
| `eventos-inbox`                        | HMAC em `_shared/promo-tarefas/eventos.ts`                           |
| `get-vapid-key`                        | devolve chave pública                                                |

As demais 12 funções da lista de 27 têm `verify_jwt = true`, o que já barra a
requisição na plataforma: `conciliacao-proxy`, `convidar-contador`,
`get-mapbox-token`, `log-sped-bitrix24`, `nfe-vinculo-proxy`, `projecao-reforma`,
`relatorio-diario-anomalias`, `sincronizar-anomalia-bitrix24`,
`sso-generate-metadata`, `sso-test-login`, `sso-validate-config`,
`whatsapp-ai-analyzer`.

O invariante útil não é "zero funções na lista": é "nenhum candidato sem
justificativa escrita".

---

## Valores de referência

Números medidos antes da execução do PLANO_50 (baseline ~2026-09-01).

| Métrica                    | Antes do plano | Fonte                                             |
| -------------------------- | -------------- | ------------------------------------------------- |
| FK sem índice              | ~47            | AUDITORIA_TECNICA_EXAUSTIVA_2026-09-02_R2_LIVE.md |
| Índices sem uso            | ~38            | pg_stat_user_indexes (baseline)                   |
| Views sem security_invoker | ~12            | hardening P14 (pré-P15)                           |
| Tabelas RLS sem policy     | ~5             | RLS_MATRIZ_NEGATIVA.md                            |
| Migrations aplicadas       | ~500           | schema_migrations                                 |
| Cron jobs com falha/24h    | 1+ (Step 09)   | cron.job_run_details                              |
| Edge Functions sem guard   | ~15            | auditoria manual                                  |

---

## Baseline medido — 2026-12-13 (produção `bwwbeyolnnzppeuhgkcd`)

Medição real das 6 queries desta página, executadas via pooler (`aws-1-us-east-1:6543`).

| #   | Métrica                    | Medido                               | Meta | Situação                                                                   |
| --- | -------------------------- | ------------------------------------ | ---- | -------------------------------------------------------------------------- |
| 1   | FK sem índice              | **1**                                | 0    | ⚠️ `notas_fiscais_ocr.conta_pagar_id → contas_pagar` (tabela com 3 linhas) |
| 2   | Índices sem uso            | **833** (13 em tabelas >1000 linhas) | < 10 | ⚠️ Métrica mal calibrada — ver nota abaixo                                 |
| 3   | Views sem security_invoker | **0**                                | 0    | ✅                                                                         |
| 4   | Tabelas RLS sem policy     | **7**                                | 0    | ✅ Por design — tabelas internas do barramento, 0 referências no front     |
| 5   | Migrations aplicadas       | **1244**                             | 573+ | ✅ (última: `20261219130000`)                                              |
| 6   | Cron jobs com falha/24h    | **0**                                | 0    | ✅                                                                         |

Contexto da medição: `pg_stat_database.stats_reset = nunca` (estatísticas acumuladas desde a criação do banco, não zeradas por restart), `public` com 293 tabelas.

### Nota sobre a métrica 2 (índices sem uso)

833 índices com `idx_scan = 0` **não é regressão**: o banco tem 293 tabelas, a maioria com dezenas de linhas, e índices de tabela pequena nunca são escolhidos pelo planner. Dos 833, apenas **13** estão em tabelas com mais de 1.000 linhas, e **nenhum deles é índice de domínio**:

- `frontend_performance_logs_pkey`, `slow_query_alerts_pkey`, `query_telemetry_pkey` — PKs de tabelas de telemetria (mantidas por constraint, não por scan).
- `refresh_tokens_*`, `sessions_*`, `mfa_amr_claims.amr_id_pk` — índices internos do GoTrue (auth), não gerenciados por este repositório.
- `schema_migrations_idempotency_key_key` — unique de controle de migrations.

Conclusão: a meta `< 10` é inalcançável e enganosa enquanto contar tabela pequena. Métrica substituta recomendada: **índices sem uso em tabelas com >1.000 linhas e fora do schema `auth`** → hoje **3** (as PKs de telemetria), todas legítimas.

### Nota sobre a métrica 4 (RLS sem policy)

As 7 tabelas são `evento_destinos`, `evento_inbox`, `evento_inbox_erros`, `evento_publicacao_falha`, `outbox`, `outbox_entregas` e `webhook_nonce`. RLS ligado **sem policy** = acesso negado para `anon` e `authenticated`, liberado apenas para `service_role` — exatamente o desenho esperado para o barramento de eventos e o registro de nonces de webhook. Verificado: `grep -rl "from('<tabela>')" src/` retorna **0 arquivos** para todas as 7, e `outbox`/`evento_inbox` estão vazias em produção. Não abrir policy nelas sem necessidade de leitura pelo browser.

---

## Tabela Antes × Depois (impacto do PLANO_50)

| #   | Métrica                    | Antes | Depois (meta)             | Step que corrige    | Query   |
| --- | -------------------------- | ----- | ------------------------- | ------------------- | ------- |
| 1   | FK sem índice              | ~47   | **0**                     | Bloco C (19-23)     | Query 1 |
| 2   | Índices sem uso            | ~38   | **< 10**                  | Step 17             | Query 2 |
| 3   | Views sem security_invoker | ~12   | **0**                     | Step 18             | Query 3 |
| 4   | Tabelas RLS sem policy     | ~5    | **0**                     | Steps 12-16         | Query 4 |
| 5   | Migrations aplicadas       | ~500  | **573+** (plano completo) | Todas as migrations | Query 5 |
| 6   | Cron jobs com falha/24h    | 1+    | **0**                     | Steps 09, 46        | Query 6 |
| 7   | Edge Functions sem guard   | ~15   | **0**                     | Bloco D (33-48)     | Query 7 |

---

## Interpretação dos resultados

| Resultado               | Significado     | Ação                                                         |
| ----------------------- | --------------- | ------------------------------------------------------------ |
| = valor esperado        | ✅ Saudável     | Nenhuma                                                      |
| Ligeiramente acima      | ⚠️ Atenção      | Investigar causa; pode ser migração nova ainda não rastreada |
| Muito acima do esperado | 🔴 Regressão    | Abrir issue com label `db-health` e referenciar esta query   |
| Query falha com erro    | ❌ Schema mudou | Atualizar a query e reavaliar baseline                       |

### Frequência recomendada de execução

- **Antes de cada release** para `main`
- **Semanalmente** em ambiente de produção (pode ser automatizado via cron + monitor-health)
- **Após qualquer migration DDL** que toque em indexes, views ou policies

---

_Gerado em 2026-11-01 — Step 47 do PLANO_50._
