# Auditoria exaustiva do front-end — Promo Finance V2

Data: 2026-12-25 · Base: `main` @ 29aa521 · Escopo: `src/` (2.811 arquivos .ts/.tsx, 1.096 componentes, 90 páginas, 486 hooks) + `index.html`.

Método: 7 auditorias independentes por dimensão, cada achado submetido a um verificador adversarial instruído a **refutar** (na dúvida, descarta). Os 3 críticos foram reconferidos por leitura direta do código. Edge Functions ficaram fora: estão nas PRs #1385/#1386.

## Resumo

|                                    |                  |
| ---------------------------------- | ---------------- |
| Achados confirmados                | **59**           |
| Críticos / Altos / Médios / Baixos | 3 / 24 / 22 / 10 |
| Descartados pelo verificador       | 6                |

### Estado objetivo da base (medido nesta sessão)

| Verificação           | Comando                         | Resultado                                                                    |
| --------------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| Tipagem               | `bun run type-check`            | **0 erros TS** (exit 0)                                                      |
| Testes do front       | `bun run test:run`              | **6.673 passaram**, 18 pulados, 726 arquivos (exit 0)                        |
| Testes Edge Functions | `deno test supabase/functions/` | **1.265 passaram, 0 falharam**                                               |
| Build                 | `vite build`                    | exit 0 — 7.358 módulos, 492 chunks, 10 MB JS total, 208 KB CSS               |
| Lint                  | `bun run lint:strict`           | **reprova**: 458 warnings, 0 erros (gate é `--max-warnings 0`)               |
| Instalação            | `bun install --frozen-lockfile` | **falha**: `bun.lock` fora de sincronia com os `overrides` do `package.json` |

Warnings do lint por regra: `jsx-a11y/label-has-associated-control` **389** (109 arquivos), `react-hooks/exhaustive-deps` **36**, `@typescript-eslint/no-unused-vars` 5, `react-refresh/only-export-components` 2.

## CRÍTICO (3)

### C1. Dois seletores de empresa no mesmo header com estados independentes: o EmpresaSwitcher nao atualiza o escopo lido por ~33 modulos

**Onde:** `src/components/layout/Header.tsx:141` · _Bugs e estado (React)_

```tsx
              <EmpresaSwitcher />
...
            <EmpresaScopeBar />
```

**Causa:** Header.tsx:141 monta o EmpresaSwitcher legado e Header.tsx:148 monta o EmpresaScopeBar, cada um com sua propria fonte de verdade. O switcher chama setCurrentEmpresaId() (src/hooks/useUserEmpresas.ts:165), que so grava as chaves legadas 'pf:current-empresa-id' e dispara 'current-empresa-changed'. O EmpresaScopeContext (src/contexts/EmpresaScopeContext.tsx) NAO escuta esse evento em lugar nenhum (nao ha addEventListener no arquivo): mode/focusedId/selectedIds so mudam pelos setters do proprio ScopeBar e pela leitura do storage na inicializacao. Logo useEmpresaScope().currentEmpresaId continua na empresa anterior. Pior: no modo default 'consolidated' (EmpresaScopeContext.tsx:103) currentEmpresaId = selectedIds[0], e o efeito de EmpresaScopeContext.tsx:160 (syncLegacyKey) reescreve a chave legada com esse valor, desfazendo a escolha do switcher.

**Impacto:** O usuario troca de empresa pelo seletor do cabecalho, recebe o toast 'Empresa alterada com sucesso - Todos os dashboards e filtros foram sincronizados', e as telas que usam useEmpresaScope (clientes, fornecedores, NF-e, alertas, conciliacao, fluxo de caixa, expert actions - 33 arquivos) continuam mostrando dados da empresa anterior, enquanto as que usam useAuth().currentEmpresaId trocam. Dado financeiro de uma empresa aparece sob o rotulo de outra na mesma sessao.

**Correção:** Escolher uma unica fonte de verdade. Caminho de diff minimo: remover o <EmpresaSwitcher /> de Header.tsx:141 (o EmpresaScopeBar ja esta ao lado, em :148, e ja sincroniza a chave legada para os hooks nao migrados via syncLegacyKey). Se o switcher precisar ficar, trocar seu switchTo() para chamar o setter do escopo (useEmpresaScope().focar/definirEmpresa) em vez de setCurrentEmpresaId(), ou adicionar no EmpresaScopeProvider um listener de 'current-empresa-changed' que faca setFocusedIdState/mode='focused' quando o detail vier de fora.

> Verificador: Header.tsx:141 (<EmpresaSwitcher />, dentro de `empresaLabel && <div className="hidden xl:flex">`) e Header.tsx:148 (<EmpresaScopeBar />) coexistem. EmpresaSwitcher.tsx:73 chama setCurrentEmpresaId(id), que em useUserEmpresas.ts:169-170 grava so sessionStorage/localStorage 'pf:current-empresa-id' e em :221-235 dispara 'current-empresa-changed'/'sync-financial-filters'. EmpresaScopeContext.tsx nao tem nenhum addEventListener (grep confirmado): mode/selectedIds/focusedId so mudam por setModeState/setFocusedIdState/setSelectedIdsState (via trocarComGuarda, :176-240) e pela leitura do storage no useState inicial (:103-117). Logo currentEmpresaId derivado em :153-156 continua na empresa anterior, enquanto AuthProvider.tsx:258 escuta o evento e troca. Imprecisao menor que nao invalida: o texto do toast real e 'Ambiente alterado para: X' (useUserEmpresas.ts:207), nao o citado; e o efeito de :15

### C2. Relatorios e PDF de fluxo de caixa somam contas e saldos de TODAS as empresas acessiveis

**Onde:** `src/hooks/expert-actions/report-actions.ts:10` · _Integração Supabase_

```tsx
const { data: contasPagar, error: erroContasPagar } = await supabase
  .from('contas_pagar')
  .select('data_vencimento, valor, status')
  .in('status', ['pendente', 'vencido'])
  .order('data_vencimento');
```

**Causa:** Nenhuma consulta de `gerarRelatorio` filtra `empresa_id` (linhas 10, 19, 26, 68, 89, 110) e `useExpertActions.ts:41` a chama sem escopo nenhum, enquanto a acao vizinha `aprovarPagamento(..., empresaIds)` (linha 43) recebe. A RLS e `empresa_acessivel(empresa_id)`, que libera toda empresa com vinculo ativo em `user_empresas` (verificado no banco), nao a empresa selecionada na tela.

**Impacto:** Usuario com 2+ empresas gera o PDF de fluxo de caixa e recebe receitas, despesas e saldo inicial das duas somados, sem distincao: o relatorio entregue nao corresponde a nenhuma empresa. Mesma falha nos relatorios de contas a pagar (68), a receber (89) e inadimplencia (110).

**Correção:** Passar o escopo de `useEmpresaScope()` para `gerarRelatorio` (como ja e feito com `empresaIds` em `aprovarPagamento`) e aplicar sempre o filtro, no padrao fail-closed de `src/lib/escopoEmpresa.ts`: `.in('empresa_id', idsDoEscopo(escopo))`, com `exigirEmpresa` quando for empresa unica. Nunca o `if (empresaId)` condicional, que o proprio arquivo documenta como o defeito E-051.

> Verificador: `grep -n empresa src/hooks/expert-actions/report-actions.ts` nao retorna nada: nenhuma das consultas de gerarRelatorio filtra empresa_id. O trecho citado confere em report-actions.ts:10-14. `gerarRelatorio(action.relatorio || 'fluxo_caixa')` em useExpertActions.ts:41 nao recebe escopo algum, enquanto aprovarPagamento recebe `empresaIds` de `useEmpresaScope()` (useExpertActions.ts:33 e :45 — o achado cita 43, dois acima do real, mas a chamada existe). `src/lib/escopoEmpresa.ts` existe com `exigirEmpresa`/`idsDoEscopo` e o comentario E-051. Caminho normal, silencioso: PDF entregue nao corresponde a nenhuma empresa.

### C3. "Gerar NF-e"/"Gerar NFC-e" emite documento fiscal com 1 clique, sem confirmação

**Onde:** `src/components/bling/BlingPedidosPanel.tsx:170` · _UX e integridade de fluxo_

```tsx
<DropdownMenuItem onClick={() => gerarNFe.mutate(String(p.id))}>
  <FileText className="h-4 w-4 mr-2" /> Gerar NF-e
</DropdownMenuItem>
<DropdownMenuItem onClick={() => gerarNFCe.mutate(String(p.id))}>
  <Receipt className="h-4 w-4 mr-2" /> Gerar NFC-e
</DropdownMenuItem>
```

**Causa:** O item de menu dispara direto `gerarNFe.mutate` → `blingAction('gerar_nfe_pedido')` (src/hooks/bling/usePedidos.ts:63). O arquivo BlingPedidosPanel.tsx não tem nenhum AlertDialog/ConfirmationDialog/useConfirm; o único fluxo protegido no módulo Bling é "Cancelar NF-e" (BlingNFeTab.tsx:203, via setConfirmCancelar). Os itens ficam colados a "Lançar Estoque"/"Estornar Estoque" no mesmo dropdown, sem separador de risco nem texto de aviso.

**Impacto:** Um clique errado no menu de um pedido emite NF-e/NFC-e real na SEFAZ via Bling. Documento fiscal emitido por engano exige carta de correção ou cancelamento dentro do prazo legal, gera imposto e conversa com a contabilidade — não existe desfazer no sistema.

**Correção:** Envolver as ações fiscais e de estorno em confirmação explícita, no mesmo padrão já usado em `Cancelar NF-e`: trocar `onClick={() => gerarNFe.mutate(String(p.id))}` por `onClick={() => setConfirmGerarNFe(p.id)}` e renderizar um `<ConfirmationDialog>` com o número do pedido no texto (ex.: "Emitir NF-e do pedido 1234? O documento vai para a SEFAZ e só pode ser desfeito por cancelamento dentro do prazo legal."). Mesmo tratamento para gerarNFCe (linha 173), estornarEstoque (181) e estornarContas (188).

> Verificador: BlingPedidosPanel.tsx:170-175 confirma: `<DropdownMenuItem onClick={() => gerarNFe.mutate(String(p.id))}>` e o mesmo para gerarNFCe (173), sem guarda nenhuma; usePedidos.ts:62-66 mostra `gerarNFe` → blingAction('gerar_nfe_pedido'). Estornos em 181/188 também diretos. Ressalva à causa: o arquivo TEM ConfirmDialog (linha 38 import, 224 render), só que ligado a `setConfirmExcluir` (linha 201) — logo a afirmação "não tem nenhum AlertDialog/ConfirmationDialog" é falsa, mas o padrão de confirmação existe no próprio arquivo e não cobre as ações fiscais, o que reforça o achado em vez de refutá-lo.

## ALTO (24)

### A1. useClientesPaginated / useFornecedoresPaginated descartam os filtros status, estado e scoreRange recebidos

**Onde:** `src/hooks/financial/useClientesFornecedores.ts:108` · _Bugs e estado (React)_

```tsx
export function useClientesPaginated(params: PaginatedClientesParams) {
  const { page, pageSize, search } = params;
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: queryKeys.clientes.externosPaginados(currentEmpresaId, page, pageSize, search),
```

**Causa:** As paginas passam status, estado e scoreRange (src/pages/Clientes.tsx:93-99 e src/pages/Fornecedores.tsx:89-96), mas o hook so desestrutura { page, pageSize, search }. Os demais campos nao entram no fetchExternalData nem na queryKey. O mesmo em useFornecedoresPaginated (linha 160). Como nao estao na chave, duas combinacoes diferentes de filtro compartilham a mesma entrada de cache.

**Impacto:** Os filtros de Status, Estado e Score nao chegam ao servidor: a consulta sempre traz a pagina inteira sem filtro. Combinado com o achado seguinte, os filtros simplesmente nao funcionam nas telas de Clientes e Fornecedores, e o contador de resultados mente sobre o que foi filtrado.

**Correção:** Desestruturar e repassar os campos: `const { page, pageSize, search, status, estado, scoreRange } = params;`, incluir todos na queryKey (estender queryKeys.clientes.externosPaginados / queryKeys.fornecedores.externosPaginados com esses segmentos) e aplica-los no fetchExternalData e no fallback local (fetchClientesFromLocal / fetchFornecedoresFromLocal). Sem a mudanca de chave, o cache serve resultado de outro filtro.

> Verificador: useClientesFornecedores.ts:108-109 define PaginatedClientesParams com status/estado/scoreRange mas desestrutura apenas `const { page, pageSize, search } = params;` (:107 na funcao, confirmado em :106-112); queryKey em :111 passa so (currentEmpresaId, page, pageSize, search) e fetchExternalData em :115-120 envia so tabela/page/limit/search. Mesmo padrao em useFornecedoresPaginated (:160-168). O fallback local tambem so filtra por search (:126-137 / :175-186). Clientes.tsx:93-99 e Fornecedores.tsx:93-96 de fato passam status/estado/scoreRange, que sao ignorados.

### A2. Tabela de Fornecedores renderiza a lista NAO filtrada; filteredFornecedores so alimenta o contador e a exportacao

**Onde:** `src/pages/Fornecedores.tsx:311` · _Bugs e estado (React)_

```tsx
              ) : (
                fornecedores.map((fornecedor, index) => (
                  <FornecedoresTableRow
                    key={fornecedor.id}
```

**Causa:** filteredFornecedores (Fornecedores.tsx:111-131) aplica statusFilter e estadoFilter no cliente, mas e usado apenas em :204 (export CSV), :238 (filteredCount) e :261 (condicao da paginacao). O corpo da tabela (:292 e :311) itera `fornecedores`, que e paginatedResult.data cru. Como o hook tambem ignora esses filtros no servidor (achado anterior), nenhum filtro chega as linhas exibidas.

**Impacto:** Selecionar Status=Inativo ou um Estado nao muda uma linha da tabela: o contador 'X de Y' e o CSV exportado mudam, a tabela nao. O usuario conclui que o filtro esta quebrado ou, pior, le o contador filtrado como se descrevesse as linhas que esta vendo.

**Correção:** Trocar as duas referencias do corpo da tabela para a mesma lista do contador: `filteredFornecedores.length === 0` em :292 e `filteredFornecedores.map(...)` em :311 (correcao imediata, filtro no cliente sobre a pagina atual); ou, preferencialmente, passar status/estado ao hook (achado anterior) e usar `fornecedores` direto, eliminando o memo de filtro duplicado.

> Verificador: Fornecedores.tsx:292 `fornecedores.length === 0` e :311 `fornecedores.map((fornecedor, index) =>` iteram paginatedResult.data cru (:101). filteredFornecedores (:111-131, com matchesStatus e matchesEstado) aparece so em :204 (ExportMenu data), :238 (filteredCount) e :261 (condicao da paginacao). Como o hook tambem descarta status/estado, nenhum dos dois caminhos filtra as linhas exibidas.

### A3. Tabela de Clientes renderiza a lista NAO filtrada; filteredClientes so alimenta o contador e a exportacao

**Onde:** `src/pages/Clientes.tsx:347` · _Bugs e estado (React)_

```tsx
                      <ClientesTableBody
                        clientes={clientes}
```

**Causa:** Mesmo padrao de Fornecedores: filteredClientes (Clientes.tsx:125-157) aplica statusFilter, estadoFilter e scoreFilter, mas so e consumido em :237 (export) e :269 (filteredCount). O corpo da tabela em :341 e :347 usa `clientes` = paginatedResult.data, e useClientesPaginated descarta esses filtros.

**Impacto:** Os filtros de Status, Estado e Score da tela de Clientes nao alteram as linhas listadas. Em uma base com clientes inativos, o usuario que filtra por 'Inativo' continua vendo e podendo editar/excluir clientes ativos a partir de uma lista que ele acredita estar filtrada.

**Correção:** Usar filteredClientes em :341 (`filteredClientes.length === 0`) e em :347 (`clientes={filteredClientes}`), ou passar os filtros ao hook e remover o memo duplicado.

> Verificador: Clientes.tsx:327 `clientes.length === 0` e :347 `clientes={clientes}` usam a lista crua derivada de paginatedResult (:103-115). filteredClientes (:124-157, com matchesStatus/matchesEstado/matchesScore) e consumido so em :237 (ExportMenu) e :269 (filteredCount). Somado ao descarte dos filtros no hook, Status/Estado/Score nao alteram as linhas listadas.

### A4. Historico de simulacoes de regime: a paginacao volta sozinha para a pagina 1, tornando o resto do historico inacessivel

**Onde:** `src/components/tributario/simulacoes-historico/HistoricoSimulacoesRegimePanel.tsx:64` · _Bugs e estado (React)_

```tsx
useEffect(() => {
  if (pagina > paginas) setPagina(paginas);
}, [pagina, paginas]);
```

