# Branches obsoletas — registro de auditoria

Auditoria exaustiva das branches remotas para garantir que **nenhum trabalho de agente de IA foi perdido**.
Método por grupo: `git diff --name-only origin/main...origin/<branch>` para listar o patch, e
`git diff --name-only origin/main origin/<branch> -- <arquivo>` (**vazio = byte-idêntico na main**) para
provar absorção arquivo a arquivo.

Nenhuma branch abaixo foi apagada. Este documento é a prova exigida antes de qualquer deleção.

## Obsoletas por conteúdo já incorporado à main

| Grupo | Branches | Prova |
| --- | --- | --- |
| FIN-11/21/22 links | `claude/fin11-21-22-links-*` (3) | 5 de 6 functions byte-idênticas; a única tela divergente (`SpedEcfHistorico.tsx`) tem na main o `useJobsOptional`, ausente na branch. A main é **mais completa**. |
| COB-06 Asaas título | `claude/cob06-asaas-titulo-*` (3) | Main já contém `webhook_sem_titulo` e `Pagamento Asaas ... sem título local`; a main tem 146 deleções a mais (correções posteriores). |
| SEG-25 anomalias | `claude/seg25-anomalias-*` (3) | `index.ts` idêntico à main (entrou por `6b3d6909a`, PR #1228). O teste da main é superior: isola `fetch` global com `sanitizeOps/sanitizeResources`. |
| CNPJ cadastros | `copilot/feat-cnpj-cadastros-20261214-0830` | 14 de 15 arquivos byte-idênticos. A única divergência (`_shared/validation.ts`) é a branch **atrás**: a main tem campos Asaas a mais. |
| Resgate / export-botoes / resgate-990 / absorve-1027 / 990-recuperacao | 4 branches | Absorção parcial (28-31 de 41-43 arquivos) e **9.489 deleções atrás** da main. A migration ausente (`elisao_tarefas_checklist`) existe na main com timestamp `20261219140200`, conteúdo idêntico, e **ambas as versões estão aplicadas em produção**. |

## Já em resgate por outra sessão — não duplicar

| Feature | PRs abertas |
| --- | --- |
| FIS-35 selo de situação cadastral | #1297, #1307 (ambas atualizadas nas últimas 24h) |

## Trabalho perdido recuperado

| Feature | Situação |
| --- | --- |
| FIN-17 allowlist/SSRF do `n8n-dispatch` | A main não tinha nada: nem `N8N_ALLOWED_HOSTS`, nem o teste, nem a migration. Recuperado na PR #1308, depois consolidado na **#1309** (mesmo `index.ts` e mesmo `env.manifest.json`, byte a byte; o teste difere só na formatação do Prettier). A #1308 foi encerrada como duplicada. |
| Gate #26 | Baseline restritivo mergeado na PR #1306; destravou o gate em todas as PRs. |
## Cobertas pela PR #1268 (absorção pendente de merge)

Estas branches não precisam de resgate próprio: o conteúdo já está na branch
`claude/feat-absorve-substitutos-bitrix-211221-1225` (PR #1268). Se a #1268 for mergeada, elas ficam obsoletas.

| Grupo | Branches | Prova |
| --- | --- | --- |
| Tarefas / kit 0.17.1 | `copilot/feat-adota-promo-tarefas-0171-*` e `copilot/fix-toctou-check-migrations-*` | As 3 migrations (`promo_tarefas`, `indices_fk`, `quadros_financeiro`) estão na #1268 com timestamps `2026122220*` e **conteúdo idêntico** (só o comentário de referência muda). Os 3 quadros do Financeiro (`tarefa_quadros`, `tarefa_colunas`, `tarefa_motivos_cancelamento`) **nunca chegaram à main** em 5 PRs fechadas (#1020, #1031, #1166, #1262) — a #1268 é a única portadora. |
| Kit 0.19.30 (vendor) | `claude/feat-kit-promo-tarefas-01930-vendor` | Subconjunto da PR #1294 (aberta), que traz os mesmos 31 arquivos. |
| Telemetria de navegação / funil | `claude/feat-telemetria-navegacao-funil-221222-2230` | `task-funnel.ts`, `useFunilFormulario.ts` e `20261224001000_vw_navegacao_7d.sql` são **ausentes da main** e estão inteiros na #1268. |

## Superadas por decisão de negócio

| Grupo | Branches | Prova |
| --- | --- | --- |
| OpenRouter | `claude/chore-openrouter-api-261213-2345`, `claude/feat-openrouter-18-edges-261215-1400`, `copilot/fix-formato-openrouter-1052-261214-0204` | A PR #1270 (**mergeada**) levou as 17 funções de IA do Finance **para o DeepSeek**, com a justificativa registrada: *"Decisão do Joaquim: a IA do ecossistema fica no DeepSeek"*. A main usa `_shared/ia.ts` com `DEEPSEEK_API_KEY`. Migrar para OpenRouter contrariaria essa decisão. |

## FIN-15/16 — verificado e obsoleto

`copilot/fix-fin15-fin16-limpeza-telemetria-e-historico-261215-1250`:

- **FIN-16** (proibir exclusão em massa de dado de negócio) **já está na main** —
  `useBulkActions.ts` tem `TABELAS_DE_NEGOCIO`, `podeArquivar` e a ação "Arquivar" com `confirm`, citando FIN-16 em 3 pontos.
- **FIN-12** (soft delete das tabelas de negócio) **já está na main** com timestamp posterior
  (`20261224000100_fin12_soft_delete_tabelas_de_negocio.sql`), cobrindo as 6 tabelas de `TABELAS_DE_NEGOCIO`:
  `boletos`, `notas_fiscais`, `clientes`, `fornecedores`, `contas_pagar`, `contas_receber`.
- A única diferença era `centros_custo.deleted_at` + índice. **Nenhum código consome essa coluna** (grep vazio),
  e a tela de centros de custo resolve arquivar/reativar por `ativo` (`useExcluirCentroCusto` → `ativo: false`,
  `useReativarCentroCusto` → `ativo: true`, ambos ligados em `CentroCustos.tsx`). Confirmado no banco real:
  a coluna `centros_custo.deleted_at` **não existe** em produção — e não faz falta.

Conclusão: obsoleta por conteúdo superado, sem função perdida.
## Dependência do Bitrix24 — mapa do que falta

A substituição do Bitrix24 por sistemas nativos está concentrada em **uma única branch**, a
`claude/feat-absorve-substitutos-bitrix-211221-1225` (PR #1268), que absorve 7 PRs já fechadas
(#1259, #1260, #1261, #1263, #1265, #1266, #1267).

Ela estava `CONFLICTING` porque a `main` avançou. O resgate está na **#1318**, com a `main` integrada:
dos 222 arquivos, **220 byte-idênticos**; `config.toml` mudou só um comentário; `ci.yml` recebeu o
auto-merge. Zero perda.

### Dependências do Bitrix que ainda existem na `main`

| Edge / artefato | O que faz | Substituto na #1318 |
| --- | --- | --- |
| `bitrix24-webhook` | Recebe eventos do CRM do Bitrix | — (webhook de entrada; desligar só após migrar) |
| `bitrix24-sync` | Sincroniza dados com o Bitrix | **deletado** |
| `enviar-bitrix24-tributario` | Manda análise tributária para o Bitrix | registro próprio + Zapp (#1260) |
| `log-sped-bitrix24` | Registra log SPED no Bitrix | `audit_logs` + Zapp (#1261) |
| `sincronizar-anomalia-bitrix24` | Cria tarefa de anomalia no Bitrix | módulo de tarefas nativo (RB-022, #1263) |
| `sync-profile-to-bitrix` | Espelha perfil no Bitrix | `profiles` nativo (#1269) |
| `n8n-callback/create-task.ts` | Abre tarefa no Bitrix | módulo próprio (#1267) |
| UI `src/pages/Bitrix24.tsx` + `src/components/bitrix/*` | Tela de integração | **deletados** |

Variáveis: `BITRIX24_ACCESS_TOKEN`, `BITRIX24_CLIENT_ID`, `BITRIX24_CLIENT_SECRET`, `BITRIX24_DOMAIN`,
`BITRIX24_WEBHOOK_SECRET` — a remoção só pode ocorrer **depois** que nenhuma edge as usar.

### Banco

- `20261221120000_bitrix24_substituicao_nativa.sql` cria o equivalente nativo.
- `20261224000400_bitrix24_fase4_apaga_colunas_e_tabelas.sql` apaga as 6 tabelas `bitrix_*` inertes.
  Cada `DROP` tem um `DO` block que **aborta a migration** se houver qualquer linha ou valor preenchido.
  `bitrix24_stage_mappings` é **preservada**: guarda o status interno do título.
