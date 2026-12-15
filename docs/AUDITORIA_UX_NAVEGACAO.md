# Auditoria de UX e Navegabilidade — Promo_Finance_V2

> Auditoria de 12 dimensoes sobre o commit 1a48b2d. 203 achados brutos, verificados contra o codigo, deduplicados e priorizados.

## Veredito

A navegação do Promo_Finance_V2 não é um esqueleto a construir: é uma infraestrutura madura com defeitos de acabamento e de cobertura. O Voltar, a trilha, a guarda de alterações não salvas, o fechamento de modal por gesto e os metadados de rota já existem, estão centralizados e testados. O que machuca hoje são (a) erros pontuais que criam beco sem saída ou perda de dinheiro, (b) o celular tratado como meio-cidadão (sem sair da conta, sem busca, sem sino), (c) estado de tela que não vive na URL, e (d) ausência total de medição de navegação — não existe um número para provar que qualquer melhoria funcionou. Nenhum item deste relatório exige redesenho: 29 dos 64 achados principais são de esforço P.

**O que o dono acha que falta e JÁ EXISTE (não pague de novo):**

- **Cobertura de Voltar e de metadados de rota** — 120 das 122 rotas protegidas têm Voltar visível no desktop (`src/components/layout/MainLayout.tsx:102` monta a trilha sem condição; `src/App.tsx:117-133` põe tudo sob o layout protegido). ROUTE_META cobre 119 rotas exatas + 2 padrões (`src/lib/navigation.ts:25,216`).
- **Trava de CI para rota nova sem metadado** — `src/lib/__tests__/route-contract.test.ts` (143 linhas) lê os blocos `<Route` do código-fonte e falha se faltar ROUTE_META, se houver meta órfão ou se `requiredRoles` divergir do `ProtectedRoute`. O auditor que disse que isso não existe estava errado.
- **Trilha completa em deep-link** — `src/components/navigation/ContextualBreadcrumbs.tsx:99-118` sobe a cadeia de pais; `/tributario/per-dcomp` já rende Dashboard › Tributário › PER/DCOMP. Todos os ancestrais são clicáveis (`:178-187`).
- **"Voltar fecha o modal" em todos os 154 arquivos com diálogo, sem opt-in** — observador global em `src/components/navigation/ModalHistoryManager.tsx:268-278` com o seletor de `src/lib/unsaved-guard.ts:12`, montado uma vez em `src/App.tsx:87`. Aninhados fecham de dentro para fora, com teste.
- **Guarda de alterações não salvas com 4 saídas cobertas** — link, Voltar do navegador, navegação programática e fechar a aba (`src/components/navigation/UnsavedGuardProvider.tsx:112-235`), com 12 telas já declarando trabalho sujo e recuo de passo em 4 wizards.
- **Gesto de voltar no celular** — `src/hooks/useSwipeBack.ts:25-67`, com borda de 30 px, limiar de 80 px e rejeição de gesto vertical/lento. Não precisa ser implementado, só isolado.
- **Alt+← inclusive no 404** — `src/pages/NotFound.tsx:13` chama `useKeyboardNavigation()`; o atalho funciona fora do shell.
- **Memória de rolagem que sobrevive ao reload** — `src/lib/scrollMemory.ts:13-98` (LRU de 30, espelho em sessionStorage), mais restauração de listas virtualizadas.
- **Paleta de comandos gerada do ROUTE_META, com filtro de papel idêntico ao do guard** — `src/components/command-palette/commandPaletteNavigation.ts:166-169,228-239`. Tela nova entra na busca sozinha.
- **Isolamento multi-aba de empresa** — `src/contexts/EmpresaScopeContext.tsx:13-15,35-62`: duas abas com empresas diferentes não se contaminam, com teste.
- **Desfazer, confirmação por digitação, rascunho automático, retomada de importação por checkpoint, lista de recentes com favoritos, telemetria de erro e Web Vitals, tema de alto contraste e contraste de tokens no CI** — todos existem. O problema é adoção, não ausência.

---

## Matriz de prioridade

| # | Melhoria | Impacto | Esforço | Onde |
|---|---|---|---|---|
| 1 | Voltar em /asaas, /bling e /bitrix24 cai em "Acesso restrito" | alto | P | `src/lib/navigation.ts:203-210` |
| 2 | Exclusão de faturamento e de folha em um clique, sem confirmação | alto | P | `src/components/tributario/historico/FaturamentoTab.tsx:218` |
| 3 | Clicar na notificação do sino não faz nada | alto | P | `src/components/layout/Header.tsx:240-248` |
| 4 | Toast de alerta recarrega o sistema inteiro | alto | P | `src/hooks/useRealtimeAlertas.ts:51` |
| 5 | "Resolver" do alerta abre a lista e descarta o registro | alto | P | `src/pages/Alertas.tsx:106-120` |
| 6 | No celular não há como sair da conta, ver alertas ou trocar de empresa | alto | P | `src/components/layout/sidebar/MobileSidebarDrawer.tsx:74` |
| 7 | Paleta de comandos sem nenhuma porta de entrada por toque | alto | P | `src/components/layout/MobileHeader.tsx` |
| 8 | Título da página sai menor que o subtítulo (classe inexistente) | alto | P | `src/components/layout/PageHeader.tsx:69` |
| 9 | Caixa de vidro vazia no cabeçalho de 33 telas | alto | P | `src/components/layout/PageHeader.tsx:100-109` |
| 10 | O menu não abre o grupo da tela em que você está | alto | P | `src/components/layout/sidebar/SidebarNavGroups.tsx:47-57` |
| 11 | Sidebar recolhida: todos os links ficam sem nome para leitor de tela | alto | P | `src/components/layout/sidebar/SidebarNavGroups.tsx:117-125` |
| 12 | Sidebar recolhida: botão de grupo sem nome e sem estado | alto | P | `src/components/layout/sidebar/SidebarNavGroups.tsx:173-183` |
| 13 | Telas públicas sem região principal, sem atalho e login sem h1 | alto | P | `src/routes/layoutRoutes.tsx:42-45`, `src/pages/Auth.tsx:79,107` |
| 14 | A animação de saída mostra o conteúdo da tela NOVA (piscada dupla) | alto | P | `src/routes/layoutRoutes.tsx:30` |
| 15 | Quase 1,2 s de animação por navegação (duas camadas somadas) | alto | P | `src/components/layout/transitions/presets.ts:4`, `src/index.css:399-426` |
| 16 | Erro em uma tela derruba o sistema inteiro e "Tentar novamente" não sai do erro | alto | P | `src/App.tsx:148`, `src/components/error/ErrorBoundary.tsx:76-78` |
| 17 | Banner offline promete sincronização que não existe | alto | P | `src/components/offline/OfflineBanner.tsx:46-53,87-90` |
| 18 | Wizard de SSO salva provedor com campos obrigatórios em branco | alto | P | `src/components/admin/sso/SSOWizardDialog.tsx:261` |
| 19 | Mapeamentos de grupo vazam de um provedor SSO para outro | alto | P | `src/components/admin/sso/SSOWizardDialog.tsx:72-78` |
| 20 | Gesto de voltar disputa com arraste de card de pagamento e scroll de tabela | alto | P | `src/hooks/useSwipeBack.ts:25-36,72-73` |
| 21 | Aprovar pagamento por gesto é irreversível e sem confirmação | alto | P | `src/components/pix-hub/AprovacaoRapidaMobile.tsx:66-76` |
| 22 | Falha na exclusão diferida só aparece no log | alto | P | `src/lib/toast-with-undo.tsx:41-45` |
| 23 | Transferência Pix confirma com um clique, sem digitação | alto | P | `src/components/asaas/TransferenciaPixDialog.tsx:188` |
| 24 | Escape, X e clique fora furam a guarda em 3 fluxos que a declaram | alto | P | `src/components/admin/sso/SSOWizardDialog.tsx:157` |
| 25 | Rascunho do SPED ECD nunca é apagado: obrigação parece eterna | alto | P | `src/components/contabilidade/useSpedEcdRascunho.ts:31-68` |
| 26 | Dois onboardings concorrentes rodam juntos para o usuário novo | alto | P | `src/components/layout/MainLayout.tsx:127,130` |
| 27 | Rota 404 só vai para o console: link morto é invisível | alto | P | `src/pages/NotFound.tsx:15-17` |
| 28 | Tela branca após deploy é silenciada de propósito | alto | P | `src/lib/preload-error-reload.ts:62` |
| 29 | O evento de Voltar existe, está completo e nunca é gravado | alto | P | `src/hooks/useSmartBack.ts:53`, `src/lib/telemetry.ts:21,57-62,250-252` |
| 30 | Dois botões Voltar no celular, um deles com 28 px | medio | P | `src/components/layout/MobileHeader.tsx:18`, `ContextualBreadcrumbs.tsx:160` |
| 31 | Ícone da trilha cai no mesmo desenho do separador | medio | P | `src/components/navigation/ContextualBreadcrumbs.tsx:113` |
| 32 | Três elementos flutuantes cobrem a barra inferior do iPhone | medio | P | `src/components/layout/MainLayout.tsx:139` |
| 33 | Painéis laterais sem safe-area e com alça de arraste decorativa | medio | P | `src/components/ui/sheet.tsx:87,91-99` |
| 34 | Três links internos recarregam a aplicação inteira | medio | P | `src/pages/Configuracoes.tsx:264`, `Configuracoes.parts.tsx:49` |
| 35 | Aba ativa não aparece no título do navegador nem na trilha | medio | P | `src/lib/navigation.ts:273`, `NavigationTracker.tsx:62` |
| 36 | Compliance & Auditoria não grava a aba na URL | medio | P | `src/pages/admin/ComplianceAuditoria.tsx:25-31` |
| 37 | Clientes e Cobranças escolhem a aba por hash lido uma única vez | medio | P | `src/pages/Clientes.tsx:194`, `src/pages/Cobrancas.tsx:123-125` |
| 38 | "Copiar link desta visão" só existe numa tela de telemetria | medio | P | `src/components/admin/telemetry/performance-alerts-deeplink.ts:41` |
| 39 | Criação Rápida não cria nada: o formulário é descartado | alto | M | `src/components/quick-create/QuickCreateModal.tsx:120-135` |
| 40 | Dez diálogos de dinheiro perdem o que foi digitado sem perguntar | alto | M | `src/components/contas-pagar/RegistrarPagamentoDialog.tsx:131,242` |
| 41 | A guarda de não salvos é um único interruptor global | alto | M | `src/components/navigation/UnsavedGuardProvider.tsx:30` |
| 42 | Exclusão com "Desfazer" só executa quando o aviso fecha | alto | M | `src/lib/toast-with-undo.tsx:39-47` |
| 43 | No desktop o Voltar só desfaz aba, página e filtro | alto | M | `src/lib/navigation.ts:430-432`, `src/hooks/useUrlTab.ts:36` |
| 44 | Filtro, busca e ordenação das listas não vão para a URL | alto | M | `src/hooks/useContasPagarLogic.ts:38-52` |
| 45 | A pilha de navegação morre num F5 e o Voltar perde a tela anterior | alto | M | `src/lib/navigation.ts:396-403` |
| 46 | 37 telas com abas que se perdem ao recarregar ou compartilhar | alto | M | `src/pages/NotasFiscaisAbas.tsx:103` |
| 47 | Link compartilhado abre com a empresa de quem recebe | alto | M | `src/contexts/EmpresaScopeContext.tsx:26-52` |
| 48 | Não existe busca de REGISTROS, só de telas | alto | M | `src/components/command-palette/commandPaletteNavigation.ts:228` |
| 49 | Erro de consulta ainda vira "lista vazia" na maioria das telas | alto | M | `src/components/ui/query-boundary.tsx:49-101` |
| 50 | Baixa em massa: minutos de gravação sem indicador de progresso | alto | M | `src/components/contas-receber/BaixaAutomaticaDialog.tsx:377` |
| 51 | Importar extrato fecha o diálogo antes da gravação e sem resultado | alto | M | `src/components/conciliacao/ImportarExtratoDialog.tsx:245-270` |
| 52 | Configurações não é hub: lista 4 de 26 telas filhas | alto | M | `src/pages/Configuracoes.parts.tsx:6-31`, `src/lib/navigation.ts:120-199` |
| 53 | Menu de 92 itens (41 só de fiscal) sem campo de busca | alto | M | `src/components/layout/sidebar/sidebarFiscalNavGroup.ts:28` |
| 54 | Toda tabela financeira forçada a 800 px: scroll lateral no celular | alto | M | `src/components/ui/table.tsx:11` |
| 55 | Prefetch no hover está escrito e não está ligado em nenhum link | alto | M | `src/hooks/usePrefetchRoutes.ts:167` |
| 56 | Nome da tela no menu/trilha/aba diverge do título escrito na página | alto | M | `src/lib/navigation.ts:56,192,210` vs páginas |
| 57 | Zero cobertura de navegador real para o Voltar em modal | alto | M | `src/components/navigation/__tests__/ModalHistoryManager.test.tsx` |
| 58 | O E2E de navegação existe e não bloqueia merge | alto | M | `.github/workflows/ci.yml:769-799` |
| 59 | Painel de KPIs de navegação (não existe nenhum) | alto | M | `src/pages/AdminTelemetria.tsx:6-20` |
| 60 | Rage-back e tempo até a primeira ação não são deriváveis | alto | M | `src/lib/navigation.ts:325-329` |
| 61 | Botões de ação em linha de tabela com 28-32 px | medio | M | `src/components/ui/button.variants.ts:27-29` |
| 62 | Voltar pela trilha nunca restaura a posição de rolagem | medio | M | `src/components/providers/NavigationTracker.tsx:104-106` |
| 63 | Quatro primitivos de sobreposição mortos convidando ao uso errado | baixo | P | `src/components/ui/{modal,drawer,sidebar,wizard}.tsx` |
| 64 | 74 páginas com cabeçalho próprio: títulos de text-2xl a text-8xl | alto | G | `src/pages/Demonstrativos.tsx:153`, `src/pages/Empresas.tsx:218` |

### Achados menores (também sobreviveram; detalhe = esta linha)

