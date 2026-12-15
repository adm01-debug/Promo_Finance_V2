# Inventário do catálogo canônico — `bwwbeyolnnzppeuhgkcd`

Data: 2026-12-07. Etapa **022** do `docs/GRAPHIFY_PLANO_50_ETAPAS.md`.
Consultas **somente leitura** via Management API (nenhum write, nenhum DDL).
Nenhum registro financeiro foi copiado: apenas metadados do catálogo.

## Cobertura por categoria

| Categoria | Quantidade |
|---|---|
| Schemas (fora de sistema) | 133 |
| Tabelas em `public` | 273 |
| Colunas em `public` | 3.930 |
| Índices em `public` | 768 |
| Policies de RLS | 586 |
| Tabelas com RLS habilitado | **273 / 273 (100%)** |
| Funções em `public` | 228 |
| Triggers (`public`, não internos) | 192 |
| Views em `public` | 17 |
| Enums | 27 |
| Extensões | 8 |
| Jobs no `pg_cron` | 43 |

## Postura de segurança

- **`SECURITY DEFINER` sem `search_path` fixo: 0.** Todas as 228 funções têm `search_path = public, pg_catalog`.
- **Escrita para `anon`:** nenhuma. `anon` não tem `INSERT`/`UPDATE`/`DELETE`/`TRUNCATE` em nenhuma tabela de `public`.
- **Policies permissivas** (`USING true` / `WITH CHECK true`): nenhuma.
- **Única tabela sem policy:** `webhook_nonce` — RLS habilitado, zero policies e zero GRANT a `anon`/`authenticated`. É o padrão **correto** para tabela interna de anti-replay (só `postgres` e `service_role` acessam).
- **Funções `SECURITY DEFINER` expostas a `anon`:** 3.
  - `resolve_sso_providers_for_domain(text)` — intencional. Descoberta de IdP pré-login, retorna só campos públicos do provedor.
  - `is_user_locked(text)` — intencional, documentado em `20260903001300_add_is_user_locked_function.sql`. Chamada pelo fluxo de login antes da sessão existir; retorna **apenas boolean** (sem contadores nem duração). A enumeração de e-mail já é exposta pelo próprio Supabase Auth, então a função não amplia a superfície.
  - `fn_audit_tributario()` — **resíduo**. É trigger function: não deve ser chamável diretamente por `anon`. Registrado como pendência abaixo.

## FKs sem índice de cobertura

| Tabela | Constraint | Volume | Ação |
|---|---|---|---|
| `analises_credito` | `analises_credito_cliente_id_fkey` | 161 linhas | Sem ganho: volume irrelevante, não abrir migration |
| `pedidos_compra` | `pedidos_compra_aprovado_por_fkey` | 6 linhas | Sem ganho pelo mesmo motivo |
| `logs_baixa_automatica` | (FK `conta_receber_id`) | 0 linhas, só `_pkey` | **Coberto pela PR #759**; cresce a cada baixa automática |

Não há plano ruim em `pg_stat_user_tables` que justifique as duas primeiras. Criar índice em tabela de 6 linhas é churn.

## Pendência encontrada

- `fn_audit_tributario()` — revogar `EXECUTE` de `anon`/`authenticated`. É alteração de **DDL** em produção: entra como migration em PR da regra 8, não é aplicada aqui.

## O que este inventário não prova

Contagem de metadados não equivale a "sistema correto". As etapas 023–025 (comparar origem×destino, ligar referências de código a objetos SQL, dependências indiretas) continuam em aberto no plano do Graphify.