**Causa:** `paginas` vem de `totalPaginas(total, tamanho)` com `total = consulta.data?.total ?? 0` (:58-60) e totalPaginas devolve 1 quando total <= 0 (src/lib/tributario/simulacoes-historico.ts:477). useHistoricoSimulacoesRegime (src/hooks/useHistoricoSimulacoesRegime.ts:78-95) nao define placeholderData nem mantem dados anteriores, entao trocar de pagina muda a queryKey e `consulta.data` fica undefined durante o fetch: total=0 -> paginas=1 -> o efeito executa setPagina(1). Os guardas equivalentes em useContasPagarLogic.ts:139 e useContasReceberLogic.ts:119 protegem com `if (paginatedResult && ...)`; aqui falta.

**Impacto:** Clicar em 'proxima pagina' no historico de simulacoes de regime devolve o usuario a pagina 1 imediatamente. Nenhuma simulacao alem das primeiras 10 pode ser aberta, comparada ou reexecutada.

**Correção:** Nao clampar enquanto nao houver dado: `useEffect(() => { if (consulta.data && pagina > paginas) setPagina(paginas); }, [consulta.data, pagina, paginas]);`. Complementarmente, adicionar `placeholderData: (anterior) => anterior` na query do hook para manter a pagina na tela durante a troca.

> Verificador: HistoricoSimulacoesRegimePanel.tsx:63-65 confirmado (`useEffect(() => { if (pagina > paginas) setPagina(paginas); }, [pagina, paginas]);`), com total = consulta.data?.total ?? 0 (:59) e paginas = totalPaginas(total, tamanho) (:60). totalPaginas em src/lib/tributario/simulacoes-historico.ts:477 devolve 1 para total <= 0. useHistoricoSimulacoesRegime.ts:78-95 tem apenas queryKey/enabled/staleTime/queryFn — sem placeholderData nem keepPreviousData —, entao ao trocar a queryKey para pagina 2 consulta.data fica undefined e o efeito reseta para 1 antes da resposta.

### A5. analisarFluxo descarta o erro das 3 consultas e devolve fluxo de caixa R$ 0,00 como se fosse dado real

**Onde:** `src/hooks/expert-actions/query-actions.ts:122` · _Integração Supabase_

```tsx
  if (empresaId) cpQuery = cpQuery.eq('empresa_id', empresaId);
  const { data: contasPagar } = await cpQuery;
...
  const { data: contasReceber } = await crQuery;
...
  const { data: saldos } = await cbQuery;
```

**Causa:** As tres consultas (linhas 122, 131 e 135) destruturam so `data`. Em erro (RLS, rede, 42703, timeout) o PostgREST devolve `data: null` e `error` preenchido; o codigo segue com `|| 0` nas somas das linhas 137-140.

**Impacto:** O Expert responde 'Saldo Atual R$ 0,00 / Receitas Previstas R$ 0,00 / Saldo Projetado R$ 0,00' e ainda dispara o bloco 'ALERTA: Saldo negativo projetado!' (linha 179) sobre dados que nunca chegaram. O dono decide caixa em cima de numero inventado, sem nenhum sinal de falha na tela.

**Correção:** Trocar por `const { data: contasPagar, error: erroPagar } = await cpQuery; if (erroPagar) throw erroPagar;` nas tres consultas. O resto do arquivo ja faz isso (ex.: linha 11 `if (error) throw error;`), entao o erro sobe para o tratamento do Expert em vez de virar zero.

> Verificador: query-actions.ts:122 `const { data: contasPagar } = await cpQuery;`, :131 `const { data: contasReceber } = await crQuery;` e :135 `const { data: saldos } = await cbQuery;` destruturam so `data`, sem `error`. As somas nas linhas 136-139 usam `|| 0` e o alerta de saldo negativo esta na linha 169. No mesmo arquivo consultarSaldos (:12), consultarCliente (:38) e consultarVencimentos (:207) fazem `if (error) throw error`, confirmando a inconsistencia. Rebaixo a severidade: so se manifesta quando uma das tres consultas falha (RLS/rede/timeout), nao no caminho normal, e o efeito fica na resposta do chat do Expert, nao no livro-caixa.

### A6. consultarSaldos/consultarVencimentos/consultarCliente do Expert ignoram a empresa ativa

**Onde:** `src/hooks/expert-actions/query-actions.ts:6` · _Integração Supabase_

```tsx
const { data, error } = await supabase
  .from('contas_bancarias')
  .select('banco, agencia, conta, saldo_atual, saldo_disponivel, tipo_conta')
  .eq('ativo', true)
  .order('saldo_atual', { ascending: false });
```

**Causa:** `consultarSaldos` (6), `consultarCliente` (33), `consultarFornecedor` (71) e `consultarVencimentos` (199 e 208) nao recebem nem aplicam `empresa_id`. No mesmo arquivo `analisarFluxo` (106) aceita `empresaId` — prova de que o parametro existe e foi esquecido nas demais. Pior: ali ele vem de `action.empresa_id`, campo opcional do payload da IA (`expert-actions/types.ts:39`), logo quase sempre `undefined`, e o filtro condicional das linhas 121/129/134 nao roda.

**Impacto:** Perguntar 'qual meu saldo?' no Expert devolve o somatorio bancario de todo o grupo, com detalhamento conta a conta de cada CNPJ, inclusive dos nao selecionados. Idem para vencimentos dos proximos N dias e para a ficha de cliente/fornecedor.

**Correção:** Dar a `consultarSaldos`, `consultarVencimentos`, `consultarCliente` e `consultarFornecedor` o escopo vindo de `useEmpresaScope()` em `useExpertActions.ts` e aplicar `.in('empresa_id', idsDoEscopo(escopo))` sempre, sem `if`. Em `analisarFluxo`, parar de confiar em `action.empresa_id` e usar o escopo da sessao.

> Verificador: consultarSaldos (query-actions.ts:5-10) so filtra `ativo`; consultarCliente (:33), consultarFornecedor (:70) e consultarVencimentos (:200, :209) nao recebem nem aplicam empresa_id — nenhuma dessas funcoes tem parametro de empresa na assinatura. analisarFluxo (:106) e a unica com `empresaId?`, alimentada por `action.empresa_id` em useExpertActions.ts:59, campo opcional em expert-actions/types.ts:39. Confirmado.

### A7. Seletor de conta bancaria lista contas de outras empresas e auto-seleciona a de maior saldo

**Onde:** `src/hooks/useBankAccounts.ts:65` · _Integração Supabase_

```tsx
const { data, error } = await supabase.from('contas_bancarias').select('*').order('banco');
```

**Causa:** `useBankAccounts()` nao tem parametro de empresa nem filtro, e `queryKey: ['bank-accounts']` nao carrega escopo. O consumidor `BankAccountSwitcher.tsx:34` usa a lista crua e, em `BankAccountSwitcher.tsx:51`, escolhe sozinho `accounts.sort((a,b) => (b.saldo_atual||0)-(a.saldo_atual||0))[0]`. Compare com `src/hooks/useFluxoCaixa.ts:48`, que aplica `qContas.eq('empresa_id', empresaId)` incondicionalmente.

**Impacto:** Usuario com duas empresas abre na empresa A e o seletor grava como conta corrente a de maior saldo, que pode ser da empresa B. O `handleSelect` dispara `sync-financial-filters` (linha 67) propagando esse `conta_bancaria_id` aos filtros das telas financeiras, que passam a filtrar a empresa A por uma conta da B: lista vazia e toast 'Filtrando dados para a conta <banco da outra empresa>'.

**Correção:** `useBankAccounts(empresaId)` com `enabled: !!empresaId`, `.eq('empresa_id', exigirEmpresa(empresaId))` e `empresaId` na `queryKey` para o cache nao vazar na troca de empresa. O `BankAccountSwitcher` passa `currentEmpresaId` de `useEmpresaScope()` e limpa a selecao do localStorage quando a conta sai do escopo.

> Verificador: useBankAccounts.ts:65 `const { data, error } = await supabase.from('contas_bancarias').select('*').order('banco');` sem filtro, queryKey `QUERY_KEYS.all` sem empresa (:63). BankAccountSwitcher.tsx:34 consome a lista crua e :51 faz `accounts.sort((a,b) => (b.saldo_atual||0)-(a.saldo_atual||0))[0]` gravando no localStorage; handleSelect dispara `sync-financial-filters` com o id (linhas ~66-70) e o toast cita o banco. Contraste confirmado em useFluxoCaixa.ts:48 `qContas = qContas.eq('empresa_id', empresaId);` incondicional. Nenhuma guarda de escopo no caminho.

### A8. Lista de boletos mistura empresas e o cache nao troca quando o usuario muda de empresa

**Onde:** `src/hooks/useBoletos.ts:40` · _Integração Supabase_

```tsx
    queryKey: ['boletos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('boletos')
        .select('*')
        .is('deleted_at', null)
```

**Causa:** Sem `.eq('empresa_id', ...)` e com `queryKey` fixa `['boletos']` (linha 40, invalidada em 30). A policy `boletos_grupo_select` e `(empresa_id IS NOT NULL) AND empresa_acessivel(empresa_id)` — devolve os boletos de todas as empresas vinculadas.

**Impacto:** A tela de boletos mostra titulos de CNPJs que nao sao o selecionado, com cedente de outra empresa; e como a chave de cache nao tem empresa, trocar de empresa no seletor nao refaz a consulta — a lista continua a mesma ate o staleTime expirar.

**Correção:** `queryKey: ['boletos', empresaId]` + `enabled: !!empresaId` + `.eq('empresa_id', exigirEmpresa(empresaId))`, com `empresaId` de `useEmpresaScope()`. Mesmo tratamento nas consultas auxiliares do formulario (`contas_bancarias`, linha 74).

> Verificador: useBoletos.ts:40 `queryKey: ['boletos']` e a query em :42-47 so filtra `deleted_at is null`, sem empresa_id; a invalidacao em :30 usa a mesma chave sem escopo. A consulta auxiliar de contas_bancarias do formulario (:73-76) tambem so filtra `ativo`. Tabela boletos tem coluna empresa_id (confirmado em src/integrations/supabase/types.ts). Trocar de empresa nao muda a chave, logo nao refaz a consulta.

### A9. Numero do boleto e gerado lendo o ultimo registro visivel, sem empresa, sem unicidade e sem transacao

**Onde:** `src/hooks/useBoletos.helpers.ts:75` · _Integração Supabase_

```tsx
export async function getNextBoletoNumber(): Promise<string> {
  const { data, error } = await supabase
    .from('boletos')
    .select('numero')
    .order('created_at', { ascending: false })
    .limit(1);
```

**Causa:** Le o `numero` do boleto mais recente que a RLS deixa ver e soma 1 (linha 86), sem `empresa_id`, sem `order('numero')` e fora de transacao. Confirmado no banco: `boletos` nao tem nenhum indice unico sobre `numero` (so `boletos_pkey` em `id`). O valor e usado no insert em `useBoletos.ts:107`.

**Impacto:** Dois boletos com o mesmo numero: (a) dois usuarios emitindo ao mesmo tempo leem o mesmo ultimo numero; (b) usuario com acesso a uma so empresa gera um numero que ja existe em outra empresa do grupo; (c) se o ultimo boleto criado tiver numero menor que o maximo (reemissao, importacao), o proximo repete. Numero duplicado quebra conciliacao e cobranca, e nao da para desfazer depois de registrado no Asaas.

**Correção:** Trocar a geracao no cliente por sequencia por empresa no banco (sequence ou RPC SECURITY DEFINER com `UPDATE ... RETURNING` sobre contador por `empresa_id`) e criar `CREATE UNIQUE INDEX boletos_empresa_numero_uniq ON public.boletos (empresa_id, numero) WHERE deleted_at IS NULL;` (indice simples, sem CONCURRENTLY, conforme AGENTS.md). Enquanto isso, no minimo filtrar por `empresa_id` e ordenar por `numero` desc em vez de `created_at`.

> Verificador: useBoletos.helpers.ts:75-80 le `select('numero').order('created_at', { ascending: false }).limit(1)` e :86-87 faz `parseInt(...) + 1` com padStart(5). Sem empresa_id, sem order por numero, fora de transacao. Usado em useBoletos.ts:107 `const numero = await getNextBoletoNumber();` e inserido em :196-197. As tres formas de colisao descritas (concorrencia, numero existente em outra empresa do grupo, ultimo criado com numero menor que o maximo) decorrem direto desse codigo, independente de indice no banco.

### A10. Centros de custo de todas as empresas aparecem na tela de cadastro e no dropdown de pagamento recorrente

**Onde:** `src/hooks/useCentrosCusto.ts:34` · _Integração Supabase_

```tsx
const { data, error } = await supabase.from('centros_custo').select('*').order('codigo');
```

**Causa:** `useAllCentrosCusto()` nao filtra empresa (policy `centros_custo_empresa_select` libera todas as acessiveis), mas a criacao no mesmo arquivo forca escopo: `useCriarCentroCusto` descarta o `empresa_id` recebido e grava `currentEmpresaId` (linhas 46-51). Consumidores: `src/pages/CentroCustos.tsx:17` e `src/components/pagamentos-recorrentes/PagamentoRecorrenteForm.tsx:50`.

**Impacto:** Na tela de Centros de Custo o usuario ve e edita centros de outro CNPJ junto com os seus, mas tudo que cria nasce so na empresa ativa — lista e cadastro nao batem. No formulario de pagamento recorrente da para escolher empresa A (linha 61) e um centro de custo da empresa B, gravando lancamento com centro de custo de outra empresa; relatorios por centro de custo deixam de fechar.

**Correção:** Em `useAllCentrosCusto`, receber o escopo e aplicar `.in('empresa_id', idsDoEscopo(escopo))` com `enabled` dependente do escopo e `empresaId` na `queryKey`. No `PagamentoRecorrenteForm`, filtrar as opcoes de centro de custo pelo `empresa_id` escolhido no proprio formulario e limpar `centro_custo_id` quando a empresa muda.

> Verificador: useCentrosCusto.ts:34 `await supabase.from('centros_custo').select('*').order('codigo')` sem filtro, enquanto useCriarCentroCusto nas linhas 48-51 descarta o empresa_id recebido (`const { empresa_id: _empresaIdIgnorada, ...dados } = centro;`) e grava `currentEmpresaId`. Consumidores confirmados: CentroCustos.tsx:17 e PagamentoRecorrenteForm.tsx:50; no formulario o select de centro de custo em :301-313 faz `centrosCusto.map((cc) => ...)` sem nenhum filtro pelo empresa_id escolhido (:63/:80). Lista e cadastro realmente divergem.

### A11. 365 `<Label>` sem `htmlFor` deixam campos de formulário sem nome acessível

**Onde:** `src/components/contas-pagar/PagarViaPixDialog.tsx:113` · _Acessibilidade_

```tsx
<Label>Valor (R$) *</Label>
<Input
  type="number"
  step="0.01"
  min="0.01"
  max={saldoRestante}
  value={valor}
```

**Causa:** `src/components/ui/label.tsx` é o Radix `LabelPrimitive.Root` puro: associa o controle APENAS via `htmlFor`/`id`. Varredura de todo o `src/`: 365 `<Label>` sem `htmlFor`, e ZERO deles envolve o controle (o `<Input>`/`<Select>` é sempre irmão, nunca filho). Resultado: nenhuma associação programática. Contagem: 391 `<Label>` sem `htmlFor` vs 455 com. O scanner de inputs confirmou 366 `<Input>`/`<Textarea>` sem `id`, `aria-label`, `aria-labelledby` ou `{...field}`.

**Impacto:** Leitor de tela anuncia "caixa de edição, em branco" nos campos. Neste diálogo específico o usuário cego paga um fornecedor por PIX sem saber qual campo é o valor — risco de transferência com valor errado. O padrão se repete em telas de dinheiro: AplicarDescontoDialog.tsx:115 (desconto), TransferenciaDialog.tsx:164, NovaContaDialog.tsx:138-167, Vendedores.tsx:130-152 (meta mensal), ContextoForm.tsx:145-173 (8 campos tributários seguidos).

**Correção:** Gerar id e ligar os dois. Padrão mínimo por campo:

```tsx
const idValor = useId();
...
<Label htmlFor={idValor}>Valor (R$) *</Label>
<Input id={idValor} type="number" ... />
```

Para erradicar de vez: migrar esses formulários para `FormField`/`FormItem`/`FormControl` de `src/components/ui/form.tsx`, que já faz o wiring (`formItemId`, `aria-describedby`, `aria-invalid` — linhas 58 e 109-110). Um lint gate (`jsx-a11y/label-has-associated-control`) impede a regressão.

> Verificador: Confirmado. PagarViaPixDialog.tsx:113-121: `<Label>Valor (R$) *</Label>` seguido de `<Input type="number" ...>` irmão, sem `id`, sem `aria-label`, sem placeholder. src/components/ui/label.tsx:15 é `LabelPrimitive.Root` puro — associa só por htmlFor/id, e o Label não envolve o controle. Nome acessível realmente vazio. Severidade rebaixada: o diálogo tem DialogTitle/DialogDescription com o fornecedor e o saldo, o input tem type/min/max, e é um campo só de valor — degrada uso real do leitor de tela, não bloqueia nem causa erro de valor por si.

