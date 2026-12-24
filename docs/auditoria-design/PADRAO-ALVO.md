# Padrão-alvo — Promo Finance V2

<!-- prettier-ignore-start -->

O padrão decidido para o sistema inteiro. Saiu do que já predomina no código: em cada item, a escolha é a menor mudança que leva à consistência. As medições estão em [AUDITORIA.md](./AUDITORIA.md); as etapas, em [PLANO-150.md](./PLANO-150.md).

**Como ler.** A **Parte A** é regra comum: escala, espaço e proporção, reaproveitável nos outros sistemas. A **Parte B** é só deste sistema: cores e identidade, que não mudam. A **Parte C** é a tabela de migração "valor atual → token".

**Duas camadas.** Primitivo é o valor (`14px`, `#7c5cff`). Semântico é o papel (`corpo`, `primária`). Tela só usa o semântico. Camada de componente só onde já existe (`button.variants.ts`, `badge.variants.ts`).

## Quando uma tela está aprovada

Nenhum destes três defeitos em 375, 1366 e 1920 px, com conteúdo normal e extremo:

1. **Espaço vazio** — área sem função. Respiro entre blocos não conta.
2. **Quebra** — algo estourado, cortado sem dica, sobreposto ou desalinhado.
3. **Fora de proporção** — o maior elemento não é o mais importante para a tarefa.

---

# Parte A — Regra comum

## A1. Trabalho ou vitrine

| Tipo | Rotas | Regra |
|---|---|---|
| **Vitrine** (8) | `/auth`, `/auth/corporate`, `/reset-password`, `/style-guide`, `/design-system-debug`, `/theme-diagnostics`, `/__especimes`, `/tributario/arquitetura` | corpo 16 px; título até 36 px; ilustração permitida |
| **Trabalho** | todas as demais, inclusive `/status` e a página inexistente | corpo 14 px; título de página 24 px; nada acima de 30 px |

Na página inexistente o número "404" é ilustração e pode ter até 48 px. A lista completa de rotas, com tipo e peso, está em AUDITORIA.md, "O que importa neste sistema", item (e).

## A2. Texto: 8 papéis

| Papel | Classe | Tamanho / linha | Peso | Espaço entre letras | Uso |
|---|---|---|---|---|---|
| Apoio | `text-xs` | 12 / 16 | 500 | normal | legenda, selo, cabeçalho de tabela, data secundária |
| Corpo | `text-sm` | 14 / 20 | 400 (500 em destaque) | normal | tabela, formulário, botão, parágrafo |
| Leitura | `text-base` | 16 / 24 | 400 | normal | campo no celular, vitrine, resposta da IA |
| Título de cartão | `text-base` | 16 / 24 | 600 | normal | `CardTitle` |
| Título de seção | `text-lg` | 18 / 24 | 600 | normal | bloco da página, diálogo |
| Título de página | `text-display` | 24 / 32 | 700 | −0,01em | um por tela |
| Número de indicador | `text-2xl` | 24 / 32 | 700 | −0,01em | cartão de indicador, com `tabular-nums` |
| Número principal | `text-3xl` | 30 / 36 | 700 | −0,01em | no máximo um bloco por tela, só em painel |

- **Nada abaixo de 12 px.** Quando não cabe, tira-se texto, não tamanho.
- **Tamanho fixo.** Não cresce com a largura da tela (`md:text-4xl` sai).
- **Campo digitável:** `text-base` no celular e `text-sm` a partir de 768 px. Evita o zoom do iPhone.
- **Subtítulo de página:** corpo, cor de apoio, sem itálico, uma linha, até 75 caracteres.
- **Maiúsculas:** só no cabeçalho de grupo do menu, com 0,05em. Fora dele, em frase.
- **Itálico:** não se usa na interface.
- **Número em coluna:** à direita, com `tabular-nums`. Moeda sempre com 2 casas.

## A3. Fonte e peso

- Interface: **Plus Jakarta Sans**. Código, chave e linha digitável: **JetBrains Mono**. Valor em dinheiro não usa mono.
- Pesos carregados = pesos usados: **400, 500, 600 e 700**. `font-black` e `font-extrabold` viram `font-bold`; `font-light` vira normal.
- Outfit e Inter saem do carregamento e das citações.

