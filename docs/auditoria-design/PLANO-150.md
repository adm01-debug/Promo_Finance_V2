# Plano de refinamento — 150 etapas

<!-- prettier-ignore-start -->

Cada etapa é uma PR pequena. Os achados estão em [AUDITORIA.md](./AUDITORIA.md) e as medidas citadas em "Mudança", em [PADRAO-ALVO.md](./PADRAO-ALVO.md). Nenhuma etapa muda regra de negócio, dado ou permissão.

**TOTAL: 150 etapas** · Correção 60 · Ajuste 61 · Padronização 29 · Backlog além das 150: 22

## Índice por onda

| Onda | Etapas | Quantidade | Impacto alto |
|---|---|---:|---:|
| 1 Quebras de design | [E001](#onda-1) a E024 | 24 | 13 |
| 2 Fundação | [E025](#onda-2) a E039 | 15 | 5 |
| 3 Fontes e proporções globais | [E040](#onda-3) a E051 | 12 | 7 |
| 4 Componentes base | [E052](#onda-4) a E069 | 18 | 10 |
| 5 Telas das tarefas frequentes | [E070](#onda-5) a E091 | 22 | 16 |
| 6 Demais telas | [E092](#onda-6) a E108 | 17 | 0 |
| 7 Estados e retorno | [E109](#onda-7) a E120 | 12 | 7 |
| 8 Navegação e acessibilidade | [E121](#onda-8) a E134 | 14 | 4 |
| 9 Responsivo, textos e formatos | [E135](#onda-9) a E145 | 11 | 4 |
| 10 Blindagem | [E146](#onda-10) a E150 | 5 | 3 |
| **Total** | | **150** | **69** |

## As 15 primeiras, se só der para fazer 15

Já na ordem de execução; as dependências delas estão todas dentro da lista.

| # | Etapa | O que o usuário percebe |
|---:|---|---|
| 1 | E001 — Soltar as camadas fixas da animação de página | Ao marcar contas, a barra de ações aparece na hora, e a confirmação cobre a tela toda. |
| 2 | E002 — Fazer a barra de abas rolar dentro dela mesma | No celular a pessoa desliza as abas com o dedo, sem a página inteira escorregar. |
| 3 | E004 — Permitir que as ações do cabeçalho quebrem de linha | O botão de criar conta fica visível em Contas a Pagar e a Receber, no notebook e no celular. |
| 4 | E012 — Esconder o botão da IA de quem não entrou | Dá para tocar em "Continuar com Google" no celular. |
| 5 | E014 — Dar cor legível ao texto que usa a cor de fundo | "Gerado" em Boletos e "Entradas (compras)" em Notas Fiscais passam a aparecer. |
| 6 | E015 — Dar respiro interno ao cartão de indicador | Os números do topo deixam de encostar na moldura. |
| 7 | E017 — Mostrar inteiros os valores do Fluxo de Caixa | A pessoa lê o saldo sem passar o mouse. |
| 8 | E020 — Mostrar inteiros os dados do pagamento a aprovar | Quem aprova vê para quem e quanto está pagando. |
| 9 | E025 — Criar os papéis de texto no código | O título da página volta a parecer título. |
| 10 | E026 — Criar as cores de letra legíveis nos dois temas | Valores e situações coloridas ficam legíveis no tema claro. |
| 11 | E060 — Compactar as linhas das tabelas | Cabem cerca de o dobro de registros na tela. |
| 12 | E110 — Trocar "nenhum cadastrado" por erro nas listas | Ninguém acha que os dados sumiram por causa da internet. |
| 13 | E115 — Pedir confirmação nas ações de dinheiro e fiscais | Ninguém cancela uma nota ou boleto sem querer. |
| 14 | E123 — Mostrar sempre as ações da linha | O botão de registrar recebimento está sempre à vista, inclusive no toque. |
| 15 | E135 — Traduzir Contas a Pagar e a Receber | A equipe lê as duas telas mais usadas em português. |

## Como executar

- **Ordem:** a numeração já respeita as dependências. Etapas sem dependência entre si podem ir em qualquer ordem.
- **Uma etapa, uma PR.** Antes de abrir: `bun run type-check`, `bun run lint:strict` e testes do que mudou; depois, conferir em 375, 1366 e 1920 px, nos dois temas.
- **Linhas de evidência** valem para o commit `f186901`. Se o arquivo mudou, procure pelo trecho descrito em "Mudança".
- **Contagens de "hoje"** foram obtidas rodando o próprio comando do aceite nesse commit. Podem diferir das contagens da auditoria, que usa recortes próprios.
- **Metas de tela** seguem o orçamento de altura do PADRAO-ALVO (1º registro até y=360 e 8 linhas de 48 px a 1366×768). Telas com abas, filas em cartão ou bloco fixo antes da lista têm meta própria, escrita na etapa.
- **Conflito:** outras frentes mexem em Contas a Pagar, Contas a Receber, Clientes, Fornecedores, menu lateral e telemetria. Conferir as PRs abertas antes de começar uma etapa nesses arquivos.
- **Letras:** Impacto e Risco em A alto, M médio, B baixo; Esforço em P poucos arquivos, M uma família de telas ou um componente com muitos usos, G o sistema quase todo.

<a id="onda-1"></a>

## Onda 1 — Quebras de design

### E001 — Soltar as camadas fixas da animação de página

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A animação de entrada deixa `willChange` permanente e prende todo `position: fixed` à página; em Contas a Pagar a barra de ações em lote abre 416 px abaixo da tela.
- Usuário percebe: Ao marcar contas, a barra de ações aparece na hora, e a confirmação cobre a tela toda.
- Evidência: `src/components/layout/transitions/PageTransition.tsx:28`
- Mudança: de `style={{ willChange: 'transform, opacity, filter' }}` fixo → sem `style`; ao terminar a animação, `transform` e `filter` ficam em `none`
- Arquivos: `src/components/layout/transitions/PageTransition.tsx`
- Aceite: `rg -n "willChange" src/components/layout/transitions/PageTransition.tsx` retorna 0 (hoje: 1 linha) e, com um item marcado em `/contas-pagar` a 1366×768 e a página no topo, a barra em lote fica dentro da janela
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E002 — Fazer a barra de abas rolar dentro dela mesma

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Toda barra de abas tem altura fixa e não rola; é a causa mais comum das 28 telas que passam da largura no celular.
- Usuário percebe: No celular a pessoa desliza as abas com o dedo, sem a página inteira escorregar.
- Evidência: `src/components/ui/tabs.tsx:30` (19 conjuntos com 4 ou mais abas sem alternativa)
- Mudança: de `inline-flex h-10 justify-center` → `inline-flex min-h-10 max-w-full justify-start overflow-x-auto`, com `shrink-0` no gatilho e barra de rolagem discreta
- Arquivos: `src/components/ui/tabs.tsx`
- Aceite: A 375 px, `document.documentElement.scrollWidth` é 375 em `/integracoes`, `/conciliacao`, `/notas-fiscais`, `/asaas`, `/admin/sso`, `/admin/system-health`, `/bitrix24`, `/tributario/catalogos-fiscais`, `/tributario/icms-st` e `/tributario/pis-cofins`
- Impacto: A · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

### E003 — Desfazer as abas em grade que caem sobre o conteúdo

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Oito conjuntos usam grade com mais abas que colunas em altura fixa de 40 px; as linhas extras ficam por cima do conteúdo.
- Usuário percebe: As abas de Contabilidade, Segurança e Tesouraria param de tampar o que está embaixo.
- Evidência: `src/pages/Contabilidade.tsx:191`, `src/pages/Seguranca.tsx:66`, `src/pages/Tesouraria.tsx:37`, `src/pages/tributario/OportunidadesElisao.tsx:135`, `src/pages/admin/ComplianceAuditoria.tsx:48`, `src/pages/admin/SRECommandCenter.tsx:122`, `src/pages/admin/InsightsIA.tsx:27`, `src/components/contabilidade/elisao/ElisaoFiscalTab.tsx:139`
- Mudança: de `grid w-full grid-cols-N` → barra única rolável do componente de abas
- Arquivos: os 8 arquivos da evidência
- Aceite: Em 375 e 1366 px, a barra tem uma linha só e nenhum elemento abaixo dela é coberto nas 8 telas
- Impacto: A · Esforço: M · Risco: B
- Depende de: E002
- Status: [ ]

### E004 — Permitir que as ações do cabeçalho quebrem de linha

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A barra de ações do cabeçalho não quebra nem encolhe: espreme o título a 140 px e joga o botão principal para fora da tela.
- Usuário percebe: O botão de criar conta fica visível em Contas a Pagar e a Receber, no notebook e no celular.
- Evidência: `src/components/layout/PageHeader.tsx:100`, `src/components/layout/PageHeader.tsx:108`, `src/pages/ContasPagar.tsx:91`, `src/pages/ContasReceber.tsx:185`, `src/pages/Clientes.tsx:218`
- Mudança: de `flex flex-col sm:flex-row` → `flex flex-wrap justify-end`, título com `min-w-0 flex-1`; os grupos internos das 3 telas também ganham `flex-wrap`
- Arquivos: `src/components/layout/PageHeader.tsx`, `src/pages/ContasPagar.tsx`, `src/pages/ContasReceber.tsx`, `src/pages/Clientes.tsx`
- Aceite: Em 375 e 1366 px a página não passa da largura da janela em `/contas-pagar`, `/contas-receber` e `/clientes`
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E005 — Tirar a largura fixa de 1.500 px das abas de Configurações

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: As abas têm `lg:w-[1500px]` e alargam a página para 1.780 px em uma tela de 1.366.
- Usuário percebe: Configurações cabe na tela, sem rolar para o lado.
- Evidência: `src/pages/Configuracoes.tsx:124`
- Mudança: de `lg:w-[1500px]` com 12 colunas → `w-full` com a barra rolável de abas
- Arquivos: `src/pages/Configuracoes.tsx`
- Aceite: `rg -n "w-\[1500px\]" src` retorna 0 (hoje: 1 linha)
- Impacto: M · Esforço: P · Risco: B
- Depende de: E002
- Status: [ ]

### E006 — Encaixar os controles de Demonstrativos na largura da tela

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A caixa de filtros passa 49 px da tela a 1366 e as abas com 40 px de folga lateral passam a 375.
- Usuário percebe: Os filtros do DRE ficam inteiros na tela.
- Evidência: `src/pages/Demonstrativos.tsx:164`, `src/pages/Demonstrativos.tsx:270`
- Mudança: de `gap-6 p-5` com `px-4 pr-6 border-r` por item → `gap-3 p-3` com `min-w-0`; gatilhos de `px-10` → `px-4`
- Arquivos: `src/pages/Demonstrativos.tsx`
- Aceite: `/demonstrativos` não passa de 375 nem de 1366 px
- Impacto: M · Esforço: P · Risco: B
- Depende de: E002
- Status: [ ]

### E007 — Quebrar a fileira de botões de Relatórios

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Cinco botões em `flex gap-2` sem quebra levam a página a 932 px no celular.
- Usuário percebe: No celular, os botões de exportar aparecem todos, em duas linhas.
- Evidência: `src/pages/Relatorios.tsx:246`, `src/pages/Relatorios.tsx:296`
- Mudança: de `flex gap-2` → `flex flex-wrap gap-2`
- Arquivos: `src/pages/Relatorios.tsx`
- Aceite: `/relatorios` a 375 px não passa da largura da janela
- Impacto: M · Esforço: P · Risco: B
- Depende de: E002
- Status: [ ]

### E008 — Impedir que o Comparativo de Regimes alargue a página

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A tabela interna estica a grade para 1.199 px no celular, a maior rolagem lateral do sistema.
- Usuário percebe: No celular, só a tabela desliza; os campos ficam parados e inteiros.
- Evidência: `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx:53`, `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx:103`, `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx:178`
- Mudança: de filhos de grade sem limite → `min-w-0` nos três cartões e `overflow-x-auto` na tabela
- Arquivos: `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx`
- Aceite: `/tributario/comparativo` a 375 px não passa da largura da janela
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E009 — Quebrar as fileiras de ação que vazam em seis telas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Título e botões dividem uma linha sem quebra; a página passa de 375 px em seis telas.
- Usuário percebe: No celular o botão desce para a linha de baixo em vez de sair da tela.
- Evidência: `src/pages/CentroCustosArvore.tsx:155`, `src/pages/tributario/OportunidadesElisao.tsx:68`, `src/pages/ContasBancarias.tsx:209`, `src/pages/tributario/CalculadoraTributaria.tsx:181`, `src/components/compliance/AuditFiltersBar.tsx:223`, `src/pages/admin/AnomaliaDetalhe.tsx:57`
- Mudança: de `flex items-center` → `flex flex-wrap items-center gap-3`, com listas `w-full sm:w-[250px]`
- Arquivos: os 6 arquivos da evidência
- Aceite: A 375 px, `/centro-custos`, `/tributario/oportunidades-elisao`, `/contas-bancarias`, `/tributario/calculadora`, `/admin/compliance` e o detalhe de anomalia não passam da largura da janela
- Impacto: M · Esforço: P · Risco: B
- Depende de: E002
- Status: [ ]

### E010 — Fazer as linhas de alçada caberem no celular

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O cartão de configuração do fluxo leva Aprovações a 493 px de largura.
- Usuário percebe: Quem aprova pelo celular vê a tela inteira.
- Evidência: `src/pages/Aprovacoes.tsx:62`, `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:350`, `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:394`
- Mudança: de linhas `flex` com campos largos → `grid grid-cols-1 sm:grid-cols-[1fr_auto]` com `min-w-0` nas colunas da grade
- Arquivos: `src/pages/Aprovacoes.tsx`, `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx`
- Aceite: `/aprovacoes` a 375 px não passa da largura da janela
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E011 — Separar valor, série e data na lista de notas do celular

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: No celular, valor, série e data são desenhados uns sobre os outros.
- Usuário percebe: Dá para ler o número e o valor de cada nota no celular.
- Evidência: `src/pages/NotasFiscaisAbas.tsx:188`
- Mudança: de `flex items-center justify-between gap-4` → `flex flex-col gap-2 sm:flex-row sm:items-center`, valor em linha própria
- Arquivos: `src/pages/NotasFiscaisAbas.tsx`
- Aceite: A 375 px, nenhum texto da linha se sobrepõe a outro em `/notas-fiscais`
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E012 — Esconder o botão da IA de quem não entrou

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O botão aparece no login, no status e na página inexistente; a 375 px cobre "Continuar com Google".
- Usuário percebe: Dá para tocar em "Continuar com Google" no celular.
- Evidência: `src/App.tsx:73`, `src/components/copilot/CopilotGlobalFloat.tsx:213`
- Mudança: de renderizar sempre → renderizar só com sessão ativa e dentro do layout autenticado
- Arquivos: `src/App.tsx`, `src/components/copilot/CopilotGlobalFloat.tsx`
- Aceite: Em `/auth`, `/reset-password` e `/status` sem sessão, não existe elemento com nome "Abrir Copilot Global"
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E013 — Tirar o botão da IA de cima das ações

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O botão de 56 px flutua a 80 px da borda e cobre ações em 8 telas a 1366 e valores a 375.
- Usuário percebe: "Resolver", copiar e conferir valores deixam de ficar atrás do botão da IA.
- Evidência: `src/components/copilot/CopilotGlobalFloat.tsx:213`, `src/components/layout/MainLayout.tsx:137`
- Mudança: de `h-14 w-14 bottom-24 right-4 md:bottom-20 md:right-20` → `h-11 w-11 bottom-[6.5rem] right-4 md:bottom-6 md:right-6`; o fim da página reserva a altura do botão
- Arquivos: `src/components/copilot/CopilotGlobalFloat.tsx`, `src/components/layout/MainLayout.tsx`
- Aceite: Com a página rolada até o fim, nenhum botão ou valor fica sob o botão da IA em `/alertas`, `/boletos`, `/usuarios` e `/tesouraria`, a 375 e 1366 px
- Impacto: A · Esforço: M · Risco: B
- Depende de: E012
- Status: [ ]

### E014 — Dar cor legível ao texto que usa a cor de fundo

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: `text-secondary` é cor de fundo usada em letra: contraste de 1,05:1.
- Usuário percebe: "Gerado" em Boletos e "Entradas (compras)" em Notas Fiscais passam a aparecer.
- Evidência: `src/pages/Boletos.helpers.ts:19`, `src/pages/NotasFiscais.tsx:87`, `src/pages/NotasFiscaisAbas.tsx:202` (60 usos)
- Mudança: em `theme.extend.textColor`, `secondary` passa de `--secondary` → `--muted-foreground`; `bg-secondary` não muda
- Arquivos: `tailwind.config.ts`
- Aceite: O contraste calculado de `.text-secondary` sobre `card` é de 4,5:1 ou mais nos dois temas
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E015 — Dar respiro interno ao cartão de indicador

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O `StatCard` não tem padding: ícone, rótulo e valor encostam na borda.
- Usuário percebe: Os números do topo deixam de encostar na moldura.
- Evidência: `src/components/motion/StatCard.tsx:37` (17 usos)
- Mudança: de `Card` sem padding → `p-4`, caixa do ícone de 44 → 36 px
- Arquivos: `src/components/motion/StatCard.tsx`
- Aceite: Em `/contas-pagar`, o valor de cada indicador fica a 16 px da borda
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E016 — Tirar o desfoque que borra o ícone dentro do campo

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O campo tem `backdrop-blur-sm` e fica por cima do ícone, que sai borrado no login e nas buscas.
- Usuário percebe: A lupa e o cadeado aparecem nítidos.
- Evidência: `src/components/ui/input.tsx:19`, `src/components/ui/input.tsx:21`
- Mudança: de `bg-card/50 backdrop-blur-sm` → `bg-background`, sem desfoque
- Arquivos: `src/components/ui/input.tsx`
- Aceite: `rg -n "backdrop-blur" src/components/ui/input.tsx` retorna 0 (hoje: 1 linha)
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E017 — Mostrar inteiros os valores do Fluxo de Caixa

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Quatro dos cinco valores saem com reticências ("R$ 98.749…").
- Usuário percebe: A pessoa lê o saldo sem passar o mouse.
- Evidência: `src/components/fluxo-caixa/FluxoCaixaKPIs.tsx:64`, `src/components/fluxo-caixa/FluxoCaixaKPIs.tsx:87`, `src/components/fluxo-caixa/FluxoCaixaKPIs.tsx:110`, `src/components/fluxo-caixa/FluxoCaixaKPIs.tsx:133`
- Mudança: de `truncate` com ícone ao lado → `whitespace-nowrap tabular-nums`, ícone acima do rótulo e grade `grid-cols-2 lg:grid-cols-3 xl:grid-cols-5`
- Arquivos: `src/components/fluxo-caixa/FluxoCaixaKPIs.tsx`
- Aceite: Com valor de 9 dígitos, nenhum valor tem reticências a 375 nem a 1366 px
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E018 — Mostrar inteiros os rótulos dos mini-indicadores do Dashboard

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Nove cartões disputam a fileira e os rótulos de 9 px saem cortados.
- Usuário percebe: Dá para saber o que é cada número do painel.
- Evidência: `src/components/dashboard/SecondaryKPICards.tsx:78`, `src/components/dashboard/SecondaryKPICards.tsx:120`
- Mudança: de `text-[9px] uppercase tracking-[0.15em] truncate` em até 9 colunas → `text-xs` em frase, sem truncar, em até 5 colunas
- Arquivos: `src/components/dashboard/SecondaryKPICards.tsx`
- Aceite: A 1366 e 1920 px nenhum rótulo está cortado
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E019 — Mostrar o nome inteiro dos itens do menu

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Nomes longos são cortados no meio, sem reticências nem dica, em 54 telas.
- Usuário percebe: A pessoa lê o nome completo da tela no menu.
- Evidência: `src/components/layout/sidebar/SidebarNavGroups.tsx:124`
- Mudança: de `whitespace-nowrap overflow-hidden` → `truncate` com `title`, e `line-clamp-2` nos itens do segundo nível
- Arquivos: `src/components/layout/sidebar/SidebarNavGroups.tsx`
- Aceite: Nenhum item cortado sem reticências e dica; o maior nome aparece inteiro em duas linhas
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E020 — Mostrar inteiros os dados do pagamento a aprovar

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Fornecedor, vencimento e solicitante saem cortados em 4 colunas dentro de meia tela.
- Usuário percebe: Quem aprova vê para quem e quanto está pagando.
- Evidência: `src/components/aprovacoes/AprovacoesPendentes.tsx:211`, `src/components/aprovacoes/AprovacoesPendentes.tsx:216`
- Mudança: de `md:grid-cols-4` → `grid-cols-2`, texto `text-sm` com quebra de linha
- Arquivos: `src/components/aprovacoes/AprovacoesPendentes.tsx`
- Aceite: Com fornecedor de 80 caracteres, nome e valor aparecem inteiros
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E021 — Dar rolagem às quatro tabelas que cortam colunas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Tabelas dentro de `overflow-hidden` escondem as últimas colunas.
- Usuário percebe: Os itens da nota aparecem todos, inclusive no celular.
- Evidência: `src/components/nfe/NFePreview.tsx:136`, `src/components/admin/sso/sandbox/RulesAppliedCard.tsx:69`, `src/components/admin/AuditoriaTributariaTab.tsx:170`, `src/components/cobranca/AcordoParcelamentoDialog.tsx:493`
- Mudança: de `overflow-hidden` → `overflow-x-auto`
- Arquivos: os 4 arquivos da evidência
- Aceite: A 375 px a última coluna de cada tabela é alcançável por rolagem. NÃO VERIFICADO VISUALMENTE antes
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E022 — Abrir as grades de 4 e 5 colunas no celular

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Oito blocos mantêm 4 ou 5 colunas com texto ou moeda em 375 px.
- Usuário percebe: Valores e passos deixam de se espremer no celular.
- Evidência: `src/components/conciliacao/ia/SugestoesHeaderIA.tsx:90`, `src/components/nfe/NovaNFeForm.tsx:379`, `src/components/nfe/NovaNFeForm.tsx:436`, `src/components/nfe/DANFEGenerator.tsx:227`, `src/components/nfe/CancelamentoNFe.tsx:165`, `src/components/nfe/InutilizacaoNFe.tsx:252`, `src/components/conciliacao/RelatorioImportacaoDialog.tsx:116`, `src/components/contabilidade/contabilizacao-automatica/SimulacaoDialog.tsx:251`
- Mudança: de `grid-cols-4` e `grid-cols-5` fixos → `grid-cols-2 md:grid-cols-4` ou `md:grid-cols-5`
- Arquivos: os 7 arquivos da evidência
- Aceite: A 375 px, cada bloco tem no máximo 2 colunas. NÃO VERIFICADO VISUALMENTE antes
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E023 — Impedir que o aviso de orçamento tampe o cabeçalho

- Onda: 1 Quebras de design
- Tipo: Ajuste
- Problema: O aviso lista todos os centros estourados e cobre o título e o botão Novo Centro por 8 segundos.
- Usuário percebe: O aviso fica curto e não atrapalha criar um centro.
- Evidência: `src/pages/CentroCustos.tsx:88`
- Mudança: de descrição com todos os nomes por 8.000 ms → "9 centros passaram do orçamento" com botão "Ver", 5.000 ms, sem emoji
- Arquivos: `src/pages/CentroCustos.tsx`
- Aceite: Com 9 centros estourados, o aviso tem no máximo 2 linhas
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E024 — Remover a faixa morta no fim das páginas

- Onda: 1 Quebras de design
- Tipo: Ajuste
- Problema: O layout reserva 144 px e algumas telas somam mais 128 px: cerca de 270 px vazios.
- Usuário percebe: A página termina onde o conteúdo termina.
- Evidência: `src/components/layout/MainLayout.tsx:90`
- Mudança: de `pb-36` (celular `pb-40`) → `pb-6` (celular: altura da barra inferior + 24 px); retirar `pb-20`, `pb-32` e `pb-40` das telas
- Arquivos: `src/components/layout/MainLayout.tsx` e o resultado de `rg -l "pb-(20|32|40)" src/pages src/components`
- Aceite: Rolando até o fim, sobram de 24 a 80 px abaixo do último bloco em `/contas-pagar`, `/tesouraria` e `/alertas` a 1366 px
- Impacto: M · Esforço: M · Risco: B
- Depende de: E013
- Status: [ ]

<a id="onda-2"></a>

## Onda 2 — Fundação

### E025 — Criar os papéis de texto no código

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: `text-display` e `text-caption` são usados e não existem no CSS; o título sai com 16 px em 48 telas.
- Usuário percebe: O título da página volta a parecer título.
- Evidência: `src/components/layout/PageHeader.tsx:69`, `src/components/layout/ResponsiveSidebar.tsx:66`, `src/components/dashboard/HeroKPICards.tsx:94`
- Mudança: criar em `src/index.css`: `.text-display` 24/32/700/−0,01em e `.text-caption` 12/16/500; `text-display-md` passa a apontar para o mesmo valor
- Arquivos: `src/index.css`
- Aceite: Em `/metas`, `/contas-pagar` e `/clientes`, o h1 mede 24 px e peso 700
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E026 — Criar as cores de letra legíveis nos dois temas

- Onda: 2 Fundação
- Tipo: Correção
- Problema: No tema claro, verde, amarelo, vermelho e azul em texto têm contraste de 2,2 a 3,6:1; no escuro o roxo fica em 4,47.
- Usuário percebe: Valores e situações coloridas ficam legíveis no tema claro.
- Evidência: `src/index.css:112`, `src/index.css:114`, `src/index.css:116`, `src/index.css:118` (4.711 textos abaixo do mínimo no claro)
- Mudança: criar os tokens `--text-primary`, `--text-success`, `--text-warning`, `--text-destructive`, `--text-info` do PADRAO-ALVO B3 e ligá-los em `theme.extend.textColor`; fundos não mudam
- Arquivos: `src/index.css`, `tailwind.config.ts`
- Aceite: Cada par do PADRAO-ALVO B3 dá 4,5:1 ou mais sobre `card` e `background`, nos dois temas
- Impacto: A · Esforço: M · Risco: M
- Depende de: E014
- Status: [ ]

### E027 — Clarear o texto terciário

- Onda: 2 Fundação
- Tipo: Correção
- Problema: `--t2` tem 3,38:1 no escuro e 2,93:1 no claro.
- Usuário percebe: Legendas de indicador e contadores do menu ficam legíveis.
- Evidência: `src/index.css:33`, `src/index.css:101`, `src/index.css:157`, `src/components/motion/StatCard.tsx:68`
- Mudança: `--t2-rgb` de `95 102 120` → `126 134 154` no escuro; de `144 151 168` → `95 102 120` no claro
- Arquivos: `src/index.css`
- Aceite: `text-t2` sobre `card` dá 5,3:1 no escuro e 5,7:1 no claro
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E028 — Dar margem e largura máxima à página

- Onda: 2 Fundação
- Tipo: Correção
- Problema: `layout-container` não existe no CSS: 55 rotas encostam no menu e na borda, e a 1920 o conteúdo estica até o fim.
- Usuário percebe: Todas as telas começam no mesmo lugar e com a mesma margem.
- Evidência: `src/components/layout/MainLayout.tsx:96` (55 rotas com 0 px)
- Mudança: criar `.layout-container` com 16 px no celular, 24 px a partir de 768, máximo de 1.600 px centralizado
- Arquivos: `src/index.css`
- Aceite: A 1366 px, o h1 de `/configuracoes`, `/usuarios` e `/audit-logs` começa 24 px depois do menu; a 1920 o conteúdo tem no máximo 1.600 px
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E029 — Tirar as margens próprias das páginas

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: 75 rotas somam margem própria (`p-6`, `container`, `p-4 md:p-6`) à do layout.
- Usuário percebe: O conteúdo não pula de lugar ao trocar de tela.
- Evidência: `src/pages/tributario/OportunidadesElisao.tsx:67`, `src/pages/admin/AnomaliaDetalhe.tsx:56` (40 rotas `p-6`, 15 `p-4 md:p-6`, 7 `container`)
- Mudança: de `container mx-auto p-6` e variações na raiz → só `space-y-6`
- Arquivos: raízes das páginas listadas em AUDITORIA.md, "Componentes, ícones e layout", item 4
- Aceite: Em toda rota de trabalho a 1366 px, a distância do menu ao conteúdo é de 24 px
- Impacto: A · Esforço: M · Risco: M
- Depende de: E028
- Status: [ ]

### E030 — Reduzir os cantos a quatro medidas

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Existem 40 cantos diferentes; botão, campo e lista lado a lado têm 13, 12 e 10 px.
- Usuário percebe: Botões e campos vizinhos passam a combinar.
- Evidência: `src/index.css:70`, `src/index.css:73`, `tailwind.config.ts:114`
- Mudança: `--radius-vela-sm/md/lg/xl` de 9/13/18/20 → 8/12/12/16; `rounded-md` de 10 → 8 px
- Arquivos: `src/index.css`, `tailwind.config.ts`
- Aceite: Os quatro tokens e `rounded-md` calculam 8, 12, 12, 16 e 8 px nos dois temas
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E031 — Trocar os cantos de 24 a 48 px pelos da escala

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: 167 usos de canto arbitrário deixam cartões com cara de balão.
- Usuário percebe: Os cartões ficam com o mesmo desenho em todas as telas.
- Evidência: `src/components/shared/StandardFilterSection.tsx:27`, `src/pages/Cobrancas.tsx:149`, `src/pages/Demonstrativos.tsx:164`
- Mudança: de `rounded-[1.5rem]`, `rounded-[2rem]`, `rounded-[2.5rem]`, `rounded-[3rem]`, `rounded-3xl` → `rounded-lg`; em diálogo, `rounded-2xl`
- Arquivos: `rg -l "rounded-(\[|3xl)" src --glob "*.tsx"`
- Aceite: `rg -n "rounded-(\[[0-9.]+rem\]|3xl)" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 179 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E030
- Status: [ ]

### E032 — Reduzir as sombras a três

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: 72 sombras diferentes, muitas coloridas ou de 64 px, competem com o conteúdo.
- Usuário percebe: A tela fica mais calma e o que flutua de verdade se destaca.
- Evidência: `src/components/ui/table.tsx:6`, `src/components/ui/button.variants.ts:9`, `src/components/shared/StandardFilterSection.tsx:27` (552 usos)
- Mudança: `theme.extend.boxShadow`: `lg` e `2xl` passam a `sm` em cartão, `md` em flutuante e `xl` em diálogo; sombras arbitrárias e coloridas saem
- Arquivos: `tailwind.config.ts` e `rg -l "shadow-(\[|2xl|3xl|glow)" src --glob "*.tsx"`
- Aceite: `rg -n "shadow-(\[|2xl|3xl|glow)" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 141 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E033 — Nomear as camadas da tela

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: 13 valores de camada soltos; 50 serve a barra, faixa e diálogo.
- Usuário percebe: Menus, avisos e janelas param de aparecer uns sobre os outros.
- Evidência: `src/components/layout/Header.tsx:111`, `src/components/layout/MobileHeader.tsx:16`, `src/components/ui/bulk-actions-bar.tsx:69`, `src/components/onboarding/GuidedTour.tsx:209`
- Mudança: criar em `theme.extend.zIndex` os nomes `conteudo` 10, `fixo-tabela` 20, `cabecalho` 30, `navegacao` 40, `dialogo` 50, `aviso` 60, `tour` 100 e trocar os valores soltos
- Arquivos: `tailwind.config.ts` e `rg -l "z-(\[|30|40|50)" src --glob "*.tsx"`
- Aceite: `rg -n "\bz-(\[|30|40|50)" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 60 linhas)
- Impacto: M · Esforço: M · Risco: M
- Depende de: E001
- Status: [ ]

### E034 — Padronizar o tempo das animações

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: 135 transições levam de 300 a 1.000 ms.
- Usuário percebe: A tela responde mais rápido ao mouse e ao toque.
- Evidência: `src/components/ui/table.tsx:58`, `src/components/ui/badge.variants.ts:4`, `src/components/shared/StandardFilterSection.tsx:43`
- Mudança: em `theme.extend.transitionDuration`, padrão 150; `duration-300/500/700/1000` → `duration-200`; curva única `cubic-bezier(.25,.1,.25,1)`
- Arquivos: `tailwind.config.ts` e `rg -l "duration-(300|500|700|1000)" src --glob "*.tsx"`
- Aceite: `rg -n "duration-(300|500|700|1000)\b" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 138 linhas)
- Impacto: B · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E035 — Deixar visível o contorno dos campos

- Onda: 2 Fundação
- Tipo: Correção
- Problema: A borda de campo, lista e caixa de seleção tem contraste de 1,1 a 1,4:1; o mínimo é 3.
- Usuário percebe: Dá para ver onde clicar para digitar.
- Evidência: `src/components/ui/input.tsx:19`, `src/components/ui/select.tsx:20`, `src/components/ui/checkbox.tsx:24`
- Mudança: criar `--control-border` com os valores do PADRAO-ALVO B3 e usá-lo em campo, texto longo, lista, caixa de seleção e interruptor
- Arquivos: `src/index.css`, `src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/select.tsx`, `src/components/ui/checkbox.tsx`, `src/components/ui/switch.tsx`
- Aceite: O contorno dá 3:1 ou mais sobre `card` nos dois temas
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E036 — Trazer os espaços soltos para a escala

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: 1.015 de 15.051 espaçamentos estão fora da escala de 4 a 64 px.
- Usuário percebe: Os blocos ficam alinhados e com distância igual.
- Evidência: `src/pages/Demonstrativos.tsx:164`, `src/components/compliance/AuditFiltersBar.tsx:220`, `src/components/ui/dialog.tsx:46`
- Mudança: cada valor fora vai para o vizinho mais próximo: `5`→`4`, `7`→`6`, `9`/`10`→`8`, `14`→`12`, `20`→`16`
- Arquivos: `rg -l "\b(p|px|py|pt|pb|m|mt|mb|gap|space-[xy])-(5|7|9|10|11|14|20)\b" src --glob "*.tsx"`
- Aceite: `rg -n "\b(p|px|py|pt|pb|pl|pr|mt|mb|gap|space-x|space-y)-(5|7|9|11|14)\b" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 145 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E037 — Trocar as cores soltas pelas do sistema

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: 511 usos de cor direta (`emerald`, `amber`, `rose`, `blue`) não acompanham o tema.
- Usuário percebe: Verde, amarelo e vermelho passam a ser os mesmos em toda tela, claros e escuros.
- Evidência: `src/components/dashboard/SecondaryKPICards.tsx:64`, `src/components/dashboard/HeroKPICards.tsx:145`, `src/pages/Orcamentos.tsx:147`
- Mudança: conforme PADRAO-ALVO C2: `emerald`/`green`→`success`, `amber`/`orange`→`warning`, `rose`/`red`→`destructive`, `blue`→`info`, `violet`→`primary`, `slate`/`zinc`→`muted`
- Arquivos: `rg -l "(bg|text|border|from|via|to|ring)-(slate|gray|zinc|red|rose|orange|amber|yellow|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink)-[0-9]" src --glob "*.tsx"`
- Aceite: `rg -n "(bg|text|border|from|via|to|ring)-(slate|gray|zinc|red|rose|orange|amber|yellow|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink)-[0-9]" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 412 linhas)
- Impacto: M · Esforço: G · Risco: B
- Depende de: E026
- Status: [ ]

### E038 — Parar de apagar texto com transparência

- Onda: 2 Fundação
- Tipo: Correção
- Problema: 373 textos usam 20 a 80% de opacidade; abaixo de 80% nenhum passa no contraste.
- Usuário percebe: Subtítulos, dicas e rótulos deixam de parecer desligados.
- Evidência: `src/components/layout/Header.tsx:130`, `src/components/layout/ResponsiveSidebar.tsx:66`, `src/components/layout/PageHeader.tsx:94`, `src/components/ui/card.tsx:50`
- Mudança: de `text-muted-foreground/NN`, `text-foreground/NN` e `text-primary/NN` → o token inteiro
- Arquivos: `rg -l "text-(muted-foreground|foreground|primary)/[0-9]+" src --glob "*.tsx"`
- Aceite: `rg -n "text-(muted-foreground|foreground|primary)/[0-9]+" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 447 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E026
- Status: [ ]

### E039 — Remover as classes que não existem

- Onda: 2 Fundação
- Tipo: Correção
- Problema: 90 classes sem CSS em 305 linhas; o botão com contorno perde a cor do texto ao passar o mouse.
- Usuário percebe: O botão muda de cor ao passar o mouse, como os outros.
- Evidência: `src/components/ui/button.variants.ts:12` (`hover:text-0`), `src/components/layout/MainLayout.tsx:96`
- Mudança: `hover:text-0` → `hover:text-foreground`; as demais viram o token correspondente ou saem
- Arquivos: `src/components/ui/button.variants.ts` e os arquivos com as classes sem regra no CSS gerado
- Aceite: `rg -n "hover:text-0\b" src --glob "*.ts*"` retorna 0 (hoje: 1 linha) e um script que cruza as classes usadas com o CSS do `bun run build` lista 0 sem regra
- Impacto: M · Esforço: M · Risco: B
- Depende de: E025, E028
- Status: [ ]

<a id="onda-3"></a>

## Onda 3 — Fontes e proporções globais

### E040 — Carregar só as fontes e os pesos usados

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: São carregadas 3 famílias; Outfit nunca é aplicada e o peso 900, usado 707 vezes, não existe.
- Usuário percebe: Os títulos ficam com o peso certo, igual em todo navegador.
- Evidência: `index.html:46`, `tailwind.config.ts:23`, `src/index.css:198`
- Mudança: carregar Plus Jakarta Sans 400–700 e JetBrains Mono 400–600; em `theme.extend.fontWeight`, `black` e `extrabold` = 700; tirar Outfit e Inter
- Arquivos: `index.html`, `tailwind.config.ts`, `src/index.css`
- Aceite: `rg -n "Outfit|Inter\b" index.html tailwind.config.ts src/index.css` retorna 0 (hoje: 8 linhas)
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E041 — Subir os textos de 10 px para 12 px

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: 1.091 usos de letra de 10 px, 7.000 aparições medidas na tela.
- Usuário percebe: Selos, legendas e cabeçalhos ficam legíveis sem aproximar o rosto.
- Evidência: `src/components/ui/badge.variants.ts:4`, `src/components/layout/sidebar/MobileBottomNav.tsx:78`, `src/components/shared/StandardFilterSection.tsx:51`
- Mudança: de `text-[10px]` → `text-xs`
- Arquivos: `rg -l "text-\[10px\]" src --glob "*.tsx" --glob "*.ts"`
- Aceite: `rg -n "text-\[10px\]" src --glob "*.ts*" --glob "!**/__tests__/**"` retorna 0 (hoje: 1122 linhas)
- Impacto: A · Esforço: M · Risco: M
- Depende de: E025
- Status: [ ]

### E042 — Eliminar os textos de 8, 9 e 11 px

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: 315 usos entre 8 e 11 px, inclusive a escolha da transação na baixa automática.
- Usuário percebe: Ninguém precisa dar zoom para escolher a transação certa.
- Evidência: `src/components/dashboard/SecondaryKPICards.tsx:78`, `src/components/contas-receber/BaixaAutomaticaDialogCorrespondenciasAutomaticas.tsx:64`, `src/components/motion/StatCard.tsx:55`
- Mudança: de `text-[8px]`, `text-[9px]`, `text-[11px]` → `text-xs`
- Arquivos: `rg -l "text-\[(8|9|11)px\]" src --glob "*.tsx" --glob "*.ts"`
- Aceite: `rg -n "text-\[(8|9|11)px\]" src --glob "*.ts*" --glob "!**/__tests__/**"` retorna 0 (hoje: 329 linhas)
- Impacto: A · Esforço: M · Risco: M
- Depende de: E025
- Status: [ ]

### E043 — Igualar o título das páginas que o desenham à mão

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: 84 telas montam o próprio título, de 16 a 96 px.
- Usuário percebe: O título está sempre no mesmo lugar e do mesmo tamanho.
- Evidência: `src/pages/Demonstrativos.tsx:153`, `src/pages/Compras.tsx:134`, `src/pages/Relatorios.tsx:239`, `src/pages/Aprovacoes.tsx:40`
- Mudança: de `text-2xl` a `text-8xl`, `md:` e `lg:` no h1 → `text-display`
- Arquivos: `rg -l "<h1" src/pages src/components --glob "*.tsx"`
- Aceite: `rg -nU "<h1[^>]*text-(2|3|4|5|6|7|8|9)xl" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 79 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E025
- Status: [ ]

### E044 — Reduzir o subtítulo das páginas

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: O subtítulo do cabeçalho tem 20 px em itálico, maior que o título.
- Usuário percebe: O subtítulo volta a ser apoio e ocupa uma linha.
- Evidência: `src/components/layout/PageHeader.tsx:94` (47 usos)
- Mudança: de `text-xl italic font-medium leading-relaxed` → `text-sm text-muted-foreground max-w-[75ch]`
- Arquivos: `src/components/layout/PageHeader.tsx`
- Aceite: `rg -n "text-xl" src/components/layout/PageHeader.tsx` retorna 0 (hoje: 1 linha)
- Impacto: A · Esforço: P · Risco: B
- Depende de: E025
- Status: [ ]

### E045 — Baixar a altura do cabeçalho de página

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: Selo, respiros de 32 px e caixa de ícone de 48 px consomem de 150 a 390 px antes do dado.
- Usuário percebe: O conteúdo sobe quase meia tela no notebook.
- Evidência: `src/components/layout/PageHeader.tsx:51`, `src/components/layout/PageHeader.tsx:55`, `src/components/layout/PageHeader.tsx:65`
- Mudança: de `gap-8 pt-4 mb-8`, `space-y-4`, ícone 48 → `gap-4 mb-6`, `space-y-1`, ícone 40
- Arquivos: `src/components/layout/PageHeader.tsx`
- Aceite: A 1366 px, do topo do cabeçalho de página ao primeiro bloco há no máximo 104 px em `/metas`, `/clientes` e `/fornecedores`
- Impacto: A · Esforço: P · Risco: B
- Depende de: E004, E044
- Status: [ ]

### E046 — Baixar o título dos cartões para 16 px

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: `CardTitle` tem 20 px e 493 de 751 usos já trocam o tamanho à mão.
- Usuário percebe: O título do cartão deixa de competir com o da página.
- Evidência: `src/components/ui/card.tsx:35` (751 usos)
- Mudança: de `text-xl leading-none` → `text-base leading-6 font-semibold`; retirar os `text-*` passados nos usos
- Arquivos: `src/components/ui/card.tsx` e `rg -l "<CardTitle className" src --glob "*.tsx"`
- Aceite: `rg -n "<CardTitle className=\"[^\"]*text-(xs|sm|base|lg|xl|2xl|3xl)" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 489 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E047 — Padronizar o título das seções

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Títulos de bloco variam de 14 a 48 px, o mesmo nível com tamanhos diferentes.
- Usuário percebe: Dá para bater o olho e saber onde começa cada parte da página.
- Evidência: `src/components/demonstrativos/DREStatement.tsx:65`, `src/components/reforma-tributaria/ComparativoRegimesPanel.tsx:50`
- Mudança: h2 e h3 soltos de `text-xl` a `text-5xl` → `text-lg font-semibold`
- Arquivos: `rg -lU "<h[23][^>]*text-(xl|[2-9]xl)" src --glob "*.tsx"`
- Aceite: `rg -nU "<h[23][^>]*text-(xl|[2-9]xl)" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 54 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E048 — Fixar o tamanho dos números de destaque

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: Números de indicador vão de 18 a 48 px e crescem com a tela.
- Usuário percebe: O número que importa aparece primeiro, sem gritar.
- Evidência: `src/components/dashboard/HeroKPICards.tsx:113`, `src/components/contas-receber/ContasReceberKPIs.tsx:151`, `src/components/dashboard/HealthScoreCard.tsx:97`, `src/components/reforma-tributaria/HeroKPIs.tsx:119`
- Mudança: de `text-4xl` e `text-5xl` → `text-3xl` no bloco principal e `text-2xl` nos demais, com `tabular-nums`
- Arquivos: `rg -l "text-(4|5|6|7|8|9)xl" src/components src/pages --glob "*.tsx"`
- Aceite: `rg -n "text-(4|5|6|7|8|9)xl" src/components src/pages --glob "*.tsx" --glob "!**/__tests__/**" --glob "!**/auth/**" --glob "!**/NotFound.tsx" --glob "!**/StyleGuide.tsx"` retorna 0 (hoje: 42 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E043
- Status: [ ]

### E049 — Escrever rótulos em frase, não em maiúsculas

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: 780 usos de `uppercase`, muitos com espaçamento de letra de até 0,2em, em letra de 10 px.
- Usuário percebe: Rótulos e selos ficam mais rápidos de ler.
- Evidência: `src/components/ui/badge.variants.ts:4`, `src/components/dashboard/SecondaryKPICards.tsx:78`, `src/components/aprovacoes/AprovacoesPendentes.tsx:213`
- Mudança: remover `uppercase tracking-widest`, `tracking-wider` e `tracking-[…]`; fica só no título de grupo do menu
- Arquivos: `rg -l "uppercase" src --glob "*.tsx" --glob "*.ts"`
- Aceite: `rg -n "\buppercase\b" src --glob "*.ts*" --glob "!**/__tests__/**" --glob "!**/sidebar/**"` retorna 0 (hoje: 811 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E041, E042
- Status: [ ]

### E050 — Reduzir as caixas de ícone maiores que o texto

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: 56 caixas de ícone têm 56 px ou mais; uma se repete em cada linha de Contas a Receber.
- Usuário percebe: O nome do cliente aparece mais que o desenho ao lado.
- Evidência: `src/components/contas-receber/row/ClienteCell.tsx:9`, `src/components/dashboard/DashboardFiltersHeader.tsx:77`, `src/pages/BloqueiosDuplicidade.tsx:132`, `src/components/demonstrativos/DREStatement.tsx:61`, `src/pages/Alertas.tsx:172`, `src/components/contabilidade/LancamentosTab.tsx:217`
- Mudança: de 56–64 px → 32 px em linha de lista e 40 px em cabeçalho; ícone de 16 a 20 px
- Arquivos: os 6 arquivos da evidência e `src/components/contabilidade/PlanoContasTab.tsx`, `src/components/contabilidade/RazaoDiarioTab.tsx`, `src/components/contabilidade/SpedContabilTab.tsx`, `src/components/contabilidade/AuditoriaCFCPanel.tsx`
- Aceite: Nas telas citadas, nenhuma caixa de ícone passa de 40 px fora de lista vazia
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E051 — Estreitar o menu lateral para 256 px

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: O menu ocupa 280 px, um quinto do notebook.
- Usuário percebe: Sobra mais espaço para as tabelas.
- Evidência: `src/components/layout/ResponsiveSidebar.tsx:43`, `src/components/layout/Header.tsx:112`
- Mudança: de 280 → 256 px no menu, no cabeçalho e na margem do conteúdo, com uma variável só
- Arquivos: `src/components/layout/ResponsiveSidebar.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/MainLayout.tsx`
- Aceite: `rg -n "280" src/components/layout --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 4 linhas)
- Impacto: M · Esforço: P · Risco: B
- Depende de: E019
- Status: [ ]

<a id="onda-4"></a>

## Onda 4 — Componentes base

### E052 — Padronizar alturas e cantos do botão

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O botão tem 7 tamanhos e 4 cantos, e 361 de 1.591 usos trocam a altura à mão.
- Usuário percebe: Botões da mesma linha ficam da mesma altura.
- Evidência: `src/components/ui/button.variants.ts:23`, `src/components/ui/button.variants.ts:26` (`h-7` 110 usos, `h-8` 82)
- Mudança: criar `xs` 32; manter `sm` 36, `default` 40, `lg` 44; `xl` e `icon-lg` viram `lg`; canto único `rounded-md`; `h-7`/`h-8` nos usos → `size="xs"` ou `icon-sm`
- Arquivos: `src/components/ui/button.variants.ts` e `rg -lU "<Button[^>]*\bh-[0-9]+" src --glob "*.tsx"`
- Aceite: `rg -nU "<Button\b[^>]*className=\"[^\"]*\bh-(6|7|8|9|10|11|12)\b" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 1156 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E030
- Status: [ ]

### E053 — Dar estado de carregando ao botão

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: O botão não tem carregando; 303 telas montam o seu com um ícone girando.
- Usuário percebe: Depois de clicar, a pessoa vê que está processando e não clica de novo.
- Evidência: `src/components/ui/button.variants.ts:4`, `src/components/ui/action-button.tsx:31`
- Mudança: criar `loading` no `Button`: desliga, mantém a largura, mostra o giro e anuncia `aria-busy`; os 4 usos de `ActionButton` migram
- Arquivos: `src/components/ui/button.tsx`, `src/components/ui/action-button.tsx` e os 4 importadores
- Aceite: `rg -n "ActionButton" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 15 linhas) e o `Button` com `loading` não dispara `onClick`
- Impacto: A · Esforço: M · Risco: B
- Depende de: E052
- Status: [ ]

### E054 — Igualar a altura de campo, lista e botão

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Campo tem 48 px, lista 40 e botão 40 na mesma linha, com três cantos diferentes.
- Usuário percebe: Filtros e formulários ficam alinhados.
- Evidência: `src/components/ui/input.tsx:28`, `src/components/ui/select.tsx:20`, `src/components/ui/textarea.tsx:12`
- Mudança: campo `md` de 48 → 40 px, `lg` de 56 → 44; canto `rounded-md` nos três
- Arquivos: `src/components/ui/input.tsx`, `src/components/ui/select.tsx`, `src/components/ui/textarea.tsx`
- Aceite: Em `/relatorios` e `/configuracoes`, campo, lista e botão da mesma linha medem 40 px
- Impacto: A · Esforço: M · Risco: M
- Depende de: E016, E030, E035
- Status: [ ]

### E055 — Evitar o zoom do iPhone ao tocar em um campo

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: 766 de 774 campos têm letra menor que 16 px, e o Safari amplia a página ao focar.
- Usuário percebe: No iPhone a tela não pula quando a pessoa toca para digitar.
- Evidência: `src/components/ui/input.tsx:27`, `src/components/ui/textarea.tsx:12`, `src/components/ui/command.tsx:84`
- Mudança: de `text-sm` e `text-xs` → `text-base md:text-sm`
- Arquivos: `src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/command.tsx`
- Aceite: A 375 px, todo `input` e `textarea` desses componentes tem letra calculada de 16 px
- Impacto: M · Esforço: P · Risco: B
- Depende de: E054
- Status: [ ]

### E056 — Adotar um campo de busca único

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: A busca é montada à mão 60 vezes, com 18 combinações de recuo e altura.
- Usuário percebe: A busca é igual em toda tela: mesma altura, lupa e botão de limpar.
- Evidência: `src/components/ui/input.tsx:216`, `src/components/ui/search-input.tsx:34`, `src/components/conciliacao/ConciliacaoToolbar.tsx:66`, `src/components/asaas/tabs/CobrancasTab.tsx:95`
- Mudança: de `Search` + `Input` com `pl-10` → `SearchInput` de `ui/input.tsx` (40 px, ícone 16, limpar, `aria-label`); remover `ui/search-input.tsx`
- Arquivos: os 60 arquivos com ícone `Search` sobreposto a `Input`
- Aceite: `rg -nU "<Search\b[^>]*absolute" src --glob "*.tsx" --glob "!**/__tests__/**" --glob "!**/ui/**"` retorna 0 (hoje: 66 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E054
- Status: [ ]

### E057 — Deixar o selo legível e discreto

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: O selo tem 10 px, peso 900, maiúsculas, sombra e encolhe ao clicar, embora não seja botão.
- Usuário percebe: A situação do registro se lê de primeira.
- Evidência: `src/components/ui/badge.variants.ts:4`, `src/components/ui/badge.variants.ts:10` (1.116 usos)
- Mudança: de `text-[10px] font-bold uppercase tracking-wider shadow-lg active:scale-95` → `text-xs font-medium`, altura 22 px, `rounded-md`, sem sombra
- Arquivos: `src/components/ui/badge.variants.ts`
- Aceite: `rg -n "uppercase|shadow-lg|active:scale" src/components/ui/badge.variants.ts` retorna 0 (hoje: 2 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E025, E026
- Status: [ ]

### E058 — Usar um mapa único de situação

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Pago, pendente e vencido são redefinidos em cada tela; "parcial" e "cancelado" já têm ícones diferentes.
- Usuário percebe: A mesma situação tem a mesma cor e o mesmo ícone em todo lugar.
- Evidência: `src/components/contas-pagar/ContasPagarTableRow.helpers.ts:15`, `src/components/contas-receber/row/rowConfig.ts:17`, `src/components/contas-receber/ContaReceberDetailDrawer.tsx:50`, `src/pages/Boletos.helpers.ts:16`, `src/pages/Compras.tsx:87`
- Mudança: criar `src/lib/status-financeiro.ts` com o mapa do PADRAO-ALVO B4 e trocar os mapas locais
- Arquivos: os 5 arquivos da evidência e os `getStatusBadge` locais
- Aceite: `rg -n "getStatusBadge|getStatusColor" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 38 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E057
- Status: [ ]

### E059 — Corrigir o respiro do cartão

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: `CardContent` não tem espaço no topo e 453 de 1.137 usos trocam o padding à mão.
- Usuário percebe: O conteúdo não encosta na moldura e os cartões vizinhos se alinham.
- Evidência: `src/components/ui/card.tsx:26`, `src/components/ui/card.tsx:58`, `src/components/dashboard/AlertasOrcamento.tsx:27`, `src/components/reforma-tributaria/CalculoIvaPanel.tsx:116`
- Mudança: cabeçalho e conteúdo com `p-4 md:p-6`; conteúdo sem cabeçalho mantém o topo (`[&:not(:first-child)]:pt-0`); tirar `transition-all` do cartão
- Arquivos: `src/components/ui/card.tsx` e os 6 casos sem topo
- Aceite: Nos dois exemplos, o conteúdo fica a 16 px ou mais do topo; cartões vizinhos têm o mesmo padding
- Impacto: M · Esforço: M · Risco: B
- Depende de: E030
- Status: [ ]

### E060 — Compactar as linhas das tabelas

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: Cada célula tem 24 px em cima e embaixo: linha mediana de 89 px, 2 registros por tela.
- Usuário percebe: Cabem cerca de o dobro de registros na tela.
- Evidência: `src/components/ui/table.tsx:78`, `src/components/ui/table.tsx:94` (170 usos)
- Mudança: cabeçalho de `h-14 px-6` → `h-10 px-4 text-xs font-medium`; célula de `p-6` → `px-4 py-2.5`
- Arquivos: `src/components/ui/table.tsx` e as células que repetem `p-6`
- Aceite: Em `/usuarios`, `/movimentacoes` e `/categorias`, linha de texto simples com 48 px ou menos
- Impacto: A · Esforço: P · Risco: M
- Depende de: E025
- Status: [ ]

### E061 — Tirar a moldura dupla e a largura mínima da tabela

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: A tabela tem borda, sombra e canto próprios dentro do cartão e exige 800 px mesmo com 2 colunas.
- Usuário percebe: Tabelas pequenas param de pedir rolagem no celular.
- Evidência: `src/components/ui/table.tsx:6`, `src/components/ui/table.tsx:11`
- Mudança: de `rounded-[1.5rem] border shadow-2xl backdrop-blur-3xl` e `min-w-[800px]` → só `overflow-x-auto`; a largura mínima vira opção das tabelas com 6 ou mais colunas
- Arquivos: `src/components/ui/table.tsx`
- Aceite: `rg -n "min-w-\[800px\]|shadow-2xl|backdrop-blur" src/components/ui/table.tsx` retorna 0 (hoje: 2 linhas)
- Impacto: M · Esforço: P · Risco: B
- Depende de: E060
- Status: [ ]

### E062 — Fixar o cabeçalho das tabelas longas

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: 35 de 38 tabelas com 8 ou mais registros perdem o cabeçalho ao rolar.
- Usuário percebe: Ao rolar, a pessoa continua sabendo qual coluna é qual.
- Evidência: `src/components/ui/table.tsx:6`, `src/components/shared/StandardTableCard.tsx:27`
- Mudança: `TableHeader` com `sticky top-0 z-fixo-tabela bg-card` e altura máxima da moldura em `StandardTableCard`
- Arquivos: `src/components/ui/table.tsx`, `src/components/shared/StandardTableCard.tsx`
- Aceite: Em `/usuarios` e `/audit-logs`, com 24 registros, o cabeçalho segue visível ao rolar a lista
- Impacto: A · Esforço: M · Risco: B
- Depende de: E033, E061
- Status: [ ]

### E063 — Respeitar a largura pedida em cada diálogo

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: 104 diálogos pedem uma largura que a base ignora; 66 abrem com tamanho errado.
- Usuário percebe: Janelas com tabela abrem largas e as de confirmação, pequenas.
- Evidência: `src/components/ui/dialog.tsx:46`, `src/components/contabilidade/DreBalancoTab.tsx:181`
- Mudança: de `sm:max-w-2xl` → `max-w-2xl`, para que `max-w-*` do uso vença
- Arquivos: `src/components/ui/dialog.tsx`
- Aceite: O diálogo de `DreBalancoTab` mede 1.024 px a 1366. NÃO VERIFICADO VISUALMENTE antes
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E064 — Acertar canto, respiro e título do diálogo

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: O diálogo tem canto de 40 px, respiro de 40 e título 24/900; as confirmações têm 12 e 24.
- Usuário percebe: As janelas do sistema ficam com a mesma cara e mais espaço útil.
- Evidência: `src/components/ui/dialog.tsx:44`, `src/components/ui/dialog.tsx:63`, `src/components/ui/dialog.tsx:104`, `src/components/ui/alert-dialog.tsx:28`
- Mudança: canto → `rounded-2xl`; `sm:p-10` → `p-6`; título → `text-lg font-semibold`; botão fechar de 16 → 32 px; mesmo fundo escurecido em todos
- Arquivos: `src/components/ui/dialog.tsx`, `src/components/ui/alert-dialog.tsx`, `src/components/ui/sheet.tsx`
- Aceite: `rg -n "2\.5rem|sm:p-10|font-black" src/components/ui/dialog.tsx` retorna 0 (hoje: 3 linhas)
- Impacto: M · Esforço: P · Risco: B
- Depende de: E030, E063
- Status: [ ]

### E065 — Ficar com um só diálogo de confirmação

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Há três famílias (37, 26 e 11 usos); a de pagamento Pix não recebe foco nem devolve.
- Usuário percebe: Confirmar uma ação é sempre igual, inclusive pelo teclado.
- Evidência: `src/components/ui/confirm-dialog.tsx:59`, `src/components/ui/confirmation-dialog.tsx:81`, `src/components/contas-pagar/PagarViaPixDialog.tsx:151`
- Mudança: `ConfirmDialog` passa a usar `AlertDialog` por dentro (portal, foco, Esc); `ConfirmationDialog` e `AlertDialog` direto migram
- Arquivos: `src/components/ui/confirm-dialog.tsx` e `rg -l "ConfirmationDialog|AlertDialogContent" src --glob "*.tsx"`
- Aceite: `rg -l "ConfirmationDialog|AlertDialogContent" src --glob "*.tsx" --glob "!**/__tests__/**" --glob "!**/ui/**"` retorna 0 (hoje: 34 linhas)
- Impacto: A · Esforço: M · Risco: M
- Depende de: E064
- Status: [ ]

### E066 — Usar um só cartão de indicador

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Existem 38 implementações de cartão de indicador, com 8 definições chamadas `KpiCard`.
- Usuário percebe: Os números do topo têm o mesmo tamanho e a mesma ordem em toda tela.
- Evidência: `src/components/motion/StatCard.tsx:23`, `src/components/dashboard/SecondaryKPICards.tsx:39`, `src/pages/Financeiro.tsx:353`, `src/components/contabilidade/StatCard.tsx:5`, `src/pages/tributario/KpiCard.tsx:3`
- Mudança: `StatCard` ganha `compacto` e `tom`; os 35 cartões em uso migram para ele
- Arquivos: as definições listadas em AUDITORIA.md, "Componentes, ícones e layout", item 1.5
- Aceite: `rg -n "(function|const) (KpiCard|KPICard|KPI|Kpi|KpiBox|KpiChip|MiniKPICard|SummaryCard)\b" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 21 linhas)
- Impacto: M · Esforço: G · Risco: M
- Depende de: E015, E026, E048
- Status: [ ]

### E067 — Não desenhar a caixa de ações vazia

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: Em 34 rotas aparece um círculo solto ao lado do título.
- Usuário percebe: Some o círculo sem função no topo das páginas.
- Evidência: `src/components/layout/PageHeader.tsx:100`
- Mudança: a caixa só aparece quando há ação, filtro de empresa ou validador; sem fundo, borda nem sombra
- Arquivos: `src/components/layout/PageHeader.tsx`
- Aceite: Em `/metas`, não existe elemento vazio à direita do título
- Impacto: M · Esforço: P · Risco: B
- Depende de: E004
- Status: [ ]

### E068 — Compactar a barra de filtros padrão

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: A barra tem busca de 64 px, respiro de 32 e canto de 40: ocupa cerca de 220 px.
- Usuário percebe: A lista sobe e aparece mais cedo.
- Evidência: `src/components/shared/StandardFilterSection.tsx:27`, `src/components/shared/StandardFilterSection.tsx:43`, `src/components/shared/StandardFilterSection.tsx:48`, `src/components/shared/StandardFilterSection.tsx:51`
- Mudança: uma linha de 40 px: `SearchInput` + filtros + "Limpar", sem cartão, sem `bg-black/20`, quebrando no celular
- Arquivos: `src/components/shared/StandardFilterSection.tsx`
- Aceite: A 1366 px a barra mede 56 px ou menos em `/clientes`, `/fornecedores`, `/categorias`, `/contas-pagar` e `/contas-receber`
- Impacto: A · Esforço: M · Risco: B
- Depende de: E054, E056
- Status: [ ]

### E069 — Paginar todas as listas do mesmo jeito

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Dez listas não paginam: Aprovações chega a 130.517 px de altura com centenas de itens.
- Usuário percebe: Listas grandes abrem rápido e têm páginas numeradas.
- Evidência: `src/components/ui/table-pagination.tsx:34`, `src/components/bling/BlingShared.tsx:5`, `src/pages/Compras.tsx:225`, `src/pages/Usuarios.tsx:268`, `src/components/aprovacoes/AprovacoesPendentes.tsx:177`
- Mudança: `TablePagination` com 48 px de altura (hoje cerca de 88) e 25 por página nas 10 listas; `PaginationControls` migra
- Arquivos: `src/components/ui/table-pagination.tsx`, os 5 usos de `PaginationControls` e as telas de usuários, compras, contratos, categorias, centro de custos, NF-e recebidas, notas fiscais, boletos e aprovações
- Aceite: Com 300 registros, nenhuma dessas telas passa de 4.000 px a 1366
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

<a id="onda-5"></a>

## Onda 5 — Telas das tarefas frequentes

### E070 — Fazer as contas aparecerem ao abrir Contas a Pagar

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A 1ª conta está em y=1.166 e cada linha tem 185 px: nenhuma conta visível ao abrir.
- Usuário percebe: A pessoa abre e já vê as contas do dia.
- Evidência: `src/pages/ContasPagar/components/List.tsx:239`, `src/pages/ContasPagar/components/List.tsx:242`, `src/components/contas-pagar/ContasPagarTableRow.tsx:107`, `src/components/contas-pagar/ContasPagarTableRow.tsx:181`
- Mudança: linha de 185 → 48 px (`px-4 py-2`, valor `text-sm font-semibold` à direita, selos em uma linha); `min-w-[1200px]` → 960; indicadores em uma fileira de 96 px; datas rápidas e filtros na mesma linha
- Arquivos: `src/pages/ContasPagar/components/List.tsx`, `src/components/contas-pagar/ContasPagarTableRow.tsx`, `src/pages/ContasPagar.tsx`
- Aceite: A 1366×768 a 1ª conta começa até y=360 e há 8 ou mais linhas visíveis
- Impacto: A · Esforço: M · Risco: M
- Depende de: E004, E015, E045, E060, E068
- Status: [ ]

### E071 — Fazer os títulos aparecerem ao abrir Contas a Receber

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O 1º título está em y=1.296 e os indicadores de 36 px são cortados no celular.
- Usuário percebe: A pessoa abre e já vê quem deve.
- Evidência: `src/components/contas-receber/ContasReceberKPIs.tsx:151`, `src/pages/ContasReceberConteudoConteudo.tsx:144`, `src/components/contas-receber/row/ClienteCell.tsx:9`
- Mudança: indicadores em uma fileira de 96 px com número de 24; linha de 149 → 48 px; valor e atraso à direita com `tabular-nums`
- Arquivos: `src/components/contas-receber/ContasReceberKPIs.tsx`, `src/pages/ContasReceberConteudoConteudo.tsx`, `src/components/contas-receber/row/`
- Aceite: A 1366×768 o 1º título começa até y=360 e há 8 ou mais linhas visíveis; a 375 nenhum valor é cortado
- Impacto: A · Esforço: M · Risco: M
- Depende de: E004, E045, E050, E060, E066, E068
- Status: [ ]

### E072 — Trazer saldo e contas para o topo do Dashboard

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Saudação de 36 px, ícone de 64 e caixa de configuração inicial ocupam a primeira dobra.
- Usuário percebe: O saldo, o que vence e o que está atrasado são a primeira coisa na tela.
- Evidência: `src/components/dashboard/DashboardFiltersHeader.tsx:77`, `src/components/dashboard/DashboardFiltersHeader.tsx:81`, `src/components/dashboard/DashboardFiltersHeader.tsx:94`, `src/components/onboarding/OnboardingChecklist.tsx:246`
- Mudança: saudação → `text-display` em uma linha, sem ícone; checklist → faixa de 56 px com progresso e "Continuar"; botão Personalizar em uma linha
- Arquivos: `src/components/dashboard/DashboardFiltersHeader.tsx`, `src/components/onboarding/OnboardingChecklist.tsx`
- Aceite: A 1366×768 com cadastro incompleto, os 4 indicadores principais aparecem inteiros sem rolar
- Impacto: A · Esforço: M · Risco: B
- Depende de: E046, E048
- Status: [ ]

### E073 — Equilibrar as fileiras de cartões do Dashboard

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A página tem cerca de 18.000 px e fileiras com cartões de alturas muito diferentes.
- Usuário percebe: O painel fica mais curto e sem buracos entre os cartões.
- Evidência: `src/components/dashboard/DashboardExecutivoConteudo.tsx:44`, `src/components/dashboard/HeroKPICards.tsx:85`, `src/components/dashboard/TopClientesLeaderboard.tsx:74`
- Mudança: cartões da mesma fileira com `h-full`; listas internas limitadas a 5 itens com "Ver todos"; `p-8` e `mt-6` → `p-4` e `mt-3`; nome longo com reticências e dica
- Arquivos: `src/components/dashboard/DashboardExecutivoConteudo.tsx`, `src/components/dashboard/HeroKPICards.tsx`, `src/components/dashboard/TopClientesLeaderboard.tsx`
- Aceite: Cartões da mesma fileira têm a mesma altura e a página tem no máximo 9.000 px a 1366
- Impacto: M · Esforço: M · Risco: B
- Depende de: E059, E072
- Status: [ ]

### E074 — Mostrar a fila de pagamentos antes das configurações

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Para o administrador, três cartões de configuração empurram a fila para baixo.
- Usuário percebe: Quem aprova abre a tela e já vê o que espera por ele.
- Evidência: `src/pages/Aprovacoes.tsx:50`, `src/pages/Aprovacoes.tsx:53`, `src/pages/Aprovacoes.tsx:56`, `src/pages/Aprovacoes.tsx:64`
- Mudança: os 3 cartões ficam recolhidos em "Configuração da aprovação", no mesmo lugar; a fila ocupa 2/3 da largura e o histórico 1/3
- Arquivos: `src/pages/Aprovacoes.tsx`
- Aceite: A 1366×768 como administrador, o botão Aprovar do 1º pagamento aparece sem rolar
- Impacto: A · Esforço: M · Risco: B
- Depende de: E020, E059
- Status: [ ]

### E075 — Compactar os controles do Fluxo de Caixa

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título de 36 px e três fileiras de controles antes do primeiro número; dois seletores de período.
- Usuário percebe: O saldo projetado aparece ao abrir.
- Evidência: `src/components/fluxo-caixa/FluxoCaixaHeader.tsx:53`, `src/components/fluxo-caixa/FluxoCaixaHeader.tsx:59`, `src/pages/FluxoCaixa.tsx:90`, `src/components/fluxo-caixa/ProjecaoDiariaGrid.tsx:124`
- Mudança: período, cenário e exportar em uma linha de 40 px; o segundo período ganha rótulo "Período do gráfico" junto ao gráfico; valores da projeção sem corte
- Arquivos: `src/components/fluxo-caixa/FluxoCaixaHeader.tsx`, `src/pages/FluxoCaixa.tsx`, `src/components/fluxo-caixa/ProjecaoDiariaGrid.tsx`
- Aceite: A 1366×768 os 5 indicadores e o início do gráfico aparecem sem rolar
- Impacto: A · Esforço: M · Risco: B
- Depende de: E017, E043
- Status: [ ]

### E076 — Dar espaço à fila da Conciliação

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título em duas linhas, busca espremida ("Buscar tran") e controles repetidos empurram a fila.
- Usuário percebe: A pessoa vê o extrato pendente e o botão Conciliar logo ao abrir.
- Evidência: `src/pages/ConciliacaoPageHeader.tsx:47`, `src/components/conciliacao/ConciliacaoToolbar.tsx:66`, `src/pages/ConciliacaoPendentesConteudo.tsx:201`
- Mudança: título de 24 px em uma linha; busca com `min-w-[240px] flex-1`; os demais controles em "Mais filtros"
- Arquivos: `src/pages/ConciliacaoPageHeader.tsx`, `src/components/conciliacao/ConciliacaoToolbar.tsx`
- Aceite: A 1366×768 a 1ª transação pendente começa antes de y=420 e o texto da busca aparece inteiro
- Impacto: A · Esforço: M · Risco: B
- Depende de: E002, E043, E056
- Status: [ ]

### E077 — Reduzir o painel de abertura de Cobranças

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O título de 48 px fica em um painel com alvo decorativo de 96 px, cerca de 160 px sem função.
- Usuário percebe: Os maiores devedores sobem para a primeira dobra.
- Evidência: `src/pages/Cobrancas.tsx:149`, `src/pages/Cobrancas.tsx:152`, `src/pages/Cobrancas.tsx:155`, `src/pages/Cobrancas.tsx:179`
- Mudança: de painel `p-8 rounded-[2.5rem]` com ícone → cabeçalho padrão; abas de 56 → 40 px
- Arquivos: `src/pages/Cobrancas.tsx`
- Aceite: A 1366×768 os indicadores e as 3 primeiras linhas de devedores aparecem sem rolar
- Impacto: A · Esforço: M · Risco: B
- Depende de: E002, E045
- Status: [ ]

### E078 — Ajustar cabeçalho e linhas de Boletos

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título de 36 px, ações da linha fora do cartão no celular e indicadores com destaque desigual.
- Usuário percebe: Copiar a linha digitável fica à mão no celular.
- Evidência: `src/pages/BoletosHeader.tsx:101`, `src/pages/Boletos.tsx:137`
- Mudança: título padrão; indicadores no `StatCard`; no celular, ações da linha em uma fileira própria dentro do cartão
- Arquivos: `src/pages/BoletosHeader.tsx`, `src/pages/Boletos.tsx`
- Aceite: A 375 px todos os botões da linha ficam dentro do cartão; a 1366, 8 ou mais boletos visíveis
- Impacto: A · Esforço: M · Risco: B
- Depende de: E014, E043, E066
- Status: [ ]

### E079 — Fazer a lista aparecer ao abrir Clientes

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Cabeçalho, indicadores e filtros ocupam a dobra inteira; nenhum cliente visível.
- Usuário percebe: A pessoa acha o cliente sem rolar.
- Evidência: `src/pages/Clientes.tsx:218`, `src/pages/clientes/ClientesTableBody.tsx:135`
- Mudança: abas de visão, exportar e novo em uma linha; indicadores de 96 px; linha de 48 px; limite de crédito à direita
- Arquivos: `src/pages/Clientes.tsx`, `src/pages/clientes/ClientesTableBody.tsx`
- Aceite: A 1366×768 há 8 ou mais clientes visíveis
- Impacto: A · Esforço: M · Risco: B
- Depende de: E015, E045, E060, E068
- Status: [ ]

### E080 — Fazer a lista aparecer ao abrir Fornecedores

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Mesmo desperdício de Clientes: nenhum fornecedor visível na abertura.
- Usuário percebe: A pessoa acha o fornecedor sem rolar.
- Evidência: `src/pages/Fornecedores.tsx:210`, `src/pages/fornecedores/FornecedoresTableRow.tsx:96`
- Mudança: mesmas medidas de Clientes: ações em uma linha, indicadores de 96 px, linha de 48 px
- Arquivos: `src/pages/Fornecedores.tsx`, `src/pages/fornecedores/FornecedoresTableRow.tsx`
- Aceite: A 1366×768 há 8 ou mais fornecedores visíveis
- Impacto: A · Esforço: M · Risco: B
- Depende de: E015, E045, E060, E068
- Status: [ ]

### E081 — Alinhar valor e situação na lista de Notas Fiscais

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Cada nota é um cartão com valor sem alinhamento; o indicador encosta no ícone.
- Usuário percebe: Dá para comparar valores de notas de cima a baixo.
- Evidência: `src/pages/NotasFiscaisAbas.tsx:186`, `src/pages/NotasFiscaisAbas.tsx:212`, `src/pages/NotasFiscais.tsx:87`
- Mudança: linha de 48 px com colunas fixas: número e situação, parte, data, valor à direita com `tabular-nums`, ações
- Arquivos: `src/pages/NotasFiscaisAbas.tsx`, `src/pages/NotasFiscais.tsx`
- Aceite: A 1366 px os valores terminam na mesma coluna e há 8 ou mais notas visíveis
- Impacto: A · Esforço: M · Risco: B
- Depende de: E011, E066
- Status: [ ]

### E082 — Compactar a lista de Movimentações

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Linha de 87 px, 2 movimentos visíveis, descrição cortada em 300 px.
- Usuário percebe: Cabem muito mais entradas e saídas na tela.
- Evidência: `src/pages/Movimentacoes.tsx:109`, `src/pages/Movimentacoes.tsx:118`, `src/pages/Movimentacoes.tsx:143`
- Mudança: descrição com largura flexível, dica e origem na mesma linha; valor `font-mono` → fonte da interface com `tabular-nums`; linha de 48 px
- Arquivos: `src/pages/Movimentacoes.tsx`
- Aceite: A 1366×768 há 8 ou mais movimentos visíveis
- Impacto: A · Esforço: M · Risco: B
- Depende de: E060, E068
- Status: [ ]

### E083 — Dar destaque certo ao botão Resolver em Alertas

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: "Resolver" tem 70% de opacidade e parece desligado; a página termina em um vazio preto.
- Usuário percebe: A pessoa entende que pode resolver o alerta ali.
- Evidência: `src/pages/Alertas.tsx:290`, `src/pages/Alertas.tsx:172`
- Mudança: de `opacity-70` → botão com contorno, opaco; ícone do topo de 56 → 40 px; cartão de alerta de 72 px
- Arquivos: `src/pages/Alertas.tsx`
- Aceite: O botão Resolver tem opacidade 1 em repouso e 6 ou mais alertas aparecem a 1366×768
- Impacto: A · Esforço: M · Risco: B
- Depende de: E013, E043
- Status: [ ]

### E084 — Acertar os detalhes da tela de entrada

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: No computador nenhum texto visível é o título principal; "Esqueci minha senha" tem 20 px de altura e "Mostrar senha", 16.
- Usuário percebe: Entrar no sistema fica mais fácil, principalmente no celular.
- Evidência: `src/pages/Auth.tsx:109`, `src/pages/auth/CorporateOnboarding.tsx:201`, `src/components/auth/LoginForm.tsx:255`, `src/components/auth/LoginForm.tsx:105`
- Mudança: "Bem-vindo de volta" e "Acesso corporativo" viram h1 de 24 px, e o nome do sistema deixa de ser h1; botões de 48 e 56 → 44 px; links e "Mostrar senha" com 24 px de altura; "Email" → "E-mail"
- Arquivos: `src/pages/Auth.tsx`, `src/components/auth/AuthBackground.tsx`, `src/components/auth/LoginForm.tsx`, `src/pages/auth/CorporateOnboarding.tsx`
- Aceite: `/auth` e `/auth/corporate` têm um h1 visível e nenhum alvo abaixo de 24×24 px a 375 e 1366
- Impacto: M · Esforço: P · Risco: B
- Depende de: E016, E054
- Status: [ ]

### E085 — Mostrar os pedidos ao abrir Compras

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título de 60 px e filtros empurram a tabela para y=625: 1 pedido visível.
- Usuário percebe: A pessoa vê a situação dos pedidos sem rolar.
- Evidência: `src/pages/Compras.tsx:134`, `src/pages/Compras.tsx:147`, `src/pages/Compras.tsx:211`, `src/pages/Compras.tsx:225`
- Mudança: cabeçalho padrão; Novo Pedido e Filtros em uma linha; `<table>` crua → `Table`; valor à direita
- Arquivos: `src/pages/Compras.tsx`
- Aceite: A 1366×768 há 8 ou mais pedidos visíveis e nenhum botão quebra em duas linhas
- Impacto: A · Esforço: M · Risco: B
- Depende de: E043, E060, E066
- Status: [ ]

### E086 — Organizar o topo de Relatórios

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título de 36 px, dois botões "PDF Corporativo" iguais e 4º indicador invisível.
- Usuário percebe: Exportar fica claro: um botão só, com as opções dentro.
- Evidência: `src/pages/Relatorios.tsx:276`, `src/pages/Relatorios.tsx:287`, `src/components/relatorios/RelatoriosKpis.tsx:139`, `src/components/relatorios/RelatoriosFilters.tsx:113`
- Mudança: os dois PDF entram no menu Exportar com nomes distintos ("Resumo" e "Completo"); 4º indicador com o mesmo fundo dos outros; filtros em uma linha
- Arquivos: `src/pages/Relatorios.tsx`, `src/components/relatorios/RelatoriosKpis.tsx`, `src/components/relatorios/RelatoriosFilters.tsx`
- Aceite: Não há dois botões com o mesmo nome; os 4 indicadores aparecem sem rolar a 1366×768
- Impacto: A · Esforço: M · Risco: B
- Depende de: E007, E043, E066
- Status: [ ]

### E087 — Fazer o DRE começar na primeira dobra

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título de 96 px e controles somam cerca de 900 px antes da primeira linha (y=1.064).
- Usuário percebe: A pessoa abre e já lê o resultado do período.
- Evidência: `src/pages/Demonstrativos.tsx:153`, `src/components/demonstrativos/DREStatement.tsx:65`, `src/components/demonstrativos/DREStatement.tsx:172`, `src/components/demonstrativos/DREStatement.tsx:260`
- Mudança: cabeçalho padrão com filtros em uma linha; título interno de 48 → 18 px; linha de 73 → 40 px; total em negrito com linha acima
- Arquivos: `src/pages/Demonstrativos.tsx`, `src/components/demonstrativos/DREStatement.tsx`
- Aceite: A 1366×768 a 1ª linha do DRE começa antes de y=420 e o resultado líquido é o maior número da tela
- Impacto: A · Esforço: M · Risco: B
- Depende de: E006, E043, E060
- Status: [ ]

### E088 — Compactar a lista de Usuários

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Linha de 95 px: 2 pessoas visíveis em 24.
- Usuário percebe: Dá para conferir a equipe inteira com pouca rolagem.
- Evidência: `src/pages/Usuarios.tsx:161`, `src/pages/Usuarios.tsx:268`, `src/pages/Usuarios.tsx:320`
- Mudança: linha de 48 px, avatar de 32, seletor de perfil `sm`, e-mail com reticências e dica
- Arquivos: `src/pages/Usuarios.tsx`
- Aceite: A 1366×768 há 8 ou mais usuários visíveis
- Impacto: M · Esforço: P · Risco: B
- Depende de: E060, E069
- Status: [ ]

### E089 — Trazer a trilha de auditoria para a primeira dobra

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Indicadores e filtros em blocos separados deixam o 1º registro em y=736.
- Usuário percebe: O registro procurado aparece sem rolar.
- Evidência: `src/pages/AuditLogsFiltros.tsx:108`, `src/components/audit/AuditLogTable.tsx:93`, `src/components/audit/AuditLogTable.tsx:191`
- Mudança: indicadores de 96 px em uma fileira; filtros em uma linha; linha de 48 px com detalhe em dica
- Arquivos: `src/pages/AuditLogsFiltros.tsx`, `src/components/audit/AuditLogTable.tsx`
- Aceite: A 1366×768 o 1º registro começa até y=360 e há 8 ou mais visíveis
- Impacto: M · Esforço: M · Risco: B
- Depende de: E043, E060
- Status: [ ]

### E090 — Dar o destaque certo em Integrações

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O botão mais forte da tela, "Nova Integração", está sempre desligado.
- Usuário percebe: O olho vai para o que está conectado ou fora do ar.
- Evidência: `src/pages/Integracoes.tsx:152`, `src/pages/Integracoes.tsx:189`
- Mudança: botão desligado de primário → texto de apoio "Novos conectores: em breve"; cartões de conector com situação no topo e a mesma altura
- Arquivos: `src/pages/Integracoes.tsx`
- Aceite: Nenhum botão primário desligado em `/integracoes`; cartões da fileira com a mesma altura
- Impacto: M · Esforço: P · Risco: B
- Depende de: E043, E059
- Status: [ ]

### E091 — Ocupar bem a tela de leitura de comprovante

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Um cartão de envio pequeno e 64% da primeira dobra vazia.
- Usuário percebe: A área de enviar a foto fica grande e no centro.
- Evidência: `src/pages/ComprovanteOCR.tsx:5`, `src/components/comprovantes/ComprovanteOCR.tsx:226`
- Mudança: cartão centralizado de `max-w-3xl`, área de envio de 240 px, dicas de foto ao lado do botão, lista dos últimos lidos abaixo quando houver
- Arquivos: `src/pages/ComprovanteOCR.tsx`, `src/components/comprovantes/ComprovanteOCR.tsx`
- Aceite: A 1366 e 1920 px o cartão fica centralizado com 768 px
- Impacto: M · Esforço: P · Risco: B
- Depende de: E028
- Status: [ ]

<a id="onda-6"></a>

## Onda 6 — Demais telas

### E092 — Organizar a abertura da Contabilidade

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: 14 abas em duas linhas, com nomes que se encostam, e cartões de atalho com ícone de 64 px.
- Usuário percebe: As abas ficam em uma linha e os atalhos cabem na tela.
- Evidência: `src/pages/Contabilidade.tsx:139`, `src/pages/Contabilidade.tsx:200`, `src/pages/ContabilidadeHome.tsx:34`
- Mudança: abas com `whitespace-nowrap` na barra rolável; atalhos de 3 colunas com 96 px de altura e ícone de 40
- Arquivos: `src/pages/Contabilidade.tsx`, `src/pages/ContabilidadeHome.tsx`
- Aceite: A 1366×768 os atalhos aparecem inteiros sem rolar
- Impacto: M · Esforço: M · Risco: B
- Depende de: E003, E043
- Status: [ ]

### E093 — Alinhar os cartões de Configurações

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Cartões de atalho com alturas e textos desiguais e abas soltas embaixo.
- Usuário percebe: A pessoa acha a configuração sem procurar em dois lugares.
- Evidência: `src/pages/Configuracoes.tsx:114`, `src/pages/Configuracoes.parts.tsx:45`
- Mudança: 4 atalhos em uma fileira de 72 px com texto de uma linha; conteúdo da aba começa logo abaixo
- Arquivos: `src/pages/Configuracoes.tsx`, `src/pages/Configuracoes.parts.tsx`
- Aceite: A 1366 px os 4 atalhos têm a mesma altura e nenhum texto é cortado
- Impacto: M · Esforço: P · Risco: B
- Depende de: E005, E043
- Status: [ ]

### E094 — Limpar o cabeçalho do BI

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: O CNPJ aparece espremido em duas linhas ao lado do título e um seletor "BI Futurista" ocupa o topo.
- Usuário percebe: O título e os filtros ficam em uma linha limpa.
- Evidência: `src/pages/BIFuturistaConteudo.tsx:111`, `src/pages/BIFuturistaConteudo.tsx:120`, `src/components/bi/FuturisticDashboard.tsx:83`
- Mudança: CNPJ vira subtítulo formatado; o seletor vira item de "Mais ações" com nome "Visual escuro do painel"; valores sem corte
- Arquivos: `src/pages/BIFuturistaConteudo.tsx`, `src/components/bi/FuturisticDashboard.tsx`
- Aceite: A 1366 px título, filtros e exportar ocupam no máximo 2 linhas e nenhum valor é cortado
- Impacto: M · Esforço: P · Risco: B
- Depende de: E043, E066
- Status: [ ]

### E095 — Unir os indicadores do painel por empresa

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Seis indicadores em duas grades diferentes (4 e 2) e título de 36 px.
- Usuário percebe: Os seis números ficam comparáveis em uma fileira.
- Evidência: `src/pages/DashboardEmpresa.tsx:291`, `src/pages/DashboardEmpresa.tsx:329`, `src/components/dashboard-empresa/EmpresaKpis.tsx:93`
- Mudança: grade única `grid-cols-2 lg:grid-cols-6`; cabeçalho padrão; ícone de 56 → 40 px
- Arquivos: `src/pages/DashboardEmpresa.tsx`, `src/components/dashboard-empresa/EmpresaKpis.tsx`
- Aceite: A 1366 px os 6 indicadores ficam em uma fileira com a mesma altura
- Impacto: M · Esforço: P · Risco: B
- Depende de: E015, E043
- Status: [ ]

### E096 — Compactar o topo do painel de recebíveis

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Cartão de filtros alto, 6 indicadores e a barra de risco vêm antes dos gráficos.
- Usuário percebe: A inadimplência por faixa aparece na primeira dobra.
- Evidência: `src/pages/DashboardReceber.tsx:281`, `src/components/dashboard-receber/ReceberKpis.tsx:167`
- Mudança: filtros em uma linha sem cartão; indicadores de 96 px; barra de risco de 56 px
- Arquivos: `src/pages/DashboardReceber.tsx`, `src/components/dashboard-receber/ReceberKpis.tsx`
- Aceite: A 1366×768 o topo do gráfico por faixa aparece sem rolar
- Impacto: M · Esforço: P · Risco: B
- Depende de: E015, E043
- Status: [ ]

### E097 — Equilibrar os gráficos de Centro de Custos

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Eixo com códigos em vez de nomes e legenda longa que sai do cartão.
- Usuário percebe: Dá para saber qual centro passou do orçamento.
- Evidência: `src/pages/CentroCustosArvore.tsx:150`, `src/components/centros-custo/CentroCustoTree.tsx:130`
- Mudança: barras com nome (reticências e dica), 8 maiores + "Outros", legenda ao lado; cartões da fileira com a mesma altura
- Arquivos: `src/pages/CentroCustosArvore.tsx` e os gráficos de `src/components/centros-custo/`
- Aceite: A 1366 px, legenda e eixo ficam dentro do cartão com 24 centros
- Impacto: M · Esforço: M · Risco: B
- Depende de: E009, E043
- Status: [ ]

### E098 — Hierarquizar as ações de Contas Bancárias

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Cinco botões do mesmo peso em duas linhas no topo.
- Usuário percebe: Nova conta e importar extrato se destacam; o resto fica no menu.
- Evidência: `src/pages/ContasBancarias.tsx:209`, `src/components/contas-bancarias/NovaContaDialog.tsx:97`
- Mudança: um primário (Nova conta), um secundário (Importar extrato) e "Mais ações" com regras, transferência e ocultar saldos; cartões de conta de 160 px
- Arquivos: `src/pages/ContasBancarias.tsx`
- Aceite: A 1366 px as ações cabem em uma linha e há exatamente 1 botão primário
- Impacto: M · Esforço: P · Risco: B
- Depende de: E009, E043
- Status: [ ]

### E099 — Reduzir o cartão de nota em Metas

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Um número e uma barra ocupam um cartão de 1.000 px de largura e a primeira dobra.
- Usuário percebe: As metas aparecem sem rolar.
- Evidência: `src/components/dashboard/MetasFinanceirasPanel.tsx:86`, `src/components/dashboard/MetasFinanceirasPanel.tsx:93`
- Mudança: de cartão largo → indicador de 96 px na mesma fileira dos demais; número de 36 → 24 px
- Arquivos: `src/components/dashboard/MetasFinanceirasPanel.tsx`
- Aceite: A 1366×768 a 1ª meta aparece inteira sem rolar
- Impacto: M · Esforço: P · Risco: B
- Depende de: E066, E067
- Status: [ ]

### E100 — Alinhar indicadores e lista de Orçamentos

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: O seletor de mês sai cortado e 4 indicadores de cores fortes competem entre si.
- Usuário percebe: O que já passou do orçamento é o que chama atenção.
- Evidência: `src/pages/Orcamentos.tsx:125`, `src/pages/Orcamentos.tsx:293`, `src/pages/Orcamentos.tsx:147`
- Mudança: mês com `w-44`; indicadores neutros, cor só no valor acima do orçado; `grid-cols-3` → `grid-cols-1 sm:grid-cols-3`
- Arquivos: `src/pages/Orcamentos.tsx`
- Aceite: O mês aparece inteiro a 1366 e 375 px; só orçamento estourado usa vermelho
- Impacto: M · Esforço: P · Risco: B
- Depende de: E037, E066
- Status: [ ]

### E101 — Subir o simulador de antecipação

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Título de 72 px e subtítulo ocupam metade da tela antes do simulador.
- Usuário percebe: A pessoa simula sem rolar.
- Evidência: `src/pages/SimuladorAntecipacao.tsx:42`, `src/components/simuladores/SimuladorAntecipacao.tsx:199`
- Mudança: cabeçalho padrão; cartão do simulador com título de 16 px; botão "Selecionar todos (24)" em uma linha
- Arquivos: `src/pages/SimuladorAntecipacao.tsx`, `src/components/simuladores/SimuladorAntecipacao.tsx`
- Aceite: A 1366×768 data, lista de títulos e resultado aparecem sem rolar
- Impacto: M · Esforço: P · Risco: B
- Depende de: E043
- Status: [ ]

### E102 — Centralizar o formulário de Meu Perfil

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Formulário de 672 px preso à esquerda com 414 px vazios ao lado.
- Usuário percebe: A tela fica equilibrada em qualquer monitor.
- Evidência: `src/pages/MeuPerfil.tsx:106`
- Mudança: de `max-w-2xl` à esquerda → `max-w-3xl mx-auto`, com dados e segurança em cartões seguidos
- Arquivos: `src/pages/MeuPerfil.tsx`
- Aceite: A 1366 e 1920 px as margens esquerda e direita diferem em no máximo 8 px
- Impacto: M · Esforço: P · Risco: B
- Depende de: E028
- Status: [ ]

### E103 — Ocupar bem a tela de Assinatura Digital

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Cartão pequeno, título repetido e metade da primeira dobra vazia.
- Usuário percebe: Os documentos enviados e o botão de enviar ficam no centro.
- Evidência: `src/pages/AssinaturaDigital.tsx:7`, `src/components/documentos/AssinaturaDigital.tsx:43`
- Mudança: retirar o título repetido no cartão; largura `max-w-3xl` centralizada quando não há documento; tabela em largura total quando há
- Arquivos: `src/pages/AssinaturaDigital.tsx`, `src/components/documentos/AssinaturaDigital.tsx`
- Aceite: O nome da tela aparece uma vez; sem documento, o cartão fica centralizado
- Impacto: M · Esforço: P · Risco: B
- Depende de: E028
- Status: [ ]

### E104 — Equilibrar as fileiras do painel tributário

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Cartões curtos ao lado de longos deixam colunas inteiras vazias; o título quebra em 4 linhas.
- Usuário percebe: O painel fiscal fica menor e sem buracos.
- Evidência: `src/pages/tributario/DashboardTributario.tsx:105`, `src/components/tributario/dashboard/OportunidadesElisaoWidget.tsx:17`, `src/components/tributario/dashboard/PrevisaoTributariaIA.tsx:34`, `src/components/tributario/dashboard/CalculadoraWidget.tsx:56`
- Mudança: título "Painel tributário"; pares por altura parecida com `h-full`; listas de até 5 itens; calculadora com `grid-cols-1 sm:grid-cols-3`
- Arquivos: `src/pages/tributario/DashboardTributario.tsx`, `src/components/tributario/dashboard/`
- Aceite: A 1366 px, cartões da mesma fileira têm a mesma altura e nenhum tem mais de 80 px vazios no fim
- Impacto: M · Esforço: M · Risco: B
- Depende de: E045, E059
- Status: [ ]

### E105 — Subir a tabela de obrigações fiscais

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Parâmetros, nota, histórico e gráficos deixam a tabela de 91 linhas em y=2.326.
- Usuário percebe: O próximo prazo aparece logo ao abrir.
- Evidência: `src/pages/tributario/ObrigacoesAcessorias.tsx:232`, `src/pages/tributario/ObrigacoesAcessorias.tsx:253`, `src/pages/tributario/ObrigacoesAcessorias.tsx:330`
- Mudança: indicadores de 96 px; parâmetros em uma linha; nota e histórico em um cartão recolhido, no mesmo lugar
- Arquivos: `src/pages/tributario/ObrigacoesAcessorias.tsx`
- Aceite: A 1366×768 as 3 primeiras obrigações aparecem sem rolar
- Impacto: M · Esforço: M · Risco: B
- Depende de: E045, E060
- Status: [ ]

### E106 — Centralizar o conteúdo das telas de um bloco só

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Histórico financeiro tem 76% da primeira dobra vazia e o assistente tributário, 63%.
- Usuário percebe: Telas curtas parecem completas, não quebradas.
- Evidência: `src/pages/tributario/HistoricoFinanceiro.tsx:25`, `src/pages/tributario/OnboardingTributario.tsx:206`, `src/pages/tributario/OnboardingTributario.tsx:245`
- Mudança: conteúdo em `max-w-3xl mx-auto`; sem empresa escolhida, `EmptyState` com o seletor dentro
- Arquivos: `src/pages/tributario/HistoricoFinanceiro.tsx`, `src/pages/tributario/OnboardingTributario.tsx`
- Aceite: A 1366 e 1920 px o bloco fica centralizado e, sem empresa, o seletor aparece no centro
- Impacto: M · Esforço: P · Risco: B
- Depende de: E028
- Status: [ ]

### E107 — Subir as cobranças do Asaas

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Indicadores, cartões vazios e metas deixam a 1ª cobrança em y=1.134.
- Usuário percebe: A pessoa vê as cobranças recentes sem rolar.
- Evidência: `src/pages/Asaas.parts.tsx:61`, `src/components/asaas/AsaasEstatisticasCards.tsx:112`, `src/components/asaas/tabs/CobrancasTabConteudo.tsx:80`
- Mudança: uma fileira de indicadores; estatísticas sem dado não ocupam lugar; linha de 107 → 48 px
- Arquivos: `src/pages/Asaas.parts.tsx`, `src/components/asaas/AsaasEstatisticasCards.tsx`, `src/components/asaas/tabs/CobrancasTabConteudo.tsx`
- Aceite: A 1366×768 há 4 ou mais cobranças visíveis e nenhum cartão em branco
- Impacto: M · Esforço: M · Risco: B
- Depende de: E060, E066
- Status: [ ]

### E108 — Compactar a lista de NF-e recebidas

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Linha de 157 px com chave quebrada em três linhas: 1 nota visível.
- Usuário percebe: Cabem várias notas na tela e a chave se copia com um clique.
- Evidência: `src/pages/tributario/NfeRecebidas.tsx:222`, `src/pages/tributario/NfeRecebidas.tsx:121`
- Mudança: emitente em uma linha + CNPJ de apoio; chave com reticências no meio e copiar; linha de 48 px
- Arquivos: `src/pages/tributario/NfeRecebidas.tsx`
- Aceite: A 1366×768 há 8 ou mais notas visíveis
- Impacto: M · Esforço: P · Risco: B
- Depende de: E060
- Status: [ ]

<a id="onda-7"></a>

## Onda 7 — Estados e retorno

### E109 — Avisar quando uma busca de dados falha

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: 246 de 351 consultas não mostram falha; o cliente de dados só avisa erro de gravação.
- Usuário percebe: Se a conexão cair, o sistema avisa em vez de mostrar zero.
- Evidência: `src/lib/queryClient.ts:93`, `src/lib/queryClient.ts:67`
- Mudança: criar `QueryCache({ onError })` com um aviso único por consulta e "Tentar novamente"; `meta.silenciarErroGlobal` onde a tela já trata
- Arquivos: `src/lib/queryClient.ts`
- Aceite: Com a rede bloqueada em `/bi`, aparece um aviso de falha em português, sem repetição
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E110 — Trocar "nenhum cadastrado" por erro nas listas

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Clientes, Fornecedores e Contas a Receber dizem que não há registros quando a busca falha.
- Usuário percebe: Ninguém acha que os dados sumiram por causa da internet.
- Evidência: `src/pages/Clientes.tsx:89`, `src/pages/Fornecedores.tsx:86`, `src/hooks/useContasReceberLogic.ts:91`, `src/components/contas-receber/ContaReceberDetailDrawer.tsx:105`, `src/pages/Movimentacoes.tsx:158`, `src/pages/AuditLogs.tsx:38`
- Mudança: ler `isError` e mostrar `QueryErrorState` com "Tentar novamente", como em Contas a Pagar
- Arquivos: os 6 arquivos da evidência
- Aceite: Com a resposta simulada em erro 500, as 5 telas mostram "Tentar novamente" e nunca "Nenhum"
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E111 — Marcar em vermelho o campo com erro

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: O formulário marca `aria-invalid`, mas nenhum estilo reage: só o texto fica vermelho.
- Usuário percebe: A pessoa vê na hora qual campo corrigir.
- Evidência: `src/components/ui/form.tsx:110`, `src/components/ui/input.tsx:43`, `src/components/ui/select.tsx:20`
- Mudança: `aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive` em campo, texto longo e lista
- Arquivos: `src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/select.tsx`
- Aceite: Ao salvar "Nova conta a pagar" vazio, os campos obrigatórios ficam com borda vermelha
- Impacto: A · Esforço: P · Risco: B
- Depende de: E054
- Status: [ ]

### E112 — Dizer qual item será excluído

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: 16 confirmações não citam o item e uma usa "Cancelar" para confirmar o cancelamento.
- Usuário percebe: A pessoa confere o nome e o valor antes de confirmar.
- Evidência: `src/components/bling/BlingNFeTab.tsx:223`, `src/components/asaas/AssinaturasListPanel.tsx:191`, `src/components/asaas/ClientesAsaasDialog.tsx:193`, `src/pages/ContasPagar.tsx:301`, `src/pages/ContasReceberConteudo.tsx:217`, `src/pages/ContasBancarias.tsx:315`
- Mudança: título "Excluir <item>?", efeito em uma frase e botão com o verbo completo ("Cancelar NF-e" / "Voltar")
- Arquivos: as linhas de AUDITORIA.md, "Estados e retorno", itens 4.2 e 4.3
- Aceite: Toda confirmação listada mostra nome ou número com descrição, e nenhum par de botões repete o verbo
- Impacto: M · Esforço: P · Risco: B
- Depende de: E001
- Status: [ ]

### E113 — Confirmar as 12 ações que terminam em silêncio

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Ligar regra de pagamento, de contabilização e de conciliação não dá retorno, entre outras 9.
- Usuário percebe: A pessoa sabe que a mudança foi gravada.
- Evidência: `src/hooks/financial/useRegrasRoteamento.ts:119`, `src/components/contabilidade/contabilizacao-automatica/useContabilizacaoMutations.ts:110`, `src/components/conciliacao/RegrasConciliacaoPanel.tsx:68`, `src/hooks/useAprovacoes.ts:368`
- Mudança: aviso curto com o nome do item ("Regra Fornecedores ligada")
- Arquivos: os 12 arquivos de AUDITORIA.md, "Estados e retorno", item 3
- Aceite: Cada uma das 12 ações mostra um aviso de sucesso
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E114 — Não mostrar zero quando o painel não carregou

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Oito painéis calculam totais sobre lista vazia durante a carga e no erro.
- Usuário percebe: Um saldo zerado passa a significar zero de verdade.
- Evidência: `src/pages/DashboardReceber.tsx:75`, `src/pages/BI.tsx:37`, `src/components/tesouraria/ConsolidacaoMultiCNPJ.tsx:43`, `src/components/demonstrativos/FluxoCaixaContabil.tsx:13`, `src/components/conciliacao/ConciliacaoDashboard.tsx:25`, `src/components/vendedores/VendedorDashboard.tsx:11`, `src/pages/Relatorios.tsx:114`, `src/pages/admin/AdminBarramento.tsx:47`
- Mudança: carregando → `Skeleton`; erro → "—" no número e `QueryErrorState` no bloco
- Arquivos: os 8 arquivos da evidência
- Aceite: Com erro 500 simulado, nenhum indicador dessas telas mostra "R$ 0,00" nem "0%"
- Impacto: A · Esforço: M · Risco: B
- Depende de: E110
- Status: [ ]

### E115 — Pedir confirmação nas ações de dinheiro e fiscais

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: 16 ações com efeito financeiro acontecem com um clique, entre elas cancelar NF-e e boleto.
- Usuário percebe: Ninguém cancela uma nota ou boleto sem querer.
- Evidência: `src/components/nfe/BlingNFePanel.tsx:394`, `src/pages/Boletos.tsx:303`, `src/components/bling/BlingNFeTab.tsx:186`, `src/components/bling/BlingPedidosPanel.tsx:180`, `src/pages/ConciliacaoPendentesConteudo.tsx:253`, `src/components/cobranca/NegativacoesProtestosPanel.tsx:244`
- Mudança: `ConfirmDialog` com número, parte e valor, dizendo o efeito ("O boleto 123 de R$ 450,00 deixa de poder ser pago")
- Arquivos: as 16 linhas de AUDITORIA.md, "Estados e retorno", item 4.1, tabela Dinheiro e fiscal
- Aceite: Nenhuma das 16 ações chama o servidor antes de confirmar (teste de interface por ação)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E001
- Status: [ ]

### E116 — Pedir confirmação ao revogar acessos

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: 8 ações de acesso são imediatas: revogar chave, token, alçada, sessão e convite.
- Usuário percebe: Um clique errado não derruba uma integração nem o acesso de alguém.
- Evidência: `src/pages/admin/ApiManagement.tsx:181`, `src/components/admin/sso/ScimTokensTab.tsx:198`, `src/pages/admin/AlcadaPagamentoAdmin.tsx:142`, `src/components/clientes/PortalClientePanel.tsx:108`, `src/components/auth/MFASettings.tsx:306`, `src/pages/organizacoes/Organizacoes.parts.tsx:222`
- Mudança: `ConfirmDialog` com o nome da pessoa, chave ou aparelho
- Arquivos: as 8 linhas de AUDITORIA.md, item 4.1, tabela Acesso e segurança
- Aceite: Nenhuma das 8 ações chama o servidor antes de confirmar
- Impacto: A · Esforço: M · Risco: B
- Depende de: E001
- Status: [ ]

### E117 — Trocar o erro técnico por orientação

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: 312 de 750 avisos mostram a mensagem do servidor; só 35 dizem o que fazer.
- Usuário percebe: A pessoa entende o que não deu certo e como resolver.
- Evidência: `src/hooks/financial/useContasPagar.ts:253`, `src/components/contas-pagar/RegistrarPagamentoDialog.tsx:211`, `src/hooks/useBoletos.ts:238`, `src/components/contas-receber/BaixaAutomaticaDialog.tsx:404`, `src/hooks/bling/usePedidos.ts:30`
- Mudança: criar `mensagemDeErro(erro, contexto)` em `src/lib/`; o técnico vai para o registro; aplicar primeiro às 20 piores de AUDITORIA.md
- Arquivos: as 20 linhas de "Mensagens de erro" e `rg -l "toast.error\(.*\.message" src`
- Aceite: `rg -n "(toast\.error|notify\.err)\([^)]*\.message" src --glob "*.ts*" --glob "!**/__tests__/**"` retorna 0 (hoje: 270 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E118 — Pedir confirmação ao excluir cadastros

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: 12 exclusões de cadastro e configuração são imediatas.
- Usuário percebe: Contrato, vendedor e meta não somem por engano.
- Evidência: `src/components/contratos/GestaoContratos.tsx:249`, `src/pages/Orcamentos.tsx:281`, `src/pages/Vendedores.tsx:270`, `src/components/dashboard/MetasFinanceirasPanel.tsx:292`, `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:350`
- Mudança: `ConfirmDialog` citando o nome do item
- Arquivos: as 12 linhas de AUDITORIA.md, item 4.1, tabela Cadastros e configuração
- Aceite: Nenhuma das 12 ações chama o servidor antes de confirmar
- Impacto: M · Esforço: M · Risco: B
- Depende de: E001
- Status: [ ]

### E119 — Orientar o próximo passo nas listas vazias

- Onda: 7 Estados e retorno
- Tipo: Ajuste
- Problema: 263 de 428 vazios só dizem "Nenhum…"; 30 de 35 `EmptyState` não têm botão.
- Usuário percebe: Quem começa sabe o que fazer em seguida.
- Evidência: `src/pages/Clientes.tsx:330`, `src/components/ui/empty-state.tsx:125`, `src/pages/tributario/NfeRecebidas.tsx:248`, `src/components/contratos/GestaoContratos.tsx:213`
- Mudança: texto solto → `EmptyState` com título, uma frase e botão do primeiro passo; com filtro ativo, "Limpar filtros"
- Arquivos: telas do Anexo B de AUDITORIA.md, começando pelas de peso 1 e 2
- Aceite: Com a base vazia, toda lista de peso 1 e 2 mostra um botão ou link no bloco vazio
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E120 — Mostrar o carregamento de um jeito só

- Onda: 7 Estados e retorno
- Tipo: Padronização
- Problema: Há 11 formas de carregando: esqueleto, giro, pulso e texto.
- Usuário percebe: A tela não muda de forma quando os dados chegam.
- Evidência: `src/components/bling/BlingShared.tsx:47`, `src/components/ui/loading-skeleton.tsx:21`, `src/components/dashboard/DashboardSkeleton.tsx:56`, `src/pages/tributario/NfeRecebidas.tsx:238`
- Mudança: lista e cartão → `Skeleton` com a altura real da linha; ação → `loading` do botão; "Carregando…" solto e giro no meio da tabela saem
- Arquivos: `rg -l "Carregando" src --glob "*.tsx"` e as tabelas com `Loader2` em célula
- Aceite: `rg -nU "<TableCell[^>]*>\s*<Loader2" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 4 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E053, E060
- Status: [ ]

<a id="onda-8"></a>

## Onda 8 — Navegação e acessibilidade

### E121 — Tornar legível a barra inferior do celular

- Onda: 8 Navegação e acessibilidade
- Tipo: Ajuste
- Problema: O item inativo é apagado duas vezes (60% e 60%), em letra de 10 px maiúscula.
- Usuário percebe: Os atalhos do celular se leem ao sol.
- Evidência: `src/components/layout/sidebar/MobileBottomNav.tsx:22`, `src/components/layout/sidebar/MobileBottomNav.tsx:50`, `src/components/layout/sidebar/MobileBottomNav.tsx:79`
- Mudança: inativo em `muted-foreground` inteiro, `text-xs` em frase; altura de 80 → 64 px; fundo opaco
- Arquivos: `src/components/layout/sidebar/MobileBottomNav.tsx`
- Aceite: `rg -n "/60|opacity-60|text-\[10px\]" src/components/layout/sidebar/MobileBottomNav.tsx` retorna 0 (hoje: 6 linhas)
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E122 — Mostrar o foco nos filtros de Pagar e Receber

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 9 filtros das duas telas mais usadas não mostram onde está o teclado nem têm nome.
- Usuário percebe: Quem usa o teclado enxerga onde está.
- Evidência: `src/components/contas-pagar/ContasPagarFilters.tsx:76`, `src/components/contas-pagar/ContasPagarFilters.tsx:93`, `src/components/contas-receber/ContasReceberFilters.tsx:73`, `src/components/contas-receber/ContasReceberFilters.tsx:91`
- Mudança: de `border-none bg-transparent focus:ring-0` → `SelectTrigger` padrão `sm` com `aria-label`
- Arquivos: `src/components/contas-pagar/ContasPagarFilters.tsx`, `src/components/contas-receber/ContasReceberFilters.tsx`
- Aceite: `rg -n "focus:ring-0" src/components/contas-pagar/ContasPagarFilters.tsx src/components/contas-receber/ContasReceberFilters.tsx` retorna 0 (hoje: 9 linhas)
- Impacto: A · Esforço: P · Risco: B
- Depende de: E054, E068
- Status: [ ]

### E123 — Mostrar sempre as ações da linha

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Em Contas a Receber, Clientes e Fornecedores as ações só aparecem ao passar o mouse.
- Usuário percebe: O botão de registrar recebimento está sempre à vista, inclusive no toque.
- Evidência: `src/components/contas-receber/row/AcoesCell.tsx:63`, `src/pages/clientes/ClientesTableBody.tsx:135`, `src/pages/fornecedores/FornecedoresTableRow.tsx:96`, `src/pages/admin/AlcadaPagamentoAdmin.tsx:146`
- Mudança: de `opacity-0 group-hover:opacity-100` e `text-foreground/20` → visíveis; principal como botão `xs` com texto, demais no menu "⋯"
- Arquivos: os 4 arquivos da evidência
- Aceite: `rg -n "opacity-0 group-hover|text-foreground/20" src/components/contas-receber/row/AcoesCell.tsx src/pages/clientes/ClientesTableBody.tsx src/pages/fornecedores/FornecedoresTableRow.tsx src/pages/admin/AlcadaPagamentoAdmin.tsx` retorna 0 (hoje: 8 linhas)
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E124 — Deixar um só botão Voltar por tela

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: No celular toda tela interna tem dois botões Voltar; cinco têm três.
- Usuário percebe: Não há dúvida de qual botão volta.
- Evidência: `src/components/layout/MobileHeader.tsx:18`, `src/components/navigation/ContextualBreadcrumbs.tsx:160`, `src/pages/configuracoes/MinhasPreferencias.tsx:155`, `src/pages/configuracoes/FiltrosSalvos.tsx:88`, `src/pages/admin/SharedFiltersAdmin.tsx:109`, `src/pages/admin/AnomaliaDetalhe.tsx:61`, `src/pages/PagamentosRecorrentes.tsx:31`
- Mudança: no celular fica o do cabeçalho; no computador, o do caminho; os 5 das páginas saem e o do detalhe de anomalia passa seu destino ao do caminho
- Arquivos: os 7 arquivos da evidência
- Aceite: Em cada rota, há exatamente 1 controle visível com nome "Voltar", a 375 e a 1366 px
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E125 — Corrigir o caminho no topo do celular

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Telas sem ícone cadastrado mostram "> > >"; os links têm 20 px de altura.
- Usuário percebe: A pessoa sabe onde está e toca no nível certo.
- Evidência: `src/components/navigation/ContextualBreadcrumbs.tsx:179`, `src/components/navigation/routeIcons.ts:30`
- Mudança: no celular mostrar "‹ nome do nível acima"; links com 32 px (44 no toque); seta de pagar para cima e de receber para baixo, como no menu
- Arquivos: `src/components/navigation/ContextualBreadcrumbs.tsx`, `src/components/navigation/routeIcons.ts`
- Aceite: A 375 px em `/asaas`, `/bitrix24` e `/admin/compliance` o caminho tem texto, e nenhum link mede menos de 32 px
- Impacto: M · Esforço: P · Risco: B
- Depende de: E124
- Status: [ ]

### E126 — Acalmar o menu lateral

- Onda: 8 Navegação e acessibilidade
- Tipo: Ajuste
- Problema: 34 dos 124 itens têm ponto pulsante e `/dashboard` não marca item ativo.
- Usuário percebe: O destaque volta a significar algo e a pessoa sabe onde está.
- Evidência: `src/components/layout/sidebar/sidebarNavGroupsData.ts:57`, `src/components/layout/sidebar/sidebarFiscalNavGroup.ts:42`, `src/components/layout/sidebar/SidebarNavGroups.tsx:238`, `src/components/layout/sidebar/SidebarNavGroups.tsx:109`
- Mudança: remover `highlight` dos itens sem contador; contador em `text-xs`; `/dashboard` marca o item Dashboard; item de 13 → 14 px
- Arquivos: `src/components/layout/sidebar/`
- Aceite: `rg -n "highlight: true" src/components/layout/sidebar --glob "*.ts"` retorna 0 (hoje: 34 linhas) e em `/dashboard` há 1 item com `aria-current`
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E127 — Guardar a aba aberta no endereço

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 36 de 44 conjuntos de abas não vão para o endereço; atualizar a página volta à primeira.
- Usuário percebe: Atualizar ou compartilhar o link abre na mesma aba.
- Evidência: `src/pages/Conciliacao.tsx:195`, `src/pages/Bling.tsx:125`, `src/pages/NotasFiscaisAbas.tsx:104`, `src/pages/Cobrancas.tsx:168`, `src/pages/tributario/OportunidadesElisao.tsx:134`, `src/pages/AdminSystemHealth.tsx:153`, `src/pages/admin/SSOAdmin.tsx:55`, `src/pages/Bitrix24.tsx:178`
- Mudança: de `defaultValue` ou estado local → `useUrlTab`
- Arquivos: os 8 arquivos da evidência
- Aceite: Trocar de aba muda o endereço e recarregar mantém a aba nas 8 telas
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E128 — Dar nome aos botões que só têm ícone

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 52 botões não dizem o que fazem, entre eles excluir provedor, revogar token e transmitir apuração.
- Usuário percebe: Passar o mouse mostra o que o botão faz; leitor de tela também.
- Evidência: `src/components/admin/sso/SSOProvidersList.tsx:167`, `src/components/admin/sso/ScimTokensTab.tsx:198`, `src/components/auth/MFASettings.tsx:302`, `src/components/reforma-tributaria/ApuracaoMensal.tsx:345`, `src/components/categorias/CategoriaForm.tsx:160`
- Mudança: `aria-label` com verbo e item + dica
- Arquivos: os 52 pontos de AUDITORIA.md, "Navegação, acessibilidade e responsivo", item 4.1
- Aceite: `bun run lint:strict` com a regra `icon-button-needs-label` em erro não acusa nenhum dos 52
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E129 — Alcançar pelo teclado tudo que se clica

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 12 linhas e cartões só funcionam com o mouse.
- Usuário percebe: Dá para abrir pedido, título e devedor pelo teclado.
- Evidência: `src/pages/Compras.tsx:269`, `src/pages/Cobrancas.tsx:303`, `src/pages/Boletos.tsx:141`, `src/components/contas-receber/ContasReceberKanban.tsx:121`, `src/components/clientes/ScoringClientesPanel.tsx:182`, `src/components/simuladores/SimuladorAntecipacao.tsx:277`
- Mudança: aplicar `clickable()`, já usado no `StatCard`: `role`, `tabIndex`, Enter e Espaço
- Arquivos: os 12 pontos de AUDITORIA.md, item 4.3
- Aceite: Com Tab e Enter, cada um dos 12 abre o mesmo que o clique
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E130 — Corrigir a ordem dos títulos para leitores de tela

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 117 de 135 rotas pulam do nível 1 para o 3, porque todo título de cartão é h3.
- Usuário percebe: Quem usa leitor de tela navega pela página em ordem.
- Evidência: `src/components/ui/card.tsx:33`, `src/pages/admin/SRECommandCenter.tsx:112`, `src/pages/AdminSystemHealth.tsx:140`
- Mudança: `CardTitle` passa a ser `h2` com opção `as`; telas embutidas no centro SRE não repetem h1
- Arquivos: `src/components/ui/card.tsx`, `src/pages/admin/SRECommandCenter.tsx`, `src/pages/AdminSystemHealth.tsx`, `src/pages/AdminEdgeHealth.tsx`, `src/pages/AdminTelemetria.tsx`
- Aceite: Nas 135 rotas, um h1 por página e nenhum salto de nível no topo
- Impacto: M · Esforço: P · Risco: B
- Depende de: E046
- Status: [ ]

### E131 — Guardar os filtros ao sair e voltar

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Contas a Pagar e a Receber perdem os filtros e mantêm a página: a lista volta em outro ponto.
- Usuário percebe: A pessoa abre uma conta, volta e continua de onde parou.
- Evidência: `src/hooks/useContasPagarLogic.ts:40`, `src/hooks/useContasReceberLogic.ts:33`, `src/hooks/useConciliacaoPageState.ts:100`, `src/pages/Boletos.tsx:37`, `src/pages/Movimentacoes.tsx:153`
- Mudança: levar busca e filtros para o endereço, como já faz a Conciliação; mudar filtro volta à página 1
- Arquivos: os 4 arquivos sem filtro no endereço e `src/pages/NotasFiscais.tsx`, `src/pages/Compras.tsx`
- Aceite: Filtrar por Vencido, abrir outra tela e voltar mantém o filtro nas 6 telas; copiar o endereço reproduz a lista
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E132 — Mostrar a empresa uma vez só no topo

- Onda: 8 Navegação e acessibilidade
- Tipo: Ajuste
- Problema: A empresa aparece 4 vezes a 1366 px: duas no cabeçalho, no menu e no caminho.
- Usuário percebe: O topo fica limpo e a troca de empresa, evidente.
- Evidência: `src/components/layout/Header.tsx:141`, `src/components/layout/Header.tsx:148`, `src/components/layout/PageHeader.tsx:101`
- Mudança: fica o seletor de empresa no cabeçalho; o escopo de várias empresas vira opção dentro dele; o nome sai do caminho e do cabeçalho de página
- Arquivos: `src/components/layout/Header.tsx`, `src/components/layout/PageHeader.tsx`, `src/components/navigation/ContextualBreadcrumbs.tsx`
- Aceite: A 1366 px o nome da empresa aparece uma vez no topo e uma no menu
- Impacto: M · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

### E133 — Aumentar os alvos de toque pequenos

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 589 de 5.023 controles medidos no celular têm menos de 24 px, a começar pela caixa de seleção de 16.
- Usuário percebe: Marcar uma conta no celular acerta de primeira.
- Evidência: `src/components/ui/checkbox.tsx:23`, `src/components/ui/advanced-filters.tsx:332`, `src/components/nfe/sefaz-monitor/SefazAlertsPanel.tsx:165`, `src/pages/configuracoes/HistoricoNotificacoes.tsx:322`
- Mudança: caixa de 18 px com área de 24 (44 no toque) por pseudo-elemento; botões de ícone `icon-sm`; regra `pointer: coarse` de 44 px no `Button`
- Arquivos: `src/components/ui/checkbox.tsx`, `src/components/ui/button.variants.ts` e os 3 pontos da evidência
- Aceite: A 375 px, menos de 50 dos cerca de 5.000 controles medem menos de 24 px
- Impacto: M · Esforço: M · Risco: B
- Depende de: E052
- Status: [ ]

### E134 — Ligar os rótulos aos campos

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 626 campos não têm rótulo ligado; em 342 o texto já está ao lado.
- Usuário percebe: Clicar no rótulo leva ao campo, e o leitor de tela lê o nome.
- Evidência: `src/components/contas-pagar/ContaPagarFormFormulario.tsx:153`, `src/components/contas-bancarias/TransferenciaDialog.tsx:164`, `src/components/contabilidade/NovoLancamentoDialog.tsx:213`, `src/pages/Usuarios.tsx:330`, `src/components/ui/table-pagination.tsx:42`
- Mudança: `htmlFor`/`id` onde há rótulo; `aria-label` em busca, seletor de linha e interruptor
- Arquivos: os pontos de AUDITORIA.md, item 4.6, e a varredura dos 626
- Aceite: Nas 15 rotas de peso 1, o `axe` não acusa `label` nem `select-name`
- Impacto: M · Esforço: G · Risco: B
- Depende de: —
- Status: [ ]

<a id="onda-9"></a>

## Onda 9 — Responsivo, textos e formatos

### E135 — Traduzir Contas a Pagar e a Receber

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Cabeçalhos, filtros e menus das duas telas estão em inglês: "Maturity Horizon", "Purge Record", "Novo Comando".
- Usuário percebe: A equipe lê as duas telas mais usadas em português.
- Evidência: `src/pages/ContasPagar/components/List.tsx:250`, `src/components/contas-pagar/ContasPagarTableRow.tsx:287`, `src/components/contas-pagar/ContasPagarFilters.tsx:80`, `src/pages/ContasReceberConteudoConteudo.tsx:144`, `src/pages/ContasReceber.tsx:221`, `src/pages/ContasPagar.tsx:304`
- Mudança: trocar pelos textos das tabelas 1.1 e 1.2 de AUDITORIA.md ("Vencimento", "Excluir", "Nova conta a receber")
- Arquivos: os arquivos das tabelas 1.1 e 1.2
- Aceite: `rg -n "Maturity|Purge|Ledger|Supplier / Entity|Gross Value|Nominal Value|Novo Comando|Clone Record|Register Payment" src/pages src/components --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 14 linhas)
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E136 — Traduzir Dashboard e Relatórios

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Indicadores em inglês ("NET MARGIN"), meses em inglês nos gráficos e legenda "Exposição ($)".
- Usuário percebe: Os números que o dono olha ficam claros e em reais.
- Evidência: `src/hooks/useRelatoriosData.ts:79`, `src/hooks/useRelatoriosData.ts:106`, `src/hooks/useRelatoriosData.ts:255`, `src/components/relatorios/RelatoriosInadimplenciaCard.tsx:100`, `src/components/dashboard-receber/ReceberKpis.tsx:167`
- Mudança: `format(…, { locale: ptBR })`; "Exposição (R$)"; textos das tabelas 1.3 e 1.4 de AUDITORIA.md
- Arquivos: os arquivos das tabelas 1.3 e 1.4 e `src/hooks/useRelatoriosData.ts`
- Aceite: `rg -n "format\([^)]*'MMM'\)" src/hooks/useRelatoriosData.ts` retorna 0 (hoje: 3 linhas) e `/relatorios` mostra "ago", "set", "dez"
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E137 — Aplicar as máscaras que já existem

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: 21 campos de CPF, CNPJ, CEP e telefone ficam sem máscara.
- Usuário percebe: O número digitado aparece com pontos e traços.
- Evidência: `src/components/boletos/NovoBoletoForm.tsx:175`, `src/components/asaas/CobrancaCardForm.tsx:117`, `src/components/asaas/CobrancaCardForm.tsx:131`, `src/components/nfe/NovaNFeForm.tsx:293`, `src/pages/MeuPerfil.tsx:145`, `src/pages/Vendedores.tsx:145`
- Mudança: usar as funções de `src/lib/masks.ts`; exemplo único "(11) 99999-0000"
- Arquivos: os 21 pontos de AUDITORIA.md, "Campos de formulário", item 8.3
- Aceite: Digitar 11222333000181 em cada campo de CNPJ mostra 11.222.333/0001-81
- Impacto: M · Esforço: P · Risco: B
- Depende de: E054
- Status: [ ]

### E138 — Marcar os campos obrigatórios

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: 13 campos exigidos não levam "*"; o asterisco é digitado à mão em 54 rótulos.
- Usuário percebe: A pessoa sabe o que precisa preencher antes de salvar.
- Evidência: `src/components/ui/label.tsx:1`, `src/components/ui/form.tsx:91`, `src/components/boletos/NovoBoletoForm.tsx:165`, `src/components/nfe/NovaNFeForm.tsx:283`, `src/pages/organizacoes/Organizacoes.tsx:142`
- Mudança: opção `obrigatorio` no `Label` e no `FormLabel`, com "*" e texto para leitor de tela; trocar os 54 digitados
- Arquivos: `src/components/ui/label.tsx`, `src/components/ui/form.tsx` e os 25 arquivos com "*" no rótulo
- Aceite: Todo campo com `required` tem "*" visível nos 3 formulários da evidência
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E139 — Formatar dinheiro por uma função só

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: 124 linhas montam "R$" à mão e há 29 funções locais; a transferência Pix pergunta "R$ 1234.50".
- Usuário percebe: Todo valor aparece como R$ 1.234,50.
- Evidência: `src/components/asaas/TransferenciaPixDialog.tsx:200`, `src/components/contas-pagar/ContaPagarForm.tsx:232`, `src/lib/formatters.ts:38`, `src/lib/formatters.ts:57`, `src/lib/currency.ts:84`
- Mudança: tudo por `formatCurrency` de `src/lib/formatters.ts`; compacto "R$ 1,5 mi" e "R$ 60,3 mil"
- Arquivos: `rg -l "R\$ ?\$\{" src --glob "*.ts" --glob "*.tsx"` e as 29 funções locais
- Aceite: `rg -n "R[$] ?[$]?[{]" src --glob "*.ts*" --glob "!**/__tests__/**" --glob "!src/lib/formatters.ts"` retorna 0 (hoje: 121 linhas)
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E140 — Criar o campo de valor em reais

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Os 87 campos de dinheiro não formatam o que se digita: 1234567 não vira 1.234.567,00.
- Usuário percebe: A pessoa confere o valor antes de pagar.
- Evidência: `src/components/contas-pagar/RegistrarPagamentoDialog.tsx:346`, `src/components/contas-pagar/PagarViaPixDialog.tsx:114`, `src/components/contas-receber/RegistrarRecebimentoDialog.tsx:253`, `src/components/asaas/TransferenciaPixDialog.tsx:119`, `src/components/contas-bancarias/TransferenciaDialog.tsx:164`
- Mudança: `CampoValor` em `src/components/ui/`: prefixo R$, milhar e vírgula ao digitar, à direita, teclado numérico; devolve número
- Arquivos: novo `src/components/ui/campo-valor.tsx`, os 5 pontos da evidência e depois os demais dos 87
- Aceite: Digitar 123456 em Registrar pagamento mostra "1.234,56" e grava 1234.56
- Impacto: A · Esforço: M · Risco: M
- Depende de: E054, E055
- Status: [ ]

### E141 — Traduzir os demais textos em inglês

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Restam textos em inglês em Cobranças, fiscal, administração e na verificação em duas etapas, com "C?digo".
- Usuário percebe: Nenhuma tela mistura idiomas.
- Evidência: `src/components/auth/MfaChallenge.tsx:25`, `src/pages/Cobrancas.tsx:181`, `src/pages/AdminSystemHealth.tsx:140`, `src/pages/admin/SRECommandCenter.tsx:114`, `src/components/layout/ResponsiveSidebar.tsx:66`
- Mudança: trocar pelos textos das tabelas 1.5 em diante de AUDITORIA.md; "C?digo" → "Código"
- Arquivos: os arquivos das tabelas 1.5 em diante
- Aceite: `rg -n "C\?digo|d\?gitos|SRE Command Center|System Health<|Engine & Fila" src --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 6 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E142 — Usar o nome do menu como título da página

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: 61 de 126 rotas têm um nome no menu e outro na página.
- Usuário percebe: A pessoa clica em "Boletos" e chega em "Boletos".
- Evidência: `src/lib/navigation.ts:73`, `src/pages/admin/AdminBloatMonitor.tsx:160`, `src/pages/tributario/DashboardTributario.tsx:105`, `src/pages/PixHub.tsx:23`, `src/pages/Usuarios.tsx:161`
- Mudança: título lê `ROUTE_META`; o complemento vira subtítulo; nomes da tabela 2.3 de AUDITORIA.md
- Arquivos: `src/lib/navigation.ts` e as páginas da tabela 2.3
- Aceite: Um teste compara o h1 com `ROUTE_META` em todas as rotas do menu e passa
- Impacto: M · Esforço: M · Risco: B
- Depende de: E043
- Status: [ ]

### E143 — Tirar selos e jargão das telas

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: 37 páginas têm selo sem função; "Neural", "Quantum", "Alpha" e "10/10" aparecem 52 vezes.
- Usuário percebe: A tela fala de contas e impostos, sem palavras vazias.
- Evidência: `src/components/layout/PageHeader.tsx:57`, `src/pages/MetasFinanceiras.tsx:14`, `src/pages/Orcamentos.tsx:114`, `src/pages/BloqueiosDuplicidade.tsx:71`, `src/pages/Cobrancas.tsx:162`, `src/pages/tributario/FolhaEncargos.tsx:76`
- Mudança: remover `badge` das páginas e o pulso do cabeçalho; reescrever os textos listados em AUDITORIA.md, "Jargão"
- Arquivos: `rg -lU "<PageHeader[^>]*badge=" src/pages` e os arquivos da tabela 6
- Aceite: `rg -n "[Nn]eural|Quantum|10/10|[Cc]yber" src/pages src/components --glob "*.tsx" --glob "!**/__tests__/**"` retorna 0 (hoje: 35 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E144 — Mostrar percentual com vírgula

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: 237 linhas em 131 arquivos, somando telas e exportações, mostram "34.3%".
- Usuário percebe: Percentuais seguem o padrão brasileiro.
- Evidência: `src/components/relatorios/RelatoriosKpis.tsx:139`, `src/components/bi/BIKpis.tsx:81`, `src/components/contabilidade/dre-balanco/DreView.tsx:80`
- Mudança: criar `formatPercent(valor, casas = 1)` em `src/lib/formatters.ts` e trocar `toFixed(n)%`
- Arquivos: `rg -l "toFixed\([0-9]\)\}?%" src --glob "*.ts" --glob "*.tsx"`
- Aceite: `rg -n "toFixed\([0-9]\)\}?%" src --glob "*.ts*" --glob "!**/__tests__/**" --glob "!**/*.test.*"` retorna 0 (hoje: 237 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E139
- Status: [ ]

### E145 — Escrever botões, títulos e rótulos em frase

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: 1.330 textos estão Com Maiúsculas e 1.563 em frase; os botões estão meio a meio.
- Usuário percebe: Tudo parece escrito pela mesma pessoa.
- Evidência: `src/components/configuracoes/RegrasRiscoTab.tsx:104`, `src/components/configuracoes/RegrasBloqueioDuplicidadePanel.tsx:94`, `src/lib/navigation.ts:73`
- Mudança: "Nova Regra" → "Nova regra"; siglas e marcas mantêm a grafia; verbos e nomes do PADRAO-ALVO A13
- Arquivos: textos de botão, título, aba, rótulo, cabeçalho de tabela e menu
- Aceite: A varredura de AUDITORIA.md, "Maiúsculas", repetida, dá menos de 2% em Título Com Maiúsculas
- Impacto: M · Esforço: G · Risco: B
- Depende de: E141, E142
- Status: [ ]

<a id="onda-10"></a>

## Onda 10 — Blindagem

### E146 — Barrar cor solta no código novo

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Nada impede novas cores fora do sistema: já são 511.
- Usuário percebe: O visual não volta a se misturar com o tempo.
- Evidência: `eslint.config.js:134`, `eslint-rules/no-raw-white-alpha.js:1`
- Mudança: regra `cor-so-por-token`: acusa paleta crua, hex e `text-*/NN` em `className`; erro em `src/`, com exceção para gráfico e PDF
- Arquivos: `eslint-rules/cor-so-por-token.js`, `eslint.config.js`
- Aceite: `bun run lint:strict` passa na `main` e falha com `text-emerald-600` em uma tela
- Impacto: A · Esforço: P · Risco: B
- Depende de: E037, E038
- Status: [ ]

### E147 — Barrar tamanho, peso e canto fora da escala

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: 26 tamanhos, 7 pesos e 40 cantos nasceram sem aviso.
- Usuário percebe: Os tamanhos continuam padronizados nas próximas telas.
- Evidência: `eslint.config.js:134`, `eslint-rules/index.d.ts:1`
- Mudança: regra `escala-de-design`: acusa `text-[Npx]`, `text-4xl` ou maior fora de vitrine, `font-black`, `rounded-[…]`, `shadow-[…]`, `z-[…]`
- Arquivos: `eslint-rules/escala-de-design.js`, `eslint.config.js`
- Aceite: `bun run lint:strict` passa na `main` e falha com `text-[10px]` em uma tela
- Impacto: A · Esforço: P · Risco: B
- Depende de: E031, E032, E033, E041, E042, E048
- Status: [ ]

### E148 — Conferir o contraste de todos os pares usados

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: O conferidor atual olha 8 pares e deixou passar texto com 1,05:1.
- Usuário percebe: Nenhuma cor ilegível chega à produção.
- Evidência: `scripts/a11y/contrast.mjs:1`
- Mudança: de 8 pares fixos → todos os tokens de letra do PADRAO-ALVO B3 sobre `background`, `card` e `muted`, nos dois temas, mínimo 4,5; contorno de controle, mínimo 3
- Arquivos: `scripts/a11y/contrast.mjs`
- Aceite: O script confere 40 ou mais pares e sai com erro se `--text-success` voltar a `#16b67e` no claro
- Impacto: M · Esforço: P · Risco: B
- Depende de: E026, E027, E035
- Status: [ ]

### E149 — Testar rolagem lateral e título em todas as rotas

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: 28 rotas passaram da largura do celular sem que nenhum teste acusasse.
- Usuário percebe: Tela quebrada no celular é barrada antes de publicar.
- Evidência: `src/components/ui/tabs.tsx:30`, `src/components/layout/PageHeader.tsx:100`
- Mudança: teste de navegador com dados simulados: em 375 e 1366 px, `scrollWidth` igual à janela, um h1 de 24 px e nenhum texto abaixo de 12 px
- Arquivos: novo arquivo em `e2e/`, dividido em 4 partes paralelas
- Aceite: O teste passa nas rotas de trabalho e falha se `w-[1500px]` voltar a Configurações
- Impacto: A · Esforço: P · Risco: B
- Depende de: E002, E003, E004, E005, E006, E007, E008, E009, E010, E041, E042, E043
- Status: [ ]

### E150 — Transformar o Guia de Estilo em referência real

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: A página informa fontes que não são usadas (Outfit e Inter) e tamanhos de 60 px.
- Usuário percebe: Quem faz a próxima tela copia o padrão certo.
- Evidência: `src/pages/StyleGuide.tsx:66`, `src/pages/StyleGuide.tsx:132`, `src/pages/StyleGuide.tsx:142`
- Mudança: mostrar os 8 papéis de texto, cores de letra com contraste calculado, espaços, cantos, controles, tabela, diálogo e estados, lidos dos componentes
- Arquivos: `src/pages/StyleGuide.tsx`
- Aceite: `rg -n "Outfit|Inter\b" src/pages/StyleGuide.tsx` retorna 0 (hoje: 3 linhas)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E040, E053, E057, E060, E064
- Status: [ ]

## Backlog além das 150

Achados reais de impacto menor. Só títulos.

- Fazer valer o tamanho do ícone dentro do botão (`src/components/ui/button.variants.ts:4`)
- Tirar o itálico de textos de apoio
- Reorganizar a grade de quatro empresas da Tesouraria (`src/components/tesouraria/ConsolidacaoMultiCNPJ.tsx:142`)
- Trocar as `<table>` cruas restantes pelo componente de tabela
- Ordenar tabelas pelo teclado e informar a direção (`src/components/ui/data-table.tsx:183`)
- Remover o ícone duplicado do alerta (`src/components/ui/alert.tsx:43`)
- Dar aparência de desligado ao controle deslizante (`src/components/ui/slider.tsx:18`)
- Subir as estatísticas do centro SRE para uma fileira (`src/pages/admin/SRECommandCenter.tsx:112`)
- Compactar o topo da Telemetria (`src/pages/AdminTelemetria.tsx:270`)
- Tirar o título repetido em Contratos
- Compactar as etapas do Fechamento mensal (`src/components/tributario/dashboard/AssistenteFechamentoMensal.tsx:112`)
- Compactar a área de envio da Importação de XML
- Compactar a tela de Bloqueios de duplicidade (`src/pages/BloqueiosDuplicidade.tsx:70`)
- Diferenciar os dois botões da página inexistente (`src/pages/NotFound.tsx:35`)
- Unificar os dois tours de boas-vindas (`src/components/layout/MainLayout.tsx:126`)
- Dar destino ao item "Suporte" do menu (`src/components/layout/ResponsiveSidebar.tsx:105`)
- Respeitar "reduzir movimento" no confete e nas partículas (`src/components/onboarding/OnboardingChecklist.tsx:87`)
- Trocar emojis de interface por ícones
- Padronizar datas fora de dd/mm/aaaa
- Publicar um glossário de termos da interface
- Explicar ou retirar o seletor de idioma sem efeito (`src/components/layout/Header.tsx:160`)
- Melhorar a tela de falha geral (`src/components/error/ErrorBoundary.tsx:154`)

## Propostas além do refinamento

Mudam estrutura, fluxo ou identidade; por isso não viraram etapa. Só títulos.

- Área de trabalho única "Hoje", com o que vence, o que aprovar e o que conciliar
- Reduzir o menu de 124 itens, mostrando a cada papel só o que ele usa
- Unir os painéis repetidos (Dashboard, por empresa, de recebíveis, BI e Visão geral) em um só, com recortes
- Baixa de conta direto na linha, sem abrir janela
- Atalhos de teclado para lançar, baixar e aprovar
- Modo de densidade escolhido por pessoa (confortável ou compacto)
- Aprovação de pagamento em tela própria para celular
- Tema claro como padrão para quem trabalha com impressão e planilha
- Assistente de primeira configuração em tela separada do Dashboard
- Rever a identidade visual (roxo, brilho e vidro) junto com a marca Promo Brindes

<!-- prettier-ignore-end -->
