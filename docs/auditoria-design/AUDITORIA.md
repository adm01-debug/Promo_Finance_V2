# Auditoria de design — Promo Finance V2

<!-- prettier-ignore-start -->

Data: 23/12/2026 · Código auditado: commit `d3a1ef3` da `main`, o mesmo que está em produção na Vercel · Nenhum código da aplicação foi alterado.

Este arquivo tem duas partes. A **Parte 1** é para o dono: notas, os 10 piores problemas e o que muda para quem usa. A **Parte 2** é a base de trabalho: medições, achados com arquivo e linha, percurso das tarefas e cobertura.

Documentos irmãos: [BRIEFING.md](./BRIEFING.md) (o pedido), [PADRAO-ALVO.md](./PADRAO-ALVO.md) (o padrão decidido) e [PLANO-150.md](./PLANO-150.md) (as etapas).

---

# PARTE 1 — RESUMO PARA O DONO

O sistema é completo e tem uma base boa: uma só biblioteca de ícones, uma só fonte de interface e 96% das cores já saindo do lugar certo. O que atrapalha é **proporção e acabamento**: o tamanho das coisas não acompanha a importância delas.

Três fatos resumem a auditoria:

- **Nas duas telas mais usadas, a pessoa não vê nenhuma conta ao abrir.** Em um notebook de 1366×768, a primeira linha de Contas a Pagar aparece a 1.166 px do topo e a de Contas a Receber a 1.296 px. A tela tem 768 px.
- **O título das páginas vai de 16 px a 96 px.** Em 48 telas ele é menor que o próprio subtítulo, por um defeito de uma linha só.
- **Quase um quarto dos textos é pequeno demais.** 8.447 de 35.508 textos medidos têm menos de 12 px.

A maior parte se resolve em poucos pontos do código, porque a causa está nas peças compartilhadas e não em cada tela.

## Nota por dimensão

Nota de 0 a 10. A coluna "dentro do padrão" é a linha de base: é o número que vai medir o progresso.

| Dimensão | Nota | Dentro do padrão hoje | O número que sustenta |
|---|:-:|:-:|---|
| Tamanho e proporção | 3 | 22% | 30 das 135 rotas têm título principal entre 20 e 28 px; os títulos vão de 16 a 96 px |
| Tabelas (enxergar o dado) | 2 | 3% | 1 de 38 tabelas com 8 ou mais registros mostra 8 linhas sem rolar; 21 não mostram nenhuma |
| Quebras de layout no celular (375 px) | 4 | 79% | 28 de 135 rotas ficam mais largas que a tela, inclusive 4 das mais usadas |
| Quebras no notebook (1366 px) | 5 | 97% / 47% | só 4 rotas rolam para o lado, mas 71 têm algum texto cortado |
| Espaços vazios | 5 | 67% / 53% | rotas com menos de 40% da primeira dobra vazia, em 1366 / 1920 px |
| Texto (tamanho mínimo) | 4 | 76% | 23,8% dos textos na tela têm menos de 12 px |
| Texto (escala) | 5 | 77% | 26 tamanhos diferentes no código; 77% dos usos já caem na escala de 6 |
| Fontes | 6 | 81% | 707 usos de um peso que não é carregado; 1 fonte carregada e nunca usada |
| Cor | 7 | 96% | 511 usos de cor solta em 14.613; identidade consistente |
| Contraste | 5 | 88% escuro / 86% claro | 4.086 e 4.711 textos abaixo do mínimo legível |
| Espaçamento | 7 | 93% | 1.015 de 15.051 valores fora da escala |
| Forma (cantos / sombras) | 4 | 70% / 37% | 40 cantos e 72 sombras diferentes |
| Componentes | 4 | 77% | 361 de 1.591 botões têm a altura trocada à mão; 38 cartões de indicador diferentes |
| Ícones | 7 | 91% | 1 biblioteca; 5 tamanhos cobrem 91% |
| Estados e retorno | 3 | 30% | 246 de 351 consultas não avisam quando falham; 36 ações destrutivas sem confirmação |
| Acessibilidade | 4 | 51% | 562 de 1.158 campos sem rótulo ligado; 52 botões de ícone sem nome |
| Navegação | 5 | 18% | 8 de 44 conjuntos de abas ficam no endereço da página |
| Textos e formatos | 4 | 52% | 65 de 126 rotas têm o mesmo nome no menu e no título; 253 textos em inglês |

Média: **4,7**.

## Os 10 piores problemas

1. **Contas a Pagar e a Receber escondem as contas.** Cabeçalho, indicadores e filtros ocupam mais que a tela inteira do notebook. `src/pages/ContasPagar/components/List.tsx:239`
2. **O botão de criar conta fica fora da tela.** Em Contas a Pagar e a Receber, a barra de ações não quebra linha: a página chega a 1.892 px em uma tela de 1.366. `src/components/layout/PageHeader.tsx:100`
3. **No celular, 28 telas passam da largura.** Entre elas Pagar, Receber, Conciliação e Cobranças. `src/components/ui/tabs.tsx:30`
4. **Título de página menor que o subtítulo em 48 telas.** O código pede um estilo que não existe. `src/components/layout/PageHeader.tsx:69`
5. **Texto invisível.** 60 textos usam a cor de fundo como cor de letra: "Gerado" em Boletos e "Entradas (compras)" em Notas Fiscais somem. `src/pages/Boletos.helpers.ts:19`
6. **A ação em lote e a janela de confirmação podem abrir fora da tela.** Em Contas a Pagar, a barra de ações em lote abriu 416 px abaixo do que se vê. `src/components/layout/transitions/PageTransition.tsx:28`
7. **O botão da IA cobre o que a pessoa precisa clicar.** "Resolver" em Alertas, copiar linha em Boletos e "Continuar com Google" no login pelo celular. `src/components/copilot/CopilotGlobalFloat.tsx:213`
8. **Cancelar nota, cancelar boleto e outras 34 ações acontecem com um clique só, sem confirmar.** `src/components/nfe/BlingNFePanel.tsx:394`, `src/pages/Boletos.tsx:303`
9. **Quando a busca falha, a tela diz que não há nada.** Clientes mostra "Nenhum cliente cadastrado" se a internet cair. `src/pages/Clientes.tsx:89`
10. **As telas do dia a dia falam inglês.** "Maturity Horizon", "Purge Record", "Novo Comando". `src/pages/ContasPagar/components/List.tsx:259`, `src/pages/ContasReceber.tsx:221`

## O que quem usa vai perceber depois

- Abre Contas a Pagar e já vê as contas do dia, com pelo menos 8 linhas na tela.
- Lê tudo sem forçar a vista, no tema claro e no escuro.
- Usa no celular sem arrastar a tela para o lado.
- Encontra o título e o botão principal sempre no mesmo lugar e do mesmo tamanho.
- Não cancela nem exclui nada por engano: o sistema pergunta e diz o nome do item.
- Sabe quando algo falhou, em português, e o que fazer.
- Não precisa reaprender nada: menu, telas, cores e fluxos continuam os mesmos.

---

# PARTE 2 — BASE DE TRABALHO

## Sumário da Parte 2

- [O QUE IMPORTA NESTE SISTEMA (Fase 0)](#o-que-importa-neste-sistema-fase-0)
- [Inventário e linha de base](#inventário-e-linha-de-base)
- [Achados](#achados)
- [Espaços vazios e quebras](#espaços-vazios-e-quebras)
- [Componentes, ícones e layout](#componentes-ícones-e-layout)
- [Estados e retorno ao usuário](#estados-e-retorno-ao-usuário)
- [Textos, formatos e fontes](#textos-formatos-e-fontes)
- [Navegação, acessibilidade e responsivo](#navegação-acessibilidade-e-responsivo)
- [Cobertura](#cobertura)

## Como foi medido

- **Produção (Vercel).** As telas públicas foram abertas em https://promo-finance-v2-pro.vercel.app: login, acesso corporativo, redefinir senha, status e página inexistente.
- **Aplicação local, mesmo commit.** As demais telas pedem login e não há credencial de teste. Foram abertas em uma compilação local do commit `d3a1ef3`, com **dados simulados** e usuário administrador. Nenhum banco real foi lido ou gravado.
- **Alcance.** 135 rotas em 375×812, 1366×768 e 1920×1080; mais 1366 no tema claro; mais conteúdo extremo (nome de 80 caracteres, valor de 9 dígitos) em 375 e 1366; mais lista vazia em 1366; mais 18 listas com um item e com centenas. São 981 medições de tela.
- **Código.** 2.048 arquivos de interface lidos por script (árvore do TypeScript), sem testes; 86.491 classes de estilo contadas.
- **Limite do conteúdo extremo.** Em 5 rotas (`/tributario`, `/tributario/dashboard`, `/tributario/certificados-digitais`, `/contas-pagar/bloqueios`, `/admin/edge-health`) os cenários claro, vazio e extremo usaram dados incompletos; nelas vale a medição normal.
- **Marcas.** NÃO VERIFICADO VISUALMENTE = lido no código, não visto na tela. "Varredura" = achado por script, linha não aberta uma a uma.

# O QUE IMPORTA NESTE SISTEMA (Fase 0)

Frequência e peso são inferidos do código: o Web Analytics da Vercel está desligado.

## a) Para que serve e quem usa

Sistema financeiro de um grupo de empresas: contas a pagar e a receber, aprovação de pagamento, conciliação bancária, cobrança, fluxo de caixa, notas e impostos. A pessoa trabalha dentro de uma empresa ativa.

| Perfil | O que faz | Onde está escrito |
|---|---|---|
| Administrador | Tudo, mais usuários, alçada, integrações e auditoria | `src/components/auth/ProtectedRoute.tsx:14`, `docs/MATRIZ_PAPEIS.md` |
| Financeiro | Opera e aprova: pagar, receber, conciliar, cobrar | idem |
| Operacional | Cadastra e lança, sem aprovar | idem |
| Visualizador | Só consulta | idem |

O papel que vale é o da empresa ativa (`src/lib/papel-efetivo.ts:10`). Das rotas, 31 exigem papel (`grep -rn "requiredRoles" src/routes/*.tsx | wc -l`): 21 só para admin e 10 para admin e financeiro. As demais pedem só login.

**O menu tem 124 itens** em 5 grupos (`grep -oE "href: '"` nos dois arquivos de menu):

| Grupo | Itens | Arquivo |
|---|---:|---|
| Visão Geral | 8 | `src/components/layout/sidebar/sidebarNavGroupsData.ts:50` |
| Financeiro | 17 | `src/components/layout/sidebar/sidebarNavGroupsData.ts:75` |
| Fiscal & Documentos | 50 | `src/components/layout/sidebar/sidebarFiscalNavGroup.ts:34` |
| Cadastros | 13 | `src/components/layout/sidebar/sidebarNavGroupsData.ts:109` |
| Administração | 36 | `src/components/layout/sidebar/sidebarNavGroupsData.ts:143` |

34 dos 124 têm o ponto pulsante de destaque (`highlight: true`), então o destaque não destaca. Fiscal é o maior grupo e nenhuma das telas dele tem peso 1 na tabela (e), fora Notas Fiscais.

**O papel muda o menu, não a tela.** O menu esconde o que o papel não abre (`src/components/layout/sidebar/SidebarNavGroups.tsx:38`). Mas `hasRole`/`papelEfetivo` não aparece em nenhum arquivo de Contas a Pagar ou a Receber (`grep -rln "hasRole\|papelEfetivo"` nas pastas das duas telas: 0). Pelo código, o visualizador vê Novo Registro, Register Payment e Purge Record como todo mundo. NÃO VERIFICADO VISUALMENTE com esse papel.

---

## b) Tarefas mais frequentes por perfil

| Perfil | Tarefas, da mais para a menos frequente (inferido) |
|---|---|
| Administrador (7) | T02 aprovar · T01 ver o dia · T07 alertas · T03 usuários · T04 alçada · T05 integrações · T06 auditoria |
| Financeiro (8) | T09 pagar · T10 receber · T11 conciliar · T02 aprovar · T12 cobrar · T08 lançar a pagar · T13 fluxo de caixa · T14 fechar o mês fiscal |
| Operacional (7) | T08 lançar a pagar · T15 lançar a receber · T16 cadastrar cliente/fornecedor · T17 boleto · T18 compra · T19 importar XML · T20 ler comprovante |
| Visualizador (6) | T01 ver o dia · T21 consultar contas · T13 fluxo de caixa · T22 exportar relatório · T23 consultar nota · T07 alertas |

O passo a passo está em (f), junto com as 4 perguntas, para não repetir. Cada controle traz o nome que aparece na tela.

---

## c) O que se procura primeiro e a ação principal de cada tela

| Tela | Procura primeiro | Ação principal | A ação aparece na 1ª dobra em 1366×768? |
|---|---|---|---|
| Dashboard (`/`, `/dashboard`) | Saldo, a receber, a pagar, atrasados | abrir o cartão que preocupa — **cartão Compromissos a Pagar** (`src/components/dashboard/DashboardExecutivoConteudo.tsx:44`) | Sim. Página com 17.958 px de altura |
| Contas a Pagar | o que vence hoje e quanto | registrar pagamento — **Register Payment** (`src/components/contas-pagar/ContasPagarTableRow.tsx:315`) | **Não**. A tabela começa em ~1.075 px e a página tem 1.626 px de largura |
| Contas a Receber | quem deve, quanto e há quantos dias | registrar recebimento — **Registrar recebimento ($)** (`src/components/contas-receber/row/AcoesCell.tsx:96`) | **Não**: a 1ª linha está em y=1.296 |
| Aprovações | fila do que espera por mim | aprovar — **Aprovar** (`src/components/aprovacoes/AprovacoesPendentes.tsx:270`) | **Não** para admin: fila abaixo de 3 cartões de configuração |
| Conciliação | transações pendentes | conciliar — **Conciliar** (`src/pages/ConciliacaoPendentesConteudo.tsx:201`) | Parcial: a fila começa depois das 9 abas |
| Cobranças | maiores devedores | cobrar ou propor acordo — **Novo Acordo Proativo** (`src/pages/Cobrancas.tsx:395`) | **Não**: título e abas ocupam a dobra |
| Fluxo de Caixa | saldo atual e projetado | trocar período e cenário — **7 / 15 / 30 / 90 dias** (`src/components/fluxo-caixa/FluxoCaixaHeader.tsx:59`) | Sim, mas 4 dos 5 valores saem cortados |
| Fechamento Mensal | o que falta para fechar | fechar — **Validar e fechar período** (`src/components/tributario/dashboard/AssistenteFechamentoMensal.tsx:120`) | Sim |
| Clientes | o cliente pelo nome ou CNPJ | cadastrar — **Novo Cliente** (`src/pages/Clientes.tsx:243`) | Sim. A 1ª linha da lista não aparece |
| Fornecedores | o fornecedor pelo nome ou CNPJ | cadastrar — **Novo Fornecedor** (`src/pages/Fornecedores.tsx:210`) | Sim. A 1ª linha da lista não aparece |
| Boletos | boleto por sacado e situação | emitir — **Novo Boleto** (`src/pages/BoletosHeader.tsx:121`) | Sim |
| Compras | situação do pedido | criar pedido — **Novo Pedido** (`src/pages/Compras.tsx:147`) | Sim |
| Importação XML | onde soltar os arquivos | importar — **Importar (N)** (`src/components/reforma-tributaria/ImportacaoXMLPanel.tsx:206`) | Sim (área de soltar) |
| Comprovante OCR | onde enviar a foto | enviar — **Câmera / Arquivo** (`src/components/comprovantes/ComprovanteOCR.tsx:226`) | Sim |
| Notas Fiscais | a nota pelo número ou chave | ver ou baixar — **Ver detalhes / Copiar chave / XML / DANFE** (`src/pages/NotasFiscaisAbas.tsx:232`) | Parcial |
| Relatórios | receita, despesa e saldo do período | exportar — **Exportar (Relatórios)** (`src/pages/Relatorios.tsx:249`) | Sim |
| Demonstrativos | resultado do período | exportar — **Exportar do Demonstrativo** (`src/pages/Demonstrativos.tsx:227`) | Sim, mas a 1ª linha está em y=1.064 |
| Movimentações | entrada ou saída por data | consultar; não há ação (`src/pages/Movimentacoes.tsx:240`) | Sim, 2 linhas visíveis |
| Alertas | o que é crítico | resolver — **Resolver** (`src/pages/Alertas.tsx:288`) | Sim |
| Usuários | a pessoa e o perfil dela | trocar perfil — **seletor Alterar Perfil** (`src/pages/Usuarios.tsx:320`) | Sim |
| Alçada | quem pode aprovar | atribuir — **Atribuir Papel** (`src/pages/admin/AlcadaPagamentoAdmin.tsx:79`) | Sim |
| Integrações | o que está fora do ar | abrir o conector — **cartões dos conectores** (`src/pages/Integracoes.tsx:189`) | Sim |
| Logs de Auditoria | quem fez o quê e quando | abrir o detalhe — **Ver detalhes (olho)** (`src/components/audit/AuditLogTable.tsx:115`) | **Não**: o cabeçalho da tabela fica em ~709 px |

---

## d) Onde é usado: notebook, monitor e celular

O sistema foi feito para **computador e celular**. A divisão exata entre os dois não é medida.

| Evidência | Onde |
|---|---|
| Troca para o modo celular abaixo de 768 px | `src/hooks/use-mobile.tsx:3` |
| Barra inferior com Dashboard, Receber, Pagar, Expert e Menu | `src/components/layout/sidebar/MobileBottomNav.tsx:22`, `src/components/layout/sidebar/mobileBottomNavItems.ts:15` |
| Cabeçalho próprio do celular | `src/components/layout/MainLayout.tsx:66` |
| App instalável, com atalhos Dashboard, Contas a Pagar e Contas a Receber | `public/manifest.json:7`, `public/manifest.json:42` |
| Câmera traseira para fotografar comprovante | `src/components/comprovantes/ComprovanteOCR.tsx:248` |
| Área segura do iPhone nas margens | `src/components/layout/MainLayout.tsx:90` |
| Atalhos de teclado (Ctrl+K, Ctrl+E): uso intenso no computador | `src/components/layout/Header.tsx:127`, `src/components/empresa/EmpresaScopeBar.tsx:42` |
| Tabelas com largura mínima de 800 px por padrão | `src/components/ui/table.tsx:11` |
| Contas a Pagar com largura mínima de 1.200 px | `src/pages/ContasPagar/components/List.tsx:239` |

No notebook de 1366 px sobram **1.086 px** de conteúdo com o menu aberto (280 px, `src/components/layout/ResponsiveSidebar.tsx:43`): menos que os 1.200 px da tabela de Contas a Pagar.

**Largura real da página:** ver "Espaços vazios e quebras". A 375 px, 28 de 135 rotas passam da tela; a 1366, 4. Pagar, Receber, Conciliação e Cobranças estão entre elas, e as duas primeiras são botões fixos da barra inferior.

---

## e) Todas as rotas

Fonte: `src/routes/*.tsx` e `src/App.tsx` (135 rotas). `/` e `/dashboard` usam a mesma página, assim como `/tributario` e `/tributario/dashboard`.

**Peso é inferido do código, não medido:** 1 diária · 2 semanal ou mensal · 3 eventual ou administração.

Todas as rotas foram capturadas em 375, 1366 e 1920.

Totais: peso 1 = **15**, peso 2 = **51**, peso 3 = **69**. Trabalho = 127, vitrine = 8 (inclui as 3 telas de entrada). Tipos: lista/tabela 42, painel 38, formulário 30, configuração 15, vitrine 5, catálogo 2, detalhe 1, conversa 1, detalhe (erro 404) 1.

| Rota | Arquivo da página | Tipo | Trabalho ou vitrine | Peso |
|---|---|---|---|:-:|
| `/auth` | `src/pages/Auth.tsx` | formulário | vitrine | 1 |
| `/auth/corporate` | `src/pages/auth/CorporateOnboarding.tsx` | formulário | vitrine | 3 |
| `/reset-password` | `src/pages/ResetPassword.tsx` | formulário | vitrine | 3 |
| `/contador/:token` | `src/pages/ContadorReadonly.tsx` | painel | trabalho | 3 |
| `/status` | `src/pages/StatusPage.tsx` | painel | trabalho | 3 |
| `/design-system-debug` | `src/pages/design-system-debug.tsx` | vitrine | vitrine | 3 |
| `/__especimes` | `src/pages/dev/Especimes.tsx` | vitrine | vitrine | 3 |
| `/theme-diagnostics` | `src/pages/ThemeDiagnostics.tsx` | vitrine | vitrine | 3 |
| `/configuracoes` | `src/pages/Configuracoes.tsx` | configuração | trabalho | 3 |
| `/usuarios` | `src/pages/Usuarios.tsx` | lista/tabela | trabalho | 3 |
| `/audit-logs` | `src/pages/AuditLogs.tsx` | lista/tabela | trabalho | 3 |
| `/seguranca` | `src/pages/Seguranca.tsx` | configuração | trabalho | 3 |
| `/integracoes` | `src/pages/Integracoes.tsx` | configuração | trabalho | 3 |
| `/admin/erros-frontend` | `src/pages/admin/AdminErrosFrontend.tsx` | lista/tabela | trabalho | 3 |
| `/admin/telemetria` | `src/pages/AdminTelemetria.tsx` | painel | trabalho | 3 |
| `/admin/barramento` | `src/pages/admin/AdminBarramento.tsx` | lista/tabela | trabalho | 3 |
| `/admin/edge-health` | `src/pages/AdminEdgeHealth.tsx` | painel | trabalho | 3 |
| `/admin/system-health` | `src/pages/AdminSystemHealth.tsx` | painel | trabalho | 3 |
| `/admin/sre` | `src/pages/admin/SRECommandCenter.tsx` | painel | trabalho | 3 |
| `/admin/bloat-monitor` | `src/pages/admin/AdminBloatMonitor.tsx` | painel | trabalho | 3 |
| `/admin/sso` | `src/pages/admin/SSOAdmin.tsx` | configuração | trabalho | 3 |
| `/admin/sso-jit-events` | `src/pages/admin/SSOJitEvents.tsx` | lista/tabela | trabalho | 3 |
| `/admin/scim-audit` | `src/pages/admin/ScimAudit.tsx` | lista/tabela | trabalho | 3 |
| `/audit-sso-profile-sync` | `src/pages/admin/AuditSsoProfileSync.tsx` | lista/tabela | trabalho | 3 |
| `/admin/sso-events` | `src/pages/admin/SsoEvents.tsx` | lista/tabela | trabalho | 3 |
| `/admin/insights-ia` | `src/pages/admin/InsightsIA.tsx` | painel | trabalho | 3 |
| `/admin/insights-ia/anomalia/:id` | `src/pages/admin/AnomaliaDetalhe.tsx` | detalhe | trabalho | 3 |
| `/admin/compliance` | `src/pages/admin/ComplianceAuditoria.tsx` | painel | trabalho | 3 |
| `/admin/auditoria-ia` | `src/pages/admin/AuditoriaIA.tsx` | lista/tabela | trabalho | 3 |
| `/configuracoes/filtros-salvos` | `src/pages/configuracoes/FiltrosSalvos.tsx` | configuração | trabalho | 3 |
| `/configuracoes/preferencias` | `src/pages/configuracoes/MinhasPreferencias.tsx` | configuração | trabalho | 3 |
| `/configuracoes/notificacoes/historico` | `src/pages/configuracoes/HistoricoNotificacoes.tsx` | lista/tabela | trabalho | 3 |
| `/configuracoes/notificacoes/sino` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx` | configuração | trabalho | 3 |
| `/admin/filtros-compartilhados` | `src/pages/admin/SharedFiltersAdmin.tsx` | lista/tabela | trabalho | 3 |
| `/admin/api` | `src/pages/admin/ApiManagement.tsx` | configuração | trabalho | 3 |
| `/admin/campos-customizados` | `src/pages/admin/CustomFieldsAdmin.tsx` | configuração | trabalho | 3 |
| `/admin/alcada-pagamento` | `src/pages/admin/AlcadaPagamentoAdmin.tsx` | configuração | trabalho | 3 |
| `/` | `src/pages/Index.tsx` | painel | trabalho | 1 |
| `/dashboard` | `src/pages/Index.tsx` | painel | trabalho | 1 |
| `/dashboard-empresa` | `src/pages/DashboardEmpresa.tsx` | painel | trabalho | 2 |
| `/bi` | `src/pages/BI.tsx` | painel | trabalho | 2 |
| `/relatorios` | `src/pages/Relatorios.tsx` | painel | trabalho | 2 |
| `/expert` | `src/pages/Expert.tsx` | conversa | trabalho | 2 |
| `/bitrix24` | `src/pages/Bitrix24.tsx` | configuração | trabalho | 2 |
| `/dashboard-receber` | `src/pages/DashboardReceber.tsx` | painel | trabalho | 2 |
| `/centro-custos` | `src/pages/CentroCustos.tsx` | painel | trabalho | 2 |
| `/demonstrativos` | `src/pages/Demonstrativos.tsx` | painel | trabalho | 2 |
| `/contabilidade` | `src/pages/Contabilidade.tsx` | painel | trabalho | 2 |
| `/configuracoes/privacidade` | `src/pages/CentroPrivacidadeLGPD.tsx` | formulário | trabalho | 3 |
| `/contas-pagar` | `src/pages/ContasPagar.tsx` | lista/tabela | trabalho | 1 |
| `/contas-receber` | `src/pages/ContasReceber.tsx` | lista/tabela | trabalho | 1 |
| `/fluxo-caixa` | `src/pages/FluxoCaixa.tsx` | painel | trabalho | 1 |
| `/conciliacao` | `src/pages/Conciliacao.tsx` | lista/tabela | trabalho | 1 |
| `/cobrancas` | `src/pages/Cobrancas.tsx` | painel | trabalho | 1 |
| `/boletos` | `src/pages/Boletos.tsx` | lista/tabela | trabalho | 1 |
| `/clientes` | `src/pages/Clientes.tsx` | lista/tabela | trabalho | 1 |
| `/fornecedores` | `src/pages/Fornecedores.tsx` | lista/tabela | trabalho | 1 |
| `/contas-bancarias` | `src/pages/ContasBancarias.tsx` | lista/tabela | trabalho | 2 |
| `/aprovacoes` | `src/pages/Aprovacoes.tsx` | lista/tabela | trabalho | 1 |
| `/financeiro` | `src/pages/Financeiro.tsx` | painel | trabalho | 2 |
| `/pagamentos-recorrentes` | `src/pages/PagamentosRecorrentes.tsx` | lista/tabela | trabalho | 2 |
| `/asaas` | `src/pages/Asaas.tsx` | painel | trabalho | 2 |
| `/bling` | `src/pages/Bling.tsx` | lista/tabela | trabalho | 2 |
| `/tesouraria` | `src/pages/Tesouraria.tsx` | painel | trabalho | 2 |
| `/metas` | `src/pages/MetasFinanceiras.tsx` | painel | trabalho | 2 |
| `/clientes/portal-tokens` | `src/pages/clientes/PortalTokens.tsx` | configuração | trabalho | 3 |
| `/clientes/scoring` | `src/pages/clientes/ScoringClientes.tsx` | lista/tabela | trabalho | 2 |
| `/clientes/analise-credito` | `src/pages/clientes/AnaliseCredito.tsx` | lista/tabela | trabalho | 2 |
| `/compras` | `src/pages/Compras.tsx` | lista/tabela | trabalho | 2 |
| `/notas-fiscais` | `src/pages/NotasFiscais.tsx` | lista/tabela | trabalho | 1 |
| `/contas-pagar/bloqueios` | `src/pages/BloqueiosDuplicidade.tsx` | lista/tabela | trabalho | 2 |
| `/empresas` | `src/pages/Empresas.tsx` | lista/tabela | trabalho | 3 |
| `/alertas` | `src/pages/Alertas.tsx` | lista/tabela | trabalho | 1 |
| `/organizacoes` | `src/pages/organizacoes/Organizacoes.tsx` | configuração | trabalho | 3 |
| `/convite/:token` | `src/pages/organizacoes/AceitarConvite.tsx` | formulário | trabalho | 3 |
| `/vendedores` | `src/pages/Vendedores.tsx` | lista/tabela | trabalho | 2 |
| `/meu-perfil` | `src/pages/MeuPerfil.tsx` | formulário | trabalho | 3 |
| `/contratos` | `src/pages/Contratos.tsx` | lista/tabela | trabalho | 2 |
| `/simulador-antecipacao` | `src/pages/SimuladorAntecipacao.tsx` | formulário | trabalho | 2 |
| `/assinatura-digital` | `src/pages/AssinaturaDigital.tsx` | formulário | trabalho | 3 |
| `/comprovante-ocr` | `src/pages/ComprovanteOCR.tsx` | formulário | trabalho | 2 |
| `/movimentacoes` | `src/pages/Movimentacoes.tsx` | lista/tabela | trabalho | 1 |
| `/pix-hub` | `src/pages/PixHub.tsx` | painel | trabalho | 2 |
| `/orcamento-evento` | `src/pages/OrcamentoEvento.tsx` | painel | trabalho | 2 |
| `/benchmarking` | `src/pages/BenchmarkingSetorial.tsx` | painel | trabalho | 3 |
| `/inteligencia` | `src/pages/InteligenciaOperacional.tsx` | painel | trabalho | 2 |
| `/orcamentos` | `src/pages/Orcamentos.tsx` | lista/tabela | trabalho | 2 |
| `/categorias` | `src/pages/Categorias.tsx` | lista/tabela | trabalho | 3 |
| `/style-guide` | `src/pages/StyleGuide.tsx` | vitrine | vitrine | 3 |
| `/reforma-tributaria` | `src/pages/ReformaTributaria.tsx` | painel | trabalho | 2 |
| `/reforma-tributaria/:aba` | `src/pages/ReformaTributaria.tsx` | formulário | trabalho | 2 |
| `/tributario/projecao-reforma` | `src/pages/tributario/ProjecaoReforma.tsx` | formulário | trabalho | 3 |
| `/tributario/split-payment` | `src/pages/tributario/SplitPayment.tsx` | painel | trabalho | 3 |
| `/tributario/calculo-iva` | `src/pages/tributario/CalculoIva.tsx` | formulário | trabalho | 3 |
| `/tributario/cashback` | `src/pages/tributario/CashbackSimulador.tsx` | formulário | trabalho | 3 |
| `/tributario/consulta-rapida` | `src/pages/tributario/ConsultaRapidaFiscal.tsx` | formulário | trabalho | 2 |
| `/tributario/simulacao-regimes` | `src/pages/tributario/SimulacaoRegimes.tsx` | formulário | trabalho | 3 |
| `/tributario/historico-financeiro` | `src/pages/tributario/HistoricoFinanceiro.tsx` | formulário | trabalho | 2 |
| `/tributario/oportunidades-elisao` | `src/pages/tributario/OportunidadesElisao.tsx` | lista/tabela | trabalho | 3 |
| `/tributario` | `src/pages/tributario/DashboardTributario.tsx` | painel | trabalho | 2 |
| `/tributario/catalogos-fiscais` | `src/pages/tributario/CatalogosFiscais.tsx` | catálogo | trabalho | 3 |
| `/tributario/arquitetura` | `src/pages/tributario/ArquiteturaModular.tsx` | vitrine | vitrine | 3 |
| `/tributario/auditoria-overlay` | `src/pages/tributario/AuditoriaOverlay.tsx` | lista/tabela | trabalho | 3 |
| `/tributario/dashboard` | `src/pages/tributario/DashboardTributario.tsx` | painel | trabalho | 2 |
| `/tributario/recomendacao` | `src/pages/tributario/RecomendacaoExecutiva.tsx` | painel | trabalho | 3 |
| `/tributario/pf-vinculada` | `src/pages/tributario/PfVinculada.tsx` | formulário | trabalho | 3 |
| `/tributario/onboarding` | `src/pages/tributario/OnboardingTributario.tsx` | formulário | trabalho | 3 |
| `/tributario/certificados-digitais` | `src/pages/tributario/CertificadosDigitais.tsx` | configuração | trabalho | 3 |
| `/tributario/nfe-recebidas` | `src/pages/tributario/NfeRecebidas.tsx` | lista/tabela | trabalho | 2 |
| `/tributario/sefaz-observabilidade` | `src/pages/tributario/SefazObservabilidade.tsx` | painel | trabalho | 3 |
| `/tributario/calculadora` | `src/pages/tributario/CalculadoraTributaria.tsx` | formulário | trabalho | 2 |
| `/tributario/conciliacao` | `src/pages/tributario/ConciliacaoTributaria.tsx` | lista/tabela | trabalho | 2 |
| `/tributario/incentivos` | `src/pages/tributario/IncentivosFiscais.tsx` | lista/tabela | trabalho | 3 |
| `/tributario/auditoria` | `src/pages/tributario/AuditoriaCompliance.tsx` | painel | trabalho | 2 |
| `/tributario/comparativo` | `src/pages/tributario/ComparativoRegimes.tsx` | formulário | trabalho | 3 |
| `/tributario/historico-simulacoes` | `src/pages/tributario/HistoricoSimulacoesRegime.tsx` | lista/tabela | trabalho | 3 |
| `/tributario/importacao-xml` | `src/pages/tributario/ImportacaoXML.tsx` | formulário | trabalho | 2 |
| `/tributario/sped` | `src/pages/tributario/SpedExport.tsx` | formulário | trabalho | 2 |
| `/tributario/relatorios-contabeis` | `src/pages/tributario/RelatoriosContabeis.tsx` | painel | trabalho | 2 |
| `/tributario/per-dcomp` | `src/pages/tributario/PerDcomp.tsx` | lista/tabela | trabalho | 3 |
| `/tributario/retencoes` | `src/pages/tributario/RetencoesFonte.tsx` | lista/tabela | trabalho | 2 |
| `/tributario/fechamento-mensal` | `src/pages/tributario/FechamentoMensal.tsx` | formulário | trabalho | 2 |
| `/tributario/glossario` | `src/pages/tributario/GlossarioTributario.tsx` | catálogo | trabalho | 3 |
| `/tributario/monofasico` | `src/pages/tributario/Monofasico.tsx` | formulário | trabalho | 2 |
| `/tributario/folha-encargos` | `src/pages/tributario/FolhaEncargos.tsx` | formulário | trabalho | 2 |
| `/tributario/icms-st` | `src/pages/tributario/IcmsStDifal.tsx` | formulário | trabalho | 2 |
| `/tributario/ipi-iss` | `src/pages/tributario/IpiIss.tsx` | formulário | trabalho | 2 |
| `/tributario/pis-cofins` | `src/pages/tributario/PisCofinsCreditos.tsx` | formulário | trabalho | 2 |
| `/tributario/irpj-csll` | `src/pages/tributario/IrpjCsllLucroReal.tsx` | formulário | trabalho | 2 |
| `/tributario/darf` | `src/pages/tributario/DarfConsolidado.tsx` | formulário | trabalho | 2 |
| `/tributario/obrigacoes` | `src/pages/tributario/ObrigacoesAcessorias.tsx` | lista/tabela | trabalho | 2 |
| `/tributario/comparativo-conformidade` | `src/pages/tributario/ComparativoConformidade.tsx` | painel | trabalho | 3 |
| `/tributario/preferencias-digest` | `src/pages/tributario/PreferenciasDigest.tsx` | configuração | trabalho | 3 |
| `/tributario/observabilidade-digest` | `src/pages/tributario/ObservabilidadeDigest.tsx` | painel | trabalho | 3 |
| `* (rota inexistente)` | `src/pages/NotFound.tsx` | detalhe (erro 404) | trabalho | 3 |

Três vitrines só existem em desenvolvimento: `/design-system-debug`, `/__especimes` e `/theme-diagnostics` (`src/App.tsx:112`). `/style-guide` e `/tributario/arquitetura` vão para produção: são documentação do sistema dentro do produto.

---

## f) Percurso: as 4 perguntas em cada passo

Colunas: **Sabe** o que fazer? · **Vê** onde clicar? · **Entende** o controle? · **Confirma** que deu certo? "—" = não se aplica ao passo. As causas numeradas (V1, V2…) estão no fim. *(d)* = passo em diálogo, NÃO VERIFICADO VISUALMENTE.

### T01 — Ver a situação do dia

Perfis: Administrador, Financeiro, Visualizador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Entrar → `/`. No primeiro acesso, o convite do tour cobre a tela | **não** | sim | sim | — | O convite abre 2 s depois da página, por cima dos números (`src/components/onboarding/GuidedTour.tsx:65`) |
| 2 | Dashboard → ler **cartão Saldo Consolidado** (`src/components/dashboard/DashboardExecutivoConteudo.tsx:19`) | sim | sim | **não** | — | V5, V6. Selo e ícone encostam ou saem do cartão |
| 3 | Dashboard → **mini-cartão Aprovações** (`src/components/dashboard/SecondaryKPICards.tsx:157`) ou **mini-cartão Atrasados** (`src/components/dashboard/SecondaryKPICards.tsx:167`) | sim | sim | **não** | — | Os 9 rótulos aparecem cortados em 1366 ("EMPRE…", "APRO…", "ATRAS…"): 9 px com `truncate` em 5 colunas (`src/components/dashboard/SecondaryKPICards.tsx:78`, `:120`). Atrasados não tem link (`:167`) |
| 4 | Clicar no cartão → Contas a Pagar, Receber ou Aprovações | sim | sim | sim | sim |  |

### T02 — Aprovar ou recusar um pagamento

Perfis: Administrador, Financeiro.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Menu Administração → Aprovações (no celular, dentro de Menu) | sim | **não** | sim | — | Fica no 5º e último grupo do menu, entre 36 telas de administração (`src/components/layout/sidebar/sidebarNavGroupsData.ts:148`), e não está na barra do celular |
| 2 | Aprovações → achar a fila | **não** | **não** | sim | — | Para o admin, configuração do fluxo e resets de senha vêm antes da fila (`src/pages/Aprovacoes.tsx:50`, `:53`, `:56`; a fila só em `:64`). Em 1366 a página inteira (1.146 px) ainda não mostrava a fila |
| 3 | Fila → **Detalhes** (`src/components/aprovacoes/AprovacoesPendentes.tsx:262`) *(d)* | sim | sim | sim | — |  |
| 4 | Fila → **Aprovar** (`src/components/aprovacoes/AprovacoesPendentes.tsx:270`) → **confirmação "Aprovar pagamento"** (`src/components/aprovacoes/AprovacoesPendentes.tsx:401`) *(d)* | sim | sim | sim | sim |  |
| 5 | Para recusar: **Detalhes** (`src/components/aprovacoes/AprovacoesPendentes.tsx:262`) → **Rejeitar Título** (`src/components/aprovacoes/AprovacoesPendentes.tsx:322`) → **Confirmar Rejeição** (`src/components/aprovacoes/AprovacoesPendentes.tsx:390`) *(d)* | **não** | **não** | sim | sim | Não há "Rejeitar" ao lado de "Aprovar" na fila; só dentro de Detalhes. Título "Painel de Aprovações Elite" não ajuda (`src/components/aprovacoes/AprovacoesPendentes.tsx:163`) |

O diálogo de Detalhes tem um segundo botão de aprovar com outro nome, "Confirmar Aprovação (Hash SHA-256)" (`src/components/aprovacoes/AprovacoesPendentes.tsx:341`), que aprova sem a confirmação do passo 4.

### T03 — Convidar usuário e definir o perfil

Perfis: Administrador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Usuários → **Convidar Usuário** (`src/pages/Usuarios.tsx:166`) → diálogo | sim | sim | sim | — |  |
| 2 | Preencher e-mail e perfil → **Enviar Convite** (`src/components/usuarios/ConviteUsuarioDialog.tsx:162`) *(d)* | sim | sim | sim | sim |  |
| 3 | Usuários → **seletor Alterar Perfil** (`src/pages/Usuarios.tsx:320`) | sim | **não** | sim | sim | O botão da IA cobre o seletor da 2ª linha (V2) |

Trocar o perfil grava na hora, sem confirmar (`src/pages/Usuarios.tsx:322`). Tornar alguém administrador é um clique.

### T04 — Definir quem aprova pagamento a fornecedor

Perfis: Administrador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Alçada → **Atribuir Papel** (`src/pages/admin/AlcadaPagamentoAdmin.tsx:79`) | sim | sim | sim | — | O selo no topo é um código interno, "RB-010 / RB-228" (`src/pages/admin/AlcadaPagamentoAdmin.tsx:73`) |
| 2 | Escolher usuário e papel → **Atribuir (no diálogo)** (`src/pages/admin/AlcadaPagamentoAdmin.tsx:215`) *(d)* | sim | sim | sim | sim |  |
| 3 | Tabela → **Revogar papel (lixeira)** (`src/pages/admin/AlcadaPagamentoAdmin.tsx:142`) | sim | **não** | sim | sim | Lixeira a 20% de opacidade (`src/pages/admin/AlcadaPagamentoAdmin.tsx:146`); a da 2ª linha fica sob o botão da IA (V2) |

Revogar remove o papel no clique, sem confirmação (`src/pages/admin/AlcadaPagamentoAdmin.tsx:147`).

### T05 — Conferir integrações

Perfis: Administrador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Integrações → ler a situação dos 4 conectores | sim | sim | sim | — |  |
| 2 | Abrir pelo **cartões dos conectores** (`src/pages/Integracoes.tsx:189`) | sim | **não** | sim | sim | A seta que indica link só aparece ao passar o mouse (`src/pages/Integracoes.tsx:224`) |
| 3 | **Nova Integração (desabilitado)** (`src/pages/Integracoes.tsx:152`) | **não** | sim | **não** | — | O botão mais forte da tela está sempre desabilitado; o motivo só existe no `title` (`src/pages/Integracoes.tsx:154`) |

### T06 — Investigar um registro de auditoria

Perfis: Administrador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Logs de Auditoria → **busca e filtros** (`src/pages/AuditLogsFiltros.tsx:187`) | sim | sim | sim | sim |  |
| 2 | Tabela → **Ver detalhes (olho)** (`src/components/audit/AuditLogTable.tsx:115`) | sim | **não** | sim | — | A 1ª linha fica abaixo da dobra: 4 cartões e o bloco de filtros ocupam até ~600 px |
| 3 | **Imprimir** (`src/pages/AuditLogsFiltros.tsx:308`) | sim | sim | **não** | sim | Rótulo "Imprimir" com ícone de baixar; o botão da IA cobre "Atualizar" (V2) |

### T07 — Resolver alertas

Perfis: Administrador, Visualizador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Sino do topo → Ver todas → Alertas | sim | sim | sim | — | Os itens do sino têm ponteiro de clique, mas nenhuma ação (`src/components/layout/Header.tsx:243`) |
| 2 | Alertas → **Resolver** (`src/pages/Alertas.tsx:288`) → tela do problema | sim | **não** | **não** | **não** | 70% de opacidade, parece desabilitado (`src/pages/Alertas.tsx:290`). "Resolver" só navega (`:291`); nada confirma a solução. O 3º botão fica sob a IA (V2) |
| 3 | **Marcar todos como lidos** (`src/pages/Alertas.tsx:208`) | sim | sim | sim | sim |  |

### T08 — Lançar conta a pagar

Perfis: Financeiro, Operacional.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Caminho A: **Novo Registro (menu lateral)** (`src/components/layout/sidebar/QuickCreateButton.tsx:23`) → Conta a Pagar | sim | sim | sim | — |  |
| 2 | Digitar descrição e valor → **Criar e Continuar (modal Criar Novo)** (`src/components/quick-create/QuickCreateModal.tsx:271`) *(d)* | sim | sim | sim | **não** | **V1: o que foi digitado se perde e o formulário não abre** |
| 3 | Caminho B: Contas a Pagar → **Novo Registro (Contas a Pagar)** (`src/pages/ContasPagar.tsx:117`) | sim | **não** | **não** | — | Fora da tela em 1366 e em 375 (V3). Mesmo nome do botão do menu, que faz outra coisa |
| 4 | Formulário → **Ler Código de Barras** (`src/components/contas-pagar/ContaPagarForm.tsx:334`) ou **Scan NF (IA)** (`src/components/contas-pagar/ContaPagarForm.tsx:354`) *(d)* | sim | sim | **não** | — | "Scan NF (IA)" com ícone de prédio (`src/components/contas-pagar/ContaPagarForm.tsx:365`) |
| 5 | **Criar Conta** (`src/components/contas-pagar/ContaPagarFormFormulario.tsx:216`) *(d)* | sim | sim | sim | sim | Terceiro nome para a mesma tarefa: Novo Registro → Nova Conta a Pagar → Criar Conta |

### T09 — Registrar um pagamento

Perfis: Financeiro.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Contas a Pagar → achar a conta com **busca da lista** (`src/components/contas-pagar/ContasPagarFilters.tsx:70`) | sim | **não** | **não** | — | V3, V4. Lista começa em ~1.075 px. Busca, colunas e filtros em inglês |
| 2 | Linha → **Mais ações (três pontos)** (`src/components/contas-pagar/ContasPagarTableRow.tsx:273`) | **não** | **não** | sim | — | Única entrada para pagar, na última coluna de uma tabela de 1.200 px: exige rolar para o lado |
| 3 | Menu → **Register Payment** (`src/components/contas-pagar/ContasPagarTableRow.tsx:315`) ou **Pagar via PIX** (`src/components/contas-pagar/ContasPagarTableRow.tsx:327`) | sim | sim | **não** | — | Menu mistura inglês e português no mesmo lugar (V4) |
| 4 | Diálogo → valor, data, conta, **Comprovante (obrigatório)** (`src/components/contas-pagar/RegistrarPagamentoDialog.tsx:428`) *(d)* | sim | sim | sim | — |  |
| 5 | **Confirmar Pagamento** (`src/components/contas-pagar/RegistrarPagamentoDialog.tsx:476`) *(d)* | sim | sim | sim | sim |  |

Se a conta exige aprovação: **Request Approval** (`src/components/contas-pagar/ContasPagarTableRow.tsx:336`) → **Confirmar Solicitação** (`src/components/contas-pagar/SolicitarAprovacaoDialog.tsx:108`). Dentro do pagamento o mesmo passo se chama **Solicitar Aprovação (no pagamento)** (`src/components/contas-pagar/RegistrarPagamentoDialog.tsx:463`).

### T10 — Registrar um recebimento

Perfis: Financeiro.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Contas a Receber → achar o título | sim | sim | **não** | — | Colunas em inglês (V4). Em 375 a página tem 682 px |
| 2 | Linha → **Registrar recebimento ($)** (`src/components/contas-receber/row/AcoesCell.tsx:96`) | **não** | **não** | sim | — | Invisível até passar o mouse; no toque não há mouse (`src/components/contas-receber/row/AcoesCell.tsx:99`, V7) |
| 3 | Diálogo → valor, data, conta → **Confirmar Recebimento** (`src/components/contas-receber/RegistrarRecebimentoDialog.tsx:342`) *(d)* | sim | sim | sim | sim |  |

### T11 — Importar extrato e conciliar

Perfis: Financeiro.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Conciliação → **Importar Extrato** (`src/pages/ConciliacaoPageHeader.tsx:77`) | sim | sim | sim | — | 9 abas no topo (`src/pages/Conciliacao.tsx:196`); em 375 elas levam a página a 1.010 px |
| 2 | Escolher arquivo → **Importar N transações** (`src/components/conciliacao/ImportarExtratoDialog.tsx:424`) *(d)* | sim | sim | sim | sim |  |
| 3 | Pendentes → **Conciliar** (`src/pages/ConciliacaoPendentesConteudo.tsx:201`) | sim | sim | sim | sim |  |
| 4 | Sem sugestão: **Conciliação Manual** (`src/pages/ConciliacaoPendentesConteudo.tsx:229`) → **Confirmar Conciliação** (`src/components/conciliacao/ConciliacaoManualDialog.tsx:342`) *(d)* | sim | **não** | **não** | sim | Fica desabilitado quando os valores diferem e o motivo só aparece no `title` (`src/components/conciliacao/ConciliacaoManualDialog.tsx:342`) |

### T12 — Cobrar um cliente em atraso

Perfis: Financeiro.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Caminho A: Contas a Receber → **Enviar cobrança (avião)** (`src/components/contas-receber/row/AcoesCell.tsx:78`) | sim | **não** | sim | — | Ícone invisível até passar o mouse (V7) |
| 2 | Escolher canal → **Enviar via WhatsApp/E-mail/SMS** (`src/components/contas-receber/EnviarCobrancaDialog.tsx:259`) *(d)* | sim | sim | sim | sim |  |
| 3 | Caminho B: Cobranças → **lista Top Devedores** (`src/pages/Cobrancas.tsx:293`) → **Novo Acordo Proativo** (`src/pages/Cobrancas.tsx:395`) | **não** | **não** | **não** | — | Nasce desabilitado; a dica fala em "lista ao lado", mas a lista fica acima (`src/pages/Cobrancas.tsx:405`). São 7 abas (`:179`) |

### T13 — Ver o fluxo de caixa

Perfis: Financeiro, Visualizador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Fluxo de Caixa → ler saldo, entradas, saídas e projeção | sim | sim | **não** | — | Em 1366 os valores saem cortados ("R$ 98.749…", "R$ 220.6…") por `truncate` (`src/components/fluxo-caixa/FluxoCaixaKPIs.tsx:64`, `:87`, `:110`, `:133`) |
| 2 | Trocar período: **7 / 15 / 30 / 90 dias** (`src/components/fluxo-caixa/FluxoCaixaHeader.tsx:59`) | **não** | sim | **não** | sim | Dois controles de período seguidos: abas de dias e botões "Hoje, Esta Semana…" (`src/pages/FluxoCaixa.tsx:90`) |
| 3 | Trocar cenário: **Otimista / Realista / Pessimista** (`src/pages/FluxoCaixa.tsx:97`) | sim | sim | **não** | sim | Em 375 os nomes viram "Oti", "Rea" e "Pes"; dois botões viram "Últimos" |
| 4 | **Exportar (PDF/Excel)** (`src/components/fluxo-caixa/FluxoCaixaHeader.tsx:89`) | sim | sim | sim | sim |  |

### T14 — Fechar o mês fiscal

Perfis: Financeiro.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Fechamento Mensal → **Validar e fechar período** (`src/components/tributario/dashboard/AssistenteFechamentoMensal.tsx:120`) | **não** | sim | sim | sim | A lista de pendências só aparece depois do clique (`src/components/tributario/dashboard/AssistenteFechamentoMensal.tsx:70`): não dá para saber antes se vai fechar. O selo "Quantum AI Assistant" ocupa o lugar de um botão e não faz nada (`src/pages/tributario/FechamentoMensal.tsx:29`) |

O mês é sempre o atual (`src/pages/tributario/FechamentoMensal.tsx:42`); a tela não oferece fechar o mês anterior.

### T15 — Lançar conta a receber

Perfis: Operacional.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Caminho A: **Novo Registro (menu lateral)** (`src/components/layout/sidebar/QuickCreateButton.tsx:23`) → Conta a Receber → **Criar e Continuar (modal Criar Novo)** (`src/components/quick-create/QuickCreateModal.tsx:271`) *(d)* | sim | sim | sim | **não** | V1 |
| 2 | Caminho B: Contas a Receber → **Novo Comando (Contas a Receber)** (`src/pages/ContasReceber.tsx:220`) | **não** | **não** | **não** | — | "Novo Comando" não diz que cria uma conta. É o 5º controle da barra; fora da tela em 375 (V3) |
| 3 | Formulário → **Criar Conta / Criar N Parcelas** (`src/components/contas-receber/ContaReceberForm.tsx:443`) *(d)* | sim | sim | sim | sim |  |

### T16 — Cadastrar cliente ou fornecedor

Perfis: Operacional.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Clientes → **Novo Cliente** (`src/pages/Clientes.tsx:243`) ou Fornecedores → **Novo Fornecedor** (`src/pages/Fornecedores.tsx:210`) | sim | sim | sim | — |  |
| 2 | Formulário → **Cadastrar Cliente** (`src/components/clientes/ClienteForm.tsx:296`) ou **Cadastrar Fornecedor** (`src/components/fornecedores/FornecedorForm.tsx:275`) *(d)* | sim | sim | sim | sim |  |
| 3 | Conferir na lista → **Mais ações do cliente** (`src/pages/clientes/ClientesTableBody.tsx:131`) | sim | **não** | sim | — | Menu da linha invisível até passar o mouse nas duas telas (`src/pages/clientes/ClientesTableBody.tsx:135`, `src/pages/fornecedores/FornecedoresTableRow.tsx:96`). Nenhuma linha na 1ª dobra em 1366 |

### T17 — Emitir um boleto

Perfis: Operacional.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Boletos → **Novo Boleto** (`src/pages/BoletosHeader.tsx:121`) | sim | sim | sim | — |  |
| 2 | Formulário → **Gerar Boleto** (`src/components/boletos/NovoBoletoForm.tsx:254`) *(d)* | sim | sim | sim | sim |  |
| 3 | Lista → **Copiar linha digitável** (`src/pages/Boletos.tsx:291`) | sim | **não** | sim | sim | Situação "Gerado" ilegível (V8); na 2ª linha a IA cobre o botão de copiar (V2) |

Cancelar age no clique, com opção de desfazer (`src/pages/Boletos.tsx:308`).

### T18 — Criar pedido de compra

Perfis: Operacional.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Compras → **Novo Pedido** (`src/pages/Compras.tsx:147`) | sim | sim | sim | — | "Filtros Avançados" está sempre desabilitado (`src/pages/Compras.tsx:211`) |
| 2 | Fornecedor e itens → **Gerar Pedido** (`src/components/compras/PedidoCompraForm.tsx:329`) *(d)* | sim | sim | sim | sim |  |

### T19 — Importar XML de nota

Perfis: Operacional.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Importação XML → **área "Arraste arquivos XML aqui"** (`src/components/reforma-tributaria/ImportacaoXMLPanel.tsx:235`) | sim | sim | sim | sim |  |
| 2 | Conferir a lista → **Importar (N)** (`src/components/reforma-tributaria/ImportacaoXMLPanel.tsx:206`) | sim | **não** | sim | sim | NÃO VERIFICADO VISUALMENTE. O botão surge no topo só depois da leitura (`src/components/reforma-tributaria/ImportacaoXMLPanel.tsx:194`), longe de onde a pessoa soltou o arquivo |

### T20 — Ler um comprovante

Perfis: Operacional.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Comprovante OCR → **Câmera / Arquivo** (`src/components/comprovantes/ComprovanteOCR.tsx:226`) | sim | sim | sim | sim |  |
| 2 | Usar os dados lidos → **Vincular a Pagamento** (`src/components/comprovantes/ComprovanteOCR.tsx:297`) | **não** | **não** | — | **não** | **Beco sem saída**: o botão só existe se a página passar a função, e ela não passa (`src/pages/ComprovanteOCR.tsx:12`). A pessoa lê os dados e precisa redigitar |

### T21 — Consultar contas a pagar e a receber

Perfis: Visualizador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Contas a Pagar → **busca da lista** (`src/components/contas-pagar/ContasPagarFilters.tsx:70`) | sim | **não** | **não** | — | V3, V4 |
| 2 | Ler valor, vencimento e situação na linha | sim | **não** | **não** | — | Em 1366, situação fora da área visível; em 375 só o nome do fornecedor aparece |
| 3 | Abrir detalhe da conta | **não** | **não** | **não** | — | Contas a Pagar não tem "ver": só "Edit Record" (`src/components/contas-pagar/ContasPagarTableRow.tsx:289`). Em Receber existe "Visualizar", invisível sem mouse (V7) |

### T22 — Exportar relatório ou demonstrativo

Perfis: Visualizador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Relatórios → conferir os indicadores | sim | sim | **não** | — | "TOTAL REVENUE", "NET MARGIN", "GROWTH INDEX" (`src/components/relatorios/RelatoriosKpis.tsx:48`, `:68`, `:78`) |
| 2 | **Exportar (Relatórios)** (`src/pages/Relatorios.tsx:249`) ou **PDF Corporativo (dois botões)** (`src/pages/Relatorios.tsx:276`) | **não** | sim | **não** | sim | Dois botões idênticos "PDF Corporativo" lado a lado, um de fluxo e outro de DRE (`src/pages/Relatorios.tsx:276`, `:287`) |
| 3 | Enviar por e-mail | sim | sim | sim | **não** | "Enviar" só mostra um aviso pedindo destinatários; não abre nada (`src/pages/Relatorios.tsx:199`) |
| 4 | Demonstrativos → **Exportar do Demonstrativo** (`src/pages/Demonstrativos.tsx:227`) | sim | sim | **não** | — | Abas "DRE Analytical" e "Cash Flow" (`src/pages/Demonstrativos.tsx:261`, `:275`). Título de até 96 px (`:153`) |

### T23 — Consultar uma nota e baixar o arquivo

Perfis: Visualizador.

| # | Tela → ação → tela | Sabe | Vê | Entende | Confirma | Causa do "não" |
|--:|---|:-:|:-:|:-:|:-:|---|
| 1 | Notas Fiscais → buscar por número ou chave | sim | sim | sim | sim | Em 375 as 7 abas levam a página a 880 px |
| 2 | Linha → **Ver detalhes / Copiar chave / XML / DANFE** (`src/pages/NotasFiscaisAbas.tsx:232`) | sim | sim | **não** | sim | 4 ícones sem texto; em 375 valor, data e ícone se sobrepõem (`src/pages/NotasFiscaisAbas.tsx:188`) |
| 3 | **Emitir NF-e** (`src/pages/NotasFiscais.tsx:129`) → **Emissão indisponível (submit desabilitado)** (`src/components/nfe/NovaNFeForm.tsx:547`) *(d)* | **não** | sim | **não** | **não** | O botão principal abre um formulário inteiro que nunca pode ser enviado. O aviso só vem dentro dele (`src/components/nfe/NovaNFeForm.tsx:268`) |

---

## Causas que se repetem

| Nº | Causa | Onde | Tarefas |
|---|---|---|---|
| V1 | **Cadastro rápido perde o que foi digitado.** O modal manda os dados em `quickCreate`; as telas só abrem o formulário com `openNewRecord`. `grep -rn "quickCreate" src` só acha quem envia, nunca quem lê. É defeito de função, não de visual, e fica fora do escopo de aparência | `src/components/quick-create/QuickCreateModal.tsx:133`, `src/lib/navigation-intent.ts:13` | T08, T15 |
| V2 | **Botão flutuante da IA (56 px) cobre ações da direita.** Visto em 1366 sobre 8 telas: Contas a Pagar (indicador de aprovações), Boletos (copiar), Alertas (Resolver), Alçada (revogar), Usuários (perfil), Auditoria (Atualizar), Integrações (Conectar Banco) e Movimentações (Conciliada). Rolar a página libera o controle | `src/components/copilot/CopilotGlobalFloat.tsx:213` | T03, T04, T06, T07, T17 |
| V3 | **Botão principal fora da tela.** Contas a Pagar em 1366 e 375; Contas a Receber em 375 | `src/pages/ContasPagar.tsx:117`, `src/pages/ContasReceber.tsx:220`, `src/components/layout/PageHeader.tsx:100` | T08, T09, T15, T21 |
| V4 | **Inglês e jargão onde se decide.** "Supplier / Entity", "Maturity Horizon", "Ledger Status", "Purge Record", "Nominal Value", "Novo Comando" | `src/pages/ContasPagar/components/List.tsx:250`, `src/components/contas-pagar/ContasPagarTableRow.tsx:287`, `src/pages/ContasReceberConteudoConteudo.tsx:144` | T09, T10, T15, T21, T22 |
| V5 | **Variação com sinal trocado no Dashboard.** O cartão tira o sinal com `Math.abs` e a captura mostra "+411,5%" em vermelho com seta para baixo | `src/components/dashboard/HeroKPICards.tsx:153` | T01 |
| V6 | **Classes que não existem no CSS.** `text-display` deixa o título de página com tamanho de texto comum, menor que o subtítulo (`text-xl` itálico). O cabeçalho é usado em 52 arquivos (`grep -rln "<PageHeader"`). `layout-container` não existe, e o conteúdo encosta no menu e na borda direita | `src/components/layout/PageHeader.tsx:69`, `src/components/layout/PageHeader.tsx:94`, `src/components/layout/MainLayout.tsx:96` | quase todas |
| V7 | **Ação escondida até passar o mouse.** Contas a Receber (4 botões por linha), Clientes e Fornecedores | `src/components/contas-receber/row/AcoesCell.tsx:63`, `src/pages/clientes/ClientesTableBody.tsx:135`, `src/pages/fornecedores/FornecedoresTableRow.tsx:96` | T10, T12, T16, T21 |
| V8 | **Texto invisível.** `text-secondary` é cor de fundo usada em texto: contraste calculado de **1,07:1** no tema escuro. Visto em Boletos ("Gerado") e Notas Fiscais ("Entradas (compras)"). Aparece em 53 linhas de `.tsx` | `src/index.css:209`, `src/pages/Boletos.helpers.ts:19`, `src/pages/NotasFiscais.tsx:87` | T17, T23 |

**Outros pontos do conjunto**

- Duas caixas "Promo Brindes" lado a lado no topo das capturas de 1366 com menu; em Contas a Pagar há uma terceira no cabeçalho da página (`src/components/layout/PageHeader.tsx:101`): troca de empresa e escopo de empresas (`src/components/layout/Header.tsx:141` e `:148`).
- "Suporte / Falar com especialista" tem ponteiro de clique e nenhuma ação (`src/components/layout/ResponsiveSidebar.tsx:105`).
- Barra do celular: item inativo apagado duas vezes, 60% na cor e 60% no texto de 10 px (`src/components/layout/sidebar/MobileBottomNav.tsx:50`, `:79`).
- Botões "Salvar Alterações" usam fundo `secondary`, quase igual ao da página (`src/components/contas-pagar/ContaPagarFormFormulario.tsx:223`, `src/components/clientes/ClienteForm.tsx:304`). NÃO VERIFICADO VISUALMENTE.

## Referências de proporção (produtos maduros)

Usadas como régua de tamanho e densidade, não como cópia.

| Referência | O que serve | Link |
|---|---|---|
| IBM Carbon, tabela de dados | Linha 14 px; cabeçalho 14 px em destaque; título 20 px; alturas de linha 24, 32, 40, 48 e 64 px; 16 px nas laterais; barra de ferramentas 32 ou 48 px | https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications |
| Shopify Polaris, tipografia | Corpo 13 px e apoio 12 px em tela administrativa; alturas de linha múltiplas de 4. Lido em resultado de busca: a página hoje redireciona | https://polaris-react.shopify.com/tokens/text |
| Stripe Apps, estilo | 4 papéis de fonte; espaços 0, 2, 4, 8, 16, 24, 32 e 48; cores por função | https://docs.stripe.com/stripe-apps/style |
| Governo de Alberta e Trimble Modus | Número à direita na coluna; linha de 48 px normal e 32 px compacta | https://design.alberta.ca/examples/display-numbers-in-a-table-so-they-can-be-scanned-easily · https://modus.trimble.com/components/mobile/tables/styles |

De QuickBooks e Xero não encontrei especificação pública de tamanhos.

O que se conclui: corpo de 14 px, linha de tabela de 44 a 48 px, título de página de 20 a 24 px e hierarquia por peso e posição. O Promo Finance tem linha mediana de **89 px** e título de até **96 px**.

# INVENTÁRIO E LINHA DE BASE

Contagem estática: 2.048 arquivos, 86.491 classes. Contagem na tela: 135 rotas a 1366, 35.508 textos no tema escuro.

## 1. Escala e proporção

- **Título de página (px na tela, 1366):** 16 em 48 rotas · 30 em 36 · 24 em 30 · 36 em 11 · 48 em 3 · 60, 72 e 96 em 1 cada · sem h1 em 4. Tabela por rota em "Componentes, ícones e layout", item 3.
- **Razão título ÷ corpo (14 px):** alvo 1,7. Hoje vai de 1,1 (48 rotas) a 6,9 (`/demonstrativos`).
- **Tabelas longas (38 com 8 ou mais registros):** 1ª linha em y=734 na mediana; linha de 89 px na mediana; 21 não mostram nenhum registro; só `/admin/barramento` mostra 8.
- **Alturas de botão na tela:** 24, 26, 28, 32, 36, 40, 42, 44 e 56 px. No código, 361 de 1.591 botões trocam a altura (`h-7` 110, `h-8` 82). **Campo:** 40 (173) e 48 (161).
- **Padding de cartão:** 24 padrão, trocado em 453 de 1.137 usos; `StatCard` com 0 (`src/components/motion/StatCard.tsx:37`).
- **Diálogo:** 672 px para quase todos, mesmo quando a tela pede outra largura (`src/components/ui/dialog.tsx:46`). **Menu lateral:** 280 px, 20% do notebook (`src/components/layout/ResponsiveSidebar.tsx:43`).
- **Mais de um botão principal na mesma tela:** 29 de 135 rotas (até 20 na mesma página).

### Os 30 maiores textos

| # | px | Onde aparece | Evidência |
|---:|---:|---|---|
| 1 | 150 | Página inexistente (vitrine) | `src/pages/NotFound.tsx:35` |
| 2–3 | 96 | Demonstrativos, duas partes do título | `src/pages/Demonstrativos.tsx:153`, `src/pages/Demonstrativos.tsx:155` |
| 4–5 | 72 | Simulador de Antecipação | `src/pages/SimuladorAntecipacao.tsx:42`, `src/pages/SimuladorAntecipacao.tsx:44` |
| 6–7 | 60 | Compras | `src/pages/Compras.tsx:134`, `src/pages/Compras.tsx:136` |
| 8 | 60 | Guia de Estilo | `src/pages/StyleGuide.tsx:135` |
| 9–10 | 48 | Cobranças | `src/pages/Cobrancas.tsx:155`, `src/pages/Cobrancas.tsx:157` |
| 11 | 48 | DRE | `src/components/demonstrativos/DREStatement.tsx:65` |
| 12 | 48 | Nota de saúde financeira | `src/components/dashboard/HealthScoreCard.tsx:97` |
| 13 | 48 | Reforma Tributária | `src/components/reforma-tributaria/HeroKPIs.tsx:119` |
| 14 | 48 | Status | `src/pages/StatusPage.tsx:126` |
| 15 | 48 | Guia de Estilo | `src/pages/StyleGuide.tsx:66` |
| 16 | 36 | Metas | `src/components/dashboard/MetasFinanceirasPanel.tsx:93` |
| 17–18 | 36 | Saudação do Dashboard | `src/components/dashboard/DashboardFiltersHeader.tsx:81`, `src/components/dashboard/DashboardFiltersHeader.tsx:83` |
| 19 | 36 | Indicador principal do Dashboard | `src/components/dashboard/HeroKPICards.tsx:113` |
| 20 | 36 | Auditoria SCIM | `src/pages/admin/ScimAudit.tsx:150` |
| 21 | 36 | Boletos | `src/pages/BoletosHeader.tsx:101` |
| 22 | 36 | Centro de Custos | `src/pages/CentroCustosArvore.tsx:150` |
| 23 | 36 | Conciliação | `src/pages/ConciliacaoPageHeader.tsx:47` |
| 24 | 36 | Indicadores de Contas a Receber | `src/components/contas-receber/ContasReceberKPIs.tsx:151` |
| 25 | 36 | Dashboard por Empresa | `src/pages/DashboardEmpresa.tsx:291` |
| 26 | 36 | Visão Geral Financeira | `src/pages/Financeiro.tsx:151` |
| 27 | 36 | Fluxo de Caixa | `src/components/fluxo-caixa/FluxoCaixaHeader.tsx:53` |
| 28 | 36 | Relatórios | `src/pages/Relatorios.tsx:239` |
| 29 | 36 | Conformidade fiscal | `src/components/tributario/ConformidadeCard.tsx:58` |
| 30 | 36 | Vendedores | `src/pages/Vendedores.tsx:104` |

No código há cerca de 175 usos de 30 px ou mais.

## 2. Texto

- **26 tamanhos, 7.246 usos:** xs 2.409 · sm 2.093 · 10 px 1.091 · 2xl 386 · lg 340 · base 241 · 11 px 203 · xl 154 · 3xl 123 · 9 px 86 · 4xl 31 · 8 px 26 · 5xl 13 · 6xl 5 · demais abaixo disso.
- **Menores que 12 px:** 1.406 usos em 347 arquivos (19%). Na tela: 10 px 7.000, 11 px 939, 9 px 412, 8 px 96.
- **7 pesos, 3.649 usos:** medium 1.226 · bold 1.116 · black 707 · semibold 527 · normal 63 · extrabold 9 · light 1.
- **12 espaçamentos de letra, 883 usos:** widest 330 · tight 179 · tighter 107 · wider 93. Maiúsculas por classe: 780. Itálico: 75. `tabular-nums`: 323.
- **Números em tabela:** 46 de 54 colunas numéricas medidas à direita; 25 de 54 com algarismos de largura fixa.
- **Classes sem CSS:** 90, em 305 linhas (`text-display`, `text-caption`, `layout-container`, `hover:text-0`…).

## 3. Cor

- **Paleta crua:** 173 classes, 511 usos. Concentração: `src/components/dashboard/SecondaryKPICards.tsx` 33, `src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx` 27, `src/components/dashboard/MetasFinanceirasPanel.tsx` 21, `src/pages/Orcamentos.tsx` 18, `src/components/layout/Header.tsx` 15.
- **Branco e preto diretos:** 108. **Hex em tela:** 149 usos de 28 cores. **Semântica:** 14.102 usos.
- **Texto com opacidade:** 373 usos.
- **Contraste na tela:** 4.086 de 35.508 textos abaixo do mínimo no escuro; 4.711 de 33.432 no claro. A tabela de pares está em "Navegação, acessibilidade e responsivo", item 4.8. O portão do repositório confere 8 pares (`scripts/a11y/contrast.mjs`).

## 4. Espaço, forma e movimento

| Item | Valores distintos | Usos | Observação |
|---|---:|---:|---|
| Espaçamento (padding, margin, gap) | 223 | 15.051 | 1.015 fora da escala (6,7%) |
| Cantos | 40 | 2.555 | lg 727 · xl 443 · full 390 · md 343 · 2xl 237 · 40 px 77 |
| Sombras | 72 | 552 | lg 100 · xl 81 · sm 79 · 2xl 66 |
| Bordas | 17 | 1.476 | 1 px em 1.055 |
| Opacidade | 14 | 734 | 40% ou menos em 297 |
| Camadas (z-index) | 13 | 210 | 50 usado por barra e por diálogo |
| Durações | 6 | 186 | 300 ms 66 · 200 ms 44 · 500 ms 41 · 700 ms 23 |
| Animações | 22 | 556 | — |
| Desfoque | 19 | 312 | — |
| Style direto no elemento | — | 148 | `!important`: 3 |

# ACHADOS

## Achados transversais (uma causa, muitas telas)

Os códigos A01–A40 são citados na tabela por rota e viram etapas do plano.

| Cód. | Achado | Alcance medido | Evidência |
|---|---|---|---|
| A01 | Título de página sem CSS (`text-display`): sai 16/400, menor que o subtítulo de 20 itálico | 48 rotas | `src/components/layout/PageHeader.tsx:69` |
| A02 | Barra de ações do cabeçalho não quebra: esmaga o título e joga o botão principal para fora | 3 rotas a 375; 2 a 1366 | `src/components/layout/PageHeader.tsx:100` |
| A03 | Caixa de ações desenhada vazia (círculo solto) | 34 rotas | `src/components/layout/PageHeader.tsx:100` |
| A04 | Conteúdo colado no menu e na borda: `layout-container` não tem CSS | 55 rotas com 0 px | `src/components/layout/MainLayout.tsx:96` |
| A05 | Abas com altura fixa, sem rolagem nem quebra | 19 conjuntos com 4 ou mais abas | `src/components/ui/tabs.tsx:30` |
| A06 | Faixa morta de cerca de 270 px no fim da página (`pb-32` + `pb-36`) | telas com `pb-32` próprio | `src/components/layout/MainLayout.tsx:90` |
| A07 | Botão da IA cobre controles; aparece até sem login | todas as telas | `src/components/copilot/CopilotGlobalFloat.tsx:213` |
| A08 | `position: fixed` preso na página: barra em lote e confirmação fora da tela | toda tela com lote ou confirmação | `src/components/layout/transitions/PageTransition.tsx:28` |
| A09 | Texto na cor de fundo (`text-secondary`) | 60 usos | `src/pages/Boletos.helpers.ts:19` |
| A10 | Verde, amarelo, vermelho e azul ilegíveis no tema claro (2,2 a 3,6:1) | 4.711 textos na medição do tema claro | `src/index.css:209` |
| A11 | Texto apagado por opacidade | 373 usos | `src/components/layout/Header.tsx:125` |
| A12 | Texto menor que 12 px | 1.406 usos em 347 arquivos | `src/components/ui/badge.variants.ts:4` |
| A13 | Indicador (`StatCard`) sem respiro interno | 17 usos | `src/components/motion/StatCard.tsx:37` |
| A14 | Linha de tabela com 24 px acima e abaixo | 170 tabelas | `src/components/ui/table.tsx:94` |
| A15 | Cabeçalho de tabela não fica fixo | 35 de 38 tabelas longas | `src/components/ui/table.tsx:6` |
| A16 | Campo 48, lista 40, botão 40, busca 64 px na mesma linha | 696 campos | `src/components/ui/input.tsx:28` |
| A17 | Campo nativo com letra menor que 16 px: o iPhone amplia a tela | 766 de 774 | `src/components/ui/input.tsx:27` |
| A18 | Ícone do campo borrado pelo próprio campo | 60 buscas e o login | `src/components/ui/input.tsx:18` |
| A19 | Largura pedida no diálogo é ignorada | 66 de 179 | `src/components/ui/dialog.tsx:46` |
| A20 | Tamanho de ícone escrito em botão não vale | 375 ícones | `src/components/ui/button.variants.ts:4` |
| A21 | Falha de consulta aparece como lista vazia ou zero | 246 consultas, 162 arquivos | `src/lib/queryClient.ts:93` |
| A22 | Ação destrutiva sem confirmação | 36 | `src/components/nfe/BlingNFePanel.tsx:394` |
| A23 | Confirmação que não diz qual item | 16 | `src/components/bling/BlingNFeTab.tsx:223` |
| A24 | Lista vazia sem orientação | 263 de 428 | `src/pages/Clientes.tsx:330` |
| A25 | Textos em inglês | 253 em 121 arquivos | `src/pages/ContasPagar/components/List.tsx:250` |
| A26 | Percentual com ponto (`34.3%`) | 188 linhas em 106 arquivos | `src/lib/formatters.ts:57` |
| A27 | "R$" montado à mão | 124 linhas em 65 arquivos | `src/components/asaas/TransferenciaPixDialog.tsx:200` |
| A28 | Erro técnico mostrado ao usuário | 312 de 750 avisos | `src/hooks/financial/useContasPagar.ts:253` |
| A29 | Menu diz um nome e a página outro | 61 de 126 rotas | `src/pages/admin/AdminBloatMonitor.tsx:160` |
| A30 | Selo decorativo no cabeçalho, com pulso permanente | 37 páginas | `src/components/layout/PageHeader.tsx:57` |
| A31 | Dois botões Voltar no celular, três em 5 telas | todas as telas internas | `src/components/layout/MobileHeader.tsx:18` |
| A32 | Aba fora do endereço da página | 36 de 44 conjuntos | `src/pages/Conciliacao.tsx:195` |
| A33 | Filtro se perde ao sair da tela | Pagar, Receber e 5 telas | `src/hooks/useContasPagarLogic.ts:40` |
| A34 | Botão só com ícone, sem nome | 52 | `src/components/admin/sso/ScimTokensTab.tsx:198` |
| A35 | Campo sem rótulo ligado | 626 na varredura ampla | `src/components/contas-pagar/ContasPagarFilters.tsx:76` |
| A36 | Clicável que o teclado não alcança | 12 | `src/pages/Compras.tsx:269` |
| A37 | Títulos pulam nível (h1 → h3) | 117 de 135 rotas | `src/components/ui/card.tsx:33` |
| A38 | Alvo de toque menor que 24 px | 589 de 5.023 a 375 | `src/components/navigation/ContextualBreadcrumbs.tsx:179` |
| A39 | Camadas sem escala, com colisões | 13 valores | `src/components/pwa/PWAInstallBanner.tsx:14` |
| A40 | Empresa repetida 4 vezes no topo | todas as telas a 1366 | `src/components/layout/Header.tsx:141` |

# ESPAÇOS VAZIOS E QUEBRAS

Uma linha por rota. **Larg. 375** e **Larg. 1366** = largura real da página quando passa da tela ("ok" = não passa; a 1920 nenhuma passa). **Cortes** = elementos com texto cortado ou com reticências. **Vazio** = parte da primeira dobra, fora do menu, sem nenhum elemento (medido em quadros de 40 px). **Linhas** = registros visíveis sem rolar na primeira tabela a 1366 / total; **1ª linha** = posição em px.

Quem causa a rolagem lateral está em "Rolagem lateral: o elemento culpado", logo abaixo.

| Rota | Larg. 375 | Larg. 1366 | Cortes 375/1366/1920 | Cortes com conteúdo extremo 375/1366 | Vazio 1366/1920 | Linhas | 1ª linha |
|---|---:|---:|:-:|:-:|:-:|:-:|---:|
| `/` | ok | ok | 3/156/10 | 9/97 | 60%/62% | — | — |
| `/__especimes` | ok | ok | 0/0/0 | 0/0 | 80%/91% | — | — |
| `/admin/alcada-pagamento` | ok | ok | 0/0/0 | 0/0 | 5%/11% | 2/24 | 527 |
| `/admin/api` | ok | ok | 0/0/0 | 0/0 | 5%/11% | 2/24 | 547 |
| `/admin/auditoria-ia` | ok | ok | 27/24/0 | 56/56 | 32%/39% | — | — |
| `/admin/barramento` | ok | ok | 0/0/0 | 24/24 | 33%/44% | 8/8 | 334 |
| `/admin/bloat-monitor` | ok | ok | 6/0/0 | 24/8 | 38%/28% | 0/24 | 1151 |
| `/admin/campos-customizados` | ok | ok | 0/0/0 | 0/0 | 5%/13% | 2/24 | 527 |
| `/admin/compliance` | 395 | ok | 0/0/0 | 0/0 | 49%/51% | 0/24 | 804 |
| `/admin/edge-health` | ok | ok | 0/0/0 | 0/0 | 28%/34% | 3/24 | 510 |
| `/admin/erros-frontend` | ok | ok | 0/0/0 | 30/19 | 27%/38% | — | — |
| `/admin/filtros-compartilhados` | ok | ok | 0/0/0 | 0/0 | 39%/42% | — | — |
| `/admin/insights-ia` | ok | ok | 0/1/0 | 1/1 | 45%/50% | — | — |
| `/admin/insights-ia/anomalia/:id` | 401 | ok | 0/0/0 | 0/0 | 81%/91% | — | — |
| `/admin/scim-audit` | ok | ok | 24/24/24 | 12/12 | 50%/48% | 0/24 | 680 |
| `/admin/sre` | ok | ok | 0/0/0 | 0/1 | 46%/49% | 0/24 | 3757 |
| `/admin/sso` | 812 | ok | 0/0/0 | 0/12 | 49%/63% | — | — |
| `/admin/sso-events` | ok | ok | 0/0/0 | 0/0 | 33%/39% | 1/48 | 666 |
| `/admin/sso-jit-events` | ok | ok | 24/24/24 | 12/12 | 40%/46% | 0/24 | 753 |
| `/admin/system-health` | 727 | ok | 0/0/0 | 0/1 | 61%/78% | — | — |
| `/admin/telemetria` | ok | ok | 9/0/0 | 38/17 | 31%/51% | 0/12 | 3855 |
| `/alertas` | 424 | ok | 0/1/1 | 30/1 | 39%/49% | — | — |
| `/aprovacoes` | 493 | ok | 6/120/0 | 84/76 | 50%/52% | — | — |
| `/asaas` | 858 | ok | 0/0/0 | 24/24 | 16%/20% | 0/24 | 1134 |
| `/assinatura-digital` | ok | ok | 0/2/2 | 0/2 | 49%/64% | — | — |
| `/audit-logs` | ok | ok | 24/24/24 | 22/22 | 50%/51% | 0/24 | 736 |
| `/audit-sso-profile-sync` | ok | ok | 0/0/0 | 0/0 | 33%/39% | 1/48 | 666 |
| `/auth` | ok | ok | 0/0/0 | — | 5%/6% | — | — |
| `/auth/corporate` | ok | ok | 0/0/0 | 0/0 | 84%/93% | — | — |
| `/benchmarking` | ok | ok | 0/1/1 | 2/1 | 49%/66% | — | — |
| `/bi` | ok | ok | 75/3/1 | 45/8 | 3%/3% | — | — |
| `/bitrix24` | 666 | ok | 0/0/0 | 0/0 | 32%/32% | 2/24 | 516 |
| `/bling` | ok | ok | 0/0/0 | 0/0 | 61%/82% | — | — |
| `/boletos` | ok | ok | 4/0/0 | 26/4 | 42%/57% | — | — |
| `/categorias` | ok | ok | 1/0/0 | 1/0 | 7%/7% | 1/12 | 650 |
| `/centro-custos` | 597 | ok | 25/0/0 | 24/14 | 29%/36% | — | — |
| `/clientes` | 497 | ok | 0/0/0 | 0/0 | 9%/21% | 0/1 | 777 |
| `/clientes/analise-credito` | 394 | ok | 0/0/0 | 0/0 | 19%/26% | — | — |
| `/clientes/portal-tokens` | ok | ok | 0/0/0 | 0/0 | 12%/27% | — | — |
| `/clientes/scoring` | ok | ok | 0/0/0 | 0/0 | 10%/23% | — | — |
| `/cobrancas` | 912 | ok | 1/0/0 | 13/16 | 51%/54% | — | — |
| `/compras` | ok | ok | 0/0/0 | 0/1 | 23%/27% | 1/24 | 625 |
| `/comprovante-ocr` | ok | ok | 0/2/2 | 0/2 | 64%/75% | — | — |
| `/conciliacao` | 1010 | ok | 3/3/3 | 3/3 | 28%/32% | — | — |
| `/configuracoes` | ok | 1780 | 59/4/0 | 40/4 | 54%/65% | — | — |
| `/configuracoes/filtros-salvos` | ok | ok | 22/0/0 | 22/0 | 27%/40% | — | — |
| `/configuracoes/notificacoes/historico` | ok | ok | 0/0/0 | 12/0 | 40%/59% | — | — |
| `/configuracoes/notificacoes/sino` | ok | ok | 24/0/0 | 12/0 | 62%/71% | — | — |
| `/configuracoes/preferencias` | ok | ok | 0/0/0 | 0/0 | 35%/46% | — | — |
| `/configuracoes/privacidade` | ok | ok | 0/0/0 | 0/0 | 42%/65% | — | — |
| `/contabilidade` | ok | ok | 0/5/2 | 0/5 | 43%/52% | — | — |
| `/contador/:token` | ok | ok | 0/0/0 | 0/0 | 84%/92% | — | — |
| `/contas-bancarias` | 388 | ok | 1/0/0 | 5/4 | 30%/45% | — | — |
| `/contas-pagar` | 547 | 1626 | 3/3/3 | 14/14 | 19%/15% | 0/10 | 1166 |
| `/contas-pagar/bloqueios` | ok | ok | 0/2/2 | 0/0 | 6%/12% | 0/24 | 768 |
| `/contas-receber` | 682 | 1892 | 8/4/2 | 16/16 | 35%/32% | 0/10 | 1296 |
| `/contratos` | ok | ok | 32/2/2 | 24/2 | 36%/41% | — | — |
| `/convite/:token` | ok | ok | 0/0/0 | 0/0 | 83%/93% | — | — |
| `/dashboard` | ok | ok | 3/155/9 | 9/96 | 34%/34% | — | — |
| `/dashboard-empresa` | ok | ok | 0/1/1 | 0/1 | 41%/35% | — | — |
| `/dashboard-receber` | ok | ok | 0/0/0 | 3/3 | 46%/37% | — | — |
| `/demonstrativos` | 505 | 1415 | 4/3/3 | 4/3 | 30%/22% | 0/14 | 1064 |
| `/design-system-debug` | ok | ok | 0/0/0 | 0/0 | 79%/90% | — | — |
| `/empresas` | ok | ok | 0/0/0 | 10/10 | 10%/30% | — | — |
| `/expert` | ok | ok | 0/1/1 | 0/1 | 32%/48% | — | — |
| `/financeiro` | ok | ok | 6/2/0 | 8/8 | 38%/54% | — | — |
| `/fluxo-caixa` | ok | ok | 2/20/0 | 5/46 | 30%/39% | — | — |
| `/fornecedores` | ok | ok | 0/0/0 | 0/0 | 8%/29% | 0/1 | 789 |
| `/integracoes` | 1022 | ok | 0/0/0 | 0/0 | 34%/47% | — | — |
| `/inteligencia` | ok | ok | 48/25/25 | 24/25 | 43%/55% | — | — |
| `/metas` | ok | ok | 0/0/0 | 0/0 | 8%/13% | — | — |
| `/meu-perfil` | ok | ok | 0/0/0 | 5/0 | 56%/69% | — | — |
| `/movimentacoes` | ok | ok | 0/0/0 | 24/24 | 43%/37% | 2/24 | 582 |
| `/notas-fiscais` | 880 | ok | 0/2/2 | 0/17 | 27%/39% | — | — |
| `/orcamento-evento` | ok | ok | 0/0/0 | 2/2 | 42%/48% | — | — |
| `/orcamentos` | ok | ok | 24/0/0 | 22/3 | 8%/13% | — | — |
| `/organizacoes` | ok | ok | 0/0/0 | 0/0 | 5%/6% | 0/24 | 953 |
| `/pagamentos-recorrentes` | ok | ok | 8/0/0 | 40/15 | 49%/63% | — | — |
| `/pix-hub` | ok | ok | 13/0/0 | 19/9 | 55%/68% | — | — |
| `/reforma-tributaria` | ok | ok | 0/0/0 | 2/0 | 38%/57% | — | — |
| `/reforma-tributaria/simulador` | ok | ok | 2/0/0 | 2/0 | 35%/47% | — | — |
| `/relatorios` | 932 | ok | 6/6/6 | 2/6 | 6%/12% | — | — |
| `/reset-password` | ok | ok | 0/0/0 | 0/0 | 92%/96% | — | — |
| `/rota-inexistente` | ok | ok | 0/0/0 | 0/0 | 80%/91% | — | — |
| `/seguranca` | ok | ok | 14/0/0 | 8/0 | 41%/58% | — | — |
| `/simulador-antecipacao` | ok | ok | 0/0/0 | 0/0 | 30%/37% | — | — |
| `/status` | ok | ok | 0/0/0 | 0/0 | 71%/81% | — | — |
| `/style-guide` | ok | ok | 0/0/0 | 0/0 | 30%/55% | — | — |
| `/tesouraria` | ok | ok | 4/0/0 | 6/0 | 49%/50% | — | — |
| `/theme-diagnostics` | ok | ok | 0/0/0 | 0/0 | 80%/91% | — | — |
| `/tributario` | ok | ok | 7/13/1 | 0/0 | 5%/12% | — | — |
| `/tributario/arquitetura` | ok | ok | 7/8/0 | 7/8 | 35%/30% | — | — |
| `/tributario/auditoria` | ok | ok | 0/2/2 | 0/2 | 21%/27% | — | — |
| `/tributario/auditoria-overlay` | ok | ok | 0/2/2 | 0/2 | 3%/7% | 0/24 | 784 |
| `/tributario/calculadora` | 406 | ok | 3/2/2 | 3/2 | 37%/49% | 0/19 | 968 |
| `/tributario/calculo-iva` | ok | ok | 0/2/2 | 0/2 | 21%/27% | — | — |
| `/tributario/cashback` | ok | ok | 0/2/2 | 0/2 | 8%/20% | — | — |
| `/tributario/catalogos-fiscais` | 588 | ok | 0/2/2 | 0/2 | 1%/2% | — | — |
| `/tributario/certificados-digitais` | ok | ok | 0/2/2 | 0/0 | 26%/41% | 2/24 | 491 |
| `/tributario/comparativo` | 1199 | ok | 0/7/4 | 0/7 | 5%/13% | — | — |
| `/tributario/comparativo-conformidade` | ok | ok | 0/3/3 | 0/3 | 2%/7% | 0/1 | 1061 |
| `/tributario/conciliacao` | ok | ok | 0/2/2 | 0/2 | 10%/19% | — | — |
| `/tributario/consulta-rapida` | ok | ok | 0/2/2 | 0/2 | 12%/25% | — | — |
| `/tributario/darf` | ok | ok | 0/2/2 | 0/2 | 12%/24% | — | — |
| `/tributario/dashboard` | ok | ok | 7/15/3 | 0/0 | 5%/12% | — | — |
| `/tributario/fechamento-mensal` | ok | ok | 0/2/2 | 0/2 | 22%/28% | — | — |
| `/tributario/folha-encargos` | ok | ok | 0/2/2 | 0/2 | 6%/9% | 0/4 | 1020 |
| `/tributario/glossario` | ok | ok | 0/2/2 | 0/2 | 7%/13% | — | — |
| `/tributario/historico-financeiro` | ok | ok | 0/2/2 | 0/2 | 76%/87% | — | — |
| `/tributario/historico-simulacoes` | ok | ok | 0/3/3 | 0/3 | 32%/41% | 4/10 | 408 |
| `/tributario/icms-st` | 555 | ok | 0/2/2 | 0/2 | 5%/11% | 0/3 | 1766 |
| `/tributario/importacao-xml` | ok | ok | 0/2/2 | 0/2 | 15%/28% | — | — |
| `/tributario/incentivos` | ok | ok | 0/2/2 | 0/4 | 6%/12% | 0/24 | 733 |
| `/tributario/ipi-iss` | ok | ok | 0/2/2 | 0/2 | 5%/15% | 0/2 | 1137 |
| `/tributario/irpj-csll` | 385 | ok | 0/2/2 | 0/2 | 10%/17% | — | — |
| `/tributario/monofasico` | ok | ok | 1/4/4 | 1/4 | 7%/13% | 1/1 | 636 |
| `/tributario/nfe-recebidas` | ok | ok | 0/2/2 | 0/4 | 38%/45% | 1/24 | 562 |
| `/tributario/obrigacoes` | ok | ok | 0/2/2 | 0/2 | 6%/12% | 0/91 | 2326 |
| `/tributario/observabilidade-digest` | ok | ok | 0/2/2 | 0/2 | 6%/5% | 0/2 | 1181 |
| `/tributario/onboarding` | ok | ok | 0/2/2 | 0/2 | 63%/83% | — | — |
| `/tributario/oportunidades-elisao` | 447 | ok | 0/3/2 | 2/3 | 27%/44% | — | — |
| `/tributario/per-dcomp` | ok | ok | 0/3/3 | 0/5 | 7%/12% | 0/24 | 1153 |
| `/tributario/pf-vinculada` | ok | ok | 0/2/2 | 0/2 | 33%/42% | 4/12 | 548 |
| `/tributario/pis-cofins` | 404 | ok | 0/3/3 | 0/3 | 12%/26% | — | — |
| `/tributario/preferencias-digest` | ok | ok | 0/2/2 | 0/2 | 10%/29% | — | — |
| `/tributario/projecao-reforma` | ok | ok | 24/2/2 | 12/2 | 27%/43% | 0/8 | 2236 |
| `/tributario/recomendacao` | ok | ok | 3/2/2 | 3/2 | 48%/63% | — | — |
| `/tributario/relatorios-contabeis` | 524 | ok | 0/2/2 | 0/8 | 7%/11% | 0/24 | 925 |
| `/tributario/retencoes` | ok | ok | 0/2/2 | 1/7 | 7%/12% | 0/24 | 843 |
| `/tributario/sefaz-observabilidade` | ok | ok | 1/3/3 | 13/15 | 26%/41% | 3/24 | 464 |
| `/tributario/simulacao-regimes` | ok | ok | 0/2/2 | 0/2 | 32%/30% | — | — |
| `/tributario/sped` | ok | ok | 1/3/2 | 1/3 | 8%/19% | — | — |
| `/tributario/split-payment` | ok | ok | 0/2/2 | 0/2 | 18%/28% | — | — |
| `/usuarios` | ok | ok | 0/0/0 | 0/0 | 42%/45% | 2/24 | 533 |
| `/vendedores` | ok | ok | 50/0/0 | 48/0 | 48%/60% | — | — |

### Rolagem lateral: o elemento culpado

**Em 375 px: 28 rotas.** A causa comum é a barra de abas com altura fixa e sem rolagem (A05); a segunda é a barra de ações do cabeçalho (A02).

| Rota | Largura | Elemento |
|---|---:|---|
| `/tributario/comparativo` | 1.199 | `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx:53`, :103, :178 |
| `/integracoes` | 1.022 | `src/pages/Integracoes.tsx:245` |
| `/conciliacao` | 1.010 | `src/pages/Conciliacao.tsx:232` |
| `/relatorios` | 932 | `src/pages/Relatorios.tsx:332`, :296 |
| `/cobrancas` | 912 | `src/pages/Cobrancas.tsx:179` |
| `/notas-fiscais` | 880 | `src/pages/NotasFiscaisAbas.tsx:105` |
| `/asaas` | 858 | `src/pages/Asaas.tsx:229` |
| `/admin/sso` | 812 | `src/pages/admin/SSOAdmin.tsx:56` |
| `/admin/system-health` | 727 | `src/pages/AdminSystemHealth.tsx:154` |
| `/contas-receber` | 682 | `src/components/layout/PageHeader.tsx:108` |
| `/bitrix24` | 666 | `src/pages/Bitrix24.tsx:179` |
| `/centro-custos` | 597 | `src/pages/CentroCustosArvore.tsx:177` |
| `/tributario/catalogos-fiscais` | 588 | `src/components/tributario/benchmarks/AbasCatalogosFiscais.tsx:14` |
| `/tributario/icms-st` | 555 | `src/pages/tributario/IcmsStDifal.tsx:45` |
| `/contas-pagar` | 547 | `src/components/layout/PageHeader.tsx:108` |
| `/tributario/relatorios-contabeis` | 524 | `src/components/reforma-tributaria/RelatoriosContabeisTributariosTabs.tsx:162` |
| `/demonstrativos` | 505 | `src/pages/Demonstrativos.tsx:270` |
| `/clientes` | 497 | `src/components/layout/PageHeader.tsx:108` |
| `/aprovacoes` | 493 | `src/pages/Aprovacoes.tsx:62` |
| `/tributario/oportunidades-elisao` | 447 | `src/pages/tributario/OportunidadesElisao.tsx:78` |
| `/alertas` | 424 | `src/pages/Alertas.tsx:327` |
| `/tributario/calculadora` | 406 | `src/pages/tributario/CalculadoraTributaria.tsx:181` |
| `/tributario/pis-cofins` | 404 | `src/pages/tributario/PisCofinsCreditos.tsx:141` |
| `/admin/insights-ia/anomalia/:id` | 401 | `src/pages/admin/AnomaliaDetalhe.tsx:58` |
| `/admin/compliance` | 395 | `src/components/compliance/AuditFiltersBar.tsx:223` |
| `/clientes/analise-credito` | 394 | `src/components/clientes/AnaliseCreditoPanel.tsx:98` |
| `/contas-bancarias` | 388 | `src/pages/ContasBancarias.tsx:229` |
| `/tributario/irpj-csll` | 385 | `src/pages/tributario/IrpjCsllLucroRealApuracao.tsx:80` |

**Em 1366 px: 4 rotas.** `/contas-receber` 1.892 e `/contas-pagar` 1.626 (`src/components/layout/PageHeader.tsx:100`), `/configuracoes` 1.780 (`src/pages/Configuracoes.tsx:124`), `/demonstrativos` 1.415 (`src/pages/Demonstrativos.tsx:164`). **Em 1920 px: nenhuma.** O conteúdo extremo não criou rota nova com rolagem lateral; criou mais cortes.

### Textos cortados que se repetem

| Onde | Evidência |
|---|---|
| Itens do menu lateral (54 telas) | `src/components/layout/sidebar/SidebarNavGroups.tsx:124` |
| Rótulos dos 9 mini-indicadores do Dashboard | `src/components/dashboard/SecondaryKPICards.tsx:78` |
| Nomes no ranking de clientes | `src/components/dashboard/TopClientesLeaderboard.tsx:74` |
| Dados do pagamento a aprovar | `src/components/aprovacoes/AprovacoesPendentes.tsx:216` |
| Valores do Fluxo de Caixa | `src/components/fluxo-caixa/FluxoCaixaKPIs.tsx:64`, :87, :110, :133 |
| Cenários e alertas de ruptura | `src/components/fluxo-caixa/ResumosCenarios.tsx:92`, `src/components/fluxo-caixa/AlertasRuptura.tsx:210` |
| Planos de ação do Dashboard | `src/components/dashboard/PlanosAcaoPanel.tsx:235` |
| Com valor de 9 dígitos: projeção diária | `src/components/fluxo-caixa/ProjecaoDiariaGrid.tsx:124` |
| Com nome de 80 caracteres: descrição e fornecedor | `src/components/contas-pagar/ContasPagarTableRow.tsx:111` |

### Botões que quebram em duas linhas a 1366

`src/components/dashboard/DashboardFiltersHeader.tsx:94` · `src/components/simuladores/SimuladorAntecipacao.tsx:199` · `src/pages/Categorias.tsx:47` · `src/pages/Compras.tsx:147`, :211 · `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:394` · `src/components/contas-pagar/ContasPagarFilters.tsx:76`, :93, :110, :132 · `src/components/contas-receber/ContasReceberFilters.tsx:73`, :91, :110, :130, :148

### Sobreposições

| Onde | O que cobre o quê | Evidência |
|---|---|---|
| 8 telas a 1366; login e Tesouraria a 375 | Botão da IA sobre ações e valores | `src/components/copilot/CopilotGlobalFloat.tsx:213` |
| Contabilidade, Segurança, Tesouraria (375) e Configurações (1366) | 2ª linha de abas sobre o conteúdo | `src/components/ui/tabs.tsx:30` |
| Notas Fiscais (375) | Valor, série e data uns sobre os outros | `src/pages/NotasFiscaisAbas.tsx:188` |
| Centro de Custos | Aviso de orçamento sobre o cabeçalho e o botão | `src/pages/CentroCustos.tsx:88` |

## Achados por rota

Uma linha por rota, vista a 1366 no tema escuro salvo indicação. **Título** = tamanho/peso do h1. **<12** = textos abaixo de 12 px / total. **Contraste** = textos abaixo do mínimo no escuro / no claro. **1ºs** = botões principais na tela. **Leitura** = o que salta primeiro e o que atrapalha; quando vazia, valem só os números e os achados transversais (A01–A40), que atingem todas as telas.

| Rota | Peso | Título | <12 | Contraste | Sem nome / sem rótulo | 1ºs | Leitura |
|---|:-:|:-:|:-:|:-:|:-:|:-:|---|
| `/` | 1 | 36/900 | 608/1214 | 267/83 | 11/0 | 9 | Salta a caixa "Configuração Inicial" (ocupa a 1ª dobra enquanto o cadastro inicial não termina) e a saudação de 36 px; o saldo fica abaixo. Rótulos dos 9 mini-cartões cortados. |
| `/alertas` | 1 | 30/700 | 85/216 | 83/81 | 0/25 | 3 | Hierarquia correta (críticos primeiro). "Resolver" a 70% de opacidade parece desligado; a IA cobre o 3º. |
| `/aprovacoes` | 1 | 30/700 | 250/858 | 67/114 | 0/1 | 20 | Para o administrador saltam a configuração do fluxo e os resets de senha; a fila de pagamentos a aprovar fica depois. |
| `/auth` | 1 | — | 0/11 | 1/— | 0/0 | 1 | Tela de vitrine: proporção boa. Ícones dos campos borrados e botão da IA sobre "Continuar com Google" no celular. Visto em produção. |
| `/boletos` | 1 | 36/700 | 39/257 | 12/26 | 0/2 | 0 | Boa hierarquia. O selo "Gerado" é invisível e o botão da IA cobre copiar/ver da linha. |
| `/clientes` | 1 | 16/400 | 13/76 | 9/10 | 0/4 | 1 | Salta o subtítulo de 20 px; o título tem 16 px. A lista não aparece na 1ª dobra. |
| `/cobrancas` | 1 | 48/900 | 82/417 | 13/54 | 0/1 | 1 | Salta o título de 48 px dentro de um painel com ícone de 96 px. Ícones de "Títulos Vencidos" e do 1º passo da régua invisíveis (1,05:1). |
| `/conciliacao` | 1 | 36/700 | 19/84 | 8/6 | 0/3 | 0 | Título em duas linhas, busca reduzida a "Buscar tran" e 9 abas; a fila começa abaixo de tudo isso. |
| `/contas-pagar` | 1 | 16/400 | 121/241 | 74/119 | 10/7 | 2 | Salta o subtítulo de 20 px em itálico espremido em coluna; "Novo Registro" fica fora da tela. Cabeçalho ocupa cerca de 390 px e a 1ª conta aparece em y=1.166. |
| `/contas-receber` | 1 | 16/400 | 160/314 | 143/185 | 1/9 | 2 | Saltam os números de 36 px, cortados no celular. "Novo Comando" fica fora da tela; ações da linha invisíveis sem mouse. 1º título em y=1.296. |
| `/dashboard` | 1 | 36/900 | 587/1172 | 250/66 | 7/0 | 9 | Salta a saudação de 36 px; os 4 números principais vêm depois. Nenhum item do menu fica marcado nesta rota. Página de cerca de 18.000 px. |
| `/fluxo-caixa` | 1 | 36/700 | 327/722 | 115/331 | 0/1 | 1 | Os valores que a pessoa veio ver aparecem truncados ("R$ 98.749…"). Três fileiras de controles antes do dado. |
| `/fornecedores` | 1 | 16/400 | 16/64 | 13/13 | 0/3 | 1 | Mesmo problema de Clientes: título de 16 px, subtítulo maior, lista fora da 1ª dobra. |
| `/movimentacoes` | 1 | 30/700 | 34/255 | 28/76 | 0/4 | 0 | Linha de 87 px: só 2 movimentos visíveis. Título e filtros encostados na borda. |
| `/notas-fiscais` | 1 | 30/700 | 39/338 | 53/53 | 0/2 | 1 | "Entradas (compras)" é ilegível: rótulo, valor e ícone na cor do fundo. No celular valor, série e data se sobrepõem. |
| `/asaas` | 2 | 24/700 | 84/261 | 7/7 | 0/29 | 1 | Tabela mostra 0 de 24 linhas. |
| `/bi` | 2 | 30/700 | 152/599 | 47/51 | 6/4 | 0 | Bloco de CNPJ espremido ao lado do título; "BI FUTURISTA" como opção de tela. |
| `/bitrix24` | 2 | 30/700 | 64/242 | 14/10 | 0/0 | 1 | Título de 30 px, acima do teto. Tabela mostra 2 de 24 linhas. |
| `/bling` | 2 | 24/700 | 17/88 | 11/9 | 0/2 | 2 | 61% da 1ª dobra vazia. |
| `/centro-custos` | 2 | 36/700 | 11/374 | 21/46 | 0/1 | 0 | Aviso de orçamento estourado cobre o cabeçalho e o botão Novo Centro. |
| `/clientes/analise-credito` | 2 | 16/400 | 11/57 | 7/4 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/clientes/scoring` | 2 | 16/400 | 35/268 | 38/35 | 0/1 | 0 | Título menor que o subtítulo (A01). |
| `/compras` | 2 | 60/900 | 68/255 | 16/29 | 0/1 | 1 | Salta o título de 60 px; tabela começa em y=625 com 1 linha visível. |
| `/comprovante-ocr` | 2 | 30/700 | 15/89 | 10/7 | 0/0 | 0 | Um cartão de envio e 64% da 1ª dobra vazia; a leitura termina sem próximo passo. |
| `/contabilidade` | 2 | 30/700 | 15/139 | 21/19 | 0/2 | 0 | 13 abas em duas linhas: a segunda se sobrepõe ao conteúdo e "Lançamentos/Razão" se encostam. |
| `/contas-bancarias` | 2 | 30/700 | 15/126 | 9/6 | 0/1 | 1 | 5 ações com o mesmo peso no topo, em duas linhas. |
| `/contas-pagar/bloqueios` | 2 | 16/400 | 198/372 | 71/0 | 25/5 | 1 | Selo "Inteligência Anti-Fraude 10/10"; valores em 10 px e textos em inglês; título diferente do menu. |
| `/contratos` | 2 | 30/700 | 39/359 | 10/12 | 0/0 | 1 | Título da página repetido no cartão ("Contratos" / "Gestão de Contratos"). |
| `/dashboard-empresa` | 2 | 36/700 | 15/128 | 11/13 | 0/2 | 0 | Indicadores sem respiro interno. "Saldo Projetado" negativo sai em verde. |
| `/dashboard-receber` | 2 | 30/700 | 15/101 | 12/8 | 0/6 | 0 | 6 indicadores sem respiro interno; "RISK INTELLIGENCE" em destaque. |
| `/demonstrativos` | 2 | 96/900 | 37/185 | 63/80 | 1/4 | 0 | Salta o título de 96 px; o resultado líquido aparece menor (24 px). Filtros vazam 49 px à direita em 1366. |
| `/expert` | 2 | 24/700 | 11/80 | 4/7 | 8/1 | 1 |  |
| `/financeiro` | 2 | 36/700 | 15/130 | 7/15 | 0/0 | 0 | Boa hierarquia; bloco "Saldo do mês" com 154 px vazios embaixo. |
| `/inteligencia` | 2 | 30/700 | 295/549 | 198/125 | 1/0 | 2 | Título de 30 px, acima do teto. |
| `/metas` | 2 | 16/400 | 197/331 | 111/4 | 0/0 | 1 | Cartão "Score de vitalidade" ocupa a dobra com um número e uma barra. |
| `/orcamento-evento` | 2 | 24/700 | 107/513 | 118/238 | 0/2 | 1 |  |
| `/orcamentos` | 2 | 16/400 | 95/318 | 134/181 | 0/1 | 1 | Título de 16 px; seletor de mês cortado; indicadores coloridos competem entre si. |
| `/pagamentos-recorrentes` | 2 | 30/700 | 10/298 | 60/33 | 1/0 | 2 | Dois botões voltar; "Gerar Contas Pendentes" solto à direita, competindo com "Novo Recorrente". |
| `/pix-hub` | 2 | 30/700 | 22/124 | 6/18 | 0/0 | 0 | Título de 30 px, acima do teto. |
| `/reforma-tributaria` | 2 | 30/700 | 35/143 | 19/21 | 0/2 | 2 | Número de 48 px; menu de abas quebra em 6 no celular. |
| `/relatorios` | 2 | 36/900 | 86/187 | 18/21 | 0/4 | 2 | Dois botões iguais "PDF Corporativo"; indicadores em inglês; o 4º indicador é invisível. |
| `/simulador-antecipacao` | 2 | 72/900 | 109/199 | 105/103 | 0/1 | 0 | Salta o título de 72 px; o simulador começa abaixo da metade da tela. |
| `/tesouraria` | 2 | 30/700 | 18/127 | 13/21 | 0/0 | 0 | Cartões em grade de 3 com o 4º sozinho na segunda linha. |
| `/tributario` | 2 | 16/400 | 127/485 | 33/0 | 0/29 | 3 | Título de 16 px quebrado em 4 linhas ("Dashboard Tributário: Quantum-Sentinel"); cartões vizinhos com alturas muito diferentes deixam colunas vazias. |
| `/tributario/auditoria` | 2 | 16/400 | 15/102 | 11/13 | 0/0 | 1 | Título menor que o subtítulo (A01). |
| `/tributario/calculadora` | 2 | 24/700 | 25/277 | 11/11 | 0/10 | 1 | Tabela mostra 0 de 19 linhas. |
| `/tributario/conciliacao` | 2 | 16/400 | 15/108 | 12/14 | 0/3 | 2 | Título menor que o subtítulo (A01). |
| `/tributario/consulta-rapida` | 2 | 16/400 | 15/109 | 10/7 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/darf` | 2 | 16/400 | 15/106 | 13/10 | 0/7 | 1 | Título menor que o subtítulo (A01). |
| `/tributario/dashboard` | 2 | 16/400 | 132/542 | 38/0 | 0/29 | 3 | Mesma tela de /tributario. |
| `/tributario/fechamento-mensal` | 2 | 16/400 | 15/94 | 11/9 | 0/1 | 1 | Título menor que o subtítulo (A01). |
| `/tributario/folha-encargos` | 2 | 16/400 | 16/168 | 18/15 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/historico-financeiro` | 2 | 30/700 | 15/87 | 9/6 | 0/0 | 0 | 76% da 1ª dobra vazia. |
| `/tributario/icms-st` | 2 | 16/400 | 15/167 | 19/16 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/importacao-xml` | 2 | 16/400 | 15/91 | 11/8 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/ipi-iss` | 2 | 16/400 | 18/133 | 16/13 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/irpj-csll` | 2 | 16/400 | 15/124 | 15/12 | 0/9 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/monofasico` | 2 | 16/400 | 17/153 | 15/17 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/nfe-recebidas` | 2 | 24/600 | 39/416 | 14/16 | 0/5 | 0 | Tabela mostra 1 de 24 linhas. |
| `/tributario/obrigacoes` | 2 | 16/400 | 147/848 | 20/68 | 0/0 | 0 | Tabela de 91 linhas começa em y=2.326. |
| `/tributario/pis-cofins` | 2 | 16/400 | 15/117 | 15/12 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/relatorios-contabeis` | 2 | 16/400 | 15/169 | 29/14 | 0/3 | 0 | Título menor que o subtítulo (A01). Tabela mostra 0 de 24 linhas. |
| `/tributario/retencoes` | 2 | 16/400 | 87/355 | 30/39 | 0/28 | 1 | Título menor que o subtítulo (A01). Tabela mostra 0 de 24 linhas. |
| `/tributario/sped` | 2 | 16/400 | 18/122 | 18/18 | 0/3 | 1 | Título menor que o subtítulo (A01). |
| `/vendedores` | 2 | 36/700 | 59/175 | 7/4 | 0/0 | 1 | Título de 36 px, acima do teto. |
| `/__especimes` | 3 | 24/700 | 0/7 | 0/0 | 0/0 | 1 | 80% da 1ª dobra vazia. |
| `/admin/alcada-pagamento` | 3 | 16/400 | 40/131 | 28/37 | 0/0 | 1 | Título menor que o subtítulo (A01). Tabela mostra 2 de 24 linhas. |
| `/admin/api` | 3 | 16/400 | 18/215 | 20/73 | 0/0 | 1 | Título menor que o subtítulo (A01). Tabela mostra 2 de 24 linhas. |
| `/admin/auditoria-ia` | 3 | 24/700 | 40/563 | 23/46 | 0/0 | 0 |  |
| `/admin/barramento` | 3 | 24/600 | 24/287 | 15/31 | 0/1 | 1 | Única tabela com 8 linhas visíveis (43 px por linha): modelo de densidade. |
| `/admin/bloat-monitor` | 3 | 24/700 | 123/461 | 11/43 | 0/2 | 0 | Tabela mostra 0 de 24 linhas. |
| `/admin/campos-customizados` | 3 | 16/400 | 64/203 | 83/112 | 0/0 | 1 | Título menor que o subtítulo (A01). Tabela mostra 2 de 24 linhas. |
| `/admin/compliance` | 3 | 16/400 | 40/228 | 10/8 | 3/4 | 0 | Título menor que o subtítulo (A01). Tabela mostra 0 de 24 linhas. |
| `/admin/edge-health` | 3 | 30/700 | 64/405 | 9/0 | 0/0 | 0 | Boa densidade e números alinhados à direita: modelo a seguir. |
| `/admin/erros-frontend` | 3 | 24/700 | 128/444 | 9/7 | 0/3 | 0 |  |
| `/admin/filtros-compartilhados` | 3 | 24/700 | 64/518 | 82/104 | 0/2 | 0 |  |
| `/admin/insights-ia` | 3 | 16/400 | 45/316 | 10/23 | 0/1 | 20 | Título menor que o subtítulo (A01). 20 botões principais competem. |
| `/admin/insights-ia/anomalia/:id` | 3 | 24/600 | 16/76 | 9/10 | 0/0 | 0 | 81% da 1ª dobra vazia. |
| `/admin/scim-audit` | 3 | 36/700 | 66/289 | 9/33 | 0/6 | 0 | Título de 36 px, acima do teto. Tabela mostra 0 de 24 linhas. |
| `/admin/sre` | 3 | 24/600 | 56/610 | 10/38 | 0/0 | 1 | 4 títulos principais na mesma página; 1ª linha de dado em y=3.757. |
| `/admin/sso` | 3 | 16/400 | 16/328 | 12/10 | 24/24 | 1 | Título menor que o subtítulo (A01). |
| `/admin/sso-events` | 3 | 24/700 | 64/345 | 33/31 | 0/6 | 0 | Tabela mostra 1 de 48 linhas. |
| `/admin/sso-jit-events` | 3 | 30/700 | 44/322 | 9/11 | 0/5 | 0 | Título de 30 px, acima do teto. Tabela mostra 0 de 24 linhas. |
| `/admin/system-health` | 3 | 30/700 | 16/99 | 9/9 | 0/0 | 0 | Título de 30 px, acima do teto. 61% da 1ª dobra vazia. |
| `/admin/telemetria` | 3 | 24/700 | 548/1872 | 75/184 | 0/6 | 6 | Página muito longa; 548 textos abaixo de 12 px. |
| `/assinatura-digital` | 3 | 30/700 | 15/90 | 10/7 | 0/2 | 1 | Um cartão pequeno e o resto da tela vazio; título repetido no cartão. |
| `/audit-logs` | 3 | 30/700 | 40/265 | 9/7 | 0/4 | 0 | 1º registro em y=736: nada da trilha na 1ª dobra. |
| `/audit-sso-profile-sync` | 3 | 24/700 | 64/344 | 33/31 | 0/6 | 0 | Tabela mostra 1 de 48 linhas. |
| `/auth/corporate` | 3 | — | 0/6 | 1/1 | 0/0 | 1 | Visto em produção. Sem h1; ícone do campo borrado. |
| `/benchmarking` | 3 | 24/700 | 35/117 | 11/19 | 0/0 | 2 |  |
| `/categorias` | 3 | 16/400 | 12/76 | 9/6 | 0/1 | 1 | Título menor que o subtítulo (A01). Tabela mostra 1 de 12 linhas. |
| `/clientes/portal-tokens` | 3 | 16/400 | 11/51 | 8/5 | 0/1 | 0 | Título menor que o subtítulo (A01). |
| `/configuracoes` | 3 | 30/700 | 89/336 | 16/13 | 0/48 | 1 | 15 abas alargam a página para 1.780 px em 1366 e quebram em duas linhas em 1920. |
| `/configuracoes/filtros-salvos` | 3 | 24/700 | 64/251 | 16/27 | 0/1 | 1 |  |
| `/configuracoes/notificacoes/historico` | 3 | 24/700 | 124/244 | 58/68 | 0/1 | 0 |  |
| `/configuracoes/notificacoes/sino` | 3 | 24/700 | 100/204 | 17/17 | 0/0 | 0 | 62% da 1ª dobra vazia. |
| `/configuracoes/preferencias` | 3 | 24/700 | 67/435 | 34/8 | 0/1 | 0 |  |
| `/configuracoes/privacidade` | 3 | 30/700 | 40/170 | 16/20 | 0/2 | 1 | Título de 30 px, acima do teto. |
| `/contador/:token` | 3 | 24/700 | 3/13 | 3/4 | 0/0 | 0 | 84% da 1ª dobra vazia. |
| `/convite/:token` | 3 | — | 10/32 | 5/4 | 0/0 | 1 | Sem título principal. 83% da 1ª dobra vazia. |
| `/design-system-debug` | 3 | 24/700 | 0/7 | 0/0 | 0/0 | 1 | 79% da 1ª dobra vazia. |
| `/empresas` | 3 | 24/700 | 78/147 | 5/20 | 0/1 | 2 |  |
| `/integracoes` | 3 | 30/700 | 48/231 | 11/39 | 0/0 | 2 | O botão mais forte ("Nova Integração") está sempre desligado. |
| `/meu-perfil` | 3 | 30/700 | 18/266 | 14/13 | 0/3 | 2 | Formulário estreito (672 px) preso à esquerda; mais da metade da tela vazia. |
| `/organizacoes` | 3 | 16/400 | 78/330 | 42/40 | 0/25 | 2 | Título menor que o subtítulo (A01). Tabela mostra 0 de 24 linhas. |
| `/reforma-tributaria/simulador` | 3 | 30/700 | 10/108 | 11/8 | 0/8 | 3 | Título de 30 px, acima do teto. 3 botões principais competem. |
| `/reset-password` | 3 | — | 0/3 | 0/0 | 0/0 | 0 | Visto em produção. Sem título principal (h1); botão da IA aparece sem login. |
| `/rota-inexistente` | 3 | 24/700 | 0/7 | 0/0 | 0/0 | 1 | Visto em produção. "404" de 150 px (vitrine) e dois botões com o mesmo destino. |
| `/seguranca` | 3 | 24/700 | 44/383 | 26/25 | 0/0 | 2 |  |
| `/status` | 3 | 48/900 | 12/31 | 7/11 | 0/0 | 0 | Visto em produção. Título de 48 px; "Monitoramento neural de infraestrutura". |
| `/style-guide` | 3 | 48/900 | 33/136 | 12/15 | 0/2 | 2 | Documentação interna dentro do menu; informa fontes erradas (Outfit e Inter). |
| `/theme-diagnostics` | 3 | 24/700 | 0/7 | 0/0 | 0/0 | 1 | 80% da 1ª dobra vazia. |
| `/tributario/arquitetura` | 3 | 24/700 | 57/274 | 36/48 | 0/0 | 0 |  |
| `/tributario/auditoria-overlay` | 3 | 16/400 | 66/332 | 14/24 | 0/0 | 1 | Título menor que o subtítulo (A01). Tabela mostra 0 de 24 linhas. |
| `/tributario/calculo-iva` | 3 | 16/400 | 15/96 | 11/8 | 0/0 | 1 | Título menor que o subtítulo (A01). |
| `/tributario/cashback` | 3 | 16/400 | 16/127 | 13/18 | 0/2 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/catalogos-fiscais` | 3 | 16/400 | 30/374 | 36/238 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/certificados-digitais` | 3 | 30/700 | 63/313 | 42/0 | 0/24 | 1 | CNPJ e situação quebram em duas linhas; boa ordem de leitura. |
| `/tributario/comparativo` | 3 | 16/400 | 39/315 | 35/36 | 0/28 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/comparativo-conformidade` | 3 | 16/400 | 16/139 | 19/17 | 0/0 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/glossario` | 3 | 16/400 | 79/201 | 11/8 | 0/1 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/historico-simulacoes` | 3 | 30/700 | 31/180 | 11/18 | 0/1 | 0 | Título de 30 px, acima do teto. Tabela mostra 4 de 10 linhas. |
| `/tributario/incentivos` | 3 | 16/400 | 87/455 | 40/38 | 0/0 | 2 | Título menor que o subtítulo (A01). Tabela mostra 0 de 24 linhas. |
| `/tributario/observabilidade-digest` | 3 | 16/400 | 27/221 | 14/26 | 0/1 | 0 | Título menor que o subtítulo (A01). |
| `/tributario/onboarding` | 3 | 30/700 | 16/99 | 13/8 | 0/0 | 2 | 63% da 1ª dobra vazia; cartão estreito. |
| `/tributario/oportunidades-elisao` | 3 | 30/700 | 41/304 | 56/62 | 0/8 | 1 | Título de 30 px, acima do teto. |
| `/tributario/per-dcomp` | 3 | 16/400 | 63/273 | 28/39 | 0/1 | 5 | Título menor que o subtítulo (A01). Tabela mostra 0 de 24 linhas. 5 botões principais competem. |
| `/tributario/pf-vinculada` | 3 | 30/700 | 40/210 | 15/15 | 0/0 | 0 | Título de 30 px, acima do teto. Tabela mostra 4 de 12 linhas. |
| `/tributario/preferencias-digest` | 3 | 16/400 | 18/112 | 13/11 | 0/0 | 1 | Título menor que o subtítulo (A01). |
| `/tributario/projecao-reforma` | 3 | 30/700 | 39/454 | 17/37 | 0/7 | 2 | Título de 30 px, acima do teto. Tabela mostra 0 de 8 linhas. |
| `/tributario/recomendacao` | 3 | 30/700 | 21/162 | 12/9 | 0/0 | 2 | Título de 30 px, acima do teto. |
| `/tributario/sefaz-observabilidade` | 3 | 24/700 | 111/522 | 81/120 | 0/0 | 0 | Tabela mostra 3 de 24 linhas. |
| `/tributario/simulacao-regimes` | 3 | 30/700 | 25/174 | 10/7 | 0/0 | 1 | Título de 30 px, acima do teto. |
| `/tributario/split-payment` | 3 | 16/400 | 15/103 | 13/12 | 0/1 | 1 | Título menor que o subtítulo (A01). |
| `/usuarios` | 3 | 30/700 | 40/230 | 34/32 | 0/25 | 1 | Linhas de 95 px: 2 usuários visíveis. |

### Telas públicas, vistas em produção

- `/auth`: Tela de vitrine: proporção boa. Ícones dos campos borrados e botão da IA sobre "Continuar com Google" no celular. Visto em produção.
- `/status`: Visto em produção. Título de 48 px; "Monitoramento neural de infraestrutura".
- `/reset-password`: Visto em produção. Sem título principal (h1); botão da IA aparece sem login.
- `/auth/corporate`: Visto em produção. Sem h1; ícone do campo borrado.
- `/rota-inexistente`: Visto em produção. "404" de 150 px (vitrine) e dois botões com o mesmo destino.

### Listas com um item e com centenas (1366)

| Rota | Altura com 1 | Altura com centenas | Cortes com centenas |
|---|---:|---:|---:|
| `/aprovacoes` | 1934 | 130517 | 1500 |
| `/audit-logs` | 1348 | 1348 | 16 |
| `/boletos` | 878 | 35263 | 4 |
| `/categorias` | 1036 | 13024 | 0 |
| `/centro-custos` | 1150 | 18492 | 0 |
| `/clientes` | 1150 | 1150 | 0 |
| `/cobrancas` | 2150 | 2472 | 0 |
| `/compras` | 1036 | 27548 | 0 |
| `/conciliacao` | 961 | 1199 | 3 |
| `/contas-bancarias` | 1044 | 1504 | 0 |
| `/contas-pagar` | 1948 | 2286 | 4 |
| `/contas-receber` | 1967 | 3097 | 6 |
| `/contratos` | 768 | 26254 | 2 |
| `/fornecedores` | 1162 | 1162 | 0 |
| `/movimentacoes` | 839 | 1393 | 0 |
| `/notas-fiscais` | 1024 | 23690 | 5 |
| `/tributario/nfe-recebidas` | 889 | 39840 | 2 |
| `/usuarios` | 793 | 29204 | 0 |

Dez listas não paginam nem limitam: com centenas de registros a página passa de 10.000 px. Aprovações chega a 130.517 px. Contas a Pagar, Contas a Receber, Clientes, Fornecedores e Movimentações paginam certo.

# COMPONENTES, ÍCONES E LAYOUT

"Importadores" e "usos" vêm da árvore do TypeScript sobre `src/`, sem testes.

## 0. O que mais pesa (por impacto)

| # | Achado | Número | Evidência |
|---|---|---|---|
| 1 | Título do `PageHeader` sai como texto comum: usa `text-display`, classe sem CSS. Renderiza 16px/400, menor que o próprio subtítulo (20px itálico) | 48 rotas | `src/components/layout/PageHeader.tsx:69` e `:94`; medido 16/400 em `/admin/sso`, `/admin/compliance`, `/admin/insights-ia`, `/admin/api`; visto em `metas` e `contas_pagar` 1366 |
| 2 | Páginas coladas na borda: a folga lateral era papel de `.layout-container`, que não tem CSS | 55 rotas com 0px | `src/components/layout/MainLayout.tsx:96`; h1 em x=280 (borda da sidebar) em `/configuracoes`, `/usuarios`, `/audit-logs`; visto em `contas_pagar` 375 e 1366 |
| 3 | `StatCard` oficial sem nenhum padding: ícone, rótulo e valor encostam na borda do card | 17 usos, 0 passam padding | `src/components/motion/StatCard.tsx:37-44` (Card sem `CardContent` nem `p-*`; `Card` base também não tem); visto em `contas_pagar` 375 e 1366 |
| 4 | Largura pedida no diálogo é ignorada: `max-w-*` sem `sm:` não vence o `sm:max-w-2xl` da base | 104 de 179 passam assim; 66 ficam com largura diferente da pedida | `src/components/ui/dialog.tsx:46`; ex. `src/components/contabilidade/DreBalancoTab.tsx:181` pede 1024px e recebe 672px. NÃO VERIFICADO VISUALMENTE |
| 5 | Barra de ações do `PageHeader` não quebra nem encolhe: esmaga o título (cerca de 140px de largura em Contas a Pagar) e vaza à direita | página com 260px de rolagem lateral a 1366 | `src/components/layout/PageHeader.tsx:100`; visto em `contas_pagar` 1366 |
| 6 | Título de página varia de 16px a 96px conforme a rota | 17 combinações de tamanho/peso em 84 h1 manuais, mais o `PageHeader` | seção 3; visto: `metas` 16px, `demonstrativos` 96px |
| 7 | Campo 48px, select 40px e botão 40px na mesma linha, com raios 12 / 10 / 13 | 696 Input, 397 SelectTrigger, 1.591 Button | `src/components/ui/input.tsx:28`, `src/components/ui/select.tsx:20`, `src/components/ui/button.variants.ts:23` |
| 8 | Cartão de KPI reescrito em cada tela | 38 implementações de cartão único (35 em uso) + 48 grupos com marcação própria | seção 1.5 |
| 9 | `PageHeader` desenha a caixa de ações mesmo vazia (aparece como um círculo solto) | 34 rotas | `src/components/layout/PageHeader.tsx:100`; visto em `metas` 1366 |
| 10 | Tamanho de ícone escrito em botão não vale: `[&_svg]:size-4` da base vence | 375 ícones | `src/components/ui/button.variants.ts:4` |

## 1. Duplicatas e dono único

Formato: `arquivo:linha` (importadores | usos JSX).

### 1.1 Botão — dono: `Button`
- **Dono** `src/components/ui/button.tsx:13` (615 | 1.591).
- Outros: `BackButton` `src/components/navigation/BackButton.tsx:57` (12 usos) · `ClearFiltersButton` `src/components/filters/ClearFiltersButton.tsx:43` (10) · `ActionButton` `src/components/ui/action-button.tsx:17` (4) · `ViewExportButton` `src/components/shared/ViewExportButton.tsx:62` (3) · `DuplicateButton` `src/components/common/DuplicateButton.tsx:15` (2) · `TabButton` `src/components/ui/ux-validator/helpers.tsx:7` (1) · `InteractiveButton` `src/components/ui/micro-interactions.tsx:326` (0).
- `<button>` cru: 112 em 74 arquivos (74 em 57 arquivos fora de `ui/`) + 11 `<motion.button>` (8 fora de `ui/`).

### 1.2 Campo e busca — dono: `Input`; falta um campo de busca único
- **Dono** `src/components/ui/input.tsx:15` (264 | 696). No mesmo arquivo, sem uso: `FloatingLabelInput` :62, `PasswordInput` :126, `SearchInput` :216, `ValidatedInput` :257.
- `SearchInput` existe duas vezes e nenhuma é usada: `src/components/ui/input.tsx:216` e `src/components/ui/search-input.tsx:34`. Em uso: `SearchBar` `src/components/contabilidade/validacoes-pre-sped/SearchBar.tsx:13`.
- **Busca montada à mão** (ícone Search + Input): 60 vezes em 60 arquivos, 18 combinações de recuo/altura e 11 de posição/tamanho do ícone. Sugestão: adotar o `SearchInput` de `ui/input.tsx` e remover o outro.
- `NumberField` duplicado: `src/components/tributario/calculadora/NumberField.tsx:15` e `src/pages/tributario/NumberField.tsx:4`.
- `<input>` cru fora de `ui/`: 25 em 19 arquivos, maioria `type=file`. `<select>` cru fora de `ui/`: 8 — entre eles `src/components/reforma-tributaria/SimuladorCenariosTributarios.tsx:109` e `src/pages/bloqueios-duplicidade/FiltersBar.tsx:34` (lista completa: `raw.json`).

### 1.3 Modal — donos: `Dialog` (conteúdo), `ConfirmDialog` (confirmação), `Sheet` (lateral)
| Componente | Definição | Imp. | JSX | Destino sugerido |
|---|---|---|---|---|
| Dialog | `src/components/ui/dialog.tsx:7`, conteúdo :30 | 168 | 179 | dono |
| ConfirmDialog | `src/components/ui/confirm-dialog.tsx:59` | 30 | 37 | dono da confirmação, reescrito por dentro sobre AlertDialog |
| AlertDialog | `src/components/ui/alert-dialog.tsx:7` | 25 | 26 | vira base interna |
| ConfirmationDialog | `src/components/ui/confirmation-dialog.tsx:81` | 9 | 11 | migrar para ConfirmDialog |
| DeleteConfirmationDialog | `src/components/ui/confirmation-dialog.tsx:224` | — | 1 | migrar |
| Sheet | `src/components/ui/sheet.tsx:11` | 10 | 10 | dono do painel lateral |
| Modal | `src/components/ui/modal.tsx:29` | 0 | 0 | remover |
| Drawer | `src/components/ui/drawer.tsx:6` | 0 | 0 | remover |
| Delete/BulkDelete/LogoutConfirmDialog | `src/components/ui/confirm-dialog.tsx:251`, :278, :307 | 0 | 0 | remover |

São **3 famílias de confirmação** em uso (37 + 26 + 11 usos) com API e aparência diferentes.

### 1.4 Tabela — dono: `Table` + `StandardTableCard` como moldura
- **Dono** `src/components/ui/table.tsx:4` (145 | 170). Moldura com paginação e carregamento: `src/components/shared/StandardTableCard.tsx:27` (5 usos).
- Sem uso: `DataTable` `src/components/ui/data-table.tsx:47`, `DataGrid` `src/components/ui/data-grid.tsx:58`.
- `<table>` cru: 36 em 33 arquivos (33 em 30 fora de `ui/`), inclusive em telas centrais: `src/pages/ContasPagar/components/List.tsx:239`, `src/pages/Compras.tsx:225`, `src/components/demonstrativos/DREStatement.tsx:172`, `src/components/demonstrativos/BalancoPatrimonial.tsx:300`, `src/components/demonstrativos/FluxoCaixaContabil.tsx:318`.

### 1.5 Cartão de KPI — dono: `motion/StatCard` (depois de ganhar padding)
38 implementações de cartão único. Colunas "caixa" = padding/raio dos dois primeiros elementos; "valor" = classes do número.

| Nome | Definição | Imp. | JSX | Caixa | Valor |
|---|---|---|---|---|---|
| StatCard | `src/components/motion/StatCard.tsx:23` | 6 | 17 | `Card[]>div[]` | `{cn(mt-1 block truncate text-2xl font-extrabold text-t0, valueClassNam` |
| MiniKPICard | `src/components/dashboard/SecondaryKPICards.tsx:39` | 0 | 9 | `motion.div[]>div[p-4 rounded-xl]` | `{cn( text-xl font-black tabular-nums tracking-tighter transition-all d` |
| ResumoBox | `src/components/contabilidade/PreValidacaoSpedPanel.tsx:260` | 0 | 8 | `div[rounded-2xl p-5]>div[]` | `{cn( font-black text-lg tracking-tighter tabular-nums, highlight ? tex` |
| KpiCard | `src/components/contabilidade/sped-ecf-wizard/wizard-atoms.tsx:120` | 2 | 6 | `div[rounded-xl p-4]` | `text-2xl font-display font-semibold tracking-tight mt-1 tabular-nums` |
| Kpi | `src/pages/admin/AdminBarramento.tsx:32` | 0 | 6 | `Card[]>CardContent[pt-6]` | `{`text-2xl font-semibold ${alerta ? text-destructive : }`}` |
| KpiCard | `src/pages/tributario/SefazObservabilidade.tsx:257` | 0 | 6 | `Card[]>CardContent[p-4]` | `{`text-2xl font-bold mt-1 ${toneClass}`}` |
| KPI | `src/components/admin/sso/SSOMetricsPanel.tsx:257` | 0 | 5 | `Card[]>CardContent[p-4]` | `text-2xl font-bold` |
| KpiSlo | `src/components/admin/SLOPanel.tsx:235` | 0 | 4 | `Card[]>div[rounded-lg]` | `text-2xl font-bold` |
| Kpi | `src/components/admin/telemetry/SlowQueryAlertsPanel.tsx:194` | 0 | 4 | `div[rounded-md p-3]` | `{`text-xl font-semibold ${destaque ? text-destructive : }`}` |
| Indicador | `src/components/asaas/AsaasEstatisticasCards.tsx:112` | 0 | 4 | `div[rounded-lg p-3]>div[]` | `text-2xl font-bold mt-1` |
| FuturisticMetricCard | `src/components/bi/FuturisticDashboard.tsx:52` | 0 | 4 | `div[p-6]>div[p-4]` | `text-3xl font-bold tracking-tight text-foreground mb-4` |
| KpiBox | `src/components/compliance/verificar-integridade/KpiBox.tsx:10` | 1 | 4 | `div[rounded-md p-3]>div[]` | `mt-1 text-2xl font-semibold tabular-nums` |
| KPI | `src/components/contabilidade/AuditoriaCFCKpis.tsx:7` | 1 | 4 | `motion.div[rounded-[1.5rem] p-5]>div[]` | `{cn( font-mono font-black text-2xl tracking-tighter tabular-nums, tone` |
| StatCard | `src/components/contabilidade/AuditoriaLancamentosPanel.tsx:232` | 0 | 4 | `motion.div[rounded-2xl p-4]` | `text-3xl font-black tracking-tighter tabular-nums` |
| ResumoCard | `src/components/contabilidade/SpedEcdPreviewDialog.tsx:270` | 0 | 4 | `div[rounded-md p-3]` | `{cn(text-2xl font-bold, toneClass)}` |
| StatCard | `src/components/contabilidade/StatCard.tsx:5` | 1 | 4 | `motion.div[rounded-[2.5rem] p-8]>div[p-6]` | `text-4xl font-black tracking-tighter tabular-nums` |
| HeroKPICard | `src/components/dashboard/HeroKPICards.tsx:35` | 1 | 4 | `Card[]>div[rounded-full]` | `{cn( text-foreground font-black tabular-nums tracking-tighter leading-` |
| StatCard | `src/components/design-system-debug/StatCard.tsx:5` | 1 | 4 | `Card[rounded-3xl]>CardContent[p-6]` | `text-2xl font-black text-foreground` |
| KPICard | `src/components/pix-hub/PixDashboardRealtime.tsx:252` | 0 | 4 | `Card[]>CardContent[pt-4 pb-4]` | `{cn(text-lg font-bold tabular-nums, c.value)}` |
| KPICard | `src/components/tesouraria/ConsolidacaoMultiCNPJ.tsx:250` | 0 | 4 | `Card[]>CardContent[pt-4 pb-4]` | `{cn( text-lg font-bold tabular-nums, positive ? text-foreground : text` |
| KpiCard | `src/pages/AdminSystemHealth.tsx:270` | 0 | 4 | `Card[]>div[rounded-lg]` | `text-2xl font-bold` |
| KpiCard | `src/pages/Financeiro.tsx:353` | 0 | 4 | `Card[]>CardContent[p-5]` | `text-2xl font-black font-display mt-1 tabular-nums tracking-tighter` |
| SummaryCard | `src/pages/admin/shared-filters-admin/SummaryCard.tsx:3` | 1 | 4 | `Card[]>CardContent[p-4]` | `{`text-2xl font-bold mt-1 ${ tone === warning && value > 0 ? text-warn` |
| StatCard | `src/pages/configuracoes/HistoricoNotificacoes.tsx:360` | 0 | 4 | `Card[]>CardContent[p-4]` | `{text-2xl font-bold + (accent ?? )}` |
| Metric | `src/pages/tributario/AuditoriaOverlay.tsx:340` | 0 | 4 | `div[rounded-lg p-4]` | `{`text-2xl font-semibold ${cor}`}` |
| KpiCard | `src/pages/tributario/DashboardTributario.tsx:374` | 0 | 4 | `Card[]>div[rounded-lg]` | `text-2xl font-black tracking-tight` |
| KpiCard | `src/pages/tributario/KpiCard.tsx:3` | 1 | 4 | `Card[]>CardContent[p-4]` | `{`mt-1 text-2xl font-semibold ${valueClass}`}` |
| Kpi | `src/components/admin/telemetry/ValidacoesIpGeoPanel.tsx:119` | 0 | 3 | `div[rounded-md p-3]>div[]` | `text-xl font-semibold` |
| ProblemKPI | `src/components/contabilidade/AuditoriaCFCKpis.tsx:54` | 1 | 3 | `motion.div[rounded-[1.5rem] p-6]>div[p-3.5 rounded-2xl]` | `{cn( font-mono font-black text-2xl tracking-tighter tabular-nums, ok &` |
| KpiChip | `src/components/contabilidade/SpedEcdWizardBits.tsx:87` | 1 | 3 | `div[rounded-xl p-3]>div[rounded-lg]` | `text-xl font-display font-semibold leading-none mt-0.5` |
| KpiChip | `src/components/contabilidade/sped-ecf-wizard/wizard-atoms.tsx:83` | 1 | 3 | `div[rounded-xl p-3]>div[rounded-lg]` | `text-xl font-display font-semibold leading-none mt-0.5` |
| Metrica | `src/components/tributario/dashboard/SaudeCatalogosBadge.tsx:147` | 0 | 3 | `div[rounded-lg p-2]` | `-` |
| KpiCard | `src/components/contabilidade/SpedEcdWizardBits.tsx:124` | 1 | 2 | `div[rounded-xl p-4]` | `text-2xl font-display font-semibold tracking-tight mt-1 tabular-nums` |
| AlertaKPICard | `src/components/alertas/AlertaComponents.tsx:33` | 1 | 1 | `motion.div[]>div[rounded-xl p-4]` | `text-3xl font-bold font-display` |
| IndicadorCard | `src/components/contabilidade/indices/IndicadorCard.tsx:30` | 1 | 1 | `Card[rounded-2xl]>CardContent[p-5]` | `{cn( text-2xl font-black tracking-tight, indicador.valor === null && t` |
| KpiChip | `src/components/contabilidade/sped-ecd-atoms.tsx:71` | 0 | 0 | `div[rounded-xl p-3]>div[rounded-lg]` | `text-xl font-display font-semibold leading-none mt-0.5` |
| KpiCard | `src/components/contabilidade/sped-ecd-atoms.tsx:108` | 0 | 0 | `div[rounded-xl p-4]` | `text-2xl font-display font-semibold tracking-tight mt-1 tabular-nums` |
| StatsCard | `src/components/ui/card.tsx:361` | 0 | 0 | `InteractiveCard[p-6]>div[]` | `text-3xl font-bold` |

Nomes repetidos: `KpiCard` 8 definições, `StatCard` 5, `KPICard` 2, `KPI` 2, `Kpi` 3, `KpiChip` 3.

48 componentes de **grupo** repetem a marcação do cartão em vez de usar um cartão (lista por nome; há mistura com resumos): `src/components/admin/telemetry/PerformanceMetrics.tsx:7` PerformanceMetrics · `src/components/admin/telemetry/TelemetriaStatsCards.tsx:12` TelemetriaStatsCards · `src/components/analytics/InadimplenciaKpis.tsx:14` InadimplenciaKpis · `src/components/audit/jit/SSOJitEventsKPIs.tsx:9` SSOJitEventsKPIs · `src/components/bi/BIKpis.tsx:42` BIMainKpis · `src/components/bi/BIKpis.tsx:144` BISecondaryKpis · `src/components/bitrix/BitrixKpis.tsx:23` BitrixKpiCards · `src/components/cobranca/CobrancaKpis.tsx:21` CobrancaKpis · `src/components/cobranca/MetricasPorCanal.tsx:21` MetricasPorCanal · `src/components/cobranca/previsao/PrevisaoKPIs.tsx:12` PrevisaoKPIs · `src/components/compliance/ComplianceKpis.tsx:6` ComplianceKpis · `src/components/contabilidade/contabilizacao-automatica/StatsCards.tsx:9` StatsCards · `src/components/contabilidade/elisao/ElisaoStatCards.tsx:23` ElisaoStatCards · `src/components/contabilidade/sped-contabil/SpedKpiCards.tsx:10` SpedKpiCards · `src/components/contabilidade/sped-ecf-historico/AlertasResumo.tsx:20` AlertasResumo · `src/components/contabilidade/validacoes-pre-sped/StatsHeader.tsx:14` StatsHeader · `src/components/contas-bancarias/ContasBancariasKPIs.tsx:24` ContasBancariasKPIs · `src/components/contas-pagar/ContasPagarKPIs.tsx:18` ContasPagarKPIs · `src/components/contas-receber/ContasReceberKPIs.tsx:42` ContasReceberKPIs · `src/components/dashboard/HeroKPICards.tsx:176` HeroKPIGrid · `src/components/dashboard/SecondaryKPICards.tsx:108` SecondaryKPICards · `src/components/dashboard-empresa/EmpresaKpis.tsx:37` EmpresaKpiCards · `src/components/dashboard-receber/ReceberKpis.tsx:55` ReceberKpisCards · `src/components/demonstrativos/FluxoCaixaContabilCardsResumo.tsx:23` FluxoCaixaContabilCardsResumo · `src/components/empresas/EmpresaHeroKPI.tsx:16` EmpresaHeroKPI · `src/components/fluxo-caixa/FluxoCaixaKPIs.tsx:38` FluxoCaixaKPIs · `src/components/fluxo-caixa/IndicadorCobertura.tsx:14` IndicadorCobertura · `src/components/fluxo-caixa/ResumosCenarios.tsx:30` ResumosCenarios · `src/components/fornecedores/FornecedoresKPIs.tsx:10` FornecedoresKPIs · `src/components/insights-ia/InsightsIAKpis.tsx:8` InsightsIAKpis · `src/components/nfe/sefaz-analytics/SefazAnalyticsKPIs.tsx:30` SefazAnalyticsKPIs · `src/components/nfe/sefaz-monitor/SefazMetricsCards.tsx:41` SefazMetricsCards · `src/components/orcamento/OrcamentoKPIs.tsx:15` OrcamentoKPIs · `src/components/reforma-tributaria/ApuracaoMensalKPICards.tsx:12` ApuracaoMensalKPICards · `src/components/reforma-tributaria/HeroKPIs.tsx:75` HeroKPIs · `src/components/reforma-tributaria/IncentivosFiscaisPanelCardsResumo.tsx:15` IncentivosFiscaisPanelCardsResumo · `src/components/reforma-tributaria/irpj-csll/IRPJCSLLResumoCards.tsx:13` IRPJCSLLResumoCards · `src/components/reforma-tributaria/per-dcomp/PerDcompStats.tsx:13` PerDcompStats · `src/components/reforma-tributaria/retencoes/ResumoPorTipoGrid.tsx:31` ResumoPorTipoGrid · `src/components/relatorios/RelatoriosKpis.tsx:38` RelatoriosKpiCards · `src/components/relatorios/relatorio-views/ContasViews.tsx:14` ContasResumo · `src/components/tributario/dashboard/AlertasAtivosResumo.tsx:17` AlertasAtivosResumo · `src/components/tributario/monofasico/ResumoCards.tsx:13` ResumoCards · `src/pages/Asaas.parts.tsx:85` AsaasKpis · `src/pages/admin/AuditSsoProfileSync.parts.tsx:32` StatsCards · `src/pages/bloqueios-duplicidade/StatsCards.tsx:14` StatsCards · `src/pages/clientes/ClientesKPIs.tsx:18` ClientesKPIs · `src/pages/tributario/oportunidades-elisao/KpisCards.tsx:11` KpisCards.

### 1.6 Paginação — dono: `TablePagination`
`src/components/ui/table-pagination.tsx:21` (5 | 5) · `PaginationControls` `src/components/bling/BlingShared.tsx:5` (5 | 5, só anterior/próxima) · `src/components/ui/pagination.tsx:22`, :170, :205 (0).

### 1.7 Estado vazio — dono: `ui/empty-state`
- **Dono** `src/components/ui/empty-state.tsx:125` (18 | 31). Homônimo com outra API: `src/components/ui/micro-interactions.tsx:220` (7 | 7).
- Locais: `Vazio` em ReguaStatusPanel (6), `EmptyOk` `src/components/contabilidade/AuditoriaCFCKpis.tsx:181` (4), `EmptyStateTributario` `src/components/reforma-tributaria/EmptyStateTributario.tsx:135`, `AlertaEmptyState` `src/components/alertas/AlertaComponents.tsx:249`. Sem uso: `EmptyTableState` `src/components/ui/empty-state.tsx:392`, `NoDataState` :419, `NoResults` :362.
- Texto solto "Nenhum/Nenhuma/Sem…": **373 ocorrências em 300 arquivos, 122 conjuntos de classes diferentes** (heurística: elemento cujo texto próprio começa assim).

### 1.8 Cabeçalho de página — dono: `PageHeader`
`src/components/layout/PageHeader.tsx:30` (47 | 47) contra 84 `<h1>` manuais em 81 arquivos, fora o do próprio PageHeader. Cabeçalhos dedicados: `src/components/fluxo-caixa/FluxoCaixaHeader.tsx:39`, `src/pages/Asaas.parts.tsx:43`, `src/components/dashboard/DashboardFiltersHeader.tsx:47`, além de BoletosHeader e ConciliacaoPageHeader.

### 1.9 Barra de filtros — dono: `StandardFilterSection`
`src/components/shared/StandardFilterSection.tsx` (5 usos) · `AdvancedFiltersPopover` `src/components/ui/advanced-filters.tsx:48` (2) · cerca de 20 barras de 1 uso cada. Nome repetido: `FiltersBar` em 3 lugares (audit-diff, razao-diario, `src/pages/bloqueios-duplicidade/FiltersBar.tsx:17`); `ContasPagarFilters` em 2 (components/contas-pagar e `src/pages/ContasPagar/components/Filters.tsx:34`).

### 1.10 Selo de status — dono: `Badge` + um mapa único de status
- **Dono** `src/components/ui/badge.tsx:15` (517 | 1.116). `StatusBadge` existe duas vezes sem uso: `src/components/ui/badge.tsx:127` e `src/components/ui/status-badge.tsx:132`.
- O mapa pago/pendente/vencido é recopiado e já divergiu no ícone: "parcial" usa TrendingUp em `src/components/contas-pagar/ContasPagarTableRow.helpers.ts:15` e CheckCircle2 em `src/components/contas-receber/row/rowConfig.ts:17`; "cancelado" usa Trash2 ali, X em `src/components/contas-receber/ContaReceberDetailDrawer.tsx:50` e AlertCircle em `src/pages/Boletos.helpers.ts:16`. Também na forma de `getStatusBadge`/`getStatusColor` locais (ex.: `src/pages/Compras.tsx:87`, `src/components/clientes/ClienteDetailDialog.tsx:44`, `src/components/fornecedores/FornecedorDetailDialog.tsx:36`).
- `CategorizacaoIABadge` duplicado em contas-pagar e contas-receber.

### 1.11 Filtro de data — sem dono claro
`QuickDateFilters` `src/components/ui/quick-date-filters.tsx:93` (3) · `Calendar` `src/components/ui/calendar.tsx:10` em 10 arquivos (15 usos) · `<Input type="date|month">` nativo: 86 linhas em 54 arquivos (`rg -n 'type="(date|month)"' src --glob '*.tsx' --glob '!**/__tests__/**'`). Dois seletores de data com aparência diferente no sistema.

### 1.12 Menu — donos: `DropdownMenu` (ações) e `Select` (escolha)
`src/components/ui/dropdown-menu.tsx:7` (45 | 51) · `src/components/ui/select.tsx` (211 | 397). Sem uso: `src/components/ui/dropdown.tsx:28`, `context-menu.tsx`, `navigation-menu.tsx`.

### 1.13 Outros
`Skeleton` `src/components/ui/skeleton.tsx:12` (176 | 359) com 8 modelos prontos sem uso; `LoadingSkeleton` em 2 lugares (`src/components/bling/BlingShared.tsx:47`, `src/components/ui/loading-skeleton.tsx:21`). `InfoTooltip` em 2 lugares, ambos sem uso (`src/components/ui/tooltip.tsx:93`, `src/components/ui/info-tooltip.tsx:53`).

## 2. Medidas e incoerências dos componentes base

Raios: `vela-sm` 9, `vela-md` 13, `vela-lg` 18, `vela-xl` 20 (`src/index.css:70-73`); `rounded-sm/md/lg` = 8/10/12; `rounded-xl` = 12.

| Componente | Altura | Padding | Raio | Fonte | Linha |
|---|---|---|---|---|---|
| Button default | 40 | 16 lat. | 13 | 14/600 | `src/components/ui/button.variants.ts:23` |
| Button sm | 36 | 12 | 9 | 14/600 | :24 |
| Button lg | 44 | 32 | 18 | 14/600 | :25 |
| Button xl | 48 | 40 | 20 | 16/600 | :26 |
| Button icon / icon-sm / icon-lg | 40 / 32 / 48 | 0 | — | — | :27-29 |
| Input sm / md / lg | 36 / **48** / 56 | 12 / 16 / 24 | 12 | 12 / 14 / 16 | `src/components/ui/input.tsx:27-29` |
| SelectTrigger | **40** | 12 | 10 | 14 | `src/components/ui/select.tsx:20` |
| TabsList | 40 | — | por variante | 14 | `src/components/ui/tabs.tsx:30` |
| Badge | auto | 10 x 2 | 9 | **10**/700 maiúsculas | `src/components/ui/badge.variants.ts:4` |
| Card | — | 0 | 12 | — | `src/components/ui/card.tsx:14` |
| CardHeader | — | 24 | — | título 20/600 | :26, :35 |
| CardContent | — | 24, **topo 0** | — | — | :58 |
| CardFooter | — | 16 no celular, 24 acima | — | — | :67 |
| Table (moldura) | — | — | **24** | 14 | `src/components/ui/table.tsx:6` |
| TableHead / TableCell | 56 / auto | 24 lat. / **24 em todos os lados** | — | 14 | :78, :94 |
| DialogContent | máx. 90vh | 24 celular / **40** acima | **40** | título 24/900 | `src/components/ui/dialog.tsx:44-46`, :104 |
| AlertDialog | — | 24 | 12 | — | `src/components/ui/alert-dialog.tsx:28` |
| ConfirmDialog / ConfirmationDialog | — | 24 | 12 | — | `src/components/ui/confirm-dialog.tsx:180`, `src/components/ui/confirmation-dialog.tsx:151` |
| Sheet | — | 24 | 12 (topo/base) | — | `src/components/ui/sheet.tsx:87` |
| PageHeader | caixa do ícone 48 | — | ações 32 | h1 16/400 (defeito), subtítulo 20 itálico | `src/components/layout/PageHeader.tsx:65-100` |
| StandardFilterSection | busca **64** | 24 / 32 | **40** (busca 24, barra interna 32) | rótulo 10 | `src/components/shared/StandardFilterSection.tsx:27-51` |
| StatCard (motion) | ícone 44 | **0** | 12, ícone 13 | rótulo 12, valor 24/800 | `src/components/motion/StatCard.tsx:37-70` |
| advanced-filters | campos 36 | — | — | 12, selos 10 | `src/components/ui/advanced-filters.tsx:174` |
| table-pagination | 40 | 24 x 24 | 40 embaixo | — | `src/components/ui/table-pagination.tsx:34` |

**Incoerências**
1. **CardContent tem padding, mas sem topo** (`p-6 pt-0`, `src/components/ui/card.tsx:58`): depende de haver CardHeader. 6 casos deixam o conteúdo colado no topo, ex.: `src/components/dashboard/AlertasOrcamento.tsx:27`, `src/components/reforma-tributaria/CalculoIvaPanel.tsx:116` e `:128` (os 3 com `p-12` no Card são inofensivos: `src/components/contabilidade/BalanceteTab.tsx:97`, `IndicesTab.tsx:95`, `LivroRazaoTab.tsx:136`).
2. **A base é contornada em massa**, sinal de que o padrão não serve: CardContent troca o padding em 453 de 1.137 usos (45 variações; `p-4` 127, `pt-6` 94); CardTitle troca o tamanho em 493 de 751 (`text-base` 180, `text-sm` 119, `text-lg` 108); Button troca a altura em 361 de 1.591 (`h-7` 110, `h-8` 82); SelectTrigger em 74 de 397; Input em 98 de 696; Card troca o raio em 93 de 1.191 (40px em 52).
3. **Botão com 4 raios** conforme o tamanho (9/13/18/20) e `hover:text-0` fantasma na variante `outline`, a segunda mais usada (615) — `src/components/ui/button.variants.ts:12`.
4. **Moldura dupla**: Table (raio 24, borda e sombra próprias) dentro de Card (raio 12). Visto em `usuarios` 1366.
5. **Linha de tabela alta**: célula com 24px em cima e embaixo; cerca de 95px por linha em `/usuarios` (visto).
6. **Diálogo e confirmação não parecem do mesmo sistema**: raio 40 contra 12; fundo escuro 80%, 60% ou 50% conforme o componente (`dialog.tsx:22`, `sheet.tsx:27`, `confirmation-dialog.tsx:142`).
7. **Botão fechar do diálogo com 16px de alvo** a partir de 640px (`sm:p-0`, `src/components/ui/dialog.tsx:63`); remover filtro tem ícone de 10px (`src/components/ui/advanced-filters.tsx:332`). NÃO VERIFICADO VISUALMENTE.
8. **Larguras de diálogo ignoradas**, detalhe: dos 104 sem prefixo, `max-w-2xl` 38 (coincide), `lg` 19, `3xl` 19, `4xl` 12, `md` 8, `sm` 4, `xl` 3, `5xl` 1. Conferido com twMerge (mantém as duas classes) e com a ordem no CSS gerado (`.sm\:max-w-2xl` vem depois). Exemplos: `src/components/clientes/ClienteDetailDialog.tsx:85`, `src/components/admin/sso/SSOWizardDialog.tsx:158`, `src/components/usuarios/ConviteUsuarioDialog.tsx:82`, `src/components/auth/WebAuthnManager.tsx:221`.

## 3. Título de cada página

**48 rotas com PageHeader, 84 com h1 manual, 3 sem h1** (135 rotas em `src/App.tsx`). Tamanhos dos h1 manuais: 30px/700 em 27 rotas, 24px/700 em 23, `text-display-md` (30→36) em 8, 24→30 em 7, 24/600 em 4; o restante são 12 combinações de 1 ou 2 rotas, até 96px em `/demonstrativos`.

`/admin/sre` empilha 4 h1, porque embute páginas inteiras (`src/pages/admin/SRECommandCenter.tsx:112`, `src/pages/AdminSystemHealth.tsx:140`, `src/pages/AdminEdgeHealth.tsx:105`, `src/pages/AdminTelemetria.tsx:276`). "(sem ações)" = o PageHeader desenha a caixa vazia. Coluna "medido" = tamanho/peso reais a 1366, quando disponível.

| Rota | Tipo | Título | Classes do h1 | Onde | Medido |
|---|---|---|---|---|---|
| `/auth` | h1 manual | Promo Finance | `text-3xl font-bold gradient-text` | `src/components/auth/AuthBackground.tsx:205` |  |
| `/auth/corporate` | sem h1 | — | — | `src/pages/auth/CorporateOnboarding.tsx:22` |  |
| `/reset-password` | sem h1 | — | — | `src/pages/ResetPassword.tsx:45` |  |
| `/contador/:token` | h1 manual | Painel do Contador | `text-2xl font-bold` | `src/pages/ContadorReadonly.tsx:82` | 24px/700 |
| `/status` | h1 manual | Status do Sistema | `text-5xl font-black tracking-tight` | `src/pages/StatusPage.tsx:126` | 48px/900 |
| `/design-system-debug` | h1 manual | PIXEL PERFECT VALIDATION | `text-5xl md:text-7xl font-black tracking-tighter leading-none` | `src/components/design-system-debug/DesignSystemAudit.tsx:168` |  |
| `/__especimes` | h1 manual | Espécimes Vela-dark | `text-2xl font-black tracking-tight text-t0` | `src/pages/dev/Especimes.tsx:214` |  |
| `/theme-diagnostics` | h1 manual | Diagnóstico de Tema | `text-3xl font-bold tracking-tight` | `src/pages/ThemeDiagnostics.tsx:123` |  |
| `*` | h1 manual | Página não encontrada | `text-2xl font-bold mb-2` | `src/pages/NotFound.tsx:46` |  |
| `/configuracoes` | h1 manual | Configurações | `text-3xl font-bold tracking-tight` | `src/pages/Configuracoes.tsx:114` | 30px/700 |
| `/usuarios` | h1 manual | Gerenciamento de Usuários | `text-3xl font-bold tracking-tight` | `src/pages/Usuarios.tsx:161` | 30px/700 |
| `/audit-logs` | h1 manual | Logs de Auditoria | `text-3xl font-bold tracking-tight` | `src/pages/AuditLogsFiltros.tsx:110` | 30px/700 |
| `/seguranca` | h1 manual | Central de Segurança | `text-2xl font-bold` | `src/pages/Seguranca.tsx:58` | 24px/700 |
| `/integracoes` | h1 manual | Hub de Integrações | `text-3xl font-bold tracking-tight` | `src/pages/Integracoes.tsx:148` | 30px/700 |
| `/admin/erros-frontend` | h1 manual | Erros do Frontend | `flex items-center gap-2 text-2xl font-bold text-foreground` | `src/pages/admin/AdminErrosFrontend.tsx:79` | 24px/700 |
| `/admin/telemetria` | h1 manual | Telemetria de Queries | `text-2xl font-bold` | `src/pages/AdminTelemetria.tsx:276` | 24px/700 |
| `/admin/barramento` | h1 manual | Barramento de eventos | `flex items-center gap-2 text-2xl font-semibold` | `src/pages/admin/AdminBarramento.tsx:70` | 24px/600 |
| `/admin/edge-health` | h1 manual | Saúde das Edge Functions | `text-3xl font-bold tracking-tight` | `src/pages/AdminEdgeHealth.tsx:105` |  |
| `/admin/system-health` | h1 manual | System Health | `text-3xl font-bold tracking-tight flex items-center gap-2` | `src/pages/AdminSystemHealth.tsx:140` | 30px/700 |
| `/admin/sre` | h1 manual | SRE Command Center | `text-2xl font-semibold flex items-center gap-2` | `src/pages/admin/SRECommandCenter.tsx:112` | 24px/600 |
| `/admin/bloat-monitor` | h1 manual | Monitor de Bloat | `text-2xl font-bold flex items-center gap-2` | `src/pages/admin/AdminBloatMonitor.tsx:158` | 24px/700 |
| `/admin/sso` | PageHeader (sem ações) | SSO Empresarial | `text-display` (fantasma) | `src/pages/admin/SSOAdmin.tsx:49` | 16px/400 |
| `/admin/sso-jit-events` | h1 manual | Eventos JIT de Provisionamento SSO | `text-3xl font-bold tracking-tight` | `src/pages/admin/SSOJitEvents.tsx:175` | 30px/700 |
| `/admin/scim-audit` | h1 manual | Auditoria SCIM | `text-display-md text-foreground flex items-center gap-2` | `src/pages/admin/ScimAudit.tsx:150` | 36px/700 |
| `/audit-sso-profile-sync` | h1 manual | Auditoria de Sincronização SSO | `text-2xl font-bold flex items-center gap-2` | `src/pages/admin/AuditSsoProfileSync.tsx:128` | 24px/700 |
| `/admin/sso-events` | h1 manual | Auditoria de Sincronização SSO | `text-2xl font-bold flex items-center gap-2` | `src/pages/admin/AuditSsoProfileSync.tsx:128` | 24px/700 |
| `/admin/insights-ia` | PageHeader (sem ações) | Insights de IA | `text-display` (fantasma) | `src/pages/admin/InsightsIA.tsx:18` | 16px/400 |
| `/admin/insights-ia/anomalia/:id` | h1 manual | Drill-down de anomalia | `text-2xl font-semibold tracking-tight font-display` | `src/pages/admin/AnomaliaDetalhe.tsx:64` | 24px/600 |
| `/admin/compliance` | PageHeader (sem ações) | Compliance & Auditoria | `text-display` (fantasma) | `src/pages/admin/ComplianceAuditoria.tsx:39` | 16px/400 |
| `/admin/auditoria-ia` | h1 manual | Auditoria da IA | `text-2xl font-bold font-display` | `src/pages/admin/AuditoriaIA.tsx:136` | 24px/700 |
| `/configuracoes/filtros-salvos` | h1 manual | Filtros salvos | `text-2xl font-bold tracking-tight font-display` | `src/pages/configuracoes/FiltrosSalvos.tsx:90` | 24px/700 |
| `/configuracoes/preferencias` | h1 manual | Minhas preferências | `text-2xl font-bold tracking-tight font-display` | `src/pages/configuracoes/MinhasPreferencias.tsx:157` | 24px/700 |
| `/configuracoes/notificacoes/historico` | h1 manual | Histórico de notificações | `text-2xl font-bold` | `src/pages/configuracoes/HistoricoNotificacoes.tsx:177` | 24px/700 |
| `/configuracoes/notificacoes/sino` | h1 manual | Sino dos filtros salvos | `text-2xl font-bold tracking-tight flex items-center gap-2` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx:98` |  |
| `/admin/filtros-compartilhados` | h1 manual | Permissões de filtros compartilhados | `text-2xl font-bold tracking-tight font-display` | `src/pages/admin/SharedFiltersAdmin.tsx:111` | 24px/700 |
| `/admin/api` | PageHeader | API & Integrações | `text-display` (fantasma) | `src/pages/admin/ApiManagement.tsx:97` | 16px/400 |
| `/admin/campos-customizados` | PageHeader | Campos Customizados | `text-display` (fantasma) | `src/pages/admin/CustomFieldsAdmin.tsx:134` | 16px/400 |
| `/admin/alcada-pagamento` | PageHeader | Alçada de Pagamento a Fornecedor | `text-display` (fantasma) | `src/pages/admin/AlcadaPagamentoAdmin.tsx:70` |  |
| `/` | h1 manual | {greeting.text},{' '} {displayName} | `text-3xl sm:text-4xl font-black tracking-tight text-foreground font-heading leading-tight` | `src/components/dashboard/DashboardFiltersHeader.tsx:81` |  |
| `/dashboard` | h1 manual | {greeting.text},{' '} {displayName} | `text-3xl sm:text-4xl font-black tracking-tight text-foreground font-heading leading-tight` | `src/components/dashboard/DashboardFiltersHeader.tsx:81` |  |
| `/dashboard-empresa` | h1 manual | Dashboard por Empresa | `text-display-md text-foreground` | `src/pages/DashboardEmpresa.tsx:291` | 36px/700 |
| `/bi` | h1 manual | Business Intelligence {empresaId !== 'todas' &&  | `{cn( 'text-3xl font-bold tracking-tight flex items-center gap-3', futuristicMode ? 'text-foreground drop-shadow-[0_0_10px_rgba(var(--primary),0.5)]' : 'bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent' )}` | `src/pages/BIFuturistaConteudo.tsx:111` |  |
| `/relatorios` | h1 manual | Relatórios & BI | `text-4xl font-black tracking-tight text-foreground mb-2` | `src/pages/Relatorios.tsx:239` |  |
| `/expert` | h1 manual | EXPERT IA | `text-2xl font-bold tracking-tight flex items-center gap-2` | `src/pages/Expert.tsx:296` |  |
| `/bitrix24` | h1 manual | Bitrix24 CRM | `text-3xl font-bold tracking-tight` | `src/pages/Bitrix24.tsx:120` | 30px/700 |
| `/dashboard-receber` | h1 manual | Dashboard de Recebíveis | `text-3xl font-bold tracking-tight` | `src/pages/DashboardReceber.tsx:281` |  |
| `/centro-custos` | h1 manual | Centro de Custos | `text-display-md text-foreground` | `src/pages/CentroCustosArvore.tsx:150` |  |
| `/demonstrativos` | h1 manual | Demonstrativos{' '} Contábeis | `text-6xl font-black tracking-tighter md:text-7xl lg:text-8xl leading-none` | `src/pages/Demonstrativos.tsx:153` |  |
| `/contabilidade` | h1 manual | Contabilidade & SPED | `text-3xl font-bold tracking-tight flex items-center gap-2` | `src/pages/Contabilidade.tsx:139` |  |
| `/configuracoes/privacidade` | h1 manual | Centro de Privacidade | `text-3xl font-bold tracking-tight` | `src/pages/CentroPrivacidadeLGPD.tsx:84` |  |
| `/contas-pagar` | PageHeader | Contas a Pagar | `text-display` (fantasma) | `src/pages/ContasPagar.tsx:140` |  |
| `/contas-receber` | PageHeader | Contas a Receber | `text-display` (fantasma) | `src/pages/ContasReceberConteudo.tsx:104` |  |
| `/fluxo-caixa` | h1 manual | Fluxo de Caixa | `text-display-md text-foreground` | `src/components/fluxo-caixa/FluxoCaixaHeader.tsx:53` |  |
| `/conciliacao` | h1 manual | Conciliação Bancária | `text-display-md text-foreground` | `src/pages/ConciliacaoPageHeader.tsx:47` |  |
| `/cobrancas` | h1 manual | Cobrança e{' '} Inadimplência | `text-4xl sm:text-5xl font-black tracking-tight text-foreground flex items-center gap-3` | `src/pages/Cobrancas.tsx:155` |  |
| `/boletos` | h1 manual | Gestão de Boletos | `text-display-md text-foreground` | `src/pages/BoletosHeader.tsx:101` |  |
| `/clientes` | PageHeader | Gestão de Clientes | `text-display` (fantasma) | `src/pages/Clientes.tsx:209` |  |
| `/fornecedores` | PageHeader | Fornecedores | `text-display` (fantasma) | `src/pages/Fornecedores.tsx:193` |  |
| `/contas-bancarias` | h1 manual | Gestão de Contas Bancárias | `text-3xl font-bold tracking-tight` | `src/pages/ContasBancarias.tsx:130` |  |
| `/aprovacoes` | h1 manual | Aprovações | `text-3xl font-bold tracking-tight` | `src/pages/Aprovacoes.tsx:40` |  |
| `/financeiro` | h1 manual | Visão Geral Financeira | `text-display-md text-foreground` | `src/pages/Financeiro.tsx:151` |  |
| `/pagamentos-recorrentes` | h1 manual | Pagamentos Recorrentes | `text-lg sm:text-2xl md:text-3xl font-bold flex items-center gap-2 sm:gap-3` | `src/pages/PagamentosRecorrentes.tsx:42` |  |
| `/asaas` | h1 manual | Asaas Pagamentos | `text-2xl font-bold text-foreground` | `src/pages/Asaas.parts.tsx:61` |  |
| `/bling` | h1 manual | Bling ERP | `text-2xl font-bold tracking-tight` | `src/pages/Bling.tsx:54` |  |
| `/tesouraria` | h1 manual | Tesouraria Multi-CNPJ | `text-2xl md:text-3xl font-bold text-foreground` | `src/pages/Tesouraria.tsx:20` |  |
| `/metas` | PageHeader (sem ações) | Metas Financeiras | `text-display` (fantasma) | `src/pages/MetasFinanceiras.tsx:11` |  |
| `/clientes/portal-tokens` | PageHeader (sem ações) | Portal de Tokens | `text-display` (fantasma) | `src/pages/clientes/PortalTokens.tsx:26` |  |
| `/clientes/scoring` | PageHeader (sem ações) | Scoring & Risco | `text-display` (fantasma) | `src/pages/clientes/ScoringClientes.tsx:11` |  |
| `/clientes/analise-credito` | PageHeader (sem ações) | Análise de Crédito — 1ª Venda | `text-display` (fantasma) | `src/pages/clientes/AnaliseCredito.tsx:11` |  |
| `/compras` | h1 manual | Gestão de{' '} Compras | `text-5xl font-black tracking-tighter md:text-6xl` | `src/pages/Compras.tsx:134` |  |
| `/notas-fiscais` | h1 manual | Notas Fiscais Eletrônicas | `text-3xl font-bold tracking-tight` | `src/pages/NotasFiscais.tsx:121` |  |
| `/contas-pagar/bloqueios` | PageHeader | Cofre de Integridade | `text-display` (fantasma) | `src/pages/BloqueiosDuplicidade.tsx:69` |  |
| `/empresas` | h1 manual | Empresas | `text-2xl font-bold font-display text-foreground` | `src/pages/Empresas.tsx:167` |  |
| `/alertas` | h1 manual | Central de Alertas | `text-2xl sm:text-3xl font-display font-bold tracking-tight` | `src/pages/Alertas.tsx:179` |  |
| `/organizacoes` | PageHeader (sem ações) | Organizações | `text-display` (fantasma) | `src/pages/organizacoes/Organizacoes.tsx:105` |  |
| `/convite/:token` | sem h1 | — | — | `src/pages/organizacoes/AceitarConvite.tsx:17` |  |
| `/vendedores` | h1 manual | Vendedores | `text-display-md text-foreground` | `src/pages/Vendedores.tsx:104` |  |
| `/meu-perfil` | h1 manual | Meu Perfil | `text-3xl font-bold tracking-tight` | `src/pages/MeuPerfil.tsx:109` |  |
| `/contratos` | h1 manual | Contratos | `text-3xl font-bold tracking-tight` | `src/pages/Contratos.tsx:7` |  |
| `/simulador-antecipacao` | h1 manual | Simulador de{' '} Antecipação | `text-5xl font-black tracking-tighter md:text-6xl lg:text-7xl` | `src/pages/SimuladorAntecipacao.tsx:42` |  |
| `/assinatura-digital` | h1 manual | Assinatura Digital | `text-3xl font-bold tracking-tight` | `src/pages/AssinaturaDigital.tsx:7` |  |
| `/comprovante-ocr` | h1 manual | Leitura de Comprovantes (OCR) | `text-3xl font-bold tracking-tight` | `src/pages/ComprovanteOCR.tsx:7` |  |
| `/movimentacoes` | h1 manual | Movimentações Financeiras | `text-3xl font-bold tracking-tight` | `src/pages/Movimentacoes.tsx:240` |  |
| `/pix-hub` | h1 manual | Central PIX | `text-2xl md:text-3xl font-bold text-foreground flex items-center gap-3` | `src/pages/PixHub.tsx:23` |  |
| `/orcamento-evento` | h1 manual | Orçamento vs Realizado | `text-2xl font-bold text-foreground flex items-center gap-2` | `src/pages/OrcamentoEvento.tsx:172` |  |
| `/benchmarking` | h1 manual | Benchmarking Setorial | `text-2xl font-bold text-foreground flex items-center gap-2` | `src/pages/BenchmarkingSetorial.tsx:123` |  |
| `/inteligencia` | h1 manual | Inteligência Operacional 360° | `text-3xl font-bold tracking-tight` | `src/pages/InteligenciaOperacional.tsx:52` |  |
| `/orcamentos` | PageHeader | Gestão de Orçamentos | `text-display` (fantasma) | `src/pages/Orcamentos.tsx:111` |  |
| `/categorias` | PageHeader | Categorias Financeiras | `text-display` (fantasma) | `src/pages/Categorias.tsx:41` |  |
| `/style-guide` | h1 manual | Guia de Estilo Corporativo | `text-5xl font-black tracking-tighter` | `src/pages/StyleGuide.tsx:66` |  |
| `/reforma-tributaria` | h1 manual | Reforma Tributária | `text-xl sm:text-2xl md:text-3xl font-bold tracking-tight truncate` | `src/components/reforma-tributaria/DashboardReformaTributariaHeaderWithGlobalEmpresa.tsx:57` |  |
| `/reforma-tributaria/:tab` | h1 manual | Reforma Tributária | `text-xl sm:text-2xl md:text-3xl font-bold tracking-tight truncate` | `src/components/reforma-tributaria/DashboardReformaTributariaHeaderWithGlobalEmpresa.tsx:57` |  |
| `/tributario/projecao-reforma` | h1 manual | Projeção Reforma Tributária 2026-2033 | `text-3xl font-bold flex items-center gap-3` | `src/pages/tributario/ProjecaoReforma.tsx:83` |  |
| `/tributario/split-payment` | PageHeader (sem ações) | Split Payment | `text-display` (fantasma) | `src/pages/tributario/SplitPayment.tsx:11` |  |
| `/tributario/calculo-iva` | PageHeader (sem ações) | Calculadora de IVA | `text-display` (fantasma) | `src/pages/tributario/CalculoIva.tsx:11` |  |
| `/tributario/cashback` | PageHeader (sem ações) | Simulador de Cashback | `text-display` (fantasma) | `src/pages/tributario/CashbackSimulador.tsx:11` |  |
| `/tributario/consulta-rapida` | PageHeader (sem ações) | Consulta Rápida Fiscal | `text-display` (fantasma) | `src/pages/tributario/ConsultaRapidaFiscal.tsx:17` |  |
| `/tributario/simulacao-regimes` | h1 manual | Simulação de Regimes Tributários | `text-2xl md:text-3xl font-bold` | `src/pages/tributario/SimulacaoRegimes.tsx:260` |  |
| `/tributario/historico-financeiro` | h1 manual | Histórico Financeiro Tributário | `text-2xl md:text-3xl font-bold flex items-center gap-3` | `src/pages/tributario/HistoricoFinanceiro.tsx:27` |  |
| `/tributario/oportunidades-elisao` | h1 manual | Oportunidades de Elisão Fiscal | `text-3xl font-bold flex items-center gap-3` | `src/pages/tributario/OportunidadesElisao.tsx:70` |  |
| `/tributario` | PageHeader | Dashboard Tributário: Quantum-Sentinel | `text-display` (fantasma) | `src/pages/tributario/DashboardTributario.tsx:104` |  |
| `/tributario/catalogos-fiscais` | PageHeader | Catálogos Fiscais | `text-display` (fantasma) | `src/pages/tributario/CatalogosFiscais.tsx:64` |  |
| `/tributario/arquitetura` | h1 manual | Arquitetura Modular | `flex items-center gap-2 text-2xl font-bold` | `src/pages/tributario/ArquiteturaModular.tsx:93` |  |
| `/tributario/auditoria-overlay` | PageHeader (sem ações) | Auditoria de Overlays | `text-display` (fantasma) | `src/pages/tributario/AuditoriaOverlay.tsx:124` |  |
| `/tributario/dashboard` | PageHeader | Dashboard Tributário: Quantum-Sentinel | `text-display` (fantasma) | `src/pages/tributario/DashboardTributario.tsx:104` |  |
| `/tributario/recomendacao` | h1 manual | Recomendação Executiva | `text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2` | `src/pages/tributario/RecomendacaoExecutiva.tsx:83` |  |
| `/tributario/pf-vinculada` | h1 manual | PF Vinculada — IRPFM | `text-3xl font-bold tracking-tight` | `src/pages/tributario/PfVinculada.tsx:156` |  |
| `/tributario/onboarding` | h1 manual | Configure sua empresa em 4 passos | `text-3xl font-bold tracking-tight` | `src/pages/tributario/OnboardingTributario.tsx:206` |  |
| `/tributario/certificados-digitais` | h1 manual | Certificados Digitais | `text-2xl md:text-3xl font-bold` | `src/pages/tributario/CertificadosDigitais.tsx:7` |  |
| `/tributario/nfe-recebidas` | h1 manual | NF-e Recebidas | `text-2xl font-semibold tracking-tight` | `src/pages/tributario/NfeRecebidas.tsx:121` |  |
| `/tributario/sefaz-observabilidade` | h1 manual | Observabilidade SEFAZ | `text-2xl font-bold flex items-center gap-2` | `src/pages/tributario/SefazObservabilidade.tsx:69` |  |
| `/tributario/calculadora` | h1 manual | Calculadora Tributária em Tempo Real | `text-2xl font-bold flex items-center gap-2` | `src/pages/tributario/CalculadoraTributaria.tsx:173` |  |
| `/tributario/conciliacao` | PageHeader (sem ações) | Conciliação Tributária | `text-display` (fantasma) | `src/pages/tributario/ConciliacaoTributaria.tsx:14` |  |
| `/tributario/incentivos` | PageHeader (sem ações) | Incentivos Fiscais | `text-display` (fantasma) | `src/pages/tributario/IncentivosFiscais.tsx:15` |  |
| `/tributario/auditoria` | PageHeader (sem ações) | Compliance & Auditoria | `text-display` (fantasma) | `src/pages/tributario/AuditoriaCompliance.tsx:14` |  |
| `/tributario/comparativo` | PageHeader (sem ações) | Comparativo de Regimes | `text-display` (fantasma) | `src/pages/tributario/ComparativoRegimes.tsx:13` |  |
| `/tributario/historico-simulacoes` | h1 manual | Histórico de Simulações de Regime | `text-2xl md:text-3xl font-bold flex items-center gap-2` | `src/pages/tributario/HistoricoSimulacoesRegime.tsx:11` |  |
| `/tributario/importacao-xml` | PageHeader (sem ações) | Importação XML | `text-display` (fantasma) | `src/pages/tributario/ImportacaoXML.tsx:14` |  |
| `/tributario/sped` | PageHeader (sem ações) | Exportação SPED | `text-display` (fantasma) | `src/pages/tributario/SpedExport.tsx:14` |  |
| `/tributario/relatorios-contabeis` | PageHeader (sem ações) | Relatórios Contábeis | `text-display` (fantasma) | `src/pages/tributario/RelatoriosContabeis.tsx:14` |  |
| `/tributario/per-dcomp` | PageHeader (sem ações) | Per/Dcomp | `text-display` (fantasma) | `src/pages/tributario/PerDcomp.tsx:14` |  |
| `/tributario/retencoes` | PageHeader (sem ações) | Retenções na Fonte | `text-display` (fantasma) | `src/pages/tributario/RetencoesFonte.tsx:14` |  |
| `/tributario/fechamento-mensal` | PageHeader | Fechamento Mensal Tributário | `text-display` (fantasma) | `src/pages/tributario/FechamentoMensal.tsx:20` |  |
| `/tributario/glossario` | PageHeader (sem ações) | Glossário Tributário | `text-display` (fantasma) | `src/pages/tributario/GlossarioTributario.tsx:39` |  |
| `/tributario/monofasico` | PageHeader (sem ações) | Regime Monofásico PIS/COFINS | `text-display` (fantasma) | `src/pages/tributario/Monofasico.tsx:61` |  |
| `/tributario/folha-encargos` | PageHeader (sem ações) | Encargos de Folha — RAT, FAP e Terceiros | `text-display` (fantasma) | `src/pages/tributario/FolhaEncargos.tsx:73` |  |
| `/tributario/icms-st` | PageHeader (sem ações) | ICMS — Substituição Tributária e DIFAL | `text-display` (fantasma) | `src/pages/tributario/IcmsStDifal.tsx:26` |  |
| `/tributario/ipi-iss` | PageHeader (sem ações) | IPI e ISS | `text-display` (fantasma) | `src/pages/tributario/IpiIss.tsx:13` |  |
| `/tributario/pis-cofins` | PageHeader (sem ações) | PIS/COFINS não cumulativo | `text-display` (fantasma) | `src/pages/tributario/PisCofinsCreditos.tsx:83` |  |
| `/tributario/irpj-csll` | PageHeader (sem ações) | IRPJ/CSLL — Lucro Real | `text-display` (fantasma) | `src/pages/tributario/IrpjCsllLucroReal.tsx:96` |  |
| `/tributario/darf` | PageHeader (sem ações) | DARF Consolidado | `text-display` (fantasma) | `src/pages/tributario/DarfConsolidado.tsx:80` |  |
| `/tributario/obrigacoes` | PageHeader (sem ações) | Obrigações Acessórias | `text-display` (fantasma) | `src/pages/tributario/ObrigacoesAcessorias.tsx:215` |  |
| `/tributario/comparativo-conformidade` | PageHeader (sem ações) | Comparativo de Conformidade | `text-display` (fantasma) | `src/pages/tributario/ComparativoConformidade.tsx:183` |  |
| `/tributario/preferencias-digest` | PageHeader (sem ações) | Preferências do resumo fiscal | `text-display` (fantasma) | `src/pages/tributario/PreferenciasDigest.tsx:98` |  |
| `/tributario/observabilidade-digest` | PageHeader (sem ações) | Observabilidade do Digest | `text-display` (fantasma) | `src/pages/tributario/ObservabilidadeDigest.tsx:79` |  |

## 4. Elemento raiz de cada página

`container` = centralizado, padding lateral 32px, limite de 1400px só a partir desse tamanho (`tailwind.config.ts:12-18`). Como `.layout-container` não tem CSS, quem não traz padding fica com 0px.

| Padding lateral efetivo | Rotas | Exemplos |
|---|---|---|
| 0px | 55 | `/configuracoes`, `/usuarios`, `/audit-logs`, `/integracoes` … |
| p-6 | 40 | `/seguranca`, `/admin/barramento`, `/admin/edge-health`, `/admin/system-health` … |
| p-4 md:p-6 | 15 | `/admin/erros-frontend`, `/tributario/simulacao-regimes`, `/tributario/historico-financeiro`, `/tributario/arquitetura` … |
| fora do MainLayout | 10 | `/auth`, `/auth/corporate`, `/reset-password`, `/contador/:token` … |
| container 32px | 7 | `/admin/insights-ia`, `/admin/insights-ia/anomalia/:id`, `/admin/compliance`, `/admin/auditoria-ia` … |
| p-4 sm:p-8 | 3 | `/relatorios`, `/tributario`, `/tributario/dashboard` |
| p-0 md:p-6 | 2 | `/reforma-tributaria`, `/reforma-tributaria/:tab` |
| px-3 sm:px-6 | 1 | `/pagamentos-recorrentes` |
| p-1 | 1 | `/empresas` |
| p-4 sm:p-6 | 1 | `/tributario/consulta-rapida` |

Consequências:
- **4 margens laterais diferentes** entre telas internas em desktop (0, 4, 24 e 32px): o título "anda" ao trocar de menu. Medido: x=280 sem padding, 304 com `container p-6`, 312 com `container py-6`.
- `/tributario/comparativo-conformidade`, `/tributario/preferencias-digest` e `/tributario/observabilidade-digest`: cabeçalho com 0px e corpo com `p-4 md:p-6` (`src/pages/tributario/ComparativoConformidade.tsx:189`, `src/pages/tributario/PreferenciasDigest.tsx:104`, `src/pages/tributario/ObservabilidadeDigest.tsx:85`), logo desalinhados.
- Espaço vertical da raiz: `space-y-6` em 77 rotas; as demais usam 4, 8, 10, 12, 16 ou nenhum.
- Telas com `container` param em 1400px e as sem `container` ocupam toda a largura a 1920 (visto nas capturas).
- **Correção de maior alcance**: dar CSS a `.layout-container` (padding + largura máxima) e só então retirar `container`/`p-*` das raízes; fazer só a primeira parte dobra a margem das rotas que já têm padding.

| Rota | Raiz | Classes da raiz | Primeiro wrapper interno | Padding lateral |
|---|---|---|---|---|
| `/auth` | `src/pages/Auth.tsx:70` | `min-h-screen relative overflow-hidden flex` |  | (fora do MainLayout) |
| `/auth/corporate` | `src/pages/auth/CorporateOnboarding.tsx:190` | `min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/30 p-4` | `w-full max-w-md` (l.191) | raiz: p-4 |
| `/reset-password` | `src/pages/ResetPassword.tsx:249` | `min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5` | `w-full max-w-md` (l.250) | raiz: p-4 |
| `/contador/:token` | `src/pages/ContadorReadonly.tsx:75` | `min-h-screen bg-background` | `container mx-auto py-10 max-w-4xl space-y-6` (l.76) | interno: container (32px) |
| `/status` | `src/pages/StatusPage.tsx:100` | `min-h-screen bg-background text-foreground selection:bg-primary/30` | `container mx-auto px-6 py-20 relative z-10 max-w-4xl` (l.107) | interno: px-6 |
| `/design-system-debug` | `src/pages/design-system-debug.tsx:6` | `min-h-screen bg-background pb-20` |  | (fora do MainLayout) |
| `/__especimes` | `src/pages/dev/Especimes.tsx:206` | `min-h-screen bg-bg-0 pb-20 font-sans` |  | (fora do MainLayout) |
| `/theme-diagnostics` | `src/pages/ThemeDiagnostics.tsx:119` | `min-h-screen bg-background text-foreground` | `max-w-7xl mx-auto p-6 space-y-6` (l.120) | interno: p-6 |
| `*` | `src/pages/NotFound.tsx:20` | `min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-6` | `text-center max-w-md` (l.21) | raiz: p-6 |
| `/configuracoes` | `src/pages/Configuracoes.tsx:111` | `space-y-6` |  | **0px** |
| `/usuarios` | `src/pages/Usuarios.tsx:158` | `space-y-6` |  | **0px** |
| `/audit-logs` | `src/pages/AuditLogsFiltros.tsx:107` | `space-y-6` |  | **0px** |
| `/seguranca` | `src/pages/Seguranca.tsx:48` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/integracoes` | `src/pages/Integracoes.tsx:135` | `space-y-6` |  | **0px** |
| `/admin/erros-frontend` | `src/pages/admin/AdminErrosFrontend.tsx:76` | `container mx-auto space-y-6 p-4 md:p-6` |  | raiz: p-4 md:p-6 |
| `/admin/telemetria` | `src/pages/AdminTelemetria.tsx:270` | `space-y-6 max-w-7xl mx-auto` |  | **0px** |
| `/admin/barramento` | `src/pages/admin/AdminBarramento.tsx:67` | `space-y-6 p-6` |  | raiz: p-6 |
| `/admin/edge-health` | `src/pages/AdminEdgeHealth.tsx:103` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/admin/system-health` | `src/pages/AdminSystemHealth.tsx:137` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/admin/sre` | `src/pages/admin/SRECommandCenter.tsx:110` | `p-6 space-y-6` |  | raiz: p-6 |
| `/admin/bloat-monitor` | `src/pages/admin/AdminBloatMonitor.tsx:155` | `p-6 space-y-6 max-w-[1600px] mx-auto` |  | raiz: p-6 |
| `/admin/sso` | `src/pages/admin/SSOAdmin.tsx:44` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/admin/sso-jit-events` | `src/pages/admin/SSOJitEvents.tsx:171` | `space-y-6` |  | **0px** |
| `/admin/scim-audit` | `src/pages/admin/ScimAudit.tsx:142` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/audit-sso-profile-sync` | `src/pages/admin/AuditSsoProfileSync.tsx:125` | `space-y-6` |  | **0px** |
| `/admin/sso-events` | `src/pages/admin/AuditSsoProfileSync.tsx:125` | `space-y-6` |  | **0px** |
| `/admin/insights-ia` | `src/pages/admin/InsightsIA.tsx:17` | `container max-w-7xl mx-auto py-6 space-y-6` |  | raiz: container (32px) |
| `/admin/insights-ia/anomalia/:id` | `src/pages/admin/AnomaliaDetalhe.tsx:56` | `container max-w-6xl mx-auto py-6 space-y-4` |  | raiz: container (32px) |
| `/admin/compliance` | `src/pages/admin/ComplianceAuditoria.tsx:38` | `container max-w-7xl mx-auto py-6 space-y-6` |  | raiz: container (32px) |
| `/admin/auditoria-ia` | `src/pages/admin/AuditoriaIA.tsx:129` | `container mx-auto py-6 space-y-6` |  | raiz: container (32px) |
| `/configuracoes/filtros-salvos` | `src/pages/configuracoes/FiltrosSalvos.tsx:79` | `space-y-6` |  | **0px** |
| `/configuracoes/preferencias` | `src/pages/configuracoes/MinhasPreferencias.tsx:146` | `space-y-6` |  | **0px** |
| `/configuracoes/notificacoes/historico` | `src/pages/configuracoes/HistoricoNotificacoes.tsx:174` | `container mx-auto p-6 space-y-6 max-w-5xl` |  | raiz: p-6 |
| `/configuracoes/notificacoes/sino` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx:88` | `container max-w-5xl py-6 space-y-6` |  | raiz: container (32px) |
| `/admin/filtros-compartilhados` | `src/pages/admin/SharedFiltersAdmin.tsx:101` | `space-y-6` |  | **0px** |
| `/admin/api` | `src/pages/admin/ApiManagement.tsx:93` | `relative min-h-screen` | `container mx-auto p-6 relative z-10 space-y-8` (l.96) | interno: p-6 |
| `/admin/campos-customizados` | `src/pages/admin/CustomFieldsAdmin.tsx:130` | `relative min-h-screen` | `container mx-auto p-6 relative z-10 space-y-8` (l.133) | interno: p-6 |
| `/admin/alcada-pagamento` | `src/pages/admin/AlcadaPagamentoAdmin.tsx:66` | `relative min-h-screen` | `container mx-auto p-6 relative z-10 space-y-8` (l.69) | interno: p-6 |
| `/` | `src/components/dashboard/DashboardExecutivo.tsx:199` | `relative min-h-screen` | `relative z-10 space-y-12 pb-32` (l.200) | **0px** |
| `/dashboard` | `src/components/dashboard/DashboardExecutivo.tsx:199` | `relative min-h-screen` | `relative z-10 space-y-12 pb-32` (l.200) | **0px** |
| `/dashboard-empresa` | `src/pages/DashboardEmpresa.tsx:280` | `space-y-6` |  | **0px** |
| `/bi` | `src/pages/BIFuturista.tsx:189` | `{cn( 'space-y-6 p-6 min-h-screen transition-all duration-1000 relative', futuristicMode ? 'bg-background text-foreground' : 'bg-background' )}` |  | raiz: p-6 |
| `/relatorios` | `src/pages/Relatorios.tsx:230` | `relative min-h-screen` | `container mx-auto p-4 sm:p-8 space-y-8 relative z-10` (l.232) | interno: p-4 sm:p-8 |
| `/expert` | `src/pages/Expert.tsx:289` | `h-[calc(100vh-8rem)] flex flex-col` |  | **0px** |
| `/bitrix24` | `src/pages/Bitrix24.tsx:109` | `space-y-6` |  | **0px** |
| `/dashboard-receber` | `src/pages/DashboardReceber.tsx:273` | `space-y-6` |  | **0px** |
| `/centro-custos` | `src/pages/CentroCustosArvore.tsx:138` | `space-y-6` |  | **0px** |
| `/demonstrativos` | `src/pages/Demonstrativos.tsx:123` | `relative min-h-screen` | `relative z-10 space-y-12 pb-20` (l.137) | **0px** |
| `/contabilidade` | `src/pages/Contabilidade.tsx:136` | `space-y-6` |  | **0px** |
| `/configuracoes/privacidade` | `src/pages/CentroPrivacidadeLGPD.tsx:80` | `container mx-auto p-6 space-y-6 max-w-5xl` |  | raiz: p-6 |
| `/contas-pagar` | `src/pages/ContasPagar.tsx:125` | `relative min-h-screen` | `relative z-10 space-y-12 pb-32` (l.134) | **0px** |
| `/contas-receber` | `src/pages/ContasReceber.tsx:228` | `relative min-h-screen` | `relative z-10 space-y-12 pb-32` (l.102) | **0px** |
| `/fluxo-caixa` | `src/pages/FluxoCaixa.tsx:74` | `space-y-4 sm:space-y-5 lg:space-y-6` |  | **0px** |
| `/conciliacao` | `src/pages/Conciliacao.tsx:164` | `space-y-6` |  | **0px** |
| `/cobrancas` | `src/pages/Cobrancas.tsx:140` | `space-y-6` |  | **0px** |
| `/boletos` | `src/pages/Boletos.tsx:118` | `space-y-6` |  | **0px** |
| `/clientes` | `src/pages/Clientes.tsx:196` | `w-full` | `relative min-h-screen` (l.200) | **0px** |
| `/fornecedores` | `src/pages/Fornecedores.tsx:185` | `space-y-6` |  | **0px** |
| `/contas-bancarias` | `src/pages/ContasBancarias.tsx:143` | `space-y-6` |  | **0px** |
| `/aprovacoes` | `src/pages/Aprovacoes.tsx:27` | `space-y-6` |  | **0px** |
| `/financeiro` | `src/pages/Financeiro.tsx:136` | `space-y-6` |  | **0px** |
| `/pagamentos-recorrentes` | `src/pages/PagamentosRecorrentes.tsx:22` | `container mx-auto py-4 sm:py-6 px-3 sm:px-6 space-y-4 sm:space-y-6` |  | raiz: px-3 sm:px-6 |
| `/asaas` | `src/pages/Asaas.tsx:208` | `space-y-6` |  | **0px** |
| `/bling` | `src/pages/Bling.tsx:51` | `space-y-6` |  | **0px** |
| `/tesouraria` | `src/pages/Tesouraria.tsx:17` | `space-y-6` |  | **0px** |
| `/metas` | `src/pages/MetasFinanceiras.tsx:7` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.10) | interno: p-6 |
| `/clientes/portal-tokens` | `src/pages/clientes/PortalTokens.tsx:22` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.25) | interno: p-6 |
| `/clientes/scoring` | `src/pages/clientes/ScoringClientes.tsx:7` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.10) | interno: p-6 |
| `/clientes/analise-credito` | `src/pages/clientes/AnaliseCredito.tsx:7` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.10) | interno: p-6 |
| `/compras` | `src/pages/Compras.tsx:113` | `relative min-h-screen pb-20` | `relative z-10 space-y-8 pt-4` (l.119) | **0px** |
| `/notas-fiscais` | `src/pages/NotasFiscais.tsx:113` | `space-y-6` |  | **0px** |
| `/contas-pagar/bloqueios` | `src/pages/BloqueiosDuplicidade.tsx:61` | `relative min-h-screen` | `container mx-auto p-6 relative z-10 space-y-8 pb-20` (l.63) | interno: p-6 |
| `/empresas` | `src/pages/Empresas.tsx:181` | `space-y-6 p-1` |  | raiz: p-1 |
| `/alertas` | `src/pages/Alertas.tsx:160` | `space-y-6` |  | **0px** |
| `/organizacoes` | `src/pages/organizacoes/Organizacoes.tsx:103` | `relative` |  | **0px** |
| `/convite/:token` | `src/pages/organizacoes/AceitarConvite.tsx:49` | `flex min-h-screen items-center justify-center bg-background p-4` |  | raiz: p-4 |
| `/vendedores` | `src/pages/Vendedores.tsx:96` | `space-y-6` |  | **0px** |
| `/meu-perfil` | `src/pages/MeuPerfil.tsx:103` | `space-y-6 max-w-2xl` |  | **0px** |
| `/contratos` | `src/pages/Contratos.tsx:5` | `space-y-6` |  | **0px** |
| `/simulador-antecipacao` | `src/pages/SimuladorAntecipacao.tsx:16` | `relative min-h-screen` | `relative z-10 space-y-10 pb-20` (l.26) | **0px** |
| `/assinatura-digital` | `src/pages/AssinaturaDigital.tsx:5` | `space-y-6` |  | **0px** |
| `/comprovante-ocr` | `src/pages/ComprovanteOCR.tsx:5` | `space-y-6` |  | **0px** |
| `/movimentacoes` | `src/pages/Movimentacoes.tsx:234` | `space-y-6` |  | **0px** |
| `/pix-hub` | `src/pages/PixHub.tsx:20` | `space-y-6` |  | **0px** |
| `/orcamento-evento` | `src/pages/OrcamentoEvento.tsx:169` | `space-y-6` |  | **0px** |
| `/benchmarking` | `src/pages/BenchmarkingSetorial.tsx:119` | `space-y-6` |  | **0px** |
| `/inteligencia` | `src/pages/InteligenciaOperacional.tsx:46` | `container mx-auto p-6 space-y-8` |  | raiz: p-6 |
| `/orcamentos` | `src/pages/Orcamentos.tsx:107` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.110) | interno: p-6 |
| `/categorias` | `src/pages/Categorias.tsx:37` | `relative min-h-screen` | `relative z-10 space-y-10 pb-20` (l.40) | **0px** |
| `/style-guide` | `src/pages/StyleGuide.tsx:58` | `max-w-5xl mx-auto space-y-16 pb-20` |  | **0px** |
| `/reforma-tributaria` | `src/pages/ReformaTributaria.tsx:11` | `container mx-auto p-0 md:p-6` |  | raiz: p-0 md:p-6 |
| `/reforma-tributaria/:tab` | `src/pages/ReformaTributaria.tsx:11` | `container mx-auto p-0 md:p-6` |  | raiz: p-0 md:p-6 |
| `/tributario/projecao-reforma` | `src/pages/tributario/ProjecaoReforma.tsx:80` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/tributario/split-payment` | `src/pages/tributario/SplitPayment.tsx:7` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.10) | interno: p-6 |
| `/tributario/calculo-iva` | `src/pages/tributario/CalculoIva.tsx:7` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.10) | interno: p-6 |
| `/tributario/cashback` | `src/pages/tributario/CashbackSimulador.tsx:7` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.10) | interno: p-6 |
| `/tributario/consulta-rapida` | `src/pages/tributario/ConsultaRapidaFiscal.tsx:14` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 sm:p-6` (l.16) | interno: p-4 sm:p-6 |
| `/tributario/simulacao-regimes` | `src/pages/tributario/SimulacaoRegimes.tsx:256` | `container mx-auto p-4 md:p-6 space-y-6` |  | raiz: p-4 md:p-6 |
| `/tributario/historico-financeiro` | `src/pages/tributario/HistoricoFinanceiro.tsx:25` | `container mx-auto p-4 md:p-6 space-y-6` |  | raiz: p-4 md:p-6 |
| `/tributario/oportunidades-elisao` | `src/pages/tributario/OportunidadesElisao.tsx:67` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/tributario` | `src/pages/tributario/DashboardTributario.tsx:100` | `relative min-h-screen` | `container mx-auto p-4 sm:p-8 space-y-10 relative z-10` (l.103) | interno: p-4 sm:p-8 |
| `/tributario/catalogos-fiscais` | `src/pages/tributario/CatalogosFiscais.tsx:63` | `space-y-6` |  | **0px** |
| `/tributario/arquitetura` | `src/pages/tributario/ArquiteturaModular.tsx:91` | `space-y-6 p-4 md:p-6` |  | raiz: p-4 md:p-6 |
| `/tributario/auditoria-overlay` | `src/pages/tributario/AuditoriaOverlay.tsx:122` | `relative` |  | **0px** |
| `/tributario/dashboard` | `src/pages/tributario/DashboardTributario.tsx:100` | `relative min-h-screen` | `container mx-auto p-4 sm:p-8 space-y-10 relative z-10` (l.103) | interno: p-4 sm:p-8 |
| `/tributario/recomendacao` | `src/pages/tributario/RecomendacaoExecutiva.tsx:80` | `container mx-auto p-4 md:p-6 space-y-6 max-w-7xl` |  | raiz: p-4 md:p-6 |
| `/tributario/pf-vinculada` | `src/pages/tributario/PfVinculada.tsx:154` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/tributario/onboarding` | `src/pages/tributario/OnboardingTributario.tsx:197` | `container mx-auto py-8 max-w-4xl space-y-8` |  | raiz: container (32px) |
| `/tributario/certificados-digitais` | `src/pages/tributario/CertificadosDigitais.tsx:5` | `container mx-auto p-4 md:p-6 space-y-4` |  | raiz: p-4 md:p-6 |
| `/tributario/nfe-recebidas` | `src/pages/tributario/NfeRecebidas.tsx:118` | `container mx-auto space-y-6 py-6` |  | raiz: container (32px) |
| `/tributario/sefaz-observabilidade` | `src/pages/tributario/SefazObservabilidade.tsx:66` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/tributario/calculadora` | `src/pages/tributario/CalculadoraTributaria.tsx:170` | `container mx-auto p-6 space-y-6` |  | raiz: p-6 |
| `/tributario/conciliacao` | `src/pages/tributario/ConciliacaoTributaria.tsx:10` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.13) | interno: p-6 |
| `/tributario/incentivos` | `src/pages/tributario/IncentivosFiscais.tsx:11` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.14) | interno: p-6 |
| `/tributario/auditoria` | `src/pages/tributario/AuditoriaCompliance.tsx:10` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.13) | interno: p-6 |
| `/tributario/comparativo` | `src/pages/tributario/ComparativoRegimes.tsx:9` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.12) | interno: p-6 |
| `/tributario/historico-simulacoes` | `src/pages/tributario/HistoricoSimulacoesRegime.tsx:8` | `container mx-auto p-4 md:p-6 space-y-6` |  | raiz: p-4 md:p-6 |
| `/tributario/importacao-xml` | `src/pages/tributario/ImportacaoXML.tsx:10` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.13) | interno: p-6 |
| `/tributario/sped` | `src/pages/tributario/SpedExport.tsx:10` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.13) | interno: p-6 |
| `/tributario/relatorios-contabeis` | `src/pages/tributario/RelatoriosContabeis.tsx:10` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.13) | interno: p-6 |
| `/tributario/per-dcomp` | `src/pages/tributario/PerDcomp.tsx:10` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.13) | interno: p-6 |
| `/tributario/retencoes` | `src/pages/tributario/RetencoesFonte.tsx:10` | `relative min-h-screen` | `container mx-auto p-6 relative z-10` (l.13) | interno: p-6 |
| `/tributario/fechamento-mensal` | `src/pages/tributario/FechamentoMensal.tsx:16` | `relative min-h-screen` | `container mx-auto p-6 relative z-10 space-y-8` (l.19) | interno: p-6 |
| `/tributario/glossario` | `src/pages/tributario/GlossarioTributario.tsx:35` | `relative min-h-screen` | `container mx-auto p-6 relative z-10 space-y-6` (l.38) | interno: p-6 |
| `/tributario/monofasico` | `src/pages/tributario/Monofasico.tsx:58` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.60) | interno: p-4 md:p-6 |
| `/tributario/folha-encargos` | `src/pages/tributario/FolhaEncargos.tsx:70` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.72) | interno: p-4 md:p-6 |
| `/tributario/icms-st` | `src/pages/tributario/IcmsStDifal.tsx:23` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.25) | interno: p-4 md:p-6 |
| `/tributario/ipi-iss` | `src/pages/tributario/IpiIss.tsx:10` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.12) | interno: p-4 md:p-6 |
| `/tributario/pis-cofins` | `src/pages/tributario/PisCofinsCreditos.tsx:80` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.82) | interno: p-4 md:p-6 |
| `/tributario/irpj-csll` | `src/pages/tributario/IrpjCsllLucroReal.tsx:93` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.95) | interno: p-4 md:p-6 |
| `/tributario/darf` | `src/pages/tributario/DarfConsolidado.tsx:77` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.79) | interno: p-4 md:p-6 |
| `/tributario/obrigacoes` | `src/pages/tributario/ObrigacoesAcessorias.tsx:212` | `relative min-h-screen` | `container relative z-10 mx-auto space-y-6 p-4 md:p-6` (l.214) | interno: p-4 md:p-6 |
| `/tributario/comparativo-conformidade` | `src/pages/tributario/ComparativoConformidade.tsx:181` | `relative` |  | **0px** |
| `/tributario/preferencias-digest` | `src/pages/tributario/PreferenciasDigest.tsx:96` | `relative` |  | **0px** |
| `/tributario/observabilidade-digest` | `src/pages/tributario/ObservabilidadeDigest.tsx:77` | `relative` |  | **0px** |

## 5. Ícones

- **Biblioteca única**: `lucide-react` (955 arquivos, com testes); nenhuma outra importada. `<svg>` manual fora de `ui/`: 6 arquivos, em geral gráficos ou logotipo (ex.: `src/components/contabilidade/AuditoriaCFCPanel.tsx:149`, `src/pages/Integracoes.tsx:335`).
- **Tamanhos**: 4.560 ícones em 18 alturas (inclui 1 `h-1` e 1 `h-[18px]`). `h-4` 2.307 · `h-3` 699 · `h-5` 685 · `h-3.5` 265 · `h-6` 189 · `h-8` 159 · `h-12` 111 · `h-10` 46 · `h-2.5` 29 · `h-7` 13 · `h-16` 12 · `h-2` 12 · `h-20` 8 · `h-24` 4 · `h-4.5` 3 · `h-32` 1. Cinco tamanhos (3, 3.5, 4, 5, 6) cobrem 91%.
- **375 ícones em botão com tamanho sem efeito** (163 `h-3`, 154 `h-3.5`, 49 `h-5`, 9 `h-6`): saem todos com 16px, inclusive em botões `h-6`/`h-7`. Regra em `src/components/ui/button.variants.ts:4`; exemplos `src/components/admin/AlertasProativosErros.tsx:100`, `src/components/admin/AnomaliaDrillDownDrawer.tsx:143`.
- **Caixas de ícone** (div com fundo ou raio contendo só um ícone): 17 tamanhos entre 16 e 96px; mais comuns 36 (78), 40 (75), 48 (74), 32 (40), 64 (35). **56 têm 56px ou mais.** As que pesam em tela de trabalho, fora de estado vazio/sucesso: `src/components/contabilidade/LancamentosTab.tsx:217`, `PlanoContasTab.tsx:97`, `RazaoDiarioTab.tsx:212`, `SpedContabilTab.tsx:108` e `AuditoriaCFCPanel.tsx:67` (64px), `src/components/demonstrativos/DREStatement.tsx:61` (60), `src/components/dashboard/DashboardFiltersHeader.tsx:77` (64), `src/pages/BloqueiosDuplicidade.tsx:132` (64), `src/pages/Alertas.tsx:172` (56), `src/pages/DashboardEmpresa.tsx:329` (56) e, repetida **em cada linha** da lista, `src/components/contas-receber/row/ClienteCell.tsx:9` (56). Tamanho calculado das classes.
- **Emoji ou pictograma como ícone**: 105 ocorrências em 52 arquivos (comentários excluídos). Visíveis ao usuário: `src/components/analytics/BenchmarkingSetorial.tsx:219`, `src/pages/CentroCustos.tsx:88`, `src/components/motion/StatCard.tsx:59` (setas de variação como texto), além de simulador-antecipacao.config.ts, SugestoesMatchSections, TelemetriaFilters e PerformanceAlertsPanel. O desenho muda conforme o sistema operacional.

## 6. Sem nenhum importador

### 6.1 Arquivos
**43 de 2.059 arquivos** não são alcançáveis a partir de `src/main.tsx`; 36 em `src/components/` (7.150 linhas), 27 deles em `ui/`:
`action-button.hooks.ts` · `chart.tsx` · `collapse.tsx` · `command.hooks.ts` · `confirmation-dialog.hooks.tsx` · `context-menu.tsx` · `data-grid.tsx` · `data-table.tsx` · `drawer.tsx` · `dropdown.tsx` · `file-upload.tsx`* · `hover-card.tsx` · `lazy-load.tsx` · `lazy-load.utils.tsx` · `modal.tsx` · `navigation-menu.tsx` · `navigation-menu.variants.ts` · `pagination.tsx`* · `radio.tsx` · `resizable-panels.tsx` · `resizable.tsx` · `search-input.tsx` · `sidebar.tsx` · `sonner.tsx` · `status-badge.tsx` · `tree-view.tsx` · `wizard.tsx`

(*) ainda importado por teste; remover exige mexer no teste. Fora de `ui/`: PermissionGate.hoc*, sped-ecd-atoms, sped-ecd-types, page-transition.constants, SefazStatusPanel*, KPIComparativo*, ObrigacoesAcessorias.helpers/types, calculadora/schemas, 3 hooks e `src/pages/tributario/oportunidades-elisao/CatalogoTab.tsx`. `src/lib/arquitetura/` (3 arquivos) deve ser **preservado** (regra do AGENTS.md).

### 6.2 Exportações sem uso dentro de arquivos vivos de `ui/`
72, em 20 arquivos. Maiores: `micro-interactions.tsx` 8, `skeleton.tsx` 8, `input.tsx` 6, `card.tsx` 5 (FlipCard :193, GradientCard :234, SpotlightCard :268, CardStack :313, StatsCard :361). Algumas são peças do shadcn que convém manter (DialogClose, SelectGroup, TableCaption).

### 6.3 Dependências (`package.json`)
Conferido com `git grep` do nome do pacote em todo o repositório, fora lockfile e `package.json`.
- **Sem nenhuma referência em código**: `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `@radix-ui/react-avatar`, `@radix-ui/react-checkbox`, `@radix-ui/react-progress`, `@radix-ui/react-toast`, `react-resizable-panels`, `mapbox-gl`, `next-themes`, `ogl` (os três últimos só citados em docs).
- **Usadas só por arquivo morto**: `vaul` (drawer.tsx), `@radix-ui/react-context-menu`, `@radix-ui/react-hover-card`, `@radix-ui/react-navigation-menu`.
- **Não remover por engano**: `tailwindcss-animate` (tailwind.config.ts), `lovable-tagger` (vite.config.ts), `vitest-axe` (testes); `axe-core` não é citado diretamente, mas `vitest-axe` já o traz como dependência própria; `@types/*` são tipos.
- Duas bibliotecas de lista virtual: `@tanstack/react-virtual` e `react-window`.

## 7. Ordem sugerida (refinar, não refazer)

1. Quatro correções pequenas em arquivo único: CSS para o título do PageHeader; padding no StatCard; `DialogContent` respeitar a largura pedida; não desenhar a caixa de ações vazia.
2. `.layout-container` com padding e largura máxima, junto com a limpeza das raízes (tabela da seção 4).
3. Alturas e raios de Input, Select e Button na mesma medida; ajustar Table (raio e padding da célula).
4. Mapa único de status e um campo de busca único.
5. Migrar KPIs para o StatCard e h1 manuais para o PageHeader, por módulo.
6. Remover arquivos e dependências mortos (seção 6).

# ESTADOS E RETORNO AO USUÁRIO

Método: leitura do código, sem rodar o sistema. As contagens vêm de scripts de AST (TypeScript) sobre 2.059 arquivos fora de teste e de `grep` (comandos na seção 6). As linhas citadas nas seções 1 a 4 e 6 foram abertas. Os anexos A e B são listagens automáticas; a conferência por amostra está descrita em cada um. Nada foi verificado em navegador.

## Resumo em números

| Medida | Valor |
|---|---|
| Consultas principais lidas direto na tela (`data` de `useQuery` ou de hook de consulta) | 351 |
| Dessas, sem tratamento de erro | **246 (70%), em 162 arquivos** |
| Dessas, sem estado de carregando | 99, em 73 arquivos |
| Sem carregando **e** sem erro | 98, em 72 arquivos |
| Arquivos que usam `QueryBoundary` ou `QueryErrorState` em JSX | 2 e 13 |
| Mutações (`useMutation`) | 446 |
| Mutações de usuário que falham em silêncio | 0 encontradas (há toast global) |
| Mutações sem aviso de sucesso, confirmadas por leitura | 12 |
| Ações destrutivas ou de reversão sem confirmação | **36** |
| Confirmações que não dizem qual é o item | 16, mais 2 que mostram só o número interno |
| Textos de vazio em condicional | 428 |
| Vazios sem ação nem orientação | **263 (61%), em 216 arquivos**, fora 55 "vazios bons" (nenhum erro, nenhuma pendência) |
| `<EmptyState>` das telas sem `action` | 30 de 35 |
| Componentes de `ui/` com hover, foco, active, desabilitado, carregando e erro completos | 0; o mais próximo é `ActionButton` |

## 1. Estados por componente de `src/components/ui`

✓ = o componente define o estado; ✗ = não define; "herda" = vem do `Button`. O número é a linha no arquivo. Há uma regra global de `:focus-visible` em `src/index.css:604-606`, então ✗ em foco significa "sem estilo próprio", não "sem anel".

### 1.1 Componentes em uso

| Componente (importadores) | hover | focus-visible | active | disabled | loading | erro |
|---|---|---|---|---|---|---|
| `button.variants.ts` (594) | ✓ 8-20 | ✓ 4 | ✓ 4 | ✓ 4 | ✗ | n/a |
| `action-button.tsx` (4) | ✓ 40-41 | ✓ herda | ✓ herda | ✓ 44 | ✓ 31, 68-71 | ✓ 33, 41, 57-61 |
| `input.tsx` (261) | ✗ no padrão (só `filled`, 21) | ✓ 39 | ✗ | ✓ 40 | ✗ na base (existe em 240 e 261) | ✓ 43, só pela prop `error` |
| `textarea.tsx` (58) | ✗ | ✓ 12 | ✗ | ✓ 12 | ✗ | ✗ |
| `select.tsx` gatilho (208) | ✗ | parcial 20 (`focus:`, aparece também no clique) | ✗ | ✓ 20 | ✗ | ✗ |
| `select.tsx` item | via foco 117-120 | ✓ 117-120 | ✓ 117-120 | ✓ 117-120 | n/a | n/a |
| `checkbox.tsx` (34) | ✗ | parcial 27 (`focus:`) | ✗ | ✓ 28 | ✗ | ✓ 30, 33 |
| `radio-group.tsx` (1) | ✗ | ✓ 22 | ✗ | ✓ 22 | ✗ | ✗ |
| `switch.tsx` (90) | ✗ | ✓ 12 | ✗ | ✓ 12 | ✗ | ✗ |
| `tabs.tsx` (95) | parcial: 2 variantes, 60 e 64 | ✓ 78, 136 | ✗ | ✓ 79 | n/a | n/a |
| `toggle.variants.ts` (1) e `toggle-group.tsx` (3) | ✓ 4 | ✓ 4 | ✗ | ✓ 4 | ✗ | n/a |
| `slider.tsx` (7) | ✗ | ✓ 18 | ✗ | ✗ na prática, 18 | ✗ | ✗ |
| `table.tsx`, linha (160) | ✓ 58 | ✗ | ✗ | ✗ | ✗ | n/a |
| `table-pagination.tsx` (5) | ✓ 73, 83, 102, 112 | só global | ✗ | ✓ 75, 85, 104, 114 | ✗ | n/a |
| `dropdown-menu.tsx`, item (45) | via foco 86-89 | ✓ 86-89 | ✓ 86-89 (✗ em 105 e 128) | ✓ 86-89 | ✗ | n/a |
| `command.tsx` (4) | via seleção 205-208 | ✓ seleção 205-208 | ✗ | ✓ 84, 205-208 | ✓ 62-67 | ✗ |
| `sortable-header.tsx` (1) | ✓ 31 | ✓ herda | ✓ herda | ✓ herda | ✗ | n/a |
| `confirm-dialog.tsx` (29) | ✓ herda | ✓ herda | ✓ herda | ✓ 225, 239 | ✓ 241 | ✗ |

### 1.2 Componentes sem nenhum importador nas telas

| Componente | hover | focus-visible | active | disabled | loading | erro |
|---|---|---|---|---|---|---|
| `pagination.tsx` | ✓ herda | ✓ herda | ✓ herda | ✓ 83, 96, 140, 153 | ✗ | n/a |
| `radio.tsx` | ✓ 183 (cartão) | parcial 25; ✗ no cartão (input `sr-only`, 193) | ✗ | ✓ 26, 180 | ✗ | ✓ 28 |
| `dropdown.tsx` | ✓ 177-185, 240-246 | ✓ 90-91 | ✗ | ✓ 177-185 | ✗ | ✗ |
| `file-upload.tsx` | ✓ 217 | só global | ✗ | ✓ 218, 227 | ✓ 284-295 | ✓ 243-249, 300 |
| `search-input.tsx` | ✗ | ✓ 135 | ✗ | ✗ | ✓ 116 | ✗ |
| `data-table.tsx` | ✓ 183, 233 | ✗ no cabeçalho clicável | ✗ | ✓ 302-330 | ✓ 204-211 | ✗ |
| `data-grid.tsx` | ✓ 177-224 | ✓ 252 | ✗ | ✓ 215-216 | ✓ 330 | ✗ |
| `tree-view.tsx` | ✓ 187 | ✓ 214 | ✗ | ✓ 188 | ✗ | ✗ |
| `wizard.tsx` | ✓ 203-210 | só global | ✗ | ✓ 270-275 | ✓ 329-360 | ✗ |

As telas usam `<Table>` diretamente (160 arquivos), sem passar por `DataTable` ou `DataGrid`. Por isso cada tela refaz carregando, vazio e erro.

### 1.3 Achados

1. **Campo com erro não muda de aparência em formulários `Form`.** `src/components/ui/form.tsx:110` marca `aria-invalid`, mas não existe nenhum estilo `aria-invalid:` em `ui/`, `index.css` ou `src/styles`. Só o rótulo (`src/components/ui/form.tsx:91`) e a mensagem (138-139) ficam vermelhos; a borda do campo continua normal. São 22 importadores.
2. **`Button` não tem estado de carregando.** `ActionButton` tem, com 4 importadores contra 594 do `Button`. Cada tela monta o seu com `Loader2`: 303 usos em 220 arquivos.
3. **`Slider` desabilitado não parece desabilitado.** `src/components/ui/slider.tsx:18` usa `disabled:`, mas a alça do Radix é um `<span>` com `data-disabled` (`node_modules/@radix-ui/react-slider/dist/index.mjs:525-534`). A classe nunca se aplica.
4. **`outline` do `Button` usa `hover:text-0`** (`src/components/ui/button.variants.ts:12`), classe sem CSS (já consta em `fantasmas.json`).
5. **Controles sem hover:** `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch` e `Slider`.
6. **Ordenação sem teclado e sem `aria-sort`:** `src/components/ui/data-table.tsx:183-188` é um `<th onClick>`; `src/components/ui/sortable-header.tsx:31` usa botão, mas não informa a direção.

## 2. Consultas sem carregando, vazio ou erro

**Causa comum.** `src/lib/queryClient.ts` configura `MutationCache.onError`, mas nenhum `QueryCache.onError`. Se a tela não lê `isError`, a falha fica invisível. O projeto já tem a peça certa (`src/components/ui/query-boundary.tsx`, "erro de consulta nunca vira lista vazia"), só que com pouca adoção.

**Alcance do número.** As 246 são consultas em que a tela lê `data` e não lê o erro. Abri 24 delas, espaçadas pela lista: 24 de 24 sem tratamento de erro na tela. Uma é aceitável por ser aviso de fundo (`src/components/profile/SsoProfileSyncBanner.tsx:31`). Ficaram **fora** da conta: 102 consultas de apoio (listas de seletores), 3 só de ação e 138 hooks compostos, onde o script gera falso positivo.

### 2.1 Casos graves: a falha aparece como zero ou como "não há dados"

| Tela | Evidência | O que o usuário vê se a consulta falhar |
|---|---|---|
| Clientes | `src/pages/Clientes.tsx:89-102`, vazio em 327-341 | "Nenhum cliente cadastrado. Comece adicionando seu primeiro cliente" |
| Fornecedores | `src/pages/Fornecedores.tsx:86-99`, vazio em 292-300 | "Nenhum fornecedor cadastrado" |
| Contas a receber | `src/hooks/useContasReceberLogic.ts:91-95` expõe só `isLoading` | Lista vazia. Contas a pagar trata certo: `src/pages/ContasPagar/components/List.tsx:189-202`, com "Tentar novamente" |
| Detalhe do título a receber | `src/components/contas-receber/ContaReceberDetailDrawer.tsx:105, 123, 140, 157, 173` | 5 consultas leem só `data`: histórico, anexos, cobranças, acordos e boletos somem sem aviso, inclusive durante a carga |
| Dashboard a receber | `src/pages/DashboardReceber.tsx:75` | Indicadores calculados sobre lista vazia, na carga e no erro |
| BI | `src/pages/BI.tsx:37-53` | 6 consultas sem carregando e sem erro |
| Fluxo de caixa contábil | `src/components/demonstrativos/FluxoCaixaContabil.tsx:13-17` | Demonstrativo zerado |
| Tesouraria centralizada | `src/components/tesouraria/TesourariaCentralizada.tsx:28-33` | O carregando só cobre empresas e contas; o saldo projetado aparece antes de pagar e receber chegarem |
| Consolidação multi-CNPJ | `src/components/tesouraria/ConsolidacaoMultiCNPJ.tsx:43-50` | Carregando correto; no erro, totais zerados |
| Conciliação (painel) | `src/components/conciliacao/ConciliacaoDashboard.tsx:25, 37, 49` | Percentuais em 0% |
| Vendedores (painel) | `src/components/vendedores/VendedorDashboard.tsx:11-13` | Totais zerados |
| Métricas tributárias | `src/components/reforma-tributaria/DashboardMetricasTributarias.tsx:60-63` | Totais zerados |
| Exportação SPED | `src/components/reforma-tributaria/ExportacaoSPED.tsx:76-78` | Operações, créditos e apurações viram `[]`; o arquivo é gerado e baixado mesmo assim (129-160). O aviso existente (166) fala de limitação do gerador, não da falha de leitura |
| Relatórios | `src/pages/Relatorios.tsx:114-136` | 7 consultas só com `isLoading` |
| Movimentações | `src/pages/Movimentacoes.tsx:158, 208` | Lista e totais sem erro |
| Assinaturas Asaas | `src/components/asaas/AssinaturasListPanel.tsx:68-83`, vazio em 127 | "Nenhuma assinatura" |
| Trilha de auditoria | `src/pages/AuditLogs.tsx:38-60`, contadores em 158-161 | Trilha vazia e contadores em 0 |
| Barramento (admin) | `src/pages/admin/AdminBarramento.tsx:47-57` | 4 consultas; na falha de destinos, a tela conclui "sem rota" (57) |
| Saúde do sistema | `src/pages/AdminSystemHealth.tsx:47, 58, 76, 90` | Monitor de saúde sem aviso da própria falha |
| Cabeçalho e menu | `src/components/layout/Header.tsx:69, 80`; `src/components/layout/sidebar/MobileBottomNav.tsx:16`; `src/components/layout/sidebar/SidebarNavGroups.tsx:29-32` | Contadores somem sem aviso |

A lista completa por tela está no Anexo A (163 linhas). Em 20 desses arquivos também não há nenhum indício de tratamento de vazio.

## 3. Mutações sem retorno

**Falha.** Coberta: `src/lib/queryClient.ts:67-77` mostra "Não foi possível concluir a operação" quando a mutação não tem `onError` próprio. Das 446 mutações, 350 tratam o erro, 82 dependem desse aviso e 15 o silenciam porque a tela trata. Não encontrei mutação disparada pelo usuário que falhe em silêncio. Exceções de fundo: `src/components/profile/VerificacaoEmailCard.tsx:58` e `src/hooks/useAuditLog.ts:17`, só registro em log.

**Sucesso.** 356 têm aviso no próprio hook. Estas 12 não avisam nem no hook nem na tela:

| Ação | Hook | Onde dispara |
|---|---|---|
| Editar ou ligar/desligar regra de roteamento de pagamento (só som) | `src/hooks/financial/useRegrasRoteamento.ts:119` | `src/components/configuracoes/RegrasRoteamentoTab.tsx:77, 176` |
| Ligar/desligar regra de contabilização automática | `src/components/contabilidade/contabilizacao-automatica/useContabilizacaoMutations.ts:110` | `src/components/contabilidade/ContabilizacaoAutomaticaTab.tsx:100` |
| Ligar/desligar regra de conciliação | `src/components/conciliacao/RegrasConciliacaoPanel.tsx:68` | mesma tela, 197 |
| Ligar/desligar provedor SSO | `src/hooks/useSSO.ts:159` | `src/components/admin/sso/SSOProvidersList.tsx:121` |
| Comentar em aprovação (só limpa o campo) | `src/hooks/useAprovacoes.ts:368` | `src/components/aprovacoes/AprovacoesPendentes.tsx:118` |
| Reordenar etapas da régua | `src/hooks/useReguaEtapas.ts:116` | `src/components/cobranca/ReguaEtapasEditor.tsx:174` |
| Ligar/desligar relatório tributário agendado | `src/hooks/useRelatoriosTributariosAgendados.ts:91` | `src/components/tributario/dashboard/RelatoriosAgendadosCard.tsx:170` |
| Marcar alerta como lido | `src/hooks/useAlertas.ts:98` | `src/pages/Alertas.tsx:95, 100` |
| Definir filtro salvo como padrão | `src/hooks/useSavedFilters.ts:179` | `src/components/shared/SavedFiltersBar.tsx:179` |
| Assinar/alterar aviso de filtro | `src/hooks/useSavedFilterSubscriptions.ts:158` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx:260, 275` |
| Definir empresa padrão | `src/hooks/useUserEmpresas.ts:241` | `src/components/auth/EmpresaSelectionGate.tsx:43` |
| Preferências de demonstrativo | `src/hooks/useUserDemonstrativoPreferences.ts:59` | preferências |

Nas de ligar/desligar, o próprio interruptor muda de posição; o risco maior está nas três primeiras, que alteram pagamento e contabilidade.

## 4. Ações destrutivas

### 4.1 Sem confirmação (36)

Um clique executa. Linha do botão ou item de menu.

**Dinheiro e fiscal (16)**

| Ação | Evidência |
|---|---|
| **Cancelar NF-e** autorizada (a mesma ação pede confirmação em `src/components/bling/BlingNFeTab.tsx:200`) | `src/components/nfe/BlingNFePanel.tsx:394`, executa em 105-107 |
| **Cancelar boleto** | `src/pages/Boletos.tsx:303-317` |
| Estornar estoque da NF-e | `src/components/bling/BlingNFeTab.tsx:186` |
| Estornar contas da NF-e | `src/components/bling/BlingNFeTab.tsx:194` |
| Estornar estoque do pedido | `src/components/bling/BlingPedidosPanel.tsx:180` |
| Estornar contas do pedido | `src/components/bling/BlingPedidosPanel.tsx:188` |
| Cancelar pedido (o item logo abaixo, Excluir, confirma) | `src/components/bling/BlingPedidosPanel.tsx:192` |
| Estornar conciliação | `src/pages/ConciliacaoPendentesConteudo.tsx:253` |
| Excluir negativação | `src/components/cobranca/NegativacoesProtestosPanel.tsx:244` |
| Cancelar PER/DCOMP | `src/components/reforma-tributaria/per-dcomp/PerDcompTable.tsx:115` |
| Desvincular NF-e da conta a pagar | `src/pages/tributario/NfeRecebidas.tsx:284` |
| Rejeitar nota auditada | `src/components/contabilidade/elisao/ValidarNotasDialog.tsx:111` |
| Rejeitar crédito | `src/pages/tributario/oportunidades-elisao/AuditoriaTab.tsx:210` |
| Arquivar faturamento | `src/components/tributario/historico/FaturamentoTab.tsx:218` |
| Arquivar folha | `src/components/tributario/historico/FolhaTab.tsx:197` |
| Remover classificação tributária do produto | `src/components/bling/ProdutoCclasstribDialog.tsx:306` |

**Boleto merece atenção especial.** O aviso "Boleto cancelado" sai antes da resposta do servidor, com botão Desfazer. O cancelamento já foi enviado ao Asaas (`src/hooks/useBoletos.ts:350-354`), e o Desfazer só devolve o status local (`updateStatus`). O sistema pode mostrar como ativo um boleto cancelado na origem.

**Acesso e segurança (8)**

| Ação | Evidência |
|---|---|
| Revogar chave de API | `src/pages/admin/ApiManagement.tsx:181` |
| Revogar token SCIM (ícone sem rótulo) | `src/components/admin/sso/ScimTokensTab.tsx:198` |
| Revogar alçada de pagamento | `src/pages/admin/AlcadaPagamentoAdmin.tsx:142` |
| Revogar acesso do cliente ao portal | `src/components/clientes/PortalClientePanel.tsx:108` |
| Encerrar sessão | `src/components/auth/MFASettings.tsx:306` |
| Remover dispositivo conhecido | `src/components/security/KnownDevicesPanel.tsx:165` |
| Revogar convite | `src/pages/organizacoes/Organizacoes.parts.tsx:139` |
| Desativar membro | `src/pages/organizacoes/Organizacoes.parts.tsx:222` |

**Cadastros e configuração (12)**

| Ação | Evidência |
|---|---|
| Excluir contrato | `src/components/contratos/GestaoContratos.tsx:249` |
| Excluir orçamento | `src/pages/Orcamentos.tsx:281` |
| Excluir vendedor | `src/pages/Vendedores.tsx:270` |
| Excluir meta | `src/components/dashboard/MetasFinanceirasPanel.tsx:292` |
| Excluir nível de aprovação | `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:350` |
| Excluir campo customizado | `src/pages/admin/CustomFieldsAdmin.tsx:234` |
| Excluir incentivo fiscal | `src/components/reforma-tributaria/IncentivosFiscaisPanel.tsx:375` |
| Excluir relatório agendado | `src/components/tributario/dashboard/RelatoriosAgendadosCard.tsx:171` |
| Excluir filtro contábil | `src/components/contabilidade/FilterPresetsManager.tsx:111` |
| Remover filtro salvo | `src/components/shared/saved-filters-bar/PresetListItem.tsx:147` |
| Desativar aviso de filtro | `src/components/shared/SubscriptionPopover.tsx:335` |
| Remover alerta de rejeição | `src/components/nfe/AlertasRejeicao.tsx:397` |

Fora da conta: remoção de linhas em formulários ainda não salvos, e centro de custo (`src/pages/CentroCustos.tsx:117-125`), que não confirma mas oferece Desfazer.

### 4.2 Confirma, mas não diz qual item (16)

`src/components/admin/sso/sandbox/SandboxHistory.tsx:255`; `src/components/asaas/AssinaturasListPanel.tsx:191` ("esta assinatura"); `src/components/asaas/ClientesAsaasDialog.tsx:193` ("este cliente"); `src/components/asaas/LinksListPanel.tsx:195`; `src/components/bling/BlingFinanceiroPanel.tsx:351` (estornar baixa) e `:365` (excluir conta); `src/components/bling/BlingNFeTab.tsx:223` ("Cancelar esta NF-e?"); `src/components/bling/BlingPedidosPanel.tsx:224` ("Excluir pedido?"); `src/components/cobranca/ParcelasAcordoDialog.tsx:238`; `src/components/contabilidade/contabilizacao-automatica/RegrasTable.tsx:349`; `src/components/pagamentos-recorrentes/PagamentosRecorrentesList.tsx:158`; `src/components/relatorios/RelatoriosAgendados.tsx:282`; `src/components/integracoes/open-finance/OpenFinanceConsentList.tsx:137`; `src/components/tributario/simulacoes-historico/HistoricoSimulacoesRegimePanel.tsx:233`; `src/pages/Asaas.tsx:381` ("esta cobrança"); `src/pages/ConciliacaoIgnorarDialogs.tsx:31`.

Mostram só o número interno: `src/components/bling/BlingContatosPanel.tsx:384` e `src/components/bling/BlingProdutosPanel.tsx:404`.

### 4.3 Texto da confirmação

- `src/pages/ContasPagar.tsx:301`: título "Purge Command" e botão "Confirmar Purge", em inglês.
- `src/pages/ContasReceberConteudo.tsx:217`: "Exclusão Irreversível… do repositório", linguagem técnica.
- `src/pages/ContasBancarias.tsx:315`: o título diz excluir; o texto diz desativar.
- `src/components/bling/BlingNFeTab.tsx:223`: botão de confirmar chamado "Cancelar", ao lado do botão de desistir.

### 4.4 Mecanismos

Convivem três diálogos de confirmação: `ConfirmDialog` (29 importadores), `ConfirmationDialog` (8) e `AlertDialog` direto (25), mais o hook `useConfirm` (`src/hooks/useConfirm.tsx:25`), usado em 19 arquivos. Não há `window.confirm`. Bons exemplos, citando o item: `src/components/categorias/CategoriaTable.tsx:102`, `src/components/financeiro/AnexoList.tsx:262`, `src/components/security/IpWhitelistPanel.tsx:57-65`.

## 5. Vazios sem orientação

De 428 textos de vazio ("Nenhum…", "Sem dados…", "Ainda não…"):

| Situação | Quantidade |
|---|---|
| Tem botão ou link no próprio bloco | 31 |
| Só texto de orientação | 79 |
| Vazio bom (nenhum erro, alerta ou pendência) | 55 |
| **Nenhuma orientação** | **263** |

Conferi 20 dos 263, espaçados pela lista: os 20 não têm ação nem orientação no bloco. Um deles não é lista vazia (`src/components/admin/PreviewAnomaliaToastDrawer.tsx:297`), e parte trata de filtro sem resultado, onde o que falta é "limpar filtros". O script olha só o bloco do vazio: a tela pode ter um botão "Novo" no topo.

Telas com mais ocorrências: `/contabilidade` 22, `/cobrancas` 12, `/admin/sso` 11, `/admin/telemetria (+1)` 11, `/tributario` 8, `/tributario/oportunidades-elisao` 8, `/bi` 7, `/asaas` 7. "(+N)" indica que o painel aparece em outras N telas.

Exemplo do que falta, com a peça certa já em uso: `<EmptyState>` das telas aparece 35 vezes e 30 não passam `action`, entre elas `src/pages/Clientes.tsx:330`, que diz "Comece adicionando seu primeiro cliente" sem botão no bloco. O modelo bom é `src/pages/Boletos.tsx`, logo após a lista, com "Gere seu primeiro boleto" e botão.

A lista por tela está no Anexo B (90 grupos de tela).

## 6. Formas de carregando e de vazio

### 6.1 Carregando: 11 formas

| Forma | Usos | Arquivos |
|---|---|---|
| `<Skeleton>` | 363 | 178 |
| `<Loader2>` girando | 303 | 220 |
| `animate-pulse` manual (inclui alguns indicadores que não são carga) | 96 | 79 |
| `<RefreshCw>` com `animate-spin` | 53 | n/c |
| Texto "Carregando…" | 43 | 43 |
| `<div>` com borda girando | 6 | 6 |
| `ActionButton` | 4 | 4 |
| `LoadingSkeleton`, `PageLoading`, `TableShimmerSkeleton` | `src/components/ui/loading-skeleton.tsx:21, 253, 277` | 10 importadores |
| Outro `LoadingSkeleton`, só do Bling | `src/components/bling/BlingShared.tsx:47` | módulo Bling |
| `DashboardSkeleton` com 3 internos | `src/components/dashboard/DashboardSkeleton.tsx:56, 96, 145, 187` | dashboard |
| `LoadingState` e `PageSkeleton` locais | `src/components/admin/anomalias-review-queue/QueueStates.tsx:5`; `src/routes/layoutRoutes.tsx:17` | locais |

Há ainda um segundo `Skeleton` em `src/components/ui/lazy-load.tsx:176`, sem importadores.

### 6.2 Vazio

| Forma | Quantidade |
|---|---|
| Vazios feitos à mão (`<p>`, `<div>`, `<TableCell>`) | 392 de 428 (92%) |
| Vazios via `EmptyState` | 36 de 428 (8%) |
| `<EmptyState>` no total, em qualquer título | 41 usos, 29 arquivos |
| `<ErrorState>` | 3 usos, 2 arquivos |
| `<QueryErrorState>` | 14 usos, 13 arquivos |

Componentes de vazio concorrentes: `src/components/ui/empty-state.tsx:125` (com `NoResults` 362, `EmptyTableState` 392 e `NoDataState` 419), `src/components/ui/micro-interactions.tsx:220`, `src/components/admin/anomalias-review-queue/QueueStates.tsx:13`, `src/components/alertas/AlertaComponents.tsx:249`, `src/components/reforma-tributaria/EmptyStateTributario.tsx:135`, `src/components/contabilidade/AuditoriaCFCKpis.tsx:181` e `src/components/cobranca/ReguaStatusPanel.tsx:43`. São **7 implementações**, duas chamadas `EmptyState` dentro de `ui/`.

### 6.3 Comandos

`grep -rhoE '<padrão>' src --include=*.tsx --exclude-dir=__tests__ --exclude=*.test.tsx --exclude=*.stories.tsx | wc -l` para usos e `grep -rlE … | wc -l` para arquivos, com os padrões `<Loader2`, `<Skeleton\b`, `animate-pulse`, `>\s*Carregando[^<]*|["\x60]Carregando`, `<EmptyState`, `<ErrorState`, `<QueryErrorState`, `<QueryBoundary`, `<ActionButton`, e para a borda girando `animate-spin[^"]*border` e variações. `RefreshCw`: `grep -rhoPz '<RefreshCw[^>]*animate-spin' src --include=*.tsx`. As demais contagens vêm de scripts de AST fora do repositório.

## 7. Prioridade sugerida

1. Confirmar cancelamento de NF-e e de boleto, e corrigir o Desfazer do boleto.
2. Confirmar as outras 14 ações de dinheiro e fiscal e as 8 de acesso.
3. Mostrar erro nas telas da seção 2.1, começando por Clientes, Fornecedores e Contas a receber.
4. Estilizar `aria-invalid` nos campos: uma correção em `ui/` atinge todos os formulários.
5. Dar `loading` ao `Button` e unificar carregando, vazio e confirmação.

## Anexo A. Consultas principais sem carregando ou sem erro, por tela

Listagem automática (amostra de 24 conferida: 24 corretas quanto ao erro). Os números são linhas do arquivo. "ok" = todas tratam. "Vazio" = o arquivo tem algum tratamento de lista vazia (indício por texto, não por consulta).

| Tela | Arquivo | Consultas | Sem carregando | Sem erro | Vazio |
|---|---|---|---|---|---|
| `(shell)` | `src/components/layout/Header.tsx` | 69 `useAlertas`; 80 `useAlertasNaoLidos` | 69, 80 | 69, 80 | sim |
| `(shell)` | `src/components/layout/sidebar/SidebarNavGroups.tsx` | 30 `useAlertasNaoLidos`; 31 `useAlertasTributariosCount`; 32 `useWhatsAppUnreadCount` | 30, 31, 32 | 30, 31, 32 | sim |
| `/` | `src/components/dashboard/AlertasOrcamento.tsx` | 15 `useBudgetsWithSpent` | ok | 15 | sim |
| `/` | `src/components/dashboard/DashboardExecutivo.tsx` | 68 `useQuery` | 68 | 68 | sim |
| `/ (+1)` | `src/components/analytics/BenchmarkingSetorial.tsx` | 43 `useQuery` | 43 | 43 | sim |
| `/ (+1)` | `src/components/bling/BlingFinanceiroPanel.tsx` | 47 `useBlingFinanceiro`; 56 `useBlingFormasPagamento`; 61 `useBlingContasContabeis`; 66 `useBlingCategoriasFinanceiras`; 71 `useBlingBorderos` | ok | 47, 56, 61, 66, 71 | sim |
| `/ (+1)` | `src/components/bling/BlingNFeTab.tsx` | 52 `useBlingNFe` | ok | 52 | sim |
| `/ (+1)` | `src/components/dashboard/CentroAcoesInteligentes.tsx` | 43 `useAcoesRecomendadas` | ok | 43 | sim |
| `/ (+2)` | `src/components/analytics/InadimplenciaSegmentada.tsx` | 32 `useInadimplenciaPorRamo`; 33 `useInadimplenciaPorVendedor`; 34 `usePrevisoesInadimplencia` | ok | 32, 33, 34 | sim |
| `/ (+2)` | `src/components/dashboard/MetasFinanceirasPanel.tsx` | 45 `useMetasFinanceiras`; 46 `useRealizadoMetas`; 50 `useHistoricoScoreSaude`; 51 `useRecomendacoesIA` | 50, 51 | 45, 46, 50, 51 | sim |
| `/admin/alcada-pagamento` | `src/pages/admin/AlcadaPagamentoAdmin.tsx` | 45 `usePapeisAlcadaPagamento`; 46 `useUsuariosParaAlcada` | 46 | 45, 46 | sim |
| `/admin/api` | `src/pages/admin/ApiManagement.tsx` | 52 `useApiKeys` | ok | 52 | sim |
| `/admin/auditoria-ia` | `src/components/auth/EmpresaGuard.tsx` | 31 `useTemVinculoAtivo` | 31 | 31 | sim |
| `/admin/barramento` | `src/pages/admin/AdminBarramento.tsx` | 47 `useBarramentoResumo`; 48 `useBarramentoDestinos`; 49 `useBarramentoFila`; 50 `useBarramentoEntradaErros` | ok | 47, 48, 49, 50 | sim |
| `/admin/bloat-monitor` | `src/pages/admin/AdminBloatMonitor.tsx` | 88 `useQuery`; 98 `useQuery` | ok | 88, 98 | sim |
| `/admin/campos-customizados` | `src/pages/admin/CustomFieldsAdmin.tsx` | 61 `useCustomFieldDefinitions` | ok | 61 | sim |
| `/admin/compliance` | `src/components/admin/FiscalHealthBadge.tsx` | 76 `useQuery` | 76 | 76 | sim |
| `/admin/compliance` | `src/components/compliance/ComplianceKpis.tsx` | 7 `useComplianceKpis` | ok | 7 | ✗ |
| `/admin/compliance` | `src/components/compliance/EvidenciasTab.tsx` | 52 `useEvidenciasPacotes` | ok | 52 | sim |
| `/admin/compliance` | `src/components/compliance/TrilhaTable.tsx` | 90 `useTrilhaAuditoria`; 95 `useQuery` | 95 | 90, 95 | sim |
| `/admin/edge-health (+1)` | `src/pages/AdminEdgeHealth.tsx` | 59 `useQuery`; 70 `useQuery` | 70 | 59, 70 | sim |
| `/admin/erros-frontend` | `src/components/admin/SilenciamentosExpirando.tsx` | 25 `useSilenciamentosExpirando` | 25 | ok | sim |
| `/admin/insights-ia` | `src/components/insights-ia/AprendizadoMetricasTab.tsx` | 40 `useMetricasAprendizadoIA` | ok | 40 | sim |
| `/admin/insights-ia` | `src/components/insights-ia/InsightsIAKpis.tsx` | 9 `useInsightsIAKpis` | ok | 9 | ✗ |
| `/admin/scim-audit` | `src/pages/admin/ScimAudit.tsx` | 59 `useQuery`; 72 `useQuery` | 59 | 59, 72 | sim |
| `/admin/sso` | `src/components/admin/sso/SSOMetricsPanel.tsx` | 39 `useSSOLoginAttempts`; 40 `useSSOProviders` | 40 | 39, 40 | sim |
| `/admin/sso` | `src/components/admin/sso/SSOSandboxPanel.tsx` | 37 `useSSOProviders` | 37 | 37 | sim |
| `/admin/sso` | `src/components/admin/sso/SSOWizardDialog.tsx` | 46 `useSSORoleMappings` | 46 | 46 | ✗ |
| `/admin/sso` | `src/components/admin/sso/ScimTokensTab.tsx` | 48 `useScimTokens` | 48 | 48 | sim |
| `/admin/sso` | `src/components/admin/sso/sandbox/SandboxBulkPanel.tsx` | 43 `useSSOProviders` | 43 | 43 | sim |
| `/admin/sso` | `src/components/admin/sso/sandbox/SandboxHistory.tsx` | 50 `useSSOProviders`; 59 `useSSOSandboxRuns` | 50 | 50, 59 | sim |
| `/admin/sso-jit-events` | `src/pages/admin/SSOJitEvents.tsx` | 84 `useSSOJitEvents`; 92 `useSSOProviders` | 92 | 84, 92 | sim |
| `/admin/system-health (+1)` | `src/components/admin/AuditoriaTributariaTab.tsx` | 52 `useQuery` | ok | 52 | sim |
| `/admin/system-health (+1)` | `src/components/admin/AutomacoesTab.tsx` | 62 `useQuery`; 73 `useQuery` | ok | 62, 73 | sim |
| `/admin/system-health (+1)` | `src/components/admin/SLOPanel.tsx` | 68 `useSLOMetrics` | ok | 68 | sim |
| `/admin/system-health (+1)` | `src/pages/AdminSystemHealth.tsx` | 47 `useQuery`; 58 `useQuery`; 76 `useQuery`; 90 `useQuery` | 47, 58, 76, 90 | 47, 58, 76, 90 | ✗ |
| `/admin/system-health (+2)` | `src/components/admin/AnomaliaPreferencesDialog.tsx` | 63 `useQuery` | 63 | 63 | sim |
| `/admin/system-health (+2)` | `src/components/admin/AnomaliaToastHistorico.tsx` | 56 `useQuery` | ok | 56 | sim |
| `/admin/system-health (+2)` | `src/components/admin/AnomaliasDetectadasPanel.tsx` | 45 `useAnomaliasCriticasCount`; 156 `useAnomaliasDetectadas`; 162 `usePendingAnomaliasQueue`; 177 `useAnomaliasReabertasIndex` | 45, 162, 177 | 45, 156, 162, 177 | sim |
| `/admin/telemetria (+1)` | `src/components/admin/telemetry/CoberturaFiscalUFPanel.tsx` | 107 `useQuery` | 107 | 107 | sim |
| `/admin/telemetria (+1)` | `src/components/admin/telemetry/IntegrityAlertsPanel.tsx` | 67 `useQuery` | ok | 67 | sim |
| `/admin/telemetria (+1)` | `src/components/admin/telemetry/PerformanceAlertsPanel.tsx` | 83 `useQuery` | ok | 83 | sim |
| `/admin/telemetria (+1)` | `src/components/admin/telemetry/PerformanceMetrics.tsx` | 10 `useFrontendPerformance24h` | ok | 10 | sim |
| `/admin/telemetria (+1)` | `src/components/admin/telemetry/RetentionHistoryPanel.tsx` | 50 `useQuery` | ok | 50 | sim |
| `/admin/telemetria (+1)` | `src/pages/AdminTelemetria.tsx` | 86 `useQuery` | ok | 86 | sim |
| `/aprovacoes` | `src/components/aprovacoes/AprovacoesPendentes.tsx` | 43 `useSolicitacoesPendentes`; 87 `useComentariosAprovacao` | 87 | 43, 87 | sim |
| `/aprovacoes` | `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx` | 39 `useConfiguracaoAprovacaoEditavel`; 42 `useFluxosNiveis` | ok | 39, 42 | sim |
| `/aprovacoes` | `src/components/aprovacoes/HistoricoAprovacoes.tsx` | 33 `useSolicitacoesAprovacao` | ok | 33 | sim |
| `/aprovacoes` | `src/components/aprovacoes/PasswordResetApprovals.tsx` | 41 `useQuery` | ok | 41 | sim |
| `/asaas` | `src/components/asaas/AssinaturasListPanel.tsx` | 68 `useQuery` | ok | 68 | sim |
| `/asaas` | `src/components/asaas/WebhooksLogPanel.tsx` | 40 `useWebhooksLog`; 41 `useWebhooksRecentes` | 41 | 40, 41 | sim |
| `/asaas (+1)` | `src/components/asaas/NovaCobrancaDialog.tsx` | 64 `useQuery` | 64 | 64 | ✗ |
| `/audit-logs` | `src/pages/AuditLogs.tsx` | 38 `useQuery` | ok | 38 | sim |
| `/audit-sso-profile-sync (+1)` | `src/pages/admin/AuditSsoProfileSync.tsx` | 38 `useSsoProfileSyncEvents`; 47 `useSSOJitEvents` | ok | 38, 47 | sim |
| `/benchmarking` | `src/pages/BenchmarkingSetorial.tsx` | 59 `useContasPagar`; 61 `useContasReceber` | 59, 61 | 59, 61 | sim |
| `/bi` | `src/components/analytics/HistoricoAnalisesPreditivasPanel.tsx` | 9 `useHistoricoAnalisesPreditivas` | ok | 9 | sim |
| `/bi` | `src/components/bi/FuturisticDashboard.tsx` | 122 `useHistoricoScoreSaude` | 122 | 122 | sim |
| `/bi` | `src/pages/BI.tsx` | 38 `useContasPagar`; 40 `useContasReceber` | 38, 40 | 38, 40 | sim |
| `/bling` | `src/components/bling/BlingContatosPanel.tsx` | 70 `useBlingContatos` | ok | 70 | sim |
| `/bling` | `src/components/bling/BlingEstoquePanel.tsx` | 48 `useBlingEstoque`; 49 `useBlingDepositos` | ok | 48, 49 | sim |
| `/bling` | `src/components/bling/BlingLogisticaPanel.tsx` | 78 `useBlingLogisticas`; 83 `useBlingRemessas`; 88 `useBlingObjetos`; 93 `useBlingServicosLogistica` | ok | 78, 83, 88, 93 | sim |
| `/bling` | `src/components/bling/BlingPedidosPanel.tsx` | 52 `useBlingPedidos` | ok | 52 | sim |
| `/bling` | `src/components/bling/BlingProdutosPanel.tsx` | 72 `useBlingProdutos`; 74 `useBlingVariacoes` | ok | 72, 74 | sim |
| `/bling` | `src/components/bling/BlingWebhooksPanel.tsx` | 38 `useBlingWebhookEvents`; 39 `useBlingSyncLogs` | 39 | 38, 39 | sim |
| `/bling` | `src/components/bling/ProdutoCclasstribDialog.tsx` | 72 `useBlingProdutoDetail` | 72 | 72 | sim |
| `/bling` | `src/pages/Bling.tsx` | 38 `useBlingStatus` | ok | 38 | ✗ |
| `/boletos` | `src/components/boletos/BoletoGlobalHistory.tsx` | 16 `useHistoricoBoletos` | ok | 16 | sim |
| `/boletos` | `src/components/boletos/NovoBoletoForm.tsx` | 61 `useRbt12PorEmpresa`; 77 `useQuery` | 61, 77 | 61, 77 | ✗ |
| `/boletos (+1)` | `src/components/boletos/BoletoHistorico.tsx` | 21 `useQuery` | ok | 21 | sim |
| `/centro-custos` | `src/components/centros-custo/CentroCustoHistorico.tsx` | 57 `useQuery` | ok | 57 | sim |
| `/centro-custos` | `src/pages/CentroCustos.tsx` | 17 `useAllCentrosCusto` | ok | 17 | sim |
| `/clientes` | `src/components/clientes/ClienteDetailDialog.tsx` | 60 `useQuery` | ok | 60 | sim |
| `/clientes` | `src/pages/Clientes.tsx` | 89 `useClientesPaginated`; 102 `useClientes` | 102 | 89, 102 | sim |
| `/clientes/portal-tokens` | `src/components/clientes/PortalClientePanel.tsx` | 21 `usePortalClienteTokens`; 22 `usePortalClienteAcessos` | 22 | 21, 22 | sim |
| `/cobrancas` | `src/components/cobranca/FilaCobrancasPanel.tsx` | 49 `useFilaCobrancas`; 50 `useExecucoesCobranca`; 55 `useExecucoesReguaCobranca`; 58 `useReguaCobranca`; 60 `useMetricasCobranca` | 58, 60 | 49, 50, 55, 58, 60 | sim |
| `/cobrancas` | `src/components/cobranca/NegativacoesProtestosPanel.tsx` | 53 `useNegativacoes`; 56 `useProtestos` | ok | 53, 56 | sim |
| `/cobrancas` | `src/components/cobranca/WhatsAppHistoryPanel.tsx` | 44 `useWhatsAppCobrancaHistory` | ok | 44 | sim |
| `/cobrancas` | `src/components/financeiro/cobranca/WhatsAppHistoryIA.tsx` | 53 `useWhatsAppConversas` | ok | 53 | sim |
| `/compras` | `src/components/compras/PedidoCompraForm.tsx` | 65 `useQuery`; 76 `useQuery` | 65, 76 | 65, 76 | ✗ |
| `/conciliacao` | `src/components/conciliacao/ConciliacaoAuditPanel.tsx` | 36 `useQuery`; 45 `useQuery`; 56 `useQuery` | 36, 45 | 36, 45, 56 | ✗ |
| `/conciliacao` | `src/components/conciliacao/ConciliacaoDashboard.tsx` | 25 `useQuery`; 37 `useQuery`; 49 `useQuery` | 25, 37, 49 | 25, 37, 49 | ✗ |
| `/conciliacao` | `src/components/conciliacao/ConciliacaoRetroativaPanel.tsx` | 40 `useQuery` | ok | 40 | sim |
| `/conciliacao` | `src/components/conciliacao/ExtratoBancarioPanel.tsx` | 13 `useExtratoBancario` | ok | 13 | sim |
| `/conciliacao` | `src/components/conciliacao/PendenciasConciliacaoCard.tsx` | 25 `usePendenciasConciliacaoAntigas`; 26 `useAlertasPendenciaConciliacaoAbertos` | 26 | 25, 26 | sim |
| `/conciliacao` | `src/components/conciliacao/SessoesConciliacaoPanel.tsx` | 17 `useConciliacoes` | ok | 17 | sim |
| `/conciliacao (+1)` | `src/components/conciliacao/ExtratoLayoutCsvEditor.tsx` | 31 `useQuery` | 31 | 31 | sim |
| `/conciliacao (+1)` | `src/components/conciliacao/ExtratoPreviewStep.tsx` | 52 `useQuery` | 52 | 52 | sim |
| `/configuracoes` | `src/components/configuracoes/RegrasBloqueioDuplicidadePanel.tsx` | 43 `useConfiguracaoDuplicidadeAtiva` | 43 | 43 | sim |
| `/configuracoes` | `src/components/configuracoes/RegrasRoteamentoTab.tsx` | 38 `useContasBancariasSelect` | 38 | 38 | sim |
| `/configuracoes (+1)` | `src/components/cobranca/ReguaCobrancaConfig.tsx` | 97 `useReguaCobranca`; 98 `useTemplatesCobranca` | 98 | 97, 98 | sim |
| `/configuracoes (+1)` | `src/components/cobranca/ReguaEtapasEditor.tsx` | 62 `useReguaCobranca`; 63 `useTemplatesCobranca` | 63 | 62, 63 | sim |
| `/configuracoes (+1)` | `src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx` | 55 `useQuery` | 55 | 55 | ✗ |
| `/configuracoes (+1)` | `src/components/configuracoes/SecuritySettings.tsx` | 78 `useQuery`; 95 `useQuery`; 110 `useQuery` | 110 | 78, 95, 110 | sim |
| `/configuracoes (+1)` | `src/components/contratos/GestaoContratos.tsx` | 37 `useContratos` | ok | 37 | sim |
| `/configuracoes (+1)` | `src/components/integracoes/OpenFinancePanel.tsx` | 41 `useQuery` | 41 | 41 | sim |
| `/configuracoes (+2)` | `src/components/conciliacao/RegrasConciliacaoPanel.tsx` | 50 `useQuery` | ok | 50 | sim |
| `/configuracoes/notificacoes/historico` | `src/pages/configuracoes/HistoricoNotificacoes.tsx` | 81 `useQuery` | ok | 81 | sim |
| `/configuracoes/notificacoes/sino` | `src/pages/configuracoes/SinoNotificacoesFiltros.tsx` | 48 `useQuery` | ok | 48 | sim |
| `/configuracoes/preferencias` | `src/pages/configuracoes/MinhasPreferencias.tsx` | 24 `useQuery` | ok | 24 | sim |
| `/configuracoes/privacidade` | `src/pages/CentroPrivacidadeLGPD.tsx` | 66 `useSolicitacoesLGPD` | ok | 66 | sim |
| `/contabilidade` | `src/components/contabilidade/AuditoriaLancamentosPanel.tsx` | 67 `useAuditoriaLancamentos` | ok | 67 | sim |
| `/contabilidade` | `src/components/contabilidade/IndicesTab.tsx` | 54 `useSerieIndices` | ok | 54 | sim |
| `/contabilidade` | `src/components/contabilidade/LancamentosTab.tsx` | 56 `useLancamentosContabeis` | ok | 56 | ✗ |
| `/contabilidade` | `src/components/contabilidade/PlanoContasTab.tsx` | 60 `usePlanoContaHistory` | ok | 60 | sim |
| `/contabilidade` | `src/components/contabilidade/SpedEcfHistorico.tsx` | 33 `useSpedEcfHistorico` | ok | 33 | sim |
| `/contabilidade` | `src/components/contabilidade/VerificacaoIntegracoesPanel.tsx` | 47 `useVerificacaoIntegracoes` | ok | 47 | sim |
| `/contabilidade` | `src/components/contabilidade/dre-balanco/LancamentosDrillDown.tsx` | 58 `useLancamentosContabeis` | ok | 58 | sim |
| `/contabilidade` | `src/components/contabilidade/elisao/ElisaoFiscalTab.tsx` | 54 `useQuery`; 68 `useQuery`; 82 `useQuery`; 102 `useQuery` | 54, 68, 82, 102 | 54, 68, 82, 102 | sim |
| `/contabilidade` | `src/pages/Contabilidade.tsx` | 129 `useSpedContabilHistorico` | 129 | 129 | sim |
| `/contas-bancarias` | `src/pages/ContasBancarias.tsx` | 66 `useContasBancarias`; 67 `useEmpresas` | 67 | 66, 67 | sim |
| `/contas-pagar` | `src/components/contas-pagar/ContaPagarFormFields.tsx` | 64 `useRbt12PorEmpresa` | 64 | 64 | ✗ |
| `/contas-pagar (+1)` | `src/components/common/VersionHistory.tsx` | 25 `useQuery` | ok | 25 | sim |
| `/contas-pagar (+1)` | `src/components/financeiro/AnexoList.tsx` | 24 `useQuery` | ok | 24 | sim |
| `/contas-pagar (+2)` | `src/components/financeiro/BankAccountSwitcher.tsx` | 34 `useBankAccounts` | ok | 34 | sim |
| `/contas-receber` | `src/components/contas-receber/ContaReceberDetailDrawer.tsx` | 105 `useQuery`; 123 `useQuery`; 140 `useQuery`; 157 `useQuery`; 173 `useQuery` | 105, 123, 140, 157, 173 | 105, 123, 140, 157, 173 | sim |
| `/contas-receber` | `src/components/contas-receber/ContaReceberFormFields.tsx` | 41 `useRbt12PorEmpresa` | 41 | 41 | sim |
| `/contas-receber (+1)` | `src/components/cobranca/ParcelasAcordoDialog.tsx` | 63 `useQuery` | ok | 63 | sim |
| `/dashboard-receber` | `src/pages/DashboardReceber.tsx` | 75 `useContasReceber` | 75 | 75 | sim |
| `/demonstrativos` | `src/components/demonstrativos/BalancoDesequilibrioIndicator.tsx` | 43 `useLancamentosContabeis` | ok | 43 | sim |
| `/demonstrativos` | `src/components/demonstrativos/FluxoCaixaContabil.tsx` | 13 `useContasReceber`; 15 `useContasPagar` | 13, 15 | 13, 15 | ✗ |
| `/empresas` | `src/components/empresas/EmpresaForm.tsx` | 185 `useSiglaSugerida` | 185 | 185 | sim |
| `/empresas` | `src/pages/Empresas.tsx` | 43 `useContasBancarias` | 43 | 43 | sim |
| `/expert` | `src/pages/Expert.tsx` | 60 `useExpertConversations`; 61 `useExpertMessages` | 61 | 60, 61 | sim |
| `/fluxo-caixa (+1)` | `src/components/simuladores/SimuladorAntecipacao.tsx` | 47 `useQuery` | 47 | 47 | sim |
| `/fornecedores` | `src/components/fornecedores/ChavePixFornecedorCard.tsx` | 76 `useTenhoPapelDeAlcada` | 76 | 76 | sim |
| `/fornecedores` | `src/components/fornecedores/FornecedorDetailDialog.tsx` | 56 `useQuery` | ok | 56 | sim |
| `/fornecedores` | `src/pages/Fornecedores.tsx` | 86 `useFornecedoresPaginated`; 99 `useFornecedores` | 99 | 86, 99 | sim |
| `/integracoes` | `src/components/integracoes/BitrixWebhookPanel.tsx` | 48 `useQuery` | ok | 48 | sim |
| `/inteligencia` | `src/components/dashboard/HealthScoreCard.tsx` | 38 `useHealthScoreOperacional` | ok | 38 | sim |
| `/inteligencia` | `src/components/dashboard/PlanosAcaoPanel.tsx` | 63 `usePlanosAcao` | ok | 63 | sim |
| `/inteligencia` | `src/pages/InteligenciaOperacional.tsx` | 22 `useDadosAlertasPreditivos` | 22 | 22 | ✗ |
| `/meu-perfil` | `src/components/profile/SsoProfileSyncBanner.tsx` | 31 `useLastSsoProfileSync` | ok | 31 | sim |
| `/meu-perfil` | `src/components/profile/VerificacaoEmailCard.tsx` | 43 `useQuery` | ok | 43 | sim |
| `/movimentacoes` | `src/pages/Movimentacoes.tsx` | 158 `useMovimentacoes`; 208 `useQuery` | 208 | 158, 208 | sim |
| `/organizacoes` | `src/pages/organizacoes/Organizacoes.tsx` | 56 `useOrganizacoes` | ok | 56 | sim |
| `/pix-hub` | `src/components/pix-hub/AprovacaoRapidaMobile.tsx` | 29 `useSolicitacoesPendentes` | ok | 29 | sim |
| `/pix-hub` | `src/components/pix-hub/PixDashboardRealtime.tsx` | 24 `useQuery`; 39 `useQuery` | ok | 24, 39 | sim |
| `/pix-hub` | `src/components/pix-hub/PixTemplates.tsx` | 43 `usePixTemplates` | ok | 43 | sim |
| `/reforma-tributaria` | `src/components/reforma-tributaria/ObrigacoesAcessorias.tsx` | 70 `useEntregasObrigacoes` | 70 | 70 | sim |
| `/reforma-tributaria (+1)` | `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx` | 22 `useRegimesEspeciaisEmpresa` | ok | 22 | sim |
| `/relatorios` | `src/components/relatorios/RelatorioDrillDown.tsx` | 40 `useQuery`; 91 `useQuery`; 149 `useQuery` | ok | 40, 91, 149 | ✗ |
| `/relatorios` | `src/components/relatorios/RelatoriosResumosSemanais.tsx` | 19 `useResumosSemanais` | ok | 19 | sim |
| `/relatorios` | `src/pages/Relatorios.tsx` | 114 `useComparativoPeriodos`; 118 `useFluxoMensal`; 119 `useDespesasPorCategoria`; 121 `useReceitasPorCliente`; 125 `useInadimplenciaPorMes`; 129 `useRelatorioKPIs`; 134 `useRelatorioDetalhado` | ok | 114, 118, 119, 121, 125, 129, 134 | sim |
| `/seguranca` | `src/components/security/EventosSegurancaTab.tsx` | 74 `useTiposEventoSeguranca` | 74 | 74 | sim |
| `/seguranca` | `src/components/security/GeoRestrictionPanel.tsx` | 70 `useQuery`; 84 `useQuery` | ok | 70, 84 | sim |
| `/status` | `src/pages/StatusPage.tsx` | 20 `useQuery` | 20 | 20 | sim |
| `/tesouraria` | `src/components/tesouraria/ConsolidacaoMultiCNPJ.tsx` | 45 `useContasPagar`; 47 `useContasReceber` | ok | 45, 47 | ✗ |
| `/tesouraria` | `src/components/tesouraria/FluxoInterEmpresas.tsx` | 17 `useQuery` | ok | 17 | sim |
| `/tesouraria` | `src/components/tesouraria/TesourariaCentralizada.tsx` | 30 `useContasPagar`; 32 `useContasReceber` | 30, 32 | 30, 32 | ✗ |
| `/tributario` | `src/components/tributario/dashboard/CalculadoraWidget.tsx` | 17 `useQuery` | 17 | 17 | sim |
| `/tributario` | `src/components/tributario/dashboard/ConformidadeFiscalCard.tsx` | 30 `useConformidadeFiscal` | 30 | 30 | ✗ |
| `/tributario` | `src/components/tributario/dashboard/ConformidadeTendenciaWidget.tsx` | 73 `useConformidadeSnapshotsDaEmpresa` | ok | 73 | sim |
| `/tributario/calculadora` | `src/components/tributario/calculadora/HistoricoCenariosCalculadora.tsx` | 21 `useQuery` | 21 | 21 | sim |
| `/tributario/calculadora` | `src/pages/tributario/CalculadoraTributaria.tsx` | 42 `useCalculadoraDadosReais` | ok | 42 | ✗ |
| `/tributario/certificados-digitais` | `src/components/tributario/CertificadosDigitaisTab.tsx` | 67 `useCertificadosDigitais` | ok | 67 | sim |
| `/tributario/glossario` | `src/pages/tributario/GlossarioTributario.tsx` | 14 `useQuery` | ok | 14 | sim |
| `/tributario/ipi-iss` | `src/pages/tributario/IssSimulador.tsx` | 41 `useCatalogoIssMunicipal` | 41 | 41 | sim |
| `/tributario/nfe-recebidas` | `src/components/tributario/NfeVinculoDialog.tsx` | 28 `useSugestoesContaPagar` | ok | 28 | sim |
| `/tributario/nfe-recebidas` | `src/pages/tributario/NfeRecebidas.tsx` | 70 `useNfeRecebidas` | ok | 70 | sim |
| `/tributario/obrigacoes` | `src/pages/tributario/ObrigacoesAcessorias.tsx` | 76 `useEntregasObrigacoes` | ok | 76 | sim |
| `/tributario/sefaz-observabilidade` | `src/pages/tributario/SefazObservabilidade.tsx` | 46 `useSefazObservability` | ok | 46 | sim |
| `/usuarios` | `src/pages/Usuarios.tsx` | 85 `useQuery` | ok | 85 | sim |
| `/vendedores` | `src/components/vendedores/VendedorDashboard.tsx` | 13 `useContasReceber` | 13 | 13 | sim |

## Anexo B. Vazios sem ação nem orientação, por tela

Listagem automática (amostra de 20 conferida).

| Tela | Qtde | Ocorrências |
|---|---|---|
| `(sem rota)` | 2 | `src/pages/tributario/oportunidades-elisao/CatalogoTab.tsx:65` Nenhuma estratégia cadastrada no catálogo.<br>`src/pages/tributario/oportunidades-elisao/CatalogoTab.tsx:122` Nenhuma estratégia corresponde ao filtro. |
| `(shell)` | 2 | `src/components/layout/DownloadsTray.tsx:87` Nenhum download ainda. Os arquivos gerados aparecem aqui, mesmo em outra tela.<br>`src/components/layout/Header.tsx:255` Sem notificações |
| `/` | 2 | `src/components/dashboard/SaldoPorBancoCard.tsx:56` Nenhuma conta bancária<br>`src/components/dashboard/TopClientesLeaderboard.tsx:52` Nenhum dado disponível |
| `/ (+1)` | 2 | `src/components/bling/BlingFinanceiroPanelFinanceiro.tsx:118` `Nenhuma conta a ${tipo}`<br>`src/components/bling/BlingNFeTab.tsx:100` Nenhuma NF-e |
| `/ (+2)` | 5 | `src/components/analytics/InadimplenciaSegmentada.tsx:150` Sem dados de inadimplência por ramo<br>`src/components/analytics/InadimplenciaSegmentada.tsx:251` Sem dados de vendedores<br>`src/components/analytics/PredicaoTab.tsx:119` Sem previsões registradas para plotar.<br>`src/components/analytics/PredicaoTab.tsx:168` Nenhuma previsão de risco registrada para este ramo.<br>`src/components/dashboard/MetasFinanceirasPanel.tsx:415` Sem movimentação no mês |
| `/admin/alcada-pagamento` | 1 | `src/pages/admin/AlcadaPagamentoAdmin.tsx:116` Nenhum papel de alçada atribuído. Sem isso, nenhum pagamento a fornecedor pode s |
| `/admin/api` | 1 | `src/pages/admin/ApiManagement.tsx:157` Nenhuma chave de API gerada. |
| `/admin/barramento` | 2 | `src/components/admin/barramento/FilaSaidaBarramento.tsx:118` Nenhuma entrega neste estado.<br>`src/components/admin/barramento/RotasBarramento.tsx:122` Nenhuma rota cadastrada. |
| `/admin/bloat-monitor` | 5 | `src/components/admin/BloatTrendCard.tsx:107` Nenhum retrato diário de<br>`src/components/admin/IndexUsagePanel.tsx:98` Nenhum retrato de índice registrado ainda.<br>`src/components/admin/IndexUsagePanel.tsx:142` Nenhum índice corresponde ao filtro.<br>`src/pages/admin/AdminBloatMonitor.tsx:310` Nenhuma tabela encontrada.<br>`src/pages/admin/AdminBloatMonitor.tsx:373` Nenhum registro em query_telemetry para operation = 'bloat_monitor'. |
| `/admin/campos-customizados` | 1 | `src/pages/admin/CustomFieldsAdmin.tsx:186` Nenhum campo customizado definido. |
| `/admin/compliance` | 3 | `src/components/compliance/DecisoesRegimeTrilha.tsx:267` Nenhuma decisão de regime registrada.<br>`src/components/compliance/EvidenciasTab.tsx:281` Nenhum pacote encontrado.<br>`src/components/compliance/TrilhaTable.tsx:277` Nenhum evento encontrado. |
| `/admin/erros-frontend` | 1 | `src/pages/admin/AdminErrosFrontend.tsx:216` Nenhuma ocorrência detalhada disponível. |
| `/admin/filtros-compartilhados` | 1 | `src/pages/admin/SharedFiltersAdmin.tsx:228` Nenhum filtro compartilhado encontrado. |
| `/admin/insights-ia` | 5 | `src/components/insights-ia/AprendizadoMetricasTab.tsx:77` Sem dados suficientes<br>`src/components/insights-ia/AprendizadoMetricasTab.tsx:117` Sem dados ainda<br>`src/components/insights-ia/AprendizadoMetricasTab.tsx:156` Nenhuma regra aprendida ainda<br>`src/components/insights-ia/AuditoriaDecisoesTab.tsx:64` Nenhuma decisão registrada ainda<br>`src/components/insights-ia/ConciliacaoHistoricoTab.tsx:117` Nenhum feedback registrado neste filtro |
| `/admin/insights-ia/anomalia/:id` | 1 | `src/components/insights-ia/anomalia/HistoricoContextualCard.tsx:25` Sem dados históricos disponíveis para este tipo de entidade. |
| `/admin/scim-audit` | 1 | `src/pages/admin/ScimAudit.tsx:296` Nenhuma operação encontrada para os filtros selecionados. |
| `/admin/sre` | 2 | `src/components/admin/ManutencaoBancoPanel.tsx:179` Nenhuma tabela particionada no schema public.<br>`src/components/admin/ManutencaoBancoPanel.tsx:313` Nenhuma execução de manutenção registrada ainda. |
| `/admin/sso` | 11 | `src/components/admin/sso/SSOConsistencyPanel.tsx:140` Sem itens neste filtro.<br>`src/components/admin/sso/SSOMetricsPanel.tsx:200` Sem dados ainda<br>`src/components/admin/sso/SSOMetricsPanel.tsx:214` Nenhuma tentativa registrada<br>`src/components/admin/sso/SSOUserGroupsTab.tsx:138` Nenhum registro para os filtros selecionados.<br>`src/components/admin/sso/SSOWizardDialogDominiosEmailPermitidos.tsx:180` Nenhum mapeamento. Usuários receberão o papel padrão.<br>`src/components/admin/sso/ScimTokensTab.tsx:158` Nenhum token SCIM ativo para esta empresa.<br>`src/components/admin/sso/sandbox/RulesAppliedCard.tsx:152` Nenhum role mapping configurado.<br>`src/components/admin/sso/sandbox/RulesAppliedCard.tsx:155` Nenhuma regra para os filtros atuais.<br>`src/components/admin/sso/sandbox/SandboxBulkSummary.tsx:90` Nenhum papel resolvido.<br>`src/components/admin/sso/sandbox/SandboxBulkTable.tsx:111` Nenhum resultado para os filtros atuais.<br>`src/components/admin/sso/sandbox/SandboxHistory.tsx:159` Nenhuma simulação registrada com esses filtros. |
| `/admin/system-health (+1)` | 6 | `src/components/admin/AuditoriaTributariaTab.tsx:165` Nenhum registro encontrado.<br>`src/components/admin/AutomacoesTab.tsx:221` Nenhuma automação P13 encontrada.<br>`src/components/admin/N8nDispatchLogsPanel.tsx:116` Nenhum disparo encontrado com esses filtros.<br>`src/components/admin/N8nDispatchLogsPanel.tsx:117` Nenhum disparo registrado ainda.<br>`src/components/admin/ResumosExecutivosTab.tsx:41` Nenhum resumo gerado ainda.<br>`src/components/admin/SLOPanel.tsx:100` Nenhum snapshot SLO disponível ainda. O primeiro será gerado às 23:55. |
| `/admin/system-health (+2)` | 5 | `src/components/admin/AnomaliaToastHistorico.tsx:150` Sem ações configuradas no momento do disparo<br>`src/components/admin/PreviewAnomaliaToastDrawer.tsx:177` Nenhuma severidade selecionada — nenhum toast será disparado.<br>`src/components/admin/PreviewAnomaliaToastDrawer.tsx:297` Sem ações — apenas leitura.<br>`src/components/admin/anomalia-preferences/SilenciamentoSection.tsx:66` Nenhum centro de custo ativo.<br>`src/components/shared/AdvancedSearchPopover.tsx:221` Nenhuma sugestão para " |
| `/admin/system-health (+3)` | 1 | `src/components/admin/AnomaliaHistoricoSection.tsx:161` Nenhuma mudança registrada ainda. |
| `/admin/telemetria (+1)` | 11 | `src/components/admin/telemetry/CatalogosTributariosHistoryPanel.tsx:114` Nenhum retrato diário registrado ainda. O primeiro ponto será gravado na próxima<br>`src/components/admin/telemetry/CronJobLogsPanel.tsx:97` Nenhuma execução de job registrada nos últimos<br>`src/components/admin/telemetry/CronJobLogsPanel.tsx:178` Nenhuma execução corresponde ao filtro aplicado.<br>`src/components/admin/telemetry/IndicesExcecoesPanel.tsx:218` Nenhuma exceção registrada.<br>`src/components/admin/telemetry/RetentionHistoryPanel.tsx:146` Nenhuma execução de retenção registrada nos últimos<br>`src/components/admin/telemetry/RetentionPoliciesPanel.tsx:198` Nenhuma tabela para os filtros aplicados.<br>`src/components/admin/telemetry/SlowQueryAlertsPanel.tsx:90` Nenhuma captura ainda. O cron capture-slow-queries grava a cada hora.<br>`src/components/admin/telemetry/SlowQueryAlertsPanel.tsx:147` Nenhuma consulta com esse filtro na última captura.<br>`src/components/admin/telemetry/ValidacoesIpGeoPanel.tsx:64` Nenhuma validação registrada.<br>`src/components/admin/telemetry/regras-alerta/HistoricoEnviosTab.tsx:96` Nenhum envio registrado para os filtros escolhidos.<br>`src/pages/admin-telemetria/TelemetriaTable.tsx:139` Nenhuma query lenta registrada |
| `/aprovacoes` | 1 | `src/components/aprovacoes/AprovacoesPendentesConteudo.tsx:102` Nenhum comentário registrado |
| `/asaas` | 7 | `src/components/asaas/AsaasAuditoriaPanel.tsx:205` Nenhum evento para os filtros escolhidos<br>`src/components/asaas/AsaasAuditoriaPanel.tsx:206` Nenhum evento de auditoria registrado<br>`src/components/asaas/AsaasEstatisticasCards.tsx:44` Ainda não há cobranças para calcular estatísticas.<br>`src/components/asaas/ExtratoAsaasPanel.tsx:223` Nenhuma movimentação<br>`src/components/asaas/TransferenciaPixHistoryPanel.tsx:145` Nenhuma transferência encontrada<br>`src/components/asaas/WebhooksLogPanel.tsx:87` Nenhum webhook recebido<br>`src/pages/Asaas.parts.tsx:304` Nenhum evento registrado ainda. |
| `/audit-logs (+2)` | 3 | `src/components/audit/AuditDiffView.tsx:208` Nenhum campo corresponde aos filtros.<br>`src/components/audit/AuditDiffView.tsx:227` Nenhum campo corresponde aos filtros.<br>`src/components/audit/AuditDiffView.tsx:309` Nenhuma alteração corresponde aos filtros. |
| `/audit-logs (+9)` | 1 | `src/components/filters/FilterPreviewChips.tsx:135` Nenhum filtro ativo. |
| `/audit-sso-profile-sync (+1)` | 1 | `src/pages/admin/AuditSsoProfileSync.tsx:261` Nenhum evento SSO encontrado para os filtros aplicados. |
| `/bi` | 7 | `src/components/analytics/HistoricoAnalisesPreditivasPanel.tsx:32` Nenhuma análise preditiva executada<br>`src/components/bi/BICharts.tsx:194` Nenhum dado disponível<br>`src/components/bi/BICharts.tsx:266` Nenhum dado disponível<br>`src/components/bi/BIDrillDown.tsx:86` Nenhum lançamento encontrado para este filtro.<br>`src/components/bi/BIEmpresasTab.tsx:173` Nenhuma empresa cadastrada<br>`src/components/bi/BIEmpresasTab.tsx:394` Nenhuma empresa cadastrada<br>`src/components/bi/FuturisticDashboard.tsx:335` Nenhum cálculo de saúde registrado ainda. |
| `/bitrix24` | 3 | `src/components/bitrix/BitrixClientsTab.tsx:95` Nenhum cliente sincronizado ainda<br>`src/components/bitrix/BitrixMappingTab.tsx:126` Nenhum mapeamento configurado<br>`src/components/bitrix/BitrixSyncLogsTab.tsx:117` Nenhuma sincronização realizada ainda |
| `/bling` | 3 | `src/components/bling/BlingEstoquePanel.tsx:99` Nenhum saldo<br>`src/components/bling/BlingEstoquePanel.tsx:167` Nenhum depósito<br>`src/components/bling/BlingProdutosPanel.tsx:374` Nenhuma variação encontrada. |
| `/boletos (+1)` | 2 | `src/components/boletos/BoletoHistorico.tsx:103` Nenhum evento registrado<br>`src/components/boletos/BoletoPreviewPanel.tsx:199` Nenhum evento registrado no rastreio |
| `/categorias` | 1 | `src/components/categorias/CategoriaTable.tsx:45` Nenhuma categoria encontrada nesta seção. |
| `/centro-custos` | 2 | `src/components/centros-custo/CentroCustoHistorico.tsx:84` Nenhum histórico encontrado para "<br>`src/components/centros-custo/CentroCustoTree.tsx:308` Nenhum centro de custo encontrado |
| `/clientes` | 2 | `src/components/clientes/ClienteDetailDialog.tsx:216` Nenhuma conta encontrada<br>`src/components/clientes/RiscoCreditoCard.tsx:64` Nenhuma análise de risco registrada para este cliente. |
| `/clientes/analise-credito` | 1 | `src/components/clientes/AnaliseCreditoPanel.tsx:131` Nenhuma análise |
| `/clientes/portal-tokens` | 1 | `src/components/clientes/PortalClientePanel.tsx:74` Nenhum token gerado |
| `/cobrancas` | 12 | `src/components/cobranca/AcordosAtivosPanel.tsx:78` Nenhum acordo registrado ainda.<br>`src/components/cobranca/AcordosAtivosPanel.tsx:79` Nenhum acordo encontrado para a busca.<br>`src/components/cobranca/FilaCobrancasPanel.tsx:225` Nenhuma cobrança na fila<br>`src/components/cobranca/FilaCobrancasPanel.tsx:272` Nenhum disparo da régua automática<br>`src/components/cobranca/NegativacoesProtestosPanel.tsx:265` Nenhuma negativação registrada<br>`src/components/cobranca/NegativacoesProtestosPanel.tsx:399` Nenhum protesto registrado<br>`src/components/cobranca/ReguaStatusPanel.tsx:81` Nenhum título na régua ainda.<br>`src/components/cobranca/ReguaStatusPanel.tsx:164` Nenhum disparo registrado.<br>`src/components/cobranca/WhatsAppHistoryPanel.tsx:75` Nenhuma interação via WhatsApp detectada<br>`src/components/cobranca/previsao/PrevisaoClientesList.tsx:53` Nenhum cliente nesta categoria<br>`src/components/financeiro/cobranca/WhatsAppHistoryIA.tsx:145` Nenhuma conversa registrada ainda.<br>`src/pages/Cobrancas.tsx:350` Nenhum devedor encontrado |
| `/compras` | 1 | `src/pages/Compras.tsx:264` Nenhum pedido de compra encontrado. |
| `/conciliacao` | 6 | `src/components/conciliacao/ConciliacaoAuditPanelConteudo.tsx:61` Nenhum registro de auditoria encontrado com os filtros selecionados.<br>`src/components/conciliacao/ConciliacaoSplitDialog.tsx:288` Nenhum lançamento disponível<br>`src/components/conciliacao/SessoesConciliacaoHistorico.tsx:132` Nenhuma transação conciliada nesta conta dentro do período da sessão.<br>`src/components/conciliacao/SessoesConciliacaoHistorico.tsx:229` Nenhuma sessão de conciliação registrada<br>`src/components/conciliacao/SessoesConciliacaoPanel.tsx:40` Nenhuma sessão de conciliação registrada<br>`src/components/conciliacao/ia/HistoricoConciliacaoDialog.tsx:79` Nenhum registro encontrado |
| `/configuracoes` | 3 | `src/components/admin/CronJobsStatus.tsx:155` Nenhuma execução registrada ainda. O job roda diariamente às 06:15 UTC (03:15 de<br>`src/components/configuracoes/CronJobsPanel.tsx:213` Nenhuma tarefa agendada encontrada.<br>`src/components/configuracoes/RegrasRiscoTab.tsx:242` Nenhuma regra corresponde aos filtros. |
| `/configuracoes (+1)` | 6 | `src/components/cobranca/ReguaCobrancaConfig.tsx:228` Nenhuma etapa de régua configurada para esta empresa.<br>`src/components/cobranca/ReguaCobrancaConfig.tsx:491` Nenhum template para esta etapa<br>`src/components/cobranca/ReguaEtapasEditor.tsx:259` Nenhuma régua configurada para esta empresa.<br>`src/components/cobranca/ReguaEtapasSimulacao.tsx:106` Nenhum título em aberto nesta empresa para simular.<br>`src/components/cobranca/ReguaEtapasSimulacao.tsx:193` Nenhuma simulação registrada ainda.<br>`src/components/contratos/GestaoContratos.tsx:213` Nenhum contrato cadastrado |
| `/configuracoes (+2)` | 1 | `src/components/conciliacao/RegrasConciliacaoPanel.tsx:189` Nenhuma regra cadastrada. Regras são criadas automaticamente ao confirmar matche |
| `/configuracoes/filtros-salvos` | 1 | `src/pages/configuracoes/FiltrosSalvos.tsx:186` Nenhuma tela encontrada para " |
| `/configuracoes/notificacoes/historico` | 2 | `src/pages/configuracoes/HistoricoNotificacoes.tsx:241` Nenhuma notificação por aqui ainda.<br>`src/pages/configuracoes/HistoricoNotificacoes.tsx:242` `Nenhuma notificação para o filtro "${filterName}".` |
| `/configuracoes/privacidade` | 3 | `src/components/configuracoes/RetencaoDadosPanel.tsx:100` Nenhuma política de retenção cadastrada. Nada é expurgado automaticamente.<br>`src/components/configuracoes/RetencaoDadosPanel.tsx:150` Nenhuma política corresponde ao filtro.<br>`src/pages/CentroPrivacidadeLGPD.tsx:152` Nenhuma solicitação registrada ainda. |
| `/contabilidade` | 22 | `src/components/contabilidade/AuditoriaCFCPanel.tsx:346` Nenhum código referencial usado em mais de uma conta.<br>`src/components/contabilidade/LivroRazaoTab.tsx:301` Nenhum lançamento nesta conta entre<br>`src/components/contabilidade/PlanoContaHistoryPanel.tsx:163` Nenhuma alteração registrada ainda.<br>`src/components/contabilidade/SpedEcfHistorico.tsx:206` Nenhum arquivo ECF gerado ainda.<br>`src/components/contabilidade/VerificacaoIntegracoesPanel.tsx:171` Nenhum lançamento importado<br>`src/components/contabilidade/VerificacaoIntegracoesPanel.tsx:241` Nenhum lançamento encontrado com os filtros aplicados.<br>`src/components/contabilidade/balancete/BalanceteTable.tsx:51` Nenhuma conta para o período e filtros selecionados.<br>`src/components/contabilidade/contabilizacao-automatica/LogsTable.tsx:35` Nenhum evento processado ainda.<br>`src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:240` Nenhum lançamento automático configurado para este evento.<br>`src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:312` Nenhuma regra compatível encontrada.<br>`src/components/contabilidade/dre-balanco/DreView.tsx:185` Nenhuma receita detalhada<br>`src/components/contabilidade/dre-balanco/LancamentosDrillDown.tsx:199` Nenhum lançamento analítico encontrado<br>`src/components/contabilidade/elisao/ElisaoDashboardCharts.tsx:65` Sem simulações registradas.<br>`src/components/contabilidade/elisao/ElisaoDashboardCharts.tsx:95` Sem simulações registradas.<br>`src/components/contabilidade/elisao/ElisaoStatCards.tsx:55` Sem simulação salva para comparar carga atual e otimizada<br>`src/components/contabilidade/elisao/ValidarNotasDialog.tsx:65` Nenhuma nota auditada encontrada para este NCM.<br>`src/components/contabilidade/indices/IndicesGrid.tsx:46` Nenhum indicador corresponde à busca.<br>`src/components/contabilidade/razao-diario/DiarioTable.tsx:38` Nenhuma partida no período<br>`src/components/contabilidade/razao-diario/RazaoList.tsx:26` Nenhuma conta com movimento<br>`src/components/contabilidade/sped-contabil/SpedHistoricoRow.tsx:384` Nenhuma validação registrada para esta execução.<br>`src/components/contabilidade/sped-ecf-historico/ValidacoesDialog.tsx:59` Nenhuma validação registrada para esta execução.<br>`src/components/contabilidade/validacoes-pre-sped/CategoryList.tsx:23` Nenhum item corresponde a " |
| `/contas-pagar` | 1 | `src/pages/ContasPagar/components/List.tsx:209` Nenhuma conta a pagar cadastrada |
| `/contas-pagar (+1)` | 2 | `src/components/common/VersionHistory.tsx:68` Nenhuma alteração registrada<br>`src/components/financeiro/AnexoList.tsx:230` Nenhum comprovante anexado. |
| `/contas-pagar (+3)` | 1 | `src/components/custom-fields/CustomFieldsPanel.tsx:170` Nenhum campo customizado configurado para este cadastro. Um administrador pode c |
| `/contas-receber` | 7 | `src/components/contas-receber/ContaReceberDetailDrawer.tsx:402` Nenhum boleto gerado<br>`src/components/contas-receber/ContasReceberKanban.tsx:114` Nenhum título<br>`src/components/contas-receber/DrawerAnexosTab.tsx:23` Nenhum anexo encontrado<br>`src/components/contas-receber/DrawerTimelineTab.tsx:65` Nenhum histórico encontrado<br>`src/components/contas-receber/VincularManualmenteDialog.tsx:174` Nenhum título em aberto corresponde a essa busca.<br>`src/components/contas-receber/VincularManualmenteDialog.tsx:175` Nenhum título em aberto disponível para vincular nesta empresa.<br>`src/components/contas-receber/WebhookConfigPanel.tsx:114` Nenhum evento capturado |
| `/dashboard-empresa` | 5 | `src/components/dashboard-empresa/EmpresaCharts.tsx:146` Sem dados<br>`src/components/dashboard-empresa/EmpresaDrillDown.tsx:132` Nenhuma conta bancária cadastrada<br>`src/components/dashboard-empresa/EmpresaDrillDown.tsx:184` Nenhum valor a receber<br>`src/components/dashboard-empresa/EmpresaDrillDown.tsx:222` Nenhum valor a pagar<br>`src/components/dashboard-empresa/EmpresaDrillDown.tsx:249` Nenhuma movimentação recente |
| `/demonstrativos` | 1 | `src/components/demonstrativos/BalancoDesequilibrioIndicator.tsx:138` Nenhum lançamento no período. O desequilíbrio pode vir de saldos anteriores ao m |
| `/expert` | 1 | `src/components/expert/ExpertHistoryPanel.tsx:177` Nenhuma conversa salva ainda |
| `/fluxo-caixa` | 1 | `src/components/fluxo-caixa/ProjecaoDiariaGrid.tsx:62` Nenhuma projeção disponível |
| `/fornecedores` | 2 | `src/components/fornecedores/ChavePixFornecedorCard.tsx:136` Nenhuma chave PIX cadastrada. Sem chave validada, pagamento a este fornecedor fi<br>`src/components/fornecedores/FornecedorDetailDialog.tsx:208` Nenhuma conta encontrada |
| `/integracoes` | 2 | `src/components/integracoes/BitrixEstagiosPanel.tsx:195` Nenhuma etapa mapeada. A exportação de pagamentos usa a etapa WON.<br>`src/components/integracoes/WebhookEventsPanel.tsx:234` Nenhum evento neste filtro |
| `/inteligencia` | 1 | `src/components/dashboard/PlanosAcaoPanel.tsx:160` Nenhum plano de ação encontrado. |
| `/movimentacoes` | 1 | `src/pages/Movimentacoes.tsx:370` Nenhuma movimentação |
| `/notas-fiscais` | 5 | `src/components/nfe/ManifestacoesHistorico.tsx:195` Nenhuma manifestação registrada<br>`src/components/nfe/SefazAnalytics.tsx:327` Sem dados no período<br>`src/components/nfe/SefazAnalytics.tsx:356` Sem dados no período<br>`src/components/nfe/SefazAnalytics.tsx:392` Sem dados de performance<br>`src/components/nfe/sefaz-monitor/SefazMetricsCards.tsx:180` Sem série de medições |
| `/orcamento-evento` | 1 | `src/components/orcamento/OrcamentoCardsView.tsx:54` Nenhum centro de custo encontrado com o filtro selecionado. |
| `/orcamentos` | 1 | `src/pages/Orcamentos.tsx:239` Nenhum orçamento definido para este período. |
| `/organizacoes` | 2 | `src/pages/organizacoes/Organizacoes.parts.tsx:149` Nenhum convite emitido.<br>`src/pages/organizacoes/Organizacoes.parts.tsx:237` Nenhum membro vinculado. |
| `/pix-hub` | 2 | `src/components/pix-hub/PixDashboardRealtime.tsx:198` Nenhuma operação PIX hoje<br>`src/components/pix-hub/PixRecebimento.tsx:105` Nenhuma cobrança PIX emitida recentemente. |
| `/reforma-tributaria` | 5 | `src/components/reforma-tributaria/GestorCreditosTributarios.tsx:361` Nenhum crédito registrado<br>`src/components/reforma-tributaria/ObrigacoesAcessorias.tsx:299` Nenhuma obrigação para o período selecionado<br>`src/components/reforma-tributaria/OperacoesLista.tsx:156` Nenhuma operação registrada<br>`src/components/reforma-tributaria/irpj-csll/IRPJCSLLApuracoesTable.tsx:81` Nenhuma apuração para<br>`src/components/reforma-tributaria/irpj-csll/IRPJCSLLLalurTab.tsx:102` Nenhum prejuízo fiscal registrado |
| `/reforma-tributaria (+1)` | 5 | `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx:233` Nenhum regime especial cadastrado para esta empresa<br>`src/components/reforma-tributaria/SplitPaymentPanel.tsx:286` Nenhuma transação registrada<br>`src/components/reforma-tributaria/per-dcomp/PerDcompTable.tsx:60` Nenhum pedido registrado<br>`src/components/reforma-tributaria/retencoes/DARFsTable.tsx:34` Nenhum DARF gerado<br>`src/components/reforma-tributaria/retencoes/ResumoPorTipoGrid.tsx:38` Nenhuma retenção registrada na competência |
| `/relatorios` | 5 | `src/components/relatorios/RelatoriosAgendadosHistoricoExecucoes.tsx:130` Nenhum registro encontrado com os filtros aplicados<br>`src/components/relatorios/RelatoriosDetalhado.tsx:104` Nenhuma transação encontrada no período.<br>`src/components/relatorios/RelatoriosResumosSemanais.tsx:95` Nenhum resumo gerado ainda.<br>`src/components/relatorios/RelatoriosVisaoGeral.tsx:183` Sem dados de despesas reais<br>`src/components/relatorios/VisualizarRelatorioDialog.tsx:88` Nenhum dado disponível para este relatório. |
| `/seguranca` | 6 | `src/components/auth/MFASettings.tsx:256` Nenhuma sessão ativa encontrada<br>`src/components/auth/MfaSessoesPanel.tsx:88` Nenhuma verificação registrada ainda. Ela aparece aqui depois do próximo login c<br>`src/components/security/GeoBlocksSection.tsx:204` Nenhum país bloqueado<br>`src/components/security/IpWhitelistPanel.tsx:108` Nenhum IP cadastrado<br>`src/components/security/KnownDevicesPanel.tsx:110` Nenhum dispositivo registrado ainda<br>`src/components/security/rate-limit/BlockedIPsTab.tsx:90` Nenhum IP bloqueado |
| `/theme-diagnostics` | 1 | `src/pages/ThemeDiagnostics.tsx:233` Nenhum token não-cor no filtro atual. |
| `/tributario` | 8 | `src/components/tributario/dashboard/ComparativoRegimes.tsx:39` Sem dados para simular<br>`src/components/tributario/dashboard/ConformidadeTendenciaWidget.tsx:140` Nenhuma fotografia de conformidade registrada ainda. O histórico é gerado automa<br>`src/components/tributario/dashboard/DRETributariaPanel.tsx:83` Sem dados para o período.<br>`src/components/tributario/dashboard/OportunidadesElisaoWidget.tsx:35` Nenhuma oportunidade detectada<br>`src/components/tributario/dashboard/ProximosVencimentosTimeline.tsx:27` Nenhum vencimento próximo<br>`src/components/tributario/dashboard/nf-ocr/NotaFiscalOCRDetalhe.tsx:127` Nenhum imposto informado.<br>`src/components/tributario/dashboard/nf-ocr/NotaFiscalOCRDetalhe.tsx:143` Nenhum item extraído.<br>`src/components/tributario/dashboard/nf-ocr/NotasFiscaisOCRLista.tsx:63` Nenhuma NF processada ainda. |
| `/tributario/arquitetura` | 1 | `src/pages/tributario/ArquiteturaModular.tsx:51` nenhuma (módulo base) |
| `/tributario/calculadora` | 1 | `src/components/tributario/calculadora/HistoricoCenariosCalculadora.tsx:49` Nenhum cenário salvo ainda. |
| `/tributario/catalogos-fiscais` | 2 | `src/pages/tributario/CatalogosFiscais.tsx:182` Nenhuma sobreposição necessária — banco e motor idênticos.<br>`src/pages/tributario/CatalogosFiscais.tsx:389` Nenhum protocolo produz efeito no momento. O motor segue operando com a MVA info |
| `/tributario/comparativo-conformidade` | 1 | `src/components/tributario/ComparativoTemporalChart.tsx:116` Ainda não há snapshots de conformidade suficientes para comparar as empresas. |
| `/tributario/consulta-rapida` | 1 | `src/components/tributario/consulta-rapida/SecaoClassificacaoTributaria.tsx:97` Nenhuma classificação vigente para o filtro informado. |
| `/tributario/glossario` | 1 | `src/pages/tributario/GlossarioTributario.tsx:99` Nenhum termo encontrado para sua busca. |
| `/tributario/historico-financeiro` | 2 | `src/components/tributario/historico/FaturamentoTab.tsx:187` Nenhum registro<br>`src/components/tributario/historico/FolhaTab.tsx:177` Nenhum registro |
| `/tributario/historico-simulacoes` | 2 | `src/components/tributario/simulacoes-historico/ComparacaoSimulacoesDialog.tsx:126` Nenhum input diferente: as duas execuções partem dos mesmos dados.<br>`src/components/tributario/simulacoes-historico/ComparacaoSimulacoesDialog.tsx:127` Nenhuma diferença nos campos comparáveis (inputs ilegíveis em algum dos registro |
| `/tributario/icms-st` | 1 | `src/pages/tributario/OperacoesIcmsHistorico.tsx:157` Nenhuma operação encontrada para os filtros informados. |
| `/tributario/incentivos` | 1 | `src/components/tributario/regime-tributario/RegimeTributarioSection.tsx:105` Nenhum regime tributário cadastrado para esta empresa. |
| `/tributario/nfe-recebidas` | 1 | `src/pages/tributario/NfeRecebidas.tsx:248` Nenhuma NF-e recebida encontrada com os filtros atuais. |
| `/tributario/obrigacoes` | 1 | `src/components/tributario/ProjecaoConformidadeCard.tsx:83` Ainda não há competências registradas para projetar a tendência. |
| `/tributario/observabilidade-digest` | 3 | `src/pages/tributario/ObservabilidadeDigest.tsx:195` Nenhum envio registrado no período.<br>`src/pages/tributario/ObservabilidadeDigest.tsx:232` Nenhum descarte no período.<br>`src/pages/tributario/ObservabilidadeDigest.tsx:261` Nenhum destinatário no período. |
| `/tributario/onboarding` | 1 | `src/components/tributario/onboarding/ConvitesContadorLista.tsx:84` Nenhum convite enviado ainda. |
| `/tributario/oportunidades-elisao` | 8 | `src/pages/tributario/oportunidades-elisao/AcoesTab.tsx:19` Nenhuma tarefa de recuperação ativa.<br>`src/pages/tributario/oportunidades-elisao/catalogo/CatalogoEstrategiasTab.tsx:135` Nenhuma estratégia cadastrada no catálogo.<br>`src/pages/tributario/oportunidades-elisao/catalogo/CatalogoEstrategiasTab.tsx:136` Nenhuma estratégia encontrada com os filtros atuais.<br>`src/pages/tributario/oportunidades-elisao/catalogo/EstrategiaDetalheDialog.tsx:70` Nenhum.<br>`src/pages/tributario/oportunidades-elisao/catalogo/EstrategiaDetalheDialog.tsx:83` Nenhum requisito cadastrado.<br>`src/pages/tributario/oportunidades-elisao/regras-creditos/RegraAplicadaCredito.tsx:50` Nenhuma regra registrada neste crédito.<br>`src/pages/tributario/oportunidades-elisao/regras-creditos/RegrasCreditosTab.tsx:142` Nenhuma regra de crédito cadastrada.<br>`src/pages/tributario/oportunidades-elisao/regras-creditos/RegrasCreditosTab.tsx:143` Nenhuma regra encontrada com os filtros atuais. |
| `/tributario/pis-cofins` | 1 | `src/pages/tributario/PisCofinsCreditos.MemoriaTable.tsx:15` Nenhum lançamento no período. |
| `/tributario/projecao-reforma` | 1 | `src/components/reforma-tributaria/ProjecaoReformaPersistencia.tsx:93` Nenhum cenário salvo para esta empresa ainda. |
| `/tributario/sefaz-observabilidade` | 1 | `src/pages/tributario/SefazObservabilidade.tsx:182` Nenhum cursor DFe configurado |
| `/tributario/simulacao-regimes` | 1 | `src/pages/tributario/SimulacaoRegimes.parts.tsx:294` Nenhum snapshot com pendências — histórico íntegro. |
| `/usuarios` | 1 | `src/pages/Usuarios.tsx:346` Nenhum usuário encontrado |
| `/vendedores` | 2 | `src/components/vendedores/VendedorDashboard.tsx:68` Nenhum vendedor cadastrado para exibir performance.<br>`src/pages/Vendedores.tsx:224` Nenhum vendedor cadastrado |

# TEXTOS, FORMATOS E FONTES

Auditoria só da camada visual. Nada do repositório foi alterado; nenhum build ou teste foi rodado.

**Como foi medido.** Os textos vêm de um script que lê a árvore do TypeScript (43.024 textos), sem testes, stories e arquivos gerados. Saem da conta os arquivos que nenhuma tela alcança a partir de `main.tsx` (2.016 de 2.061 arquivos são alcançáveis) e as telas só de desenvolvimento. "Texto visível" = conteúdo, rótulo, dica, placeholder ou aviso: 18.589 ocorrências. Cada linha da tabela do item 1 foi conferida contra o arquivo por script (253 de 253 batem). Scripts: (material de medição, fora do repositório).

## Resumo

| Assunto | Número |
|---|---|
| Textos em inglês com tradução proposta | 253, em 121 arquivos |
| Rotas em que o menu diz um nome e a página outro | 61 de 126 (mais 2 em que o título é a saudação) |
| Botões em Título Com Maiúsculas x em frase | 276 x 324 |
| Percentuais com ponto decimal (`34.3%`) | 188 linhas em 106 arquivos |
| Valores "R$" montados à mão | 124 linhas em 65 arquivos; 60 delas usam `toFixed` (ponto decimal, sem milhar) |
| Funções locais de moeda, além das 2 globais | 29 |
| Avisos de erro que mostram a mensagem técnica | 312 de 750, em 156 arquivos |
| Avisos de erro que dizem o que fazer | 35 de 750 |
| Campos de dinheiro sem máscara | 87 de 87 |
| Campos sem rótulo nem `aria-label` | 105 de 765 |
| Peso `font-black` usado sem estar carregado | 707 usos |

**Mais graves, pela ordem:**

1. Contas a Pagar e Contas a Receber têm cabeçalhos e menus de ação em inglês. Exemplos: "Maturity Horizon", "Purge Record".
2. Os gráficos de Relatórios mostram os meses em inglês (Aug, Sep, Oct, Dec) e a legenda "Exposição ($)" em sistema que só usa real.
3. O botão de criar conta a receber chama-se "Novo Comando".
4. A tela de verificação em duas etapas mostra "C?digo de 6 d?gitos".
5. A mensagem crua do servidor aparece ao dono em pagamento, baixa, boleto e transferência.

Conferido em imagem: `contas_pagar`, `contas_receber` e `relatorios` em 1366, tema escuro (selos em inglês, "0.0%", TOTAL REVENUE/EXPENSES, NET MARGIN, GROWTH INDEX, meses em inglês, "Exposição ($)"); `dashboard` em 1366 ("Liquidity Distribution Node", "Payable Liquidity Matrix", "Elite Entity Leaderboard", "Neural Cost Allocation Matrix"). O resto foi conferido só no código: **não verificado visualmente**. As tabelas de contas a pagar e a receber não apareceram na parte da imagem que abri.

---

## 1. Textos em inglês

**1.1. Contas a pagar**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/pages/ContasPagar.tsx:143 | Payables Optimization | remover o selo (o título já diz "Contas a pagar") |
| src/pages/ContasPagar.tsx:304 | Purge Command | Excluir conta |
| src/pages/ContasPagar.tsx:306 | Confirmar Purge | Excluir |
| src/pages/ContasPagar/components/List.tsx:250 | Supplier / Entity | Fornecedor |
| src/pages/ContasPagar/components/List.tsx:253 | Internal Reference | Descrição |
| src/pages/ContasPagar/components/List.tsx:256 | Gross Value | Valor |
| src/pages/ContasPagar/components/List.tsx:259 | Maturity Horizon | Vencimento |
| src/pages/ContasPagar/components/List.tsx:262 | Operational Unit | Centro de custo |
| src/pages/ContasPagar/components/List.tsx:265 | Governance | Aprovação |
| src/pages/ContasPagar/components/List.tsx:268 | Ledger Status | Situação |
| src/components/contas-pagar/ContasPagarFilters.tsx:70 | Search within payables | Buscar por fornecedor, descrição ou nº |
| src/components/contas-pagar/ContasPagarFilters.tsx:80 | Global Status | Todas as situações |
| src/components/contas-pagar/ContasPagarFilters.tsx:97 | Cost Centers | Todos os centros de custo |
| src/components/contas-pagar/ContasPagarFilters.tsx:114 | Governance Status | Todas as aprovações |
| src/components/contas-pagar/ContasPagarTableRow.tsx:172 | REF: | Nº |
| src/components/contas-pagar/ContasPagarTableRow.tsx:188 | Subscription Flux | Recorrente |
| src/components/contas-pagar/ContasPagarTableRow.tsx:213 | Payment Critical | Pagamento urgente |
| src/components/contas-pagar/ContasPagarTableRow.tsx:287 | Actions | Ações |
| src/components/contas-pagar/ContasPagarTableRow.tsx:290 | Edit Record | Editar |
| src/components/contas-pagar/ContasPagarTableRow.tsx:297 | Version History | Histórico |
| src/components/contas-pagar/ContasPagarTableRow.tsx:306 | Clone Record | Duplicar |
| src/components/contas-pagar/ContasPagarTableRow.tsx:319 | Register Payment | Registrar pagamento |
| src/components/contas-pagar/ContasPagarTableRow.tsx:340 | Request Approval | Pedir aprovação |
| src/components/contas-pagar/ContasPagarTableRow.tsx:349 | Purge Record | Excluir |
| src/components/contas-pagar/ContaPagarForm.tsx:367 | Scan NF | Ler nota fiscal |

**1.2. Contas a receber e cobrança**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/pages/ContasReceberConteudo.tsx:107 | Receivables Governance | remover o selo |
| src/pages/ContasReceberConteudoConteudo.tsx:144 | Entity / Client | Cliente |
| src/pages/ContasReceberConteudoConteudo.tsx:151 | Reference Description | Descrição |
| src/pages/ContasReceberConteudoConteudo.tsx:154 | Nominal Value | Valor |
| src/pages/ContasReceberConteudoConteudo.tsx:163 | Maturity Date | Vencimento |
| src/pages/ContasReceberConteudoConteudo.tsx:172 | Delay | Atraso |
| src/pages/ContasReceberConteudoConteudo.tsx:181 | Corporate | (juntar com a linha seguinte) |
| src/pages/ContasReceberConteudoConteudo.tsx:182 | Credit Score | Risco de crédito |
| src/components/contas-receber/DrawerDetailsTab.tsx:72 | Credit Risk Intel | Risco de crédito |
| src/components/contas-receber/DrawerDetailsTab.tsx:86 | Alpha Score | Pontuação |
| src/components/contas-receber/DrawerDetailsTab.tsx:94 | Historical Punctuality | Pontualidade |
| src/components/contas-receber/DrawerDetailsTab.tsx:130 | Entity Data | Dados do cliente |
| src/components/contas-receber/DrawerDetailsTab.tsx:150 | Timeline Matrix | Datas |
| src/components/contas-receber/DrawerDetailsTab.tsx:180 | Offset: | Atraso: |
| src/components/contas-receber/DrawerDetailsTab.tsx:192 | Configuration Details | Dados da conta |
| src/components/contas-receber/DrawerDetailsTab.tsx:212 | Settlement Account | Conta de recebimento |
| src/components/contas-receber/DrawerDetailsTab.tsx:302 | Audit Notes | Observações |
| src/components/contas-receber/ContaReceberDetailDrawer.tsx:293 | Timeline | Histórico |
| src/components/contas-receber/WebhookConfigPanel.tsx:102 | Recent Payloads / Logs | Eventos recentes |
| src/components/contas-receber/WebhookConfigPanel.tsx:144 | Unknown Event | Evento desconhecido |
| src/components/contas-receber/WebhookConfigPanel.tsx:174 | COMPLETED | Concluído / Falhou |
| src/components/contas-receber/WebhookConfigPanel.tsx:187 | Payload RAW | Conteúdo recebido |
| src/components/contas-receber/WebhookConfigPanel.tsx:199 | COPY JSON | Copiar JSON |
| src/components/contas-receber/WebhookConfigPanel.tsx:208 | Stack Trace / Error Detail | Detalhe do erro |
| src/components/contas-receber/BaixaAutomaticaDialogCorrespondenciasAutomaticas.tsx:18 | MATCH | Correspondência alta / baixa |
| src/components/cobranca/CustomerDeepScore.tsx:56 | Deep Score | Pontuação do cliente |
| src/components/cobranca/CustomerDeepScore.tsx:168 | Behavioral Insight | Comportamento de pagamento |
| src/components/dashboard-receber/ReceberKpis.tsx:167 | Risk Intelligence | Risco |
| src/components/dashboard-receber/ReceberKpis.tsx:197 | Real-time Audit Log Active | remover (não informa nada) |
| src/components/dashboard-receber/ReceberCharts.tsx:61 | Aging | Por faixa de atraso |
| src/components/dashboard-receber/ReceberCharts.tsx:81 | Aging de Recebíveis | Recebíveis por faixa de atraso |
| src/components/dashboard-receber/ReceberCharts.tsx:249 | Drill Down | Contas vencidas em detalhe |
| src/pages/Cobrancas.tsx:181 | Analytics & IA | Análises |
| src/pages/Cobrancas.tsx:183 | Engine & Fila | Fila de envio |
| src/pages/Cobrancas.tsx:184 | Templates | Régua e modelos |
| src/pages/Cobrancas.tsx:243 | Aging de Inadimplência | Inadimplência por faixa de atraso |

**1.3. Dashboard e previsões**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/components/dashboard/SaldoPorBancoCard.tsx:46 | Liquidity Distribution Node | Saldo por banco |
| src/components/dashboard/StatusContasPieChart.tsx:83 | Payable Liquidity Matrix | Contas por situação |
| src/components/dashboard/TopCentrosCustoChart.tsx:62 | Neural Cost Allocation Matrix | Maiores centros de custo |
| src/components/dashboard/TopClientesLeaderboard.tsx:42 | Elite Entity Leaderboard | Maiores clientes |
| src/components/dashboard/HealthScoreCard.tsx:58 | Health Score Operacional | Saúde financeira |
| src/components/dashboard/HealthScoreCard.tsx:79 | Health Score: Quantum 10/10 | Saúde financeira |
| src/components/dashboard/HealthScoreCard.tsx:96 | Score 360° | Nota geral |
| src/components/dashboard/PrevisaoIA.tsx:277 | Trends | Tendências |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:26 | CRITICAL VECTOR | Crítico |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:32 | HIGH EXPOSURE | Alto |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:38 | MEDIUM RISK | Médio |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:47 | OPTIMIZED | Sem risco |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:60 | Neural Sentinel: Threat Matrix | Alertas de risco |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:88 | Recommended Action: | O que fazer: |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:102 | System Secured | Nenhum alerta |
| src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:104 | Zero active threats | Nenhum risco encontrado no período |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:40 | Quantum Projections: Cash Flow Horizon | Projeção de caixa |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:71 | Short Term (7d) | 7 dias |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:73 | Mid Term (30d) | 30 dias |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:74 | Long Term (90d) | 90 dias |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:80 | Inbound | Entradas |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:88 | Outbound | Saídas |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:97 | Balance | Saldo |
| src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:132 | Strategic Neural Directives | Recomendações |
| src/components/dashboard/previsao-ia/PrevisaoIATendencias.tsx:106 | Evolution Matrix: Historical Projection | Evolução mensal |
| src/components/dashboard/previsao-ia/PrevisaoIATendencias.tsx:205 | Receita Strategy | Receitas |
| src/components/dashboard/previsao-ia/PrevisaoIATendencias.tsx:212 | Exposição Strategy | Despesas |
| src/components/dashboard/previsao-ia/PrevisaoIATendencias.tsx:220 | Delinquency Tendency | Inadimplência |
| src/components/dashboard/previsao-ia/PrevisaoIATendencias.tsx:232 | Net Margin: Profit Matrix | Margem líquida |
| src/components/dashboard/previsao-ia/PrevisaoIAVisaoGeral.tsx:36 | Neural Matrix: Performance KPIs | Indicadores |
| src/components/dashboard/previsao-ia/PrevisaoIAVisaoGeral.tsx:108 | Delinquency Matrix: Risk Analysis | Inadimplência |
| src/components/dashboard/previsao-ia/PrevisaoIAVisaoGeral.tsx:160 | CRITICAL | Crítico |
| src/components/analytics/InadimplenciaSegmentada.tsx:86 | Engine Preditiva Ativa | Previsão ativa |
| src/components/analytics/InadimplenciaSegmentada.tsx:97 | Insights Preditivos | Previsões |
| src/components/analytics/InadimplenciaSegmentada.tsx:259 | Performance Individual | Desempenho por vendedor |
| src/components/dashboard-empresa/EmpresaDrillDown.tsx:123 | Drill-down Detalhado | Detalhes da empresa |

**1.4. Relatórios, demonstrativos e BI**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/components/relatorios/RelatoriosKpis.tsx:48 | TOTAL REVENUE | Receitas |
| src/components/relatorios/RelatoriosKpis.tsx:58 | TOTAL EXPENSES | Despesas |
| src/components/relatorios/RelatoriosKpis.tsx:68 | NET MARGIN | Resultado (o card mostra valor em R$, não margem) |
| src/components/relatorios/RelatoriosKpis.tsx:78 | GROWTH INDEX | Crescimento |
| src/components/relatorios/RelatoriosVisaoGeral.tsx:60 | Performance Financeira Real | Receitas e despesas realizadas |
| src/components/demonstrativos/BalancoPatrimonial.tsx:127 | Asset Management | Ativo |
| src/components/demonstrativos/BalancoPatrimonial.tsx:231 | Capital & Equity | Passivo e patrimônio líquido |
| src/components/demonstrativos/BalancoPatrimonial.tsx:244 | Equity | Solvência (PL) |
| src/components/demonstrativos/FluxoCaixaContabilCardsResumo.tsx:38 | Initial Balance | remover (repete "Saldo Inicial") |
| src/components/demonstrativos/FluxoCaixaContabilCardsResumo.tsx:65 | Operational | remover (repete "Operacional") |
| src/components/demonstrativos/FluxoCaixaContabilCardsResumo.tsx:97 | Investment | remover (repete "Investimento") |
| src/components/demonstrativos/FluxoCaixaContabilCardsResumo.tsx:129 | Net Result | remover (repete "Saldo Final") |
| src/pages/Demonstrativos.tsx:151 | Intelligence & Analysis | remover o selo |
| src/pages/Demonstrativos.tsx:261 | DRE Analytical | DRE |
| src/pages/Demonstrativos.tsx:275 | Cash Flow | Fluxo de caixa |
| src/pages/Relatorios.tsx:339 | Drill-Down | Detalhar |
| src/pages/BIFuturista.tsx:245 | Aging | Por faixa de atraso |
| src/pages/BIFuturistaConteudo.tsx:119 | Business Intelligence | Análises |
| src/pages/Vendedores.tsx:202 | Dashboard Performance | Desempenho |
| src/components/contabilidade/dre-balanco/BalancoView.tsx:251 | Equity | Patrimônio líquido |
| src/components/contabilidade/PreValidacaoSpedPanel.tsx:106 | Validations Analytics | Resultado das validações |
| src/components/contabilidade/PreValidacaoSpedPanel.tsx:149 | Performance (DRE) | Resultado (DRE) |
| src/components/contabilidade/sped-contabil/SpedKpiCards.tsx:94 | High-Speed | remover |
| src/components/contabilidade/ContabilizacaoAutomaticaTab.tsx:85 | Simular dry-run | Simular |
| src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:100 | Lote (Stress Test) | Teste em lote |
| src/components/contabilidade/elisao/ElisaoFiscalTab.tsx:150 | Dashboard de Gap | Diferenças encontradas |
| src/components/contabilidade/elisao/ElisaoFiscalTab.tsx:311 | (Recovery) | (recuperação) |
| src/components/contabilidade/elisao/ElisaoStatCards.tsx:47 | Gap de Eficiência | Economia possível |
| src/components/contabilidade/ValidacoesPreSpedDialog.tsx:200 | DOWNLOAD BLOQUEADO | Baixar está bloqueado |

**1.5. Antecipação, compras, conciliação, NF, Pix e bloqueios**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/pages/SimuladorAntecipacao.tsx:40 | Liquidity Optimization | remover o selo |
| src/components/simuladores/SimuladorAntecipacao.tsx:222 | Zero Liquid Assets Available | Nenhum título disponível para antecipar |
| src/components/simuladores/SimuladorAntecipacao.tsx:360 | Minimum (0.5%) | Mínimo (0,5%) |
| src/components/simuladores/SimuladorAntecipacao.tsx:361 | Daily Rate: | Taxa ao dia: |
| src/components/simuladores/SimuladorAntecipacao.tsx:362 | Maximum (6.0%) | Máximo (6,0%) |
| src/components/simuladores/SimuladorAntecipacaoParts.tsx:83 | Optimal Liquidity Vector Detected | Melhor opção |
| src/components/simuladores/SimuladorAntecipacaoParts.tsx:96 | Immediate Net Value | Valor líquido |
| src/components/simuladores/SimuladorAntecipacaoParts.tsx:104 | Baseline Fee (Monthly) | Taxa ao mês |
| src/components/simuladores/SimuladorAntecipacaoParts.tsx:112 | Execution Window | Prazo |
| src/pages/Compras.tsx:132 | Procurement & Supply Chain | remover o selo |
| src/pages/Compras.tsx:179 | Lead time | Prazo médio de entrega |
| src/components/conciliacao/DivergenciasConciliacaoPanel.tsx:66 | Audit de Divergências | Divergências |
| src/components/conciliacao/DivergenciasConciliacaoPanel.tsx:71 | Real-Time Monitoring | remover |
| src/components/conciliacao/ExtratoPreviewStep.tsx:179 | ALPHA MATCH | Conciliado por regra |
| src/components/conciliacao/ExtratoPreviewStep.tsx:332 | MATCH | Correspondência |
| src/components/conciliacao/RegrasConciliacaoPanel.tsx:160 | Preview | Testar regra |
| src/components/conciliacao/RegrasConciliacaoPanel.tsx:276 | Match Encontrado | Correspondência encontrada |
| src/components/conciliacao/RegrasConciliacaoPanel.tsx:288 | Sem Match Automático | Nenhuma correspondência |
| src/components/conciliacao/RegrasConciliacaoPanel.tsx:303 | Fechar Preview | Fechar teste |
| src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx:222 | Threshold (%) | Confiança mínima (%) |
| src/components/conciliacao/ia/SugestoesMatchSections.tsx:138 | Aprovar Match | Aceitar correspondência |
| src/components/asaas/ExtratoAsaasPanel.tsx:166 | % Match | % de correspondência |
| src/pages/Conciliacao.tsx:209 | New | Novo |
| src/components/boletos/BoletoPreviewPanel.tsx:249 | Download PDF | Baixar PDF |
| src/components/nfe/NFePreview.tsx:214 | Download XML | Baixar XML |
| src/components/nfe/NFePreview.tsx:222 | Download DANFE | Baixar DANFE |
| src/components/nfe/BlingNFePanel.tsx:348 | Download XML | Baixar XML |
| src/components/nfe/BlingNFePanel.tsx:359 | Download DANFE/PDF | Baixar DANFE |
| src/components/nfe/SefazAnalytics.tsx:163 | Analytics SEFAZ | Comunicação com a SEFAZ |
| src/components/nfe/SefazAnalytics.tsx:205 | Performance | Desempenho |
| src/components/nfe/sefaz-monitor/SefazMetricsCards.tsx:105 | Uptime | Disponibilidade |
| src/pages/NotasFiscaisAbas.tsx:110 | Analytics | Análises |
| src/pages/NotasFiscaisAbas.tsx:122 | Monitor | Situação da SEFAZ |
| src/pages/PixHub.tsx:28 | Ecosystem 360° | Receba, pague e acompanhe Pix em um só lugar |
| src/pages/PixHub.tsx:71 | Templates | Modelos |
| src/components/pix-hub/PixRecebimento.tsx:83 | Split Real-time | Divisão automática |
| src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:36 | Evento / Timestamp | Data e hora |
| src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:45 | Match | Semelhança |
| src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:51 | Idempotency | Chave |
| src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:110 | Origin: | Origem: |
| src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:140 | Fuzzy Match | Parecido |
| src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:191 | Copy Key | Copiar chave |
| src/pages/bloqueios-duplicidade/DetailsDialog.tsx:34 | Bloqueio Cyber-Neural | Detalhes do bloqueio |
| src/pages/bloqueios-duplicidade/DetailsDialog.tsx:54 | EXACT MATCH | Idêntico / Parecido |
| src/pages/bloqueios-duplicidade/DetailsDialog.tsx:62 | Idempotency Context | Chave de controle |
| src/pages/bloqueios-duplicidade/DetailsDialog.tsx:74 | Copiar Key | Copiar chave |
| src/pages/bloqueios-duplicidade/DetailsDialog.tsx:82 | KEY: | Chave: |

**1.6. Cadastros, tributário e selos de cabeçalho**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/pages/Categorias.tsx:44 | Chart of Accounts | remover o selo |
| src/pages/Clientes.tsx:212 | Customer Intelligence | remover o selo |
| src/pages/Clientes.tsx:318 | Score / Rank | Pontuação |
| src/pages/Fornecedores.tsx:196 | Supply Chain Management | remover o selo |
| src/pages/MetasFinanceiras.tsx:14 | Performance 10/10 | remover o selo |
| src/pages/clientes/PortalTokens.tsx:29 | Customer Access | remover o selo |
| src/pages/tributario/AuditoriaCompliance.tsx:17 | Audit Trail 10/10 | remover o selo |
| src/pages/tributario/DashboardTributario.tsx:107 | Fiscal Control | remover o selo |
| src/pages/tributario/ImportacaoXML.tsx:17 | Data Integration | remover o selo |
| src/pages/tributario/PerDcomp.tsx:17 | Cash Management | remover o selo |
| src/pages/tributario/RelatoriosContabeis.tsx:17 | Business Intelligence | remover o selo |
| src/pages/tributario/RetencoesFonte.tsx:17 | Cash-Out Management | remover o selo |
| src/pages/tributario/FechamentoMensal.tsx:23 | Fiscal Compliance | remover o selo |
| src/pages/tributario/FechamentoMensal.tsx:31 | Quantum AI Assistant | Assistente de fechamento |
| src/pages/tributario/RecomendacaoExecutiva.tsx:169 | Cached | Resultado salvo |
| src/pages/tributario/SimulacaoRegimes.parts.tsx:80 | Cached | Resultado salvo |
| src/components/tributario/simulacao/SimulacaoHeaderActions.tsx:45 | IA Executive | Análise da IA |
| src/components/tributario/historico/FaturamentoTab.tsx:79 | Template | Baixar modelo |
| src/components/tributario/historico/FolhaTab.tsx:80 | Template | Baixar modelo |
| src/pages/Empresas.tsx:285 | Cards | Cartões |
| src/pages/CentroCustosArvore.tsx:164 | Cards | Cartões |
| src/pages/OrcamentoEvento.tsx:237 | Cards | Cartões |
| src/pages/Configuracoes.tsx:131 | Templates | Modelos |

**1.7. Menu, moldura e integrações**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/components/layout/ResponsiveSidebar.tsx:66 | Enterprise | remover |
| src/components/layout/sidebar/sidebarNavGroupsData.ts:64 | Action Matrix Audit | Ações pendentes |
| src/components/layout/sidebar/sidebarNavGroupsData.ts:97 | Quantum-Sentinel: Riscos | Riscos fiscais |
| src/components/layout/sidebar/RecentAndFavorites.tsx:181 | Clear history | Limpar histórico |
| src/components/command-palette/CommandPalette.tsx:214 | Powered by | remover |
| src/components/bitrix/BitrixConfigTab.tsx:84 | Sync Deals | Sincronizar negócios |
| src/components/bitrix/BitrixDealsTab.tsx:38 | Deals do Bitrix24 | Negócios do Bitrix24 |
| src/components/bitrix/BitrixDealsTab.tsx:43 | Sincronizar Deals | Sincronizar negócios |
| src/components/bitrix/BitrixDealsTab.tsx:97 | Nenhum deal | Nenhum negócio sincronizado |
| src/components/bitrix/BitrixDealsTab.tsx:100 | Importar Deals | Importar negócios |
| src/components/bitrix/BitrixKpis.tsx:51 | Deals | Negócios |
| src/components/bitrix/BitrixClientsTab.tsx:45 | Sync Contatos | Sincronizar contatos |
| src/components/bitrix/BitrixClientsTab.tsx:49 | Sync Empresas | Sincronizar empresas |
| src/components/integracoes/WhatsAppConfigPanel.tsx:107 | Access Token | Token de acesso |
| src/components/api/DocumentacaoAPI.tsx:81 | Request | Requisição |
| src/components/api/DocumentacaoAPI.tsx:98 | Response | Resposta |
| src/components/configuracoes/SistemaTab.tsx:100 | Sidebar Compacta | Menu compacto |

**1.8. Administração**

| Onde | Hoje | Sugestão |
|---|---|---|
| src/pages/AdminSystemHealth.tsx:142 | System Health | Saúde do sistema |
| src/pages/admin/SRECommandCenter.tsx:114 | SRE Command Center | Monitoramento |
| src/pages/admin/SRECommandCenter.tsx:26 | SLO & Error Budget | Metas de disponibilidade |
| src/pages/admin/SRECommandCenter.tsx:139 | SLO & Error Budget | Metas de disponibilidade |
| src/pages/admin/ApiManagement.tsx:100 | Developer Hub | remover o selo |
| src/pages/admin/ApiManagement.tsx:45 | Admin (Full Access) | Administrador (acesso total) |
| src/pages/admin/ApiManagement.tsx:249 | Quick Start | Primeiros passos |
| src/pages/admin/CustomFieldsAdmin.tsx:137 | Enterprise | remover o selo |
| src/pages/admin/AuditSsoProfileSync.parts.tsx:26 | Profile Sync | Sincronização de perfil |
| src/pages/admin/AuditSsoProfileSync.parts.tsx:67 | Profile Sync | Sincronização de perfil |
| src/pages/admin/SSOJitEvents.tsx:145 | Role | Papel |
| src/pages/admin/SSOJitEvents.tsx:218 | Role | Papel |
| src/pages/admin/SSOJitEvents.tsx:245 | Default role | Papel padrão |
| src/pages/admin/ScimAudit.tsx:386 | User ID: | ID do usuário: |
| src/pages/admin/ScimAudit.tsx:400 | Request | Requisição |
| src/pages/admin/ScimAudit.tsx:406 | Response | Resposta |
| src/pages/Seguranca.tsx:93 | Rate Limit | Limite de acessos |
| src/pages/StatusPage.tsx:37 | API Core & Edge | Serviços |
| src/pages/StatusPage.tsx:61 | File Storage | Arquivos |
| src/pages/tributario/SefazObservabilidade.tsx:104 | Circuit open | Consultas pausadas |
| src/pages/tributario/SefazObservabilidade.tsx:163 | Circuit open | Consulta pausada |
| src/components/admin/SLOPanel.tsx:202 | Uptime % | Disponibilidade (%) |
| src/components/admin/AnomaliasList.tsx:185 | Drill-down | Ver detalhes |
| src/components/admin/PreviewAnomaliaToastDrawer.tsx:71 | Drill-down | Ver detalhes |
| src/components/admin/telemetry/PerformanceAlertsPanel.tsx:192 | Live | Ao vivo |
| src/components/admin/telemetry/PerformanceAlertsPanel.tsx:266 | Baseline | Referência |
| src/components/admin/telemetry/PerformanceAlertsPanel.tsx:267 | Ratio | Variação |
| src/components/admin/telemetry/PerformanceAlertsWeeklyTrend.tsx:161 | Reset | Limpar |
| src/components/admin/telemetry/AcessosSuspeitosPanel.tsx:202 | Baseline/h | Média por hora |
| src/components/admin/telemetry/BaselineQueriesPanel.tsx:109 | Capturar baseline | Salvar referência |
| src/components/admin/sso/sandbox/RulesAppliedCard.tsx:67 | Claim mapping | Mapeamento de atributos |
| src/components/admin/sso/sandbox/RulesAppliedCard.tsx:116 | Role mappings | Mapeamento de papéis |
| src/components/admin/sso/sandbox/SandboxCompareDialog.tsx:80 | Run A | Teste A |
| src/components/admin/sso/sandbox/SandboxCompareDialog.tsx:81 | Run B | Teste B |
| src/components/admin/sso/sandbox/SandboxCompareDialog.tsx:105 | Input Run | Entrada do teste |
| src/components/audit/jit/SSOJitEventsTable.tsx:52 | Role | Papel |
| src/components/audit/AuditLogTable.tsx:47 | Logout | Saída |
| src/components/compliance/ConformidadeFiscalTab.tsx:35 | Checks | Verificações |
| src/components/compliance/TrilhaSistemaTab.tsx:46 | Logout | Saída |
| src/pages/AuditLogsFiltros.tsx:203 | Logout | Saída |

**1.9. Telas internas que estão no menu**

- `/style-guide` está em produção (src/routes/geralRoutes.tsx:170) e no menu (src/components/layout/sidebar/sidebarNavGroupsData.ts:165). Textos em inglês em src/pages/StyleGuide.tsx: 64 "Design System v2.0", 102 "Success", 107 "Warning", 135-137 "Heading Level 1/2/3", 142 "Body Font: Inter", 182 "Loading", 199 "Default / Focus", 206 "Error State", 242 "Progress Loader". Sugestão: tirar do menu do usuário comum.
- `/design-system-debug`, `/__especimes` e `/theme-diagnostics` só abrem em desenvolvimento (src/App.tsx:112-118). Ficaram fora da conta.
- `components/admin/sso/ScimSetupGuide.tsx` cita nomes de botões do Azure e da Okta ("Test Connection", "Provisioning"). Manter em inglês: é o que a pessoa vê lá.

**1.10. Idioma: a troca não funciona**

src/components/layout/Header.tsx (menu perto das linhas 160-183) oferece Português, English e Español. A tradução só é usada em dois pontos: src/components/layout/sidebar/SidebarNavGroups.tsx:100 e :165. `src/i18n.ts` tem 14 textos por idioma. Quem escolhe inglês, ou tem o navegador em inglês (detecção em src/i18n.ts:75), muda só parte do menu. Sugestão: remover a troca e fixar pt-BR.

**1.11. Texto com letra quebrada ("?") ou sem acento**

- Letra perdida: src/components/auth/MfaChallenge.tsx:25, 35, 56, 62, 81 ("C?digo inv?lido ou expirado"); src/components/relatorios/RelatoriosResumosSemanais.tsx:40 ("Per?odo") e :60 ("destinat?rios"); src/hooks/useBulkActions.ts:299 ("hist?rico ? preservado"); src/lib/tributario/validador-ncm-cst.ts:78, 94, 118, 163.
- Sem acento: src/components/bling/ProdutoCclasstribDialog.tsx:172, 221, 224, 228, 245, 246, 278, 312, 320; src/components/bling/BlingProdutosPanel.tsx:180; src/components/integracoes/WhatsAppConfigPanel.tsx:30, 40, 60, 68, 85, 87, 88, 102, 126, 149; src/components/nfe/NovaNFeForm.tsx:351, 446, 480, 490, 515; src/components/reforma-tributaria/ConciliacaoExtratoAssistido.tsx:34, 88, 90, 100, 133, 137, 202; src/hooks/useAprovacoes.ts:191, 192, 237; src/hooks/useProdutoCclasstribPadrao.ts:82, 85, 100, 103, 115, 118; src/lib/tributario/produtos/cclasstrib-padrao.ts:85, 86, 88, 225; src/components/cobranca/AcordoParcelamentoDialog.tsx:456; src/components/command-palette/commandPaletteNavigation.ts:59; src/pages/Orcamentos.tsx:269.

**1.12. Palavras estrangeiras espalhadas: decidir uma vez**

Cada item traz o termo, a troca proposta, o total de ocorrências e onde estão (caminhos a partir de `src/`). Contagem por palavra em textos visíveis.

- **Score → Pontuação / Risco** (76): components/admin/AutomacoesTab.tsx:42,43; components/admin/N8nWorkflowConfigsPanel.tsx:204; components/analytics/BenchmarkingSetorial.tsx:243,260; components/analytics/HistoricoAnalisesPreditivasPanel.tsx:60; components/bi/FuturisticDashboard.tsx:322; components/clientes/ClienteDetailDialog.tsx:103; components/clientes/ScoringClientesPanel.tsx:60,105,150,260,316; components/cobranca/CustomerDeepScore.tsx:56; components/cobranca/previsao/PrevisaoClienteCard.tsx:94; components/compliance/ComplianceKpis.tsx:25; components/compliance/ConformidadeFiscalTab.tsx:29; components/conciliacao/ia/AprovarTodosDialog.tsx:43; components/conciliacao/ia/HistoricoConciliacaoDialog.tsx:162; components/configuracoes/RegraRiscoDialog.tsx:69,109; components/configuracoes/RegrasRiscoTab.tsx:98,148; components/contas-receber/ContaReceberFormFieldsCliente.tsx:92; components/contas-receber/DrawerDetailsTab.tsx:86; components/dashboard/HealthScoreCard.tsx:58,79,96; components/dashboard/MetasFinanceirasPanel.tsx:90; components/dashboard/PrevisaoIA.tsx:230; components/empresa/EmpresaActionPicker.tsx:154; components/fluxo-caixa/InsightsFluxoIA.tsx:241; components/insights-ia/AuditoriaDecisoesTab.tsx:31,41,83; components/insights-ia/ConciliacaoHistoricoTab.tsx:43,139; components/reforma-tributaria/AuditoriaCompliancePanel.tsx:57; components/tributario/ComparativoTemporalChart.tsx:71,74; components/tributario/ConformidadeCard.tsx:47,65; components/tributario/ConformidadeHistoricoCard.tsx:68,92; components/tributario/NfeVinculoDialog.tsx:78; components/tributario/ProjecaoConformidadeCard.tsx:89; components/tributario/dashboard/AssistenteFechamentoMensal.tsx:160; components/tributario/dashboard/ConformidadeTendenciaWidget.tsx:121,178; components/tributario/dashboard/SaudeCatalogosBadge.tsx:90; hooks/expert-actions/financial-actions.ts:282,285; hooks/useConformidadeFiscal.ts:89; hooks/useHealthScoreOperacional.ts:49; hooks/useScoringClientes.ts:163,166; lib/export-utils.ts:320; lib/transaction-matcher/matcher.ts:52,81; lib/tributario/obrigacoes/alertas.ts:132,151,152,173; pages/Clientes.tsx:285,318; pages/Cobrancas.tsx:342; pages/ContasReceberConteudoConteudo.tsx:182; pages/InteligenciaOperacional.tsx:55; pages/admin/AuditoriaIA.tsx:155,335; pages/clientes/ClientesFiltersPanel.tsx:89; pages/tributario/ComparativoConformidade.tsx:185,232,316; pages/tributario/oportunidades-elisao/AuditoriaTab.tsx:93
- **Template → Modelo** (50): components/admin/sso/ScimUserJsonGenerator.tsx:41; components/cobranca/ReguaCobrancaConfig.tsx:243,253,257,262,266,359,412,426,447,491,509,512; components/cobranca/ReguaEtapaFormDialog.tsx:86,92; components/cobranca/ReguaEtapaLinha.tsx:51,54; components/cobranca/ReguaEtapasEditor.tsx:344; components/cobranca/ReguaEtapasSimulacao.tsx:92,136; components/contabilidade/contabilizacao-automatica/RegraFormDialog.tsx:148; components/contabilidade/import-lancamentos-csv/UploadStep.tsx:50; components/integracoes/WhatsAppConfigPanel.tsx:89; components/pix-hub/PixTemplates.tsx:122,137,144,153,155,226,228,247,251,363; components/tributario/CsvImportDialog.tsx:162,165; components/tributario/historico/FaturamentoTab.tsx:77,79; components/tributario/historico/FolhaTab.tsx:78,80; hooks/usePixTemplates.ts:71,73,120; hooks/useReguaCobranca.ts:110,129,149; pages/Cobrancas.tsx:184; pages/Configuracoes.tsx:116,131; pages/PixHub.tsx:28,71
- **Preset → Filtro salvo** (44): components/admin/AnomaliaPreferencePresetPicker.tsx:35; components/admin/AnomaliaPreferencesDialog.tsx:147; components/contabilidade/FilterPresetsManager.tsx:86,94,100,112,145,169; components/shared/SavedFiltersBar.tsx:305; components/shared/saved-filters-bar/PresetListItem.tsx:151; components/shared/saved-filters-bar/PresetsDropdownMenu.tsx:95,112,116; components/shared/saved-filters-bar/RestoreConfirmDialog.tsx:37,42; components/shared/saved-filters-bar/SavePresetDialog.tsx:55,59; components/shared/saved-filters-bar/ShareFilterDialog.tsx:46; hooks/useFilterPresets.ts:79,82,93; hooks/useSavedFilters.ts:158,173; lib/sso/consistency.ts:99,230; pages/Configuracoes.parts.tsx:11,17; pages/configuracoes/HistoricoNotificacoes.tsx:213,277; pages/configuracoes/MinhasPreferencias.parts.tsx:100,101,215,239,246,248; pages/configuracoes/MinhasPreferencias.tsx:161,193,199,224,226,234,267; pages/configuracoes/SinoNotificacoesFiltros.tsx:103,186
- **Match → Correspondência** (26): components/admin/sso/sandbox/RulesAppliedCard.tsx:32; components/admin/sso/sandbox/types.ts:76; components/asaas/ExtratoAsaasPanel.tsx:166; components/conciliacao/ConciliacaoRetroativaPanel.tsx:90; components/conciliacao/ExtratoPreviewStep.tsx:179,332; components/conciliacao/RegrasConciliacaoPanel.tsx:189,276,288; components/conciliacao/RelatorioImportacaoDialog.tsx:115,131; components/conciliacao/SugestoesMatchIA.tsx:375; components/conciliacao/ia/DetalhesExpandidosDialog.tsx:38; components/conciliacao/ia/SugestoesHeaderIA.tsx:105; components/conciliacao/ia/SugestoesMatchSections.tsx:121,138; components/contas-receber/BaixaAutomaticaDialog.tsx:611; components/insights-ia/AprendizadoMetricasTab.tsx:111; components/insights-ia/ConciliacaoHistoricoTab.tsx:73; components/insights-ia/anomalia/AcoesSugeridasCard.tsx:67; hooks/useConciliacaoIA.ts:109; lib/conciliacao-page-helpers.ts:221; pages/bloqueios-duplicidade/BloqueiosTable.tsx:45,140; pages/bloqueios-duplicidade/DetailsDialog.tsx:54; pages/tributario/consulta-rapida/MatchBadge.tsx:33
- **Insight → Análise** (24): components/analytics/InadimplenciaSegmentada.tsx:97; components/cobranca/CustomerDeepScore.tsx:168; components/cobranca/WhatsAppHistoryPanel.tsx:61,131; components/configuracoes/SistemaTab.tsx:246; components/dashboard/HealthScoreCard.tsx:143; components/dashboard/PrevisaoIA.tsx:204; components/fluxo-caixa/InsightsFluxoIA.tsx:147,176,198,253; components/insights-ia/anomalia/AnomaliaBreadcrumb.tsx:33; components/onboarding/GuidedTour.tsx:34; components/reforma-tributaria/dashboard-metricas/MetricasInsights.tsx:23; components/relatorios/InsightsIA.tsx:90,114,229; components/relatorios/RelatoriosResumosSemanais.tsx:204; lib/navigation.ts:165; pages/Configuracoes.tsx:243; pages/Orcamentos.tsx:377; pages/admin/InsightsIA.tsx:19
- **Performance → Desempenho** (24): components/admin/telemetry/PerformanceAlertsPanel.tsx:149,185; components/admin/telemetry/PerformanceMetrics.tsx:78; components/analytics/InadimplenciaSegmentada.tsx:214,259; components/bi/FuturisticDashboard.tsx:301; components/cobranca/MetricasPorCanal.tsx:28; components/contabilidade/DreBalancoTab.tsx:230; components/contabilidade/PreValidacaoSpedPanel.tsx:149; components/dashboard/TopClientesLeaderboard.tsx:45; components/dashboard/previsao-ia/PrevisaoIAVisaoGeral.tsx:36; components/demonstrativos/DREStatement.tsx:69; components/nfe/SefazAnalytics.tsx:205,392; components/reforma-tributaria/DashboardMetricasTributarias.tsx:111; components/relatorios/RelatoriosVisaoGeral.tsx:60; components/vendedores/VendedorDashboard.tsx:68,120; pages/AdminTelemetria.tsx:278; pages/Asaas.parts.tsx:144; pages/MetasFinanceiras.tsx:13,14; pages/Vendedores.tsx:202; pages/admin/SRECommandCenter.tsx:39
- **Compliance → Conformidade** (17): components/command-palette/commandPaletteManagement.ts:79; components/contabilidade/SpedContabilTab.tsx:255; components/contabilidade/ValidacoesPreSpedDialog.tsx:179; components/onboarding/GuidedTour.tsx:21; components/reforma-tributaria/AlertasTributarios.tsx:127; components/reforma-tributaria/AuditoriaCompliancePanel.tsx:44,144; components/reforma-tributaria/NavigationTributaria.tsx:74; components/reforma-tributaria/ObrigacoesAcessorias.tsx:162; components/reforma-tributaria/dashboard-metricas/MetricasInsights.tsx:74; lib/navigation.ts:77,153; pages/Relatorios.catalogo.ts:83; pages/admin/ComplianceAuditoria.tsx:40; pages/tributario/AuditoriaCompliance.tsx:15; pages/tributario/FechamentoMensal.tsx:23; pages/tributario/SpedExport.tsx:17
- **Snapshot → Foto do mês / registro salvo** (17): components/admin/BloatTrendCard.tsx:76; components/admin/SLOPanel.tsx:100; components/audit/AuditDiffView.tsx:104,315; components/dashboard/HealthScoreCard.tsx:63; components/tributario/ComparativoTemporalChart.tsx:74,116; components/tributario/simulacao/ConfirmarSalvamentoAjustesDialog.tsx:45; hooks/useSimulacaoRegimes.ts:310; lib/db-gates.ts:82; pages/tributario/ComparativoConformidade.tsx:289; pages/tributario/SimulacaoRegimes.parts.tsx:211,252,294,370; pages/tributario/SimulacaoRegimes.tsx:119,123
- **Drill-down → Detalhes** (17): components/admin/AnomaliaDrillDownDrawer.tsx:113; components/admin/AnomaliaPreferencesDialog.tsx:179; components/admin/AnomaliasList.tsx:185; components/admin/PreviewAnomaliaToastDrawer.tsx:71,257,262; components/admin/anomalia-preferences/constants.ts:19; components/admin/anomaliaPreferencePresets.ts:23; components/admin/anomalias-review-queue/AnomaliaDetailCard.tsx:43; components/dashboard-empresa/EmpresaDrillDown.tsx:123; components/dashboard-receber/ReceberCharts.tsx:249; components/relatorios/RelatorioDrillDown.tsx:217,218; hooks/anomaliaPreferencesValidation.ts:148; pages/DashboardEmpresa.tsx:292; pages/Relatorios.tsx:339; pages/admin/AnomaliaDetalhe.tsx:65
- **Job → Tarefa agendada** (23): components/admin/AutomacoesTab.tsx:137; components/admin/CronJobsStatus.tsx:155; components/admin/telemetry/CoberturaFiscalUFPanel.tsx:277; components/admin/telemetry/CronJobLogsPanel.tsx:56,81,91,97; components/admin/telemetry/RpcMetricsPanel.tsx:111,172; components/bitrix/BitrixConfigTab.tsx:131; components/configuracoes/CronJobsPanel.tsx:123,127,139,144,155,175,181,199,284,295; components/layout/DownloadsTray.tsx:128; pages/admin/AdminBloatMonitor.tsx:163
- **Payload → Conteúdo** (14): components/admin/sso/ScimSetupGuide.tsx:73; components/admin/sso/ScimUserJsonGenerator.tsx:41,61,64,179; components/asaas/WebhooksLogPanel.tsx:202; components/audit/jit/SSOJitEventsTable.tsx:189; components/contas-receber/WebhookConfigPanel.tsx:102,187; components/insights-ia/anomalia/DetectoresContribuintesCard.tsx:108; components/integracoes/WebhookEventsPanel.tsx:279,281; components/tributario/regime-tributario/RegimeTributarioSection.tsx:191; pages/configuracoes/filtros-salvos/FilterRow.tsx:178
- **Workflow → Fluxo de aprovação** (11): components/admin/N8nWorkflowConfigsPanel.tsx:113,204,329; components/aprovacoes/AprovacoesPendentesConteudo.tsx:30; components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:112,135,139,218; components/command-palette/commandPaletteNavigation.ts:122; components/onboarding/OnboardingTour.tsx:37; pages/Aprovacoes.tsx:41
- **Provider → Provedor** (25): components/admin/sso/SSOSandboxPanelSandboxSimulacaoSSO.tsx:115,118; components/admin/sso/sandbox/SandboxBulkPanelProvedorSSO.tsx:106; components/admin/sso/sandbox/SandboxCompareDialog.tsx:28; components/admin/sso/sandbox/SandboxHistory.tsx:116,119,168; components/admin/sso/sandbox/SandboxRunDetailSheet.tsx:46; components/audit/jit/SSOJitEventsKPIs.tsx:37,39; components/audit/jit/SSOJitEventsTable.tsx:51; components/contas-receber/WebhookConfigPanel.tsx:153; pages/AuditLogsFiltrosConteudo.tsx:27,30,33; pages/admin/AuditSsoProfileSync.tsx:187,193,226,271; pages/admin/SSOJitEvents.tsx:137,197,205,208,292,337
- **Role → Papel** (20): components/admin/sso/SSODocumentacao.tsx:13; components/admin/sso/SSOSandboxPanelSandboxSimulacaoSSO.tsx:262; components/admin/sso/ScimSetupGuide.tsx:365; components/admin/sso/sandbox/RulesAppliedCard.tsx:116,152; components/admin/sso/sandbox/SandboxBulkPanelProvedorSSO.tsx:187; components/admin/sso/sandbox/SandboxRunDetailSheet.tsx:54; components/audit/jit/SSOJitEventsKPIs.tsx:44; components/audit/jit/SSOJitEventsTable.tsx:52; components/configuracoes/SecurityStatusBanner.tsx:68; pages/admin/AuditSsoProfileSync.parts.tsx:132; pages/admin/AuditSsoProfileSync.tsx:226; pages/admin/SSOJitEvents.tsx:145,178,197,218,221,240,245,296
- **Whitelist → Lista permitida** (9): components/security/GeoRestrictionPanel.tsx:135,141,156,188,199,264,268,288,304
- **Baseline → Referência** (15): components/admin/telemetry/AcessosSuspeitosPanel.tsx:202; components/admin/telemetry/BaselineQueriesPanel.tsx:78,90,101,102,109,117,123,149,179; components/admin/telemetry/PerformanceAlertsPanel.tsx:266; components/simuladores/SimuladorAntecipacaoParts.tsx:104; hooks/useObservabilidadeBanco.ts:85,90,104
- **Engine → Motor (ou remover)** (6): components/analytics/InadimplenciaSegmentada.tsx:86; components/analytics/PredicaoTab.tsx:47,99,178; components/cobranca/FilaCobrancasPanel.tsx:115; pages/Cobrancas.tsx:183
- **Wizard → Assistente** (5): components/contabilidade/SpedEcdPreviewDialog.tsx:252; components/contabilidade/SpedEcdWizard.tsx:140; components/contabilidade/SpedEcdWizardBits.tsx:150; components/contabilidade/SpedEcfWizard.tsx:85; components/contabilidade/sped-ecf-wizard/Step2Validacoes.tsx:92
- **Fallback → Regra padrão** (6): components/admin/sso/sandbox/RulesAppliedCard.tsx:120; hooks/useConciliacaoIA.ts:127; pages/tributario/ConsultaRapidaFiscal.tsx:19; pages/tributario/consulta-rapida/ConsultaCnaeTab.tsx:28; pages/tributario/consulta-rapida/MatchBadge.tsx:24,27
- **Drawer / Toast → Painel lateral / Aviso** (35): components/admin/AnomaliaPreferencePresetPicker.tsx:73; components/admin/AnomaliaPreferencesDialog.tsx:123,131,133,171,179; components/admin/AnomaliaToastHistorico.tsx:77,79,87,118; components/admin/PreviewAnomaliaToastDrawer.tsx:147,156,170,177,184,189,224,257,262,302,311; components/admin/anomalia-preferences/DuracaoSection.tsx:22; components/admin/anomalia-preferences/SeveridadesSection.tsx:17; components/admin/anomalia-preferences/constants.ts:19,35; components/admin/anomalia-preferences/useSaveAnomaliaPreferences.ts:44; components/admin/anomaliaPreferencePresets.ts:23,63; components/shared/SubscriptionPopover.tsx:204; components/ui/toaster.tsx:19; hooks/anomaliaPreferencesValidation.ts:93,99,119,131,148
- **Overlay → Sobreposição** (8): components/tributario/dashboard/SaudeCatalogosBadge.tsx:111; lib/navigation.ts:78; pages/tributario/AuditoriaOverlay.tsx:125,126; pages/tributario/CatalogosFiscais.tsx:162,264,308,368
- **Backfill → Preenchimento retroativo** (6): components/admin/BackfillEmpresaSection.tsx:51,60,106,121,128,146
- **Download → Baixar** (23): components/boletos/BoletoPreviewPanel.tsx:249; components/compliance/EvidenciaStatusDialog.tsx:231; components/compliance/EvidenciasTab.tsx:201; components/contabilidade/SpedContabilTab.tsx:220; components/contabilidade/SpedEcdWizardConfig.ts:6; components/contabilidade/SpedEcdWizardStep3.tsx:99,102; components/contabilidade/ValidacoesPreSpedDialog.tsx:200; components/contabilidade/sped-contabil/SpedHistoricoRow.tsx:70; components/contabilidade/sped-ecf-historico/AlertasResumo.tsx:38; components/contabilidade/sped-ecf-historico/HistoricoRow.tsx:131,146; components/contabilidade/sped-ecf-wizard/Step3Download.tsx:83; components/contabilidade/sped-ecf-wizard/Step3DownloadParts.tsx:51; components/contabilidade/sped-ecf-wizard/types.ts:8; components/financeiro/AnexoList.tsx:142,155; components/layout/DownloadsTray.tsx:87; components/nfe/BlingNFePanel.tsx:348,359; components/nfe/NFePreview.tsx:214,222; pages/ContadorReadonly.tsx:111
- **Dashboard → Painel** (32): components/command-palette/commandPaletteNavigation.ts:42; components/contabilidade/elisao/ElisaoFiscalTab.tsx:150; components/dashboard/DashboardConfigDialog.tsx:74; components/dashboard/DashboardFiltersHeader.tsx:113,135; components/layout/EmpresaSwitcher.tsx:76,201; components/navigation/ContextualBreadcrumbs.tsx:132; components/onboarding/OnboardingChecklist.tsx:234; components/onboarding/OnboardingTour.tsx:16; components/reforma-tributaria/DashboardMetricasTributarias.tsx:109; components/reforma-tributaria/NavigationTributaria.tsx:54; hooks/useKeyboardShortcuts.ts:50,256; lib/navigation.ts:26,27,28,29,91; pages/Cobrancas.tsx:180; pages/Conciliacao.tsx:203; pages/DashboardEmpresa.tsx:258,272,291; pages/DashboardReceber.tsx:281; pages/NotFound.tsx:65; pages/PixHub.tsx:28,57; pages/Vendedores.tsx:202; pages/configuracoes/savedFiltersCatalog.ts:96; pages/tributario/DashboardTributario.tsx:105,230

---

## 2. Dois nomes para a mesma coisa

### 2.1. Ações

Contagem em 1.966 rótulos de ação (texto de botão e item de menu, dica e `aria-label`), pela primeira palavra.

| Ação | Hoje | Padrão proposto |
|---|---|---|
| Abrir formulário de criação | Novo/Nova 58, Criar 34, Adicionar 29, Gerar 23, Registrar 18, Cadastrar 11, Lançar 8, Incluir 1 | **Novo + objeto** ("Nova conta a pagar"). "Adicionar" só para item dentro de lista |
| Gravar formulário | Salvar 70, Confirmar 33, Aplicar 15, Concluir 2, Gravar 0 | **Salvar**. "Confirmar" só em pagamento, baixa e exclusão; "Aplicar" só em filtro |
| Apagar | Excluir 74, Remover 35, Purge 2, Descartar 9, Apagar 0, Deletar 0 | **Excluir** apaga do sistema; **Remover** tira da lista; **Descartar** abandona edição |
| Desistir | Cancelar 149, Fechar 29, Voltar 21, Sair 6, Dispensar 5, Ignorar 5 | **Cancelar** em formulário; **Fechar** em consulta; **Voltar** entre etapas |
| Recarregar dados | Atualizar 45, Sincronizar 12, Recarregar 10, Reprocessar 10 | **Atualizar**; "Sincronizar" só com sistema externo |
| Tentar outra vez | Tentar novamente 25, Tentar de novo 4 | **Tentar novamente** |
| Abrir registro | Ver 57, Abrir 27, Visualizar 10, Mostrar 14 | **Ver**; "Mostrar" só para expandir |
| Tirar arquivo | Exportar 52, Baixar 21, Download 7 | **Exportar** (gera da tela); **Baixar** (arquivo pronto) |

Casos que mais confundem:

- Conta a receber tem três nomes para criar: "Novo Comando" (src/pages/ContasReceber.tsx:221), "Adicionar Título Alpha" (src/pages/ContasReceberConteudoConteudo.tsx:205) e "Nova Conta a Receber" no formulário (src/components/contas-receber/ContaReceberForm.tsx:404).
- "Novo Registro" serve a coisas diferentes: botão do menu (src/components/layout/sidebar/QuickCreateButton.tsx:33), conta a pagar (src/pages/ContasPagar.tsx:118) e categoria (src/pages/Categorias.tsx:52). Em Contas a Pagar os dois aparecem juntos na tela.
- "Nova Conta" serve a conta bancária (src/components/contas-bancarias/NovaContaDialog.tsx:97) e conta contábil (src/components/contabilidade/PlanoContasTab.tsx:150).
- O mesmo diálogo abre com "Nova" e grava com outro verbo: "Nova Conta" → "Adicionar Conta" (src/components/contas-bancarias/NovaContaDialog.tsx:97 e :175); "Novo Fornecedor" → "Cadastrar Fornecedor" (src/components/fornecedores/FornecedorForm.tsx:261 e :287); "Nova Conta a Pagar" → "Criar Conta" (src/components/contas-pagar/ContaPagarFormFormulario.tsx:227).
- "Baixar" tem dois sentidos: baixar arquivo e dar baixa em título ("Confirmar Baixa", src/components/bling/BlingFinanceiroPanelConteudo2.tsx:65). Para título, usar "Registrar pagamento" e "Registrar recebimento".

### 2.2. Substantivos

Contagem em textos visíveis, sem diferenciar maiúsculas, salvo PIX/Pix.

| Conceito | Hoje | Padrão |
|---|---|---|
| Quem recebe o pagamento | fornecedor 116, entidade 31 (em parte com outro sentido), Supplier 2, parceiro 1 | **Fornecedor** |
| Quem paga | cliente 179, devedor 6 (inclui "saldo devedor"), pagador 3, sacado 2, Entity | **Cliente**; "pagador" só no boleto |
| Tela de resumo | dashboard 33, painel 17 | **Painel** |
| Situação do registro | status 186, situação 43 | **Situação** |
| Título fora do prazo | vencido/a 75, atrasado ou em atraso 25 | **Vencido** |
| E-mail | e-mail 72, email 72 | **E-mail** |
| Pix | PIX 44, Pix 26 | **Pix** (grafia do Banco Central) |
| Nota eletrônica | NF-e 98, NFe 8 | **NF-e** |
| Centro de custo | "Centro Custo" 3, "Centro de Custos" 3, "Centros de Custo" 4 | **Centro de custo** / **Centros de custo** |
| Modelo | template 50, modelo 6 | **Modelo** |
| Filtro guardado | preset 44, filtro salvo 9 | **Filtro salvo** |
| Conformidade | conformidade 37, compliance 17 | **Conformidade** |
| Desempenho | performance 24, desempenho 3 | **Desempenho** |
| Correspondência | match 26, correspondência 13 | **Correspondência** |
| Papel de acesso | papel 73, role 20 | **Papel** |
| Espera | "Carregando..." 35, "Carregando…" 28 | **Carregando…** |

"Centro Custo" sem o "de": src/components/contas-pagar/ContasPagarFilters.tsx:94, src/components/contas-receber/ContasReceberFilters.tsx:149, src/components/contas-receber/DrawerDetailsTab.tsx:205.

### 2.3. Menu x título da página x caminho no topo

Menu e caminho usam a mesma lista (`ROUTE_META` em src/lib/navigation.ts), então nunca divergem entre si. Quem diverge é o título da página. Um script comparou 126 rotas: 57 iguais e 69 diferentes. Descontei 4 falsos (título quebrado em duas partes) e 2 rotas com parâmetro; em outras 2 (`/` e `/dashboard`) o título é a saudação. Sobram **61**.

Rótulo errado ou que leva à tela trocada:

| Rota | Menu e caminho | Título | Usar |
|---|---|---|---|
| /admin/bloat-monitor | Monitor de Bundle | Monitor de Bloat (src/pages/admin/AdminBloatMonitor.tsx:160) | Tamanho do banco. O menu fala de outra coisa |
| /admin/sso-events e /audit-sso-profile-sync | Eventos SSO / Auditoria SSO | Auditoria de Sincronização SSO nas duas (src/pages/admin/SsoEvents.tsx só repete a outra tela) | Um item só |
| /tributario e /tributario/dashboard | Tributário / Dashboard Tributário | Dashboard Tributário: Quantum-Sentinel nas duas (src/pages/tributario/DashboardTributario.tsx:105) | Painel tributário, um item só |
| /configuracoes/notificacoes/sino | Central de Notificações | Sino dos filtros salvos (src/pages/configuracoes/SinoNotificacoesFiltros.tsx:100) | Avisos de filtros salvos |
| /tributario/observabilidade-digest | Digest de Observabilidade | Observabilidade do Digest (src/pages/tributario/ObservabilidadeDigest.tsx:80) | Envios do resumo fiscal |
| /tributario/oportunidades-elisao | Oportunidades de Economia | Oportunidades de Elisão Fiscal (src/pages/tributario/OportunidadesElisao.tsx:72) | Oportunidades de economia |
| /bi | BI Analytics | Business Intelligence (src/pages/BIFuturistaConteudo.tsx:119) | Análises |

Mesma tela, nome diferente (menu → título):

| Rota | Menu | Título |
|---|---|---|
| /cobrancas | Cobranças | Cobrança e Inadimplência |
| /centro-custos | Centros de Custo | Centro de Custos |
| /conciliacao | Conciliação | Conciliação Bancária |
| /boletos | Boletos | Gestão de Boletos |
| /movimentacoes | Movimentações | Movimentações Financeiras |
| /pix-hub | Hub PIX | Central PIX |
| /orcamentos | Orçamentos | Gestão de Orçamentos |
| /categorias | Categorias | Categorias Financeiras |
| /notas-fiscais | Notas Fiscais | Notas Fiscais Eletrônicas |
| /alertas | Alertas | Central de Alertas |
| /comprovante-ocr | OCR de Comprovantes | Leitura de Comprovantes (OCR) |
| /dashboard-receber | Dashboard Receber | Dashboard de Recebíveis |
| /dashboard-empresa | Dashboard Empresa | Dashboard por Empresa |
| /expert | Expert IA | EXPERT |
| /bling | Bling | Bling ERP |
| /bitrix24 | Bitrix24 | Bitrix24 CRM |
| /clientes/portal-tokens | Tokens do Portal | Portal de Tokens |
| /clientes/scoring | Scoring de Clientes | Scoring & Risco |
| /clientes/analise-credito | Análise de Crédito | Análise de Crédito — 1ª Venda |
| /configuracoes/privacidade | Privacidade & LGPD | Centro de Privacidade |
| /configuracoes/preferencias | Preferências | Minhas preferências |
| /usuarios | Usuários | Gerenciamento de Usuários |
| /seguranca | Segurança | Central de Segurança |
| /integracoes | Integrações | Hub de Integrações |
| /style-guide | Guia de Estilo | Guia de Estilo Corporativo |
| /admin/erros-frontend | Erros do Front-end | Erros do Frontend |
| /admin/telemetria | Telemetria | Telemetria de Queries |
| /admin/system-health | Saúde do Sistema | System Health |
| /admin/sre | Centro SRE | SRE Command Center |
| /admin/sso | SSO | SSO Empresarial |
| /admin/sso-jit-events | Eventos JIT SSO | Eventos JIT de Provisionamento SSO |
| /admin/compliance | Compliance | Compliance & Auditoria |
| /admin/auditoria-ia | Auditoria de IA | Auditoria da IA |
| /admin/filtros-compartilhados | Filtros Compartilhados | Permissões de filtros compartilhados |
| /admin/alcada-pagamento | Alçada de Pagamento | Alçada de Pagamento a Fornecedor |
| /tributario/projecao-reforma | Projeção da Reforma | Projeção Reforma Tributária 2026-2033 |
| /tributario/cashback | Cashback | Simulador de Cashback |
| /tributario/simulacao-regimes | Simulação de Regimes | Simulação de Regimes Tributários |
| /tributario/historico-financeiro | Histórico Financeiro | Histórico Financeiro Tributário |
| /tributario/auditoria-overlay | Auditoria Overlay | Auditoria de Overlays |
| /tributario/recomendacao | Recomendações | Recomendação Executiva |
| /tributario/pf-vinculada | PF Vinculada | PF Vinculada — IRPFM |
| /tributario/onboarding | Onboarding Tributário | Configure sua empresa em 4 passos |
| /tributario/calculadora | Calculadora Tributária | Calculadora Tributária em Tempo Real |
| /tributario/fechamento-mensal | Fechamento Mensal | Fechamento Mensal Tributário |
| /tributario/glossario | Glossário | Glossário Tributário |
| /tributario/monofasico | Monofásico | Regime Monofásico PIS/COFINS |
| /tributario/folha-encargos | Folha e Encargos | Encargos de Folha — RAT, FAP e Terceiros |
| /tributario/icms-st | ICMS-ST e DIFAL | ICMS — Substituição Tributária e DIFAL |
| /tributario/pis-cofins | PIS/COFINS | PIS/COFINS não cumulativo |
| /tributario/irpj-csll | IRPJ/CSLL | IRPJ/CSLL — Lucro Real |
| /tributario/preferencias-digest | Preferências de Digest | Preferências do resumo fiscal |

Regra proposta: o título lê o rótulo de `ROUTE_META`; o complemento vira subtítulo.

**Ícones trocados entre menu e caminho.** No menu, pagar é seta para cima e receber seta para baixo (src/components/layout/sidebar/sidebarNavGroupsData.ts:85-86). No caminho é o contrário (src/components/navigation/routeIcons.ts:30-31). Confirmado nas imagens: em Contas a Pagar aparecem as duas setas opostas ao mesmo tempo.

---

## 3. Maiúsculas

Critério: textos de 2 a 9 palavras, sem contar siglas, marcas e preposições. "Título" = todas as palavras com maiúscula.

| Onde | Total | Título Com Maiúsculas | Em frase | Misturado | TUDO MAIÚSCULO |
|---|---|---|---|---|---|
| Botão e item de menu de ação | 606 | 276 | 324 | 2 | 4 |
| Título de diálogo | 208 | 117 | 90 | 1 | 0 |
| Título de card | 542 | 331 | 192 | 19 | 0 |
| Título de página | 95 | 84 | 11 | 0 | 0 |
| Subtítulos h2 a h5 | 159 | 100 | 47 | 8 | 4 |
| Aba | 80 | 50 | 27 | 1 | 2 |
| Rótulo de campo | 509 | 222 | 271 | 10 | 6 |
| Cabeçalho de tabela | 149 | 72 | 66 | 11 | 0 |
| Item do menu lateral | 72 | 72 | 0 | 0 | 0 |
| Aviso de sucesso | 555 | 6 | 535 | 14 | 0 |
| **Soma** | **2.975** | **1.330** | **1.563** | **66** | **16** |

Não há padrão: botões estão quase meio a meio. Exemplos do mesmo tipo de botão: "Nova regra" (src/components/configuracoes/RegrasBloqueioDuplicidadePanel.tsx:94) x "Nova Regra" (src/components/configuracoes/RegrasRiscoTab.tsx:104); "Registrar simulação" (src/components/cobranca/ReguaEtapasSimulacao.tsx:160) x "Solicitar Aprovação" (src/components/contas-pagar/RegistrarPagamentoDialog.tsx:473).

Escrito todo em maiúsculas em botão: src/components/contas-receber/BaixaAutomaticaDialog.tsx:641, 805, 836 e src/components/contas-receber/WebhookConfigPanel.tsx:199. As maiúsculas aplicadas por classe (`uppercase`) não entram nesta conta.

**Padrão proposto:** em frase ("Nova conta a pagar") em todo lugar; é o que já predomina na soma, nos botões e nos avisos. Sigla e marca mantêm a grafia.

---

## 4. Datas, moeda e números

### 4.1. O que já está certo

- 0 usos de `toLocaleString()` sem idioma; 352 já passam `pt-BR` (grep).
- Os 4 usos de `en-CA`/`en-US` são cálculo interno, não exibição (src/hooks/useImportacaoXMLNFe.ts:123, 132, 146; src/lib/formatters.ts:95).
- `src/lib/formatters.ts` já tem moeda e data. Falta usar.

### 4.2. Meses em inglês nos gráficos

src/hooks/useRelatoriosData.ts:79, 106 e 255 usam `format(data, 'MMM')` sem o idioma, e não há idioma padrão definido no projeto (0 usos de `setDefaultOptions`). O resultado aparece em src/components/relatorios/RelatoriosVisaoGeral.tsx:88, src/components/relatorios/RelatoriosComparativo.tsx:32 e src/components/relatorios/RelatoriosInadimplenciaCard.tsx:54. Correção: `{ locale: ptBR }` nas três linhas. A legenda "Exposição ($)" está em src/components/relatorios/RelatoriosInadimplenciaCard.tsx:100.

### 4.3. Formatos de data

Contagem de padrões em `format()` (grep). Os `yyyy-MM-dd` (69) e `yyyy-MM` (12) aparecem em campo, consulta ou nome de arquivo, não como data lida pelo usuário, nos casos que abri.

| Exibição | Usos |
|---|---|
| dd/MM/yyyy | 54 |
| dd/MM/yyyy HH:mm | 18 |
| dd/MM/yyyy 'às' HH:mm | 13 |
| dd/MM/yyyy HH:mm:ss | 3 |
| dd/MM/yy, com e sem hora | 12 |
| dd/MM com texto ("às") | 4 |
| dd/MM, com e sem hora | 16 |
| MMM/yy, MMM, MMMM yyyy | 9 |
| dd MMM yyyy; dd MMM, HH:mm; dd 'de' MMM; PPP; EEEE | 8 |

Fora do padrão com ano em 2 dígitos: src/components/ui/advanced-filters.tsx:180, 209; src/components/pagamentos-recorrentes/PagamentosRecorrentesList.tsx:247; src/components/contabilidade/dre-balanco/LancamentosDrillDown.tsx:162; src/components/conciliacao/ConciliacaoRetroativaPanel.tsx:292, 293; src/components/reforma-tributaria/OperacoesLista.tsx:136; src/pages/admin/SSOJitEvents.tsx:261; src/pages/admin/ApiManagement.tsx:174; src/pages/Asaas.parts.tsx:291; src/pages/AuditLogsFiltros.tsx:248; src/pages/bloqueios-duplicidade/bloqueiosExport.ts:53.

Com mês por extenso no meio de lista: src/components/simuladores/SimuladorAntecipacaoParts.tsx:47; src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:89; src/pages/Usuarios.tsx:315; src/components/common/VersionHistory.tsx:83; src/components/relatorios/RelatoriosResumosSemanais.tsx:130.

**Padrão:** `dd/MM/yyyy` em lista e detalhe; `dd/MM/yyyy HH:mm` quando a hora importa; `MMM/yy` só em eixo de gráfico.

**Campo de data nativo:** 75 linhas com `type="date"`. Na imagem de Relatórios o campo aparece como 06/23/2026. O formato segue o idioma do navegador, e o usado na captura provavelmente estava em inglês. Em navegador pt-BR: não verificado.

### 4.4. Ponto no lugar da vírgula

- 188 linhas em 106 arquivos mostram percentual com `toFixed` seguido de `%`. Só 33 usos em todo o código trocam ponto por vírgula.
- Os mais vistos: inadimplência "0.0%" em Contas a Receber (src/components/contas-receber/ContasReceberKPIs.tsx:39 monta a variação), Relatórios (src/components/relatorios/RelatoriosKpis.tsx:139, 163; src/components/relatorios/RelatoriosVisaoGeral.tsx:230), BI (src/components/bi/BIKpis.tsx:81, 86, 112, 128), DRE (src/components/contabilidade/dre-balanco/DreView.tsx:80).
- As funções globais também erram: `formatCurrencyCompact` dá "R$ 1.5M" (src/lib/formatters.ts:51, 54, 57) e `formatVariation` usa `toFixed(1)` no mesmo arquivo. Começar por elas.

### 4.5. "R$" montado à mão

124 linhas em 65 arquivos. As 60 que usam `toFixed` saem como "R$ 12345.67" ou "R$ 12k". As piores, porque a pessoa decide com base no número:

| Onde | O que mostra |
|---|---|
| src/components/asaas/TransferenciaPixDialog.tsx:200 | Confirmação "Tem certeza que deseja transferir R$ 1234.50" |
| src/components/contas-pagar/ContaPagarForm.tsx:232 | Valor do boleto lido |
| src/components/contas-receber/ContaReceberFormFieldsRecorrente.tsx:109 | Valor da parcela |
| src/hooks/useConciliacaoPage.ts:119, 142 | Diferença de saldo do extrato |
| src/hooks/useAlertasTributarios.ts:258, 310 | Valor de DARF e de crédito |
| src/components/contabilidade/sped-ecf-wizard/Step2Validacoes.tsx:258, 263, 268, 271 | Lucro, base, IRPJ e CSLL |
| src/components/ui/advanced-filters.tsx:348, 357 | Filtro "Min: R$1000", sem nenhuma formatação |

### 4.6. Funções repetidas

- **Moeda:** 2 globais com o mesmo nome (`formatCurrency` em src/lib/formatters.ts:38 e src/lib/currency.ts:84) e mais 29 locais. Só em Tributário: `brl` está copiada em src/pages/tributario/obrigacoes-helpers.ts:3, src/pages/tributario/IcmsStDifal.helpers.ts:12, src/pages/tributario/IpiIss.helpers.ts:1, src/pages/tributario/DarfConsolidado.helpers.ts:3 e src/pages/tributario/ComparativoConformidade.tsx:55. `style: 'currency'` aparece em 38 arquivos.
- **Data:** 34 funções locais além das 4 de src/lib/formatters.ts (linhas 86, 108, 118, 293). `formatarData` está copiada em 6 painéis de src/components/admin/telemetry.
- **CPF, CEP e telefone:** cada um tem função em src/lib/formatters.ts (223, 234, 239) e outra em src/lib/brazilian-validators.

**Padrão:** só `src/lib/formatters.ts`, com `formatCurrency`, `formatPercent`, `formatDate` e `formatDateTime`.

---

## 5. Mensagens de erro

Medido por script (chamadas `toast.error`, `notify.err` e `toast` com `destructive`).

| Medida | Valor |
|---|---|
| Avisos de erro | 750, em 317 arquivos |
| Mostram a mensagem técnica (`error.message`) | 312, em 156 arquivos |
| — só a mensagem técnica, sem frase própria | 62 |
| — "Erro: " + mensagem técnica | 84 |
| — "Falha: " + mensagem técnica | 5 |
| Começam com "Erro" / "Falha" / "Não foi possível" | 285 / 57 / 50 |
| Orientam o que fazer (tente, verifique, revise…) | 35 |
| "Algo deu errado" | 0 |
| Mensagem técnica dentro da tela, fora de aviso | 26 trechos |

Ressalva: parte das mensagens técnicas é escrita em português pelo próprio sistema. O servidor também devolve texto em inglês; quantas vezes isso ocorre não foi medido.

Mais ocorrências: src/hooks/bling/usePedidos.ts 10, src/hooks/bling/useFinanceiro.ts 8, src/hooks/useBlingNFe.ts 8, src/hooks/bling/useNFe.ts 7, src/hooks/useReguaCobranca.ts 7.

Já existem pelo menos 25 funções locais que traduzem erro (`mensagemErro`, `mensagemDeErro`), cada uma no seu arquivo. O caminho é uma função única que troca o código do erro por frase em português e manda o detalhe para o registro interno.

**As 20 piores** (dinheiro em jogo ou texto sem sentido para o usuário):

| # | Onde | Hoje | Proposta |
|---|---|---|---|
| 1 | src/components/contas-receber/BaixaAutomaticaDialog.tsx:404 | Falha ao liquidar {cliente}: {técnica} | {cliente} não foi baixado. O título continua em aberto; tente novamente. |
| 2 | src/components/contas-receber/BaixaAutomaticaDialog.tsx:439 | Falha ao registrar lançamento bancário de {cliente}: {técnica} | A baixa de {cliente} foi feita, mas o lançamento no banco não. Lance manualmente. (confirmar o comportamento) |
| 3 | src/components/contas-receber/BaixaAutomaticaDialog.tsx:535 | Erro ao processar baixa: {técnica} | A baixa não foi concluída. Confira quais títulos já foram baixados. |
| 4 | src/components/contas-pagar/RegistrarPagamentoDialog.tsx:211 | Erro ao registrar pagamento + {técnica} | O pagamento não foi registrado. A conta continua em aberto. |
| 5 | src/hooks/financial/useContasPagar.ts:253 | {técnica} | A conta não foi salva. Revise os campos e tente novamente. |
| 6 | src/components/financeiro/TransferenciaDialog.tsx:110 | Erro ao realizar transferência: {técnica} | A transferência não foi feita. |
| 7 | src/components/contas-bancarias/TransferenciaDialog.tsx:83 | {técnica} | A transferência não foi feita. |
| 8 | src/hooks/useFinancialOperations.ts:172 | Erro: {técnica} | dizer qual operação falhou |
| 9 | src/hooks/useBoletos.ts:238 | Erro ao gerar boleto + {técnica} | O boleto não foi gerado. Confira CPF/CNPJ, valor e vencimento. |
| 10 | src/hooks/useBoletos.ts:363 | Erro ao cancelar boleto + {técnica} | O boleto não foi cancelado e ainda pode ser pago. |
| 11 | src/hooks/bling/useFinanceiro.ts:23, 32, 42, 52, 62, 72, 81, 90 | Erro: {técnica} (8 vezes) | dizer a ação: "A baixa no Bling não foi feita." |
| 12 | src/hooks/bling/usePedidos.ts (10 linhas, ver anexo) | Erro: {técnica} | idem |
| 13 | src/hooks/useReguaCobranca.ts:57, 112, 131, 151 | Erro: {técnica} | A régua não foi salva. |
| 14 | src/hooks/useReguaCobranca.ts:294 | Erro ao processar fila: {técnica} | As cobranças não foram enviadas. |
| 15 | src/components/auth/LoginForm.tsx:65 | Erro ao entrar com Google: {técnica} | Não foi possível entrar com o Google. Use e-mail e senha. |
| 16 | src/pages/Auth.hooks.ts:266 | {técnica} | frase própria de acesso |
| 17 | src/components/contabilidade/SpedEcfHistorico.tsx:166 | Falha: {técnica ou "erro"} | O arquivo não foi baixado. |
| 18 | src/components/admin/AutomacoesTab.tsx:110 | Falha: {técnica ou "erro"} | A automação não foi executada. |
| 19 | src/hooks/usePlanoContas.ts:105 | Erro: {técnica} | A conta contábil não foi salva. |
| 20 | src/components/error/ErrorBoundary.tsx:154-159 | Mostra a mensagem técnica e até 300 letras do código interno | Só a frase de apoio e um botão "Copiar detalhes" |

**Modelo:** o que não aconteceu + em que estado ficou + o que fazer.

---

## 6. Jargão interno e "gamificado"

Contagem por palavra em textos de tela, ajudas e listas (AST).

| Termo | Ocorrências | Onde |
|---|---|---|
| Neural | 19 | src/components/boletos/BoletoHistorico.tsx:52, src/components/boletos/BoletoPreviewPanel.tsx:175; src/components/command-palette/commandPaletteManagement.ts:51, src/components/command-palette/commandPaletteNavigation.ts:47, 50; src/components/dashboard/StatusContasPieChart.tsx:86, src/components/dashboard/TopCentrosCustoChart.tsx:62; src/components/dashboard/previsao-ia: src/components/dashboard/previsao-ia/PrevisaoIAAlertas.tsx:60, src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:132, src/components/dashboard/previsao-ia/PrevisaoIATendencias.tsx:74, src/components/dashboard/previsao-ia/PrevisaoIAVisaoGeral.tsx:36, 121; src/components/simuladores/SimuladorAntecipacao.tsx:170; src/pages/InteligenciaOperacional.tsx:55; src/pages/StatusPage.tsx:128; src/pages/clientes/ScoringClientes.tsx:13; src/pages/tributario/DashboardTributario.tsx:106, 230 |
| Quantum / Sentinel | 15 | src/components/configuracoes/SistemaTab.tsx:235; src/components/dashboard/HealthScoreCard.tsx:79, src/components/dashboard/DashboardExecutivo.tsx:271, src/components/dashboard/previsao-ia/PrevisaoIAProjecoes.tsx:40; src/components/layout/sidebar/sidebarNavGroupsData.ts:97; src/components/relatorios/RelatoriosResumosSemanais.tsx:126; src/i18n.ts:17, 35, 53; src/pages/Configuracoes.tsx:243; src/pages/Orcamentos.tsx:377; src/pages/Relatorios.catalogo.ts:76, 90; src/pages/tributario/DashboardTributario.tsx:105, src/pages/tributario/FechamentoMensal.tsx:31 |
| Alpha | 10 | src/components/conciliacao/ConciliacaoDashboard.tsx:169, src/components/conciliacao/ExtratoPreviewStep.tsx:179, 337, src/components/conciliacao/RegrasConciliacaoPanel.tsx:415; src/components/contabilidade/ImportLancamentosCSVDialog.tsx:242, src/components/contabilidade/validacoes-pre-sped/StatsHeader.tsx:57; src/components/contas-receber/DrawerDetailsTab.tsx:86; src/components/simuladores/SimuladorAntecipacao.tsx:197; src/pages/ConciliacaoPendentes.tsx:175; src/pages/ContasReceberConteudoConteudo.tsx:205 |
| Matrix, em inglês | 7 | tabelas 1.2, 1.3 e 1.7 |
| 10/10, que não é medida de nada | 8 | src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:112; src/components/configuracoes/NotificacoesConfig.tsx:115; src/components/dashboard/HealthScoreCard.tsx:79; src/pages/BloqueiosDuplicidade.tsx:72; src/pages/Cobrancas.tsx:162; src/pages/MetasFinanceiras.tsx:14; src/pages/Orcamentos.tsx:114; src/pages/tributario/AuditoriaCompliance.tsx:17 |
| 360° | 7 | src/components/admin/AutomacoesTab.tsx:43; src/components/cobranca/CustomerDeepScore.tsx:56; src/components/dashboard/HealthScoreCard.tsx:63, 96; src/lib/navigation.ts:73; src/pages/InteligenciaOperacional.tsx:52; src/pages/PixHub.tsx:28 |
| Engine | 5 | src/components/analytics/InadimplenciaSegmentada.tsx:86, src/components/analytics/PredicaoTab.tsx:47, 99, 178; src/components/cobranca/FilaCobrancasPanel.tsx:115 |
| Enterprise, Premium, Elite | 8 | src/components/layout/ResponsiveSidebar.tsx:66; src/pages/admin/CustomFieldsAdmin.tsx:137; src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:221; src/components/demonstrativos/ContasNaoClassificadasDialog.tsx:114; src/pages/Asaas.parts.tsx:63; src/pages/Auth.tsx:83; src/components/aprovacoes/AprovacoesPendentes.tsx:163; src/components/dashboard/TopClientesLeaderboard.tsx:42 |
| Cyber, neuro | 3 | src/pages/BloqueiosDuplicidade.tsx:71; src/pages/bloqueios-duplicidade/DetailsDialog.tsx:34; src/pages/Cobrancas.tsx:162 |
| Nível militar | 1 | src/pages/Integracoes.tsx:302 |
| Ledger | 1 | src/pages/ContasPagar/components/List.tsx:268 |
| Streak | 0 | nenhum texto de tela; existe só como cor (`text-streak`) |

**Códigos de projeto que vazaram para a tela.** Selo "Etapa B, C, D, E, F, G, H, 36" em 8 páginas de src/pages/tributario: src/pages/tributario/FolhaEncargos.tsx:76, src/pages/tributario/IcmsStDifal.tsx:29, src/pages/tributario/IpiIss.tsx:16, src/pages/tributario/PisCofinsCreditos.tsx:86, src/pages/tributario/IrpjCsllLucroReal.tsx:99, src/pages/tributario/DarfConsolidado.tsx:83, src/pages/tributario/ObrigacoesAcessorias.tsx:218, src/pages/tributario/Monofasico.tsx:64. Também "P13" (src/components/admin/AutomacoesTab.tsx:136, 221), "IA Estratégica P14" (src/components/dashboard/PrevisaoIA.tsx:147, visível no painel) e "RB-010 / RB-228" (src/pages/admin/AlcadaPagamentoAdmin.tsx:73).

Pela conta do AST, 37 páginas têm selo no cabeçalho. Nenhum dos selos listados traz dado que mude decisão; proposta: remover todos.

---

## 7. Fontes

index.html:46 carrega três famílias:

| Família | Carregado | Usado de fato | Decisão |
|---|---|---|---|
| Plus Jakarta Sans | 400 a 800; itálico 400 e 500 | Todo o sistema: `--font-body` e `--font-heading` em src/index.css:198-199 e 239-240 | Manter |
| Outfit | 400 a 900 (6 pesos) | Nunca aplicada: tailwind.config.ts a cita só como reserva, depois de `var(--font-heading)`, que resolve para Jakarta | Tirar de index.html:46 e de tailwind.config.ts |
| JetBrains Mono | 500, 600, 700 | 481 usos de `font-mono` | Manter e incluir 400, ou assumir 500 como base |
| Inter | não carregada | Citada como reserva em src/index.css e tailwind.config.ts, e no PDF src/lib/pdf-generator/benchmarking.ts:57 | Tirar a citação |

Como o navegador só baixa a fonte que usa, a Outfit custa a declaração no CSS, não o arquivo. O ganho de tirar é clareza, mais que velocidade.

**Pesos usados sem existir** (contagem de `inventario.txt`):

- `font-black` (900): 707 usos. O máximo carregado é 800, então aparece igual a `font-extrabold`.
- `font-light` (300): 1 uso. Cai no 400.
- `font-mono` sem peso pede 400, que não foi carregado: usa o 500.
- Itálico só existe em 400 e 500; itálico em negrito é simulado pelo navegador.

São 7 pesos em uso. Proposta: três — 400 texto, 500 rótulo, 600 título e valor.

Informação errada na tela: src/pages/StyleGuide.tsx:132 diz "Display Font: Outfit" e :142 "Body Font: Inter". Nenhuma das duas é usada.

---

## 8. Campos de formulário

Medido por script: 765 campos de texto e 393 listas de escolha, em 341 arquivos de tela (sem src/components/ui). A máscara foi conferida abrindo cada campo de CPF/CNPJ, CEP e telefone listado.

### 8.1. Rótulo

| Situação | Campos |
|---|---|
| Sem rótulo visível, sem `aria-label` e sem associação | 105 (inclui 4 de telas internas) |
| — destes, só com placeholder | 79, dos quais 49 são busca |
| Rótulo visível, mas não ligado ao campo (clicar nele não foca; leitor de tela não lê) | 224, em 79 arquivos |
| Listas de escolha sem ligação com rótulo | 233 de 393 (110 têm rótulo visível) |

Fora de busca, os que mais atrapalham: filtros de bloqueio (src/pages/bloqueios-duplicidade/FiltersBar.tsx:24, 50, 60, 72); nº de parcelas (src/components/contas-receber/ContaReceberFormFieldsRecorrente.tsx:96); valores no rateio e no lançamento (src/components/conciliacao/ConciliacaoSplitDialog.tsx:218, src/components/contabilidade/NovoLancamentoDialog.tsx:213); signatário (src/components/documentos/AssinaturaDigital.tsx:55, 60); motivo da rejeição (src/components/pix-hub/AprovacaoRapidaMobile.tsx:245, src/components/aprovacoes/PasswordResetApprovals.tsx:231); datas (src/pages/Movimentacoes.tsx:334, 341; src/components/asaas/tabs/CobrancasTab.tsx:116, 122; src/pages/tributario/NfeRecebidas.tsx:202, 209).

### 8.2. Obrigatório

- 822 campos têm rótulo visível; 54 levam "*", em 25 arquivos.
- 13 campos têm `required` e nenhum leva "*". Os 11 com rótulo visível: src/components/boletos/NovoBoletoForm.tsx:165, 175, 185, 197; src/components/nfe/NovaNFeForm.tsx:283, 293, 321, 390; src/pages/organizacoes/Organizacoes.parts.tsx:68; src/pages/organizacoes/Organizacoes.tsx:142, 295.
- O rótulo padrão (src/components/ui/label.tsx e src/components/ui/form.tsx) não tem opção de obrigatório; o "*" é digitado à mão.
- Quantos campos são obrigatórios só na regra de validação e não avisam: **não verificado**.

### 8.3. Máscara

As funções existem em src/lib/masks.ts. São usadas só em Empresas, Clientes, Fornecedores e no início do Tributário.

| Tipo | Sem máscara |
|---|---|
| CPF/CNPJ (12) | src/components/asaas/CobrancaCardForm.tsx:117; src/components/asaas/NovoClienteAsaasForm.tsx:43; src/components/bling/BlingContatosPanel.tsx:337; src/components/boletos/NovoBoletoForm.tsx:175; src/components/clientes/AnaliseCreditoPanel.tsx:392; src/components/nfe/NovaNFeForm.tsx:293; src/components/pix-hub/PixTemplates.tsx:270; src/components/reforma-tributaria/CreditoManualDialog.tsx:163; src/components/reforma-tributaria/RetencoesFonte.tsx:244; src/pages/admin/AuditoriaIA.tsx:234; src/pages/organizacoes/Organizacoes.tsx:152, 304 |
| CEP (1) | src/components/asaas/CobrancaCardForm.tsx:131 |
| Telefone (8) | src/components/asaas/CobrancaCardForm.tsx:143, src/components/asaas/NovoClienteAsaasForm.tsx:61, src/components/asaas/tabs/ConfigTab.tsx:179; src/components/bling/BlingContatosPanel.tsx:354; src/components/cobranca/AcordoParcelamentoDialog.tsx:240; src/components/integracoes/WhatsAppConfigPanel.tsx:128; src/pages/MeuPerfil.tsx:145; src/pages/Vendedores.tsx:145 |
| Dinheiro (87) | todos: 85 são `type="number"` e 2 são texto livre |

Sobre dinheiro: não existe componente de valor em real no projeto. Quem digita 1234567 não vê "1.234.567,00" antes de confirmar. Começar pelos que movem dinheiro: src/components/contas-pagar/RegistrarPagamentoDialog.tsx:346, src/components/contas-pagar/PagarViaPixDialog.tsx:114, src/components/contas-receber/RegistrarRecebimentoDialog.tsx:253, src/components/asaas/TransferenciaPixDialog.tsx:119, src/components/financeiro/TransferenciaDialog.tsx:228, src/components/contas-bancarias/TransferenciaDialog.tsx:164, src/components/boletos/NovoBoletoForm.tsx:185 e src/components/cobranca/ParcelasAcordoDialog.tsx:222.

Os telefones de exemplo também variam: "(11) 99999-0000", "(00) 00000-0000", "+55 11 99999-0000" e "5511999999999".

Fora do tema, visto no caminho: src/components/asaas/tabs/ConfigTab.tsx:179 grava a configuração a cada tecla digitada.

---

## Ordem sugerida

1. Corrigir meses em inglês, "($)", "C?digo" e "Novo Comando": poucas linhas, muito visível.
2. Traduzir Contas a Pagar, Contas a Receber, Painel e Relatórios (tabelas 1.1 a 1.4).
3. Corrigir `formatCurrencyCompact` e `formatVariation`, criar `formatPercent` e trocar as 188 linhas de percentual e as 124 de "R$".
4. Criar o campo de valor em real e usá-lo nos 8 pontos que movem dinheiro; aplicar as máscaras existentes nos 21 campos.
5. Criar a função única de erro e trocar os 312 avisos.
6. Ligar o título da página ao rótulo do menu e remover selos.
7. Aplicar o glossário (1.12 e 2) e a regra de maiúsculas.
8. Tirar Outfit e Inter e reduzir os pesos.

## Limites

- A lista de inglês combina frequência de palavras e revisão; textos que vêm do banco ou do servidor não entram. Strings técnicas de SSO/SCIM estão só parcialmente traduzidas aqui.
- As contagens por palavra não separam sentidos (por exemplo, "token" de acesso ou "entidade" contábil).
- As traduções são proposta: o sentido de cada coluna deve ser confirmado na hora da troca.

---

## Anexos (caminhos a partir de `src/`)

**A. Os 312 avisos com mensagem técnica**

components/admin/AutomacoesTab.tsx:110; components/admin/BackfillEmpresaSection.tsx:39,54; components/admin/ManutencaoBancoPanel.tsx:65,142,158; components/admin/WebhookSimulator.tsx:65; components/admin/anomalia-preferences/useSaveAnomaliaPreferences.ts:130; components/admin/sso/SSOSandboxPanel.tsx:151; components/admin/sso/ScimUserJsonGenerator.tsx:30; components/admin/sso/SsoLoginButtons.tsx:52; components/admin/sso/sandbox/SandboxBulkPanel.tsx:168; components/admin/sso/sandbox/SandboxHistory.tsx:89; components/admin/telemetry/IntegrityAlertsPanel.tsx:102; components/admin/telemetry/RegrasAlertaPanel.tsx:48,64; components/admin/telemetry/RuntimeErrorsPanel.tsx:81; components/admin/telemetry/regras-alerta/RegraAlertaFormDialog.tsx:108; components/admin/telemetry/weekly-trend/exportUtils.ts:163; components/asaas/LinksListPanel.tsx:53; components/asaas/tabs/ConfigTab.tsx:251; components/auth/LoginForm.tsx:65; components/compliance/TrilhaTable.tsx:182; components/compliance/verificar-integridade/useIntegridadeVerifier.ts:65,86; components/compras/PedidoCompraDetailDialog.tsx:77; components/compras/PedidoCompraForm.tsx:132; components/conciliacao/ExtratoLayoutCsvEditor.tsx:58; components/contabilidade/ImportarPlanoContasDialog.tsx:57; components/contabilidade/SpedEcdWizardStep3.tsx:80; components/contabilidade/SpedEcfHistorico.tsx:166; components/contabilidade/contabilizacao-automatica/useContabilizacaoMutations.ts:61,89,107,169; components/contabilidade/elisao/GerenciarTarefaElisaoDialog.tsx:66; components/contabilidade/elisao/NovaTarefaElisaoDialog.tsx:75; components/contabilidade/elisao/ValidarNotasDialog.tsx:50; components/contabilidade/sped-contabil/useSpedContabilState.ts:275; components/contabilidade/sped-ecf-wizard/Step2Validacoes.tsx:131; components/contabilidade/sped-ecf-wizard/useSpedEcfWizardState.ts:149; components/contas-bancarias/NovaContaDialog.tsx:86; components/contas-bancarias/TransferenciaDialog.tsx:83; components/contas-pagar/RegistrarPagamentoDialog.tsx:211; components/contas-receber/BaixaAutomaticaDialog.tsx:378,404,439,513,535; components/contas-receber/ContaReceberForm.tsx:356; components/contas-receber/EnviarCobrancaDialog.tsx:152; components/demonstrativos/ContasNaoClassificadasDialog.tsx:96; components/financeiro/AnexoList.tsx:68,112,142; components/financeiro/TransferenciaDialog.tsx:110; components/integracoes/WhatsAppConfigPanel.tsx:47; components/reforma-tributaria/AlertasTributarios.tsx:102; components/relatorios/InsightsIA.tsx:89; components/relatorios/RelatoriosResumosSemanais.tsx:62; components/tributario/CsvImportDialog.tsx:64,86; components/tributario/onboarding/ConvitesContadorLista.tsx:63; components/tributario/onboarding/StepConvidarContador.tsx:56; components/tributario/projecao-reforma/ProjecoesSalvasCard.tsx:46; components/tributario/projecao-reforma/SalvarProjecaoButton.tsx:60; hooks/bling/useContatos.ts:38,48,57,67; hooks/bling/useEstoque.ts:30,39; hooks/bling/useFinanceiro.ts:23,32,42,52,62,72,81,90; hooks/bling/useLogistica.ts:46,52,58; hooks/bling/useNFe.ts:31,44,55,61,67,73,79; hooks/bling/useOAuth.ts:22; hooks/bling/usePedidos.ts:30,40,49,59,65,71,77,83,89,95; hooks/bling/useProdutos.ts:30,40,49,73,79; hooks/financial/useContasPagar.ts:253; hooks/financial/useRegrasDuplicidade.ts:98,121,144; hooks/financial/useRegrasRoteamento.ts:110,139,161; hooks/financial/useRiskRules.ts:111,135,155; hooks/useAcoesRecomendadas.ts:60; hooks/useAcordosParcelamento.ts:136; hooks/useAnomaliaDetectionRun.ts:130; hooks/useAnomaliasDetectadas.ts:76,90,235,284,363; hooks/useAprovacoes.ts:251,468,512,547; hooks/useApuracoesTributarias.ts:193,219,367,386; hooks/useBenchmarksSetoriais.ts:43; hooks/useBeneficiosFiscais.ts:41; hooks/useBitrix24.ts:165,181,197,212,248; hooks/useBlingNFe.ts:304,319,339,353,368,380,389,399; hooks/useBoletos.ts:238,305,363; hooks/useBudget.ts:119; hooks/useBulkActions.ts:211,264; hooks/useCategorias.ts:116,148,172; hooks/useCentrosCusto.ts:65,96,124,151; hooks/useCertificadosDigitais.ts:98,114; hooks/useCnpjaLookup.ts:97; hooks/useConciliacaoTributaria.ts:192; hooks/useConformidadeFiscal.ts:91; hooks/useConformidadeSnapshots.ts:99; hooks/useContasPagarLogic.ts:375; hooks/useContratos.ts:69,103,121; hooks/useCreditosTributarios.ts:203,260,285,403; hooks/useCustomFieldValues.ts:81; hooks/useDecidirRegimeServer.ts:39; hooks/useEmpresas.ts:41,67,88,108,128; hooks/useEvidenciasPack.ts:70,88; hooks/useFechamentoTributario.ts:74; hooks/useFilterPresets.ts:82; hooks/useFinancialOperations.ts:149,172; hooks/useHealthScoreOperacional.ts:52; hooks/useHistoricoFinanceiro.ts:108,128,138,148; hooks/useHistoricoSimulacoesRegime.ts:131,153; hooks/useIRPJCSLL.ts:217,328,369; hooks/useImportPlanoContas.ts:128; hooks/useImportacaoXMLNFe.ts:666; hooks/useIncentivosFiscais.ts:85,107; hooks/useLancamentosContabeis.ts:87,355; hooks/useMetasFinanceiras.ts:60,83,101; hooks/useNegativacoes.ts:56,91; hooks/useNotasFiscaisOCRGestao.ts:42,64; hooks/useObservabilidadeBanco.ts:104; hooks/useOpenFinance.ts:115,218,242; hooks/useOperacoesTributaveis.ts:257,305,327; hooks/useOportunidadesElisao.ts:183,195,327,342; hooks/usePdfTributario.ts:43,88; hooks/usePerDcomp.ts:120,148; hooks/usePixTemplates.ts:73,122; hooks/usePlanoContas.ts:105; hooks/usePortalCliente.ts:51,69; hooks/useProcessarNFOCR.ts:64; hooks/useProdutoCclasstribPadrao.ts:85,103,118; hooks/useProjecoesReforma.ts:191; hooks/useProtestos.ts:54,92; hooks/useReformaTributaria.ts:292; hooks/useRegimesEspeciais.ts:47; hooks/useRegimesTributariosEmpresa.ts:82,103; hooks/useRegrasCreditosElisao.ts:126; hooks/useReguaCobranca.ts:57,112,131,151,275,294,322; hooks/useReguaEtapas.ts:69,89,109,129,231; hooks/useRelatorioAnual.ts:38; hooks/useRelatoriosAgendados.ts:110,138,160; hooks/useRelatoriosTributariosAgendados.ts:88; hooks/useResumosExecutivos.ts:51; hooks/useRetencoesFonte.ts:146,237,270; hooks/useSSO.ts:138,153,168; hooks/useSavedFilterSubscriptions.ts:151,198,210; hooks/useSavedFilters.ts:163,176,190,248,284; hooks/useScimTokens.ts:87; hooks/useSefazObservability.ts:86; hooks/useSimulacaoRegimes.ts:299; hooks/useSincronizarAnomaliaBitrix.ts:62; hooks/useSolicitacoesLGPD.ts:63,78; hooks/useSpedContabil.ts:91,111,228,291; hooks/useSplitPayment.ts:149; hooks/useUserEmpresas.ts:261; hooks/useVendedores.ts:50,75,90; hooks/useWebAuthn.ts:213,314; hooks/useWhatsAppCobrancaHistory.ts:54; lib/conciliacao-page-helpers.ts:336; lib/seguranca/exportacao-auditada.ts:169; pages/Asaas.tsx:157; pages/Auth.hooks.ts:266; pages/BenchmarkingSetorial.tsx:109; pages/ContasBancarias.tsx:350; pages/Expert.tsx:268; pages/MeuPerfil.tsx:96; pages/admin/shared-filters-admin/useSharedFiltersAdmin.ts:112,142,230; pages/bloqueios-duplicidade/useResolverBloqueio.ts:50; pages/configuracoes/HistoricoNotificacoes.tsx:127,144; pages/configuracoes/MinhasPreferencias.tsx:62,77,89; pages/tributario/CalculadoraTributaria.tsx:117,163; pages/tributario/RecomendacaoExecutiva.tsx:75

**B. As 60 linhas de "R$" com `toFixed`**

components/asaas/TransferenciaPixDialog.tsx:200; components/bi/FuturisticDashboard.tsx:243; components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:262,290; components/contabilidade/elisao/ElisaoDashboardCharts.tsx:21,22; components/contabilidade/sped-ecf-wizard/Step2Validacoes.tsx:258,263,268,271; components/contas-pagar/ContaPagarForm.tsx:232; components/contas-receber/ContaReceberFormFieldsRecorrente.tsx:109; components/dashboard/previsao-ia/PrevisaoIATendencias.tsx:141; components/insights-ia/anomalia/DetectoresContribuintesCard.tsx:22,23,42,43,52; components/insights-ia/anomalia/ExportarEvidenciasButton.tsx:41,42,61,62,71; components/reforma-tributaria/ComparativoRegimesPanel.tsx:126; components/ui/rank-badge.tsx:189; hooks/useAlertasTributarios.ts:258,310; hooks/useAuditoriaCompliance.ts:162; hooks/useConciliacao.ts:94,96,114; hooks/useConciliacaoPage.ts:119,142; hooks/useImportacaoXMLNFe.ts:653,655; hooks/useScoringClientes.ts:336; hooks/useSplitPayment.ts:145; lib/formatters.ts:51,54,57; lib/reforma-tributaria/calcular-tributos.ts:55,131,132,133,140; lib/reforma-tributaria/simulador.ts:97,100,111; lib/tributario/calculadora/lucro-real.ts:59,63; lib/tributario/darf/consolidar.ts:125,154,185; lib/tributario/decidir-regime.ts:99; lib/tributario/elisao/detectar-ms-lc224.ts:26; lib/tributario/ipi-iss/iss.ts:170; lib/tributario/motor/simples.ts:180; pages/Asaas.parts.tsx:168; pages/tributario/SimulacaoRegimes.parts.tsx:137; pages/tributario/oportunidades-elisao/AuditoriaTab.tsx:71

**C. As 188 linhas de percentual com ponto**

components/admin/SLOPanel.tsx:219,221; components/admin/sso/SSOMetricsPanel.tsx:108,124; components/admin/telemetry/weekly-trend/SparklineCards.tsx:29; components/admin/telemetry/weekly-trend/badges.tsx:9,16; components/admin/telemetry/weekly-trend/exportUtils.ts:149; components/analytics/BenchmarkingSetorial.tsx:185; components/analytics/InadimplenciaSegmentada.tsx:225; components/analytics/PredicaoTab.tsx:197; components/bi/BIEmpresasTab.tsx:89,117,312,324; components/bi/BIKpis.tsx:81,86,112,128; components/bi/FuturisticDashboard.tsx:101,173,312; components/centros-custo/CentroCustoTree.tsx:206; components/cobranca/AcordoParcelamentoDialog.tsx:470,476; components/cobranca/FilaCobrancasPanel.tsx:93; components/conciliacao/ConciliacaoDashboard.tsx:93; components/conciliacao/ConciliacaoExport.tsx:219,271; components/contabilidade/dre-balanco/DreView.tsx:80; components/contabilidade/dre-balanco/exporters.ts:102; components/contabilidade/elisao/NovaSimulacaoElisaoDialog.tsx:473,474; components/contas-pagar/ContasPagarKPIs.tsx:32; components/contas-receber/CalculadoraJurosMulta.tsx:81; components/contas-receber/ContasReceberKPIs.tsx:39,77,247; components/dashboard/CentroAcoesInteligentes.tsx:108; components/dashboard/HealthScoreCard.tsx:109; components/dashboard/HeroKPICards.tsx:57; components/dashboard-receber/ReceberKpis.tsx:187; components/demonstrativos/DREStatement.tsx:261; components/empresas/CnaeCatalogoInfo.tsx:73; components/empresas/EmpresaForm.tsx:367; components/expert/ProactiveSuggestions.tsx:126; components/fluxo-caixa/ResumosCenarios.tsx:138; components/fluxo-caixa/SimulacaoMonteCarlo.tsx:245; components/insights-ia/anomalia/DetectoresContribuintesCard.tsx:62; components/insights-ia/anomalia/ExportarEvidenciasButton.tsx:81; components/nfe/sefaz-analytics/SefazAnalyticsKPIs.tsx:54,75; components/orcamento/OrcamentoCardsView.tsx:91; components/reforma-tributaria/CalculoIvaPanel.tsx:144,157,170; components/reforma-tributaria/CashbackSimuladorPanel.tsx:105; components/reforma-tributaria/ComparativoRegimesPanel.tsx:167,198,199; components/reforma-tributaria/DashboardMetricasTributarias.tsx:165,179,314; components/reforma-tributaria/HeroKPIs.tsx:184; components/reforma-tributaria/RelatoriosContabeisTributarios.tsx:224; components/reforma-tributaria/ResultadoTributos.tsx:130,160,177,257; components/reforma-tributaria/RetencoesFonte.tsx:286; components/reforma-tributaria/SplitPaymentPanel.tsx:173,177; components/reforma-tributaria/dashboard-metricas/MetricasInsights.tsx:35; components/reforma-tributaria/relatorios-tributarios/CargaEfetivaTab.tsx:65,98; components/reforma-tributaria/relatorios-tributarios/DRETributarioTab.tsx:75,79; components/reforma-tributaria/retencoes/RetencoesTable.tsx:108; components/reforma-tributaria/simulador/SimuladorResultadoCard.tsx:41,48,87; components/relatorios/RelatoriosComparativo.tsx:100; components/relatorios/RelatoriosInadimplenciaCard.tsx:83; components/relatorios/RelatoriosKpis.tsx:139,163; components/relatorios/RelatoriosVisaoGeral.tsx:230; components/relatorios/relatorio-views/DREBalancoViews.tsx:189; components/simuladores/SimuladorAntecipacao.tsx:348,361; components/tributario/dashboard/CalculadoraWidget.tsx:63; components/tributario/dashboard/ConformidadeTendenciaWidget.tsx:216; components/tributario/dashboard/DRETributariaPanel.tsx:45,120; components/tributario/dashboard/HeatmapTributarioAnual.tsx:156; components/tributario/pf/ResultadoPf.tsx:86,96; components/tributario/projecao-reforma/ComparativoProjecoes.tsx:53,54; components/tributario/projecao-reforma/ProjecoesSalvasCard.tsx:97; components/tributario/relatorios/RelatorioAnualTributarioPDF.ts:33; components/tributario/simulacao/CenarioDetalhes.tsx:52,65,68; components/tributario/simulacoes-historico/ComparacaoSimulacoesDialog.tsx:106; components/tributario/simulacoes-historico/formatacao.ts:11; components/ui/rank-badge.tsx:189; components/vendedores/VendedorDashboard.tsx:167; hooks/useAlertasPreditivos.ts:125; hooks/useComparativoRegimes.ts:165,234,289; hooks/useDecidirRegimeServer.ts:43; lib/contabilidade/simulacao-regimes.ts:199,312,316; lib/export-utils.ts:225; lib/formatters.ts:137,267; lib/reforma-tributaria/calcular-tributos.ts:71,73,74,131,132; lib/transaction-matcher/matcher.ts:52; lib/tributario/calculadora/lucro-presumido.ts:214,227,273,280,287; lib/tributario/calculadora/lucro-real.ts:229,246,299,306,313; lib/tributario/calculadora/reforma-tributaria.ts:54,63,116,123,158; lib/tributario/calculadora/simples-nacional.ts:84; lib/tributario/decidir-regime.ts:71,99; lib/tributario/diagnostico-parametros.ts:91,92; lib/tributario/elisao/detectar-ms-lc224.ts:26; lib/tributario/folha/encargos.ts:91,132; lib/tributario/motor/base.ts:256,263,269; lib/tributario/motor/lucro.ts:77,80,191; lib/tributario/motor/simples.ts:69,132,180; lib/tributario/pis-cofins/creditos.ts:137; lib/tributario/recomendar-empresa.ts:112; lib/tributario/relatorio-pdf/charts.ts:110,124,150; lib/tributario/relatorio-pdf/memorial.ts:6,48,98; lib/tributario/relatorio-pdf/shared.ts:19; pages/AdminEdgeHealth.tsx:187; pages/BenchmarkingSetorial.tsx:178,194; pages/CentroCustosArvore.tsx:229; pages/CentroCustosArvoreOrcadoVsRealizado.tsx:88; pages/ConciliacaoConteudo.tsx:32; pages/Orcamentos.tsx:180,315,381; pages/admin/ScimAudit.tsx:182; pages/centro-custos/CentroCustoCards.tsx:134; pages/tributario/CatalogosFiscais.tsx:188,189,242,287,288; pages/tributario/DashboardTributario.tsx:251; pages/tributario/PfVinculada.tsx:231; pages/tributario/ProjecaoReforma.tsx:181,191,361; pages/tributario/RecomendacaoExecutiva.tsx:46,301

# NAVEGAÇÃO, ACESSIBILIDADE E RESPONSIVO

**[tela]** = observado rodando; **[código]** = linha aberta e lida; **[varredura]** = achado por script.

## 0. Os 8 achados que mais pesam

1. **`fixed` não é fixo dentro das páginas** [tela]. `src/components/layout/transitions/PageTransition.tsx:28` deixa `willChange: 'transform, opacity, filter'` permanente; todo `position: fixed` interno passa a se ancorar na página, não na tela. Em /contas-pagar, a barra de ações em lote abriu em y=1184 com janela de 768 px (416 px abaixo da dobra) e, a 375, em y=1507 com janela de 1185. O fundo escuro da confirmação vai de x=280 a 1366 e não cobre menu nem cabeçalho, que continuam clicáveis.
2. **Abas quebradas em cima do conteúdo no celular** [tela]. `TabsList` tem `h-10` fixo (`src/components/ui/tabs.tsx:30`); com `grid` de várias linhas, as linhas extras vazam por cima do que vem abaixo. Visto em Contabilidade, Segurança e Tesouraria a 375, e em Configurações já a 1366.
3. **28 de 135 rotas a 375 ficam mais largas que a tela**, até 1.199 px; 4 de 135 a 1366 [tela].
4. **Dois botões Voltar em toda tela interna no celular**, três em 5 telas [tela].
5. **Só 8 de 44 conjuntos de abas de página estão na URL**; 4 parciais. Filtros de Contas a Pagar e a Receber se perdem ao sair da tela [código].
6. **52 botões só-ícone sem nome** confirmados um a um em código vivo; mais 51 dependem só de `title` [código].
7. **626 campos sem rótulo associado** [varredura], 40+ dos piores abertos e confirmados [código].
8. **`text-secondary` é praticamente invisível**: 1,05:1 no escuro e 1,11:1 no claro sobre cartão. "Entradas (compras)" em /notas-fiscais some na captura [tela].

## 1. Navegação

### 1.1 Item ativo, breadcrumb, título, voltar

| Item | Estado | Evidência |
|---|---|---|
| Item ativo do menu | OK na regra (`aria-current`). Falha em `/dashboard`: nenhum item marcado no menu lateral, embora `/` marque Dashboard | [tela] `json/dashboard__1366` `ativoNav=[]`; o celular trata o alias em `src/components/layout/sidebar/MobileBottomNav.tsx:35` |
| Breadcrumb | Oculto só em `/` e `/dashboard`. No celular os pais viram só ícone; pai sem ícone cadastrado usa a própria seta do separador, e sai "> > >" (Asaas, Bitrix24, Compliance) | [código+tela] `src/components/navigation/ContextualBreadcrumbs.tsx` (`iconByRoute[...] ?? ChevronRight`, `hidden sm:inline`) |
| Empresa repetida | O nome aparece 4 vezes a 1366: duas no cabeçalho, no menu e no breadcrumb | [tela] `shots/contas_pagar__1366` |
| Título do documento | OK: `<tela> · <empresa> — Promo Finance` | [código] `src/components/providers/NavigationTracker.tsx:51-63` |
| Rolagem ao voltar | OK: restaura no Voltar do navegador e move o foco ao conteúdo | [código] `NavigationTracker.tsx:100-113` |
| Voltar (`useSmartBack`) | OK: pilha interna, senão rota pai; fecha modal antes; respeita formulário não salvo | [código] `src/hooks/useSmartBack.ts` |

### 1.2 Botões Voltar na mesma tela

O shell sempre monta o breadcrumb com Voltar; no celular monta também o do cabeçalho.

| Onde | Desktop | Celular | Evidência |
|---|---:|---:|---|
| Toda tela interna | 1 | **2** | `src/components/layout/MobileHeader.tsx:18` + `src/components/navigation/ContextualBreadcrumbs.tsx:160` [tela: 16 capturas a 375 conferidas] |
| /configuracoes/preferencias | **2** | **3** | + `src/pages/configuracoes/MinhasPreferencias.tsx:155` [tela 1366] |
| /configuracoes/filtros-salvos | **2** | **3** | + `src/pages/configuracoes/FiltrosSalvos.tsx:88` [tela 1366] |
| /admin/filtros-compartilhados | **2** | **3** | + `src/pages/admin/SharedFiltersAdmin.tsx:109` [código] |
| /admin/insights-ia/anomalia/:id | **2** | **3** | + `src/pages/admin/AnomaliaDetalhe.tsx:61`; o comentário na l.59 diz "Único Voltar da tela" [tela 375] |
| Pagamentos recorrentes | **2** | **3** | + `src/pages/PagamentosRecorrentes.tsx:31-38`, feito à mão (`Link` com `Button` dentro: dois controles aninhados) [código] |

### 1.3 Abas × URL

44 conjuntos em `src/pages` e 39 em componentes (sem `ui/`, `dev/` e depuração).

**Páginas**

| Onde | Abas | Vai para a URL? |
|---|---:|---|
| `src/pages/AdminSystemHealth.tsx:153` | 6 | NÃO (`defaultValue` não controlado) |
| `src/pages/Alertas.tsx:307` | 4 | NÃO (estado local) |
| `src/pages/Asaas.tsx:228` | 9 | SIM (`useUrlTab`, cria entrada no histórico) |
| `src/pages/BIFuturista.tsx:237` | 4 | SIM (`useUrlTab`, cria entrada no histórico) |
| `src/pages/Bitrix24.tsx:178` | 5 | NÃO (`defaultValue` não controlado) |
| `src/pages/Bling.tsx:125` | 8 | NÃO (`useSearchParams` aqui é só o `code` do OAuth, l.41) |
| `src/pages/BoletosHeader.tsx:108` | 2 | NÃO (estado local) |
| `src/pages/Categorias.tsx:63` | 2 | NÃO (estado local) |
| `src/pages/CentroCustosArvore.tsx:156` | 2 | NÃO (estado local) |
| `src/pages/Clientes.tsx:196` | 2 | PARCIAL: lê `#scoring` ao abrir (l.196); trocar de aba não grava |
| `src/pages/Cobrancas.tsx:168` | 7 | PARCIAL: só `#whatsapp` (l.128, l.170-177); as outras 6 abas não |
| `src/pages/Conciliacao.tsx:195` | 9 | NÃO (`useState` em src/hooks/useConciliacaoPage.ts:33); os filtros da mesma tela vão |
| `src/pages/ConciliacaoPendentes.tsx:111` | 3 | NÃO (estado local) |
| `src/pages/Configuracoes.tsx:123` | 15 | SIM (`useUrlTab`, cria entrada no histórico) |
| `src/pages/Contabilidade.tsx:190` | 14 | SIM, com `replace` (l.79-91): Voltar não volta à aba anterior |
| `src/pages/Demonstrativos.tsx:253` | 3 | SIM (`useUrlTab`, cria entrada no histórico) |
| `src/pages/Integracoes.tsx:244` | 7 | SIM (`useUrlTab`, cria entrada no histórico) |
| `src/pages/NotasFiscaisAbas.tsx:104` | 7 | NÃO (`defaultValue` não controlado) |
| `src/pages/OrcamentoEvento.tsx:233` | 2 | NÃO (`defaultValue` não controlado) |
| `src/pages/PixHub.tsx:50` | 4 | NÃO (estado local) |
| `src/pages/Relatorios.tsx:331` | 7 | SIM (`useUrlTab`, cria entrada no histórico) |
| `src/pages/Seguranca.tsx:65` | 8 | SIM (`useUrlTab`, cria entrada no histórico) |
| `src/pages/Tesouraria.tsx:36` | 4 | NÃO (estado local) |
| `src/pages/ThemeDiagnostics.tsx:176` | 3 | NÃO (`defaultValue` não controlado) |
| `src/pages/Usuarios.tsx:228` | 2 | NÃO (`defaultValue` não controlado) |
| `src/pages/Vendedores.tsx:199` | 2 | NÃO (`defaultValue` não controlado) |
| `src/pages/admin/ComplianceAuditoria.tsx:47` | 6 | PARCIAL: lê `?tab=` (l.27-31), clicar na aba grava só no localStorage; com `?tab=` na barra o link fica desatualizado |
| `src/pages/admin/InsightsIA.tsx:26` | 4 | NÃO (estado local) |
| `src/pages/admin/SRECommandCenter.tsx:121` | 1+map | PARCIAL: grava com `replace` (l.88-94), mas só lê a URL na montagem (l.73-74) |
| `src/pages/admin/SSOAdmin.tsx:55` | 6 | NÃO (`defaultValue` não controlado) |
| `src/pages/benchmarking/BenchmarkResultTabs.tsx:102` | 4 | NÃO (`defaultValue` não controlado) |
| `src/pages/benchmarking/BenchmarkingConcorrentes.tsx:117` | 2 | NÃO (estado local) |
| `src/pages/configuracoes/HistoricoNotificacoes.tsx:201` | 4 | NÃO (estado local) |
| `src/pages/tributario/CalculadoraTributaria.parts.tsx:51` | 4 | NÃO (estado local) |
| `src/pages/tributario/ConsultaRapidaFiscal.tsx:23` | 3 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/DarfConsolidado.tsx:214` | 3 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/HistoricoFinanceiro.tsx:57` | 3 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/IcmsStDifal.tsx:44` | 4 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/IpiIss.tsx:22` | 3 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/IrpjCsllLucroRealApuracao.tsx:79` | 3 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/ObrigacoesAcessorias.tsx:297` | 3 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/OportunidadesElisao.tsx:134` | 7 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/PisCofinsCreditos.tsx:140` | 4 | NÃO (`defaultValue` não controlado) |
| `src/pages/tributario/SimulacaoRegimes.parts.tsx:158` | 1+map | NÃO (`defaultValue` não controlado) |

**Componentes** (nem todos precisam de URL; diálogos e gráficos podem ficar locais)

| Onde | Abas | Vai para a URL? |
|---|---:|---|
| `src/components/admin/GerenciadorPermissoes.tsx:281` | 1+map | NÃO (estado local) |
| `src/components/admin/sso/SSOSandboxPanel.tsx:193` | 3 | NÃO (estado local) |
| `src/components/admin/sso/ScimSetupGuide.tsx:208` | 3 | NÃO (`defaultValue` não controlado) |
| `src/components/admin/sso/ScimTokensTab.tsx:81` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/admin/telemetry/RegrasAlertaPanel.tsx:123` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/analytics/InadimplenciaSegmentada.tsx:93` | 3 | NÃO (`defaultValue` não controlado) |
| `src/components/api/DocumentacaoAPI.tsx:60` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/asaas/NovaCobrancaDialog.tsx:255` | 2 | NÃO (estado local) |
| `src/components/auth/MFASettings.tsx:103` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/clientes/AnaliseCreditoPanel.tsx:97` | 4 | NÃO (estado local) |
| `src/components/cobranca/FilaCobrancasPanel.tsx:161` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/cobranca/NegativacoesProtestosPanel.tsx:120` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/cobranca/ReguaCobrancaConfig.tsx:367` | 5 | NÃO (`defaultValue` não controlado) |
| `src/components/cobranca/previsao/PrevisaoClientesList.tsx:35` | 4 | NÃO (estado local) |
| `src/components/compliance/TrilhaTributariaTab.tsx:30` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/conciliacao/ImportarExtratoDialogArquivoLocal.tsx:35` | 2 | NÃO (estado local) |
| `src/components/conciliacao/ia/HistoricoConciliacaoDialog.tsx:64` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/contabilidade/AuditoriaCFCPanel.tsx:254` | 4 | NÃO (estado local) |
| `src/components/contabilidade/elisao/ElisaoFiscalTab.tsx:138` | 4 | NÃO (estado local) |
| `src/components/contas-pagar/LeitorCodigoBarras.tsx:174` | 2 | NÃO (estado local) |
| `src/components/contas-receber/ContaReceberDetailDrawer.tsx:283` | 5 | NÃO (estado local) |
| `src/components/dashboard/FluxoCaixaChart.tsx:81` | 1+map | NÃO (estado local) |
| `src/components/dashboard/PrevisaoIA.tsx:263` | 4 | NÃO (estado local) |
| `src/components/dashboard-empresa/EmpresaCharts.tsx:101` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/dashboard-receber/ReceberCharts.tsx:57` | 4 | NÃO (`defaultValue` não controlado) |
| `src/components/demonstrativos/FonteDadosToggle.tsx:29` | 2 | NÃO (estado local) |
| `src/components/fluxo-caixa/FluxoCaixaHeader.tsx:57` | 4 | SIM: `?periodo=` (src/hooks/useFluxoCaixaPage.ts:28) |
| `src/components/insights-ia/anomalia/EntidadeDetalheDrawer.tsx:94` | 2 | NÃO (estado local) |
| `src/components/nfe/ContingenciaNFe.tsx:181` | 2 | NÃO (estado local) |
| `src/components/nfe/SefazAnalytics.tsx:193` | 3 | NÃO (estado local) |
| `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx:139` | 3 | NÃO (`defaultValue` não controlado) |
| `src/components/reforma-tributaria/GestorCreditosTributarios.tsx:404` | 3 | NÃO (estado local) |
| `src/components/reforma-tributaria/ModuloIRPJCSLL.tsx:273` | 3 | NÃO (`defaultValue` não controlado) |
| `src/components/reforma-tributaria/RelatoriosContabeisTributariosTabs.tsx:161` | 5 | NÃO (estado local) |
| `src/components/reforma-tributaria/RetencoesFonte.tsx:375` | 3 | NÃO (estado local) |
| `src/components/relatorios/RelatoriosAgendados.tsx:180` | 2 | NÃO (`defaultValue` não controlado) |
| `src/components/security/RateLimitDashboard.tsx:169` | 4 | NÃO (`defaultValue` não controlado) |
| `src/components/simuladores/SimuladorAntecipacao.tsx:250` | 2 | NÃO (estado local) |
| `src/components/tributario/benchmarks/AbasCatalogosFiscais.tsx:13` | 4 | NÃO (estado local) |

"N+map" = gatilhos gerados por laço. Prioridade para mover: Conciliação (9), Bling (8), Notas Fiscais (7), Cobranças (7), Oportunidades de Elisão (7), System Health (6), SSO (6), Bitrix24 (5).

### 1.4 Filtros × URL

| Tela | Filtro | Página | Ao sair e voltar | Evidência |
|---|---|---|---|---|
| Conciliação | URL + localStorage por empresa | - | mantém (modelo a copiar) | `src/hooks/useConciliacaoPageState.ts:100-120` |
| Contas a Pagar | estado local (busca, status, centro, aprovação, avançado) | `?page=` | **perde filtro e mantém o número da página**: pode cair numa página que não corresponde | `src/hooks/useContasPagarLogic.ts:40-56` |
| Contas a Receber | estado local (7 filtros) | `?page=` | idem | `src/hooks/useContasReceberLogic.ts:33-46` |
| Clientes, Fornecedores, Dashboard Receber, Logs de auditoria, Razão, Lançamentos | conta do usuário + localStorage | - | mantém, mas o link não leva o filtro | `src/pages/Clientes.tsx:54`, `Fornecedores.tsx:58`, `DashboardReceber.tsx:34`, `AuditLogs.tsx:233`, `src/components/contabilidade/RazaoDiarioTab.tsx:69`, `LancamentosTab.tsx:31` |
| Movimentações, Boletos, Notas Fiscais, Compras, Centro de Custos | estado local | - | perde | `src/pages/Movimentacoes.tsx:153-154`, `Boletos.tsx:37-38`, `NotasFiscais.tsx:31-32`, `Compras.tsx:49`, `CentroCustos.tsx:20` |

## 2. Modais feitos à mão

Causa comum: nenhum usa portal (`grep -rn createPortal src --include=*.tsx` = 0), então todos herdam o achado 0.1.

| Componente | Usos | Esc | Foco entra | Foco preso | Foco volta | Fundo fecha | Outros |
|---|---|---|---|---|---|---|---|
| `src/components/ui/confirm-dialog.tsx` | 29 arquivos + `useConfirm` em 19 | sim (l.144) | sim, em Cancelar (l.111) | sim (l.113) | sim (l.137) | sim, **mesmo durante a gravação** (l.170, X l.183) | sem trava de rolagem; sem `aria-describedby` |
| `src/components/ui/confirmation-dialog.tsx` | 8 arquivos (Pix, Asaas) | sim (l.103) | **não** | **não** | **não** | sim, bloqueado ao gravar (l.141) | id fixo; encosta nas bordas a 375; X de 20 px (l.163) |
| `src/components/ui/modal.tsx` | **0 (código morto)** | sim | não | não | não | sim (l.82) | id fixo `modal-title` |
| `src/components/onboarding/GuidedTour.tsx` | shell | **não** | **não** | **não** | **não** | boas-vindas não (l.209), passos sim (l.261) | sem `role="dialog"`; z-90 a 100 |
| `src/components/onboarding/OnboardingChecklist.tsx:205` | dashboard | não | não | não | não | não | comemoração inalcançável: o componente devolve nulo ao completar (l.192) |
| `src/components/ui/ux-validator/ReportModal.tsx:17` | só desenvolvimento | não | não | não | não | - | não vai para produção |

- **Dois tours para o usuário novo** [código]: `GuidedTour` e `OnboardingTour` são montados juntos em `src/components/layout/MainLayout.tsx:126` e `:129`, ambos com "Bem-vindo ao Promo Finance!".
- `ConfirmationDialog` é o de pagamento (`src/components/contas-pagar/PagarViaPixDialog.tsx:151`, `src/components/asaas/TransferenciaPixDialog.tsx:196`) e é o pior em teclado.
- Texto em inglês na exclusão: título "Purge Command" e botão "Confirmar Purge" em `src/pages/ContasPagar.tsx` linhas 304 e 306.
- Diálogos Radix (`dialog.tsx`, `sheet.tsx`, `alert-dialog.tsx`): Esc, foco e portal corretos. O X do `dialog.tsx:63` fica com 16 px no desktop (`sm:p-0`).

Medição em /contas-pagar com um item marcado :

| Largura | Janela | Barra em lote | Confirmação | Fundo escuro |
|---|---|---|---|---|
| 1366 | 768 | y 1184 a 1246 (**fora da tela**), x 280 a 739 (não centralizada) | y 175 a 395, com a página rolada a 872 | x 280 a 1366: menu e cabeçalho de fora |
| 375 | 547×1185 (página alargada) | y 1507 a 1613 (**fora da tela**) | y 401 a 669 | x 0 a 375 de 547 |

A confirmação só apareceu na janela com a página já rolada nessa posição. O comportamento com a página no topo **não foi verificado** (servidor saiu do ar antes da medição).

## 3. Camadas (z-index) e colisões

| Elemento | z | Posição | Arquivo |
|---|---:|---|---|
| Cabeçalho desktop | 30 | topo | `src/components/layout/Header.tsx:111` |
| Cabeçalho celular | 40 | topo | `src/components/layout/MobileHeader.tsx:16` |
| Menu lateral | 40 | esquerda | `src/components/layout/ResponsiveSidebar.tsx:46` |
| Copilot geral | 40 | bottom-24 right-4; md: bottom-20 right-20; 56 px | `src/components/copilot/CopilotGlobalFloat.tsx:213` |
| Rede + instalar app | 40 | celular bottom-20 right-4; desktop bottom-4 right-4 | `src/components/layout/MainLayout.tsx:137-138` |
| Barra inferior celular | 50 | bottom-0, 80 px | `src/components/layout/sidebar/MobileBottomNav.tsx:22` |
| Faixa de instalar app | 50 | bottom-24 right-4; md: bottom-4 | `src/components/pwa/PWAInstallBanner.tsx:14` |
| Faixa offline | 50 | topo, largura toda | `src/components/offline/OfflineBanner.tsx:67`, `:139` |
| Ações em lote | 50 (preso na página) | bottom-20; md: bottom-6 | `src/components/ui/bulk-actions-bar.tsx:69-73` |
| Copilot Tributário | 50 (preso) | bottom-6 right-6 | `src/components/tributario/dashboard/CopilotTributarioFloat.tsx:160` |
| Confirmações à mão | 50 (preso) | tela toda | `confirm-dialog.tsx:167`, `confirmation-dialog.tsx:142`, `modal.tsx:80` |
| Dialog, Alert, Sheet, Drawer | 50 | portal | `dialog.tsx:22,41`, `alert-dialog.tsx:19,38`, `sheet.tsx:27,40`, `drawer.tsx:26,41` |
| Diagnóstico de início | 50 | top-4 right-4 | `src/components/common/StartupDiagnostic.tsx:21` |
| Filtros avançados | 60 | popover | `src/components/ui/advanced-filters.tsx:185` |
| Botão raio preto (só dev) | 60 | bottom-6 left-6 (preso) | `src/components/ui/ux-validator.tsx:205` |
| Tour guiado | 90 a 100 | tela toda | `GuidedTour.tsx:209,261,274,301` |
| Confete | 9999 | tela toda | `src/components/conciliacao/SugestoesMatchIA.tsx:160` |
| Tour antigo (Joyride) | 10000 | tela toda | `src/components/onboarding/OnboardingTour.tsx:85` |

Não há escala: 13 valores (10, 30, 40, 50, 60, 90, 91, 92, 100, 110, 9998, 9999, 10000) e 50 é usado tanto por barra quanto por diálogo.

**Colisões**

| Largura | Quem | Medida | Base |
|---|---|---|---|
| 375 | Copilot × indicador de rede | 12 px sobrepostos (716 × 704) | [tela] |
| 375 | indicador de rede × barra inferior | 1 px (732 × 731) | [tela] |
| 375 | Copilot × valores da lista (Tesouraria) | cobre "A Receber" e "A Pagar" | [tela] |
| 375 | faixa de instalar × Copilot | mesma coordenada (bottom-24 right-4) | [código] |
| 375 | ações em lote × rede × Copilot × avisos | mesma faixa entre 80 e 152 px do rodapé, quando a barra for realmente fixa | [código] |
| 1366 | Copilot × conteúdo | cobre o cartão "Aprovações Urgentes" e a chave "Ativo" da régua em /configuracoes | [tela] |
| 1366 | faixa de instalar × rede | mesma coordenada (bottom-4 right-4) | [código] |
| 1366 | Copilot Tributário × rede | 24 a 80 px sobre 16 a 44 px do rodapé | [código] |
| ambas | faixa offline × cabeçalho | cobre o cabeçalho e o Voltar | [código] |

**Botões com raio:** (a) o verde pequeno é o indicador de rede (`src/components/ui/network-status-indicator.tsx:216`), aparece em produção em todas as telas, e o alvo da dica (l.186) não recebe foco; (b) o preto de 56 px sobre o conteúdo é ferramenta de desenvolvimento (`ux-validator.tsx:209`, travada por `import.meta.env.DEV` na l.42/200) e **não vai para produção**.

## 4. Acessibilidade

### 4.1 Botões só-ícone sem nome

Varredura própria: 115 sem `aria-label`; 51 têm `title` (dá nome, mas não aparece no toque); 64 sem nada. Destes, 16 estão em componentes sem uso ou só de desenvolvimento. **Vivos e abertos: 48 + 4 gatilhos de dica/popover = 52.** O inventário contava 61; os 30 que ele lista foram todos confirmados.
Em 3 deles existe `TooltipContent`, que descreve mas não nomeia.

| Onde | Ícone |
|---|---|
| `src/components/admin/sso/SSOProvidersList.tsx:167` | Trash2 |
| `src/components/admin/sso/SSOWizardDialogDominiosEmailPermitidos.tsx:62` | Plus |
| `src/components/admin/sso/SSOWizardDialogDominiosEmailPermitidos.tsx:70` | X |
| `src/components/admin/sso/ScimTokensTab.tsx:198` | Trash2 |
| `src/components/api/DocumentacaoAPI.tsx:82` | condicional |
| `src/components/api/DocumentacaoAPI.tsx:99` | condicional |
| `src/components/asaas/AssinaturasListPanel.tsx:111` | condicional |
| `src/components/asaas/LinksListPanel.tsx:91` | condicional |
| `src/components/audit/AuditSecurityAlerts.tsx:38` | X |
| `src/components/auth/MFASettings.tsx:302` | LogOut |
| `src/components/boletos/BoletoPreviewPanel.tsx:115` | condicional |
| `src/components/categorias/CategoriaForm.tsx:160` | condicional |
| `src/components/centros-custo/CentroCustoTree.tsx:130` | condicional |
| `src/components/cobranca/NegociacaoIA.tsx:341` | condicional |
| `src/components/cobranca/previsao/PrevisaoClienteCard.tsx:119` | MessageSquare |
| `src/components/compliance/AuditFiltersBar.tsx:223` | RotateCcw |
| `src/components/compliance/TrilhaTable.tsx:290` | ChevronLeft |
| `src/components/compliance/TrilhaTable.tsx:298` | ChevronRight |
| `src/components/comprovantes/ComprovanteOCR.tsx:317` | X |
| `src/components/conciliacao/ia/SugestoesMatchSections.tsx:262` | FileText |
| `src/components/contabilidade/sped-ecf-historico/HistoricoRow.tsx:121` | Download (com dica) |
| `src/components/contabilidade/sped-ecf-historico/HistoricoRow.tsx:136` | FileArchive (com dica) |
| `src/components/dashboard/AlertasPreditivosPanel.tsx:119` | condicional |
| `src/components/error/ErrorBoundary.tsx:140` | condicional |
| `src/components/expert/DocumentAnalyzer.tsx:217` | X |
| `src/components/expert/ExpertChatMessages.tsx:145` | condicional |
| `src/components/expert/ProactiveSuggestions.tsx:323` | ChevronRight |
| `src/components/expert/ProactiveSuggestions.tsx:331` | X |
| `src/components/layout/sidebar/SidebarNavGroups.tsx:173` | GroupIcon (com dica) |
| `src/components/nfe/AlertasRejeicao.tsx:253` | RefreshCw |
| `src/components/nfe/AlertasRejeicao.tsx:385` | Check |
| `src/components/nfe/AlertasRejeicao.tsx:397` | Trash2 |
| `src/components/nfe/EventoDetalhes.tsx:65` | Copy |
| `src/components/nfe/EventoDetalhes.tsx:82` | Copy |
| `src/components/nfe/NFePreview.tsx:74` | condicional |
| `src/components/nfe/NovaNFeForm.tsx:374` | XCircle |
| `src/components/nfe/sefaz-monitor/SefazAlertsPanel.tsx:165` | XCircle |
| `src/components/onboarding/GuidedTour.tsx:356` | condicional |
| `src/components/onboarding/OnboardingChecklist.tsx:369` | motion.div |
| `src/components/reforma-tributaria/AlertasTributarios.tsx:356` | CheckCircle2 |
| `src/components/reforma-tributaria/ApuracaoMensal.tsx:332` | Calculator |
| `src/components/reforma-tributaria/ApuracaoMensal.tsx:345` | Send |
| `src/pages/ResetPassword.tsx:285` | condicional |
| `src/pages/ResetPassword.tsx:319` | condicional |
| `src/pages/bloqueios-duplicidade/BloqueiosTable.tsx:199` | Info |
| `src/pages/bloqueios-duplicidade/FiltersBar.tsx:88` | RefreshCcw |
| `src/pages/tributario/IrpjCsllLucroRealApuracao.tsx:146` | Trash2 |
| `src/pages/tributario/IrpjCsllLucroRealApuracao.tsx:228` | Trash2 |
| `src/components/analytics/BenchmarkingSetorial.tsx:273` | gatilho de dica/popover |
| `src/components/demonstrativos/FonteDadosToggle.tsx:55` | gatilho de dica/popover |
| `src/components/contas-pagar/CategorizacaoIABadge.tsx:56` | gatilho de dica/popover |
| `src/components/ui/advanced-filters.tsx:87` | gatilho de dica/popover |

Mais graves: excluir/revogar sem nome (`SSOProvidersList.tsx:167`, `ScimTokensTab.tsx:198`, `MFASettings.tsx:302`), **transmitir apuração** (`ApuracaoMensal.tsx:345`) e as cores da categoria (`CategoriaForm.tsx:160`), que não dizem qual cor nem qual está marcada.
Sem uso (candidatos a remoção, contagem de importadores por `grep -rlE "ui/<nome>['\"]"` = 0): `data-grid`, `data-table`, `tree-view`, `collapse`, `file-upload`, `search-input`, `modal`, `dropdown`.

### 4.2 Foco visível

A regra global `:focus-visible` em `src/index.css` cobre o padrão; classes utilitárias a vencem. Dos 74 `outline-none`, os que ficam **sem substituto visível**:

- `src/components/contas-pagar/ContasPagarFilters.tsx:76, 93, 110, 132` (`border-none bg-transparent focus:ring-0`)
- `src/components/contas-receber/ContasReceberFilters.tsx:73, 91, 110, 130, 148` (idem)
- `src/components/admin/AnomaliasPanelHeader.tsx:67` [varredura]
- `src/components/command-palette/CommandPalette.tsx:129` e `src/components/ui/command.tsx:80`: campo único do painel, aceitável
- `TabsContent` em `PrevisaoIA.tsx:296-319`, `SimuladorAntecipacao.tsx:272, 339`, `Demonstrativos.tsx:281-301` [varredura]

São 9 filtros das duas telas mais usadas sem indicação de onde está o teclado.

### 4.3 Clicável sem teclado

12 em código vivo, todos abertos, nenhum com `role`, `tabIndex` ou tecla:

| Onde | O que faz |
|---|---|
| `src/components/contas-receber/ContasReceberKanban.tsx:121` | abre o título |
| `src/pages/Compras.tsx:269` (`tr`) | abre o pedido |
| `src/pages/Cobrancas.tsx:303` | escolhe o devedor |
| `src/pages/Boletos.tsx:141` | filtra pelo indicador |
| `src/components/clientes/ScoringClientesPanel.tsx:182` | escolhe o cliente |
| `src/components/nfe/AlertasRejeicao.tsx:332` | abre a rejeição |
| `src/components/contabilidade/balancete/BalanceteTable.tsx:59` (`tr`) | abre a conta |
| `src/components/contabilidade/dre-balanco/BalancoView.tsx:35` | abre a linha |
| `src/components/contabilidade/dre-balanco/DreView.tsx:40` | abre a linha |
| `src/components/reforma-tributaria/ApuracaoMensal.tsx:297` (`tr`) | escolhe o mês |
| `src/components/simuladores/SimuladorAntecipacao.tsx:277` | escolhe a instituição |
| `src/components/simuladores/SimuladorAntecipacaoParts.tsx:20` | escolhe o título |

Os `role="presentation"` (`WebhooksLogPanel.tsx:125`, `ExpertHistoryPanel.tsx:109`, `OnboardingChecklist.tsx:249`, `ContabilidadeHome.tsx:34`) foram excluídos; no primeiro o comentário confirma que há botão equivalente.

### 4.4 Ordem dos títulos

Medido em 135 rotas a 1366 (`json/*.h`): **117 saltam nível** (quase sempre h1 → h3) e 8 não têm h1 (inclui telas de erro e de token inválido). Causa única: `CardTitle` é sempre `h3` (`src/components/ui/card.tsx:33`) e quase nenhuma tela usa h2.
Além disso, o h1 do `PageHeader` (`src/components/layout/PageHeader.tsx:69`) usa `text-display`, classe sem CSS, e sai com 16 px, menor que o subtítulo de 20 px.

### 4.5 Alvos menores que 24 px

128 de 135 rotas a 1366 têm pelo menos um. `h-6` (22 botões) dá 24 px e passa no mínimo, mas não no toque confortável.

| Alvo | Tamanho | Onde |
|---|---|---|
| Links do breadcrumb | 20 px de altura | `ContextualBreadcrumbs.tsx:179`, quase todas as rotas |
| Caixa de seleção | 16×16 | `src/components/ui/checkbox.tsx:23` (todas as listas) |
| Dica "i" | 16×16 | `src/components/analytics/BenchmarkingSetorial.tsx:273` |
| Marcar etapa concluída | 20×20 | `OnboardingChecklist.tsx:369` |
| Bolinhas do tour | 8×8 | `GuidedTour.tsx:356` |
| X da confirmação / X do diálogo no desktop | 20 / 16 | `confirmation-dialog.tsx:163`, `dialog.tsx:63` |
| Escolher transação na baixa | 16 px de altura, letra de 8 px | `src/components/contas-receber/BaixaAutomaticaDialogCorrespondenciasAutomaticas.tsx:94` |
| Link do histórico | 20 px de altura | `src/pages/configuracoes/HistoricoNotificacoes.tsx:322` |
| Dispensar alerta SEFAZ | 16×16 | `src/components/nfe/sefaz-monitor/SefazAlertsPanel.tsx:165` |
| Fechar aviso (toast) | 20×20 | biblioteca sonner |

### 4.6 Campos sem rótulo associado

Varredura: 626 campos sem `aria-label`, `htmlFor` correspondente ou `FormControl`; em 342 há um rótulo visual ao lado que só precisa ser ligado, 86 têm só `placeholder` (nome frágil, some ao digitar) e 198 não têm nenhum dos dois. O inventário contava 165 porque olhava só campo com `placeholder`. Em tela: 74 de 135 rotas a 1366. Pode haver falso positivo onde o rótulo vem do componente pai.

Piores, linha aberta e confirmada:

| Onde | Campo |
|---|---|
| `src/components/contas-pagar/ContasPagarFilters.tsx:76` | status |
| `src/components/contas-pagar/ContasPagarFilters.tsx:93` | centro de custo |
| `src/components/contas-pagar/ContasPagarFilters.tsx:110` | aprovação |
| `src/components/contas-pagar/ContasPagarFilters.tsx:132` | ordenação |
| `src/components/contas-receber/ContasReceberFilters.tsx:73` | status |
| `src/components/contas-receber/ContasReceberFilters.tsx:91` | empresa |
| `src/components/contas-receber/ContasReceberFilters.tsx:110` | forma |
| `src/components/contas-receber/ContasReceberFilters.tsx:130` | conta bancária |
| `src/components/contas-receber/ContasReceberFilters.tsx:148` | centro de custo |
| `src/components/contas-pagar/ContaPagarFormFormulario.tsx:153` | fornecedor |
| `src/components/contas-receber/ContaReceberFormFieldsCliente.tsx:62` | busca de cliente |
| `src/components/contas-receber/ContaReceberFormFieldsCliente.tsx:70` | cliente |
| `src/components/contas-receber/BaixaAutomaticaDialog.tsx:676` | conta que recebe a baixa |
| `src/components/contas-bancarias/TransferenciaDialog.tsx:164` | valor da transferência |
| `src/components/conciliacao/ConciliacaoSplitDialog.tsx:218` | valor do rateio |
| `src/components/conciliacao/ConciliacaoSplitDialog.tsx:258` | busca |
| `src/components/conciliacao/ConciliacaoFilters.tsx:87` | data início |
| `src/components/conciliacao/ConciliacaoFilters.tsx:93` | data fim |
| `src/components/conciliacao/ConciliacaoFilters.tsx:109` | valor mínimo |
| `src/components/conciliacao/ConciliacaoFilters.tsx:117` | valor máximo |
| `src/components/conciliacao/ConciliacaoManualDialog.tsx:212` | busca |
| `src/components/conciliacao/ConciliacaoToolbar.tsx:66` | busca |
| `src/components/conciliacao/RegrasConciliacaoPanel.tsx:176` | busca |
| `src/components/conciliacao/RegrasConciliacaoPanel.tsx:195` | liga/desliga regra |
| `src/components/contabilidade/NovoLancamentoDialog.tsx:116` | data |
| `src/components/contabilidade/NovoLancamentoDialog.tsx:171` | conta contábil |
| `src/components/contabilidade/NovoLancamentoDialog.tsx:191` | D/C |
| `src/components/contabilidade/NovoLancamentoDialog.tsx:213` | valor da partida |
| `src/components/contabilidade/contabilizacao-automatica/RegrasTable.tsx:116` | nome |
| `src/components/contabilidade/contabilizacao-automatica/RegrasTable.tsx:182` | conta débito |
| `src/components/contabilidade/contabilizacao-automatica/RegrasTable.tsx:199` | conta crédito |
| `src/components/contabilidade/contabilizacao-automatica/RegrasTable.tsx:235` | prioridade |
| `src/components/contabilidade/contabilizacao-automatica/RegrasTable.tsx:266` | ativo |
| `src/components/asaas/tabs/CobrancasTab.tsx:95` | busca |
| `src/components/asaas/tabs/CobrancasTab.tsx:103` | status |
| `src/components/asaas/tabs/CobrancasTab.tsx:116` | data início |
| `src/components/asaas/tabs/CobrancasTab.tsx:122` | data fim |
| `src/components/asaas/tabs/CobrancasTabConteudo.tsx:120` | seleção da linha (24 na tela) |
| `src/components/asaas/TransferenciaPixHistoryPanel.tsx:102` | data início |
| `src/components/asaas/TransferenciaPixHistoryPanel.tsx:108` | data fim |
| `src/components/asaas/ClientesAsaasDialog.tsx:108` | nome |
| `src/components/asaas/ClientesAsaasDialog.tsx:118` | e-mail |
| `src/components/cobranca/ReguaCobrancaConfig.tsx:206` | Auto |
| `src/components/cobranca/ReguaCobrancaConfig.tsx:215` | Ativo (30 na tela) |
| `src/components/cobranca/ReguaCobrancaConfig.tsx:403` | template ativo |
| `src/components/cobranca/ReguaCobrancaConfig.tsx:464` | corpo do template |
| `src/components/alertas/AlertaComponents.tsx:159` | seleção do alerta (24 na tela) |
| `src/components/admin/sso/SSOProvidersList.tsx:119` | ativo (24 na tela) |
| `src/pages/Usuarios.tsx:330` | papel do usuário (24 na tela) |
| `src/pages/organizacoes/Organizacoes.parts.tsx:204` | papel do membro (24 na tela) |
| `src/components/ui/table-pagination.tsx:42` | itens por página (todas as listas) |
| `src/components/shared/StandardFilterSection.tsx:36` | busca padrão das listas |

### 4.7 Movimento reduzido

Cobertos: animação CSS (`src/index.css:556`) e deslocamento do framer-motion (`MotionConfig reducedMotion="user"` em `src/App.tsx`, que não segura opacidade, sombra nem cor). **Escapam**:

- Rolagem suave por JavaScript: `CopilotGlobalFloat.tsx:107`, `CopilotTributarioFloat.tsx:50`, `src/hooks/useHighlightFromUrl.ts:68`, `src/pages/InteligenciaOperacional.tsx:30`, `crosscheck.ts:81`
- Pulsos infinitos de opacidade/sombra: `GuidedTour.tsx:283-293`, `OfflineBanner.tsx:77-81, 192-194`
- Confete: chamadas em `src/lib/toast-confetti.tsx:68-124`, `SugestoesMatchIA.tsx:162`, `src/pages/tributario/OnboardingTributario.tsx:182`. `src/lib/confetti-lazy.ts` dispara direto e `grep -rn disableForReducedMotion src` = 0.

### 4.8 Contraste de cada par texto × fundo

Razão WCAG calculada a partir dos valores de `src/index.css`. **Negrito** < 3 (reprova até texto grande); _itálico_ < 4,5 (reprova texto normal). O portão do repositório (`scripts/a11y/contrast.mjs`) confere só 8 pares, todos de botão sólido, e por isso não acusa nada disso.

- `text-secondary` (60 usos): cor de **fundo** usada como texto. Ex.: `src/pages/NotasFiscaisAbas.tsx:202` ("Entrada"), `src/components/contabilidade/dre-balanco/BalancoView.tsx:70`, `src/components/ui/status-badge.tsx:73`, `src/components/contas-receber/row/rowConfig.ts:38`.
- `text-t2`: `src/pages/ContasPagar/components/List.tsx:209`, `src/components/motion/StatCard.tsx:68`, `src/components/layout/sidebar/SidebarNavGroups.tsx:238`.
- Barra inferior do celular: `text-muted-foreground/60` (3,36) ainda com `opacity-60` e letra de 10 px (`MobileBottomNav.tsx:50, 79`).
- Tema claro: verde, amarelo, vermelho e azul como texto reprovam (2,49 a 3,55), inclusive valores financeiros.

#### Tema escuro

| texto \ fundo | background | card | muted | secondary | popover | bg-2 | bg-3 |
|---|---:|---:|---:|---:|---:|---:|---:|
| `text-foreground` | 17,71 | 17,46 | 15,07 | 16,57 | 17,46 | 16,51 | 15,10 |
| `text-foreground/80` | 11,34 | 11,23 | 10,02 | 10,81 | 11,23 | 10,78 | 10,04 |
| `text-foreground/60` | 6,66 | 6,64 | 6,21 | 6,52 | 6,64 | 6,51 | 6,22 |
| `text-foreground/40` | _3,51_ | _3,53_ | _3,52_ | _3,56_ | _3,53_ | _3,56_ | _3,52_ |
| `text-foreground/20` | **1,71** | **1,73** | **1,84** | **1,79** | **1,73** | **1,79** | **1,83** |
| `text-muted-foreground` | 7,59 | 7,48 | 6,46 | 7,10 | 7,48 | 7,08 | 6,47 |
| `text-muted-foreground/80` | 5,17 | 5,13 | 4,63 | 4,96 | 5,13 | 4,95 | 4,64 |
| `text-muted-foreground/70` | _4,20_ | _4,18_ | _3,87_ | _4,08_ | _4,18_ | _4,07_ | _3,87_ |
| `text-muted-foreground/60` | _3,37_ | _3,36_ | _3,20_ | _3,32_ | _3,36_ | _3,32_ | _3,20_ |
| `text-muted-foreground/50` | **2,67** | **2,68** | **2,63** | **2,68** | **2,68** | **2,68** | **2,63** |
| `text-muted-foreground/40` | **2,11** | **2,13** | **2,14** | **2,15** | **2,13** | **2,15** | **2,14** |
| `text-muted-foreground/30` | **1,67** | **1,69** | **1,74** | **1,73** | **1,69** | **1,73** | **1,74** |
| `text-muted-foreground/20` | **1,35** | **1,36** | **1,42** | **1,40** | **1,36** | **1,40** | **1,42** |
| `text-secondary` | **1,07** | **1,05** | **1,10** | **1,00** | **1,05** | **1,00** | **1,10** |
| `text-accent` | **1,18** | **1,16** | **1,00** | **1,10** | **1,16** | **1,10** | **1,00** |
| `text-primary` | 4,53 | _4,47_ | _3,86_ | _4,24_ | _4,47_ | _4,23_ | _3,86_ |
| `text-primary/60` | **2,31** | **2,31** | **2,20** | **2,29** | **2,31** | **2,28** | **2,20** |
| `text-destructive` | 7,02 | 6,92 | 5,97 | 6,57 | 6,92 | 6,54 | 5,98 |
| `text-success` | 10,33 | 10,19 | 8,79 | 9,67 | 10,19 | 9,63 | 8,81 |
| `text-warning` | 11,29 | 11,13 | 9,61 | 10,57 | 11,13 | 10,53 | 9,63 |
| `text-info` | 7,92 | 7,80 | 6,74 | 7,41 | 7,80 | 7,38 | 6,75 |
| `text-t0` | 17,94 | 17,68 | 15,26 | 16,78 | 17,68 | 16,72 | 15,29 |
| `text-t1` | 7,61 | 7,50 | 6,48 | 7,12 | 7,50 | 7,10 | 6,49 |
| `text-t2` | _3,43_ | _3,38_ | **2,92** | _3,21_ | _3,38_ | _3,20_ | **2,93** |
| `text-acc` | 4,53 | _4,47_ | _3,86_ | _4,24_ | _4,47_ | _4,23_ | _3,86_ |
| `text-acc-2` | 6,84 | 6,74 | 5,82 | 6,40 | 6,74 | 6,37 | 5,83 |
| `text-ok` | 10,30 | 10,15 | 8,76 | 9,64 | 10,15 | 9,60 | 8,78 |
| `text-warn` | 11,18 | 11,02 | 9,51 | 10,46 | 11,02 | 10,42 | 9,53 |
| `text-bad` | 6,98 | 6,88 | 5,94 | 6,53 | 6,88 | 6,50 | 5,95 |

#### Tema claro

| texto \ fundo | background | card | muted | secondary | popover | bg-2 | bg-3 |
|---|---:|---:|---:|---:|---:|---:|---:|
| `text-foreground` | 15,49 | 17,54 | 15,49 | 15,79 | 17,54 | 17,54 | 15,97 |
| `text-foreground/80` | 8,56 | 9,27 | 8,56 | 8,67 | 9,27 | 9,27 | 8,73 |
| `text-foreground/60` | _4,41_ | 4,60 | _4,41_ | _4,44_ | 4,60 | 4,60 | _4,46_ |
| `text-foreground/40` | **2,47** | **2,52** | **2,47** | **2,48** | **2,52** | **2,52** | **2,48** |
| `text-foreground/20` | **1,51** | **1,53** | **1,51** | **1,52** | **1,53** | **1,53** | **1,52** |
| `text-muted-foreground` | 5,49 | 6,22 | 5,49 | 5,60 | 6,22 | 6,22 | 5,66 |
| `text-muted-foreground/80` | _3,61_ | _3,93_ | _3,61_ | _3,66_ | _3,93_ | _3,93_ | _3,69_ |
| `text-muted-foreground/70` | **2,98** | _3,19_ | **2,98** | _3,01_ | _3,19_ | _3,19_ | _3,03_ |
| `text-muted-foreground/60` | **2,48** | **2,62** | **2,48** | **2,50** | **2,62** | **2,62** | **2,51** |
| `text-muted-foreground/50` | **2,08** | **2,17** | **2,08** | **2,10** | **2,17** | **2,17** | **2,11** |
| `text-muted-foreground/40` | **1,77** | **1,83** | **1,77** | **1,78** | **1,83** | **1,83** | **1,78** |
| `text-muted-foreground/30` | **1,52** | **1,55** | **1,52** | **1,52** | **1,55** | **1,55** | **1,53** |
| `text-muted-foreground/20` | **1,31** | **1,33** | **1,31** | **1,31** | **1,33** | **1,33** | **1,32** |
| `text-secondary` | **1,02** | **1,11** | **1,02** | **1,00** | **1,11** | **1,11** | **1,01** |
| `text-accent` | **1,02** | **1,11** | **1,02** | **1,00** | **1,11** | **1,11** | **1,01** |
| `text-primary` | _4,49_ | 5,09 | _4,49_ | 4,58 | 5,09 | 5,09 | 4,63 |
| `text-primary/60` | **2,38** | **2,52** | **2,38** | **2,40** | **2,52** | **2,52** | **2,41** |
| `text-destructive` | _3,13_ | _3,55_ | _3,13_ | _3,20_ | _3,55_ | _3,55_ | _3,23_ |
| `text-success` | **2,32** | **2,63** | **2,32** | **2,37** | **2,63** | **2,63** | **2,39** |
| `text-warning` | **2,20** | **2,49** | **2,20** | **2,25** | **2,49** | **2,49** | **2,27** |
| `text-info` | **2,94** | _3,33_ | **2,94** | **3,00** | _3,33_ | _3,33_ | _3,03_ |
| `text-t0` | 15,35 | 17,38 | 15,35 | 15,65 | 17,38 | 17,38 | 15,82 |
| `text-t1` | 5,47 | 6,19 | 5,47 | 5,58 | 6,19 | 6,19 | 5,64 |
| `text-t2` | **2,58** | **2,93** | **2,58** | **2,63** | **2,93** | **2,93** | **2,66** |
| `text-acc` | 4,53 | 5,13 | 4,53 | 4,62 | 5,13 | 5,13 | 4,67 |
| `text-acc-2` | _3,24_ | _3,67_ | _3,24_ | _3,30_ | _3,67_ | _3,67_ | _3,34_ |
| `text-ok` | **2,31** | **2,62** | **2,31** | **2,36** | **2,62** | **2,62** | **2,38** |
| `text-warn` | **2,17** | **2,46** | **2,17** | **2,22** | **2,46** | **2,46** | **2,24** |
| `text-bad` | _3,12_ | _3,54_ | _3,12_ | _3,18_ | _3,54_ | _3,54_ | _3,22_ |

#### Pares sólidos

| uso | texto | fundo | escuro | claro |
|---|---|---|---:|---:|
| bg-primary text-primary-foreground | --primary-foreground | --primary | _4,35_ | 5,09 |
| Button default (bg-acc-strong text-on-acc) | --on-acc-rgb | --acc-strong-rgb | 6,12 | 6,12 |
| branco sobre --acc | --on-acc-rgb | --acc-rgb | _4,35_ | 5,13 |
| sidebar-primary | --sidebar-primary-foreground | --sidebar-primary | _4,35_ | 5,09 |
| bg-destructive | --destructive-foreground | --destructive | 6,71 | 4,94 |
| bg-destructive + text-primary-foreground (badge) | --primary-foreground | --destructive | **2,81** | _3,55_ |
| bg-success | --success-foreground | --success | 9,88 | 6,67 |
| bg-success + branco | --primary-foreground | --success | **1,91** | **2,63** |
| bg-warning | --warning-foreground | --warning | 10,79 | 7,03 |
| bg-warning + branco | --primary-foreground | --warning | **1,74** | **2,49** |
| bg-info | --info-foreground | --info | 7,58 | 5,26 |
| bg-info + branco | --primary-foreground | --info-rgb | **2,49** | _3,33_ |
| bg-secondary | --secondary-foreground | --secondary | 16,57 | 15,79 |
| bg-accent | --accent-foreground | --accent | 15,07 | 15,79 |
| bg-muted text-muted-foreground | --muted-foreground | --muted | 6,46 | 5,49 |
| sidebar | --sidebar-foreground | --sidebar-background | 7,48 | 6,22 |
| sidebar ativo | --sidebar-accent-foreground | --sidebar-accent | 15,07 | 15,79 |
| Button success | --on-status-rgb | --ok-rgb | 10,08 | 7,37 |
| Button warning | --on-status-rgb | --warn-rgb | 10,94 | 7,83 |
| Button destructive | --on-status-rgb | --bad-rgb | 6,83 | 5,45 |

#### Texto colorido sobre a própria cor a 10% (padrão de badge `bg-X/10 text-X`, sobre card)

| par | escuro | claro |
|---|---:|---:|
| bg-primary/10 text-primary | _4,11_ | _4,43_ |
| bg-destructive/10 text-destructive | 6,19 | _3,15_ |
| bg-success/10 text-success | 8,75 | **2,39** |
| bg-warning/10 text-warning | 9,46 | **2,29** |
| bg-info/10 text-info | 6,85 | **2,99** |

#### Limites não textuais (SC 1.4.11, mínimo 3,00)

| elemento | escuro | claro |
|---|---:|---:|
| borda padrão (--border) sobre card | **1,18** | **1,18** |
| borda de campo shadcn (--input) sobre card | **1,42** | **1,18** |
| anel de foco (--ring) sobre background | 4,53 | _4,49_ |
| anel de foco (--ring) sobre card | _4,47_ | 5,09 |
| --line sobre card | **1,17** | **1,18** |
| --line-2 sobre card (borda do Input) | **1,40** | **1,34** |
| borda do Input no escuro (dark:border-white/5) sobre card | **1,11** | n/a |

## 5. Responsivo

### 5.1 Páginas mais largas que a tela

Medição completa em "Espaços vazios e quebras".

### 5.2 TabsList

**Muitas abas, sem rolagem, quebra nem grade (19 com 4 ou mais): não cabem em 375 px**

Nove delas estão em rotas com estouro medido na 5.1 (Integrações, Conciliação, Relatórios, Notas Fiscais, Asaas, SSO, System Health, Bitrix24, Alertas); que a barra de abas seja a única causa em cada uma não foi isolado.

- `src/components/clientes/AnaliseCreditoPanel.tsx:98` (4)
- `src/components/cobranca/ReguaCobrancaConfig.tsx:368` (5)
- `src/components/cobranca/previsao/PrevisaoClientesList.tsx:36` (4)
- `src/components/dashboard/FluxoCaixaChart.tsx:86` (1+map)
- `src/components/fluxo-caixa/FluxoCaixaHeader.tsx:58` (4)
- `src/components/reforma-tributaria/RelatoriosContabeisTributariosTabs.tsx:162` (5)
- `src/components/tributario/benchmarks/AbasCatalogosFiscais.tsx:14` (4)
- `src/pages/AdminSystemHealth.tsx:154` (6)
- `src/pages/Alertas.tsx:309` (4)
- `src/pages/Asaas.tsx:229` (9)
- `src/pages/Bitrix24.tsx:179` (5)
- `src/pages/Conciliacao.tsx:196` (9)
- `src/pages/Integracoes.tsx:245` (7)
- `src/pages/NotasFiscaisAbas.tsx:105` (7)
- `src/pages/Relatorios.tsx:332` (7)
- `src/pages/admin/SSOAdmin.tsx:56` (6)
- `src/pages/configuracoes/HistoricoNotificacoes.tsx:202` (4)
- `src/pages/tributario/IcmsStDifal.tsx:45` (4)
- `src/pages/tributario/PisCofinsCreditos.tsx:141` (4)

**Com `overflow-x-auto` que não basta:** `src/pages/Cobrancas.tsx:179` (7): o contêiner é `inline-flex` sem largura máxima e a página chega a 912 px.

**Grade com mais abas que colunas e altura fixa de 40 px: linhas por cima do conteúdo**

| Onde | Abas | Colunas no celular | Tela |
|---|---:|---:|---|
| `src/pages/Contabilidade.tsx:191` | 14 | 3 (12 em md) | visto: 4 linhas sobre o aviso |
| `src/pages/Configuracoes.tsx:124` | 15 | 12 em qualquer largura | visto a 1366: 2ª linha sobre o cartão |
| `src/pages/Seguranca.tsx:66` | 8 | 3 | visto: sobre as abas internas, e só ícone |
| `src/pages/tributario/OportunidadesElisao.tsx:135` | 7 | 2 | código |
| `src/pages/admin/ComplianceAuditoria.tsx:48` | 6 | 2 | código |
| `src/pages/admin/SRECommandCenter.tsx:122` | laço | 2 (6 em md) | código |
| `src/pages/Tesouraria.tsx:37` | 4 | 2 | visto: 2ª linha sobre os saldos, só ícone |
| `src/pages/admin/InsightsIA.tsx:27` | 4 | 2 | código |
| `src/components/contabilidade/elisao/ElisaoFiscalTab.tsx:139` | 4 | 3 | código |

Correção única possível em `src/components/ui/tabs.tsx:30`: `min-h-10 h-auto`, `max-w-full overflow-x-auto justify-start`. Só `src/pages/Bling.tsx:126` está certo hoje (`flex flex-wrap h-auto`).

### 5.3 Grades de 3+ colunas sem alternativa (43)

| Onde | Grade | Conferência |
|---|---|---|
| `src/components/contabilidade/sped-ecf-wizard/Step3DownloadParts.tsx:76` | grid-cols-12 | aberta |
| `src/components/contabilidade/sped-ecf-wizard/Step3DownloadParts.tsx:86` | grid-cols-12 | aberta |
| `src/components/conciliacao/ia/SugestoesHeaderIA.tsx:90` | grid-cols-5 | aberta |
| `src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:251` | grid-cols-5 | aberta |
| `src/components/nfe/CancelamentoNFe.tsx:165` | grid-cols-5 | aberta |
| `src/components/nfe/InutilizacaoNFe.tsx:252` | grid-cols-5 | aberta |
| `src/components/nfe/SefazStatusPanel.tsx:63` | grid-cols-5 | aberta |
| `src/components/conciliacao/RelatorioImportacaoDialog.tsx:116` | grid-cols-4 | aberta |
| `src/components/nfe/DANFEGenerator.tsx:227` | grid-cols-4 | aberta |
| `src/components/nfe/NovaNFeForm.tsx:379` | grid-cols-4 | aberta |
| `src/components/nfe/NovaNFeForm.tsx:436` | grid-cols-4 | aberta |
| `src/components/asaas/CobrancaCardForm.tsx:57` | grid-cols-3 | aberta |
| `src/components/empresas/EmpresaFormCidade.tsx:32` | grid-cols-3 | aberta |
| `src/components/relatorios/relatorio-views/ContasViews.tsx:29` | grid-cols-3 | aberta |
| `src/components/tributario/dashboard/CalculadoraWidget.tsx:56` | grid-cols-3 | aberta |
| `src/components/vendedores/VendedorDashboard.tsx:159` | grid-cols-3 | aberta |
| `src/pages/Orcamentos.tsx:293` | grid-cols-3 | aberta |
| `src/components/categorias/CategoriaForm.tsx:178` | grid-cols-6 | varredura |
| `src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:292` | grid-cols-5 | varredura |
| `src/components/admin/CronJobsStatus.tsx:92` | grid-cols-3 | varredura |
| `src/components/admin/sso/SSOSandboxPanelSandboxSimulacaoSSO.tsx:195` | grid-cols-3 | varredura |
| `src/components/admin/sso/SSOWizardDialogDominiosEmailPermitidos.tsx:85` | grid-cols-3 | varredura |
| `src/components/admin/sso/sandbox/SandboxBulkPanelProvedorSSO.tsx:121` | grid-cols-3 | varredura |
| `src/components/analytics/InadimplenciaSegmentada.tsx:186` | grid-cols-3 | varredura |
| `src/components/asaas/NovaCobrancaDialogVincularContaReceber.tsx:140` | grid-cols-3 | varredura |
| `src/components/asaas/NovaCobrancaDialogVincularContaReceber.tsx:203` | grid-cols-3 | varredura |
| `src/components/asaas/TransferenciaPixDialog.tsx:128` | grid-cols-3 | varredura |
| `src/components/bitrix/BitrixMappingTab.tsx:76` | grid-cols-3 | varredura |
| `src/components/conciliacao/RelatorioImportacaoDialog.tsx:68` | grid-cols-3 | varredura |
| `src/components/conciliacao/ia/HistoricoConciliacaoDialog.tsx:135` | grid-cols-3 | varredura |
| `src/components/contabilidade/SpedEcdWizard.tsx:204` | grid-cols-3 | varredura |
| `src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:338` | grid-cols-3 | varredura |
| `src/components/contabilidade/sped-ecf-wizard/Step2Validacoes.tsx:102` | grid-cols-3 | varredura |
| `src/components/contabilidade/validacoes-pre-sped/StatsHeader.tsx:23` | grid-cols-3 | varredura |
| `src/components/empresas/EmpresaHeroKPI.tsx:61` | grid-cols-3 | varredura |
| `src/components/fluxo-caixa/SimulacaoMonteCarlo.tsx:241` | grid-cols-3 | varredura |
| `src/components/nfe/NFePreview.tsx:116` | grid-cols-3 | varredura |
| `src/components/reforma-tributaria/CreditoManualDialog.tsx:193` | grid-cols-3 | varredura |
| `src/components/reforma-tributaria/DashboardReformaVisaoGeral.tsx:114` | grid-cols-3 | varredura |
| `src/components/reforma-tributaria/ExportacaoSPED.tsx:243` | grid-cols-3 | varredura |
| `src/components/tributario/dashboard/ConformidadeTendenciaWidget.tsx:210` | grid-cols-3 | varredura |
| `src/components/tributario/dashboard/SaudeCatalogosBadge.tsx:89` | grid-cols-3 | varredura |
| `src/pages/benchmarking/BenchmarkResultTabs.tsx:145` | grid-cols-3 | varredura |

Três números curtos cabem em 3 colunas; os casos reais são os de 4 e 5 colunas com texto ou moeda (`SugestoesHeaderIA:90`, `NovaNFeForm:379/436`, `DANFEGenerator:227`, os passos SEFAZ) e os de 3 com moeda (`Orcamentos:293`, `VendedorDashboard:159`).

### 5.4 Linhas flexíveis com 4+ itens sem quebra

A varredura achou 71; a maioria é de rótulos curtos. Abertas e com controles largos:
`src/pages/ContasPagar.tsx:91`, `src/pages/ContasReceber.tsx:185`, `src/pages/Clientes.tsx:218`, `src/pages/CentroCustosArvore.tsx:155`, `src/pages/Relatorios.tsx:246`, `src/pages/ContasBancarias.tsx:209`, `src/components/contabilidade/dre-balanco/DreBalancoToolbar.tsx:149`, `src/components/contabilidade/PlanoContasTab.tsx:109`, `src/components/configuracoes/RegraRoteamentoDialog.tsx:241`, `src/components/conciliacao/ia/SugestoesHeaderIA.tsx:44`, `src/components/conciliacao/ImportarExtratoDialogArquivoLocal.tsx:90`, `src/components/admin/AnomaliasPanelHeader.tsx:60`, `src/components/admin/telemetry/PerformanceAlertsPanel.tsx:183`, `src/components/admin/telemetry/PerformanceAlertsWeeklyTrend.tsx:130`. As cinco primeiras têm estouro confirmado em tela.

### 5.5 Larguras fixas de 400 px ou mais

| Onde | Largura | Situação |
|---|---|---|
| `src/pages/Configuracoes.tsx:124` | `lg:w-[1500px]` | **estoura** |
| `src/components/ui/table.tsx:7` | `min-w-[800px]` | tem rolagem; obriga a rolar até tabela de 2 colunas |
| `src/pages/ContasPagar/components/List.tsx:239` | `min-w-[1200px]` | tem rolagem; a 1366 a área útil é 1086 |
| `src/pages/Movimentacoes.tsx:143, 375, 395` | `min-w-[900px]` | tem rolagem |
| `src/components/auth/AuthBackground.tsx:20` | `w-[500px]` | decorativo |

### 5.6 Tabelas sem rolagem horizontal

4 de 36 `<table>` diretas, todas abertas:

- `src/components/nfe/NFePreview.tsx:137`: dentro de `overflow-hidden`, **corta** colunas dos itens da nota
- `src/components/admin/sso/sandbox/RulesAppliedCard.tsx:69`: idem
- `src/components/admin/AuditoriaTributariaTab.tsx:170`: só rolagem vertical, dentro de `overflow-hidden`
- `src/components/cobranca/AcordoParcelamentoDialog.tsx:493`: só rolagem vertical

## 6. Campos com letra menor que 16 px (zoom do iPhone)

Safari amplia a página ao focar campo nativo abaixo de 16 px. `index.html:5` não trava a escala (correto manter).

| Campo | Total | Abaixo de 16 px | Origem |
|---|---:|---:|---|
| `Input` | 685 | **677** (622 padrão de 14 px, 23 `text-sm`, 32 `text-xs`) | `src/components/ui/input.tsx:27-28` |
| `Textarea` | 74 | **74** (11 a 12 px, 1 a 11 px) | `src/components/ui/textarea.tsx:12` |
| `<input>` direto | 7 | **7** | - |
| `<select>` direto | 8 | **8** (4 a 12 px) | `AcessosSuspeitosPanel.tsx:144` e outros 3 de telemetria |
| Busca do painel de comando | - | 14 px | `src/components/ui/command.tsx:84` |

766 de 774 (99%). `SelectTrigger` (393) é botão e não provoca zoom. Correção em dois arquivos: `text-base md:text-sm` em `input.tsx` e `textarea.tsx` resolve os 683 que usam o padrão.

## 7. O que não foi verificado

- Confirmação com a página no topo, Pix com `ConfirmationDialog`, e os dois tours lado a lado em tela.
- Leitor de tela e aparelho iOS reais; o zoom da seção 6 é deduzido do tamanho da letra.
- Itens marcados [varredura] ou "varredura".

# COBERTURA

## Rotas: 135 de 135

Toda rota de "Achados por rota" foi medida em 375, 1366 e 1920, no tema claro, com lista vazia e com conteúdo extremo, exceto `/auth`, vista em produção sem sessão e só no tema escuro. Rotas repetidas pela mesma página: `/` e `/dashboard`, `/tributario` e `/tributario/dashboard`.

## Componentes compartilhados: 223 de 223

Compartilhado = está em `src/components/ui`, `layout`, `shared`, `common`, `navigation`, `motion`, `filters` ou `theme`, ou é usado por 2 ou mais arquivos. **Aberto** = lido e citado com linha nesta auditoria. **Medido** = contado pelo script e visto nas telas, sem achado próprio citado.

| Componente | Importado por | Auditado |
|---|---:|---|
| `src/components/admin/AnomaliaHistoricoSection.tsx` | 2 | Aberto |
| `src/components/admin/AnomaliasDetectadasPanel.tsx` | 2 | Aberto |
| `src/components/admin/IpMaskToggle.tsx` | 4 | Medido |
| `src/components/admin/SLOPanel.tsx` | 2 | Aberto |
| `src/components/admin/sso/SSOConsistencyPanel.tsx` | 2 | Aberto |
| `src/components/admin/telemetry/weekly-trend/badges.tsx` | 2 | Medido |
| `src/components/analytics/BenchmarkingSetorial.tsx` | 2 | Aberto |
| `src/components/analytics/InadimplenciaSegmentada.tsx` | 3 | Aberto |
| `src/components/api/DocumentacaoAPI.tsx` | 2 | Aberto |
| `src/components/asaas/NovaCobrancaDialog.tsx` | 2 | Aberto |
| `src/components/asaas/PixQrCodeDialog.tsx` | 2 | Medido |
| `src/components/audit/AuditDiffView.tsx` | 3 | Aberto |
| `src/components/auth/EmpresaGuard.tsx` | 2 | Aberto |
| `src/components/auth/PermissionGate.tsx` | 2 | Medido |
| `src/components/auth/ProtectedRoute.tsx` | 10 | Aberto |
| `src/components/auth/WebAuthnManager.tsx` | 3 | Aberto |
| `src/components/bling/BlingFinanceiroPanel.tsx` | 2 | Aberto |
| `src/components/bling/BlingNFeTab.tsx` | 2 | Aberto |
| `src/components/bling/BlingShared.tsx` | 8 | Aberto |
| `src/components/boletos/BoletoPreviewPanel.tsx` | 2 | Aberto |
| `src/components/charts/ChartContainer.tsx` | 3 | Medido |
| `src/components/charts/Sparkline.tsx` | 2 | Medido |
| `src/components/clientes/ScoringClientesPanel.tsx` | 2 | Aberto |
| `src/components/cobranca/NegociacaoIA.tsx` | 3 | Aberto |
| `src/components/cobranca/ParcelasAcordoDialog.tsx` | 2 | Aberto |
| `src/components/cobranca/ReguaCobrancaConfig.tsx` | 2 | Aberto |
| `src/components/cobranca/ReguaEtapasEditor.tsx` | 2 | Aberto |
| `src/components/cobranca/previsao/PrevisaoClienteCard.tsx` | 2 | Aberto |
| `src/components/common/DuplicateButton.tsx` | 2 | Aberto |
| `src/components/common/StartupDiagnostic.tsx` | 1 | Aberto |
| `src/components/common/VersionHistory.tsx` | 2 | Aberto |
| `src/components/compliance/AuditFiltersBar.tsx` | 2 | Aberto |
| `src/components/compliance/TrilhaTable.tsx` | 4 | Aberto |
| `src/components/comprovantes/ComprovanteOCR.tsx` | 2 | Aberto |
| `src/components/conciliacao/ConciliacaoFilters.tsx` | 6 | Aberto |
| `src/components/conciliacao/ConfiguracaoConciliacaoPanel.tsx` | 2 | Aberto |
| `src/components/conciliacao/ImportarExtratoDialog.tsx` | 2 | Aberto |
| `src/components/conciliacao/RegrasConciliacaoPanel.tsx` | 3 | Aberto |
| `src/components/conciliacao/RelatorioImportacaoDialog.tsx` | 3 | Aberto |
| `src/components/conciliacao/ia/ScoreBadgeIA.tsx` | 4 | Medido |
| `src/components/configuracoes/SecuritySettings.tsx` | 2 | Aberto |
| `src/components/contabilidade/AuditoriaCFCPanel.tsx` | 3 | Aberto |
| `src/components/contabilidade/FilterPresetsManager.tsx` | 3 | Aberto |
| `src/components/contabilidade/PreValidacaoSpedPanel.tsx` | 2 | Aberto |
| `src/components/contabilidade/SpedChecklistRow.tsx` | 3 | Medido |
| `src/components/contabilidade/SpedEcdWizardBits.tsx` | 2 | Aberto |
| `src/components/contabilidade/ValidacoesPreSpedDialog.tsx` | 3 | Aberto |
| `src/components/contabilidade/sped-ecf-wizard/wizard-atoms.tsx` | 4 | Aberto |
| `src/components/contas-pagar/CategorizacaoIABadge.tsx` | 3 | Aberto |
| `src/components/contas-pagar/ContaPagarFormFields.tsx` | 2 | Aberto |
| `src/components/contas-receber/CalculadoraJurosMulta.tsx` | 2 | Medido |
| `src/components/contas-receber/ContasReceberTableRow.tsx` | 14 | Medido |
| `src/components/contas-receber/VincularManualmenteDialog.tsx` | 2 | Aberto |
| `src/components/contratos/GestaoContratos.tsx` | 2 | Aberto |
| `src/components/custom-fields/CamposPersonalizados.tsx` | 5 | Medido |
| `src/components/custom-fields/CustomFieldsPanel.tsx` | 4 | Aberto |
| `src/components/dashboard/AlertasPreditivosPanel.tsx` | 2 | Aberto |
| `src/components/dashboard/CentroAcoesInteligentes.tsx` | 2 | Aberto |
| `src/components/dashboard/MetasFinanceirasPanel.tsx` | 3 | Aberto |
| `src/components/demonstrativos/ExportDemonstrativoPDF.tsx` | 2 | Medido |
| `src/components/design-system-debug/PixelPerfectOverlay.tsx` | 2 | Medido |
| `src/components/documentos/AssinaturaDigital.tsx` | 2 | Aberto |
| `src/components/empresa/EmpresaActionPicker.tsx` | 3 | Medido |
| `src/components/empresa/EmpresaBadge.tsx` | 2 | Medido |
| `src/components/empresa/EmpresaScopeBar.tsx` | 3 | Aberto |
| `src/components/empresas/CnaeCatalogoInfo.tsx` | 3 | Medido |
| `src/components/filters/ClearFiltersButton.tsx` | 10 | Aberto |
| `src/components/filters/FilterPreviewChips.tsx` | 1 | Aberto |
| `src/components/financeiro/AnexoList.tsx` | 2 | Aberto |
| `src/components/financeiro/BankAccountSwitcher.tsx` | 3 | Aberto |
| `src/components/insights-ia/anomalia/AcoesSugeridasCard.tsx` | 2 | Medido |
| `src/components/insights-ia/anomalia/AnomaliaBreadcrumb.tsx` | 2 | Medido |
| `src/components/insights-ia/anomalia/AnomaliaHeader.tsx` | 2 | Medido |
| `src/components/insights-ia/anomalia/EntidadeRelacionadaCard.tsx` | 2 | Medido |
| `src/components/insights-ia/anomalia/ReabrirAnomaliaDialog.tsx` | 2 | Medido |
| `src/components/integracoes/BitrixConexaoStatus.tsx` | 2 | Medido |
| `src/components/integracoes/OpenFinancePanel.tsx` | 2 | Aberto |
| `src/components/integracoes/WhatsAppConfigPanel.tsx` | 2 | Aberto |
| `src/components/layout/DownloadsTray.tsx` | 1 | Aberto |
| `src/components/layout/EmpresaSwitcher.tsx` | 1 | Medido |
| `src/components/layout/Header.tsx` | 1 | Aberto |
| `src/components/layout/KeyboardShortcutsDialog.tsx` | 1 | Medido |
| `src/components/layout/KeyboardShortcutsProvider.tsx` | 1 | Medido |
| `src/components/layout/MainLayout.tsx` | 1 | Aberto |
| `src/components/layout/MobileHeader.tsx` | 1 | Aberto |
| `src/components/layout/PageHeader.tsx` | 48 | Aberto |
| `src/components/layout/PageTransition.tsx` | 2 | Medido |
| `src/components/layout/ResponsiveSidebar.tsx` | 1 | Aberto |
| `src/components/layout/VisualCorrectionOverlay.tsx` | 1 | Medido |
| `src/components/layout/sidebar/MobileBottomNav.tsx` | 2 | Aberto |
| `src/components/layout/sidebar/MobileSidebarDrawer.tsx` | 2 | Medido |
| `src/components/layout/sidebar/QuickCreateButton.tsx` | 1 | Aberto |
| `src/components/layout/sidebar/RecentAndFavorites.tsx` | 1 | Aberto |
| `src/components/layout/sidebar/SidebarNavGroups.tsx` | 2 | Aberto |
| `src/components/layout/transitions/PageTransition.tsx` | 2 | Aberto |
| `src/components/layout/transitions/TransitionProvider.tsx` | 1 | Medido |
| `src/components/motion/AnimatedNumber.tsx` | 2 | Medido |
| `src/components/motion/StatCard.tsx` | 7 | Aberto |
| `src/components/navigation/BackButton.tsx` | 12 | Aberto |
| `src/components/navigation/ContextualBreadcrumbs.tsx` | 1 | Aberto |
| `src/components/navigation/ModalHistoryManager.tsx` | 1 | Medido |
| `src/components/navigation/UnsavedGuardProvider.tsx` | 1 | Medido |
| `src/components/reforma-tributaria/AnimatedCounter.tsx` | 3 | Medido |
| `src/components/reforma-tributaria/AuditoriaCompliancePanel.tsx` | 2 | Medido |
| `src/components/reforma-tributaria/CashbackSimuladorPanel.tsx` | 2 | Medido |
| `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx` | 2 | Aberto |
| `src/components/reforma-tributaria/ConciliacaoTributariaPanel.tsx` | 2 | Medido |
| `src/components/reforma-tributaria/ExportacaoSPED.tsx` | 2 | Aberto |
| `src/components/reforma-tributaria/GlossarioTooltip.tsx` | 4 | Medido |
| `src/components/reforma-tributaria/ImportacaoXMLPanel.tsx` | 2 | Aberto |
| `src/components/reforma-tributaria/IncentivosFiscaisPanel.tsx` | 2 | Aberto |
| `src/components/reforma-tributaria/PerDcompPanel.tsx` | 2 | Medido |
| `src/components/reforma-tributaria/RelatoriosContabeisTributarios.tsx` | 2 | Medido |
| `src/components/reforma-tributaria/RetencoesFonte.tsx` | 2 | Aberto |
| `src/components/reforma-tributaria/SplitPaymentPanel.tsx` | 2 | Aberto |
| `src/components/relatorios/InsightsIA.tsx` | 2 | Medido |
| `src/components/relatorios/RelatoriosModelos.tsx` | 2 | Medido |
| `src/components/shared/AdvancedSearchPopover.tsx` | 2 | Aberto |
| `src/components/shared/BotaoBuscarCnpj.tsx` | 2 | Medido |
| `src/components/shared/ColumnVisibilityMenu.tsx` | 5 | Medido |
| `src/components/shared/RascunhoBanner.tsx` | 2 | Medido |
| `src/components/shared/SavedFiltersBar.tsx` | 2 | Aberto |
| `src/components/shared/SituacaoCadastralBadge.tsx` | 2 | Medido |
| `src/components/shared/StandardFilterSection.tsx` | 5 | Aberto |
| `src/components/shared/StandardTableCard.tsx` | 5 | Aberto |
| `src/components/shared/SubscriptionPopover.tsx` | 1 | Aberto |
| `src/components/shared/ViewExportButton.tsx` | 4 | Aberto |
| `src/components/shared/saved-filters-bar/PresetListItem.tsx` | 1 | Aberto |
| `src/components/shared/saved-filters-bar/PresetsDropdownMenu.tsx` | 1 | Medido |
| `src/components/shared/saved-filters-bar/RestoreConfirmDialog.tsx` | 1 | Medido |
| `src/components/shared/saved-filters-bar/RoleCheckboxGroup.tsx` | 2 | Medido |
| `src/components/shared/saved-filters-bar/SavePresetDialog.tsx` | 1 | Medido |
| `src/components/shared/saved-filters-bar/ShareFilterDialog.tsx` | 1 | Medido |
| `src/components/simuladores/SimuladorAntecipacao.tsx` | 2 | Aberto |
| `src/components/theme/ThemeProvider.tsx` | 1 | Medido |
| `src/components/tributario/CsvImportDialog.tsx` | 2 | Medido |
| `src/components/tributario/benchmarks/AbasCatalogosFiscais.tsx` | 2 | Aberto |
| `src/components/tributario/consulta-rapida/OfflineBadge.tsx` | 4 | Medido |
| `src/components/tributario/consulta-rapida/shared.tsx` | 4 | Medido |
| `src/components/tributario/dashboard/AssistenteFechamentoMensal.tsx` | 3 | Aberto |
| `src/components/tributario/historico/EvolucaoChart.tsx` | 2 | Medido |
| `src/components/ui/accordion.tsx` | 4 | Medido |
| `src/components/ui/action-button.tsx` | 5 | Aberto |
| `src/components/ui/advanced-filters.tsx` | 10 | Aberto |
| `src/components/ui/alert-dialog.tsx` | 25 | Aberto |
| `src/components/ui/alert.tsx` | 100 | Medido |
| `src/components/ui/avatar.tsx` | 1 | Medido |
| `src/components/ui/badge.tsx` | 518 | Aberto |
| `src/components/ui/breadcrumb.tsx` | 2 | Medido |
| `src/components/ui/bulk-actions-bar.tsx` | 4 | Aberto |
| `src/components/ui/button.tsx` | 616 | Aberto |
| `src/components/ui/calendar.tsx` | 10 | Aberto |
| `src/components/ui/card.tsx` | 545 | Aberto |
| `src/components/ui/chart.tsx` | 0 | Medido |
| `src/components/ui/checkbox.tsx` | 34 | Aberto |
| `src/components/ui/collapse.tsx` | 0 | Medido |
| `src/components/ui/collapsible.tsx` | 7 | Medido |
| `src/components/ui/command.tsx` | 4 | Aberto |
| `src/components/ui/confirm-dialog.tsx` | 30 | Aberto |
| `src/components/ui/confirmation-dialog.hooks.tsx` | 0 | Medido |
| `src/components/ui/confirmation-dialog.tsx` | 9 | Aberto |
| `src/components/ui/context-menu.tsx` | 0 | Medido |
| `src/components/ui/data-grid.tsx` | 0 | Aberto |
| `src/components/ui/data-table.tsx` | 0 | Aberto |
| `src/components/ui/dialog.tsx` | 173 | Aberto |
| `src/components/ui/drawer.tsx` | 0 | Aberto |
| `src/components/ui/dropdown-menu.tsx` | 46 | Aberto |
| `src/components/ui/dropdown.tsx` | 0 | Aberto |
| `src/components/ui/empty-state.tsx` | 20 | Aberto |
| `src/components/ui/export-menu.tsx` | 6 | Medido |
| `src/components/ui/file-upload.tsx` | 0 | Medido |
| `src/components/ui/form.tsx` | 22 | Aberto |
| `src/components/ui/hover-card.tsx` | 0 | Medido |
| `src/components/ui/info-tooltip.tsx` | 6 | Aberto |
| `src/components/ui/input.tsx` | 264 | Aberto |
| `src/components/ui/label.tsx` | 206 | Aberto |
| `src/components/ui/lazy-load.tsx` | 1 | Aberto |
| `src/components/ui/lazy-load.utils.tsx` | 0 | Medido |
| `src/components/ui/loading-skeleton.tsx` | 10 | Aberto |
| `src/components/ui/micro-interactions.tsx` | 10 | Aberto |
| `src/components/ui/modal.tsx` | 0 | Aberto |
| `src/components/ui/navigation-menu.tsx` | 0 | Medido |
| `src/components/ui/network-status-indicator.tsx` | 1 | Aberto |
| `src/components/ui/pagination.tsx` | 0 | Aberto |
| `src/components/ui/popover.tsx` | 21 | Medido |
| `src/components/ui/progress.tsx` | 80 | Medido |
| `src/components/ui/query-boundary.tsx` | 14 | Aberto |
| `src/components/ui/quick-date-filters.tsx` | 8 | Aberto |
| `src/components/ui/radio-group.tsx` | 1 | Medido |
| `src/components/ui/radio.tsx` | 0 | Medido |
| `src/components/ui/rank-badge.tsx` | 5 | Medido |
| `src/components/ui/resizable-panels.tsx` | 0 | Medido |
| `src/components/ui/resizable.tsx` | 0 | Medido |
| `src/components/ui/scroll-area.tsx` | 74 | Medido |
| `src/components/ui/search-input.tsx` | 0 | Aberto |
| `src/components/ui/select.tsx` | 211 | Aberto |
| `src/components/ui/separator.tsx` | 48 | Medido |
| `src/components/ui/sheet.tsx` | 10 | Aberto |
| `src/components/ui/sidebar.tsx` | 0 | Medido |
| `src/components/ui/skeleton.tsx` | 176 | Aberto |
| `src/components/ui/slider.tsx` | 7 | Aberto |
| `src/components/ui/sonner.tsx` | 0 | Medido |
| `src/components/ui/sortable-header.tsx` | 4 | Aberto |
| `src/components/ui/status-badge.tsx` | 0 | Aberto |
| `src/components/ui/switch.tsx` | 90 | Medido |
| `src/components/ui/table-pagination.tsx` | 5 | Aberto |
| `src/components/ui/table.tsx` | 160 | Aberto |
| `src/components/ui/tabs.tsx` | 96 | Aberto |
| `src/components/ui/textarea.tsx` | 59 | Aberto |
| `src/components/ui/toaster.tsx` | 1 | Medido |
| `src/components/ui/toggle-group.tsx` | 3 | Medido |
| `src/components/ui/toggle.tsx` | 1 | Medido |
| `src/components/ui/tooltip.tsx` | 58 | Aberto |
| `src/components/ui/tree-view.tsx` | 0 | Medido |
| `src/components/ui/ux-validator.tsx` | 2 | Aberto |
| `src/components/ui/ux-validator/AuditTab.tsx` | 1 | Medido |
| `src/components/ui/ux-validator/BreakpointsTab.tsx` | 1 | Medido |
| `src/components/ui/ux-validator/RegressionTab.tsx` | 1 | Medido |
| `src/components/ui/ux-validator/ReportModal.tsx` | 1 | Aberto |
| `src/components/ui/ux-validator/helpers.tsx` | 4 | Aberto |
| `src/components/ui/visual-validator-lazy.tsx` | 2 | Medido |
| `src/components/ui/wizard.tsx` | 0 | Medido |
| `src/components/wrappers/CelebrationActions.tsx` | 5 | Medido |

Abertos: 132. Medidos: 91. Além destes, 666 componentes de uso único entraram na contagem estática.

## Heurísticas de Nielsen

| # | Heurística | Nota | O que sustenta |
|:-:|---|:-:|---|
| 1 | Visibilidade do estado do sistema | 4 | 70% das consultas não mostram falha (A21); `/dashboard` sem item ativo no menu |
| 2 | Linguagem do usuário | 3 | 253 textos em inglês (A25); "Neural" 19 vezes, "Quantum/Sentinel" 15 |
| 3 | Controle e liberdade | 5 | Voltar inteligente funciona (`src/hooks/useSmartBack.ts`), mas o filtro se perde (A33) e há Voltar repetido (A31) |
| 4 | Consistência e padrões | 3 | título de 16 a 96 px; 3 famílias de confirmação; 61 rotas com dois nomes |
| 5 | Prevenção de erros | 3 | 36 ações destrutivas sem confirmação (A22); 87 campos de dinheiro sem máscara |
| 6 | Reconhecer em vez de lembrar | 5 | 52 botões de ícone sem nome (A34); ações da linha só aparecem com o mouse |
| 7 | Flexibilidade e eficiência | 7 | paleta de comandos, atalhos, filtros salvos e ações em lote existem |
| 8 | Estética e minimalismo | 3 | 37 selos decorativos, 34 de 124 itens do menu com ponto de destaque, 72 sombras |
| 9 | Ajuda para reconhecer e corrigir erros | 3 | 35 de 750 avisos dizem o que fazer; campo com erro não muda de aparência (`src/components/ui/form.tsx:110`) |
| 10 | Ajuda e documentação | 5 | glossário e tour existem; dois tours aparecem juntos (`src/components/layout/MainLayout.tsx:126`) |

## Fora de escopo

Defeitos de função ou de dado, vistos no caminho. Nenhum virou etapa.

| Achado | Evidência |
|---|---|
| Cadastro rápido perde o que foi digitado: ninguém lê os dados enviados | `src/components/quick-create/QuickCreateModal.tsx:133`, `src/lib/navigation-intent.ts:13` |
| "Desfazer" do boleto só volta a situação local; o cancelamento já foi ao Asaas | `src/hooks/useBoletos.ts:350` |
| Exportação SPED gera arquivo vazio se a leitura falhar | `src/components/reforma-tributaria/ExportacaoSPED.tsx:76` |
| Emissão de NF-e nunca envia a nota | `src/components/nfe/NovaNFeForm.tsx:547` |
| Botão "Enviar" de Relatórios não faz nada | `src/pages/Relatorios.tsx:199` |
| Fechamento mensal só trata o mês atual | `src/pages/tributario/FechamentoMensal.tsx:42` |
| Leitura de comprovante termina sem vincular a nada | `src/pages/ComprovanteOCR.tsx:12` |
| Visualizador vê botões de gravar em Pagar e Receber | `src/lib/papel-efetivo.ts:10` (nenhuma das duas telas consulta o papel) |
| Configuração do Asaas grava a cada tecla | `src/components/asaas/tabs/ConfigTab.tsx:179` |
| Filtros Avançados de Compras e Nova Integração sempre desligados | `src/pages/Compras.tsx:211`, `src/pages/Integracoes.tsx:152` |
| 11 dependências sem uso e 43 arquivos sem importador | seção "Componentes, ícones e layout", itens 6.1 e 6.3 |

## Não verificado

- **Diálogos abertos.** Nenhum foi capturado; todo achado de diálogo veio do código.
- **Perfis financeiro, operacional e visualizador.** As telas foram vistas como administrador.
- **Uso real.** O Web Analytics da Vercel está desligado; a frequência das tarefas é inferida do código.
- **Dados reais.** Volume, nomes e valores da empresa podem revelar cortes que o dado simulado não mostrou.
- **Aparelho e leitor de tela reais.** O zoom do iPhone é deduzido do tamanho da letra.
- **"Saldo Projetado" negativo em verde** no painel por empresa: o código manda vermelho (`src/components/dashboard-empresa/EmpresaKpis.tsx:79`) e a imagem mostrou verde. Causa não confirmada.
- **Anexos A e B de estados e itens marcados "varredura".** Conferidos por amostra, não um a um.
- **Rota nova `/portal/:token`.** Entrou na `main` no commit `f186901` (`src/pages/PortalClientePublico.tsx:1`) depois das medições; não foi renderizada nem conta nas 135 rotas.
- **Tela de Compras.** Foi desligada na `main` depois das medições (PR #1299, commit `2d52951`): hoje mostra só um aviso e saiu do menu. Os achados de `/compras` deste documento descrevem a versão antiga e não têm etapa no plano.
- **Linhas citadas.** Todo `arquivo:linha` deste documento vale para o commit `f186901`.

<!-- prettier-ignore-end -->