## A4. Espaço

Escala: **4, 8, 12, 16, 24, 32, 48 e 64 px** (`1, 2, 3, 4, 6, 8, 12, 16`). 2 px e 6 px só dentro de selo e botão pequeno.

| Onde | Valor |
|---|---|
| Lateral da página | 16 no celular, 24 a partir de 768 px (`.layout-container`) |
| Largura máxima do conteúdo | 1.600 px, centralizado |
| Entre seções da página | 24 (`space-y-6`) |
| Entre cartões da mesma fileira | 16 (`gap-4`) |
| Interior do cartão | 16 no celular, 24 no computador; indicador 16 |
| Entre campos do formulário | 16; rótulo ao campo 8 |
| Fim da página | 24 no computador; no celular, a altura da barra inferior + 24 |
| Formulário ou envio isolado | cartão de até 768 px (`max-w-3xl`), centralizado |

## A5. Forma

| Item | Valores | Uso |
|---|---|---|
| Canto | **8** (`rounded-md`), **12** (`rounded-lg`), **16** (`rounded-2xl`), **full** | 8 botão, campo e selo; 12 cartão e tabela; 16 diálogo; full só avatar, ponto e interruptor |
| Sombra | **sm**, **md**, **xl** | sm cartão; md menu e dica; xl diálogo |
| Borda | 1 px, `--line` (contorno) e `--line-2` (controle) | 2 px só no foco e no item ativo |
| Opacidade | 50 (desligado), 0/100 (animação) | não se usa para clarear texto |
| Desfoque | cabeçalho fixo e fundo de diálogo | nunca em campo ou cartão |

## A6. Camadas

| Nome | z | Quem |
|---|---:|---|
| `conteudo` | 10 | elemento sobre o próprio cartão |
| `fixo-tabela` | 20 | cabeçalho de tabela |
| `cabecalho` | 30 | topo da página |
| `navegacao` | 40 | menu, barra inferior, botões flutuantes, ações em lote |
| `dialogo` | 50 | diálogo, painel lateral, confirmação |
| `aviso` | 60 | menu suspenso, dica, aviso, faixa sem conexão |
| `tour` | 100 | tour guiado |

Rodapé direito: **um** botão flutuante por vez. O botão da IA fica em `bottom-6 right-6` e o conteúdo termina 24 px antes dele; indicador de rede vai para o cabeçalho; instalar o app vira item do menu do usuário.

## A7. Movimento

150 ms em cor e opacidade, 200 ms em abrir e fechar, curva `cubic-bezier(.25,.1,.25,1)`. Sem pulso, rotação ou crescimento permanentes. Tudo respeita "reduzir movimento", inclusive confete e rolagem por código.

## A8. Controles

| Tamanho | Altura | Uso |
|---|---:|---|
| `xs` | 32 | dentro de linha de tabela e de barra compacta |
| `sm` | 36 | barra de filtros |
| `default` | 40 | formulário e ação da página; campo, lista e botão iguais |
| `lg` | 44 | login e telas de vitrine |
| toque | 44 | todo controle em tela de toque (`pointer: coarse`) |

- **Hierarquia:** um primário por tela; secundário com contorno; terciário sem fundo; destrutivo em vermelho só na confirmação ou como item de menu.
- **Ícone:** 16 em botão e tabela, 20 em título de cartão e menu, 24 em ação solta. Caixa de ícone até 40; 64 só em lista vazia.
- **Alvo:** 24×24 px no mínimo; 44×44 no toque.
- **Foco:** anel de 2 px na cor primária, sempre visível.
- **Estados obrigatórios:** normal, mouse em cima, foco, pressionado, desligado, carregando (botão) e erro (campo).

## A9. Página

