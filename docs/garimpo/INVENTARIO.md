# Garimpo — Promo_Finance_V2 (inventário)

Ordem do dono de 30/12/2026. Onda 1. Só leitura do Git; nenhum banco de ensaio subiu (computador em carga 87).

## Números de antes

Medidos em 30/12/2026, antes de qualquer alteração.

| Medida                                       | Antes                                    |
| -------------------------------------------- | ---------------------------------------- |
| Ramos remotos no repositório                 | 3.965                                    |
| Ramos remotos fora da `main`                 | 3.730                                    |
| Entrega (PR) fechada sem juntar              | 452 (de 1.498 fechadas)                  |
| Entrega (PR) aberta                          | 2 (#1520 minha, #1438 alheia)            |
| Tabelas em produção                          | 366                                      |
| Funções em produção (`public`+`private`)     | 529                                      |
| Migrations registradas em produção           | 1.313 (última aplicada `20261230030000`) |
| Migrations na `main` ainda **não** aplicadas | 9                                        |
| `evento_destinos` assinando `nf.autorizada`  | 0                                        |
| `outbox` em produção                         | 0                                        |

## Contagem por fonte

| Fonte        | Varridos                                    | Itens                                                                              |
| ------------ | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| F1 Entregas  | 1.498 fechadas + 2 abertas                  | 452 fechadas sem juntar (todas recuperadas)                                        |
| F2 Git       | 3.965 ramos remotos + 26 ramos locais       | 100 ramos de trabalho vivo (57 `copilot/`, 43 `claude/`), 25 `arq/`, 28 `resgate/` |
| F3 Apagado   | histórico inteiro (`--diff-filter=D`)       | a preencher no fechamento                                                          |
| F4 Desligado | `src/`, `supabase/functions/`               | a preencher no fechamento                                                          |
| F5 Banco     | produção (só leitura)                       | 366 tabelas, 529 funções, 1.313 migrations                                         |
| F6 Planejado | mural, fila, `PASSAGEM-COPILOT/dinheiro.md` | a preencher no fechamento                                                          |

## Método (por que é exaustivo)

Os 3.965 ramos remotos são, em maioria, espelhos (`pr*/`, `origin-arquivo/`, `prhead/`, `prx/`, `prcache/`) — o mesmo trabalho copiado várias vezes. O que conta é a **entrega**: as 1.498 PRs fechadas são a lista de tudo que um agente tentou entregar.

Das 452 fechadas sem juntar:

- **89** tinham o ramo ainda vivo no remoto.
- **363** tinham o ramo apagado — **todas as 363 recuperadas** por `git fetch origin refs/pull/<N>/head`, sem perda (0 sem cabeça).

Comparação feita por **conteúdo**, não por título: para cada PR, peguei o diff contra a `main`, arquivo por arquivo, e comparei o blob do arquivo na PR com o blob na `main` (`git diff <ref>:<path> origin/main:<path>`).

## Itens com veredito

| ID   | Fonte | Origem                                                                  | O que faz                                                                                                                                                                                                                                                   | Veredito                                 | Evidência                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Destino                                         |
| ---- | ----- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| G001 | F1    | PR #1515 / `copilot/fix-e266-bloqueio-por-chave-301230-0940`            | Bloqueio de chave PIX do Singu pela chave; e faz `nf.autorizada` chegar ao destino `supply`                                                                                                                                                                 | **C** — terminar                         | Substituída pela #1520 (`53f9297`). E266 testado 6/6; E272 4/4; ambas com volta provada no cluster de reprodução. Fechada com tag `arquivo/2026-12-30/pr1515-81c9776`                                                                                                                                                                                                                                                                                                                                     | #1520 `53f929755`                               |
| G002 | F1    | PRs #1503, #1512, #1514 (Asaas entra uma vez no caixa)                  | Extrato deixa de ser chamado por `PERFORM`; webhook Asaas não duplica o dinheiro                                                                                                                                                                            | **A** — já está na main, igual ou melhor | Main `20261231200000_asaas_entra_uma_vez_no_caixa.sql`: `extrato_do_banco_liga(p_trx public.transacoes_bancarias)` linha 72 e `lancamento_encontra_extrato(p_mov public.movimentacoes)` linha 100 (corpo comum, #1514 aplicado); despacho por `TG_TABLE_NAME` linhas 349–353 (#1503 aplicado). Webhook `asaas-webhook/index.ts`, teste e `types.ts` **byte-idênticos** à #1512. Volta equivalente (549 linhas, só o número muda). Teste na main tem `plan(43)` contra `plan(40)` da #1512 — superconjunto | —                                               |
| G003 | F1    | PRs #1268, #1326, #1458, #1445, #1488 (substituição nativa do Bitrix24) | Registro operacional + módulo de tarefas no lugar do Bitrix24; fase 4 apaga as colunas e tabelas `bitrix_*` inertes                                                                                                                                         | **A** — já está na main, igual ou melhor | Main `20261229203000_bitrix24_substituicao_nativa.sql` cria `public.registro_operacional` (l.37) e `public.registro_operacional_eventos` (l.114); `20261229203500_g35_isencao_acesso_auditoria.sql` e `20261228110000_g35_isencao_acesso_auditoria.sql` (isenção de retenção); `20261229203600_vw_navegacao_7d.sql`; `src/pages/RegistroOperacional.tsx` presente. Os 8 arquivos das PRs têm outros nomes na main, o conteúdo chegou                                                                      | —                                               |
| G004 | F2    | ramo `claude/infra-branch-hygiene-261213-0900` (PR #991)                | `.github/workflows/branch-hygiene-audit.yml`, `scripts/ci/branch-podaveis.mjs` + teste unitário                                                                                                                                                             | **D** — planejado e nunca iniciado       | `git cat-file -e origin/main:.github/workflows/branch-hygiene-audit.yml` → ausente; `scripts/ci/branch-podaveis.mjs` → ausente; `scripts/ci/branch-podaveis.unit.mjs` → ausente. 438 linhas novas                                                                                                                                                                                                                                                                                                         | terminar (fluxo é `claude/`, não meu)           |
| G005 | F2    | ramo `copilot/fix-fin18-bitrix-campos-minimos-261215-1810` (PR #1128)   | `_shared/bitrix-ip.ts` — IP de saída do Bitrix centralizado, usado por 3 edge functions                                                                                                                                                                     | **D**                                    | `git cat-file -e origin/main:supabase/functions/_shared/bitrix-ip.ts` → **ausente**                                                                                                                                                                                                                                                                                                                                                                                                                       | terminar                                        |
| G006 | F2    | ramo `copilot/fix-volta-1472-3012312150` (PR #1505), 1º arquivo         | Volta de 105 linhas da `20261229191300` (desfazer pagamento e cadastro do Singu)                                                                                                                                                                            | **A** — já está na main, idêntica        | `diff` byte a byte: `supabase/volta/20261229191300_desfazer_pagamento_e_cadastro_do_singu.volta.sql` na #1505 = 105 linhas, na main = 105 linhas, **idênticas**                                                                                                                                                                                                                                                                                                                                           | —                                               |
| G007 | F2    | ramo `copilot/fix-volta-1472-3012312150` (PR #1505), 2º arquivo         | Volta de 67 linhas da `20261229191400_fornecedor_cadastrado_para_pagar`: derruba `exigencia_fornecedor_registro`, `pagamentos_sem_cadastro`, `private.fornecedor_chaves` e as colunas `fornecedores.singu_empresa_id` e `contas_pagar.fornecedor_documento` | **D** — existe, não foi entregue         | O arquivo na #1505 tem **67 linhas**; na main a mesma volta **não existe** (`ls-tree origin/main supabase/volta/` só tem a de `191300`; a leitura da main devolve 0 linhas). As 4 funções que a volta derrubaria **existem na main** (`private.nome_normalizado`, `documento_normalizado`, `recebido_digitado`, `chave_documento`), confirmando que a migration `20261229191400` está aplicada e a volta ficou faltando                                                                                   | terminar (é só o arquivo de volta, com guardas) |

## O que foi provado nesta sessão

- **452 PRs fechadas sem juntar**: 0 com a cabeça perdida (363/363 recuperadas por `refs/pull/N/head`).
- **Asaas** (#1503/#1512/#1514): conteúdo de volta na main, com **mais** asserção de teste do que a PR trazia.
- **Bitrix24** (#1268/#1326/#1458/#1445/#1488): conteúdo de volta na main sob outros números de migration.
- **E272** (a caixa de saída vazia do kit): causa medida em produção — nenhum destino assina `nf.autorizada`, então `eventos_publicar` devolve `'sem_destino_ativo'` e a nota não vira aviso. A correção estava abandonada dentro da #1515 e foi resgatada para a #1520.

## Perguntas para o dono

Nenhuma até aqui: o que encontrei tem regra clara.

## Andamento

- [x] F1 Entregas — 452 varridas, recuperadas, comparadas por conteúdo
- [ ] F2 Git — 100 ramos de trabalho mapeados; comparar um a um
- [ ] F3 Apagado
- [ ] F4 Desligado
- [ ] F5 Banco
- [ ] F6 Planejado
- [ ] `garimpo_confere.py`
