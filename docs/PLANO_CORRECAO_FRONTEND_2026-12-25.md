# Plano de correção do front-end (2026-12-25)

> Origem: auditoria executada em `main` @ `28a863c` (128 telas abertas em 1366 px e 390 px, com login e rede
> simulados; produção só leitura). Em conflito com este arquivo, vale `AGENTS.md`.
> Complementa `docs/AUDITORIA_TECNICA_20261223.md`, que cobre servidor e integrações.

A ordem é por impacto no negócio. Um item só vira **Feito** com o número da PR e a prova do comportamento.

## Onda 1 — Falha do servidor nunca vira zero

| Item | Problema | Onde | Correção | Estado |
| --- | --- | --- | --- | --- |
| F-01 | Com o servidor em erro, 12 de 24 telas mostram R$ 0,00 ou lista vazia, sem aviso fixo | Dashboard, Contas a Receber, Relatórios, Demonstrativos, Tesouraria, Movimentações, Conciliação, Clientes, Fornecedores, Aprovações, Painel de Recebimentos, Pagamentos Recorrentes | `QueryBoundary`/`QueryErrorState` (`src/components/ui/query-boundary.tsx`), já usados em Financeiro e Fluxo de Caixa | Feito (PR 1386): com o servidor simulado em erro 500, as 12 telas mostram aviso com "Tentar novamente"; Contas Bancárias recebeu o mesmo aviso |

## Onda 2 — Dinheiro e datas

| Item | Problema | Onde | Correção | Estado |
| --- | --- | --- | --- | --- |
| F-02 | Parcela de 31/01 pula fevereiro (31/01, 03/03, 31/03, 01/05) | `ContaReceberForm.tsx:234-235` | `addMonths` a partir da data original | Feito (PR 1386): `ContaReceberForm.parcelas.test.tsx` |
| F-03 | Acordo com parcela no dia 31 fica preso no dia 28 depois de fevereiro | `useAcordosParcelamento.ts:87` | `addMonths` da data original, não acumulado | Feito (PR 1386): `useAcordosParcelamento.criacao.test.tsx` |
| F-04 | IBS/CBS erram R$ 0,01 em 4,95% de 400.000 contas (arredondamento duplo) | `reforma-tributaria/arredondamento.ts:21-33` | Arredondar uma vez, mantendo a regra do par no empate | Feito (PR 1386): `arredondamento.test.ts`, 100.000 valores |
| F-05 | Datas aparecem um dia antes no fuso do Brasil | `PagamentosRecorrentesList.tsx:247`, `PlanosAcaoPanel.tsx:222`, `RelatoriosResumosSemanais.tsx`, `useConciliacao.ts:92,112`, telas do Bling e relatórios | `parseDateOnly` (`src/lib/formatters.ts:30`) | Feito (PR 1386): suíte de testes |
| F-06 | Depois das 21h do último dia, "pago no mês" já conta o mês seguinte | `Financeiro.tsx:87,98` e outros usos de `toISOString()` como data local | Data local | Feito (PR 1386): suíte de testes |
| F-07 | Orçamento de dezembro quebra a partir de 2027 ("mês 13") | `useBudget.ts:65-69` | Calcular o mês seguinte | Feito (PR 1386): `periodos-e-escopo.test.tsx` |

## Onda 3 — Estabilidade e privacidade

| Item | Problema | Onde | Correção | Estado |
| --- | --- | --- | --- | --- |
| F-08 | Recursão ao cair a conexão em tempo real (~1.297 erros em 7 dias em produção) | `useAprovacoesPendentesCount.ts:24-31,58-60` | Zerar o canal antes de removê-lo | Feito (PR 1386): `useAprovacoesPendentesCount.test.tsx`; queda de erros a medir em produção |
| F-09 | Leitor de boleto por câmera bloqueado | `vercel.json` (`camera=()`) | `camera=(self)` | Feito (PR 1386): cabeçalho no `vercel.json` e no baseline |
| F-10 | Chave do portal do cliente não é ocultada na telemetria | `src/lib/telemetry.ts:98`, `src/lib/navigation.ts:434` | Incluir `/portal/` | Feito (PR 1386): `telemetry.test.ts`, `navigation.test.ts` |
| F-11 | O modo offline guarda endereços com chave de acesso | `public/sw.js:119-126` | Não guardar `/portal/`, `/contador/` e `/convite/` | Feito (PR 1386): `swRotasComChave.test.ts` |
| F-12 | Registros de teste (localhost) gravados na base de produção | `src/lib/telemetry.ts` | Não enviar a partir de `localhost` | Feito (PR 1386): `main.tsx`, só `localhost` |

## Onda 4 — Uso diário