1. Caminho (a partir do 2º nível) e um só botão Voltar.
2. Título de 24 px igual ao nome do menu, subtítulo de uma linha. Sem selo decorativo.
3. Ações à direita: um primário e até dois secundários; o resto em "Mais ações". No celular, quebram para a linha de baixo.
4. Indicadores: até 4 por fileira, uma fileira, 96 px de altura no máximo em tela de lista.
5. Filtros em uma linha de 40 px; os demais em "Mais filtros".
6. O dado.

**Orçamento de altura em 1366×768:** cabeçalho 64 · caminho e título 88 · indicadores 112 · filtros 56 · cabeçalho da tabela 40. Total 360, sobram 408 px: **8 linhas de 48 px**.

## A10. Tabela

- Cabeçalho de 40 px, 12/500, cor de apoio, **fixo ao rolar**.
- Célula `px-4 py-2.5`: linha de 44 a 48 px, uma linha de texto, no máximo uma linha de apoio.
- Texto à esquerda; número, moeda e percentual à direita com `tabular-nums`; situação em selo.
- Texto longo: reticências com dica ao passar o mouse e ao focar.
- Ações visíveis sempre; mais de duas, menu "⋯".
- Uma moldura só: a tabela dentro de cartão não tem borda própria.
- Paginação única (`TablePagination`), 25 por página.

## A11. Formulário

- Uma coluna no celular, até duas no computador; grupos com título de seção.
- Rótulo sempre visível e ligado ao campo. Obrigatório com "*" pelo próprio componente.
- Erro abaixo do campo, borda vermelha, texto que diz como corrigir.
- Máscaras: CPF, CNPJ, CEP, telefone e moeda.
- Diálogo: 448 (`md`) para confirmar, 672 (`2xl`) para formulário, 896 (`4xl`) para tabela; interior de 24 px, título 18/600, botões à direita com o principal por último.

## A12. Estados e retorno

| Momento | Padrão |
|---|---|
| Carregando | `Skeleton` no formato do conteúdo; botão com `loading`. Um de cada |
| Vazio | `EmptyState`: o que é, por que está vazio e o botão do próximo passo |
| Filtro sem resultado | o mesmo, com "Limpar filtros" |
| Erro de consulta | `QueryErrorState` com "Tentar novamente"; nunca zero nem lista vazia |
| Sucesso | aviso curto com o nome do item |
| Falha de ação | o que não aconteceu + em que estado ficou + o que fazer |
| Ação destrutiva | `ConfirmDialog` com nome e valor do item; botão com o verbo ("Excluir conta") |

## A13. Texto e formato

- Em frase: "Nova conta a pagar". Sigla e marca mantêm a grafia.
- Verbos: **Novo**, **Salvar**, **Excluir** (apaga), **Remover** (tira da lista), **Cancelar**, **Ver**, **Exportar**, **Baixar** (arquivo), **Atualizar**, **Tentar novamente**.
- Substantivos: fornecedor, cliente, painel, situação, vencido, e-mail, Pix, NF-e, centro de custo, modelo, filtro salvo, conformidade, desempenho, papel.
- `dd/MM/yyyy`, `dd/MM/yyyy HH:mm`, `R$ 1.234,56`, `12,5%`. Valor compacto: `R$ 1,5 mi`, `R$ 60,3 mil`. Só pelas funções de `src/lib/formatters.ts`.
- O título lê o nome do menu em `src/lib/navigation.ts`.

---

# Parte B — Só deste sistema

## B1. Identidade (não muda)

Roxo `#7c5cff` como cor de ação, tema escuro como padrão, tema claro disponível, Plus Jakarta Sans e o escudo do menu. As cores de fundo, borda e estado continuam as mesmas. **O único ajuste é a cor quando usada em letra**, para que se possa ler.

## B2. Cores semânticas

| Papel | Token | Escuro | Claro |
|---|---|---|---|
| Fundo da página | `background` | mantém | mantém |
| Fundo do cartão | `card` | mantém | mantém |
| Texto | `foreground` | mantém (17,5:1) | mantém (17,5:1) |
| Texto de apoio | `muted-foreground` | mantém (7,5:1) | mantém (6,2:1) |
| Borda | `border` | mantém | mantém |
| Primária (fundo) | `primary` / `acc-strong` | mantém | mantém |
| Destrutiva, sucesso, alerta, informação (fundo) | `destructive`, `success`, `warning`, `info` | mantém | mantém |

