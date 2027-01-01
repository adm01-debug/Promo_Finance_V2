# Auditoria de branches — 2026-12-31

Inventário de 2026-12-31 12:07 UTC contra `main` em `a3c8540977f5f0ec7f286f4225a1af0de4a391a1`: 142 branches além da `main` e 6 PRs abertas, todas em branches ativas. Resultado: 112 excluídas, 16 mantidas, 14 ativas.

Para restaurar uma excluída: `git push origin <SHA>:refs/heads/<nome>`, enquanto o GitHub guardar o commit. As PRs ficam em `https://github.com/adm01-debug/Promo_Finance_V2/pull/<número>`.

## Como ler a prova

D é a `main` e B é a branch. Nome, título e status de PR não contaram.

- `git merge-tree --write-tree X B` = árvore de X: mesclar B em X não mudaria nenhum byte.
- LL: comparação linha a linha do que sobrou, com 0 linhas novas e 0 remoções vivas em relação à `main` e ao histórico dela.
- arquivo:linha, commit ou migration: onde a `main` já tem ou substituiu o que sobrou. "Produção aplicou" vem de `supabase_migrations.schema_migrations`.
- P1: `git merge-tree --write-tree D B` = árvore de D.
- P2: kit 0.23.0 em `main` (`.promo-tarefas.lock:3`; 8aa6acc51).
- P3: falta em `main`: `apt-get` só com fontes Ubuntu (`Dir::Etc::sourceparts`) em `.github/workflows/ci.yml`; `main` usa `apt-get update` simples em `ci.yml:457,638,670,708,1177`. Mexe em CI. O resto foi substituído por 2e046a205 (#1492) ou recusado (`docs/garimpo/INVENTARIO.md:1277`, G015).
- P4: 6ff21dc2f e 745f446b0; produção aplicou 20261229170200 a 170400.
- P5: 4d94ab6fd; `ContaPagarForm.tsx:9` usa `useFunilFormulario`; `useViews.ts:201–256`.
- P6: 20261229203000 e 20261229203900 em `main` e em produção (`porta_indicadores_360_finance.sql:288–292`).
- P7: resta só `.impeccable/hook.cache.json`, cache ignorado em `.gitignore:5`.
- P8: `git merge-tree 1d83632a1 B` = árvore de 1d83632a1: naquele commit de `main`, B não acrescentava nada.
- P9: teto 200 e `observacoes` portados na #1535; o resto já em 235ba5a5b e cb7712ab4.
- P10: substituída por decisão posterior (7ca650a63): link reutilizável por 7 dias, `validar-token-contador/index.ts:106`, `index.test.ts:165`.
- P11: f29e9e4d3; arquivar em vez de apagar em `useBulkActions.ts:41,306` e `useBulkActions.test.ts:209–216`.

A ponta de cada excluída foi conferida com o SHA analisado, e esse SHA foi a trava da exclusão.

## Criadas nesta auditoria

- `claude/fix-cadastro-externo-fornecedores-261231-1218`, PR #1535: fornecedores e clientes do cadastro externo. Mergeada em 8b1ae12b6; branch excluída.
- `claude/chore-auditoria-branches-261231-1253`, PR #1536: este relatório; excluída no merge.
- `claude/fix-funil-conta-salva-261231-1312`, PR #1537: funil de contas a pagar e a receber.
- `claude/fix-expert-volta-deepseek-261231-1319`, PR #1538: provedor de IA do Expert.
- `claude/fix-favorito-guarda-filtro-261231-1321`, PR #1539: filtro no favorito da barra lateral.
- `claude/fix-cabecalho-quebra-no-celular-261231-1324`, PR #1540: cabeçalho de duas telas no celular.
- `claude/feat-recusa-volta-ao-supply-261231-1328`, PR #1541: migration do Supply; espera o dono.
- `claude/infra-replay-so-fontes-ubuntu-261231-1332`, PR #1542: P3; espera o dono.

A função `external-data` ainda não foi publicada: `functions-deploy.yml` exige aprovação do dono no ambiente `Production-Ops`, e um pedido de 2026-12-30 (run 52648946837) já espera na mesma fila. Até lá, a versão sem a correção segue no ar.

## Reanálise das 112 excluídas

Segunda passada, por conteúdo e não por branch, à procura de trabalho perdido:

| O que foi comparado                                                          | Resultado                                                                                            |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Símbolos, rotas, Edge Functions e arquivos ausentes da `main`                | 82 símbolos e 79 arquivos. Rotas e funções sumidas são só as do Bitrix, com substitutos em 2e046a205 |
| Cerca de 2.000 objetos SQL, contra as migrations da `main` e contra produção | 26 nomes ausentes das migrations: policies de partições antigas de log e duas funções renomeadas     |
| Nomes de teste das branches contra os 10.249 da `main`                       | 70 ausentes em 22 arquivos: Bitrix retirado, renomeados ou trocados por teste mais completo          |
| Linhas que um agente pôs na `main` e outro desfez depois                     | 4 regressões reais, abaixo                                                                           |

As 4 regressões já estavam na `main` e não vieram das exclusões:

- A #1492 tirou a conclusão do funil de contas (#1537), devolveu o Expert ao OpenRouter (#1538) e desfez o ajuste de celular da #1386 (#1540).
- A #1362 tirou o filtro do favorito, feito na #1290 (#1539).

A #1492 também devolveu a tela "API & Webhooks" em Integrações, retirada na #1388. Não foi mexida: depende da decisão D11 do dono (`PLANO_200_ETAPAS.md:198`), e o autor da #1492 reescreveu a tela de propósito.

A `claude/feat-contrato-422-webhooks-261225-2355` editava a cópia do kit, o que a trava do `.promo-tarefas.lock` proíbe. O kit 0.23.0 entregou a mesma resposta 422 com os campos (`validacao.ts:127`, `contrato.endpoints.test.ts`).

Todas as 112 seguem restauráveis. Duas que só existiam na branch ganharam tag: `arquivo/261231/claude_fix-alerta-decisao-atrasada-261229-0850` e `arquivo/261231/copilot_fix-asaas-navigate-30122345`.

## Mantidas

<!-- prettier-ignore-start -->

| Branch | SHA da ponta | Prova | PR |
| --- | --- | --- | --- |
| `chore/db-types-drift-20261228` | `cff42524ef1b8a3cfbcb11855515bdeb66cf6209` | branch de bot (github-actions); `types.ts` | — |
| `claude/feat-absorve-substitutos-bitrix-211221-1225` | `004856da1ad29e2b21d2c7093665008217e30980` | P3 | #1268 fechada |
| `claude/feat-recusa-chega-ao-supply-261229-1055` | `8fa70764c45f9a93c8c25ea37d6a50c7f1250b58` | falta: DDL `20261229190430_recusa_de_aviso_de_compra_chega_ao_supply.sql` e `recusa_chega_ao_supply.test.sql`; não aplicada em produção | — |
| `claude/feat-resgata-substitutos-bitrix-271226-1700` | `b768cc0451a2cdc47599cdc1d2d6f20f46bc448c` | P3 | #1445 fechada |
| `claude/fix-bitrix1326-timestamps-261226-1400` | `2f2f3e23c0da15f4ea9bdbc7e92ca6f5a3ae47f7` | P3 | #1408 fechada |
| `copilot/fix-1445-gate26-envmanifest-281226` | `c08da983ac9071ecf77d70441fb149387b367766` | P3 | #1476 fechada |
| `copilot/fix-bitrix24-fase4-renumera-3012310250` | `1ac98cbbd20f6f800cb891dea9399b6524efc6f0` | P3 | #1511 fechada |
| `copilot/fix-minimatch-11-0-31-todas-3112300730` | `4713341e163e55d7e71cbe251092ab4c9c639800` | falta: overrides `minimatch 11.0.31` e `parse5 8.1.1` em `package.json`/`bun.lock`; a PR aberta #1527 toca o mesmo `bun.lock` | — |
| `copilot/fix-resgate-1445-tipos-291226` | `eeadd47232bbb78700318de9625d798598a9d011` | P3 | #1488 fechada |
| `copilot/fix-resgate-bitrix-1318-mais-recente-261223-1600` | `adccfdf9f6c5f4244780d1acf86418c139be899d` | P3 | #1326 fechada |
| `copilot/fix-resolve-1488-3012310245` | `57cd23fb99c931e0005e6bac90979b20a941dabb` | P3 | #1504 fechada |
| `resgate/20261223/NAO-COMMITADO-e712143` | `e7121436ac9bbec4b448ef5eac57739d938253e8` | P3 | #1352 fechada |
| `resgate/20261223/b1268-refs-heads-copilot-fix-resgate-bitrix-1318-mais-recent-d0a034c` | `d0a034c2932856610ebd825d322075ab11198d42` | P3 | — |
| `resgate/20261223/b1268-refs-heads-pr-91dd75e` | `91dd75ecce57b1a38c2a446eb04a8fc1d6fa55e6` | P3 | — |
| `resgate/20261223/claude/feat-absorve-substitutos-bitrix-211221-1225-411d1ef` | `411d1efec5283806aa3cd8eed9e0a34cc22eb6a8` | P3 | — |
| `resgate/20261223/val1326-HEAD-solto-5eaafa6` | `5eaafa6725dfcba5c5d05ac7e0a5c12bee54db01` | P3 | — |

<!-- prettier-ignore-end -->

Para liberar: P3 está na #1542 e a do Supply na #1541, as duas à espera do dono. A do minimatch espera a #1527. As branches ficam até as PRs entrarem.

## Ativas

Commit nas 24 h anteriores ao inventário; não foram tocadas.

<!-- prettier-ignore-start -->

| Branch | SHA da ponta | Prova | PR |
| --- | --- | --- | --- |
| `automation/estado-real` | `5d8a3132d3288362a9232f02ca184257d0cc9371` | último commit 2026-12-31 00:21 UTC | #994 mergeada, #976 mergeada, #892 mergeada |
| `automation/graphify` | `2cf7c4db043744d1146747cab4ad6b1fe9300a5c` | último commit 2026-12-31 06:31 UTC | — |
| `claude/feat-chave-do-champions-261229-1420` | `a734a3cf866ccfaeec51f10ca614ac7c9e2b8b87` | último commit 2026-12-31 00:50 UTC | #1522 fechada |
| `claude/fix-entrada-contada-no-servidor-261227-0951` | `84f920f036eb78b49dfd82ad200b22c620de4dde` | último commit 2026-12-31 09:44 UTC | #1438 aberta |
| `contexto` | `14f0f9ca60771041ab783faebf047eb6b7967835` | último commit 2026-12-31 11:16 UTC | — |
| `copilot/chore-ci-advisories-novas-0101-0900` | `9e7e602333586a66f69b61b79b7fbb5038b01871` | último commit 2026-12-31 08:08 UTC | #1531 fechada |
| `copilot/chore-volta-espera-senha-errada-311231-0145` | `4a7cd5b13ed86af3aa7f3a73ec259e3106a50afc` | último commit 2026-12-31 02:30 UTC | #1526 aberta |
| `copilot/feat-e272-remetente-e-fim` | `68253fbeb3abba404264a5dbdf16c05fd6e16a9e` | último commit 2026-12-31 04:08 UTC | #1528 aberta |
| `copilot/feat-r13-titulos-a-receber-261230-1553` | `c3190bcc8ab409b75ade9a6385f04f30eb1ddb0e` | último commit 2026-12-30 18:54 UTC | #1517 fechada |
| `copilot/feat-resgata-kit-0234-311231-0230` | `f9e8c8c5ca2328811a53ec7f4450d7e0235091f0` | último commit 2026-12-31 03:47 UTC | #1527 aberta |
| `copilot/fix-e016-nomes-da-alcada-0101-1000` | `c6c792c4231797cbf04f5743ce9822acadd1d8d5` | último commit 2026-12-31 10:29 UTC | #1534 aberta |
| `copilot/fix-e266-bloqueio-por-chave-301230-0940` | `81c97761465723ee860334ccec555e01a2b53604` | último commit 2026-12-30 14:54 UTC | #1515 fechada |
| `copilot/fix-e273-efetuado-confere-alcada-0101-0640` | `b86de19b38eee97d1f48e7a86733c52ce526e49d` | último commit 2026-12-31 06:25 UTC | #1529 aberta |
| `copilot/fix-extrato-gatilho-perform-261230-0917` | `b5d6f58bba374b75c9b72382cca1bc79d23a63e8` | último commit 2026-12-30 12:27 UTC | #1514 fechada |

<!-- prettier-ignore-end -->

## Excluídas

<!-- prettier-ignore-start -->

| Branch | SHA da ponta | Prova | PR |
| --- | --- | --- | --- |
| `claude/chore-consolida-docs-261226-1340` | `e14aea8e2088d741681648e55c285de57b44bc01` | P1 | #1404 fechada |
| `claude/chore-consolida-seguranca-conciliacao-261226-0310` | `3b52f35cf1613edf36814f40f76283abe788c122` | `App.tsx:112–117`, `App.rotas-debug.test.tsx:96–98`; empresa obrigatória em `useConciliacaoTributaria.ts:213–214` (8aa6acc51) | #1401 fechada |
| `claude/chore-e004-e005-medicao-261225-2345` | `9d2257154c342bc2e3e9ef15750fc88faa1442c5` | P1 | #1394 fechada |
| `claude/chore-remove-orfaos-261213-2313` | `5d2b7ead1793331b804f04c23062e8a66735d150` | obsoleta: apaga arquivos em uso — `QuickCreateButton.tsx:7` importa `QuickCreateModal.hooks`; `CalculadoraTributaria.helpers.ts` importa `calculadora/schemas` | #1021 fechada |
| `claude/chore-vendor-sync-promo-tarefas-0220-261226-0058` | `c31e1984317c6888db1ebc6cffbc03076c83f250` | P2 | #1397 fechada |
| `claude/docs-backend-deployado-261215-1500` | `1342a8ae655e76bfc4ac216c30ad2665283edf4d` | `git merge-tree 75cddfab8 B` = árvore de 75cddfab8: naquele commit de `main`, B não acrescentava nada | #1053 fechada |
| `claude/feat-cancelar-transferencia-261227-1743` | `1c02018cb06e9ddf5216d54ae71fb2d1fb98ee25` | LL; `src/integrations/supabase/types.ts` evoluiu em 955337744 | — |
| `claude/feat-cobranca-entra-no-caixa-261229-0835` | `cf1305bf55ca48d05f47342b285540d637d2d9c0` | 955337744; produção aplicou 20261231200000 | #1483 fechada |
| `claude/feat-contrato-422-webhooks-261225-2355` | `958707833149519321c2c23afd8f5da0c8074c11` | resposta 422 com campos no kit 0.23.0: `_shared/promo-tarefas/validacao.ts:127,140`, `eventos.ts:25,109,338` | #1393 fechada |
| `claude/feat-desfazer-pagamento-e-singu-261227-1034` | `8ae30752811cce7a13271659cc3a10f38883f0f6` | P4 | — |
| `claude/feat-desfazer-pagamento-unificada-271226` | `d781fbc25354f750b918ce81813db041bbaf2830` | P4 | #1451 fechada |
| `claude/feat-desliga-regra-do-sinal-261229-1410` | `34b5e201df22db5ee2e1e7cd489c1d7a353a2851` | obsoleta: decisão posterior ligou a regra (20261231220000; R-13 ativa em produção) | — |
| `claude/feat-finance-cumulativa-261213-1040` | `8348ea86204c81c3bfba9e8e930d0e263d2cf3f8` | resta só `docs/ci`, gerado por automação | #1004 fechada |
| `claude/feat-fornecedor-cadastrado-261227-0110` | `87d080cc3e9c5e5f0f4dd234bb26ceff54f5020b` | 845342fb8; produção aplicou 20261229170100 | #1433 fechada |
| `claude/feat-funil-tarefas-recuperado-261224-0005` | `f710f9df084196dfa4f39aa739de5aa8afccf5d6` | P5 | #1355 fechada |
| `claude/feat-kit-0207-adocao-261225-1210` | `cfd3715723fe67b1f2242f03372ae29740a48e07` | P2 | #1381 fechada |
| `claude/feat-liga-regra-do-sinal-261229-1410` | `3a9ef757c49fab11a01900d06f0bcaa330840de3` | 20261231220000 em `main` e em produção; R-13 ativa | — |
| `claude/feat-ocorrencia-retem-saldo-261227-1754` | `07511533d212244eadd7583373ccd503be263ced` | 745f446b0; produção aplicou 20261229190300 | — |
| `claude/feat-pix-no-caixa-261227-1804` | `c26fd4c8931d93d19ff1b43196159a3cbe45f95e` | restam só comentários; produção aplicou 20261229170100 e 20261229190400 | #1472 fechada |
| `claude/feat-porta-indicadores-funcao-261229-1300` | `deb6046922230e8915a8b96af356b401d7ad17ce` | P6 | — |
| `claude/feat-recusa-avisa-financeiro-261229-0905` | `0334f940094e8b446911e08cc6a3d178b7d8e759` | `git merge-tree 0615a52e6 B` = árvore de 0615a52e6: naquele commit de `main`, B não acrescentava nada | #1491 mergeada |
| `claude/feat-registro-e-indicadores-261229-1250` | `60774096a9fb9272bed7bc992bed0ac58c7e7e4c` | P6 | #1490 fechada |
| `claude/feat-seg23-isolamento-empresas-241224-0530` | `aaaaceac883d55db38e0f6dc3e252167661403e4` | `git rev-list --count D..B` = 0 | #1358 mergeada |
| `claude/feat-soma-por-recebedor-261227-1624` | `b029c439877708c2cfd6bab0a075641246e66f58` | `git merge-tree 845342fb8 B` = árvore de 845342fb8: naquele commit de `main`, B não acrescentava nada | — |
| `claude/feat-tarefas-finance-261226-1600` | `31bf75540e194578fa2bc7e88e4d5e49a00f0a17` | P2 | #1428 fechada |
| `claude/feat-tela-tarefas-contas-a-pagar-261225-0255` | `18b9e79941a6d99be7ee9b09c7ae4e5fa1520f58` | resta só um comentário em arquivo do kit, substituído em 8aa6acc51 | #1368 fechada |
| `claude/feat-telemetria-navegacao-funil-221222-2230` | `8f0917bc0504ddbd9808c349c2df8905f81a97e8` | P5 | #1300 fechada |
| `claude/fix-absorve-1027-261215-0900` | `52abb6a5d7a831152ff7eb83867f65cd496bd894` | LL; `GestorCreditosTributarios.test` evoluiu em 5d123fcd5 | #1050 fechada |
| `claude/fix-alerta-decisao-atrasada-261229-0850` | `96719597b4c7cf9b268e3af0a67104cb150e46df` | P1 | — |
| `claude/fix-e011-e013-suporte-status-261225-2230` | `46cfd9d6b1ab1667da59a686317a025c0055bee6` | `/status` protegido em `src/App.tsx:112–117` | #1390 fechada |
| `claude/fix-e015-auditoria-gravada-261225-2200` | `8e066bfeebbf104eea600961975bfdc268de7353` | `App.tsx:112–117`, `App.rotas-debug.test.tsx:96–98`; empresa obrigatória em `useConciliacaoTributaria.ts:213–214` (8aa6acc51) | #1389 fechada |
| `claude/fix-estorno-transferencia-261227-1846` | `a8acf31171befe6c55e96d866b61d9e49cce7ac0` | 20261229190200, linhas 242–249 e 283–306; aplicada em produção | #1453 fechada |
| `claude/fix-gate35-audit-logs-arquivo-251225-0420` | `dce095c8768772f1b7576048abd0788de04bbbb9` | 20261225010000 em `main` e em produção | #1371 fechada |
| `claude/fix-hygiene-doctor-261213-0855` | `bab4c9eb1eb78e79cd40795494a76118bb8d16a7` | LL; `package.json` evoluiu em 83dd3ef1a; workflow e script já em `main` por 43a76cb80 | #993 mergeada |
| `claude/fix-oculta-cancelar-transferencia-261227-1841` | `bc31e2a61487d246eeeab4b67c5e0cfb694b016b` | 35ce96cfd | #1452 fechada |
| `claude/fix-onda1-prettier-261226-1350` | `4ab121c127e7b7e63577d9f5a9ba4116d3a9c3b7` | `package-lock.json` indevido em repo bun; `ErrorBoundary.tsx:71–72`, `layoutRoutes.tsx:37` | #1406 fechada |
| `claude/fix-rate-limit-edges-ia-261213-1000` | `972dad5a7e96106ce8bfafcb3f100dc4de577e15` | `git merge-tree 2aec09d45 B` = árvore de 2aec09d45: naquele commit de `main`, B não acrescentava nada | #998 fechada |
| `claude/fix-resgate-990-relatorios-261214-0030` | `675ece3546a11555493689fda4d847f391c82296` | resta cache ignorado (`.gitignore:5`) e a remoção de uma seção de docs que `main` mantém de propósito | #1027 fechada |
| `claude/fix-saldo-com-compra-completa-261227-1007` | `3e38c4ca1794fded23615c6df2ff0d1a2a0544c2` | P4 | — |
| `claude/fix-sentry-mascara-funcoes-261227-1223` | `426cdf887e853df147a42b715aa9b9f695bb9b83` | P1 | #1448 fechada |
| `claude/fix-supabase-js-versao-canonica-261226-0110` | `90ced82ab75499039c7aa6b9753bfa9eebbf99f2` | kit em `main` já usa `npm:@supabase/supabase-js@2` (`eventos-despachante/index.ts:11`; 833fb7d29, 8aa6acc51) | #1396 fechada |
| `claude/infra-branch-hygiene-261213-0900` | `17da7103e03f89ad44fbe7facef0658db6ddb053` | LL; `package.json` evoluiu em 83dd3ef1a; workflow e script já em `main` por 43a76cb80 | #991 fechada |
| `computador_local` | `aaaaceac883d55db38e0f6dc3e252167661403e4` | `git rev-list --count D..B` = 0 | — |
| `copilot/feat-aliquotas-referencia-261214-1130` | `12a90a69e9753299ce312477c786b3a1583f4cf9` | 39cd91f49 e 4f5a5acaf | #1066 fechada |
| `copilot/feat-fin06-exportacao-central-auditada-261215-1400` | `a0d33f72ed8e968daa56ffc22d31814776056755` | 55645cb41; `exportacao-auditada.ts:23–27`, `export-utils.ts:7,19` | #1123 fechada |
| `copilot/feat-nf-autorizada-publica-29121710` | `ec5c421fc9ebeab9747a9f92df8494a48818d189` | produção aplicou 20261229235000 (`:55`) | #1494 fechada |
| `copilot/feat-ordem-beneficios-261214-1230` | `698650b3cb4abe7552263d1ccf6e967e618d3348` | LL; arquivo residual evoluiu em 75fd4bdaf | #1079 fechada |
| `copilot/feat-ordem-beneficios-2612162125` | `2882fb89000fff28a881481ac58ab143acfb72ee` | LL; arquivo residual evoluiu em 75fd4bdaf | #1154 fechada |
| `copilot/feat-porta-indicadores-360-291226` | `fd6707f40dc552e72c8d44df39c9c1cbda5594c3` | P6 | #1473 fechada |
| `copilot/feat-portal-cliente-261224-2200` | `2c0c1498a72520f35f97244badc1936f12a79707` | função do portal registrada em `supabase/config.toml:134` | #1180 fechada |
| `copilot/feat-portal-cliente-publico-261214-1500` | `410d0a7e40314781dd15b22d3bcd812fcb0a3277` | função do portal registrada em `supabase/config.toml:134` | #1080 fechada |
| `copilot/feat-tabela-registro-operacional-291226` | `20ad2d08d80ddd2986b88b34b7af750902839b21` | P6 | #1486 fechada |
| `copilot/feat-ux04-fila-offline-221223-0600` | `ece33504ab0f8151b01a8377bd68dd5ff0522c9b` | P7 | #1311 fechada |
| `copilot/fix-1063-conciliacao-ibs-2612151840` | `c66ed9cfb961fb015d8578b4eec5aae6e3c0eafc` | P7 | #1159 fechada |
| `copilot/fix-1066-aliquotas-ibs-cbs-2612151920` | `6105fcb023e313ebc455377dcf19fa5557825322` | 39cd91f49 e 4f5a5acaf | #1162 fechada |
| `copilot/fix-1475-renomeia-migrations-291226` | `40d049d45025a44cb1edd5e36bb0ce4e949d5b57` | 20261225010000 em `main` e em produção; `vw_navegacao_7d` idêntica (diff 0); versão de e-mail do SSO substituída por 20261204150000, aplicada | — |
| `copilot/fix-asaas-caixa-corrige-3012310310` | `74e44e8e5fd27784c2b62bdfde692545a4c37e7c` | 955337744; produção aplicou 20261231200000 | #1512 fechada |
| `copilot/fix-asaas-navigate-30122345` | `dd4a7e13f4095d5b4605b14d83ef7f90094c487c` | LL; `Asaas.tsx` evoluiu em bd0940344 | — |
| `copilot/fix-cob06-asaas-titulo-261216-0645` | `545c767857bac7c6db699fd778874f595a8e256d` | P8 | #1097 fechada |
| `copilot/fix-cob06-asaas-titulo-2612162110` | `2144721537b9a0898ff6485c330a558efbb738f9` | P8 | #1151 fechada |
| `copilot/fix-cob06-asaas-titulo-261225-0040` | `e31149153ba4b585a543c3a3a56a8252c8885343` | P8 | #1191 fechada |
| `copilot/fix-conciliacao-cbs-ibs-261214-0905` | `bfa95b73cdd2f65ead22c5c2f433ccc006aebc04` | P7 | #1063 fechada |
| `copilot/fix-ct04-contabilizar-idempotencia-261215-0717` | `6ab846454b608da464023fc8e934d32d516d8d04` | 30816f49f; idempotência coberta em `index.test.ts:517,532` | #1102 fechada |
| `copilot/fix-e1483-gatilho-transacoes-3012310230` | `7b7fefb9f7c3f429844ad988bb78089341921902` | 955337744; produção aplicou 20261231200000 | #1503 fechada |
| `copilot/fix-fin01-external-data-papel-colunas-261215-1145` | `f4029876eeeac6e14bf7304f6d05a3a9176e3658` | obsoleta: pede a coluna `papel`, que não existe; `main` usa `role` em `external-data/index.ts:147` (235ba5a5b) | #1109 fechada |
| `copilot/fix-fin01-external-data-papel-colunas-261216-1530` | `51ccd98a90f5d1949fff88a8785edf41fd222753` | obsoleta: pede a coluna `papel`, que não existe; `main` usa `role` em `external-data/index.ts:147` (235ba5a5b) | #1132 fechada |
| `copilot/fix-fin02-mcpquery-somente-leitura-261215-1115` | `b96e23bfbcf8d2779dc33a065ad90f6ec3ce50d8` | 235ba5a5b; `mcp-query/index.ts:172–250` | #1108 fechada |
| `copilot/fix-fin03-fin04-exportacao-cadastro-auditada-261215-1205` | `f39d37d47c5164c18ce1a7bb8fe00ba50f7996bd` | papel/`role` em `external-data/index.ts:147`; 235ba5a5b; registro de exportação em cb7712ab4 | #1110 fechada |
| `copilot/fix-fin03-fin04-exportacao-cadastro-auditada-261216-1205` | `839a5fc04db1a2a94d4c85724326e5e59c2670d4` | P9 | #1134 fechada |
| `copilot/fix-fin05-export-contas-auditado-261215-1330` | `e6f9ac0049e5e1f0281ad82c76f64983d1e7f860` | papel/`role` em `external-data/index.ts:147`; 235ba5a5b; registro de exportação em cb7712ab4 | #1113 fechada |
| `copilot/fix-fin07-auditlog-export-auditado-261215-1340` | `c374243a9cadd1064bbca2f1bcb167a02c70d724` | `main` é mais restrita: trilha não exportável, `AuditLogsFiltros.tsx:70` (93a02ece0) | #1114 fechada |
| `copilot/fix-fin09-destinatarios-internos-261215-1700` | `d243cdff9f6db0620d84a235645ebcf336678281` | LL; evoluiu em 23454d2bd | #1125 fechada |
| `copilot/fix-fin11-21-22-links-261224-2330` | `f3dbec6f561abe404e8bd69e1c58c91498e56ee4` | P10 | #1184 fechada |
| `copilot/fix-fin11-21-22-links-sensiveis-261223-1630` | `ce30b6a8b6d0b34aba1d2dbb76eb586d0d5932d1` | P10 | #1175 fechada |
| `copilot/fix-fin11-sped-link-curto-e-trilha-261215-1400` | `b39dc31bb6904e3078c3e2617e90d4acefdbd603` | `git merge-tree e839d3e19 B` = árvore de e839d3e19: naquele commit de `main`, B não acrescentava nada | #1115 fechada |
| `copilot/fix-fin15-16-sem-apagar-log-2612161900` | `3c1e1d3602b644d02bc6fa85d731b51fc35b61e1` | P11 | #1145 fechada |
| `copilot/fix-fin15-fin16-sem-delete-log-261215-1720` | `43f8775f545aa944661d42d9e296194605772236` | LL; evoluiu em f29e9e4d3 | #1127 fechada |
| `copilot/fix-fin16-sem-delete-em-massa-261215-1745` | `62d63f7dd478d11c2f9a813eb4898604847be77d` | P11 | #1126 fechada |
| `copilot/fix-fin18-bitrix-campos-minimos-261215-1810` | `119dd16bb79701e03a754d39e5cd929c678ab39a` | resta só `deno.lock` gerado; `bitrix-ip.ts` em 8ee46760d | #1128 fechada |
| `copilot/fix-fin21-token-contador-uso-unico-261216-1315` | `953950e1877516f34b68c63fd267d732a3cd294b` | P10 | #1136 fechada |
| `copilot/fix-fin21-token-revogavel-261215-1640` | `ec785328ce86f856f48447a0aa9acc8a521b2cf2` | P10 | #1120 fechada |
| `copilot/fix-rel02-meta-realizado-261215-0950` | `425eaefe35cea8c1bb1539907809c174064b9907` | LL; evoluiu em ed6aa782e e 4825c4550 | #1106 fechada |
| `copilot/fix-seg02-ai-analyzer-empresa-261215-0654` | `4ddc388a3ce9b3aeaef9eb0ad52526d5f0e4ccea` | LL; evoluiu em 3d2fa28e7 | #1098 fechada |
| `copilot/fix-seg23-isolamento-empresas-221223-0700` | `819f0e10416982a17dc10b45e221595d4ecf8d5d` | `git merge-tree aaaaceac8 B` = árvore de aaaaceac8: naquele commit de `main`, B não acrescentava nada | #1313 fechada |
| `copilot/fix-seg25-anomalias-2612162135` | `463cb27bc4e188b0f14da3a1972465b4135edc41` | 85a267983; coberto em `index.test.ts:28` | #1155 fechada |
| `copilot/fix-seg25-anomalias-261225-0050` | `e9c57bababe361faae07aeaa0de0f0ea299cff2b` | 85a267983; coberto em `index.test.ts:28` | #1192 fechada |
| `copilot/fix-seg25-relatorio-anomalias-261215-0654` | `fafb4d5b03b5086f306eef22e32188e51e898946` | 85a267983; coberto em `index.test.ts:28` | #1099 fechada |
| `copilot/fix-volta-1472-3012312150` | `8d6ace9d183cffa31cfd5906bfe80244a4e1166e` | 9dba2f445; a migration 20261229191400 que ela desfaz não existe no repo nem em produção | #1505 fechada |
| `copilot/fix-volta-1509-3012310305` | `36206aef637ad994ccb3121de6b709ddc301b938` | P1 | — |
| `resgate/20261223/NAO-COMMITADO-e9bbc84` | `e9bbc84bfb4a1e5387e5d4b7f4ac10bcea483f59` | P7 | #1353 fechada |
| `resgate/20261223/b1268-refs-heads-claude-feat-kit-01931-240108-b8e8250` | `b8e8250c526e99369494308fa0bdab549f4faaa3` | escrita atômica em `scripts/check-migrations.mjs:182–183` (e1a65f2d4) | — |
| `resgate/20261223/b1268-refs-heads-claude-feat-telemetria-navegacao-funil-2212-495234e` | `495234e1533b158f5e6fbf0996d6a658cefe4a78` | P5 | — |
| `resgate/20261223/b1268-refs-heads-copilot-feat-fis35-selo-cache-221223-0300-9e04c26` | `9e04c26ebf38721f7da53074f0abc7ca4bd157af` | `SeloCnpj.tsx:36` e `cnpja-lookup:153` | — |
| `resgate/20261223/b1268-refs-heads-copilot-fix-fin02-mcp-somente-leitura-22122-db5913a` | `db5913ad217793cccc75191aeac7460f8ee0b8e2` | `git merge-tree d40d8859c B` = árvore de d40d8859c: naquele commit de `main`, B não acrescentava nada | — |
| `resgate/20261223/b1268-refs-heads-copilot-fix-seg23-isolamento-empresas-22122-970e7f5` | `970e7f5f5ac96e989a961db2139d63c4fa8215fe` | `git merge-tree aaaaceac8 B` = árvore de aaaaceac8: naquele commit de `main`, B não acrescentava nada | — |
| `resgate/20261223/b1268-refs-heads-copilot-fix-ux04-tipo-operacao-offline-2312-f31d2a2` | `f31d2a20046129653e819f4c2c758318e42d3fcd` | P7 | — |
| `resgate/20261223/b1268-refs-heads-resgate-20261224-consolidacao-cluster-inter-4e7df6d` | `4e7df6d360d15e0de583ed99168801e751f72e1e` | P9 | — |
| `resgate/20261223/b1268-refs-stash-fb68714` | `fb68714838d695530bb936e2570df87fff2c5f55` | todo blob não apagado é idêntico, byte a byte, a uma versão do histórico de `main`; o que ela apaga está vivo; commit de arquivos soltos (ffa6cd17c) vazio | — |
| `resgate/20261223/bundle-HEAD-d97cd35` | `d97cd354b369e2ee1b3e01ed6c968e4a054689b6` | 814c0ea21; `check-papel-vocabulario:55`, `EmpresaForm:484`, `processar-nf-ocr:100–105` | — |
| `resgate/20261223/bundle-gate047-mudancas-6c5df1b` | `6c5df1bdec2c68119019fb956f1838b1c52bfb04` | `test-canonical-db-gates.mjs:256–260,1121–1143` | — |
| `resgate/20261223/f02fix-b6083c9` | `b6083c938f5811ff83f6766ccc0518bddea4d0dd` | 235ba5a5b; `mcp-query/index.ts:172–250` | — |
| `resgate/20261223/fix1195-22afe2e` | `22afe2ec026a14b8bf56e32ee828b15286bc466d` | LL; evoluiu em 2e046a205 | — |
| `resgate/20261223/fix1220-ab62c99` | `ab62c99e2586a0a94f99a03c6c737f19e3419f1b` | obsoleta: usa a tabela `contatos`, que não existe em produção; `main` usa `contatos_financeiros` (c63c9de4d) | #1346 fechada |
| `resgate/20261223/fmt-1142-a8e3b26` | `a8e3b26c27ce2e60b14a9d90c48b427d41d4b55a` | P9 | #1347 fechada |
| `resgate/20261223/fmt-1200-7936aed` | `7936aedf75d8ff1fc2fe72189e7d447af5eab487` | P11 | — |
| `resgate/20261223/fmt-1204-1b56b74` | `1b56b74858a0b02688659504f93ef59e28fda16b` | LL; evoluiu em 2e046a205 | #1348 fechada |
| `resgate/20261223/fmt-1209-00462ea` | `00462ea8a7c106463ec4f2b2f8d59133754de23e` | P9 | #1349 fechada |
| `resgate/20261223/m1198-8da86db` | `8da86db2a5a2902c74c7fc8ddd4ed56025aefc17` | 235ba5a5b; `mcp-query/index.ts:172–250` | #1350 fechada |
| `resgate/20261223/pr-276-2ce21a0` | `2ce21a0b38934d3c46945d5820bd2c3777661214` | `git merge-tree 4a0178825 B` = árvore de 4a0178825: naquele commit de `main`, B não acrescentava nada | — |
| `resgate/20261223/pr995-07c1368` | `07c13688418ac16436412449824b24c40b3ca2aa` | resta só formatação de tabela markdown | — |
| `resgate/20261223/stash1-4f9dafa` | `4f9dafa14c1318fd6d3dd8d76d5208716ce959d0` | P8 | — |
| `resgate/20261223/work-276-207b110` | `207b1105478214ad57984bfa9cbf27b1e2a36993` | `git merge-tree 4a0178825 B` = árvore de 4a0178825: naquele commit de `main`, B não acrescentava nada | — |

<!-- prettier-ignore-end -->

## Achados fora do escopo

- O site em produção não recebe deploy desde 2026-12-27 21:46 UTC (324e11ff3). Os deploys seguintes da `main` estão `BLOCKED` na Vercel; o status do commit 8b1ae12b6 diz `Deployment rate limited — retry in 24 hours`.
- A busca de clientes no cadastro externo ainda estoura o tempo às vezes: 3 ocorrências em 30/12, já com limite de 50. O custo está em ordenar os 56 mil clientes, não no limite: `EXPLAIN ANALYZE` leu 13,9 mil blocos com 50 e 14,4 mil com 200.
- Produção não tem gatilho em `auth.users` que crie o perfil de usuário novo: 2 dos 8 usuários estão sem linha em `profiles`. As migrations criam `on_auth_user_created` (`20251214170739`, linha 575).
- Também faltam em produção os gatilhos `trg_validar_sso_provider` e `on_etapa_cobranca_change`, criados por migrations.
- `alertas.prioridade` é enum no replay das migrations e `text` em produção; `recusa_avisa_financeiro.test.sql` falha no replay por isso.