| Item | Problema | Onde | Correção | Estado |
| --- | --- | --- | --- | --- |
| F-13 | Botões fora da tela a 1366 px | `PageHeader.tsx`, `/configuracoes`, `/demonstrativos` | Quebra de linha | Feito (PR 1386): 0 de 128 telas vazam a 1366 px |
| F-14 | 21 de 128 telas rolam para o lado no celular | Lista no fim deste arquivo | Ajuste por tela | Feito (PR 1386): 0 de 128 telas vazam a 390 px |
| F-15 | Acentos trocados por "?" (inclusive no portal do cliente) | `PortalClientePublico.tsx`, `MfaChallenge.tsx`, `RelatoriosResumosSemanais.tsx`, `useBulkActions.ts`, `validador-ncm-cst.ts` | Regravar textos | Feito (PR 1386): inclui as mensagens da função `portal-cliente`, que só mudam ao publicar as funções |
| F-16 | Baixa em lote sem confirmação | `ContasPagar.tsx:66-71`, `ContasReceber.tsx:128-134` | `confirm` com quantidade | Feito (PR 1386): confirmação com quantidade antes da baixa |
| F-17 | Troca de senha aceita 6 caracteres | `MeuPerfil.tsx:84-91` | `erroSenhaForte` | Feito (PR 1386): `MeuPerfil.telefone-bitrix.test.tsx` |
| F-18 | Falha ao checar a segunda etapa do login libera o acesso | `useNivelGarantia.ts:26-29` | Bloquear com "tentar novamente" | Feito (PR 1386): `ProtectedRoute.mfa.test.tsx` |

## Onda 5 — Volume e cadastro

| Item | Problema | Onde | Correção | Estado |
| --- | --- | --- | --- | --- |
| F-19 | Conciliação lê só as 500 transações mais recentes | `conciliacao-page-helpers.ts:132-137` | Ler tudo por páginas | Feito (PR 1386): `conciliacao-transacoes-paginadas.test.ts` |
| F-20 | Histórico do fluxo de caixa sem filtro de empresa e cortado pelo limite de linhas | `useFluxoCaixa.ts:197-240` | Filtro e paginação | Feito (PR 1386): `periodos-e-escopo.test.tsx` |
| F-21 | Busca de CNPJ apaga letras do formato novo | `BotaoBuscarCnpj.tsx:25-26` | Aceitar 14 caracteres alfanuméricos | Feito (PR 1386): `BotaoBuscarCnpj.test.tsx`; a função `cnpja-lookup` só muda ao publicar as funções |

## Onda 6 — Acessibilidade, velocidade e clareza

| Item | Problema | Onde | Correção | Estado |
| --- | --- | --- | --- | --- |
| F-22 | Contraste baixo em 123 telas, seletores sem nome em 53, campos sem rótulo em 25 | Menu lateral e filtros | Cores e nomes acessíveis | Feito (PR 1386): textos com contraste baixo de 681 para 64; botões sem nome de 131 para 2; campos sem rótulo de 60 para 3 |
| F-23 | ~600 KB comprimidos antes do login, inclusive gráficos | Chunks do Vite | Tirar gráficos da carga inicial | Feito (PR 1386): JS inicial de 2.067 KB para 1.569 KB (sem compressão), gráficos fora da carga inicial |
| F-24 | Defeito em uma tela derruba o sistema inteiro | `App.tsx:157` | `ErrorBoundary` por rota | Feito (PR 1386): `layoutRoutes.test.tsx` |
| F-25 | Rótulos em inglês e botão "PDF Corporativo" repetido | Contas a Pagar/Receber, Relatórios, Demonstrativos | Português | Feito (PR 1386): textos em português |
| F-26 | Buscadores liberados em sistema interno; imagem de compartilhamento do Lovable | `public/robots.txt`, `index.html` | `noindex` e bloqueio | Feito (PR 1386): `swRotasComChave.test.ts` |
| F-27 | Política do site permite domínios do Lovable | `vercel.json` | Retirar os domínios | Feito (PR 1386): `vercel.json` e baseline |

## Depende de decisão do dono

- **Sessões acumuladas:** 51.695 sessões para 3 usuários, 15.661 delas ativas nos últimos 7 dias: algo entra no sistema repetidamente e precisa ser achado antes da limpeza. Limpar apaga dado em produção e desconecta quem estiver dentro.
- **Scripts embutidos (`'unsafe-inline'`):** trocar por `nonce` exige servidor na entrega da página; muda a arquitetura.

## Telas do F-14 (excesso de largura em 390 px)

`/integracoes` 632, `/conciliacao` 614, `/relatorios` 536, `/cobrancas` 524, `/notas-fiscais` 494, `/admin/sso` 414,
`/admin/system-health` 336, `/contas-receber` 300, `/bitrix24` 269, `/centro-custos` 208,
`/tributario/catalogos-fiscais` 200, `/tributario/icms-st` 169, `/contas-pagar` 165,
`/tributario/relatorios-contabeis` 132, `/demonstrativos` 125, `/clientes` 114, `/tributario/oportunidades-elisao` 56,
`/alertas` 23, `/tributario/calculadora` 15, `/tributario/pis-cofins` 8, `/admin/compliance` 8.

## Descartado em teste

A troca de empresa funciona: em 8 telas com duas empresas simuladas, as consultas passaram a usar a nova empresa.