## B3. Cores de letra (novas)

Entram em `src/index.css` e são ligadas em `tailwind.config.ts` por `theme.extend.textColor`. As classes atuais (`text-success`, `text-ok`…) continuam escritas do mesmo jeito e passam a apontar para a cor legível. Assim centenas de usos se corrigem em um ponto.

| Token | Classes que passam a usá-lo | Escuro | Contraste no cartão | Claro | Contraste no cartão / fundo |
|---|---|---|---:|---|---:|
| `--text-primary` | `text-primary`, `text-acc` | `#9d86ff` (`--acc-2`) | 6,7 | `#6a4cff` (`--acc`) | 5,1 / 4,5 |
| `--text-success` | `text-success`, `text-ok` | mantém | 10,2 | `#0b7a4b` | 5,4 / 4,7 |
| `--text-warning` | `text-warning`, `text-warn` | mantém | 11,1 | `#8a5a00` | 5,9 / 5,2 |
| `--text-destructive` | `text-destructive`, `text-bad` | mantém | 6,9 | `#c22a4a` | 5,6 / 5,0 |
| `--text-info` | `text-info` | mantém | 7,8 | `#1a62b8` | 6,0 / 5,3 |
| `--text-terciario` | `text-t2` | `#7e869a` | 5,3 | `#5f6678` | 5,7 / 5,0 |
| `--muted-foreground` | `text-secondary` (hoje invisível) | mantém | 7,5 | mantém | 6,2 / 5,5 |

- **Texto com opacidade** sobre `muted-foreground` ou `foreground` sai: usa-se o token inteiro.
- **Estado nunca só por cor:** selo leva ícone ou texto; variação leva sinal (`+`/`−`) e seta.
- **Contorno de campo:** 3:1 no mínimo. `--line-2` hoje dá 1,40; o contorno de controle passa a `rgb(255 255 255 / .36)` no escuro e `rgb(20 24 40 / .52)` no claro, só em campo, lista e caixa de seleção.

## B4. Situações do financeiro

Um mapa único em `src/lib/status-financeiro.ts`:

| Situação | Selo | Ícone |
|---|---|---|
| Pago / Recebido / Conciliado | sucesso | `CheckCircle2` |
| Pendente / Em aberto | neutro | `Clock` |
| Vence hoje / A vencer | alerta | `CalendarClock` |
| Vencido | destrutiva | `AlertTriangle` |
| Parcial | informação | `CircleDashed` |
| Aguardando aprovação | alerta | `Hourglass` |
| Cancelado | neutro, texto riscado | `XCircle` |
| Gerado / Emitido | informação | `FileCheck` |

A pagar usa seta para cima (saída) e a receber seta para baixo (entrada), no menu e no caminho.

## B5. Donos únicos dos componentes

| Peça | Dono | O que migra para ele |
|---|---|---|
| Botão | `src/components/ui/button.tsx` | alturas à mão; `ActionButton` |
| Campo e busca | `src/components/ui/input.tsx` (`Input`, `SearchInput`) | 60 buscas à mão; `search-input.tsx` |
| Diálogo | `src/components/ui/dialog.tsx` | — |
| Confirmação | `src/components/ui/confirm-dialog.tsx` | `ConfirmationDialog`, `AlertDialog` direto |
| Tabela | `src/components/ui/table.tsx` + `src/components/shared/StandardTableCard.tsx` | 33 `<table>` cruas |
| Paginação | `src/components/ui/table-pagination.tsx` | `PaginationControls` |
| Indicador | `src/components/motion/StatCard.tsx` | 37 cartões locais |
| Cabeçalho de página | `src/components/layout/PageHeader.tsx` | 84 títulos à mão |
| Filtros | `src/components/shared/StandardFilterSection.tsx` | barras locais |
| Vazio e erro | `src/components/ui/empty-state.tsx`, `src/components/ui/query-boundary.tsx` | 392 textos soltos |
| Selo | `src/components/ui/badge.tsx` + mapa B4 | `getStatusBadge` locais |