### A12. Dashboard inicial baixa contas a pagar/receber em paginas sequenciais (await dentro do for), sem filtro de empresa

**Onde:** `src/hooks/financial/useContasPagar.ts:56` · _Performance_

```tsx
for (; pagina < MAX_PAGINAS_CONTAS_PAGAR; pagina += 1) {
  const inicio = pagina * PAGINA_CONTAS_PAGAR;
  ...
  const { data, error, count } = await query;
```

**Causa:** O loop pagina de 1.000 em 1.000 com `await` dentro do `for`: a pagina N+1 so parte depois que a N volta. O `count: 'exact'` da primeira pagina ja da o total, entao as demais poderiam ir em paralelo (`Promise.all`). Pior: `useDashboardMetrics.ts:47` chama `useContasPagar()` sem empresaId, entao nao ha `.eq('empresa_id')` e o loop varre as contas de todas as empresas que a RLS permite. O mesmo padrao esta em `useContasReceber.ts:47`/`:65`, e os dois rodam juntos na mesma tela.

**Impacto:** A tela inicial (rota de pouso) fica em esqueleto por N round-trips em serie: 12 mil titulos em aberto = 12 idas e voltas so para pagar, mais as de receber. Em latencia tipica de 150-300 ms por chamada sao 4-8 s de espera antes de qualquer numero aparecer, e piora linearmente conforme a base cresce.

**Correção:** Buscar a pagina 0 com `count: 'exact'`, calcular `Math.ceil(total / PAGINA)` e disparar as paginas restantes com `Promise.all` (em lotes de 4-5 para nao estourar o pool do PostgREST). Melhor ainda: como os consumidores usam isto como agregado (KPIs), trocar por RPC/view que ja devolva os totais somados no banco — `useTotaisContasPagar`/`useTotaisContasReceber` (ja existentes, usados nas linhas 68-74 de useDashboardMetrics.ts) mostram que o caminho agregado existe. E passar `currentEmpresaId` na chamada de useDashboardMetrics.ts:47/49.

> Verificador: useContasPagar.ts:56-85 confirma o `for` com `await query` dentro (linha 74) e `count:'exact'` so na pagina 0 (linha 65) — as paginas seguintes sao estritamente sequenciais; `.eq('empresa_id')` so e aplicado se `empresaId` vier (linhas 70-72). useDashboardMetrics.ts:47 e :49 chamam `useContasPagar()`/`useContasReceber()` sem argumento, e o filtro por empresa so acontece depois, em memoria (useDashboardMetrics.ts:103-112). useContasReceber.ts repete o mesmo laco (linhas 47-76). Nenhuma guarda cobre isso.

### A13. DRE/Balanco por competencia puxa ate 20.000 partidas contabeis sem data inicial e agrega no browser

**Onde:** `src/hooks/useDemonstrativosContabeis.ts:59` · _Performance_

```tsx
.lte('lancamento.data_lancamento', fim)
  .neq('lancamento.status', 'cancelado')
  .limit(20000);
```

**Causa:** O filtro so tem limite superior (`lte fim`) — nao ha `gte`. Para o saldo acumulado a consulta traz todo o historico contabil ate a data, com join aninhado em `plano_contas` e `lancamentos_contabeis`, e entao filtra o periodo e soma em JS (`calcularPorCompetencia`, linhas 70-84). O teto de 20.000 tambem trunca em silencio numa empresa com mais movimento.

**Impacto:** Abrir Demonstrativos em modo competencia transfere e desserializa dezenas de MB numa empresa com alguns anos de escrituracao, travando a aba durante o parse. Acima de 20.000 partidas o DRE passa a mostrar numero errado sem aviso.

**Correção:** Mover a agregacao para o banco: ja existe `fn_balancete` (citada no comentario das linhas 53-56) que ignora 'cancelado'. Chamar uma RPC que devolva saldo por conta no periodo + saldo acumulado ate o inicio, em vez de trazer as partidas. Se o caminho atual for mantido no curto prazo, adicionar `.gte` para o periodo e buscar o acumulado por RPC separada.

> Verificador: useDemonstrativosContabeis.ts:54-60: ha `.lte('lancamento.data_lancamento', fim)` e nao existe nenhum `.gte` na query; `.limit(20000)` fecha o builder e o recorte do periodo e feito em JS depois (`all.filter(...)` + `calcularPorCompetencia(periodo, all)` nas linhas 71-78). O select tem join aninhado em plano_contas e lancamentos_contabeis!inner. O corte em 20.000 e silencioso (nenhum aviso ao usuario), o que alem do custo produz DRE errado.

### A14. Todos os widgets do dashboard entram no chunk da rota inicial, inclusive os desligados pelo usuario

**Onde:** `src/components/dashboard/DashboardExecutivo.tsx:16` · _Performance_

```tsx
import { FluxoCaixaChart } from './FluxoCaixaChart';
...
import { BlingNFeTab } from '@/components/bling/BlingNFeTab';
import { InadimplenciaSegmentada } from '@/components/analytics/InadimplenciaSegmentada';
import { BenchmarkingSetorial } from '@/components/analytics/BenchmarkingSetorial';
```

**Causa:** Os ~20 widgets sao importados estaticamente (linhas 9-27), mas a renderizacao e condicional: `widgets.filter((w) => w.visible).map(...)` na linha 350-359, com visibilidade vinda de `useDashboardConfig` (localStorage). Quem desliga metade dos widgets continua baixando o codigo deles. Os quatro graficos arrastam o chunk `chart-vendor` (recharts) e BlingNFeTab/Benchmarking arrastam `src/components/bling` (160 KB de fonte) e `src/components/analytics`.