| # | Melhoria | Imp | Esf | Onde |
|---|---|---|---|---|
| 65 | Recentes/favoritos não são apagados no logout: próximo usuário vê as telas do anterior | medio | P | `src/hooks/useRecentItems.ts:19-20` |
| 66 | Recentes só na sidebar desktop expandida — invisíveis no celular e na paleta | medio | P | `src/components/layout/sidebar/RecentAndFavorites.tsx:29` |
| 67 | Botão de limpar recentes em inglês e sem nome acessível | baixo | P | `RecentAndFavorites.tsx:171-179` |
| 68 | Os três sanfonados da sidebar sem `aria-expanded`/`aria-controls` | baixo | P | `RecentAndFavorites.tsx:37-52,93-100,155-170` |
| 69 | Os 13 atalhos Alt+letra não funcionam no macOS (compara `event.key`) | medio | P | `src/hooks/useKeyboardShortcuts.ts:229` |
| 70 | Atalho "Esc" é código morto e cancela o Escape de toda a página | medio | P | `src/hooks/useKeyboardShortcuts.ts:190-199,235` |
| 71 | Atalhos de um caractere ("/" e "?") sem desligar; guarda não cobre SELECT | medio | M | `src/hooks/useKeyboardShortcuts.ts:207-226` |
| 72 | Barras fixas do celular escondem o elemento focado (sem scroll-padding) | medio | P | `src/index.css` (@layer base) |
| 73 | Segundo `<main>` dentro do `<main>` do shell | medio | P | `src/pages/tributario/RecomendacaoExecutiva.tsx:80` |
| 74 | Alvos dos skip links sem `tabIndex={-1}` antes da 1ª troca de rota | medio | P | `MainLayout.tsx:79`, `SidebarNavGroups.tsx:156` |
| 75 | `<th>` sem `scope` e tabelas sem legenda em telas com 2-3 tabelas | medio | M | `src/components/ui/table.tsx:71` |
| 76 | axe cobre 3 componentes sintéticos; contraste renderizado não é verificado por ninguém | medio | M | `src/test/a11y/critical-pages.test.tsx:49-84` |
| 77 | AlertDialog fora do mecanismo: Voltar não cancela confirmação destrutiva | medio | P | `src/lib/unsaved-guard.ts:12` |
| 78 | Modal sobre modal: dois overlays somam ~96% de preto, sem prop para clarear | medio | P | `src/components/ui/dialog.tsx:22,35` |
| 79 | Três wizards em diálogo sem recuo de passo no Voltar | medio | P | `QuickCreateModal.tsx:85`, `ImportarExtratoDialog.tsx:64` |
| 80 | Detalhes em modal sem URL: não dão link e somem no F5 | medio | M | `src/hooks/useContasReceberLogic.ts:47` |
| 81 | Trilha sem colapso: `BreadcrumbEllipsis` existe e nunca foi usado | medio | P | `src/components/ui/breadcrumb.tsx:85-96` |
| 82 | A folha da trilha não nomeia o registro aberto | medio | M | `src/lib/navigation.ts:234-240` |
| 83 | AnomaliaDetalhe: dois Voltar com destinos diferentes e duas trilhas | medio | P | `src/pages/admin/AnomaliaDetalhe.tsx:61,139` |
| 84 | Pagamentos Recorrentes com Voltar artesanal que discorda do shell | medio | P | `src/pages/PagamentosRecorrentes.tsx:31-40` |
| 85 | Oportunidades de Economia oferece link para rota inexistente (404) | medio | P | `src/pages/tributario/oportunidades-elisao/AnaliseTab.tsx:59` |
| 86 | `/convite/:token` imprime o token na trilha | medio | P | `ContextualBreadcrumbs.tsx:122-129` |
| 87 | Quatro telas de admin com `navigate('/')` sem replace: Voltar em laço | medio | P | `src/pages/AdminSystemHealth.tsx:42` |
| 88 | `/dashboard` é apelido sem Voltar, com a exceção copiada em 6 arquivos | baixo | P | `src/routes/analiseRoutes.tsx:17-24` |
| 89 | Rascunho de lançamento sem prazo de validade | medio | P | `src/hooks/useRascunhoFormulario.ts:75-80` |
| 90 | Onboarding tributário restaura rascunho em silêncio, sem escolha | medio | P | `src/pages/tributario/OnboardingTributario.tsx:57-85` |
| 91 | Importação de extrato não bloqueia fechar durante a gravação | medio | P | `src/components/conciliacao/ImportarExtratoDialog.tsx:64,80-86` |
| 92 | Dois padrões divergentes de confirmação de saída (um marcado como errado no próprio código) | medio | M | `src/components/clientes/ClienteForm.tsx:253-259` |
| 93 | `navigate()` por botão ignora a guarda, inclusive no seletor de empresa | medio | P | `src/components/layout/EmpresaSwitcher.tsx:88` |
| 94 | Não existe estorno de baixa de título e nada avisa isso | medio | G | `src/components/contas-pagar/RegistrarPagamentoDialog.tsx:445` |
| 95 | Quatro primitivas de confirmação coexistem com garantias diferentes | medio | M | `src/components/ui/confirmation-dialog.tsx:22-34` |
| 96 | Dois `EmptyState` incompatíveis e 43 telas com vazio escrito à mão, sem saída | medio | M | `src/components/ui/micro-interactions.tsx:212-240` |
| 97 | Um único esqueleto para 124 telas, sem reservar o cabeçalho | medio | M | `src/routes/layoutRoutes.tsx:16-23` |
| 98 | Esqueleto com três animações sobrepostas por bloco | medio | P | `src/components/ui/skeleton.tsx:29-44` |
| 99 | `#root` vazio antes do React montar: tela branca no acesso frio | medio | P | `index.html:74-76` |
| 100 | Guarda duplicado faz spinner de tela cheia aparecer dentro do shell | medio | P | `src/components/auth/ProtectedRoute.tsx:42-51,62-68` |
| 101 | Estorno/exclusão no painel Bling fecham antes da resposta do servidor | medio | P | `src/components/bling/BlingFinanceiroPanel.tsx:358-377` |
| 102 | Com "reduzir movimento" todo indicador de carregamento congela | baixo | P | `src/index.css:557-564` |
| 103 | Importação do plano de contas não retoma se cair no meio | medio | P | `src/components/contabilidade/ImportarPlanoContasDialog.tsx:63-75` |
| 104 | OCR de comprovantes: progresso falso, sem contador e sem "tentar novamente" | medio | P | `src/components/comprovantes/ComprovanteOCR.tsx:267-273,320-324` |
| 105 | Checklist de configuração inicial é marcado à mão e não olha os dados reais | medio | M | `src/components/onboarding/OnboardingChecklist.tsx:152-173` |
| 106 | Importadores em lote não dizem em que passo o usuário está | baixo | P | `src/components/contabilidade/ImportLancamentosCSVDialog.tsx:236-249` |
| 107 | Nenhuma operação longa pode ser cancelada | medio | M | `src/hooks/useLancamentosContabeis.ts:176+` |
| 108 | Etapa de wizard nunca vai para a URL (F5 sai do fluxo) | medio | M | `src/pages/tributario/OnboardingTributario.tsx:81` |
| 109 | Wizard de SSO perde 4 passos ao fechar, sem rascunho | medio | M | `src/components/admin/sso/SSOWizardDialog.tsx:48-70` |
| 110 | Dois sistemas de notificação e o sino mostra só um | medio | M | `src/pages/configuracoes/HistoricoNotificacoes.tsx:85-95` |
| 111 | Realtime de alertas montado na sidebar: no celular só funciona com o menu aberto | medio | P | `src/components/layout/sidebar/SidebarNavGroups.tsx:43-44` |
| 112 | Quatro atalhos exibidos na paleta estão errados e levam a outra tela | medio | P | `src/components/command-palette/commandPaletteManagement.ts:48,111,121` |
| 113 | Na fila de aprovações não há como abrir a conta que está sendo aprovada | medio | P | `src/components/aprovacoes/AprovacoesPendentesConteudo.tsx:58-70` |
| 114 | Paleta não registra nada na telemetria (nem buscas sem resultado) | baixo | P | `src/components/command-palette/CommandPalette.tsx:69` |
| 115 | Paleta não oferece recentes nem favoritos | medio | P | `src/components/command-palette/CommandPalette.tsx:89-99` |
| 116 | Busca da paleta não ignora acentos | baixo | P | `src/components/command-palette/CommandPalette.tsx:100-114` |
| 117 | Campo da paleta é `<input>` cru, fora do primitivo acessível do projeto | baixo | P | `src/components/command-palette/CommandPalette.tsx:129-134` |
| 118 | Paleta navega sem esperar o histórico assentar (padrão oposto ao do QuickCreate) | baixo | P | `src/components/command-palette/CommandPalette.tsx:69-72` |
| 119 | Tecla "N" solta abre criação, não documentada e inerte no celular | baixo | P | `src/components/command-palette/CommandPalette.tsx:42-52` |
| 120 | "Exportar Dados" na paleta é beco sem saída fora da tela certa | baixo | P | `src/components/command-palette/commandPaletteManagement.ts:124-134` |
| 121 | "Ver todas", "Perfil" e "Configurações" do header não passam pela guarda | medio | P | `src/components/layout/Header.tsx:259,306,310` |
| 122 | Selo do sino conta não lidos; a lista mostra os 5 recentes, lidos inclusive | medio | P | `src/components/layout/Header.tsx:67,218,239` |
| 123 | Celular sem sino de notificações em lugar visível | medio | P | `src/components/layout/MobileHeader.tsx` |
| 124 | Dois motores de vibração com intensidades diferentes para o mesmo evento | baixo | P | `src/lib/haptic-feedback.ts:12-34` |
| 125 | i18n parcial: sidebar meio traduzida, trilha e aba sempre em PT | medio | P | `src/components/layout/sidebar/SidebarNavGroups.tsx:100,165` |
| 126 | Uma página define `document.title` por conta própria | baixo | P | `src/pages/tributario/PfVinculada.tsx:89-101` |
| 127 | `EmpresaSwitcher` legado segue no código e furaria o isolamento por aba | baixo | P | `src/hooks/useUserEmpresas.ts:124-130` |
| 128 | Tela "Filtros Salvos" é diagnóstico técnico longe do ponto de uso | baixo | P | `src/pages/configuracoes/FiltrosSalvos.tsx:25-34` |
| 129 | Itens por página volta a 10 em cada recarga | baixo | P | `src/hooks/useContasPagarLogic.ts:54` |
| 130 | Visões salvas com compartilhamento existem e só estão em 2 telas | medio | M | `src/components/shared/SavedFiltersBar.tsx` |
| 131 | Retenção de 14 dias nas métricas limita a janela de comparação antes/depois | medio | P | `supabase/migrations/20260711153629_*.sql:34` |
| 132 | Teste A/B não é viável: não existe feature flag no projeto | alto | P | (ausência; validar por antes/depois) |
| 133 | URL da telemetria não é normalizada por rota: ID explode a cardinalidade | medio | P | `src/lib/telemetry.ts:114-121` |
| 134 | `frontend_error_logs` não aceita evento informativo (CHECK de severity) | medio | P | `supabase/migrations/20260728172526_*.sql:28-30` |
| 135 | Painel de Web Vitals busca sem `limit` e agrega amostra truncada no cliente | medio | M | `src/components/admin/telemetry/PerformanceMetrics.tsx:12-24` |
| 136 | BackButton com destino fixo não passa pelo Voltar semântico (não mede) | baixo | P | `src/components/navigation/BackButton.tsx:70-77` |
| 137 | A ordem dos listeners de popstate depende da ordem do JSX, sem nada que proteja | medio | P | `src/App.tsx:87,94` |
| 138 | Cadeia de foco ao fechar modal nunca verificada (95 de 133 abrem sem Trigger) | medio | M | `src/components/layout/sidebar/MobileSidebarDrawer.tsx:47-53` |
| 139 | Troca de rota é anunciada duas vezes ao leitor de tela | baixo | P | `RouteAnnouncer.tsx:21` + `NavigationTracker.tsx:122` |
| 140 | Ícone do item atual da trilha sem `aria-hidden` | baixo | P | `ContextualBreadcrumbs.tsx:174` |
| 141 | Textos da casca de navegação em pixel fixo (`text-[10px]`) | baixo | M | `MobileBottomNav.tsx:78` |
| 142 | Painéis laterais em tela cheia sem gesto de arrastar para fechar | medio | M | `src/components/ui/sheet.tsx:91-95` |
| 143 | Abas dentro de modal ficam fora da URL | baixo | M | `src/components/contas-receber/ContaReceberDetailDrawer.tsx:23` |
| 144 | O botão nunca distingue "voltar" de "subir um nível" (`canGoInApp` morto) | baixo | P | `src/hooks/useSmartBack.ts:21,37` |
| 145 | O Voltar que fecha modal não é medido na telemetria | baixo | P | `src/hooks/useSmartBack.ts:43-48` |
| 146 | Voltar pode devolver a tela de cadastro corporativo ou de redefinir senha | baixo | P | `src/components/providers/NavigationTracker.tsx:18,90` |
| 147 | Abas da Reforma Tributária geram rótulos quebrados ("Irpj csll") | baixo | P | `src/lib/navigation.ts:222-229` |
| 148 | Voltar da página pública de Status manda visitante anônimo para o login | baixo | P | `src/pages/StatusPage.tsx:224` |
| 149 | No desktop o Voltar é o menor botão do app (28 px) e sem rótulo | medio | P | `src/components/navigation/BackButton.tsx:40,82-85` |
| 150 | Botão de recolher a sidebar com 24 px, metade fora da barra | baixo | P | `src/components/layout/ResponsiveSidebar.tsx:90-101` |
| 151 | Ações que só aparecem no hover são invisíveis em aparelho de toque | medio | P | `RecentAndFavorites.tsx:137,210` |
| 152 | Tablet sem tratamento: iPad em retrato cai no shell desktop sem gesto | medio | P | `src/hooks/use-mobile.tsx:3-4`, `MainLayout.tsx:47` |
| 153 | Barra inferior do celular sem filtro de papel | baixo | P | `src/components/layout/sidebar/MobileBottomNav.tsx:25` |
| 154 | `ResponsiveSidebar` guarda um caminho mobile inalcançável e duplicado | baixo | P | `src/components/layout/ResponsiveSidebar.tsx:20,27-37` |
| 155 | Manifest do PWA sem `orientation`, `display_override` e screenshots | baixo | P | `public/manifest.json` |
| 156 | Teclado virtual sem tratamento: campo em foco fica atrás do teclado | medio | P | `index.html:5` |
| 157 | Testes da trilha cobrem só estilo e empresa — nada de profundidade | baixo | P | `ContextualBreadcrumbs.hierarquia.test.tsx:26-45` |
| 158 | Nenhum "próximo/anterior" dentro de um registro (conferência de lote) | medio | M | ausência; precedente em `AprovacaoRapidaMobile.tsx:17` |
| 159 | Primitivo de wizard pronto sem uso; 5 fluxos reimplementam o stepper | medio | M | `src/components/ui/wizard.tsx:68-398` |
| 160 | Em Empresas o subtítulo muda sozinho quando os dados carregam | baixo | P | `src/pages/Empresas.tsx:155,218` |

**Descartados pelo verificador:** "não há teste de contrato de rota" (existe: `src/lib/__tests__/route-contract.test.ts`) e "Alt+← não funciona no 404" (funciona: `src/pages/NotFound.tsx:13`).

---

## Sugestões detalhadas

### 1. Navegação e controle de fluxo

### 1. Voltar em /asaas, /bling e /bitrix24 cai em "Acesso restrito"
- **Descrição:** o pai declarado dessas três telas é mais restrito que elas. Quem entrou por link ou favorito e clica Voltar recebe um cartão de bloqueio — beco sem saída exatamente onde o Voltar deveria resolver.
- **Hoje:** `src/lib/navigation.ts:203-210` dá `parent: '/integracoes'` às três, e `/integracoes` exige `requiredRoles: ['admin']` (`:210`); as filhas aceitam admin ou financeiro (`src/routes/financeiroRoutes.tsx:127-141`) e `/bitrix24` aceita qualquer papel (`src/routes/analiseRoutes.tsx:58-64`). `resolveParentRoute` (`src/lib/navigation.ts:306-317`) não olha `requiredRoles`. O bloqueio é renderizado em `src/components/auth/ProtectedRoute.tsx:74-78,89-145`.
- **Implementação:** diff de 3 linhas: trocar o `parent` dessas três entradas para `/configuracoes` ou `/`. Causa raiz, se o dono quiser: `resolveParentRouteFor(pathname, hasRole)` que pula pai inacessível, consumido por `useSmartBack.ts:38,52`.
- **Benefício:** quem é do Financeiro sai da tela da Asaas ou do Bling sem precisar voltar ao menu.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — controle e liberdade do usuário; WCAG 2.2 SC 2.4.5

### 5. "Resolver" do alerta abre a lista e descarta o registro
- **Descrição:** o botão que deveria levar ao título problemático leva à lista inteira; e se o tipo de entidade não estiver no mapa, o clique não faz nada.
- **Hoje:** `src/pages/Alertas.tsx:106-120` usa um mapa de 5 rotas, ignora `alerta.entidade_id` e não tem ramo `else`. O botão é exibido para qualquer tipo (`src/components/alertas/AlertaComponents.tsx:213`). A peça certa existe: `src/lib/anomalia-routes.ts:13-24` monta `?highlight=<id>` e `src/hooks/useHighlightFromUrl.ts` já é consumido por Contas a Pagar, Contas a Receber, Movimentações e Conciliação.
- **Implementação:** em `Alertas.tsx:109-119`, montar `?highlight=${alerta.entidade_id}` quando houver id; na ausência de destino resolvível, não renderizar o botão (ajustar a condição de `AlertaComponents.tsx:213`). ~8 linhas.
- **Benefício:** clicar em Resolver leva à linha exata, já destacada; botão que não leva a nada deixa de existir.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — prevenção de erro