---

# Parte C — Migração: valor atual → token

## C1. Texto

| Hoje | Usos | Vira |
|---|---:|---|
| `text-[8px]`, `text-[9px]`, `text-[10px]`, `text-[11px]` | 1.406 | `text-xs` |
| `text-[13px]` | 14 | `text-sm` |
| `text-caption` (sem CSS) | 22 | ganha CSS de Apoio |
| `text-display` (sem CSS) | 48 rotas | ganha CSS de Título de página |
| `text-xl` em título | 154 | `text-base` (cartão) ou `text-lg` (seção) |
| `text-3xl` em título de página | 36 rotas | `text-display` |
| `text-display-md`, `text-4xl`, `text-5xl`, `text-6xl` e maiores | cerca de 57 | `text-display`; número principal `text-3xl` |
| `font-black`, `font-extrabold` | 716 | `font-bold` |
| `font-light` | 1 | `font-normal` |
| `tracking-widest`, `tracking-wider`, `tracking-[…]` | 423 ou mais | `tracking-wide` em rótulo de grupo; senão, nada |
| `tracking-tighter` | 107 | `tracking-tight` |
| `uppercase` em rótulo | 780 | em frase |

## C2. Cor

| Hoje | Usos | Vira |
|---|---:|---|
| `emerald-*`, `green-*` | parte de 511 | `success` |
| `amber-*`, `yellow-*`, `orange-*` | idem | `warning` |
| `rose-*`, `red-*` | idem | `destructive` |
| `blue-*`, `sky-*`, `cyan-*` | idem | `info` |
| `violet-*`, `purple-*`, `indigo-*` | idem | `primary` |
| `slate-*`, `gray-*`, `zinc-*` | idem | `muted` / `muted-foreground` / `border` |
| `bg-white`, `bg-black/20`, `text-white` | 108 | `card`, `muted/40`, `primary-foreground` |
| hex em tela | 149 | token; em gráfico, `hsl(var(--…))` |
| `text-secondary` | 60 | `text-muted-foreground` |
| `text-*/20` a `/70` | 373 | mesmo token, sem opacidade |

## C3. Espaço, forma e movimento

| Hoje | Usos | Vira |
|---|---:|---|
| valores fora da escala | 1.015 | o vizinho mais próximo da escala |
| `rounded`, `rounded-sm` | 202 | `rounded-md` |
| `rounded-xl` | 443 | `rounded-lg` (mesmos 12 px) |
| `rounded-[1.5rem]`, `rounded-[2rem]`, `rounded-[2.5rem]`, `rounded-3xl`, `rounded-[3rem]` | 167 | `rounded-lg` em cartão; `rounded-2xl` em diálogo |
| `--radius-vela-sm/md/lg/xl` 9/13/18/20 | — | 8 / 12 / 12 / 16 |
| `--radius` md 10 | — | md 8 |
| `shadow-lg`, `shadow-2xl`, `shadow-3xl`, coloridas e arbitrárias | cerca de 350 | `shadow-sm` em cartão; `shadow-md` em flutuante; `shadow-xl` em diálogo |
| `duration-300`, `500`, `700`, `1000` | 135 | `duration-200` |
| `z-[60]`, `z-[90]`, `z-[100]`, 9998, 9999, 10000 | cerca de 15 | nomes de A6 |

## C4. Controles e página

| Hoje | Vira |
|---|---|
| campo 48 (`md`) e 56 (`lg`) | 40 e 44 |
| busca de 64 (`StandardFilterSection`) | 40 |
| botão `h-7`, `h-8` | `size="xs"` (32) |
| célula `p-6`, cabeçalho `h-14 px-6` | `px-4 py-2.5`, `h-10 px-4` |
| diálogo `rounded-[2.5rem] p-10`, título 24/900 | `rounded-2xl p-6`, título 18/600 |
| `CardTitle` 20/600 | 16/600 |
| menu lateral 280 | 256 |
| `pb-36` + `pb-32` | só o do layout, 24 |

<!-- prettier-ignore-end -->