**Impacto:** O App faz lazy de todas as 90 paginas (routes/*Pages.ts), mas a rota de pouso — a que todo usuario abre primeiro — carrega o dashboard inteiro de uma vez. E o maior componente isolado do tempo ate a primeira tela util, e nenhuma economia chega a quem personalizou o painel.

**Correção:** Trocar os widgets por `lazy()` + `<Suspense fallback={<DashboardSkeleton/>}>` dentro de `renderWidget` (linha 102), mantendo estaticos apenas os KPIs do topo e o esqueleto. Assim `chart-vendor`, `bling` e `analytics` so baixam se o widget correspondente estiver visivel.

> Verificador: DashboardExecutivo.tsx:16 e `import { FluxoCaixaChart } from './FluxoCaixaChart';` e as linhas 22-25 importam BlingNFeTab, BlingFinanceiroPanel, InadimplenciaSegmentada e BenchmarkingSetorial estaticamente; nao ha `lazy()` nem Suspense no arquivo. A renderizacao e condicional: `widgets.filter((w) => w.visible).map(...)` nas linhas 350-359, com `renderWidget` (linha 102) decidindo por switch. Ou seja, codigo baixado independe da visibilidade.

### A15. Indicador de balanco puxa um ano inteiro de lancamentos com partidas aninhadas para mostrar 5 linhas

**Onde:** `src/hooks/useLancamentosContabeis.ts:30` · _Performance_

```tsx
.select('*, partidas:partidas_contabeis(*, conta:plano_contas(codigo, descricao, nome))')
  .eq('empresa_id', empresaId)
  .gte('data_lancamento', inicio)
  .lte('data_lancamento', fim)
```

**Causa:** Sem `limit` e com select aninhado em dois niveis: traz todo lancamento do ano, cada um com todas as partidas e o plano de contas repetido. Em `BalancoDesequilibrioIndicator.tsx:43` o hook e chamado incondicionalmente, antes do early-return `if (equilibrado)` da linha 65, e o resultado so alimenta um `slice(0, 5)` de um mes (linhas 49-59). `LancamentosTabConteudo.tsx:235` tambem corta com `.slice(0, 100)` na renderizacao.

**Impacto:** Abrir o Balanco Patrimonial dispara, em segundo plano, o download do ano contabil completo — mesmo quando o balanco esta equilibrado e o popover nunca abre. Numa empresa com movimento diario sao milhares de lancamentos x partidas, varios MB de JSON por troca de ano/empresa.

**Correção:** No indicador, trocar por consulta dedicada: `.order('valor_total', { ascending: false }).limit(5)` restrita ao mes exibido, e mover a chamada para depois do `if (equilibrado)` (ou condiciona-la com `enabled: !equilibrado`). Em `useLancamentosContabeis`, acrescentar `limit`/paginacao e reduzir o select aninhado aos campos realmente lidos.

> Verificador: useLancamentosContabeis.ts:30-35 confirma o select aninhado em dois niveis (`partidas:partidas_contabeis(*, conta:plano_contas(...))`) com `.gte`/`.lte` do ano inteiro e sem `limit`. Em src/components/demonstrativos/BalancoDesequilibrioIndicator.tsx:43 a chamada e incondicional (sem `enabled`), antes do early-return `if (equilibrado)` da linha 64, e o resultado so alimenta o `.slice(0, 5)` do mes (linhas 48-58). Nenhuma guarda evita a busca no caso equilibrado.

### A16. Excluir nível do fluxo de aprovação apaga a etapa de alçada sem confirmar

**Onde:** `src/components/aprovacoes/ConfiguracaoAprovacaoCard.tsx:356` · _UX e integridade de fluxo_

```tsx
<Button
  aria-label="Excluir nível"
  variant="ghost"
  size="icon"
  className="opacity-0 group-hover:opacity-100 ... text-destructive"
  disabled={excluirNivelMutation.isPending}
  onClick={() => excluirNivelMutation.mutate(nivel.id)}
>
```

**Causa:** `useExcluirFluxoNivel` faz DELETE físico: `supabase.from('fluxos_aprovacao_niveis').delete().eq('id', id)` (src/hooks/useAprovacoes.ts:316). O botão só aparece no hover, fica ao lado do lápis de editar, e o arquivo não tem nenhum diálogo de confirmação.

**Impacto:** Remove de forma irreversível uma etapa da cadeia de aprovação de pagamentos. Com a etapa apagada, pagamentos que exigiam aquele aprovador passam a correr sem ele — é um controle de dinheiro que some silenciosamente (o toast diz apenas "Etapa removida").

**Correção:** Usar o `useConfirm` já existente no projeto (padrão de src/components/categorias/CategoriaTable.tsx:100): `onClick={() => confirmar({ title: `Excluir o nível ${nivel.ordem} do fluxo?`, description: 'Pagamentos que exigiam este aprovador passam a ser aprovados sem ele. Não há como desfazer.', confirmText: 'Excluir' }, () => excluirNivelMutation.mutate(nivel.id))}` e renderizar `{confirmDialog}`.

> Verificador: ConfiguracaoAprovacaoCard.tsx:350-357 confirma o botão `aria-label="Excluir nível"` com `onClick={() => excluirNivelMutation.mutate(nivel.id)}`, colado ao lápis de editar; grep por AlertDialog/ConfirmDialog/useConfirm no arquivo retorna 0. useAprovacoes.ts:310-316 é DELETE físico em `fluxos_aprovacao_niveis`. Baixei de crítico: a tela tem formulário de "adicionar nível" (setNovoNivel, ~linha 370), então a etapa é recriável — é perda de configuração de controle, não dado irrecuperável.

### A17. Falha de consulta vira "não há nada cadastrado" — a tela mente para o usuário

**Onde:** `src/pages/ContasReceberConteudoConteudo.tsx:187` · _UX e integridade de fluxo_

```tsx
{sortedContas.length === 0 ? (
  <EmptyState
    title={contas.length === 0 ? 'Repositório Vazio' : 'Nenhuma Correspondência'}
    description={contas.length === 0
      ? 'Inicie a governança de ativos adicionando seu primeiro título.'
```

**Causa:** Não existe `onError` global de QUERY: o `queryClient` só instala `mutationCache: new MutationCache({ onError: tratarErroGlobalDeMutacao })` (src/lib/queryClient.ts:93) — nada para queries. E as telas não consomem `isError`: ContasReceber.tsx:44 desestrutura só `isLoading`, Clientes.tsx:91 só `isLoading, isPlaceholderData`, Fornecedores.tsx:89 idem. Quando a query falha (RLS 42501, 5xx, rede), `data` fica undefined, a lista vira `[]` e o ramo de "vazio" é renderizado. Só 17 das 224 páginas em src/pages tratam `isError`.

**Impacto:** Em contas a receber, clientes e fornecedores, uma falha de permissão ou de rede é apresentada como "nenhum registro cadastrado", com CTA convidando a criar o primeiro. O usuário conclui que os dados sumiram, ou cadastra de novo algo que já existe — duplicando título a receber e cliente. É o pior dos dois mundos: dado financeiro aparentemente zerado e nenhum sinal de erro.

**Correção:** Duas frentes: (1) instalar `queryCache: new QueryCache({ onError: toastErroPadrao })` no queryClient (src/lib/queryClient.ts:92), para nenhuma query falhar em silêncio — espelhando o que já foi feito para mutações no E-054; (2) nas listas, expor `isError`/`error` da query e renderizar um estado de erro com botão "Tentar de novo" (refetch) em vez do EmptyState — ContasPagar.tsx:211-213 já faz exatamente isso (`isError={logic.isError} error={logic.error}`) e serve de modelo.

> Verificador: Confirmado nos três pontos: queryClient.ts:92-93 instala só `mutationCache: new MutationCache(...)` e grep por QueryCache/queryCache no arquivo retorna 0; grep por `isError` em src/pages/ContasReceber*.tsx retorna 0; useContasReceberLogic.ts:111 faz `const contas = useMemo(() => paginatedResult?.data || [], ...)`, então erro vira lista vazia e cai no EmptyState de ContasReceberConteudoConteudo.tsx:187-196. ContasPagar.tsx:211-213 realmente passa `isError`/`error`/`onRetry`, servindo de contramodelo. Baixei de crítico: não quebra nem vaza dado, mas apresenta falha como "vazio" com CTA de cadastro — degradação real de uso com risco de duplicidade.

### A18. "Ver todas" das oportunidades de elisão leva a rota inexistente (404 em tela cheia)

**Onde:** `src/components/tributario/dashboard/OportunidadesElisaoWidget.tsx:27` · _UX e integridade de fluxo_

```tsx
<Button asChild variant="ghost" size="sm">
  <Link to="/tributario/oportunidades">
    Ver todas <ArrowRight className="h-3 w-3 ml-1" />
  </Link>
</Button>
```

**Causa:** A rota registrada é `/tributario/oportunidades-elisao` (src/routes/tributarioRoutes.tsx; é o destino usado em SimulacaoRegimes.tsx:241 e RecomendacaoExecutiva.tsx:385). `/tributario/oportunidades` não existe em nenhum `path=` do projeto, então cai no catch-all `<Route path="*" element={<NotFound />} />` (src/App.tsx:144).

**Impacto:** O botão do widget do dashboard tributário sempre quebra. Pior: o 404 está sob `LayoutPublico`, então o usuário logado perde sidebar e header e vai parar numa página 404 de tela cheia, tendo que voltar pelo botão da própria 404.

**Correção:** Trocar para `<Link to="/tributario/oportunidades-elisao">`.

> Verificador: OportunidadesElisaoWidget.tsx:27 é `<Link to="/tributario/oportunidades">`; grep de `path=` em src/routes/tributarioRoutes.tsx lista `/tributario/oportunidades-elisao` (linha 73) e nenhum `/tributario/oportunidades` nem wildcard `/tributario/*`. App.tsx:143-145 confirma `<Route element={<LayoutPublico />}><Route path="*" element={<NotFound />} /></Route>`. O widget é renderizado de fato (DashboardTributario.tsx:314).

### A19. "Importar histórico tributário" no estado vazio navega para rota inexistente

**Onde:** `src/pages/tributario/oportunidades-elisao/AnaliseTab.tsx:59` · _UX e integridade de fluxo_

```tsx
<Button onClick={() => navigate('/tributario/historico')} variant="outline" className="gap-2">
  <Upload className="h-4 w-4" aria-hidden="true" />
  Importar histórico tributário
</Button>
```

**Causa:** As rotas existentes são `/tributario/historico-financeiro` e `/tributario/historico-simulacoes` (src/routes/tributarioRoutes.tsx). `/tributario/historico` não existe; o navigate cai no catch-all de 404 (src/App.tsx:144).

**Impacto:** É o único CTA do estado vazio — a tela diz "nenhuma oportunidade encontrada, importe 12 meses de histórico" e o botão que deveria resolver isso joga o usuário num 404 sem shell. O caminho de recuperação do fluxo está quebrado exatamente onde o usuário mais precisa dele.

**Correção:** Apontar para a rota real de importação de histórico: `navigate('/tributario/historico-financeiro')` (ou `/tributario/importacao-xml`, conforme a origem dos 12 meses que o texto pede). Vale adicionar um teste que cruze todo `navigate('/...')`/`<Link to="/...">` com os `path=` registrados em src/routes/, já que estes dois passaram despercebidos.

> Verificador: AnaliseTab.tsx:58-59 confirma `onClick={() => navigate('/tributario/historico')}`, único CTA do bloco "Nenhuma oportunidade aplicável encontrada". As rotas registradas são `/tributario/historico-financeiro` (tributarioRoutes.tsx:65) e `/tributario/historico-simulacoes` (209); `/tributario/historico` não aparece em nenhum `path=` e cai no catch-all de App.tsx:144.

### A20. Orçamento é apagado fisicamente por um ícone ao lado do lápis, sem confirmação

**Onde:** `src/pages/Orcamentos.tsx:285` · _UX e integridade de fluxo_

```tsx
<Button
  aria-label="Excluir orçamento"
  variant="ghost"
  size="icon"
  onClick={() => deleteBudget.mutate(budget.id)}
  className="h-8 w-8 text-foreground/40 hover:text-destructive"
>
```

**Causa:** `useDeleteBudget` executa `supabase.from('budgets').delete().eq('id', id)` (src/hooks/useBudget.ts:149) — DELETE físico, sem soft delete. O botão fica imediatamente ao lado do botão de editar (Orcamentos.tsx:276), ambos ghost/icon do mesmo tamanho, e a página não tem AlertDialog nem useConfirm.

**Impacto:** Errar o alvo entre "editar" e "excluir" apaga o orçamento da empresa de forma irreversível, com todo o planejamento de centro de custo que ele representa. Não há lixeira nem desfazer.

**Correção:** Envolver com o `useConfirm` do projeto, citando o nome do orçamento e o período: `confirmar({ title: `Excluir o orçamento "${budget.nome}"?`, description: 'A exclusão é definitiva e não há como recuperar o planejamento.', confirmText: 'Excluir' }, () => deleteBudget.mutate(budget.id))`.

> Verificador: Orcamentos.tsx:280-288 confirma o botão `aria-label="Excluir orçamento"` com `onClick={() => deleteBudget.mutate(budget.id)}` imediatamente após o de editar (272-279), ambos ghost/icon h-8 w-8; grep por AlertDialog/ConfirmDialog/useConfirm no arquivo retorna 0. useBudget.ts:145-151 é `.from('budgets').delete().eq('id', id)` — delete físico, sem soft delete.

### A21. Botão "Excluir contrato" na verdade cancela o contrato — e não confirma nada

**Onde:** `src/components/contratos/GestaoContratos.tsx:253` · _UX e integridade de fluxo_

```tsx
<Button
  aria-label="Excluir contrato"
  size="icon"
  variant="ghost"
  onClick={() => deleteContrato.mutate(c.id)}
>
  <Trash2 className="h-4 w-4 text-destructive" />
</Button>
```

**Causa:** `useDeleteContrato` faz `.from('contratos').update({ status: 'cancelado' })` (src/hooks/useContratos.ts:112-113), ou seja, cancela — não exclui. O rótulo acessível diz "Excluir contrato" e o ícone é a lixeira. O arquivo não tem nenhum diálogo de confirmação, e o botão só é renderizado para contratos com `status === 'ativo'`.

**Impacto:** Dois problemas no mesmo clique: (a) o usuário acha que está apagando um registro e na prática registra um cancelamento contratual, que é evento de negócio com efeito sobre faturamento e renovação; (b) acontece sem confirmação, direto num contrato ativo. Quem buscava "sumir com a linha da tela" cancela um contrato vigente.

**Correção:** Alinhar rótulo e comportamento, e confirmar: trocar `aria-label` e ícone para "Cancelar contrato" (ex.: `XCircle`) e passar por `confirmar({ title: `Cancelar o contrato "${c.titulo}"?`, description: 'O contrato passa para o status cancelado e deixa de gerar cobranças.', confirmText: 'Cancelar contrato' }, () => deleteContrato.mutate(c.id))`.

> Verificador: GestaoContratos.tsx:248-257 confirma: botão só para `c.status === 'ativo'`, `aria-label="Excluir contrato"`, ícone Trash2, `onClick={() => deleteContrato.mutate(c.id)}`; grep de confirmação no arquivo retorna 0. useContratos.ts:107-118 faz `.from('contratos').update({ status: 'cancelado' })` e o toast diz "Contrato cancelado!". Como o botão só aparece em contrato ativo e a tela não oferece nada para voltar ao status ativo, o efeito é irreversível pela interface.

### A22. Revogar chave de API apaga a chave em produção sem confirmação

**Onde:** `src/pages/admin/ApiManagement.tsx:187` · _UX e integridade de fluxo_

```tsx
onClick={() =>
  revokeApiKey.mutate({
    id: key.id,
    empresa_id: currentEmpresaId || '',
  })
}
```

**Causa:** `useRevokeApiKey` faz DELETE físico em `api_keys` (src/hooks/useApiKeys.ts:66-70). A página inteira não tem AlertDialog nem useConfirm (grep retorna 0 ocorrências), e o botão é um ícone de lixeira na última coluna da tabela.

**Impacto:** Um clique derruba na hora qualquer integração que use aquela chave — e a chave não pode ser recuperada (só gerada de novo, com reconfiguração do lado do cliente). A tabela mostra "Nunca usada"/último uso, mas nada impede revogar a chave errada, inclusive uma em uso ativo.

**Correção:** Confirmar citando nome e prefixo da chave e o efeito: `confirmar({ title: `Revogar a chave "${key.nome}"?`, description: 'Toda integração que usa esta chave para de funcionar imediatamente. A chave não pode ser recuperada.', confirmText: 'Revogar' }, () => revokeApiKey.mutate({ id: key.id, empresa_id: currentEmpresaId! }))`. Aproveitar para não mandar `empresa_id: ''` quando não há empresa (o filtro `.eq('empresa_id','')` falha com erro 22P02 de uuid inválido) — desabilitar o botão sem `currentEmpresaId`.

> Verificador: ApiManagement.tsx:181-194 confirma o botão `aria-label="Revogar chave"` chamando `revokeApiKey.mutate({ id: key.id, empresa_id: currentEmpresaId || '' })` direto; grep por AlertDialog/ConfirmDialog/useConfirm no arquivo retorna 0. useApiKeys.ts:62-73 é `.from('api_keys').delete().eq('id', id).eq('empresa_id', empresa_id)` — delete físico. O `empresa_id: ''` chega mesmo ao `.eq()`, como o achado aponta.

### A23. Aba de Contabilidade quebra em qualquer tela: 14 abas em grade de 3/12 colunas dentro de uma barra de altura fixa (40px)

**Onde:** `src/pages/Contabilidade.tsx:191` · _Responsividade, SEO e manutenibilidade_

```tsx
<TabsList className="grid w-full grid-cols-3 md:grid-cols-12">
  <TabsTrigger value="inicio" className="gap-1.5">
    <LayoutGrid className="h-4 w-4" />
    Início
  </TabsTrigger>
```

**Causa:** A pagina tem 14 <TabsTrigger> (confirmado: grep -c no arquivo = 14). O primitivo define altura fixa e texto sem quebra: src/components/ui/tabs.tsx:30 'inline-flex h-10 items-center justify-center' e src/components/ui/tabs.tsx:76 'whitespace-nowrap'. A classe 'grid' sobrescreve o display, mas o 'h-10' continua valendo. Com grid-cols-3 no mobile, 14 itens geram 5 linhas de grade espremidas numa caixa de 40px; em md (768px) sao 2 linhas e cada celula tem ~64px para rotulos como 'Lancamentos' com whitespace-nowrap.

**Impacto:** O contador nao consegue navegar o modulo de Contabilidade no celular nem no tablet: as abas se sobrepoem, vazam por cima do conteudo abaixo e os rotulos saem da celula. Em notebook (768-1023px) o problema persiste porque so em md ja sao 12 colunas para 14 abas.

**Correção:** Trocar a grade fixa por uma barra rolavel horizontal, que e o padrao para muitas abas: na pagina, `<div className="overflow-x-auto"><TabsList className="inline-flex w-max h-auto flex-nowrap">...</TabsList></div>` (remover `grid w-full grid-cols-3 md:grid-cols-12`). Se quiser manter a grade, usar `h-auto` + colunas coerentes com 14 itens (`grid-cols-2 sm:grid-cols-4 lg:grid-cols-7`), nunca `h-10` com mais itens do que colunas.

> Verificador: src/pages/Contabilidade.tsx:191 tem exatamente `<TabsList className="grid w-full grid-cols-3 md:grid-cols-12">` e `grep -c "TabsTrigger value="` = 14. O primitivo em src/components/ui/tabs.tsx:30 aplica 'inline-flex h-10 items-center justify-center' e o trigger em :76 'whitespace-nowrap'. src/lib/utils.ts usa twMerge, logo `grid` vence `inline-flex` (mesmo grupo display) mas `h-10` permanece — altura fixa de 40px com 5 linhas de grade no mobile e 2 linhas em md+ (14 itens / 12 colunas vale de 768px para cima, inclusive desktop). Nao ha overflow-hidden no wrapper, entao o conteudo transborda sobre o TabsContent. Nenhuma guarda ignorada.

### A24. Configuracoes: 14 abas em grid-cols-12 e barra forcada a 1500px, mais larga que a tela do notebook

**Onde:** `src/pages/Configuracoes.tsx:124` · _Responsividade, SEO e manutenibilidade_

```tsx
<TabsList className="grid w-full grid-cols-12 lg:w-[1500px]">
```

**Causa:** Sao 14 <TabsTrigger> dentro de 12 colunas, o que gera uma segunda linha de grade dentro do 'h-10' fixo de src/components/ui/tabs.tsx:30. Alem disso, a partir de lg (1024px) a barra passa a ter largura fixa de 1500px — maior que a area util de telas de 1280px ou 1440px, que sao as mais comuns.

**Impacto:** A tela de Configuracoes (regua de cobranca, templates, anti-duplicidade, seguranca, integracoes) mostra as duas ultimas abas sobrepostas ou cortadas, e em notebook de 1280/1440px a pagina inteira ganha barra de rolagem horizontal por causa da barra de 1500px.

**Correção:** Remover `grid grid-cols-12 lg:w-[1500px]` e usar barra rolavel: `<div className="overflow-x-auto"><TabsList className="inline-flex w-max h-auto flex-nowrap">`. Isso tambem elimina a necessidade do truque `hidden sm:inline` nos rotulos (linhas 126-188), que hoje esconde o texto de todas as abas no mobile e deixa 14 icones iguais sem legenda.

> Verificador: src/pages/Configuracoes.tsx:124 e literalmente `<TabsList className="grid w-full grid-cols-12 lg:w-[1500px]">` e o arquivo tem 14 TabsTrigger. `w-full` e `lg:w-[1500px]` sao breakpoints diferentes, entao twMerge mantem os dois: a partir de 1024px a barra tem largura fixa de 1500px. O `h-10` do primitivo (tabs.tsx:30) continua valendo com 2 linhas de grade. O wrapper da pagina (linha 111) e so `space-y-6`, sem overflow — confirmei com `grep -n overflow src/pages/Configuracoes.tsx` (nenhum resultado), ou seja nada clipa nem rola a barra.

## MÉDIO (22)

### M1. DashboardExecutivo congela a empresa no mount: trocar de empresa nao muda nenhum KPI

**Onde:** `src/components/dashboard/DashboardExecutivo.tsx:50` · _Bugs e estado (React)_

```tsx
const { currentEmpresaId } = useAuth();
const [empresaFilter, setEmpresaFilter] = useState<string>(currentEmpresaId || 'all');
```

**Causa:** empresaFilter e um estado derivado de currentEmpresaId capturado apenas no primeiro render; o arquivo nao tem um unico useEffect (grep -c useEffect = 0), portanto nao ha ressincronizacao. empresaFilter alimenta useDashboardMetrics (:57-61) e a queryKey ['bloqueios-duplicidade-stats', empresaDuplicidades] (:68). Como a troca de empresa nao desmonta a rota (setCurrentEmpresaId so grava storage e dispara eventos, sem reload), o componente permanece montado com o valor antigo.

**Impacto:** Depois de trocar de empresa, o dashboard executivo (tela inicial) continua somando KPIs, fluxo de caixa e bloqueios de duplicidade da empresa anterior, sem nenhum indicio visual - o cabecalho mostra a empresa nova.

**Correção:** Sincronizar o filtro com o escopo: `useEffect(() => { setEmpresaFilter(currentEmpresaId || 'all'); }, [currentEmpresaId]);` (respeitando uma escolha manual do usuario via ref, se quiser preserva-la), ou eliminar o estado duplicado e derivar `const empresaFilter = escolhaManual ?? currentEmpresaId ?? 'all'`.

> Verificador: DashboardExecutivo.tsx:49-50 confirmado (`const { currentEmpresaId } = useAuth();` / `useState<string>(currentEmpresaId || 'all')`), grep -c useEffect = 0, empresaFilter alimenta useDashboardMetrics (:57-61) e a queryKey de duplicidades (:66-69). Montado em src/pages/Index.tsx:4, sem key de remount por empresa. Severidade rebaixada: DashboardFiltersHeader (:208-213) exibe empresaFilter e expoe setEmpresaFilter, entao o valor congelado fica visivel na tela e o usuario consegue corrigir — nao e silencioso como o achado afirma.

### M2. Pagina BI nao segue a troca de empresa depois da primeira selecao

**Onde:** `src/pages/BI.tsx:29` · _Bugs e estado (React)_

```tsx
useEffect(() => {
  if (currentEmpresaId) {
    setEmpresaId((prev) =>
      prev === 'todas' && prev !== currentEmpresaId ? currentEmpresaId : prev
    );
  }
}, [currentEmpresaId]);
```

**Causa:** A guarda `prev === 'todas'` faz o efeito atualizar o estado apenas enquanto a selecao ainda for o default. Depois que empresaId assume um id (inclusive no proprio mount, quando currentEmpresaId ja existe), qualquer troca posterior de empresa e ignorada. empresaId e usado nos filtros client-side de todos os graficos (ex.: :56 `contasPagar.filter((c) => c.empresa_id === empresaId)`), sobre dados que vem de useContasPagar()/useContasReceber() sem escopo (todas as empresas acessiveis).

**Impacto:** O usuario troca de empresa e os paineis de BI continuam calculados sobre a empresa anterior, sem aviso.

**Correção:** Seguir o escopo quando o usuario nao escolheu explicitamente outra empresa no seletor local: trocar a guarda por uma ref que marque a escolha manual, e no efeito fazer `if (!escolhaManualRef.current) setEmpresaId(currentEmpresaId)`. Alternativa mais simples e consistente com o resto do projeto: remover o estado local e usar o escopo direto.

> Verificador: BI.tsx:28-34 confirmado literalmente, com a guarda `prev === 'todas' && prev !== currentEmpresaId`; estado inicial em :20 ja assume currentEmpresaId quando existe, entao o efeito nunca mais atualiza. empresaId filtra client-side em :56-78 sobre useContasPagar/useContasReceber sem escopo. Severidade rebaixada: empresaId e setEmpresaId sao passados ao BIFuturista (:372-375), que renderiza o seletor local de empresa — a empresa usada fica visivel e o usuario pode troca-la ali.

### M3. Clientes e Fornecedores nao voltam para a pagina 1 quando o filtro muda

**Onde:** `src/pages/Fornecedores.tsx:144` · _Bugs e estado (React)_

```tsx
// Reset to page 1 when filters change
const handlePageSizeChange = (size: number) => {
  setPageSize(size);
  setCurrentPage(1);
};
```

**Causa:** O comentario anuncia o reset por mudanca de filtro, mas setCurrentPage(1) so e chamado em clearFilters (:140) e handlePageSizeChange (:148). Alterar debouncedSearch, statusFilter ou estadoFilter muda a queryKey mantendo page=N. Nem o hook (useFornecedoresPaginated) nem a pagina clampam currentPage contra totalPages - ao contrario de useContasPagarLogic.ts:139, que faz esse ajuste. Clientes.tsx:166-172 tem exatamente o mesmo desenho.

**Impacto:** Estando na pagina 5 e digitando uma busca que retorna 1 pagina, o usuario ve a tabela vazia com 'Nenhum fornecedor encontrado' mesmo havendo resultados, e precisa descobrir sozinho que deve voltar de pagina.

**Correção:** Resetar junto com o filtro: `useEffect(() => { setCurrentPage(1); }, [debouncedSearch, statusFilter, estadoFilter]);` em Fornecedores.tsx (e `[debouncedSearch, statusFilter, estadoFilter, scoreFilter]` em Clientes.tsx), ou adicionar o clamp `if (paginatedResult && currentPage > totalPages) setCurrentPage(totalPages)` igual ao de useContasPagarLogic.

> Verificador: Fornecedores.tsx:144-148 confirmado (comentario '// Reset to page 1 when filters change' seguido apenas de handlePageSizeChange); setCurrentPage(1) so aparece em clearFilters (:142) e handlePageSizeChange (:147). Clientes.tsx:164-172 tem o mesmo desenho. Nao ha clamp de currentPage contra totalPages na pagina nem no hook. Ressalva: statusFilter/estadoFilter nao entram na queryKey (achado 2), entao quem de fato dispara a pagina vazia e a mudanca de debouncedSearch, que esta na chave.

### M4. Vendedores, templates PIX e acordos de parcelamento listam todas as empresas, com cache sem escopo

**Onde:** `src/hooks/useVendedores.ts:9` · _Integração Supabase_

```tsx
const { data, error } = await supabase.from('vendedores').select('*').order('nome');
```

**Causa:** Mesmo padrao em `src/hooks/useVendedores.ts:9` e `:22` (queryKey `['vendedores']`), `src/hooks/usePixTemplates.ts:34` (`['pix-templates']`) e `src/hooks/useAcordosParcelamento.ts:26` (`['acordos-parcelamento']`): select em tabela com `empresa_id` sem filtro e chave de cache sem empresa. Policies verificadas: `vendedores` 'Empresa-based access', `pix_templates_empresa_select`, `acordos_parcelamento` 'Empresa-based access' — todas `empresa_acessivel(empresa_id)`.

**Impacto:** Dropdown de vendedor oferece vendedores de outro CNPJ (e permite vincular venda da empresa A a vendedor da B); templates de cobranca PIX de outra empresa aparecem na lista; a tela de acordos mostra acordos de empresas nao selecionadas. Como a queryKey nao tem empresa, trocar de empresa nao recarrega nada.

**Correção:** Nos tres hooks: receber `empresaId` de `useEmpresaScope()`, usar `enabled: !!empresaId`, `.eq('empresa_id', exigirEmpresa(empresaId))` e incluir `empresaId` na `queryKey` — o padrao ja aplicado em `src/hooks/useAlertas.ts:62-89`.

> Verificador: useVendedores.ts:7 `queryKey: ['vendedores']` + :9 select sem filtro (e o mesmo em useVendedoresAtivos, so `.eq('ativo', true)`); usePixTemplates.ts:31 `queryKey: ['pix-templates']` + :33-37 so `.eq('ativo', true)`; useAcordosParcelamento.ts:23 `queryKey: ['acordos-parcelamento']` + :25-28 sem filtro. As tres tabelas tem coluna empresa_id (types.ts). Padrao correto confirmado em useAlertas.ts:62-69 (empresa na queryKey, `enabled`, `exigirEmpresa`).

### M5. Fila de anomalias ignora a empresa e corta em 200 linhas sem avisar

**Onde:** `src/hooks/useAnomaliasDetectadas.ts:43` · _Integração Supabase_

```tsx
let q = supabase
  .from('anomalias_detectadas')
  .select('*')
  .order('detectada_em', { ascending: false })
  .limit(200);
```

**Causa:** Sem `empresa_id` (policy `anomalias_detectadas_empresa_select` libera todas as acessiveis) e com `.limit(200)` fixo, sem `count` nem paginacao; a queryKey (`['anomalias-detectadas', filtroStatus]`) tambem nao tem empresa. O mesmo em `:101` (`.limit(500)`) e `:133`.

**Impacto:** A fila de revisao mistura anomalias de CNPJs diferentes e, passando de 200 registros, as mais antigas somem da tela sem indicador de corte — anomalia critica nao revisada por nao caber na lista. A tela nao distingue 'nao ha mais' de 'foi truncado'.

**Correção:** Aplicar `.eq('empresa_id', exigirEmpresa(empresaId))` com `empresaId` na queryKey, e trocar o `.limit(200)` por `.range()` com `{ count: 'exact' }` — o projeto ja faz isso em `src/hooks/financial/useContasReceber.ts:55-62` — para a tela mostrar 'X de Y' ou paginar.

> Verificador: useAnomaliasDetectadas.ts:43-47 confere exatamente, com `.limit(200)` e queryKey `['anomalias-detectadas', filtroStatus ?? 'all']` (sem empresa); usePendingAnomaliasQueue em :100-105 com `.limit(500)`. Ambos sao consumidos por AnomaliasDetectadasPanel.tsx:156 e :162, que nao pede `count` nem pagina. Ressalva que nao refuta: existe usePendingAnomaliasQueueInfinite (:128) com keyset, usado so pela fila de revisao em lote (anomalias-review-queue/useReviewQueue.ts:36) — o painel principal segue truncado em 200 e sem escopo de empresa.

### M6. Provedores de SSO de todas as empresas do grupo na mesma lista

**Onde:** `src/hooks/useSSO.ts:68` · _Integração Supabase_

```tsx
const { data, error } = await supabase
  .from('sso_providers')
  .select('*')
  .order('ordem', { ascending: true });
```

**Causa:** `sso_providers` tem `empresa_id` e a consulta nao filtra; `queryKey: ['sso-providers']` tambem nao tem escopo. Mesmo padrao em `src/hooks/useSsoUserGroups.ts:37`.

**Impacto:** Administrador de uma empresa ve (e pode editar/desativar, conforme as acoes da tela) a configuracao de login unico das outras empresas do grupo, incluindo metadados de provedor e dominio. Nao vaza para fora do grupo, mas quebra o isolamento entre CNPJs no modulo mais sensivel do sistema.

**Correção:** Filtrar por `empresa_id` com `exigirEmpresa(currentEmpresaId)` e incluir a empresa na queryKey, igual ao resto dos hooks de configuracao por empresa.

> Verificador: useSSO.ts:65-72 — `useSSOProviders` com `queryKey: ['sso-providers']` e select sem empresa_id, so `.order('ordem')` (o trecho comeca na linha 69, nao 68; diferenca de uma linha, o codigo e o citado). sso_providers tem coluna empresa_id (types.ts). useSsoUserGroups.ts:37 tambem busca `sso_providers` sem filtro, ainda que o comentario em :29-31 alegue isolamento via provider_id.

### M7. Tela de login: erro de validação não é anunciado e o campo não é marcado como inválido

**Onde:** `src/components/auth/LoginForm.tsx:118` · _Acessibilidade_

```tsx
{errors.email && (
  <motion.p
    initial={{ opacity: 0, y: -10 }}
    animate={{ opacity: 1, y: 0 }}
    className="text-sm text-destructive"
  >
    {errors.email}
```

**Causa:** O `<Input id="login-email">` (linha 108) não tem `aria-invalid` nem `aria-describedby`, e o parágrafo de erro não tem `role="alert"` nem `aria-live`. O erro aparece só visualmente, em vermelho. Em todo o `src/` há apenas 27 ocorrências de `aria-invalid`, nenhuma delas em `src/components/auth/`. Mesmo padrão em `src/components/auth/ForgotPasswordForm.tsx:89-95`.

**Impacto:** Usuário cego submete o login, nada é anunciado, o foco não vai para lugar nenhum e ele não descobre que o e-mail está inválido nem que a senha é obrigatória. É o portão de entrada do sistema: falha aqui bloqueia o acesso ao financeiro inteiro, não só degrada uma tela.

**Correção:** ```tsx
<Input
id="login-email"
aria-invalid={!!errors.email}
aria-describedby={errors.email ? 'login-email-erro' : undefined}
...
/>
{errors.email && (
<motion.p id="login-email-erro" role="alert" className="text-sm text-destructive" ...>
{errors.email}
</motion.p>
)}

````
Idem para `login-password` (linhas 131-168) e para o campo de `ForgotPasswordForm.tsx`.

> Verificador: Parcialmente confirmado. LoginForm.tsx:118-124 tem o `{errors.email && (<motion.p ... className="text-sm text-destructive">` sem role="alert" nem aria-live, e o Input (linha 108) não tem aria-invalid nem aria-describedby. MAS o achado ignora que o wiring de nome existe: `<Label htmlFor="login-email">` (105) + `<Input id="login-email" placeholder="seu@email.com" autoComplete="email">` (108-115), idem senha (129/133). O texto do erro fica no DOM logo após o campo, alcançável em modo de leitura. Não é portão fechado: rebaixado de critico para medio.

### M8. Seletor de cor da categoria: botões sem nome acessível e seleção indicada só por cor

**Onde:** `src/components/categorias/CategoriaForm.tsx:160` · *Acessibilidade*

```tsx
<button
  key={color}
  type="button"
  className={cn(
    'w-8 h-8 rounded-full border-2 transition-all',
    form.watch('cor') === color ? 'border-primary scale-110 shadow-md' : 'border-transparent'
  )}
  style={{ backgroundColor: color }}
  onClick={() => form.setValue('cor', color)}
/>
````

**Causa:** Botão autofechado, sem filhos, sem `aria-label`, sem `title`, sem `sr-only`: o nome acessível é string vazia. A cor vem de `style={{ backgroundColor }}`, invisível para a árvore de acessibilidade. O estado selecionado é comunicado apenas por `border-primary` + `scale-110` — sem `aria-pressed` nem `aria-checked`.

**Impacto:** Usuário de leitor de tela encontra N botões idênticos anunciados como "botão" e não consegue escolher nem saber qual cor está ativa ao criar/editar uma categoria financeira. Usuário com baixa visão ou daltonismo também não distingue o selecionado quando as cores da paleta são próximas.

**Correção:** Transformar em radiogroup nomeado:

```tsx
<div role="radiogroup" aria-label="Cor da categoria" className="flex flex-wrap gap-2">
  {CATEGORY_COLORS.map((color) => (
    <button
      key={color}
      type="button"
      role="radio"
      aria-checked={form.watch('cor') === color}
      aria-label={NOME_DA_COR[color] ?? color}
      ...
    />
  ))}
</div>
```

E trocar o `<FormLabel>Cor</FormLabel>` solto da linha 157 pelo `aria-label` do grupo (ou ligá-lo com `aria-labelledby`).

> Verificador: Confirmado em CategoriaForm.tsx:159-171: `<button key={color} type="button" className={cn(...)} style={{ backgroundColor: color }} onClick={...} />` autofechado, sem filhos, sem aria-label/title/sr-only, sem aria-pressed nem aria-checked; seleção só por `border-primary scale-110`. (O `type="button"` está presente, o achado não alegou o contrário.) Severidade rebaixada: o campo é a cor de exibição da categoria, cosmético no cadastro — há default no form e nenhum fluxo financeiro depende dele.

### M9. Comboboxes sem nome: 257 `<SelectTrigger>` sem `aria-label`, com `<Label>` solto ao lado

**Onde:** `src/pages/tributario/DarfConsolidado.tsx:110` · _Acessibilidade_

```tsx
<Label className="text-xs">Código de receita</Label>
<Select value={linha.codigo} onValueChange={(v) => atualizar(linha.id, { codigo: v })}>
  <SelectTrigger>
    <SelectValue />
  </SelectTrigger>
```

**Causa:** São 397 `<SelectTrigger>` no `src/`, só 140 com `aria-label` ou `id` nas 3 primeiras linhas. O `<Label>` irmão não tem `htmlFor` (mesma raiz do achado 1) e o Radix Select não gera associação sozinho. Pior: `<SelectValue />` sem `placeholder` — quando o valor está vazio, o botão não tem nome NEM conteúdo.

**Impacto:** O leitor de tela anuncia "botão, caixa de combinação recolhida" sem dizer o que se está escolhendo. Em DARF, SPED, plano de contas e filtros de competência isso significa preencher guia de imposto às cegas.

**Correção:** Nomear o trigger diretamente, que é o que o Radix lê:

```tsx
<SelectTrigger aria-label="Código de receita">
  <SelectValue placeholder="Selecione o código" />
</SelectTrigger>
```

Ou ligar pelo Label: `<Label htmlFor={idCodigo}>` + `<SelectTrigger id={idCodigo}>`. O `placeholder` no `SelectValue` também resolve o estado vazio visualmente.

> Verificador: Confirmado em DarfConsolidado.tsx:105-112: `<Label className="text-xs">Código de receita</Label>` sem htmlFor, `<SelectTrigger>` sem aria-label e sem id, `<SelectValue />` sem placeholder. Mesmo padrão no campo Competência logo abaixo (linha 123). Linha citada (110) cai no SelectTrigger, dentro do trecho. Severidade rebaixada: visualmente o trigger mostra o valor escolhido e o role combobox é anunciado; a falta é do rótulo programático — degrada o uso com leitor de tela, mas não preenche guia errada por si.

### M10. Dashboard baixa a tabela inteira de divergencias de conciliacao para mostrar um contador

**Onde:** `src/hooks/useDivergenciasConciliacao.ts:23` · _Performance_

```tsx
const { data, error } = await supabase
  .from('divergencias_conciliacao')
  .select('*')
  .order('created_at', { ascending: false });
```

**Causa:** `select('*')` sem `limit`, sem filtro de empresa e sem filtro de status. O unico consumo no dashboard (`useDashboardMetrics.ts:101-105`) e `divergencias.filter(d => d.status === 'pendente' && ...).length` — um contador. Toda divergencia historica, ja aceita ou corrigida, trafega para o browser a cada carga da home.

**Impacto:** Payload que cresce para sempre (a tabela ganha linhas a cada importacao de extrato) numa requisicao da rota inicial. Alguns milhares de linhas viram centenas de KB de JSON e segundos de parse, para render um numero na tela.

**Correção:** Trocar por contagem no servidor: `.select('*', { count: 'exact', head: true }).eq('status', 'pendente').in('conta_bancaria_id', idsVisiveis)` e devolver `count`. A lista completa so e necessaria na tela de conciliacao — manter o hook atual com um parametro `{ apenasContagem }` ou separar em `useDivergenciasCount()`.

> Verificador: useDivergenciasConciliacao.ts:23-26 e exatamente `.select('*')` + `.order('created_at')`, sem limit, sem filtro de empresa e sem filtro de status; o consumo no dashboard (useDashboardMetrics.ts:101-105) e so `.filter(d => d.status === 'pendente' && ...).length`. Severidade reduzida: a tabela so ganha linha quando ha divergencia de conciliacao, entao o volume alegado ('alguns milhares', 'centenas de KB') nao e verificavel no codigo — e uma requisicao unica, nao N round-trips.

### M11. Tabela de NFe recebidas renderiza ate 500 linhas de uma vez, sem virtualizacao nem paginacao

**Onde:** `src/pages/tributario/NfeRecebidas.tsx:252` · _Performance_

```tsx
{data.map((n) => {
  const st = STATUS_LABELS[n.manifestacao_status];
  return (
    <TableRow key={n.id}>
```

**Causa:** `useNfeRecebidas` busca `.limit(500)` (src/hooks/useNfeRecebidas.ts:59) e a pagina renderiza o array inteiro. Cada linha tem 7 celulas com `Badge`, `Button`/`button` e uma chamada de `formatDistanceToNow` com locale ptBR — cerca de 3.500 nos de componente e 500 calculos de data por render. O projeto ja tem a infraestrutura pronta (`useVirtualRows`, `@tanstack/react-virtual`, usada em ContasPagar/components/List.tsx:176 e Movimentacoes.tsx), mas ela nao foi aplicada aqui.

**Impacto:** Em empresas com volume de entrada a tela de manifestacao congela por segundos ao abrir e a cada mudanca de filtro; rolagem e cliques em 'Vincular'/'Manifestar' ficam com lag perceptivel.

**Correção:** Aplicar `useVirtualRows` como em `src/pages/ContasPagar/components/List.tsx:176`, ou paginar a consulta com `.range()` e controles de pagina (o padrao ja existe em `useClientesPaginated`). Em paralelo, mover o `formatDistanceToNow` para fora do map (memoizar por linha) para nao recalcular locale a cada render.

> Verificador: NfeRecebidas.tsx:252 e `{data.map((n) => {` seguido de `<TableRow key={n.id}>`, com 7 celulas por linha, Badge, Button/button e `formatDistanceToNow(..., { locale: ptBR })` dentro do map (linhas 267-273); useNfeRecebidas.ts:59 e `.limit(500)`. A infraestrutura existe (useVirtualRows importado em ContasPagar/components/List.tsx:2 e usado na linha 176) e nao foi aplicada aqui. Severidade reduzida: o conjunto e limitado a 500 linhas, entao 'congela por segundos' esta exagerado — e lag perceptivel em filtro/scroll, nao travamento.

### M12. Valor do AuthContext recriado a cada render re-renderiza os 170 consumidores de useAuth

**Onde:** `src/hooks/AuthProvider.tsx:419` · _Performance_

```tsx
const value: AuthContextType = {
  user,
  session,
  ...hasRole,
  signOut,
  refreshProfile,
};

return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
```

**Causa:** Nao ha `useMemo`/`useCallback` no arquivo: `value`, `hasRole` (linha 413), `signOut` e `refreshProfile` sao recriados em todo render do provider. O provider esta no topo da arvore (App.tsx:161) e re-renderiza a cada `onAuthStateChange` — que no handler da linha 178 faz `setSession` + `setUser` + `setCarregandoPapel(true)` e depois `false`, ou seja 3-4 renders por evento (TOKEN_REFRESHED a cada ~55 min, troca de empresa, volta de foco). `useAuth()` e consumido por 170 arquivos.

**Impacto:** A cada renovacao de token ou troca de empresa a arvore inteira re-renderiza algumas vezes seguidas: tabelas grandes, graficos e dialogs abertos recalculam sem nenhuma mudanca de dado visivel, dando engasgo na interface em uso.

**Correção:** Envolver `signOut`, `refreshProfile` e `hasRole` em `useCallback` e `value` em `useMemo` com as dependencias de estado reais (user, session, profile, role, roleAtual, currentEmpresaId, flags de loading). Mudanca local ao arquivo, sem tocar nos consumidores.

> Verificador: grep por useMemo/useCallback em src/hooks/AuthProvider.tsx nao retorna nenhuma ocorrencia; `hasRole` (linha 413), `value` (linha 419) e o Provider (linha 438) sao recriados em todo render, e `signOut`/`refreshProfile` sao funcoes declaradas no corpo do componente. O handler de onAuthStateChange (linhas 177-195) faz setSession + setUser + setCarregandoPapel(true/false), confirmando multiplos renders por evento. Severidade medio mantida: parte dos re-renders ocorreria de qualquer forma pela mudanca de estado; o ganho real e nos renders em que o estado de auth nao mudou.

### M13. Pagina de Clientes faz uma segunda busca de 200 registros so para calcular tres numeros do cabecalho

**Onde:** `src/pages/Clientes.tsx:102` · _Performance_

```tsx
const { data: allClientes = [] } = useClientes();
...
const totalClientes = allClientes.length;
const clientesAtivos = allClientes.filter((c) => c.ativo).length;
const limiteTotal = allClientes.reduce((sum, c) => sum + (c.limite_credito || 0), 0);
```

**Causa:** A tabela ja usa `useClientesPaginated` (linha 93, 10 por pagina). `useClientes()` dispara em paralelo uma segunda consulta com `.limit(200)` (src/hooks/financial/useClientesFornecedores.ts:34) cujo unico uso sao os tres agregados das linhas 174-176.

**Impacto:** Uma requisicao extra de 200 registros completos por abertura da tela, concorrendo com a consulta que de fato preenche a tabela e atrasando o primeiro conteudo util. Como brinde, os tres indicadores ficam errados acima de 200 clientes (o teto corta em silencio).

**Correção:** Substituir por agregacao no servidor — um RPC ou tres `count: 'exact', head: true` (total, ativos) mais `sum(limite_credito)` — e remover a chamada a `useClientes()` desta pagina. Resolve o custo e o teto de 200 de uma vez.

> Verificador: src/pages/Clientes.tsx:101 (o achado cita 102, uma linha de diferenca) tem `const { data: allClientes = [] } = useClientes();` logo apos o `useClientesPaginated` das linhas 88-99, e os unicos usos sao os agregados das linhas 174-176 (`length`, `filter(c => c.ativo).length`, `reduce` de limite_credito). useClientesFornecedores.ts:56-74 confirma que useClientes busca com `limit: 200` (e o fallback local tambem, linha 34), entao o teto de 200 falseia os tres indicadores.

### M14. Folha de estilo do Google Fonts bloqueia a primeira pintura com tres familias e 16 variacoes

**Onde:** `index.html:46` · _Performance_

```tsx
<link
  href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Outfit:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap"
  rel="stylesheet"
/>
```

**Causa:** `<link rel="stylesheet">` de terceiro no `<head>` e render-blocking: o browser so pinta depois de resolver DNS, TLS e baixar o CSS de fonts.googleapis.com, que por sua vez aponta para arquivos em fonts.gstatic.com. Sao 16 variacoes pedidas (6 pesos de Outfit, 7 de Plus Jakarta Sans incluindo italico, 3 de JetBrains Mono). O `preconnect` das linhas 41-42 ajuda no handshake mas nao tira o bloqueio.

**Impacto:** Soma uma viagem de rede externa ao caminho critico de toda carga a frio, antes de qualquer pixel. Em 3G/4G ruim sao centenas de ms a mais de tela branca, e o `display=swap` ainda troca a fonte depois, deslocando o texto.

**Correção:** Self-hostar as fontes (`@fontsource/*` ou arquivos woff2 em `public/fonts/` com `@font-face` no index.css) — elimina o dominio externo e entra no mesmo cache do bundle. Se preferir manter o Google Fonts, carregar sem bloquear (`media="print" onload="this.media='all'"`) e cortar os pesos que nao sao usados: cada peso e um arquivo a mais.

> Verificador: index.html:46 e exatamente o `<link ... rel="stylesheet">` do fonts.googleapis.com com as tres familias e os pesos citados; os preconnect para googleapis/gstatic estao nas linhas 41-42 e de fato nao removem o bloqueio de render, apenas encurtam o handshake. Severidade medio mantida: custo real de uma viagem externa no caminho critico de toda carga a frio, mitigado (nao eliminado) pelo preconnect e pelo display=swap.

### M15. /configuracoes não exige papel e entrega painéis de segurança, cron e integrações a qualquer usuário logado

**Onde:** `src/routes/adminRoutes.tsx:42` · _Segurança (cliente)_

```tsx
        path="/configuracoes"
        element={
          <ProtectedRoute>
            <Configuracoes />
          </ProtectedRoute>
        }
```

**Causa:** A rota `/configuracoes` usa `<ProtectedRoute>` sem `requiredRoles`, ou seja, basta estar autenticado. A mesma página monta, nas abas, os componentes que as rotas equivalentes protegem com admin: `src/pages/Configuracoes.tsx:372` renderiza `<SecuritySettings />` (lê `security_settings`, `allowed_ips`, `login_attempts` e escreve na allowlist de IPs), `:334-335` renderiza `<CronJobsStatus />` + `<CronJobsPanel />` (RPCs `get_cron_jobs`, `toggle_cron_job`, `delete_cron_job`) e `:347-349` renderiza `OpenFinancePanel`, `WhatsAppConfigPanel` e `DocumentacaoAPI`. Enquanto isso `src/routes/adminRoutes.tsx:66` protege `/seguranca` com `requiredRoles={['admin']}` e `:24` faz o mesmo em `/integracoes` — a mesma funcionalidade tem dois níveis de guarda diferentes.

**Impacto:** Um usuário com perfil `visualizador` ou `operacional` abre /configuracoes?tab=seguranca e vê a configuração de segurança da empresa (allowlist de IPs, histórico de tentativas de login) e, em ?tab=agendamentos, os botões de desativar e remover jobs agendados de produção. Se a RPC/policy do banco não repetir a checagem de papel, ele efetivamente desliga rotinas financeiras agendadas e altera a allowlist de IPs. NÃO VERIFICADO: se `toggle_cron_job`/`delete_cron_job` e as policies de `allowed_ips` checam papel no servidor — a auditoria é só de leitura do front.

**Correção:** Alinhar a guarda ao conteúdo. Mínimo, em src/routes/adminRoutes.tsx:42: `<ProtectedRoute requiredRoles={['admin']}>` só serve se todas as abas forem de admin — como há abas de uso comum (régua, templates, notificações), o correto é manter a rota aberta e envolver as abas sensíveis: em src/pages/Configuracoes.tsx, cercar os `TabsTrigger` e os `TabsContent` de `seguranca`, `agendamentos` e `integracoes` com o `PermissionGate`/checagem de `isAdmin` já existente (`src/components/auth/PermissionGate.tsx`), escondendo gatilho e conteúdo.

> Verificador: Parcialmente confirmado, com erro relevante na parte mais grave. Confirmado: src/routes/adminRoutes.tsx:39-46 tem `path="/configuracoes"` com `<ProtectedRoute>` sem `requiredRoles`, enquanto :66 e :74 usam `requiredRoles={['admin']}` em /seguranca e /integracoes; e src/pages/Configuracoes.tsx não contém nenhuma checagem de papel (grep por isAdmin|useAuth|PermissionGate|hasRole|requiredRoles no arquivo = 0 ocorrências), com os painéis montados em :334-335, :347-349 e :372. REFUTADO o núcleo do impacto alegado: SecuritySettings já se autoprotege — src/components/configuracoes/SecuritySettings.tsx:69 `const { user, isAdmin } = useAuth()`, :106 e :122 `enabled: isAdmin` (não lê security_settings/allowed_ips/login_attempts sem admin), :271 `{isAdmin && (` esconde a allowlist de IPs, :339 `{isAdmin && loginAttempts.length > 0 && (` esconde o histórico de login, :245/:264 `disabled={!isAdmin ..

### M16. CSP permite script inline e scripts de domínios de terceiros, com o JWT da sessão acessível por JavaScript

**Onde:** `vercel.json:40` · _Segurança (cliente)_

```tsx
"value": "default-src 'self'; script-src 'self' 'unsafe-inline' https://*.supabase.co https://*.lovable.app https://*.lovable.dev; ..."
```

**Causa:** `script-src` tem `'unsafe-inline'` (exigido pelo script de tema inline em index.html:49-72) e libera dois curingas de terceiros (`*.lovable.app`, `*.lovable.dev`) que não são usados por nenhum `<script src>` do index.html. Ao mesmo tempo, `src/integrations/supabase/client.ts:11` guarda a sessão em `storage: localStorage`, então access_token e refresh_token são legíveis por qualquer script que execute na origem.

**Impacto:** A CSP deixa de ser barreira contra XSS: qualquer injeção de HTML que escape (hoje ou numa tela futura) executa script inline e lê o token da sessão no localStorage, sequestrando a conta no financeiro. O curinga de terceiros amplia a superfície — comprometer qualquer subdomínio de lovable.app/dev basta para rodar script dentro do app.

**Correção:** Mover o bloco inline de index.html:49-72 para um arquivo próprio (`public/theme-boot.js`, carregado com `<script src="/theme-boot.js"></script>`) e remover `'unsafe-inline'` de `script-src`; remover `https://*.lovable.app https://*.lovable.dev` de `script-src` (não há script dessas origens no HTML). Mantidos os dois ajustes, a CSP volta a ser `script-src 'self' https://*.supabase.co`.

> Verificador: Trecho confere literalmente em vercel.json:39-40 (`"key": "Content-Security-Policy"` / value com `script-src 'self' 'unsafe-inline' https://*.supabase.co https://*.lovable.app https://*.lovable.dev`). O script inline de tema existe em index.html (bloco `(function () { var BOOTSTRAP_KEY = 'theme_bootstrap_v1'; ... })()` logo após os links de fonte) e é o único script além de `<script type="module" src="/src/main.tsx">` — nenhum `<script src>` de *.lovable.app/dev, então os dois curingas são de fato inúteis em produção. src/integrations/supabase/client.ts:11 `storage: localStorage` confirmado. Rebaixo a severidade: não há caminho de XSS demonstrado nesta auditoria; é enfraquecimento de defesa em profundidade, não quebra de funcionalidade nem vazamento ativo.

### M17. Estornar estoque e estornar contas da NF-e disparam direto do menu

**Onde:** `src/components/bling/BlingNFeTab.tsx:187` · _UX e integridade de fluxo_

```tsx
<DropdownMenuItem onClick={() => estornarEstoqueNFe.mutate(String(n.id))}>
  <RotateCcw className="h-4 w-4 mr-2" /> Estornar Estoque
</DropdownMenuItem>
```

**Causa:** Os itens "Estornar Estoque" (187) e "Estornar Contas" (195) chamam a mutation direto, enquanto o vizinho "Cancelar NF-e" (203) passa por `setConfirmCancelar(n.id)`. O arquivo não tem AlertDialog/useConfirm para os estornos, e os quatro itens (Lançar/Estornar Estoque, Lançar/Estornar Contas) são visualmente idênticos, separados por apenas uma linha de menu.

**Impacto:** "Estornar Contas" reverte lançamentos financeiros gerados pela NF-e; "Estornar Estoque" reverte movimentação de estoque no Bling. Clicar um item acima/abaixo do pretendido num menu denso desfaz lançamento contábil ou movimento de estoque sem aviso, e o desfazer exige lançar tudo de novo manualmente.

**Correção:** Reaproveitar o padrão de confirmação já presente no arquivo (`confirmCancelar`): criar `confirmEstorno` com o tipo e o id, e exigir confirmação nomeando a NF-e e o que será revertido antes de chamar `estornarEstoqueNFe`/`estornarContasNFe`.

> Verificador: BlingNFeTab.tsx:186-198 confirma `onClick={() => estornarEstoqueNFe.mutate(String(n.id))}` e `estornarContasNFe.mutate(...)` diretos, enquanto "Cancelar NF-e" (202) passa por `setConfirmCancelar(n.id)` com ConfirmDialog em 223-231. Baixei de alto: no mesmo menu existem "Lançar Estoque" (183) e "Lançar Contas" (191), ou seja, o estorno é refeito pela própria interface com um clique — incomoda e bagunça lançamento, mas não é perda irreversível como o impacto alega.

### M18. Mensagem de erro técnica crua do PostgREST/Bling exibida ao usuário final

**Onde:** `src/lib/queryClient.ts:52` · _UX e integridade de fluxo_

```tsx
export function toastErroPadrao(error: unknown): void {
  toast.error('Não foi possível concluir a operação', { description: mensagemDoErro(error) });
}
```

**Causa:** `mensagemDoErro` (src/lib/queryClient.ts:40-48) devolve `error.message` sem tradução nem mapeamento de código. Em falha de RLS/constraint a descrição vira o texto do Postgres em inglês (ex.: `new row violates row-level security policy for table "contas_pagar"`, `duplicate key value violates unique constraint ...`). O mesmo acontece nas integrações, onde o erro é concatenado direto: `toast.error(`Erro: ${err.message}`)` em src/hooks/bling/usePedidos.ts:30, 40, 49 e nas demais mutations do módulo.

**Impacto:** O dono e a equipe financeira — que não são técnicos — recebem jargão de banco de dados em inglês no lugar da causa real ("você não tem permissão nesta empresa", "já existe um título com este número"). Resultado prático: abrem chamado em vez de resolver sozinhos, e erros corriqueiros de permissão parecem bug do sistema.

**Correção:** Mapear os códigos que já são conhecidos pelo projeto (`CODIGOS_SEM_RETRY` em src/lib/queryClient.ts:11 lista PGRST, 42501, 22*, 23*) para mensagens em PT-BR dentro de `mensagemDoErro`: 42501 → "Você não tem permissão para esta ação nesta empresa"; 23505 → "Já existe um registro com estes dados"; 23503 → "Este registro está em uso e não pode ser alterado"; demais → texto genérico, guardando o técnico só no log/telemetria. Nos hooks de integração, trocar `Erro: ${err.message}` por uma mensagem de negócio com a mensagem crua apenas em `description`.

> Verificador: queryClient.ts:40-48 `mensagemDoErro` devolve `error.message` sem mapear código, e 51-53 `toastErroPadrao` o joga em `description`; não há tradução de 42501/23505/23503 apesar de CODIGOS_SEM_RETRY (linha 11) já conhecê-los. usePedidos.ts tem `toast.error(\`Erro: ${err.message}\`)` em 30, 40, 49 e em mais 7 mutations (59, 65, 71, 77, 83, 89, 95).

### M19. Excluir vendedor desativa o cadastro sem nenhuma confirmação

**Onde:** `src/pages/Vendedores.tsx:274` · _UX e integridade de fluxo_

```tsx
<Button
  aria-label="Excluir vendedor"
  size="icon"
  variant="ghost"
  onClick={() => deleteVendedor.mutate(v.id)}
>
  <Trash2 className="h-4 w-4 text-destructive" />
</Button>
```

**Causa:** `useDeleteVendedor` faz `update({ ativo: false })` (src/hooks/useVendedores.ts:83) — é soft delete, mas o botão fica colado ao de editar (linha 262), ambos ghost/icon, e a página não tem confirmação. O rótulo diz "Excluir", o efeito é desativar.

**Impacto:** Clique errado tira o vendedor das listas e das atribuições de comissão na hora. É reversível no banco, mas não pela interface (não há botão de reativar na tela), então na prática o usuário perde o vendedor e precisa de alguém com acesso ao banco. O rótulo "Excluir" ainda faz o usuário acreditar que o histórico foi apagado.

**Correção:** Confirmar com `useConfirm` e corrigir o rótulo para "Desativar vendedor", no mesmo texto honesto já usado em CategoriaTable.tsx:105 ("Ela some das listas... os lançamentos já feitos continuam com ela"). Idealmente expor também um filtro de inativos com ação de reativar.

> Verificador: Vendedores.tsx:270-277 confirma `aria-label="Excluir vendedor"` com `onClick={() => deleteVendedor.mutate(v.id)}` logo após o de editar (262-269); grep de confirmação retorna 0. useVendedores.ts:79-91 faz `update({ ativo: false })` (toast "Vendedor desativado!"). A alegação de não haver reativação na tela se confirma: `inativos` (linha 93) só é usado como contador (192), não existe lista nem ação de reativar.

### M20. Ações destrutivas de administração sem confirmação (campos, alçada, token SCIM)

**Onde:** `src/pages/admin/CustomFieldsAdmin.tsx:239` · _UX e integridade de fluxo_

```tsx
onClick={() => deleteDefinition.mutate(def.id)}   // CustomFieldsAdmin.tsx:239
onClick={() => revogar.mutate(p.id)}              // AlcadaPagamentoAdmin.tsx:147
onClick={() => revoke.mutate(t.id)}               // ScimTokensTab.tsx:198
```

**Causa:** Os três arquivos não têm AlertDialog/ConfirmationDialog/useConfirm (grep retorna 0 em cada um) e disparam a mutation direto do ícone de lixeira: `useDeleteCustomFieldDefinition` (src/hooks/useCustomFields.ts:101, `update({active:false})`), `useRevogarPapelAlcada` (src/hooks/usePapeisAlcadaPagamento.ts:102) e a revogação de token SCIM em src/components/admin/sso/ScimTokensTab.tsx:198.

**Impacto:** Revogar papel de alçada tira na hora o direito de aprovar pagamento de uma pessoa (ou deixa um valor sem aprovador); revogar token SCIM derruba o provisionamento automático de usuários do IdP; remover definição de campo personalizado esconde o campo e os valores preenchidos em todos os registros. Nenhuma das três ações pergunta nada nem é desfeita pela interface.

**Correção:** Aplicar o `useConfirm` já padronizado no projeto nos três pontos, com descrição do efeito concreto: alçada → "Esta pessoa deixa de poder aprovar pagamentos nesta faixa"; SCIM → "O provisionamento automático de usuários do IdP para de funcionar"; campo personalizado → "O campo some dos formulários e os valores já preenchidos deixam de aparecer".

> Verificador: Os três pontos conferem: CustomFieldsAdmin.tsx:239 `onClick={() => deleteDefinition.mutate(def.id)}`, AlcadaPagamentoAdmin.tsx:147 `onClick={() => revogar.mutate(p.id)}`, ScimTokensTab.tsx:198 `onClick={() => revoke.mutate(t.id)}` — todos em ícone de lixeira, e o grep por AlertDialog/ConfirmDialog/useConfirm nos três arquivos retorna 0. Não reli os hooks de alçada/SCIM, mas a ausência de confirmação na UI está verificada.

### M21. Abas de Oportunidades de Elisao e Compliance empilham em 3-4 linhas dentro da barra de 40px no mobile

**Onde:** `src/pages/tributario/OportunidadesElisao.tsx:135` · _Responsividade, SEO e manutenibilidade_

```tsx
<TabsList className="grid w-full grid-cols-2 lg:grid-cols-7">
  <TabsTrigger value="analise">Análise atual</TabsTrigger>
  <TabsTrigger value="historico">Estratégias ({oportunidadesSalvas.length})</TabsTrigger>
```

**Causa:** 7 gatilhos em `grid-cols-2` = 4 linhas de grade comprimidas no 'h-10' do primitivo (src/components/ui/tabs.tsx:30), e rotulos longos com contador ('Ações Bitrix (12)') tem `whitespace-nowrap` numa celula de ~160px. O mesmo padrao esta em src/pages/admin/ComplianceAuditoria.tsx:48 (`grid w-full grid-cols-2 lg:grid-cols-6`, 6 gatilhos = 3 linhas).

**Impacto:** No celular as duas paginas mostram abas sobrepostas e rotulos transbordando, e o usuario precisa adivinhar onde clicar para trocar de visao tributaria/compliance.

**Correção:** Nos dois arquivos, trocar por `TabsList` rolavel (`overflow-x-auto` no pai + `inline-flex w-max h-auto flex-nowrap`) ou, se mantiver grade, acrescentar `h-auto` e reduzir o rotulo no mobile. Como e o mesmo defeito em 4 paginas, vale consertar o padrao de uma vez e deixar `h-auto` como padrao no `TabsList` quando `grid` estiver presente.

> Verificador: src/pages/tributario/OportunidadesElisao.tsx:135 = `grid w-full grid-cols-2 lg:grid-cols-7` com 7 TabsTrigger (grep -c = 7) e rotulos com contador ('Ações Bitrix ({tarefasAcionaveis.length})'); src/pages/admin/ComplianceAuditoria.tsx:48 = `grid w-full grid-cols-2 lg:grid-cols-6` com 6 TabsTrigger. Mesmo `h-10` fixo do primitivo. Severidade mantida em medio e nao alto: em lg as colunas batem com a quantidade de itens (7/7 e 6/6), entao o defeito e so mobile/tablet, diferente dos dois casos de 14 abas.

### M22. Tabela de itens do preview da NF-e usa overflow-hidden: colunas de valor somem no celular, sem rolagem

**Onde:** `src/components/nfe/NFePreview.tsx:136` · _Responsividade, SEO e manutenibilidade_

```tsx
<div className="border rounded-lg overflow-hidden">
  <table className="w-full text-sm">
    <thead className="bg-muted/50">
      <tr>
        <th className="text-left p-2">Código</th>
```

**Causa:** O wrapper e `overflow-hidden` em vez de `overflow-x-auto` (compare com src/components/ui/table.tsx:6, que usa `overflow-x-auto`, e com os demais blocos do projeto, ex. src/components/admin/barramento/RotasBarramento.tsx:77). A tabela tem 5 colunas cujo conteudo minimo nao comprime: codigo em `font-mono` (linha 150), quantidade+unidade (linha 152) e dois valores formatados `formatCurrency` (linhas 155-156), somados aos `p-2` de cada celula, passam de ~430px. Dentro do dialog (p-6 em mobile, src/components/ui/dialog.tsx:43) sobram ~327px em tela de 375px.

**Impacto:** Ao conferir uma NF-e pelo celular, as colunas 'Valor Unit.' e 'Total' ficam cortadas e nao ha como rolar para ve-las — exatamente os dois numeros que o usuario abriu o preview para conferir.

**Correção:** Trocar `overflow-hidden` por `overflow-x-auto` no div da linha 136 (mantendo `border rounded-lg`), ou usar o `<Table>` de src/components/ui/table.tsx, que ja traz wrapper com rolagem horizontal.

> Verificador: src/components/nfe/NFePreview.tsx:136 e exatamente `<div className="border rounded-lg overflow-hidden">` com `<table className="w-full text-sm">` dentro, 5 colunas (Código, Descrição, Qtd, Valor Unit., Total) e celulas `p-2` (linhas 140-157), incluindo codigo em font-mono (150) e dois formatCurrency (155-156). Nao existe wrapper rolavel acima nem uso do <Table> de src/components/ui/table.tsx:6, que traz `overflow-x-auto`. Com overflow-hidden o excesso de min-content e cortado sem rolagem.

## BAIXO (10)

### B1. Troca de empresa so e propagada ao app depois de 2 round-trips de rede (auth + empresa + RPC de auditoria)

**Onde:** `src/hooks/useUserEmpresas.ts:169` · _Bugs e estado (React)_

```tsx
sessionStorage.setItem(STORAGE_KEY, id);
localStorage.setItem(STORAGE_KEY, id);

// Registrar auditoria de troca de empresa
```

**Causa:** O storage e gravado em :169-170, mas o `window.dispatchEvent(new CustomEvent('current-empresa-changed'))` so acontece em :221, depois de `await supabase.auth.getUser()`, `await supabase.from('empresas').select(...)` e `await supabase.rpc('registrar_auditoria_config', ...)`. Enquanto esses awaits correm, getCurrentEmpresaId() ja devolve a empresa nova, mas AuthProvider (useAuth().currentEmpresaId, consumido por ~28 hooks/paginas), useGlobalFinancialFilter e useSelectiveEmpresaInvalidation ainda estao na antiga.

**Impacto:** Entre o clique e a atualizacao da tela existe uma janela (o tempo de 3 chamadas de rede, pior em conexao ruim) em que a aplicacao mistura as duas empresas: quem le o storage ja esta na nova, quem le o estado React ainda esta na anterior. Qualquer consulta disparada nessa janela cacheia dado sob a empresa errada.

**Correção:** Mover o bloco de dispatch (linhas 220-235) para logo depois das gravacoes de storage (apos :170) e deixar a auditoria como efeito colateral nao bloqueante (`void registrarAuditoria(...)`). O toast com o nome da empresa pode continuar assincrono.

> Verificador: useUserEmpresas.ts:169-170 grava sessionStorage/localStorage e o dispatch de 'current-empresa-changed' so ocorre em :221-228, depois de await supabase.auth.getUser() (:174-176), await ...from('empresas').select (:178-182) e await supabase.rpc('registrar_auditoria_config') (:190-201). Consumidores que leem getCurrentEmpresaId() em tempo de chamada (useBlingNFe.ts:244, ImportarExtratoDialog.tsx:103) ja veem a empresa nova enquanto AuthProvider.tsx:62/258 ainda esta na antiga. Severidade rebaixada: janela transitoria de poucas centenas de ms, que exige acao do usuario exatamente nesse intervalo, e sobreposta ao achado 1 (que ja descreve a dessincronizacao permanente do escopo).

### B2. Race condition na resolucao de provedores SSO por dominio: resposta antiga pode sobrescrever a atual

**Onde:** `src/components/admin/sso/SsoLoginButtons.tsx:25` · _Bugs e estado (React)_

```tsx
  useEffect(() => {
    ...
    (async () => {
      const { data, error: erroLeitura } = await supabase.rpc('resolve_sso_providers_for_domain', { p_domain: dom });
      ...
      setProviders((data ?? []) as Provider[]);
    })();
  }, [email]);
```

**Causa:** O efeito dispara uma RPC a cada mudanca de `email` (ou seja, a cada tecla depois do '@') e chama setProviders sem nenhuma guarda de cancelamento nem token de requisicao - diferente do padrao usado no proprio projeto em AuthProvider.tsx (requisicaoEmpresa.current). Sem debounce, varias chamadas ficam em voo e a ultima a responder vence, que nao e necessariamente a do dominio digitado.

**Impacto:** Na tela de login corporativo, o usuario pode ver botoes de SSO de um dominio que nao e o dele (resposta de um dominio intermediario chegando atrasada) e ser redirecionado ao IdP errado ao clicar - o sso-initiate falha ou envia o usuario para outra organizacao.

**Correção:** Guardar a requisicao: `useEffect(() => { let cancelado = false; ...; if (!cancelado) setProviders(...); return () => { cancelado = true; }; }, [email])`, somado a um debounce no email (o projeto ja tem useDebounce em src/hooks).

> Verificador: SsoLoginButtons.tsx:25-38: o efeito depende de [email], dispara supabase.rpc('resolve_sso_providers_for_domain') numa IIFE async e chama setProviders((data ?? []) as Provider[]) sem flag de cancelamento, sem cleanup e sem debounce. Severidade rebaixada: a guarda `dom.length < 3` (:27) e o fato de que prefixos de dominio raramente correspondem a um dominio SSO configurado tornam o resultado desatualizado quase sempre vazio, e a lista se corrige quando a ultima resposta chega; o redirecionamento ao IdP errado exige o clique dentro dessa janela.

### B3. Contagem regressiva de bloqueio de conta anda mais devagar que o relogio real

**Onde:** `src/components/auth/AccountLockoutBanner.tsx:29` · _Bugs e estado (React)_

```tsx
    return () => clearInterval(interval);
  }, [locked, secondsLeft]);
```

**Causa:** `secondsLeft` esta nas dependencias do efeito que cria o setInterval, entao a cada decremento o intervalo e destruido e recriado: o relogio de 1000ms reinicia do zero depois do render, acumulando o atraso do ciclo de render a cada tique.

**Impacto:** O usuario bloqueado espera mais tempo do que o contador prometeu (o desvio cresce com a duracao do bloqueio). Efeito cosmetico, sem perda de dado.

**Correção:** Tirar secondsLeft das dependencias e deixar o intervalo vivo com atualizacao funcional: `useEffect(() => { if (!locked) return; const i = setInterval(() => setSecondsLeft(p => (p <= 1 ? 0 : p - 1)), 1000); return () => clearInterval(i); }, [locked]);`.

> Verificador: AccountLockoutBanner.tsx:18-29 confirmado: o efeito que cria o setInterval tem `[locked, secondsLeft]` como dependencias (:29), entao o intervalo e destruido e recriado a cada decremento e o ciclo de 1000ms reinicia apos cada render, acumulando atraso. Sem perda de dado, apenas o contador atrasando.

### B4. Indicadores de passo do tour guiado são botões sem nome

**Onde:** `src/components/onboarding/GuidedTour.tsx:356` · _Acessibilidade_

```tsx
<button
  key={idx}
  onClick={() => setCurrentStep(idx)}
  className={cn(
    'h-2 w-2 rounded-full transition-all duration-200',
    idx === currentStep ? 'bg-primary w-4' : idx < currentStep ? 'bg-primary/50' : 'bg-muted'
  )}
/>
```

**Causa:** Botão vazio, sem `aria-label` e sem `type="button"`. Posição atual, passos já vistos e passos futuros são distinguidos apenas por cor/largura da bolinha.

**Impacto:** No onboarding — primeiro contato do usuário com o sistema — quem usa leitor de tela encontra uma fila de "botão" sem rótulo e não sabe em que passo está nem quantos faltam. Sem `type="button"`, se o tour for renderizado dentro de um `<form>` o clique submete o formulário.

**Correção:** ```tsx
<button
key={idx}
type="button"
aria-label={`Ir para o passo ${idx + 1} de ${tourSteps.length}`}
aria-current={idx === currentStep ? 'step' : undefined}
onClick={() => setCurrentStep(idx)}
...
/>

````

> Verificador: Trecho confirmado em GuidedTour.tsx:355-366: `<button key={idx} onClick={() => setCurrentStep(idx)} className={cn('h-2 w-2 rounded-full ...')} />` sem aria-label e sem type="button". Mas a consequência de submit é falsa: o tour é overlay `fixed inset-0 z-[100]`/`z-[90]` (linhas 213 e 265), não há `<form>` no arquivo. Resta só a bolinha sem rótulo, com navegação redundante pelos botões Anterior/Próximo que têm texto. Impacto cosmético: rebaixado para baixo.

### B5. Stack completo do i18next no chunk de entrada para 15 strings em tres idiomas

**Onde:** `src/main.tsx:5` · *Performance*

```tsx
import './i18n';
````

**Causa:** `src/i18n.ts` inicializa i18next + react-i18next + i18next-browser-languagedetector no boot, com `resources` inline de 15 chaves em pt/en/es (linhas 6-61). Os unicos consumidores sao `Header.tsx:68` (trocador de idioma) e `SidebarNavGroups.tsx:27` (labels do menu) — nenhuma outra das 2.811 fontes usa `useTranslation`.

**Impacto:** Alguns dezenas de KB de biblioteca mais a deteccao de idioma rodando antes do React montar, no caminho critico, para traduzir treze itens de menu. Nao quebra nada, so encarece todo primeiro carregamento.

**Correção:** Enquanto a traducao cobrir so o menu, um mapa `Record<idioma, Record<chave, string>>` em modulo proprio resolve sem dependencia. Se a i18n for crescer de fato, manter o i18next mas mover o `import './i18n'` para dentro dos dois componentes que o usam (ou carregar via `lazy`), tirando-o do chunk de entrada.

> Verificador: src/main.tsx:5 e `import './i18n';` e src/i18n.ts (80 linhas) importa i18next, react-i18next e i18next-browser-languagedetector com resources inline. grep por useTranslation fora de testes retorna apenas Header.tsx:30/68 (so `i18n.changeLanguage`, linha 73) e sidebar/SidebarNavGroups.tsx:15/27 — confirma os dois unicos consumidores.

### B6. /status é pública e devolve o estado por dependência da infraestrutura a visitante anônimo

**Onde:** `src/App.tsx:113` · _Segurança (cliente)_

```tsx
<Route path="/status" element={<StatusPage />} />
```

**Causa:** A rota fica no `LayoutPublico`, sem `ProtectedRoute`, e `src/pages/StatusPage.tsx:23` chama `supabase.functions.invoke('health')` sem sessão. O próprio comentário em src/App.tsx:110-112 registra que a decisão está pendente e que o plano N-004 pede `ProtectedRoute` admin, e que o health anônimo devolve "o status agregado e o status por dependência (database, realtime, integrações ASAAS e Bling) — quase o mesmo que o logado vê".

**Impacto:** Qualquer pessoa na internet enumera a arquitetura interna (quais integrações existem, quais estão fora do ar) e monitora quando o financeiro está degradado — informação útil para escolher o momento de um ataque e desnecessária para o usuário final.

**Correção:** Mover a rota para dentro de `LayoutProtegido` com `<ProtectedRoute requiredRoles={['admin']}>`, ou, se a página pública tiver mesmo valor, fazer a edge `health` devolver só o agregado (`ok`/`degraded`) para chamada anônima e o detalhe por dependência apenas com JWT.

> Verificador: Confirmado: src/App.tsx:113 `<Route path="/status" element={<StatusPage />} />` dentro de `<Route element={<LayoutPublico />}>` (aberto em :105), sem ProtectedRoute; o comentário em :110-112 registra a decisão pendente e o plano N-004. src/pages/StatusPage.tsx:23 `const { data, error } = await supabase.functions.invoke('health')` sem sessão. Rebaixo a severidade: página de status pública é prática corrente e o que vaza é a existência/estado das integrações, não dado financeiro nem credencial; além disso a exposição está documentada como decisão pendente do dono no próprio código.

### B7. URL assinada do pacote de evidências de compliance é gravada no localStorage

**Onde:** `src/hooks/useGerarEvidenciasStream.ts:207` · _Segurança (cliente)_

```tsx
              saveSnapshot({
                status: 'success',
                input,
                events: localEvents,
                current: localCurrent,
                percent: 100,
                result: final,
```

**Causa:** `result` é do tipo `GerarResult`, que contém `signed_url: string` (linha 20), e `saveSnapshot` (linha 77) serializa o objeto inteiro em `window.localStorage.setItem('compliance:last-evidence-pack', ...)`. A URL assinada é credencial por si só: quem a tem baixa o pacote sem autenticação.

**Impacto:** O link de download do pacote de evidências de compliance (dados financeiros do período auditado) fica em disco, legível por qualquer script da origem e por quem tiver acesso ao perfil do navegador. O TTL de 10 min e a limpeza no logout (`src/lib/auth-cleanup.ts`) reduzem a janela, mas sessão expirada sem logout explícito deixa o link gravado.

**Correção:** Não persistir o campo: em `saveSnapshot`, gravar `result` sem a URL — `result: final ? { ...final, signed_url: '' } : null` — e, ao reidratar, pedir uma nova URL assinada ao servidor. Alternativa equivalente: trocar `window.localStorage` por `sessionStorage` nas linhas 62, 78 e 85, que não sobrevive ao fechamento da aba.

> Verificador: Fatos confirmados: src/hooks/useGerarEvidenciasStream.ts:19 `signed_url: string` dentro de `GerarResult`, :42 `const STORAGE_KEY = 'compliance:last-evidence-pack'`, :78-81 `saveSnapshot` com `window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))`, e a chamada com `result: final` no ramo `obj.done` (~:206-213). Rebaixo a severidade: o ganho do atacante é nulo frente ao estado atual — o access_token/refresh_token da sessão já ficam no mesmo localStorage (client.ts:11), e quem lê um lê o outro, podendo inclusive pedir nova URL assinada. Parte do atenuante alegado também não confere: grep por 'compliance:last-evidence' em src/lib/auth-cleanup.ts não retorna nada, a limpeza no logout não cita essa chave. Fica como higiene, sem impacto real adicional.

### B8. Gate de MFA abre quando a leitura do nível de garantia falha

**Onde:** `src/hooks/useNivelGarantia.ts:27` · _Segurança (cliente)_

```tsx
const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
if (error || !data) {
  setNivel({ atual: null, proximo: null, carregando: false });
  return;
}
```

**Causa:** Em erro o hook zera os níveis, então `desafioPendente = nivel.proximo === 'aal2' && nivel.atual === 'aal1'` (linha 49) vira `false`. `src/components/auth/ProtectedRoute.tsx:70-72` só mostra o `<MfaChallenge />` quando `desafioPendente` é verdadeiro — falha de leitura passa direto para a tela protegida. É fail-open: o caminho de erro é menos restritivo que o de sucesso.

**Impacto:** Usuário com segundo fator cadastrado entra na aplicação em sessão `aal1`, sem apresentar o fator, sempre que a decodificação do nível falhar. O front é a única barreira aqui; a proteção real depende de as policies exigirem `aal2`, o que não foi verificado nesta auditoria (somente leitura do front).

**Correção:** Tratar erro como bloqueio, não como liberação: em `useNivelGarantia`, devolver um estado explícito de falha (`erro: true`) em vez de `atual/proximo = null`, e em `ProtectedRoute` renderizar `<MfaChallenge />` (ou uma tela de erro que force novo login) quando `erro` for verdadeiro.

> Verificador: Trecho literal em src/hooks/useNivelGarantia.ts:25-29 (`if (error || !data) { setNivel({ atual: null, proximo: null, carregando: false }); return; }`), `desafioPendente = nivel.proximo === 'aal2' && nivel.atual === 'aal1'` em :49, e ProtectedRoute.tsx:70-72 `if (desafioPendente) { return <MfaChallenge />; }` — não há nenhum outro ramo de erro que bloqueie. O padrão é de fato fail-open. Rebaixo a severidade: `getAuthenticatorAssuranceLevel` só decodifica o JWT em memória (sem rede, como o próprio comentário :13-14 diz), e sem sessão o ProtectedRoute já redireciona antes em :53-59 (`if (!user) ... <Navigate to="/auth?...">`), então o caminho de erro exige token corrompido — cenário raro, não degradação de uso real.

### B9. Copy de contas a receber usa jargão que não é do usuário financeiro

**Onde:** `src/pages/ContasReceberConteudoConteudo.tsx:192` · _UX e integridade de fluxo_

```tsx
title={contas.length === 0 ? 'Repositório Vazio' : 'Nenhuma Correspondência'}
description={contas.length === 0
  ? 'Inicie a governança de ativos adicionando seu primeiro título.'
  : 'Ajuste os algoritmos de busca para encontrar o registro.'}
...
<Plus className="h-5 w-5" /> Adicionar Título Alpha
```

**Causa:** Textos de estado vazio escritos em registro técnico/marketing ("Repositório Vazio", "governança de ativos", "algoritmos de busca", "Título Alpha"), destoando do resto do sistema — a mesma situação em Clientes.tsx:331 usa "Nenhum cliente cadastrado / Comece adicionando seu primeiro cliente".

**Impacto:** Numa das telas mais usadas do financeiro, o usuário lê palavras que não existem no vocabulário dele. "Adicionar Título Alpha" em especial sugere um tipo específico de título que não existe, e faz hesitar na hora de clicar no único CTA da tela.

**Correção:** Alinhar ao padrão já adotado nas outras listas: título "Nenhum título a receber" / "Nenhum título encontrado", descrição "Comece lançando seu primeiro título a receber" / "Tente ajustar os filtros de busca", e CTA "Novo título a receber".

> Verificador: ContasReceberConteudoConteudo.tsx:192, 195, 196 e 205 trazem literalmente 'Repositório Vazio', 'Inicie a governança de ativos...', 'Ajuste os algoritmos de busca...' e 'Adicionar Título Alpha'. Clientes.tsx:332-340 usa o padrão oposto ('Nenhum cliente cadastrado' / 'Comece adicionando seu primeiro cliente'), confirmando a inconsistência. Cosmético, sem impacto funcional.

### B10. og:image e twitter:image apontam para imagem generica do lovable.dev

**Onde:** `index.html:30` · _Responsividade, SEO e manutenibilidade_

```tsx
<meta property="og:image" content="https://lovable.dev/opengraph-image-p98pqg.png" />
```

**Causa:** Sobrou o placeholder do scaffolding em index.html:30 (og:image) e index.html:38 (twitter:image), enquanto todo o resto das metatags ja foi personalizado (title, description, og:url para promobrindes.com.br).

**Impacto:** Quando alguem cola o link do sistema no WhatsApp, Slack ou e-mail, o preview mostra a imagem da Lovable em vez da marca Promo — expoe a ferramenta usada e depende de um host de terceiros que pode sair do ar.

**Correção:** Gerar uma OG image propria (1200x630) em public/og-image.png e trocar as duas linhas para `https://promobrindes.com.br/og-image.png`. public/icon-512.png ja existe e serve de base.

> Verificador: index.html:30 `<meta property="og:image" content="https://lovable.dev/opengraph-image-p98pqg.png" />` e index.html:38 o mesmo em twitter:image, confirmados por grep com numero de linha exato. As demais metatags ao redor ja estao personalizadas (og:url e twitter:url para https://promobrindes.com.br/, titulo e descricao proprios), o que confirma o placeholder residual. Severidade rebaixada para baixo (ja era): e sistema interno atras de login, o preview so aparece quando alguem cola o link.

## Descartados pelo verificador (6)

Registrados para não voltarem como achado em auditoria futura.

- **Selects do formulario de pagamento recorrente sao nao controlados (defaultValue): apos salvar, mostram a selecao antiga enquanto o form esta zerado** (`src/components/pagamentos-recorrentes/PagamentoRecorrenteForm.tsx`) — O cenario descrito nao acontece: PagamentosRecorrentes.tsx:69-71 passa `onSuccess={() => setIsDialogOpen(false)}`, e o form vive dentro de um DialogContent (:60) que desmonta ao fechar — na proxima abertura os Selects remontam e releem os defaults. Nao ha como 'salvar o segundo lancamento sem reabrir a tela'. Alem disso o achado erra as evidencias: ha tres Selects com `defaultValue={field.value}` (:180, :280, :331),
- **`FormMessage` não tem `role="alert"`: erro de formulário só é percebido ao focar o campo** (`src/components/ui/form.tsx`) — Refutado por tratamento existente que o achado ignorou. O `<p>` de form.tsx:144-151 realmente não tem role="alert", mas o FormControl (103-112) já aplica `id={formItemId}`, `aria-invalid={!!error}` e `aria-describedby` com o formMessageId, e os formulários passam `{...field}` para o controle (ex. CategoriaForm.tsx:126-128), então o ref chega ao input. Nenhum `useForm` em src/ desliga `shouldFocusError` (grep sem resu
- **Badges da sidebar fazem polling a cada 30 s mesmo com a aba em segundo plano** (`src/hooks/useWhatsAppUnreadCount.ts`) — A linha existe (useWhatsAppUnreadCount.ts:19, `refetchInterval: 30000`) e os hooks estao mesmo na casca (src/components/layout/sidebar/SidebarNavGroups.tsx:29 e :32), mas a premissa do impacto e falsa no TanStack Query v5: em node_modules/@tanstack/query-core o refetch do intervalo so dispara se `this.options.refetchIntervalInBackground || focusManager.isFocused()` (queryObserver.ts:402-403 / build modern linha 215).
- **BaixaAutomaticaDialog com 843 linhas num unico componente: parsing de OFX, matching, escrita direta no Supabase e UI do wizard** (`src/components/contas-receber/BaixaAutomaticaDialog.tsx`) — Os fatos conferem (wc -l = 843; inserts em alertas ~283, transacoes_bancarias ~426, logs_baixa_automatica ~498), mas nao ha defeito verificado: nenhum comportamento errado, nenhuma quebra de tela, nenhum dado vazado. E achado de manutenibilidade/organizacao, fora da dimensao auditada e sem impacto real no usuario. Alem disso a causa esta parcialmente errada: o componente importa e usa `useQueryClient` do TanStack Que
- **Lista das 27 UFs duplicada literalmente em 4 arquivos, com 3 nomes diferentes** (`src/components/empresas/empresa-form-model.ts`) — As 4 declaracoes existem (empresa-form-model.ts:25 ESTADOS, CalculadoraTributos.tsx:24 UFS_BRASIL, consulta-rapida/ufs.ts:2 UFS, oportunidades-elisao/ContextoForm.tsx:47 UFS), mas o achado nao procede como descrito: nao sao 'literalmente' identicas — ContextoForm.tsx usa ordem AC, AL, AM, AP enquanto as outras usam AC, AL, AP, AM. E a divergencia de calculo alegada e especulativa: sao listas de rotulo/seletor de uma
- **Bloco de progresso em 5 passos duplicado palavra por palavra entre dois componentes de NF-e** (`src/components/nfe/CancelamentoNFe.tsx`) — A duplicacao existe (o JSX e identico), mas a linha citada esta errada: `Progress value={progress}` esta em CancelamentoNFe.tsx:164, nao 163. E o impacto alegado nao se confirma: os rotulos sao 'Validando', 'Conectando', 'Enviando', 'Processando', 'Finalizado' (linhas 61-65), em `text-xs` centralizado com icone acima — texto curto que quebra/cabe, nao 'ilegivel'. Resta so duplicacao de ~27 linhas de JSX, sem defeito

## Cobertura e limites

- **Bugs e estado (React)**: Varri src/ com foco em hooks/ (315 arquivos) e components/, por scripts de parsing proprios (em /tmp/claude-0/s/059174540459/scratchpad/) que extraem o objeto de opcoes de cada useQuery/useInfiniteQuery (479 ocorrencias de queryKey) e o corpo de cada useEffect, cruzando: (a) variaveis usadas no queryFn ausentes da queryKey, com foco em empresa_id/p_empresa_id; (b) chaves de invalidateQueries/setQueryData sem query correspondente (18 candidatas, todas verificadas como prefixos validos da fabrica src/lib/query-keys.ts - nenhum achado real); (c) useEffect com estado usado no corpo e ausente das d
- **Integração Supabase**: VARRIDO: 968 chamadas `.from('<tabela>')` em todo o src/ (script de extracao com 14 linhas de contexto por chamada), cruzadas com as 314 tabelas de src/integrations/supabase/types.ts — 154 delas tem `empresa_id`. Confirmei no banco oficial (bwwbeyolnnzppeuhgkcd, apenas SELECT em pg_policy/pg_indexes/information_schema) que a RLS esta ligada nas tabelas citadas e que `public.empresa_acessivel(_empresa_id)` libera TODA empresa com vinculo ativo em `user_empresas` — nao a empresa selecionada na tela. E isso que transforma "select sem filtro de empresa" em defeito real, e o proprio repo documenta
- **Acessibilidade**: Varrido (somente leitura, nada alterado): `src/components/ui/` inteiro, todos os 90 arquivos de `src/pages/`, dialogs, forms e os módulos de negócio (contas a pagar/receber, conciliação, tributário, Asaas, Bling, NF-e, SSO, admin). Métodos: greps dirigidos + dois scanners próprios em Python que parseiam a tag JSX inteira (não só a linha) para calcular nome acessível — um para `<Button>`/`<button>`, outro para `<Input>`/`<input>`/`<Textarea>`/`<Label>`. Também conferi `index.html`.

Checado e APROVADO (sem achado, para não gerar ruído): os 252 `<Button size=\"icon\">` do projeto têm 100% nome a

- **Performance**: VARRIDO: src/App.tsx e src/routes/* (os 8 modulos *Pages.ts — todas as 123 paginas ja usam `lazy()`, code-splitting de rota esta correto), vite.config.ts (manualChunks, minify, cssCodeSplit — configuracao sadia), index.html, src/main.tsx, src/lib/queryClient.ts (defaults bons: refetchOnWindowFocus off, retry sem 4xx, structuralSharing), src/components/providers/DataPrefetcher.tsx e os prefetchers (ja usam Promise.all + requestIdleCallback). Busquei por grep + leitura de trechos: imports de biblioteca inteira (lodash: zero; date-fns/lucide/recharts usam named imports que o Vite trata; xlsx/jspd
- **Segurança (cliente)**: Varri src/ (lendo trechos por grep + ranges) nos sinks da dimensão: `dangerouslySetInnerHTML` (4 ocorrências — `src/lib/safe-markdown.ts` escapa antes de marcar e só emite tags fixas sem atributos do texto; `src/components/ui/chart.tsx:74` só interpola cores da config estática — nenhum é achado); `innerHTML`/`document.write`/`insertAdjacentHTML` (`src/lib/export-utils.ts:255` e `src/lib/pdf-generator/utils.ts:20` usam DOMPurify; `src/lib/contabil/livro-razao.ts:216-239` escapa célula a célula; `src/components/relatorios/RelatoriosResumosSemanais.tsx:37` escreve o innerHTML já renderizado pelo
- **UX e integridade de fluxo**: VARRI: (1) rotas — extraí os 136 `path=` de src/routes/_.tsx + src/App.tsx e cruzei com todos os `navigate('/...')`, `<Link to=\"/...\">` e `href=\"/...\"` de src/ (82 ocorrências); sobraram 2 destinos inexistentes, ambos reportados. (2) TODO/FIXME/WIP/mock/console.log em src/pages e src/components — zero achados reais (as ocorrências de \"TODOS\" são constantes de filtro; os MOCK_PRESETS do SSO são a feature de sandbox; nenhum console.log). (3) handlers inertes — script AST-aproximado sobre todo `<Button>` de src/\**/_.tsx procurando ausência de onClick/asChild/type=submit, descartando os que
- **Responsividade, SEO e manutenibilidade**: Varri: index.html completo (lang, viewport, title, description, OG/Twitter, PWA, preconnects), public/manifest.json, public/robots.txt, tailwind.config.ts (screens), os primitivos de layout (src/components/ui/tabs.tsx, dialog.tsx, table.tsx, data-table.tsx, data-grid.tsx), todos os 20 usos de `<table>` cru em src/ (conferi o wrapper de cada um), todos os `TabsList className=\"grid\"` cruzando numero de gatilhos x colunas, todas as ocorrencias de largura/altura fixa em px >=100 e >=400, grids densos (grid-cols-4 a 12) sem breakpoint, `any` explicito e `@ts-ignore`, arquivos acima de 400 e de 60

### O que NÃO foi verificado

- Comportamento em navegador real: nenhum achado foi reproduzido em runtime; todos vêm de leitura de código.
- Contraste de cor: medido só por classe Tailwind no código, sem render.
- Leitor de tela: não executado (NVDA/VoiceOver).
- Lighthouse / Core Web Vitals: não rodado.
- PR #1386 (`claude_pink/project-thread-2ixmmt`, 27 correções de front-end) está aberta e pode já cobrir parte destes itens — não foi conferida item a item.
- `supabase/functions/**` fora de escopo por decisão desta auditoria.
