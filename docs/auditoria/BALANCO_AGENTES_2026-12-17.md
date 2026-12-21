# Balanço da auditoria de trabalho entre agentes

Data: 2026-12-17 · Repositório: `adm01-debug/Promo_Finance_V2`

## Método

Toda branch foi julgada com prova objetiva, nunca por nome de PR ou commit:

- `git show origin/main:<arquivo>` — se devolve `d41d8cd9` (hash do vazio), o arquivo **não existe** na main;
- `git diff --stat origin/main...<branch>` (três pontos) — o que a branch tem que a main não tem;
- leitura do código, não do título do PR.

Nenhuma branch foi apagada. PRs fechadas mantêm a branch viva no GitHub.

## Preservação

| Ação | Quantidade |
|---|---|
| PRs de outros agentes rebaseadas na main (sem merge) | 14 |
| PRs de outros agentes fechadas com prova byte a byte | 1 (#1218) |
| Branches apagadas | **0** |
| Trabalho descartado | **0** |

### #1218 — fechada, código preservado

A branch continha o **estado anterior** de arquivos que a main já reescreveu, mais dois defeitos:

- `lerCache()` declarada **sem corpo nem `return`** → devolve `null` sempre;
- o bloco que preenchia `cached` em `cnpja-lookup/index.ts` foi **removido** → o cache de CNPJ ficaria desligado em produção.

Cada comportamento dela tem versão funcional e mais completa na main (`SituacaoCadastralBadge` em `ClienteFormFields.tsx:116-119` e `FornecedorDadosBasicos.tsx:47`, `situacaoCadastral` em `useCnpjaLookup.ts:25`). Mergeá-la seria **regressão**.

## PLano-60 — etapas fechadas

| Etapa | O que era | Situação |
|---|---|---|
| E48 | `MIGRATION_CHECKLIST` afirmava 356 migrations | Corrigido para **1254** (real). Operador aplicaria 28% do schema |
| E21 | matriz de Edge Functions ausente | Criada: **123 funções, 123 com `verify_jwt`, 0 sem configuração** |
| E02 | `ESTADO-CUTOVER.md` ausente | Criado com a evidência de que o cutover já ocorreu |
| E37 | `ALTER TYPE tipo_cobranca ADD VALUE 'cartao'` pendente | **Já estava feito** desde `20251214170739` |

As demais etapas do PLANO-60 (E04, E16-E20, E22, E27, E29, E44, E50-E55) exigem conexão ao projeto de origem.

## Cobertura funcional verificada

| Verificação | Resultado |
|---|---|
| Páginas em `src/pages` sem nenhum import | **0 de 260** |
| `onClick={() => {}}` / handlers vazios | **0** |
| `TODO` / `FIXME` / "não implementado" em `src/` | **0** |
| Funcionalidades sem UI | **1** (`calcular-slo-metrics-diario`, cron — admin-only é correto) |
| Placeholders `disabled` | 2, ambos por bloqueio externo contratual |

## Falha de ambiente que mascarava o resultado dos testes

`node_modules/xlsx` era um **symlink para `vendor/xlsx-0.20.3.tgz`** em vez da pasta extraída — o bun faz isso com dependências `file:`. Consequência:

```
Error: Failed to parse source for import analysis because the content
contains invalid JS syntax. ... File: vendor/xlsx-0.20.3.tgz
```

Um arquivo de teste falhava e o `tsc` acusava **4 erros**, que vinham sendo classificados como "herdados da main". Não eram: era o ambiente.

Após extrair o tarball corretamente:

| Antes | Depois |
|---|---|
| 1 arquivo falhando, `tsc` com 4 erros | **705 arquivos / 6564 testes verdes, `tsc` com 0 erros** |

Receita para quem encontrar isso de novo:

```bash
rm -f node_modules/xlsx
mkdir -p node_modules/xlsx
tar -xzf vendor/xlsx-0.20.3.tgz -C node_modules/xlsx --strip-components=1
```

## 2026-12-21 — Substituto nativo do Bitrix24 (registro operacional)

* **Medido em produção:** 0 linhas em `bitrix%*`, 0 colunas de negócio `bitrix_*`, `notify_bitrix24_task = false`, 0 `bitrix24_user_ids`.
* **Entregue:** migration `20261221120000_bitrix24_substituicao_nativa.sql` (`registro_operacional`, `registro_operacional_eventos`, `registro_operacional_publicar`, backfill da elisão), edge `registro-operacional`, tela `/registro-operacional` e os 5 consumidores trocados (tributário, SPED, anomalia, boleto, elisão).
* **Validado:** migration aplicada 2x em Postgres descartável (backfill, idempotência, índice único por tenant, trigger, RLS, privilégios, degradação sem barramento); `deno test registro-operacional/` 15/15; suíte Deno 1059 ok e 4 falhas ambientais no JIT de SSO (exigem rede); `tsc --noEmit` 0 erros; `eslint` 0 erros; `vitest` 2773 + 60 verdes.
* **Não verificado:** migration não aplicada em produção (regra 8); deploy Vercel bloqueado por rate limit; envio real ao Zapp não disparado.
* **Detalhes:** `docs/migracao/BITRIX24-SUBSTITUICAO.md`.
