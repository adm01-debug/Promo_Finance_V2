# 07 - Drift entre producao e a fila de migrations

Medido em 2026-12-07 contra o projeto `bwwbeyolnnzppeuhgkcd` pela Management API
(SQL direto em `pg_proc`, `pg_policies`, `information_schema` e
`supabase_migrations.schema_migrations`). Este arquivo existe porque o drift
deixou de ser risco teorico: ha funcao chamada por tela de producao que nao
existe no banco.

## 1. O ledger nao descreve o banco

`schema_migrations` tem 1124 linhas e `max(version) = 20261208100000`, mas
**nao ha nenhum registro de `20261204*`, `20261206*` nem `20261207*`** — apenas
`20261205180000` entre 2026-12-03 e 2026-12-08.

Ainda assim, objetos dessas migrations estao em producao:

| Objeto | Coluna/objeto medido | Migration de origem |
|---|---|---|
| `criar_acordo_parcelamento` | 1 funcao presente | `20261204300000` |
| `fn_sync_valor_pago_movimentacao` | 1 funcao presente | `20261205071000` |
| `vw_fluxo_caixa_diario` | 1 relacao presente | `20261206150000` |
| `idx_transacoes_bancarias_status` | 1 indice presente | `20261205160000` |
| `has_role` com `is_active` e `expires_at` | corpo presente | `20261204090000` |
| `frontend_error_logs` sem INSERT para `anon` | grant ausente | `20261204180000` |

Conclusao: **DDL foi aplicado a mao, sem registrar a versao**. Um `db push`
trivial listaria essas migrations como pendentes e tentaria reaplica-las. Por
isso `prod-migrate.yml` tem o input `reparar_versoes` (marca applied sem rodar
DDL) — foi escrito exatamente para este cenario.

## 2. Funcoes chamadas pelo sistema e ausentes em producao

| Funcao | Quem chama | Efeito hoje |
|---|---|---|
| `registrar_pagamento_titulo` | `src/components/contas-pagar/RegistrarPagamentoDialog.tsx:165`, `src/hooks/useContasPagarLogic.ts:414` | Baixa de conta a pagar pelo dialogo falha sempre |
| `registrar_recebimento_titulo` | `src/components/contas-receber/RegistrarRecebimentoDialog.tsx:114`, `src/components/contas-receber/BaixaAutomaticaDialog.tsx:392`, `src/hooks/useContasReceberLogic.ts:366` | Baixa de conta a receber falha nas tres telas |
| `processar_fila_cobrancas` | `supabase/functions/processar-fila-cobrancas/index.ts:34` | Regua de cobranca nao processa a fila |
| `r2top5_limpa_tentativas` | `src/hooks/useAuthValidation.ts:115` | Erro no fluxo de login (limpeza de tentativas) |

Origem na fila: `20261206090000_pagamento_avulso_lanca_movimentacao.sql`
(linhas 11 e 81), `20261206091000_baixa_massa_movimentacao_lock_idempotencia.sql`
(linhas 12 e 96), `20261209140000_a018_reprocessar_fila_cobrancas.sql:14` e
`20261209100000_r2_top5_bloqueio_por_tentativas.sql:213`.

## 3. Objetos medidamente ausentes (DDL nao aplicado)

| Medicao | Resultado | Migration |
|---|---|---|
| `contas_receber.bitrix_exportado_em` | 0 colunas | `20261204200000` |
| `bling_tokens.invalidado_em` | 0 colunas | `20261204201000` |
| indice de `login_attempts.created_at` | 0 indices | `20261205091000` |
| `contas_pagar.idempotency_key` | 0 colunas | `20261206160000` |
| constraint de status em `historico_cobranca` | 0 | `20261204223000` |
| `vw_frontend_performance_24h` | 0 relacoes | `20261204340000` |
| triggers de trava de caixa | 0 triggers | `20261205061000` |
| funcao conta manual -> movimentacao | 0 funcoes | `20261205080000` |
| funcoes de bloqueio de duplicidade | 0 funcoes | `20261206170000`, `20261206180000` |
| triggers `updated_at` duplicados | 123 triggers | `20261206140000` |

## 4. Sequencia recomendada

1. `prod-migrate.yml` com `dry_run=true` (lista as pendentes; exige aprovacao no
   environment `Production-Ops`).
2. Para cada pendente listada no passo 1, comparar com a tabela da secao 1:
   objeto ja existe -> vai em `reparar_versoes`; objeto ausente -> aplica.
3. `dry_run=false` com a lista de `reparar_versoes` preenchida.
4. Reexecutar o gate `scripts/integrity/16_isolamento_empresa.sql` contra
   producao: hoje devolve 46 tabelas fora do predicado (esperado 6), porque os
   lotes 002-013 de RLS tambem estao na fila.
## 5. Remedicao de 2026-12-14

Medido de novo pela Management API e pelo catalogo do PostgREST:

- `schema_migrations`: 1124 linhas, `max(version) = 20261208100000` (sem mudanca
  desde 2026-12-07).
- A fila (`supabase/migrations/`) tem 1203 arquivos: **79 pendentes** de registro.
- Das 79, **6 ja estao em `main`** (`20261205080000`, `20261208120000`,
  `20261208130000`, `20261213100000`, `20261213110000`, `20261213120000`) e as
  outras **73 so existem na branch da PR #807**, que ainda nao foi mergeada.
- As quatro funcoes da secao 2 continuam ausentes do catalogo PostgREST (176
  rotas `/rpc/`, nenhuma com esses nomes). `criar_acordo_parcelamento` segue
  presente, confirmando que o `reparar_versoes` da secao 1 e necessario.
- Colunas da secao 3 remedidas: `contas_receber.bitrix_exportado_em` 0,
  `bling_tokens.invalidado_em` 0, `contas_pagar.idempotency_key` 0,
  `vw_frontend_performance_24h` 0 — nada disso chegou a producao.
- `gate_25_policies_sem_tenant()` em producao: 0 linhas (nenhuma policy sem
  predicado de empresa). Os lotes 016-021 do ledger estao resolvidos no banco,
  independentemente do que o ledger diz.
- `gate_31_tenant_sem_indice()` em producao: 9 tabelas com RLS por `empresa_id` e
  sem indice liderado pela coluna — `acessos_suspeitos`, `alertas_preditivos`,
  `asaas_customers`, `asaas_payments`, `asaas_reconciliation_suggestions`,
  `auditoria_financeira`, `centros_custo`, `configuracoes_duplicidade`,
  `divergencias_conciliacao`. Corrigido por
  `20261214000000_indices_tenant_ausentes_gate31.sql`, desta mesma fila.

Consequencia para a sequencia da secao 4: **o passo 1 so pode rodar depois do
merge da PR #807**. O `prod-migrate.yml` exige `github.ref == 'refs/heads/main'`
e as 73 migrations restantes nao estao na `main` — rodar hoje lista 6 pendentes e
deixa as 73 de fora.
