# Auditoria exaustiva de branches e PRs — 2026-12-07

> Objetivo: garantir que **nenhum trabalho de agente de IA** fique sem destino.
> Regra aplicada: nada é apagado sem prova de que o conteúdo já está na `main`
> ou está obsoleto. **Nenhuma branch foi deletada nesta auditoria.**

## Método

Branch de **escritório** só prova que a discussão aconteceu. O critério primário
foi `gh pr list --state all --head <branch>`, e para cada branch sem PR:
`git rev-list --count origin/main..origin/<branch>` + `git diff --stat` + teste de
conteúdo arquivo-a-arquivo (`md5sum` do blob na branch vs. na `main`).

`git cherry` foi descartado: não detecta squash-merge. `git grep -F -f` foi
descartado: dá falso-positivo massivo por indentação.

## Resultado — 42 branches remotas (excluindo `main`)

| Destino | Qtd. | Detalhe |
|---|---|---|
| PR **MERGED** (conteúdo incorporado) | 21 | `git cherry`/`gh` confirmam; nada a fazer |
| PR **aberta** nesta sessão ou herdada | 15 | #634, #750, #759, #766, #768, #772, #773, #774, #775, #776, #777, #779, #781, #782, #784 |
| Branch **efêmera `[skip ci]`** (sem diff contra `main`) | 3 | `contexto` (939 commits), `inventario` (29), `computador_local` (0) — só commits automáticos de regeneração, `git diff` = vazio |
| **Já incorporada por conteúdo** | 1 | `automation/estado-real` — os 3 arquivos (`docs/ci/MATRIZ_EDGE_TABELA.md`, `docs/ci/README.md`, `docs/ci/kpi.json`) com `md5sum` **idêntico** ao da `main` (entrou pela #771) |
| **Estado de rotina, não trabalho de agente** | 1 | `automation/rfb-upstream-watch` — bump de `tag 1.7.2 → 1.7.3` em `docs/receitafederal/rfb-changelog-state.json`, commit `[auto]` do próprio workflow. Regenerado na próxima execução. |
| **RESGATADA → PR #784** | 1 | `claude/fix-gatilho-valor-pago-sinal-data-estado-261205-0900` |

## O resgate que importava

`claude/fix-gatilho-valor-pago-sinal-data-estado-261205-0900` tinha **2 commits de
2026-12-04 e nunca virou PR** — existia só no remoto:

```
306bffe6b fix: conciliação manual lança movimentação e corrige o status vencido (etapas 116-120)
d406e9e7d fix: gatilho do valor pago soma com sinal, grava a data real e respeita o estado do titulo (etapas 116-119)
```

312 linhas, 1 arquivo: `supabase/migrations/20261205080000_conta_manual_lanca_movimentacao.sql`.

**Bug real confirmado em produção (somente leitura):**

- `confirmar_conciliacao_manual` faz `UPDATE` de `valor_pago`/`valor_recebido` e
  **não cria nenhuma `movimentacoes`** → o dinheiro conciliado não entra no extrato.
- O trigger `trg_sync_valor_pago` recalcula do zero por `SUM` → a primeira
  movimentação apaga o valor gravado pela conciliação.
- O trigger dispara só em `UPDATE OF deleted_at, conta_pagar_id, conta_receber_id`
  — **não** em `valor`, `tipo`, `data_movimentacao`.
- A versão `20261205080000` **não** consta em `supabase_migrations.schema_migrations`
  e a coluna `valor_ajuste_conciliacao` **não existe** em produção.

Copiada **byte-a-byte** (`cmp` → `IDENTICO`) e aberta como **#784**.

## Branches locais (auditoria anterior)

Das 83 branches locais com commits não incorporados: **66 tinham PR MERGED**, 4
estavam cobertas pela #750 (`resgate-merge`, `rb1/rb2/rb3`, `tmp_*`), 3 já estavam
na `main` por conteúdo (`rev63`, `rev76`, `fix-erro-500`), 1 era duplicata da #766
(`prova766`), 1 estava superada (`docs-etapa-033`: 729 linhas vs 1.057 na `main`),
1 virou a #776 (`recebe-venda`) e 2 viraram a #768.

## Higiene do Actions

9 workflows registrados sem **nenhum arquivo em nenhuma branch** (resíduos de
diagnóstico), todos inertes e agora `disabled_manually`:

`e2e-cloud-probe`, `zz-diagnostico-actions`, `zzdiag-Automation local`,
`zzdiag-CodeQL Analysis`, `zzdiag-Dependency Review`, `zzdiag-Settings Guard`,
`zzuses-3d3c42e5aac5`, `zzuses-v4`, `zzuses-v5`.

`DELETE /actions/workflows/{id}` responde **404** no GitHub para workflow sem
arquivo; a única forma é `PUT .../disable`.