### 6. No celular não há como sair da conta, ver alertas nem trocar de empresa
- **Descrição:** tudo o que mora no cabeçalho do desktop (sino, menu da conta com "Sair", seletor de empresa, tema, idioma) simplesmente não existe no celular. Em aparelho compartilhado ou perdido, a sessão fica aberta.
- **Hoje:** `src/components/layout/MainLayout.tsx:66-67` monta o `Header` só no desktop; `src/components/layout/MobileHeader.tsx` tem 26 linhas (Voltar + título) e o drawer renderiza apenas os grupos de navegação (`src/components/layout/sidebar/MobileSidebarDrawer.tsx:74`). O `signOut` vive em `src/components/layout/Header.tsx:306-321`.
- **Implementação:** rodapé fixo no `MobileSidebarDrawer`, abaixo de `<SidebarNavGroups>`: `<EmpresaScopeBar />`, link para `/alertas` com o contador de `useAlertasNaoLidos` e item "Sair" reaproveitando o `ConfirmDialog` de `src/components/ui/confirm-dialog.tsx:323`. Nenhum Header novo.
- **Benefício:** encerrar a sessão, trocar de empresa e ver alertas pelo celular, sem precisar de um computador.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 3.2.3 (navegação consistente)

### 7. Paleta de comandos sem nenhuma porta de entrada por toque
- **Descrição:** a busca de telas e ações só abre por Ctrl+K ou pelo campo do cabeçalho desktop. No celular ela é inalcançável, e a navegação fica limitada a 4 atalhos fixos e a um menu de 92 links.
- **Hoje:** o único disparador é `src/components/layout/Header.tsx:127` (`dispatchEvent(new CustomEvent('open-command-palette'))`), e o Header só monta com `!isMobile` (`MainLayout.tsx:66`). A paleta em si já é responsiva e está montada sempre (`src/App.tsx:66`).
- **Implementação:** ícone de lupa de 44x44 no `MobileHeader.tsx`, à direita do título, com `aria-label="Buscar telas e ações"`, `aria-haspopup="dialog"` e o mesmo `dispatchEvent`. Zero mudança na paleta.
- **Benefício:** no celular, qualquer uma das ~120 telas em um toque e três letras.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 2.4.5; Nielsen — flexibilidade e eficiência

### 10. O menu não abre o grupo da tela em que você está
- **Descrição:** chegando por link, favorito, paleta de comandos ou recarga, o grupo que contém a tela aberta fica fechado e o item ativo invisível — a pessoa perde a referência de onde está e reabre o grupo à mão toda vez.
- **Hoje:** `src/components/layout/sidebar/SidebarNavGroups.tsx:47-57` calcula os grupos abertos só no inicializador do `useState`; a linha 1 não importa `useEffect`, então nada reage a mudança de rota.
- **Implementação:** `useEffect` em `[location.pathname, location.hash]` que faz merge (não reset) marcando como aberto o grupo com item ativo: `setOpenGroups(prev => ({ ...prev, [id]: true }))`. ~6 linhas, um arquivo.
- **Benefício:** o menu sempre mostra o caminho da tela aberta.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — visibilidade do estado do sistema

### 16. Erro em uma tela derruba o sistema inteiro
- **Descrição:** qualquer erro de render em qualquer página substitui a aplicação toda — menu, cabeçalho, trilha, empresa ativa — por um cartão genérico. E "Tentar Novamente" só re-renderiza a mesma rota, que estoura outra vez: a única saída é "Ir para Início", que recarrega e joga fora o cache.
- **Hoje:** único `ErrorBoundary`, na raiz (`src/App.tsx:148-166`); `handleRetry` só limpa estado (`src/components/error/ErrorBoundary.tsx:76-78`) e não observa rota; `handleGoHome` usa `window.location.href` (`:72-74`). Bônus confirmado: `:133` usa `process.env.NODE_ENV`, o único `process.env` do `src`, sem bloco `define` no `vite.config.ts` — risco de a própria tela de erro quebrar em produção.
- **Implementação:** em `src/routes/layoutRoutes.tsx:29-31`, envolver o conteúdo da rota: `<ErrorBoundary key={location.pathname}><Suspense …>{outlet}</Suspense></ErrorBoundary>` — a `key` por pathname já reseta ao navegar. E trocar `process.env.NODE_ENV` por `import.meta.env.DEV` em `ErrorBoundary.tsx:133`.
- **Benefício:** um erro em uma tela deixa de derrubar o sistema: a pessoa continua navegando pelo menu em vez de recarregar e perder o contexto.
- **Impacto / Esforço:** alto / P

### 30. Dois botões Voltar no celular, um deles com 28 px
- **Descrição:** o cabeçalho mobile mostra um Voltar de 44x44 e, logo abaixo, a barra de trilha mostra outro de 28x28 — mesmo rótulo, mesmo destino, empilhados, o de baixo abaixo do alvo de toque recomendado. O comentário do próprio componente afirma que o do cabeçalho "é o único Voltar visível no mobile": o código contradiz o comentário.
- **Hoje:** `src/components/layout/MobileHeader.tsx:18` e `src/components/navigation/ContextualBreadcrumbs.tsx:160`; a barra de trilha não tem nenhuma classe responsiva (`:156`) e `MainLayout.tsx:102` a monta sem checar `isMobile`. Tamanhos em `src/components/navigation/BackButton.tsx:38` (44 px) e `:40,82-85` (28 px).
- **Implementação:** `className="hidden md:inline-flex"` no BackButton de `ContextualBreadcrumbs.tsx:160` (o componente já aplica a classe do call-site no wrapper, `BackButton.tsx:101`) e atualizar o comentário de `BackButton.tsx:31-33`. Uma linha.
- **Benefício:** uma seta de Voltar por tela no celular, com alvo grande, e menos ruído no topo de 120 telas.
- **Impacto / Esforço:** medio / P
- **Referência:** WCAG 2.2 SC 2.5.8; Nielsen — consistência

### 35. Aba ativa não aparece no título do navegador nem na trilha
- **Descrição:** 10 telas guardam a aba em `?tab=`, mas o título da janela e a trilha ignoram a query. Com duas abas do navegador abertas em seções diferentes de Configurações ou Relatórios, as duas têm o mesmo nome; quem usa leitor de tela não ouve onde caiu ao voltar.
- **Hoje:** `src/lib/navigation.ts:273` lê só o último segmento do pathname, e `tabLabels` existe apenas para o padrão `/reforma-tributaria/:tab` (`:216-231`). O título é montado em `src/components/providers/NavigationTracker.tsx:62` com `getRouteLabel(pathname)`; a trilha depende só de `location.pathname` (`ContextualBreadcrumbs.tsx:92-141`).
- **Implementação:** `getRouteLabel(pathname, search?)` com um campo `queryTabLabels` em RouteMeta para as 7 rotas; passar `location.search` em `NavigationTracker.tsx:62`, `ContextualBreadcrumbs.tsx:112` e `MobileHeader.tsx:22`. ~30 linhas em 3 arquivos, nenhuma página alterada.
- **Benefício:** favoritos e histórico passam a dizer "Relatórios · DRE" em vez de só "Relatórios".
- **Impacto / Esforço:** medio / P
- **Referência:** WCAG 2.2 SC 2.4.2

### 36. Compliance & Auditoria não grava a aba na URL
- **Descrição:** a tela lê `?tab=` ao abrir, mas trocar de aba só altera o estado persistido — quem navega pelas 6 abas e copia a URL manda o destinatário para a aba errada. É a tela usada para enviar evidência a contador e auditoria.
- **Hoje:** `src/pages/admin/ComplianceAuditoria.tsx:25` usa `usePersistedState`, `:28-31` é um efeito só de URL→estado e `:47` passa `onValueChange={setTab}`; não há `setSearchParams` no arquivo.
- **Implementação:** substituir por `useUrlTab('financeira', COMPLIANCE_TABS)` com as 6 abas; remove o efeito e a chave persistida.
- **Benefício:** o link da trilha de auditoria aponta para a trilha certa.
- **Impacto / Esforço:** medio / P

### 37. Clientes e Cobranças escolhem a aba por hash lido uma única vez
- **Descrição:** a aba inicial vem de `window.location.hash` na montagem, em componente não controlado: trocar de aba não muda a URL, o Voltar não desfaz, e clicar num link `#scoring`/`#whatsapp` já estando na tela não faz nada.
- **Hoje:** `src/pages/Clientes.tsx:194` e `src/pages/Cobrancas.tsx:123-125`.
- **Implementação:** `useUrlTab('lista', ['lista','scoring'])` e `useUrlTab('dashboard', COBRANCAS_TABS)`, com um efeito único que traduz os hashes antigos para `?tab=` com `replace`.
- **Benefício:** links para Scoring de clientes e WhatsApp de cobrança passam a funcionar sempre.
- **Impacto / Esforço:** medio / P

### 38. "Copiar link desta visão" só existe numa tela de telemetria
- **Descrição:** o recurso está pronto e testado, mas pendurado só num painel de admin. Nenhuma lista financeira oferece o botão — para mandar o que está na tela, hoje é print ou instrução falada.
- **Hoje:** `src/components/admin/telemetry/PerformanceAlertsWeeklyTrend.tsx:168-169` sobre o helper `src/components/admin/telemetry/performance-alerts-deeplink.ts:41` (`buildUrlWithParams`), com testes em `__tests__/performance-alerts-deeplink.test.ts`.
- **Implementação:** promover `buildUrlWithParams` para `src/lib/`, criar `CopiarLinkDaVisaoButton` e pendurá-lo na prop `actions` do `PageHeader` (`src/components/layout/PageHeader.tsx:41,107`) das listas. Depende de #44 e #47 para ter o que copiar.
- **Benefício:** um clique para mandar exatamente a tela ao contador, ao sócio ou ao vendedor.
- **Impacto / Esforço:** medio / P
- **Referência:** Nielsen — flexibilidade e eficiência

### 43. No desktop o Voltar só desfaz aba, página e filtro
- **Descrição:** cada troca de aba, de página de listagem e de período empilha uma entrada de histórico. O Voltar, que é o único do desktop em 120 rotas, passa a desfazer esses cliques um a um: quem visitou 4 abas precisa de 5 cliques para sair da tela. E o rótulo anuncia o nome da tela atual como destino ("Voltar para Configurações", estando em Configurações), o que faz o controle parecer quebrado.
- **Hoje:** `src/hooks/useUrlTab.ts:36` (`replace: false`), `src/hooks/useUrlPage.ts:52`, `src/hooks/useFluxoCaixaPage.ts:28`; `previousNavEntry` compara só a posição na pilha (`src/lib/navigation.ts:430-432`) e `src/hooks/useSmartBack.ts:38` monta o rótulo com `getRouteLabel(prev.pathname)`, ignorando `prev.search`. Consumidores: Integrações, Asaas, Configurações, Relatórios, Demonstrativos, Segurança, BI, Fluxo de Caixa, Contas a Pagar e a Receber.
- **Implementação:** em `useSmartBack.ts:36-38,51-52`, descartar do topo as entradas cujo `pathname` é igual ao atual — se o anterior é a mesma rota, tratar como "sem anterior in-app" e subir para o pai, ou calcular quantos passos voltar e chamar `navigate(-n)`. Não mexer em `useUrlTab`/`useUrlPage`: o histórico de abas é desejado para o Voltar do navegador.
- **Benefício:** o Voltar volta a significar "sair desta tela" em Contas a Pagar, Fluxo de Caixa, Configurações, Relatórios e Integrações.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — consistência; WCAG 2.2 SC 2.4.4

### 44. Filtro, busca e ordenação das listas não vão para a URL
- **Descrição:** nas listas principais só a página fica na URL. Busca, status, centro de custo, aprovação, ordenação e período são estado local: qualquer navegação que remonte a lista devolve os filtros padrão. Quem filtrou "vencidas do centro X, ordenadas por valor", abriu um título e voltou, refaz o filtro inteiro — e não existe link do recorte.
- **Hoje:** `src/hooks/useContasPagarLogic.ts:38-52` (todos em `useState`, só `:53` usa `useUrlPage`) e `src/hooks/useContasReceberLogic.ts:28-47`; ordenação em `src/components/ui/sortable-header.hooks.ts:6-7`; período em `src/components/ui/quick-date-filters.hooks.ts:9-10`. A Conciliação já faz o certo (`src/hooks/useConciliacaoPageState.ts:96-150`).
- **Implementação:** extrair de `useConciliacaoPageState.ts:80-150` um `useUrlFilters(keys, defaults)` genérico (campo em valor padrão sai da URL, `replace` em digitação com o `useDebounce` existente, `push` em troca deliberada) e adotá-lo primeiro em Contas a Pagar e Contas a Receber. Ordenação e período entram pelo mesmo hook, em segunda passada.
- **Benefício:** "fornecedores em atraso acima de 5 mil" passa a ser um link; voltar do detalhe devolve a lista como estava.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — controle do usuário; reconhecer em vez de lembrar

### 45. A pilha de navegação morre num F5
- **Descrição:** a pilha in-app vive só em memória. Um Voltar do navegador depois de uma recarga traz uma chave desconhecida, a pilha é zerada e, sem "anterior", o Voltar abandona o histórico e sobe para a rota-pai genérica: quem estava num lançamento específico volta ao começo do módulo no meio de uma conferência. O projeto já resolveu isso para a rolagem.
- **Hoje:** `src/lib/navigation.ts:396-403` zera `navStack` e `forwardStack` ("POP para chave desconhecida … Reinicia"), com `src/components/providers/NavigationTracker.tsx:94` alimentando a pilha só em memória; precedente de persistência em `src/lib/scrollMemory.ts:6-7,91-98`.
- **Implementação:** espelhar `navStack`/`forwardStack` em sessionStorage no molde do `scrollMemory`: hidratar na primeira chamada de `recordNavEntry` e persistir no `notifyNavStack()` com debounce e no `pagehide` (o listener já existe em `NavigationTracker.tsx:70-75`). Com a pilha hidratada, o POP pós-reload trunca em vez de zerar. Nenhuma mudança em `useSmartBack` nem nos componentes.
- **Benefício:** o Voltar funciona igual antes e depois de recarregar a página.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — previsibilidade do controle de navegação

### 46. 37 telas com abas que se perdem ao recarregar ou compartilhar
- **Descrição:** recarregar, usar Voltar ou mandar o link devolve sempre a primeira aba. Casos de maior tráfego: Notas Fiscais (7 abas, incluindo Contingência e Monitor), Tesouraria, Hub PIX, Alertas, Categorias, Usuários, Vendedores, Bling, Bitrix24, SSO, Insights IA e o bloco tributário inteiro (11 arquivos). Em Conciliação há duas abas aninhadas em estado local.
- **Hoje:** `src/pages/NotasFiscaisAbas.tsx:103` (`<Tabs defaultValue="notas">`), `src/pages/Tesouraria.tsx:12`, `src/hooks/useConciliacaoPage.ts:31-32`; o hook correto existe e já é usado por 10 arquivos (`src/hooks/useUrlTab.ts:10-43`, com valor inválido caindo no padrão e dedupe do duplo-disparo do Radix).
- **Implementação:** nada novo: trocar `useState`/`defaultValue` por `useUrlTab(default, TABS)` tela a tela, como já feito em Demonstrativos (com gate em `src/pages/__tests__/aba-demonstrativos-url.test.ts`). Abas aninhadas usam o 3º argumento de param, como `useFluxoCaixaPage.ts:28`. Priorizar por tráfego: Notas Fiscais, Conciliação, Cobranças, Clientes, Tesouraria, Categorias, Alertas, PIX Hub; o bloco tributário em lote.
- **Benefício:** mandar ao contador o link exato da aba que importa, e recarregar por erro de conexão não joga a pessoa de volta ao começo.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — controle do usuário; WCAG 2.2 SC 2.4.5

