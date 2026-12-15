# Órfãos de código classificados — 2026-12-15

Componentes de negócio que ficaram sem importador em `src/` (fora das bibliotecas de UI). A regra do
projeto é **não apagar nada sem prova**: este documento classifica cada um como _perdido_ (funcionalidade
que a UI não tem), _superado_ (outra implementação já faz o mesmo) ou _bloqueado_ (fluxo desligado de
propósito). Nenhum arquivo foi removido.

Método: `grep -rn "<alias ou caminho relativo>" src/` excluindo `__tests__` e `*.test.*`. Um arquivo que só
aparece no próprio teste está sem uso em produção.

## Perdido — funcionalidade que não existia na UI

| Arquivo                                                 | Linhas | Como foi recuperado                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pages/tributario/oportunidades-elisao/CatalogoTab.tsx` | 240    | KPIs de cobertura do motor portados para a aba em uso (`catalogo/CatalogoEstrategiasTab.tsx`) — PR #957                                                                                                                                                                                                                                                                                                                   |
| `components/layout/EmpresaSwitcher.tsx`                 | 278    | Ligado no `Header` (troca da empresa ativa, busca, guarda de formulário sujo) — PR #958                                                                                                                                                                                                                                                                                                                                   |
| `components/empresa/EmpresaActionPicker.tsx`            | 170    | Ligado nos três formulários de criação que escolhem o CNPJ da operação: `ContaPagarFormFields.tsx:85`, `ContaReceberFormFields.tsx:88` e `NovoBoletoForm.tsx:206` (import em `:28`, `:4` e `:18`). A recomendação tributária de `lib/tributario/recomendar-empresa` passou a aparecer no próprio momento da escolha, e o formulário continua recebendo as candidatas por prop — a fonte de dados do lançamento não mudou. |

Os três casos têm a mesma assinatura: componente completo, coberto por teste, sem ninguém montando. No
primeiro, as duas telas usavam o mesmo `TabsContent value="catalogo"`, então a saída foi trazer os KPIs para
a aba existente em vez de abrir uma segunda aba. No segundo, o `EmpresaScopeBar` que já estava no header
resolve outro problema (quais empresas **consolidam nos dados**), não a empresa **do contexto** — o
`EmpresaSwitcher` cobre essa. No terceiro, o receio de trocar a fonte de dados não se confirmou: o picker
recebe as candidatas por prop justamente para não depender do escopo de visualização do header.

## Bloqueado — fluxo desligado de propósito

| Arquivo                               | Linhas | Evidência                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/nfe/SefazStatusPanel.tsx` | 130    | A emissão de NF-e está bloqueada por decisão explícita: `NovaNFeForm.tsx:258` (`toast.error` "Emissão indisponível: a integração SEFAZ ainda precisa ser homologada e confirmar protocolo real"), o aviso em `:270` e o alerta em `:548`. O painel precisa de `isProcessing`/`currentStep`/`response` de um envio real que não acontece. Ligá-lo hoje exigiria religar o simulador `lib/sefaz-simulator/handlers.ts`, que devolvia `cStat: '102'` com protocolo fabricado — o que `InutilizacaoNFe.tsx:77-83` registra como proibido. |

## Superado — outra implementação já faz o mesmo

| Arquivo                                                         | Linhas | Substituto em uso                                                                                                                                                                                                                                           |
| --------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/reforma-tributaria/ProjecaoReformaPersistencia.tsx` | 127    | `pages/tributario/ProjecaoReforma.tsx:18-19` já monta `SalvarProjecaoButton` + `ProjecoesSalvasCard`, que usam `useProjecoesReformaSalvas`. O órfão traz uma **segunda** camada (`useProjecaoReformaSalva`/`useSalvarProjecaoReforma`) e nenhum consumidor. |
| `components/auth/PermissionGate.hoc.tsx`                        | 16     | `withPermission` não é usado em lugar nenhum; o componente `PermissionGate` é (`pages/Seguranca.tsx:11`).                                                                                                                                                   |
| `components/quick-create/QuickCreateModal.hooks.tsx`            | 25     | `useQuickCreate` sem uso: `QuickCreateModal` é controlado por `open`/`onOpenChange` e é montado por `layout/sidebar/QuickCreateButton.tsx:51`.                                                                                                              |
| `components/contabilidade/sped-ecd-atoms.tsx`                   | 119    | Átomos de wizard SPED ECD; em uso estão `SpedEcdWizard.tsx` e `SpedEcdWizardBits.tsx`.                                                                                                                                                                      |
| `components/reforma-tributaria/KPIComparativo.tsx`              | 50     | Badge de variação versus período anterior; nenhum importador. Utilitário pequeno, sem fluxo associado — não há o que "terminar".                                                                                                                            |

## Fora do escopo deste documento

Os ~21 arquivos restantes que aparecem sem importador são `components/ui/*` (kit shadcn): não são trabalho
de agente, são componentes do design system disponíveis para uso.