### 47. Link compartilhado abre com a empresa de quem recebe
- **Descrição:** a empresa ativa não entra na URL em nenhuma tela financeira. O mesmo link abre números diferentes para cada pessoa, sem nenhum aviso — em multi-empresa é risco de decisão e de lançamento na empresa errada.
- **Hoje:** `src/contexts/EmpresaScopeContext.tsx:26-52` lê `sessionStorage ?? localStorage`, nunca a URL. A única tela que resolve é Contabilidade, com `?empresa=` e fallback no valor persistido (`src/pages/Contabilidade.tsx:60,68`).
- **Implementação:** replicar o padrão de Contabilidade no `EmpresaScopeProvider`: ler `?empresa=` na montagem e, se o usuário tiver vínculo, focar essa empresa via `focusEmpresa` (que já passa pela guarda de não salvos, `:177-195`); sem vínculo, manter a atual e avisar. Quem gera o link (#38) inclui o parâmetro.
- **Benefício:** o link que você manda mostra os mesmos números para quem recebe.
- **Impacto / Esforço:** alto / M
- **Referência:** WCAG 2.2 SC 2.4.8; Nielsen — visibilidade do estado

### 48. Não existe busca de REGISTROS, só de telas
- **Descrição:** não há um único lugar onde se digite o nome de um cliente, o número de uma nota ou a descrição de um título e se chegue ao registro. O caminho é: abrir a tela certa, filtrar, paginar. Para quem atende telefone com um cliente perguntando de um boleto, é o gargalo da navegação.
- **Hoje:** `src/components/command-palette/commandPaletteNavigation.ts:228` itera apenas as chaves do ROUTE_META; `commandPaletteManagement.ts:41-176` é lista fixa. Zero ocorrências de `supabase`/`useQuery` em `src/components/command-palette/`.
- **Implementação:** fase 1 — grupo "Registros" na paleta com `useQuery` e debounce (≥3 caracteres) sobre clientes (nome/CNPJ), contas a pagar e contas a receber (descrição/fornecedor/valor), cada resultado navegando para `/<lista>?highlight=<id>`, que as páginas já consomem via `src/hooks/useHighlightFromUrl.ts`. A chave da query inclui `currentEmpresaId` e o RLS já isola os dados. Fase 2: notas fiscais e boletos — exige índices trigram, migration em PR própria.
- **Benefício:** achar um cliente, um título ou uma nota pelo nome em qualquer tela, sem saber em que módulo ele mora. É o maior ganho diário de toda a navegação.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — reconhecer em vez de lembrar

### 52. Configurações não é hub: lista 4 de 26 telas filhas
- **Descrição:** 26 rotas declaram Configurações como pai (16 delas `/admin/*`), e a página oferece 4 cartões de atalho. Doze painéis que existem e funcionam — SSO, Compliance, Telemetria, Centro SRE, Saúde do Sistema, Saúde das Edge Functions, Auditoria SCIM, Auditoria de IA, Insights de IA, Filtros Compartilhados, Monitor de Bundle, Eventos SSO — só são alcançáveis digitando a URL ou pela paleta.
- **Hoje:** `src/lib/navigation.ts:120-199` (as 26 entradas com `parent: '/configuracoes'`); `src/pages/Configuracoes.parts.tsx:6-31` tem 4 atalhos; a sidebar só tem 4 hrefs `/admin/*`.
- **Implementação:** substituir o array fixo por lista gerada: filtrar `Object.entries(ROUTE_META)` por `meta.parent === '/configuracoes'`, excluir a própria rota, filtrar por `hasRole(meta.requiredRoles)` (mesmo predicado de `commandPaletteNavigation.ts:166-169`) e renderizar em grade agrupada, com ícone de `iconByRoute`. ~40 linhas, um arquivo, nenhuma rota nova. Resolve de graça o #65 dos rótulos divergentes dos atalhos.
- **Benefício:** torna visível o que já foi pago e construído.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — reconhecer em vez de lembrar

### 53. Menu de 92 itens, 41 só de fiscal, sem busca
- **Descrição:** o grupo Fiscal tem 41 itens com 4 subtítulos — uma lista longa de rolagem. Não há campo de busca na sidebar nem no drawer mobile, que reusa o mesmo componente.
- **Hoje:** `src/components/layout/sidebar/sidebarNavGroupsData.ts:44` (51 itens) + `sidebarFiscalNavGroup.ts:28` (41); nenhum `Input` em `src/components/layout/sidebar/*`.
- **Implementação:** `<Input>` no topo de `SidebarNavGroups.tsx` filtrando `group.items` por `label` (que já vem de `getRouteMenuLabel`, `:99`) e forçando todos os grupos abertos enquanto houver texto. ~20 linhas no mesmo arquivo.
- **Benefício:** achar "DARF Consolidado" em três letras em vez de rolar 41 itens.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — reconhecer em vez de lembrar

### 62. Voltar pela trilha nunca restaura a posição de rolagem
- **Descrição:** a memória de rolagem só é consultada quando a navegação é POP. Clicar num ancestral da trilha é PUSH e o fallback do Voltar semântico é REPLACE: nos dois casos a tela vai para o topo. Além disso, na volta a restauração é tentada num único quadro, antes de os dados chegarem, então o navegador trunca o destino justamente nas listas grandes.
- **Hoje:** `src/components/providers/NavigationTracker.tsx:104` (`navigationType === 'POP' ? getScrollPosition(key) : undefined`) e `:105-106` (um único `requestAnimationFrame`), contra o tratamento assimétrico do foco em `:113-134` (MutationObserver + 5 s). Link PUSH na trilha em `ContextualBreadcrumbs.tsx:179-186`; REPLACE em `useSmartBack.ts:65`. *NÃO VERIFICADO em runtime:* a truncagem vem da leitura do código, não de medição de paint.
- **Implementação:** guardar a posição também por rota em `src/lib/scrollMemory.ts` (chave `path:<pathname>`) e aceitá-la em `NavigationTracker.tsx:104` quando o destino for ancestral do anterior; e repetir o `scrollTo` com rAF (ou ResizeObserver) enquanto o documento não alcançar a altura necessária, com o mesmo teto de tempo do foco. Cobrir no teste existente, que hoje mocka o rAF executando na hora.
- **Benefício:** voltar para a lista devolve a tela no ponto em que a pessoa parou.
- **Impacto / Esforço:** medio / M

### 2. Consistência e padrões de UI/UX

### 8. O título da página sai menor que o subtítulo
- **Descrição:** o `<h1>` de 45 telas usa uma classe que não existe, então herda o tamanho do corpo de texto (16 px, peso normal) — enquanto o subtítulo logo abaixo é `text-xl`. O nome da tela fica menor que a frase de apoio. É o que explica 74 páginas terem feito cabeçalho próprio.
- **Hoje:** `src/components/layout/PageHeader.tsx:69` usa `text-display`; `src/index.css` define só `.text-display-xl` (`:582`), `.text-display-lg` (`:586`) e `.text-display-md` (`:590`), e `tailwind.config.ts` não tem chave `fontSize`. O mesmo vale para `text-caption`, usada em 14 arquivos (`PageHeader.tsx:57`, `Header.tsx:137`) e também inexistente.
- **Implementação:** trocar por `text-display-md` em `PageHeader.tsx:69` (padrão de 10 páginas que já usam o token) e definir `.text-caption` no `@layer utilities` do `src/index.css` junto das irmãs. Duas linhas corrigem 45 + 14 pontos de uso.
- **Benefício:** o nome da tela volta a ser a maior coisa da página; o sistema deixa de parecer inacabado.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 1.3.1; Material Design 3 — type scale

### 9. Caixa de vidro vazia no cabeçalho de 33 telas
- **Descrição:** o painel de ações do cabeçalho é renderizado sempre, mesmo quando a página não passa nada — um retângulo flutuante de ~16 px com sombra forte ao lado do título, em 33 das 45 telas que usam o componente.
- **Hoje:** `src/components/layout/PageHeader.tsx:100-109` (border, `shadow-2xl`, `ring-1`, `backdrop-blur-2xl`, `p-2`, sem condicional). Exemplos sem conteúdo: `src/pages/MetasFinanceiras.tsx:11`, `src/pages/admin/InsightsIA.tsx:18`, `src/pages/tributario/DarfConsolidado.tsx:80`.
- **Implementação:** envolver a div em `{(children || actions || showEmpresaSwitcher || showUxValidator) && (…)}`. Duas linhas, nenhuma página alterada.
- **Benefício:** tira um retângulo vazio com sombra que aparece em 33 telas — o detalhe que faz o sistema parecer mal acabado ao ser apresentado.
- **Impacto / Esforço:** alto / P

### 14. A animação de saída mostra o conteúdo da tela NOVA
- **Descrição:** em toda navegação interna a tela nova entra, desliza/desfoca para fora por 350 ms e só então entra de novo — uma piscada dupla que parece defeito de carregamento. É o mesmo defeito que já foi corrigido nas rotas públicas e ficou de pé nas internas.
- **Hoje:** `src/routes/layoutRoutes.tsx:30` usa `<Outlet />` direto no layout protegido; ao re-renderizar o elemento guardado pelo `AnimatePresence mode="wait"` (`src/components/layout/transitions/PageTransition.tsx:18-21`), o `Outlet` lê o contexto atual do router e já renderiza a rota nova. O padrão correto está no mesmo arquivo, com `useOutlet()` e comentário explicando (`:37-44`). *NÃO VERIFICADO em runtime:* conclusão vem da leitura do código e do contrato do `useOutlet`.
- **Implementação:** trocar por `const outlet = useOutlet()` e passar `{outlet}` dentro do `<Suspense>` (o import já existe na linha 7). Teste de regressão no molde de `src/routes/__tests__/layoutRoutes.test.tsx:111-123`.
- **Benefício:** a troca de tela deixa de piscar o mesmo conteúdo duas vezes.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — visibilidade do estado do sistema

### 15. Quase 1,2 s de animação por navegação
- **Descrição:** cada navegação paga 350 ms de saída + 350 ms de entrada e, por cima, um stagger CSS com atrasos de 0,03 s a 0,38 s em cada bloco. A última seção da tela só assenta ~1,2 s depois do clique. São duas camadas de animação de entrada sobre o mesmo conteúdo.
- **Hoje:** `src/components/layout/transitions/presets.ts:4` (`DEFAULT_DURATION = 350`) com `mode="wait"` serializando saída e entrada, sobre `src/index.css:399-426` (`.vela-page-enter`, `velaFade 0.3s`, `velaRise 0.5s`, `nth-child(n + 7) { animation-delay: 0.38s }`), aplicado em `src/components/layout/MainLayout.tsx:113-115`.
- **Implementação:** escolher uma camada: baixar o default do provider (`duration: 180, effect: 'fade'` em `src/App.tsx:155`) e manter o stagger, ou manter o blur-rise e remover `vela-page-enter` do wrapper. Em qualquer caso, reduzir os atrasos a no máximo ~0,15 s no último item.
- **Benefício:** quem abre 30 telas por dia deixa de esperar quase um segundo de enfeite por tela.
- **Impacto / Esforço:** alto / P
- **Referência:** Material Design — 150-300 ms para mudança de tela

### 17. Banner offline promete sincronização que não existe
- **Descrição:** o banner diz "suas alterações serão sincronizadas quando a conexão for restaurada" e, ao reconectar, "Sincronizando suas alterações..." com spinner. Não existe fila de escrita offline no projeto. E o botão "Verificar" espera 2 segundos com `setTimeout` e toca som de sucesso sem contactar nada. Em sistema financeiro isso é pior que não ter nada: a pessoa pode acreditar que um pagamento lançado offline será enviado depois.
- **Hoje:** `src/components/offline/OfflineBanner.tsx:46-53` (`await new Promise(r => setTimeout(r, 2000)); sounds.success()`), `:87-90` (texto da promessa), `:104-113` (botão), `:156-157`; `src/components/layout/MainLayout.tsx:133` monta sem `pendingChanges`, então o contador nunca aparece.
- **Implementação:** trocar o texto de `:88-90` por "Sem conexão — não é possível salvar agora" e `:157` por "Conexão restaurada"; substituir o `handleSync` falso por `verifySupabaseHealth` (já usado em `src/main.tsx:12`) ou remover o botão. Fila de escrita offline de verdade é projeto separado (G).
- **Benefício:** para de prometer que lançamentos feitos sem internet serão enviados sozinhos — risco direto de pagamento "perdido".
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — visibilidade do estado; correspondência com o mundo real

### 31. O ícone da trilha é o próprio separador
- **Descrição:** o mapa de ícones cobre 26 das ~120 rotas; o resto cai em `ChevronRight`, exatamente o glifo do separador da trilha. Na maioria das telas a trilha mostra duas setinhas iguais coladas; no mobile, onde os rótulos dos ancestrais ficam escondidos, viram ícones indistinguíveis.
- **Hoje:** `src/components/navigation/ContextualBreadcrumbs.tsx:113,125` (`iconByRoute[currentPath] ?? ChevronRight`), `src/components/navigation/routeIcons.ts:25-52` (26 rotas), separador também `ChevronRight` em `src/components/ui/breadcrumb.tsx:79`. No mobile o rótulo é oculto por `:185` — mas o nome acessível existe (`aria-label` em `:181`), então não é falha de WCAG 1.1.1, é defeito visual.
- **Implementação:** fallback `undefined` e não renderizar `<Icon>` quando ausente (3 linhas); e trocar `hidden sm:inline` por rótulo sempre visível com `max-w-[6rem] sm:max-w-none truncate` (a lista já é `flex-wrap`). Não mexer em `routeIcons`.
- **Benefício:** trilha limpa em quase todas as páginas, e no celular a pessoa lê em que parte do sistema está em vez de arriscar clique em ícone sem nome.
- **Impacto / Esforço:** medio / P
- **Referência:** Nielsen — design minimalista; WCAG 2.2 SC 2.4.8

### 32. Três elementos flutuantes cobrem a barra inferior do iPhone
- **Descrição:** a barra inferior tem 80 px mais a safe-area (~114 px num iPhone com entalhe). Três overlays se posicionam por cima dela com valores que só contam os 80 px: o indicador de rede/instalação, o botão do Copilot e a barra de ações em massa. A conta certa já existe no repositório, aplicada aos toasts.
- **Hoje:** `src/components/layout/sidebar/MobileBottomNav.tsx:22,24`; `src/components/layout/MainLayout.tsx:139` (`bottom-20`), `src/components/copilot/CopilotGlobalFloat.tsx:168` (`bottom-24`), `src/components/ui/bulk-actions-bar.tsx:69-73`; contraste em `src/App.tsx:74-76` (`calc(5rem + env(safe-area-inset-bottom) + 12px)`).
- **Implementação:** trocar as três classes por `bottom-[calc(5rem+env(safe-area-inset-bottom)+12px)]` (e `6rem` no Copilot), mantendo os prefixos `md:`.
- **Benefício:** no iPhone, tocar em "Expert" deixa de acertar outro controle.
- **Impacto / Esforço:** medio / P
- **Referência:** Apple HIG — Safe Areas

### 33. Painéis laterais sem safe-area e com alça de arraste decorativa
- **Descrição:** Dialog e AlertDialog tratam safe-area; Sheet não trata nenhuma das bordas, e 7 dos 9 Sheets vivos ocupam a tela inteira no celular com o único fechar num X de `top-4 right-4` — atrás da barra de status no iPhone. Pior: Dialog e Sheet desenham a barrinha que significa "arraste para fechar" e nenhum dos dois tem handler de arrasto.
- **Hoje:** `grep safe-area-inset` retorna só `src/components/ui/dialog.tsx:44` e `src/components/ui/alert-dialog.tsx:40`; nada em `src/components/ui/sheet.tsx` (padding `p-6` em `:87`, X em `:99`). Alça sem handler: `dialog.tsx:60-61` e `sheet.tsx:91-95`.
- **Implementação:** espelhar `dialog.tsx:44` no `sheet.tsx` (padding com `env(safe-area-inset-*)` e `top-[calc(1rem+env(safe-area-inset-top))]` no Close); e decidir sobre a alça: cumprir a promessa com `motion.div drag="y"` no padrão já implementado em `src/components/pix-hub/AprovacaoRapidaMobile.tsx:135-139`, ou retirar a barrinha. Subir o alvo do Close a 44 px no mobile.
- **Benefício:** fechar o painel de detalhes no iPhone deixa de exigir tentativa e erro no canto da tela.
- **Impacto / Esforço:** medio / P
- **Referência:** Apple HIG — Sheets; WCAG 2.2 SC 2.5.8

### 34. Três links internos recarregam a aplicação inteira
- **Descrição:** navegação interna feita com âncora HTML crua: o navegador recarrega tudo, perde o cache das consultas, a pilha do Voltar e a aba selecionada — comportamento visivelmente diferente de qualquer outro link do sistema.
- **Hoje:** `src/pages/Configuracoes.tsx:264` (`<a href="/asaas">`), `src/pages/Configuracoes.parts.tsx:49` (os 4 cartões de atalho) e `src/pages/AuditLogsFiltros.tsx:122`.
- **Implementação:** trocar por `<Button asChild><Link to=…></Button>`, padrão do resto do app. 3 arquivos, ~6 linhas.
- **Benefício:** esses atalhos passam a ser navegação instantânea, e o Voltar volta para onde deveria.
- **Impacto / Esforço:** medio / P

### 49. Erro de consulta ainda vira "lista vazia" na maioria das telas
- **Descrição:** o componente certo existe, dá prioridade ao erro sobre o carregamento e oferece "Tentar novamente" refazendo só as consultas que falharam — inclusive com o aviso "os valores não foram exibidos para não parecerem zerados". A adoção é pontual: `QueryBoundary` em uma única página e `QueryErrorState` em 10. Nas demais, uma consulta que falha não distingue "deu erro" de "não há dados" — em tela financeira, zero pode ser lido como saldo real.
- **Hoje:** `src/components/ui/query-boundary.tsx:49-101`; `QueryBoundary` só em `src/pages/Cobrancas.tsx`; `QueryErrorState` em Alertas, Financeiro, Empresas, FluxoCaixa, Boletos, Orcamentos, Vendedores, DashboardEmpresa, OrcamentoEvento e admin/AuditoriaIA; `isError` em 14 arquivos — sobre **209** arquivos `.tsx` não-teste em `src/pages` (denominador corrigido pelo verificador).
- **Implementação:** 3 linhas por tela no padrão de `src/pages/Financeiro.tsx:131`, priorizando Contas a Pagar, Contas a Receber, Conciliação, Tesouraria e Demonstrativos. Para travar: **estender a regra ESLint que já existe** — `eslint-rules/query-handles-error.js`, com teste em `src/lib/__tests__/eslint-query-handles-error.test.ts` — em vez de criar outro gate.
- **Benefício:** falha de rede ou de permissão deixa de aparecer como "não há nada aqui" — ninguém decide olhando um saldo que não carregou.
- **Impacto / Esforço:** alto / M

### 54. Toda tabela financeira forçada a 800 px
- **Descrição:** o primitivo de tabela aplica largura mínima de 800 px em todo o sistema. Num celular de 390 px a pessoa vê ~45% das colunas e precisa arrastar na horizontal para ler qualquer valor, perdendo de vista a coluna de identificação porque nenhuma é fixada. Não existe visão alternativa em cards para nenhuma lista financeira.
- **Hoje:** `src/components/ui/table.tsx:11` (`min-w-[800px]`, comentário "Increased for better scanability") dentro do wrapper `overflow-x-auto` de `:6`; nenhum bloco `md:hidden` em lista financeira.
- **Implementação:** (1) `min-w-full md:min-w-[800px]` em `table.tsx:11`; (2) para Contas a Pagar e a Receber, bloco `md:hidden` com cards (descrição, valor, vencimento, status, ação) reaproveitando `src/components/empresas/EmpresaCardView.tsx`, mantendo a tabela em `hidden md:block`.
- **Benefício:** consultar o que vence hoje pelo celular deixa de exigir arrastar a tela coluna por coluna — é o uso mais comum fora do escritório.
- **Impacto / Esforço:** alto / M
- **Referência:** WCAG 2.2 SC 1.4.10 (Refluxo)

### 56. Nome da tela no menu diverge do título escrito na página
- **Descrição:** ROUTE_META é a fonte do nome no menu, na trilha, no título da aba e no cabeçalho mobile; o `<h1>` é escrito à mão e divergiu em dezenas de casos. A pessoa clica num nome e chega numa tela com outro.
- **Hoje:** pares verificados — `src/lib/navigation.ts:56` "Movimentações" vs `src/pages/Movimentacoes.tsx:212` "Movimentações Financeiras"; `:192` "Alertas" vs `src/pages/Alertas.tsx:179` "Central de Alertas"; `:210` "Integrações" vs `src/pages/Integracoes.tsx:102` "Hub de Integrações"; `:64` "Hub PIX" vs `src/pages/PixHub.tsx:22` "Central PIX"; mais Notas Fiscais, Portal de Tokens, Scoring, Categorias, Monofásico e SSO.
- **Implementação:** nas 45 páginas que já usam `PageHeader`, alinhar o literal ao ROUTE_META (ou corrigir o ROUTE_META, se o nome de negócio for o da página — ele propaga sozinho para menu, trilha, aba e recentes). Opcional e durável: teste que compare `title=` do PageHeader com ROUTE_META e falhe no CI.
- **Benefício:** nome único por tela — é o que permite ensinar o sistema a um funcionário novo sem glossário paralelo, e torna busca e favoritos confiáveis.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — consistência; WCAG 2.2 SC 2.4.6

### 63. Quatro primitivos de sobreposição mortos
- **Descrição:** `ui/modal.tsx`, `ui/drawer.tsx`, `ui/sidebar.tsx` e `ui/wizard.tsx` têm zero importadores (verificado) e são justamente os que aparecem como falha: modal sem foco preso que mexe no `overflow` do body à mão e marca `data-state="closed"` num diálogo aberto; drawer sem safe-area; sidebar é um dos únicos arquivos com `SheetContent` sem título acessível; wizard sem integração com o recuo de passo. O risco é alguém importar pensando que é o primitivo oficial.
- **Hoje:** `src/components/ui/modal.tsx:68,72,89-104`; `src/components/ui/sidebar.tsx:186-198`; `src/components/ui/wizard.tsx:68-398`; `src/components/ui/drawer.tsx` (único consumidor de `vaul`, `package.json:131`).
- **Implementação:** PR `chore:` apagando os quatro e removendo `vaul`; rodar `bun run type-check` e `lint:strict`. Se o dono quiser manter o wizard, decidir antes entre adotá-lo (migrando o SSO) e extrair `StepPills`/`MetaField` para um arquivo compartilhado.
- **Benefício:** a próxima tela não nasce sobre um primitivo sem foco preso, sem safe-area ou sem título acessível só porque o arquivo existia na pasta.
- **Impacto / Esforço:** baixo / P

### 64. 74 páginas com cabeçalho próprio: títulos de text-2xl a text-8xl
- **Descrição:** o tamanho do título muda a cada clique no menu — algumas telas gritam com letra gigante, outras sussurram. Divergem também fonte, ícone e gradiente.
- **Hoje:** 74 arquivos `.tsx` não-teste em `src/pages` com `<h1>` e sem `PageHeader` (contagem corrigida pelo verificador). Exemplos: `src/pages/Contratos.tsx:7` (`text-3xl`), `src/pages/Empresas.tsx:218` (`text-2xl`), `src/pages/Cobrancas.tsx:150` (`text-4xl sm:text-5xl`), `src/pages/Compras.tsx:134` (`text-5xl md:text-6xl`), `src/pages/Demonstrativos.tsx:153` (`text-6xl md:text-7xl lg:text-8xl`).
- **Implementação:** **só depois do #8** (migrar antes piora a tela). Migrar em lotes por módulo, começando pelas 15 mais visitadas que já seguem o molde `text-3xl font-bold tracking-tight` + parágrafo `text-muted-foreground` — troca mecânica por `<PageHeader title subtitle>`. Uma PR por lote de ~8 páginas.
- **Benefício:** o sistema passa a parecer um produto único em vez de dez telas feitas por pessoas diferentes.
- **Impacto / Esforço:** alto / G
- **Referência:** Material Design 3 — type scale

### 3. Acessibilidade e inclusão

### 11. Sidebar recolhida: todos os links do menu ficam sem nome
- **Descrição:** no modo estreito o rótulo deixa de ser renderizado e sobra o ícone, que não tem `aria-hidden` nem título; o Tooltip do Radix não dá nome ao gatilho. Cada link do menu principal é anunciado como "link" sem texto. O estado recolhido é persistido, então quem recolhe uma vez fica sem menu utilizável em todas as sessões.
- **Hoje:** `src/components/layout/sidebar/SidebarNavGroups.tsx:123-125` (`{!collapsed && (<span>…)}`), ícone sem `aria-hidden` em `:117-122`, `TooltipTrigger asChild` em `:143-149`; o estado vem de `MainLayout.tsx:35`. O teste existente só exercita `collapsed={false}`.
- **Implementação:** `aria-label={collapsed ? translatedLabel : undefined}` no `<Link>` de `:103` e `aria-hidden="true"` no `<Icon>` de `:117`; caso `collapsed={true}` em `SidebarNavGroups.test.tsx` com `getByRole('link', { name: 'Contas a Pagar' })`.
- **Benefício:** usuário cego ou com baixa visão volta a navegar pelo menu — hoje o menu inteiro é silencioso para ele.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 2.4.4 (A), SC 4.1.2 (A)

### 12. Sidebar recolhida: botão de grupo sem nome e sem estado
- **Descrição:** o botão que abre/fecha cada seção do menu existe em duas versões; a expandida está correta, a recolhida é só um ícone, sem nome acessível e sem informar se o grupo está aberto.
- **Hoje:** `src/components/layout/sidebar/SidebarNavGroups.tsx:173-183` (sem `aria-label`/`aria-expanded`) contra `:190-193` (com `aria-expanded` e `aria-controls`).
- **Implementação:** copiar os dois atributos para o botão de `:173` e `aria-label={translatedGroupLabel}` + `aria-hidden="true"` no `<GroupIcon>`.
- **Benefício:** quem usa leitor de tela sabe qual seção está sob o cursor e se está aberta.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 4.1.2 (A)

### 13. Telas públicas sem região principal, sem atalho e login sem h1
- **Descrição:** a casca pública não monta skip links nem um `<main>`. Consequências: não há atalho para pular a decoração até o formulário; o `NavigationTracker` procura `#main-content` e nunca acha, então roda 5 s e desiste deixando o foco no `body`; e a tela de login não tem `<h1>` — o título visível é um `CardTitle`, que renderiza `<h3>`.
- **Hoje:** `src/routes/layoutRoutes.tsx:42-45` (`LayoutPublico` = só `PageTransition`); `SkipLinks` só em `src/components/layout/MainLayout.tsx:59`; `src/pages/Auth.tsx:79` é `<h2>` e `:107` é `CardTitle` (`src/components/ui/card.tsx:33`). A regra `region` do axe está desligada (`src/test/a11y/critical-pages.test.tsx:53`), então o CI não pega.
- **Implementação:** envolver o outlet público em `<main id="main-content" tabIndex={-1}>` e montar `<SkipLinks navTarget="#main-content" />`; promover o título do formulário a `<h1>`; reativar a regra `region` do axe depois.
- **Benefício:** a porta de entrada do sistema passa a ser navegável e identificável por leitor de tela — hoje ela não anuncia título nem oferece atalho ao formulário.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 2.4.1 (A), SC 1.3.1 (A), SC 2.4.6 (AA)

### 61. Botões de ação em linha de tabela com 28-32 px
- **Descrição:** o design system expõe `icon-sm` com 32 px e as telas usam ainda `h-7 w-7` (28 px) e `h-6 w-6` em botões de ação de linha. Como as tabelas no celular já exigem arrasto horizontal, esses alvos ficam perto da borda de um container em movimento: erro de toque somado a scroll acidental abre o registro errado ou dispara a ação da linha vizinha. O Voltar do cabeçalho mobile foi corrigido para 44 px e documenta a regra; o resto do app não seguiu.
- **Hoje:** `src/components/ui/button.variants.ts:27-29`; `src/components/nfe/AlertasRejeicao.tsx:388,400`, `src/components/contabilidade/sped-contabil/SpedHistoricoRow.tsx:90`, `src/components/ui/bulk-actions-bar.tsx:95` (menor justamente na versão mobile). Nenhuma regra `@media (pointer: coarse)` em `src/index.css`.
- **Implementação:** piso global por tipo de ponteiro — uma regra em `src/index.css` (`@media (pointer: coarse) { button, [role="button"], a[href] { min-height: 44px; min-width: 44px } }`, restrita a controles só-ícone) ou variante `pointer-coarse:` nos tamanhos `icon`/`icon-sm`. Corrige ~380 pontos sem tocar em 380 arquivos; depois ajustar à mão os `h-6`/`h-7` escritos em `className` com `p-0`.
- **Benefício:** menos toques errados em telas de lançamento e de fiscal.
- **Impacto / Esforço:** medio / M
- **Referência:** WCAG 2.2 SC 2.5.8 (AA) e SC 2.5.5 (AAA); Apple HIG 44 pt; Material 48 dp

### 4. Otimização de fluxos complexos

### 2. Exclusão de faturamento mensal e de folha em um clique
- **Descrição:** o botão de lixeira dispara a exclusão direto na mutação, sem nenhum diálogo. São os dados que alimentam o Fator R e a decisão de regime tributário — a própria tela diz "base para Fator R". Um toque errado apaga um mês de histórico sem volta.
- **Hoje:** `src/components/tributario/historico/FaturamentoTab.tsx:215-221` (`onClick={() => deleteFaturamento.mutate(f.id)}` num `Button variant="ghost" size="icon-sm"`) e `src/components/tributario/historico/FolhaTab.tsx:197`. O hook de confirmação já existe e tem 13 consumidores (`src/hooks/useConfirm.tsx:25-60`).
- **Implementação:** nos dois arquivos, `const { confirmar, confirmDialog } = useConfirm()`, trocar o `onClick` por `confirmar({ title: 'Excluir o faturamento de MM/AAAA?', description: 'Esse mês deixa de contar no Fator R e na recomendação de regime.', variant: 'danger' }, () => deleteFaturamento.mutate(f.id))` e renderizar `{confirmDialog}`. ~6 linhas por arquivo.
- **Benefício:** evita apagar sem volta um mês de receita ou de folha e distorcer a recomendação de regime da empresa.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 3.3.4 (Error Prevention — Legal, Financial, Data)

### 18. Wizard de SSO salva provedor com campos obrigatórios em branco
- **Descrição:** os passos avançam sem validar. O passo 1 marca Discovery URL, Client ID e nome do secret com asterisco, mas o botão Próximo só exige o nome, e o bloqueio final não recebe esses campos. Dá para salvar um provedor incompleto, que só falha quando um funcionário tenta entrar.
- **Hoje:** `src/components/admin/sso/SSOWizardDialog.tsx:261` (`disabled={(step === 0 && !preset) || (step === 1 && !form.nome)}`); rótulos com `*` em `SSOStepConexao.tsx:53,62,69`; `useSSOConsistency` recebe sete campos, nenhum deles `discovery_url` ou `client_id` (`:110-118`); `useSSO.ts:111-139` grava sem validar.
- **Implementação:** checagem por tipo em `:261` e no `disabled` do Salvar (`:268`): OIDC exige `nome && discovery_url && client_id && client_secret_ref`; SAML exige `nome && (metadata_xml || (sso_url && x509_cert))`.
- **Benefício:** evita publicar um login corporativo quebrado que só é descoberto quando alguém não consegue entrar.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 3.3.1 e 3.3.3

### 19. Mapeamentos de grupo vazam de um provedor SSO para outro
- **Descrição:** ao abrir em modo edição, os mapeamentos grupo→perfil só são substituídos quando o provedor novo tem mapeamentos. Editar um provedor com mapeamentos, fechar e abrir outro sem nenhum mantém a lista do primeiro na tela — e salvar grava no provedor errado.
- **Hoje:** `src/components/admin/sso/SSOWizardDialog.tsx:72-78` (`if (existingMappings?.length)`, sem ramo de reset; o `setRoleMappings([])` só existe no ramo de criação, `:67`); `useSSO.ts:94-108` devolve `[]` para provedor sem mapeamento; a gravação é `:104-106`.
- **Implementação:** sempre sincronizar — `setRoleMappings((existingMappings ?? []).map(…))` condicionado a `existingMappings !== undefined`, mais `setRoleMappings([])` no ramo `if (editing)` de `:51-53`.
- **Benefício:** impede conceder perfil de administrador a grupos do provedor de identidade errado — acesso indevido a dados financeiros, difícil de perceber porque a tela mostra os mapeamentos como se fossem daquele provedor.
- **Impacto / Esforço:** alto / P

### 21. Aprovar pagamento por gesto é irreversível e sem confirmação
- **Descrição:** arrastar o card para a direita aprova direto; arrastar para a esquerda abre um diálogo pedindo motivo obrigatório. O caminho que libera dinheiro é o de menor atrito e não tem desfazer; o conservador tem duas barreiras.
- **Hoje:** `src/components/pix-hub/AprovacaoRapidaMobile.tsx:66-76` (direita → `handleAprovar`), `:41-49` (muta sem confirmação) contra `:51-64,228-240` (rejeição com motivo).
- **Implementação:** em `handleDragEnd` (`:68`), abrir o `ConfirmDialog` existente com descrição, fornecedor e valor. O botão "Aprovar" explícito (`:215-222`) pode continuar direto — é toque intencional num alvo rotulado.
- **Benefício:** um gesto errado no ônibus deixa de liberar um pagamento.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — prevenção de erros; WCAG 2.2 SC 3.3.4

### 22. Falha na exclusão só aparece no log
- **Descrição:** quando a exclusão roda no fechamento do aviso e o banco recusa (RLS, chave estrangeira, conflito), o erro é capturado e só registrado no logger. A pessoa já viu "removido", o aviso já sumiu, e nada indica que a exclusão falhou — acredita que um título foi excluído quando ele continua ativo.
- **Hoje:** `src/lib/toast-with-undo.tsx:41-45` (`catch { logger.error('Error on confirm:', error) }`, sem `toast.error`).
- **Implementação:** acrescentar `toast.error('Não foi possível concluir a remoção', { description: … })` no `catch`, mantendo o logger. Duas linhas.
- **Benefício:** a pessoa descobre na hora, em vez de só na conciliação do mês.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — ajudar a reconhecer e recuperar de erros

### 23. Transferência Pix confirma com um clique, sem digitação
- **Descrição:** o envio de Pix mostra valor e chave na confirmação (bom), mas usa a primitiva que não oferece confirmação por digitação. O formulário (chave, valor) também não participa da guarda de não salvos. Dinheiro que sai por Pix não volta e não há estorno no front.
- **Hoje:** `src/components/asaas/TransferenciaPixDialog.tsx:187-196` usa `ConfirmationDialog`, cujas props não têm `confirmationText` (`src/components/ui/confirmation-dialog.tsx:22-34`). O mecanismo **já existe** em `src/components/ui/confirm-dialog.tsx:28,205-218` e está em uso em `src/components/nfe/CancelamentoNFe.tsx:282` e `InutilizacaoNFe.tsx:342`.
- **Implementação:** trocar para o `ConfirmDialog` existente passando o valor formatado ou os 4 últimos caracteres da chave como texto a digitar. ~5 linhas. Não criar prop nova.
- **Benefício:** impede um Pix enviado por engano para a chave errada — perda de caixa sem recuperação.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 3.3.4

### 24. Escape, X e clique fora furam a guarda em três fluxos que a declaram
- **Descrição:** esses componentes chamam a guarda, então o Voltar e os links pedem confirmação — mas o `onOpenChange` do diálogo vai direto para o fechamento. O mesmo trabalho é protegido por um caminho e descartado por outro.
- **Hoje:** `src/components/admin/sso/SSOWizardDialog.tsx:157` e `src/components/contabilidade/SpedEcdWizard.tsx:135` passam `onOpenChange={onOpenChange}` cru (com guarda declarada em `:148` e `:71`); `src/components/quick-create/QuickCreateModal.tsx:111-118` fecha e limpa sem confirmar. O padrão certo, com o motivo no comentário, está em `src/components/contas-pagar/ContaPagarForm.tsx:75-87`.
- **Implementação:** copiar o `requestClose` de `ContaPagarForm.tsx:80-87` nos três e usá-lo no `onOpenChange`, reaproveitando o AlertDialog global (não criar diálogo próprio). ~5 linhas por arquivo.
- **Benefício:** um Escape acidental deixa de apagar um provedor SSO meio configurado, uma revisão de SPED ECD ou um lançamento começado.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — controle e liberdade do usuário

### 25. Rascunho do SPED ECD nunca é apagado
- **Descrição:** o rascunho só sai do armazenamento depois de 7 dias. Gerar o arquivo, baixar e registrar a transmissão não limpam nada: dentro da mesma semana o wizard reabre no passo 2 com "Rascunho de dd/MM", como se a entrega estivesse pendente. O ECF já apaga. Risco: gerar e transmitir o ECD duas vezes para o mesmo ano.
- **Hoje:** `src/components/contabilidade/useSpedEcdRascunho.ts:31-68` — o único `removeItem` é a expiração por prazo (`:43`), e o hook não expõe limpeza. Contraste: `sped-ecf-wizard/useSpedEcfWizardState.ts:160-172`.
- **Implementação:** exportar `apagarRascunho()` espelhando o ECF e chamá-la em `SpedEcdWizard.tsx:112-120`, dentro do `handleGerar`, depois de `setStep(3)`. Caso novo em `__tests__/useSpedEcdRascunho.test.ts`. Na mesma PR, dar ao aviso de rascunho o botão "Começar do zero" que o ECF tem (`SpedEcdWizardBits.tsx:142-153`).
- **Benefício:** o contador para de reabrir uma obrigação já entregue achando que falta algo.
- **Impacto / Esforço:** alto / P

### 26. Dois onboardings concorrentes rodam juntos
- **Descrição:** dois tours estão montados lado a lado e disparam sozinhos. Abrem boas-vindas com o mesmo texto, têm 4 e 8 passos, destacam elementos diferentes e guardam progresso em lugares diferentes — um no navegador, outro por usuário no banco. Quem concluir um continua sendo abordado pelo outro.
- **Hoje:** `src/components/layout/MainLayout.tsx:127` (`<GuidedTour />`) e `:130` (`<OnboardingTour />`), ambos sem condição; `GuidedTour.tsx:16-41,60-69,233` e `OnboardingTour.tsx:5-51,61-73`.
- **Implementação:** ficar com o tour de progresso no servidor (que já tem retomada testada) e remover `<GuidedTour />` de `MainLayout.tsx:127` e o import de `:13`. Se os 4 destaques do outro forem desejados, movê-los como itens de `STEPS` apontando para os mesmos seletores `[data-tour=…]`.
- **Benefício:** o primeiro contato deixa de ser duas apresentações empilhadas, e o "já vi isso" passa a valer em qualquer computador.
- **Impacto / Esforço:** alto / P

### 39. Criação Rápida não cria nada
- **Descrição:** o botão diz "Criar e Continuar", mostra spinner e navega — mas nenhum registro é gravado e os dados digitados são perdidos. O modal está montado em toda a aplicação, pela barra lateral.
- **Hoje:** `src/components/quick-create/QuickCreateModal.tsx:120-135` — `// Simular delay para feedback visual`, `await new Promise(r => setTimeout(r, 500))` e `navigate(entity.route, { state: { quickCreate: dados } })`; `grep quickCreate` fora de `src/components/quick-create/` retorna zero consumidores.
- **Implementação:** duas opções. (a) Consumir o payload: nas 5 páginas de destino, ler `useLocation().state?.quickCreate` e abrir o diálogo de cadastro pré-preenchido. (b) Se o escopo é só atalho, remover o passo de formulário (`:176-284`) e trocar o rótulo. Em qualquer caso, apagar o `setTimeout(500)`.
- **Benefício:** hoje quem usa o atalho digita descrição e valor, vê "Criar e Continuar" e cai numa tela vazia sem nada criado — retrabalho garantido e desconfiança no sistema.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — consistência entre rótulo e ação

### 40. Dez diálogos de dinheiro perdem o que foi digitado
- **Descrição:** os diálogos de baixa, desconto, conciliação manual, split, cobrança e NF-e não declaram trabalho não salvo. Voltar no Android, X ou clique no overlay fecham e descartam tudo em silêncio. É o caso que mais gera retrabalho e lançamento errado no fechamento do mês.
- **Hoje:** verificado linha a linha, nenhum está entre os 12 consumidores da guarda — `src/components/nfe/NovaNFeForm.tsx:59`; `src/components/contas-pagar/RegistrarPagamentoDialog.tsx:131,242`; `src/components/contas-receber/RegistrarRecebimentoDialog.tsx:86,182`; `src/components/conciliacao/ConciliacaoManualDialog.tsx:59,142`; `ConciliacaoSplitDialog.tsx:51,164`; `src/components/contas-receber/VincularManualmenteDialog.tsx:51,131`; `AplicarDescontoDialog.tsx:32,70`; `EnviarCobrancaDialog.tsx:82`; `src/components/conciliacao/RegrasConciliacaoPanel.tsx:232,350`. Padrão correto: `src/components/contas-pagar/ContaPagarForm.tsx:72`.
- **Implementação:** uma linha por arquivo. Nos de react-hook-form sai de graça: `useUnsavedChangesGuard(open && form.formState.isDirty)`. Nos de `useState`, derivar um booleano local (`open && splits.length > 0`; `open && valor !== ''`). Somar o `requestClose` do #24. Uma PR por módulo (contas a receber, conciliação, NF-e). Mesma lista estendida: Transferência, Pedido de Compra, Acordo de Parcelamento, Categoria, Centro de Custo, Pagamento Recorrente, Empresa.
- **Benefício:** quem está no meio de uma baixa, de um rateio ou de uma NF-e com dez itens passa a receber "Descartar alterações não salvas?" em vez de perder o trabalho.
- **Impacto / Esforço:** alto / M
- **Referência:** WCAG 2.2 SC 3.3.4; Nielsen — prevenção de erro

### 41. A guarda de não salvos é um único interruptor global
- **Descrição:** o provider guarda o estado sujo num único booleano e cada consumidor escreve nele, inclusive um `false` ao desmontar. Como vários ficam montados ao mesmo tempo — e a Criação Rápida está montada em TODA a aplicação pela barra lateral — o último a escrever ganha: a pessoa digita um lançamento, abre e fecha a criação rápida, navega e perde o lançamento sem nenhum aviso.
- **Hoje:** `src/components/navigation/UnsavedGuardProvider.tsx:30` (`dirtyRef = useRef(false)`) e `:68-76` (retira a sentinela quando cai); `src/components/navigation/unsaved-guard-context.ts:19-25`; `src/components/layout/sidebar/QuickCreateButton.tsx:51`; irmãos sempre montados em `src/pages/ContasReceberConteudo.tsx:170,227`. Nenhum teste cobre dois formulários sujos.
- **Implementação:** trocar o booleano por registros com chave: `setDirty(id, dirty)` usando `useId()`, e no provider um `Map<string, boolean>` com `isDirty = algum true`. A sentinela entra quando o conjunto deixa de estar vazio. Diff contido em dois arquivos, nenhum consumidor muda de assinatura. Acrescentar teste de dois formulários simultâneos.
- **Benefício:** o aviso só desaparece quando realmente não há nada pendente.
- **Impacto / Esforço:** alto / M
- **Referência:** WCAG 2.2 SC 3.3.4

### 42. Exclusão com "Desfazer" só executa quando o aviso fecha
- **Descrição:** ao clicar em excluir o sistema escreve "removido", mas a linha continua na tela e nada foi apagado; a exclusão só roda ~5 s depois, no fechamento do aviso. Se a pessoa navegar, fechar a aba ou recarregar nesse intervalo, a exclusão nunca ocorre. E o "Desfazer" de empresa reativa uma empresa que nunca foi desativada. O diálogo, por cima, diz "Exclusão Irreversível" e mostra carregamento que não corresponde a nada.
- **Hoje:** `src/lib/toast-with-undo.tsx:39-47,54-71` (`onConfirm` dentro do `onDismiss`); `src/hooks/useContasReceberLogic.ts:174-191` e `useContasPagarLogic.ts:255-265` (`onRestore` só invalida cache); `src/pages/Empresas.tsx:131-140`; texto em `src/pages/ContasReceberConteudo.tsx:216-224`.
- **Implementação:** inverter a ordem — executar `onDelete` imediatamente e usar o "Desfazer" para reinserir/reativar a partir do backup que já existe. Alternativa de diff menor: manter a exclusão diferida, esconder a linha enquanto o aviso está aberto e disparar `onConfirm` no `beforeunload` e na troca de rota. Depois, alinhar o texto ao comportamento ("Você terá 5 segundos para desfazer") e remover o indicador de carregamento falso.
- **Benefício:** acaba o caso de ver "conta removida", sair da tela e encontrar a conta de volta — ou achar que excluiu um título que continua cobrando.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — visibilidade do estado do sistema

### 50. Baixa em massa: minutos de gravação sem indicador de progresso
- **Descrição:** a barra de progresso cobre só a análise do arquivo (três valores fixos). A parte longa — o laço que liquida título por título — mostra apenas um spinner no botão, sem "X de N" nem tempo estimado. Numa baixa de centenas de títulos o operador fica minutos sem saber se travou, recarrega no meio e precisa conferir à mão o que entrou.
- **Hoje:** `src/components/contas-receber/BaixaAutomaticaDialog.tsx:225-249` (`setProgress(0/50/100)`), `:377` (o laço de gravação, sem nenhum `setProgress`), `:873-886` (só `Loader2`).
- **Implementação:** reaproveitar o padrão do import de CSV: estado `{done, total}` incrementado no laço de `:377` e `<Progress>` + "N de M títulos baixados" no rodapé do preview, com o componente de `import-lancamentos-csv/ResultStep.tsx:53-110`.
- **Benefício:** ver "baixando 312 de 540" elimina o recarregamento e a conferência manual.
- **Impacto / Esforço:** alto / M
- **Referência:** Nielsen — visibilidade do estado (operações > 10 s pedem progresso determinado)

### 51. Importar extrato fecha o diálogo antes da gravação
- **Descrição:** ao confirmar, a gravação é disparada sem aguardar e o diálogo fecha na mesma hora. Não há progresso nem tela de resultado com gravados/duplicados/falhas, e o `catch` é vazio: o responsável pela conciliação não sabe quantas transações entraram.
- **Hoje:** `src/components/conciliacao/ImportarExtratoDialog.tsx:245-270` (`handleClose()` logo após registrar o `.then/.catch`). Compare com `ImportLancamentosCSVDialog.tsx:171-222`, que aguarda, alimenta o progresso e abre o resultado com falhas e retomada.
- **Implementação:** aguardar a promessa antes de fechar, manter o diálogo num estado `importing` com `<Progress>` + contador e, ao terminar, mostrar o resultado com botão Fechar — espelhando o `ResultStep`. Na mesma PR, incluir `step === 'processing'` na guarda de `:64,82` (hoje fechar durante a gravação é liberado, ao contrário dos outros dois importadores).
- **Benefício:** deixa de ser preciso abrir a tela de transações para descobrir se o extrato entrou e quantas linhas duplicaram.
- **Impacto / Esforço:** alto / M

### 5. Testes, métricas e validação

### 27. Rota 404 só vai para o console
- **Descrição:** a página 404 registra a rota apenas no logger, que é um invólucro de `console` sem transporte para servidor. Não há como saber quais URLs estão quebradas em produção nem se um link interno antigo aponta para rota removida. Hoje só se descobre quando alguém reclama.
- **Hoje:** `src/pages/NotFound.tsx:15-17` (`logger.warn('404: rota não encontrada:', location.pathname)`); `src/lib/logger.ts:4-39` só usa console.
- **Implementação:** acrescentar `reportUxMetric('rota_404', 1)` no `useEffect` existente (2 linhas). A URL já é higienizada por `urlSanitizada` (`src/lib/telemetry.ts:114-121`), então nada sensível vaza.
- **Benefício:** lista de links quebrados do sistema, ordenada por frequência, sem ninguém reportar.
- **Impacto / Esforço:** alto / P

### 28. Tela branca após deploy é silenciada de propósito
- **Descrição:** quando uma publicação invalida os chunks de uma aba aberta, o handler chama `preventDefault()` explicitamente para o erro não chegar à telemetria. O problema de UX mais agressivo do sistema — tela vazia ou recarga forçada no meio do trabalho — tem zero contagem: não se sabe se acontece 2 ou 200 vezes por semana, nem em quais telas.
- **Hoje:** `src/lib/preload-error-reload.ts:62` com o comentário de `:60-61`; os três ramos registram só no logger (`:68,91`).
- **Implementação:** `reportUxMetric('chunk_error', 1, ramo)` nos três ramos (recarga, laço anti-reload e caso com alterações não salvas). 3 linhas. Não usar `reportError`, que reabriria a poluição que o `preventDefault` resolveu.
- **Benefício:** mostra quantas pessoas por semana levam tela branca depois de uma publicação, e em qual tela.
- **Impacto / Esforço:** alto / P

### 29. O evento de Voltar existe, está completo e nunca é gravado
- **Descrição:** o hook já monta o payload perfeito de indicador — de onde, para onde, por qual método e se havia tela anterior no app. Mas isso só entra num anel de 20 posições em memória, enviado ao banco apenas junto de um erro de JavaScript. E o anel é inundado por breadcrumbs de consulta ao banco, que expulsam o evento em segundos. Nenhum dos indicadores de navegação é mensurável hoje.
- **Hoje:** `src/hooks/useSmartBack.ts:53-58` (`addBreadcrumb('nav_back', { from, to, method, inApp })`); `src/lib/telemetry.ts:21,57-62` (anel de 20 com `shift`) e `:250-252` (envio só dentro de `reportError`); `src/integrations/supabase/client.ts:27` grava um breadcrumb em todo `.from()`. Zero ocorrências de `page_view` no `src`.
- **Implementação:** exportar `reportUxMetric(name, value, rating?, navigationType?)` em `src/lib/telemetry.ts`, empilhando na `perfQueue` que já existe (fila, debounce e flush de unload inalterados) e gravando em `frontend_performance_logs`, cuja estrutura **aceita isso sem migration** (`metric_name TEXT` sem CHECK, `rating` e `navigation_type` livres, policy de INSERT só exigindo sessão). Chamar em `useSmartBack.ts:53`, no `NavigationTracker` depois do filtro de rotas não rastreadas (para `page_view`) e nos #27/#28. Restrição a respeitar: `frontend_error_logs` **não** serve, porque tem CHECK de severity em `('error','warning','critical')` e misturar evento informativo estragaria o painel de erros que dispara alerta. Normalizar a URL por rota (exportar `routeTemplate(pathname)` reaproveitando o laço de `getRouteMeta`) para não explodir a cardinalidade com IDs. ~15 linhas em 2 arquivos.
- **Benefício:** passa a existir número para o que hoje é opinião: em quais telas se usa o Voltar, de que forma, e quantas vezes ele falha em achar a tela anterior.
- **Impacto / Esforço:** alto / P

### 57. Zero cobertura de navegador real para o Voltar em modal
- **Descrição:** o gerenciador de histórico faz malabarismo com `pushState`/`back`/`forward` e depende de três esperas de 150 ms e de um teto de 1000 ms. Toda a verificação são 5 testes em jsdom, onde `history.back()` é praticamente síncrono e não há coalescência de pops — o próprio código cita o bug do WebKit como motivo de emitir um back por evento. Nenhum teste de navegador abre um modal e aperta Voltar.
- **Hoje:** `src/components/navigation/ModalHistoryManager.tsx:80-88,194-200,214-220`; `src/lib/unsaved-guard.ts:72`; `src/components/navigation/__tests__/ModalHistoryManager.test.tsx:130-223` (5 casos); 8 arquivos e2e usam diálogo e nenhum usa `goBack()`.
- **Implementação:** `e2e/voltar-fecha-modal.e2e.ts` com 5 cenários: (1) formulário de conta a pagar + `goBack()` → diálogo fecha, URL igual; (2) leitor de código de barras sobre o formulário + dois `goBack()` → fecha de dentro para fora; (3) formulário sujo + `goBack()` → aparece o descarte; (4) wizard SPED ECD no passo 2 + `goBack()` → recua um passo e o diálogo continua aberto; (5) recarregar com modal aberto + `goBack()` → não fica em entrada morta. Reaproveitar as fixtures de `e2e/contas-pagar.e2e.ts`. Acrescentar também o teste de ordem dos listeners (#137).
- **Benefício:** hoje qualquer mexida nessa área pode quebrar o Voltar no celular sem ninguém notar até o usuário reclamar.
- **Impacto / Esforço:** alto / M

### 58. O E2E de navegação existe e não bloqueia merge
- **Descrição:** os três cenários certos do Voltar já estão escritos (volta in-app restaurando a URL com filtro, entrada direta subindo para o pai sem crescer o histórico, Alt+← igual ao botão). Mas a spec não está em nenhum config bloqueante, então cai no job de quarentena, que é não-bloqueante e não roda em PR. E ela pula em silêncio sem credenciais, o que não se distingue de "passou".
- **Hoje:** `e2e/navegacao-voltar.e2e.ts` (83 linhas, 3 testes), `:14,29` (skip sem credenciais); não consta no `testMatch` de `playwright.critical.config.ts:17`, `playwright.destructive.config.ts:15` nem `playwright.financeiro.config.ts:59-69`; `.github/workflows/ci.yml:770,775,799` (`continue-on-error: true`, `github.event_name != 'pull_request'`).
- **Implementação:** **decisão do dono — mexe em CI (regra 6.6).** Converter a spec para o padrão offline das specs de financeiro (hoje ela exige sessão real, e o config só aceita spec offline) e acrescentar `'**/navegacao-voltar.e2e.ts'` ao `testMatch` de `playwright.financeiro.config.ts`. A conversão elimina o skip de uma vez.
- **Benefício:** o Voltar é a função de navegação mais usada; hoje pode quebrar numa alteração e só ser descoberto em produção.
- **Impacto / Esforço:** alto / M

### 59. Painel de KPIs de navegação
- **Descrição:** não existe painel nenhum de navegação. A página de telemetria é plana, já importa 15 painéis independentes e já está protegida por papel de administrador — acrescentar um custa um import e uma linha de JSX.
- **Hoje:** `src/pages/AdminTelemetria.tsx:6-20`; rota em `src/routes/adminRoutes.tsx:86-91`; o export CSV/PDF existente cobre só `query_telemetry`, então o painel novo não ganha export de graça.
- **Implementação:** `src/components/admin/telemetry/NavegacaoPanel.tsx` com 4 cartões e 1 tabela, consumindo uma RPC agregadora `get_nav_kpis(p_desde, p_limit)` no molde exato de `get_frontend_error_groups` (SECURITY DEFINER + checagem de papel + GROUP BY + LIMIT). Cartões: telas com mais Voltar; % de Voltar que sobe para o pai em vez de voltar in-app (o indicador de hierarquia errada); sessões com Voltar repetido; 404 e tela branca por deploy na semana. Tabela: top 20 telas por visita com tempo médio até a primeira ação. Não repetir o padrão de buscar linhas cruas sem `limit` do painel de Web Vitals (`PerformanceMetrics.tsx:12-24`), cuja média já é de amostra truncada em silêncio — restringir aquele painel a `.in('metric_name', ['LCP','INP','CLS','FCP','TTFB'])` na mesma PR. Migration via `supabase_db_query` + arquivo em `supabase/migrations/`, PR deixada aberta para o dono.
- **Benefício:** o dono abre uma tela que já usa e vê, em linguagem direta, onde as pessoas se perdem, onde o sistema deu tela branca e qual tela tem mais gente.
- **Impacto / Esforço:** alto / M

### 60. Voltar repetido e tempo até a primeira ação
- **Descrição:** a pilha de navegação guarda chave, caminho e query — sem horário. Então "três Voltares em 10 segundos" (o sintoma mais direto de hierarquia errada) e "tempo da abertura da tela até a primeira interação" não podem ser derivados no cliente sem mudar uma estrutura usada pelo Voltar semântico e por 5 consumidores.
- **Hoje:** `src/lib/navigation.ts:325-329` (`{ key, pathname, search }`); `recordNavEntry` (`:369-414`) não registra tempo.
- **Implementação:** não tocar na estrutura (risco de regressão no Voltar por ganho zero). Voltar repetido se calcula no servidor pelo `created_at` dos eventos: 3+ do mesmo usuário em janela de 10 s, na RPC do #59. Tempo até a primeira ação se mede no `NavigationTracker`: `performance.now()` na troca de rota e, no primeiro `pointerdown`/`keydown` dentro de `#main-content`, emitir `reportUxMetric('tempo_1a_acao', ms)` e remover o listener. ~20 linhas em um arquivo.
- **Benefício:** aponta as telas onde a pessoa se perde e insiste no Voltar, e onde a tela demora a ficar utilizável — não apenas a carregar.
- **Impacto / Esforço:** alto / M

### 6. Integração com outras funcionalidades

### 3. Clicar na notificação do sino não faz nada
- **Descrição:** cada item do menu do sino é renderizado com cursor de mão mas sem nenhuma ação: a pessoa clica (ou seleciona pelo teclado, porque o item é focável) e nada acontece. Só o rodapé "Ver todas" navega. O dado para abrir o registro certo já vem na consulta.
- **Hoje:** `src/components/layout/Header.tsx:240-248` (`<DropdownMenuItem className="p-4 cursor-pointer …">` só com título e mensagem, sem `onClick`); campos disponíveis em `src/hooks/useAlertas.ts:27-29` (`entidade_tipo`, `entidade_id`, `acao_url`).
- **Implementação:** extrair o destino para um helper (`src/lib/alerta-destino.ts`) a partir de `src/pages/Alertas.tsx:106-120`, usá-lo no `onSelect` do item, chamar `useMarcarAlertaComoLido` antes de navegar e usar `navigateWithUnsavedGuard` em vez de `navigate` cru. Mesma PR do #5.
- **Benefício:** do sino a pessoa cai na conta, no cliente ou na nota que gerou o alerta, em um clique.
- **Impacto / Esforço:** alto / P
- **Referência:** Nielsen — visibilidade do estado; WCAG 2.2 SC 4.1.2

### 4. Toast de alerta recarrega o sistema inteiro
- **Descrição:** o botão "Ver" dos avisos em tempo real recarrega o documento: perde o cache das consultas, a pilha do Voltar e passa por cima da guarda de alterações não salvas — um formulário preenchido é descartado sem aviso. O padrão aparece em sete lugares, e já existe helper correto no projeto.
- **Hoje:** `window.location.assign` em `src/hooks/useRealtimeAlertas.ts:51`, `useRealtimeAnomalias.ts:116` e `useSavedFilterAlerts.ts:70`; `window.location.href =` em `useFinancialAlerts.tsx:33,61`, `useSecurityAlerts.ts:126` e `useUserEmpresas.ts:170` (correção do verificador: o trecho citado pelo auditor não era o mesmo nos seis pontos). Helper pronto: `src/lib/notify.ts:26-67` (`action: { label, to }` → `navigateWithUnsavedGuard`), já usado em outros hooks.
- **Implementação:** trocar por `notify.X(titulo, { description, action: { label, to } })` nesses sete arquivos. Uma linha por ponto, mais o import.
- **Benefício:** clicar em "Ver" num aviso passa a ser instantâneo e deixa de apagar um lançamento em digitação.
- **Impacto / Esforço:** alto / P

### 20. O gesto de voltar disputa com arraste de card e scroll de tabela
- **Descrição:** o gesto escuta o documento inteiro e só verifica se o toque começou nos 30 px da borda esquerda — não verifica se começou dentro de um card arrastável ou de um container com rolagem horizontal. Na aba de aprovação do PIX, um arrasto para a direita iniciado perto da borda dispara os dois: aprova o pagamento E navega para trás. O mesmo vale para as 37 áreas com rolagem horizontal: arrastar a tabela de volta dispara o Voltar.
- **Hoje:** `src/hooks/useSwipeBack.ts:25-36` (só checa `touch.clientX <= edgeWidth`) e `:72-73` (listeners no `document`, `passive: true`); `src/components/pix-hub/AprovacaoRapidaMobile.tsx:135-140` (`drag="x"` do framer-motion, que usa pointer events e não cancela os touch events do documento) e `:68-69`; `src/components/ui/table.tsx:6`.
- **Implementação:** antes de marcar o gesto de borda, descartar quando o alvo estiver dentro de algo que já consome o arrasto horizontal: `(e.target as Element).closest('[data-no-swipe-back], [draggable], .overflow-x-auto')`. Marcar o card do PIX e o wrapper da tabela com `data-no-swipe-back`.
- **Benefício:** elimina a chance de um pagamento ser aprovado por acidente quando a pessoa só queria voltar de tela, e devolve o arrasto lateral das tabelas.
- **Impacto / Esforço:** alto / P
- **Referência:** WCAG 2.2 SC 2.5.1 e SC 2.5.2

### 55. Prefetch no hover está escrito e não está ligado
- **Descrição:** existe um hook que devolve os handlers de hover e foco e carrega chunk + dados da rota. Ele não tem um único consumidor em todo o código. É o caminho mais barato para o sistema "parecer rápido" sem mexer nas páginas. Hoje não há nem barra de progresso de rota: em rota fria a pessoa vê um esqueleto parado, com o gate de CI aceitando chunk de até 600 KB.
- **Hoje:** `src/hooks/usePrefetchRoutes.ts:167` é a única ocorrência de `useLinkPrefetch` no `src`; os links do menu, da barra inferior e dos recentes são `<Link>` sem handler (`SidebarNavGroups.tsx:103-116`, `MobileBottomNav.tsx:38-40`, `RecentAndFavorites.tsx:122,194`). O mapa de módulos cobre 17 de ~124 rotas (`usePrefetchRoutes.ts:11-29`); `.github/workflows/ci.yml:582` (`THRESHOLD_KB=600`).
- **Implementação:** `const prefetch = useLinkPrefetch(item.href)` e `{...prefetch}` nos três pontos de link; derivar o mapa dos registros lazy que já existem (`src/routes/financeiroPages.ts:4-12` e irmãos) em vez de manter a lista manual. Na mesma PR, barra de 2 px no `PageSkeleton` (`src/routes/layoutRoutes.tsx:16-23`) usando a animação `shimmer` já existente — o ciclo de vida é automático, sem estado global.
- **Benefício:** a tela abre instantânea quando a pessoa passa o mouse pelo menu antes de clicar; em conexão lenta, ela vê que o sistema está trabalhando em vez de achar que travou.
- **Impacto / Esforço:** alto / M

---

## Roadmap em 4 ondas

**Onda 1 — quick wins, 1 semana (itens 1 a 17)**
Becos sem saída, perdas de dinheiro e os três defeitos visuais que afetam todas as telas: o pai inacessível das integrações, exclusão sem confirmação no histórico tributário, sino clicável, toast que recarrega, "Resolver" que leva ao registro, rodapé do menu mobile com logout, lupa no cabeçalho mobile, `text-display`/`text-caption`, painel de vidro condicional, grupo da sidebar que abre, nomes acessíveis na sidebar recolhida, `<main>` e h1 nas telas públicas, `useOutlet` no shell, corte da animação dupla, ErrorBoundary por rota, banner offline honesto.
*O que o usuário sente:* o sistema responde na hora, o título da tela volta a ser o maior elemento da página, nenhuma tela mais prende quem não é administrador, e no celular dá para sair da conta e buscar qualquer tela. *Risco de regressão:* baixo e localizado — 15 dos 17 são diffs de 1 a 6 linhas em um arquivo; o único que merece conferência visual é o `text-display` (verificar duas páginas, por exemplo /metas e /fornecedores), e o `useOutlet` pede o teste de regressão no molde que já existe.

**Onda 2 — restantes de esforço P (itens 18 a 38)**
Validação e vazamento no wizard de SSO, zona de exclusão do gesto, confirmação no Pix (gesto e digitação), erro de exclusão visível, `requestClose` nos três fluxos, rascunho do ECD, onboarding único, telemetria de 404/chunk/nav_back, trilha sem setinha dupla, safe-area dos flutuantes e do Sheet, links internos, aba na URL em três telas e o botão de copiar link.
*O que o usuário sente:* nada mais se perde por um Escape ou um gesto; liberar dinheiro passa a pedir confirmação; o sistema começa a registrar como está sendo usado. *Risco de regressão:* baixo; o único ponto de atenção é a zona de exclusão do gesto — conferir no celular que o Voltar de borda continua funcionando fora de tabela e de card.

**Onda 3 — estado na URL e fluxos longos (itens 39 a 56)**
Criação Rápida, guarda em 10 diálogos de dinheiro, slot por chave na guarda, ordem da exclusão com desfazer, Voltar que ignora entradas da mesma rota, filtros e abas na URL, empresa na URL, busca de registros, erro de consulta, progresso na baixa em massa e no extrato, hub de Configurações, busca na sidebar, tabela no celular, prefetch e nomes alinhados.
*O que o usuário sente:* o recorte de tela vira link compartilhável, o Voltar significa "sair desta tela", e os lotes longos mostram quanto falta. *Risco de regressão:* **o mais alto do roadmap.** Guarda por chave e ordem da exclusão tocam caminhos usados por todas as telas — cada um em PR própria, com os dois testes novos (dois formulários sujos ao mesmo tempo; exclusão cancelada por navegação) escritos antes da mudança. A adoção de `useUrlTab` e `useUrlFilters` é mecânica, mas exige lote por módulo, não varredura única.

**Onda 4 — estrutural (itens 57 a 64 e selecionados do anexo)**
Cobertura de navegador real para Voltar em modal, E2E de navegação bloqueante, painel de KPIs com a RPC agregadora, Voltar repetido e tempo até a primeira ação, memória de rolagem na trilha, limpeza dos quatro primitivos mortos e a migração de cabeçalho das 74 páginas. Do anexo: foco ao fechar modal (#138), `scope`/legenda nas tabelas (#75), atalhos no macOS (#69), axe sobre o shell real (#76).
*O que o usuário sente:* a melhoria para de regredir sozinha — e o dono passa a ver, numa tela que já usa, se as ondas anteriores funcionaram. *Risco de regressão:* o item 64 (cabeçalhos) é o único com churn visual amplo; fazer em lotes de ~8 páginas, **depois** do item 8, e nunca junto de outra mudança na mesma PR. Mexer em CI (item 58) e em migration (item 59) exige PR aberta para o dono, pela regra 6.6.

---

## O que NÃO recomendo

1. **Gesto de swipe-back genérico ou mais gestos.** O gesto já existe, é cuidadoso (borda de 30 px, limiar de 80 px, rejeita vertical e lento) e consome o marcador de modal. O trabalho aqui é isolá-lo dos outros arrastos (#20), não ampliá-lo. Em sistema financeiro, gesto que dispara ação destrutiva é passivo, não ativo.
2. **Redesenho da sidebar ou criação de breakpoint de tablet.** O shell desktop em 768 px é utilizável; o problema do iPad é alvo de toque e ausência do gesto, resolvido habilitando o gesto por capacidade de toque e subindo o tamanho de dois botões. Um breakpoint novo multiplica combinações a testar sem resolver nada que o usuário sinta.
3. **Animações elaboradas, transições por rota ou micro-interações novas.** O sistema já tem 13 presets de transição e um stagger CSS por cima — o diagnóstico é excesso, não falta (#15). Qualquer animação nova aumenta o tempo até a tela ficar utilizável para um usuário interno que abre 30 telas por dia.
4. **Fila de escrita offline / PWA com sincronização.** O banner promete isso hoje e isso é o defeito (#17). Construir a fila de verdade em sistema financeiro multi-empresa com RLS é projeto de esforço G com risco de lançamento duplicado e de conflito de versão. A correção certa é parar de prometer.
5. **Teste A/B para validar as melhorias de navegação.** Não existe nenhuma infraestrutura de feature flag no projeto (verificado: zero ocorrências). Criar produto de flag só para medir estas mudanças custa mais que as mudanças. Validar por antes/depois com janela fixa, como descrito nos KPIs.
6. **Migrar as 160 ocorrências de vazio, as 1235 de `text-[10px]` ou as 54 chamadas de `navigate()` fora da guarda em varredura única.** Cada uma é uma PR gigante, impossível de revisar, com churn em centenas de arquivos e nenhuma melhoria perceptível fora dos pontos de maior tráfego. Corrigir no primitivo onde possível (tabela, botão, Sheet) e à mão só nas telas que o usuário abre todo dia.

---

## KPIs e validação

| KPI | Como medir com a infra atual | Sinal de que piorou |
|---|---|---|
| Uso do Voltar por tela | `reportUxMetric('nav_back', …)` em `useSmartBack.ts:53` → `frontend_performance_logs` (sem migration), agrupado pela URL normalizada por rota | uma tela entra no top 5 de Voltar depois de uma mudança nela: o caminho de saída ficou pior que o de entrada |
| Hierarquia errada (% de Voltar que sobe para o pai) | `navigation_type` = `in_app` \| `parent` no mesmo evento; razão `parent / total` por tela | a proporção sobe: mais gente chegando por link/favorito sem ter tela anterior, ou pilha sendo perdida (#45) |
| Voltar repetido (3+ em 10 s) | RPC `get_nav_kpis` agrupando por usuário e `created_at` dos eventos `nav_back` | aparecem sessões novas com Voltar repetido numa tela que antes não tinha: a pessoa se perdeu ali |
| Telas mais visitadas | `reportUxMetric('page_view', 1)` no `NavigationTracker`, depois do filtro de rotas não rastreadas de `:90` | uma tela de caminho longo sobe no ranking sem mudança de negócio: as pessoas estão passando por ela, não escolhendo-a |
| Links quebrados (404) | `reportUxMetric('rota_404', 1)` em `NotFound.tsx:15-17`, com a URL já higienizada | qualquer 404 novo depois de um deploy = link interno apontando para rota removida |
| Tela branca por deploy | `reportUxMetric('chunk_error', …)` nos três ramos de `preload-error-reload.ts` | contagem semanal sobe: publicações estão incomodando quem está trabalhando |
| Tempo até a primeira ação | `performance.now()` na troca de rota + primeiro `pointerdown`/`keydown` em `#main-content` | a mediana sobe depois de uma mudança de animação ou de carregamento (#15, #55, #97) |
| Abandono de wizard por etapa | `reportUxMetric('wizard_step', step, fluxo)` nos hooks de estado reais (`useSpedEcfWizardState.ts:97-109` e o equivalente do ECD); e `wizard_retomado` na hidratação do rascunho | concentração numa etapa específica: aquele passo pede algo confuso ou que a pessoa não tem em mãos |
| Perda de trabalho não salvo | contagem de aberturas do AlertDialog de descarte vs. confirmações de descarte, pelo mesmo evento | muitos descartes confirmados = o aviso está no lugar errado ou o fluxo é longo demais |
| Erros de frontend por tela | já existe: `frontend_error_logs` + painel com assinatura normalizada e alerta por Edge Function a cada 15 min | assinatura nova com usuários afetados crescendo depois de uma onda |
| Core Web Vitals (INP, LCP) | já existe: `web-vitals` → `frontend_performance_logs`, painel em `AdminTelemetria` — **corrigir antes** o `.in(metric_name)` de `PerformanceMetrics.tsx:14`, hoje a média é de amostra truncada em silêncio | INP sobe depois da onda 3: algum hook de URL está re-renderizando a lista a cada tecla |

**Como validar sem usuário-cobaia**

1. **Antes/depois com janela fixa, não A/B.** Não existe feature flag no projeto, então a validação é temporal: ligar a medição primeiro (itens 27, 28, 29), deixar rodar **10 dias**, só então mexer na navegação, e comparar os mesmos 10 dias depois. **Restrição dura:** `frontend_performance_logs` é apagada aos 14 dias (`supabase/migrations/20260711153629_*.sql:34`), então ou a melhoria entra antes do 14º dia, ou é preciso um snapshot diário agregado numa tabela fora da retenção curta — migration, PR aberta para o dono. Registrar as duas datas no corpo da PR que mexer na navegação, para a comparação não depender de memória.
2. **E2E como rede de proteção, não como prova de melhoria.** Os 5 cenários de Voltar-em-modal (#57) e a saída da quarentena (#58) travam a regressão; os cenários novos devem ser escritos **antes** das mudanças das ondas 2 e 3, porque é o que impede a correção de voltar silenciosamente.
3. **Testes unitários nos dois pontos cegos da suíte atual.** A suíte da guarda está verde e não cobre os dois cenários de maior impacto: dois formulários sujos ao mesmo tempo (`UnsavedGuardProvider.test.tsx` monta um só) e a exclusão diferida cancelada por navegação (não há nenhum teste para `src/lib/toast-with-undo.tsx`). ~60 linhas; sem eles, as correções dos itens 41 e 42 não ficam travadas.
4. **axe sobre o shell real, não sobre componentes sintéticos.** Hoje o axe roda contra um skip link isolado, um formulário montado no teste e um botão, com a regra de contraste desligada e nenhum Lighthouse/pa11y no CI. Acrescentar casos sobre `MainLayout` renderizado, `SidebarNavGroups` recolhido e expandido e a trilha — reusando os mocks de `ariaCurrentUnico.test.tsx` — pegaria automaticamente os itens 11, 12 e 13. Para contraste renderizado, um spec Playwright com `@axe-core/playwright` em 3 rotas, no padrão de `e2e/visual-theme.e2e.ts`.
5. **Validação em produção por evidência, não por sensação.** "Pronto" para cada item é PR mergeada + deploy confirmado + o KPI correspondente medido em produção. Os itens 14, 15, 32 e 54 têm verificação visual direta (captura de tela em duas larguras); os itens 1, 5, 39 e 51 têm verificação funcional de uma linha cada (clicar e observar o destino).
6. **O que não dá para medir hoje e precisa de leitura antes:** se os breadcrumbs chegam ao Sentry em produção depende de `VITE_SENTRY_DSN` estar definida no ambiente Production da Vercel — **NÃO VERIFICADO** (o MCP da Vercel devolveu lista vazia de projetos; o repositório não tem `.vercel/project.json` nem referência à variável nos workflows). Conferir isso antes de contar com o Sentri como fonte de dado de navegação; se não estiver definida, os itens 27, 28 e 29 são o caminho único.

---

## Próximos passos

1. **Fechar os três becos sem saída e as duas perdas de dinheiro (itens 1, 2, 5, 22, 23)** — são cinco diffs de 1 a 6 linhas que impedem usuário travado em tela de bloqueio, mês de Fator R apagado sem confirmação, Pix enviado por engano e exclusão que falhou sem ninguém saber · `src/lib/navigation.ts`, `src/components/tributario/historico/`, `src/pages/Alertas.tsx`, `src/lib/toast-with-undo.tsx`, `src/components/asaas/TransferenciaPixDialog.tsx`
2. **Entregar os três defeitos visuais que afetam todas as telas e o rodapé do menu mobile (itens 8, 9, 14, 6, 7)** — título que sai menor que o subtítulo, caixa de vidro vazia em 33 telas, piscada dupla em toda navegação, e o celular sem sair da conta nem buscar tela · `src/components/layout/PageHeader.tsx`, `src/routes/layoutRoutes.tsx`, `src/components/layout/sidebar/MobileSidebarDrawer.tsx`, `src/components/layout/MobileHeader.tsx`
3. **Ligar a medição de navegação antes de mexer em mais nada (itens 27, 28, 29)** — sem isso nenhuma melhoria das ondas seguintes tem como ser provada, e a janela de retenção é de 14 dias · `src/lib/telemetry.ts`, `src/hooks/useSmartBack.ts`, `src/pages/NotFound.tsx`, `src/lib/preload-error-reload.ts`

---

# Anexo — Lacunas da propria auditoria

```markdown
## Buracos reais

**1. `src/components/auth/` inteiro fora da auditoria (só `ProtectedRoute` foi lido).** O gate de MFA tem acento quebrado em texto visível: `src/components/auth/MfaChallenge.tsx:52` "Verifica??o em duas etapas", `:56` "c?digo do aplicativo", `:24` "Digite o c?digo de 6 d?gitos", `:35` "C?digo inv?lido ou expirado" (verificado nos bytes, não é terminal). A tela substitui o shell inteiro, sem `<h1>` (CardTitle = h3) e sem `<main>` — mesma falha do #13, num gate obrigatório. Também não auditados: `MfaChallenge`/`TwoFactorSetup`/`WebAuthnManager`/`AccountLockoutBanner`/`EmpresaSelectionGate`.

**2. Impressão: zero regra de impressão no app.** `src/pages/Relatorios.tsx:184` chama `window.print()` e `src/index.css` não tem **nenhum** `@media print` (as 5 ocorrências estão só dentro de HTML gerado em `src/lib/pdf-generator/*`). Imprimir o relatório sai com sidebar, header, botão do Copilot e barra inferior. Mesmo caso em `src/components/nfe/DANFEGenerator.tsx` e `src/components/boletos/BoletoPreviewPanel.tsx`.

**3. Formatação de moeda — dado ausente vira R$ 0,00.** `src/lib/formatters.ts:38-41`: `value == null || isNaN(value)` devolve `'R$ 0,00'`. É o mesmo risco do #49 (zero lido como saldo real) por outra causa, e não está em nenhum item. Somam-se três `formatCurrency` divergentes (`src/lib/currency.ts:84`, `src/lib/formatters.ts:38`, `src/lib/contabilidade/simulacao-regimes.ts:468`) e 113 arquivos de `src/pages`/`src/components` com `toLocaleString('pt-BR')` inline.

**4. Trocador de idioma é controle morto.** `src/i18n.ts` tem pt/en/es com ~15 chaves só de menu; os únicos consumidores não-teste de `useTranslation` são `Header.tsx` e `sidebar/SidebarNavGroups.tsx`. Escolher English no Header (`src/components/layout/Header.tsx`) muda duas listas e deixa ~120 telas em PT. O #125 descreve o sintoma na sidebar, não o controle que promete o que não existe.

**5. Portal do contador sem saída.** `src/pages/ContadorReadonly.tsx:56-66`: erro de token renderiza um Card com a mensagem e **nenhuma ação** — sem "tentar novamente", sem contato, sem link para `/auth`. Token ausente/expirado = tela morta para quem é de fora. Cabeçalho próprio em `:82` (`text-2xl`), fora do #64.

**6. Onboarding corporativo nunca olhado.** `src/pages/auth/CorporateOnboarding.tsx` (317 linhas, rota `/auth/corporate` em `src/App.tsx:99`): formulário em `:207`, sem Voltar para `/auth` e herdando todas as faltas do `LayoutPublico` (#13).

**7. Subsistema de organizações não auditado.** `src/pages/organizacoes/Organizacoes.tsx`, `Organizacoes.parts.tsx`, `AceitarConvite.tsx` + `src/components/organizacoes/`. A organização selecionada é `useState` (`:57`) com auto-seleção da primeira (`:60-63`): master-detail de membros e convites (`:65-71`) que não vai para a URL, não dá link e volta ao primeiro item em cada recarga — o #44/#46 não cobre esta tela.

**8. Densidade de tabela inexistente como dimensão.** Zero ocorrência de densidade/compacto em `src/components/ui/table.tsx` e nos hooks de lista; com `min-w-[800px]` fixo (#54) e nenhum controle de linhas por altura, a tela de conferência mostra poucas linhas por dobra. Nenhum item trata disso.

**9. Alto impacto enterrado:** #111 (realtime de alertas montado em `sidebar/SidebarNavGroups.tsx:43-44` — no celular alerta financeiro em tempo real só chega com o menu aberto) e #85 (link para rota inexistente = 404, beco sem saída idêntico ao #1) estão como "medio" nas posições 85 e 111.
```