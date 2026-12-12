# 🔄 Conciliação Bancária com IA

## Visão Geral

Sugestão de match entre transações de extrato bancário e lançamentos do sistema financeiro por dois
caminhos: um **motor determinístico** de similaridade (normalização de texto + palavras-chave + valor/data)
e uma **sugestão por modelo de linguagem** (LLM) que pondera os mesmos critérios com histórico de decisões.

A edge function `conciliacao-ia` envia as transações do extrato, os lançamentos candidatos e o histórico
de decisões do próprio usuário para o Lovable AI Gateway, e recebe de volta sugestões com score e
justificativa. Cada sugestão continua sendo revisada por uma pessoa antes de virar match.

## Funcionalidades

O sistema tem **duas** formas de sugerir match, e elas não são a mesma coisa:

1. **Motor determinístico** (`src/lib/transaction-matcher/`) — normaliza o texto (minúsculas, sem acento,
   sem pontuação), extrai palavras-chave descartando stopwords e compara valor/data com tolerância em
   centavos. É o motor que classifica as sugestões mostradas na revisão (`SugestoesMatchIA`,
   `ConciliacaoManualDialog`, relatório de importação). Não usa IA e é auditável.
2. **Sugestão por IA** (edge `conciliacao-ia`) — manda extrato + lançamentos + histórico para um LLM e
   recebe sugestões com score e justificativa.

### 1. Importação de Extratos

- **Formatos aceitos:** `.ofx`, `.ofc`, `.csv`, `.txt`, `.xlsx`, `.xls`
  (`src/components/conciliacao/ImportarExtratoDialogArquivoLocal.tsx:72`)
- **Processamento:** leitura + validação local; a transação é gravada e fica disponível para conciliação.

### 2. Match Automático (IA)

O peso de cada critério é **instrução do prompt**, não código de pontuação:

| Critério | Peso pedido ao modelo |
|---|---|
| Valor exato ou próximo | 40% |
| Similaridade de descrição/entidade | 30% |
| Proximidade de data | 20% |
| Tipo compatível (débito→pagar, crédito→receber) | 10% |

Faixas de confiança devolvidas (`score` de 0 a 100, calculadas pela function em
`confianca: m.score >= 80 ? 'alta' : m.score >= 60 ? 'media' : 'baixa'`):

- **≥ 80** — confiança alta
- **60-79** — confiança média
- **< 60** — confiança baixa

O prompt pede ao modelo que **ignore** transações sem correspondência clara (score < 40), mas nada é
descartado do lado do servidor: o que voltar na resposta é devolvido ao app.

Além do score, a resposta traz `motivos` (tipo, peso, detalhe) e `analiseIA` (texto justificando o match).

### 3. Aprendizado a partir das decisões

As decisões ficam persistidas e voltam para o prompt nas próximas chamadas:

- `historico_conciliacao_ia` — matches sugeridos e o que aconteceu com eles
- `feedback_conciliacao_ia` — aprovações/rejeições

O prompt instrui o modelo a **aumentar o score** de um candidato parecido com um match já aprovado e
**diminuir** quando parecido com um já rejeitado. É aprendizado em contexto, não retreino de modelo:
nada é ajustado nem armazenado em pesos.

### 4. Match Manual

- Interface visual com preview dos dois lados
- Histórico de matches
- Desfazer match a qualquer momento

## Como Usar

### Importar extrato

1. Clicar em "Importar Extrato"
2. Selecionar arquivo OFX/OFC/CSV/XLSX
3. Aguardar a leitura
4. Revisar as transações importadas

### Executar conciliação

1. Clicar em "Conciliar Automaticamente"
2. O sistema envia o extrato + lançamentos + histórico ao modelo e recebe as sugestões
3. Revisar por faixa de confiança
4. Confirmar as de confiança alta
5. Revisar manualmente as de confiança média

### Desfazer match

1. Localizar o match na lista
2. Clicar em "Desfazer"
3. Confirmar

## Configurações

- **Faixas de confiança:** fixas no código (≥80 alta, ≥60 média, resto baixa) — não há threshold
  configurável na chamada.
- **Janela de datas:** nenhum filtro rígido é aplicado; a comparação de datas é feita pelo modelo ao
  pontuar os candidatos.
- **Normalização de texto:** feita pelo modelo ao comparar descrições.

## Troubleshooting

**Nenhum match sugerido**

- Conferir se o extrato foi importado no período correto
- Conferir se existem lançamentos em aberto no mesmo intervalo
- Verificar se `LOVABLE_API_KEY` está configurada na function

**Muitos matches incorretos**

- Rejeitar os errados: a rejeição entra no histórico e reduz o score dos casos parecidos na próxima rodada
- Conferir se há lançamentos duplicados no mesmo período (o modelo escolhe um "melhor" candidato, não todos)

**Erro de limite de requisições**

- A function responde `RATE_LIMITED` (HTTP 429) quando o limite de chamadas é excedido; aguardar e repetir.

## O que este guia NÃO descreve (removido em 12/12/2026)

| Promessa antiga | Realidade |
|---|---|
| "Levenshtein Distance para similaridade" | Não há Levenshtein no código: o motor determinístico usa normalização NFD + palavras-chave + `includes` (`src/lib/transaction-matcher/similarity.ts`) e a sugestão por IA é prompt de LLM |
| Score calculado somando pesos (+40/+30/+20/+10) | Os pesos são instrução do prompt; o score é devolvido pelo modelo |
| `conciliacaoIA.execute({ extratoId, threshold })` / `confirmMatch()` | Módulo inexistente; a function é chamada via `supabase.functions.invoke('conciliacao-ia')` |
| "Precisão: ~95% com matches > 90% confiança" | Nenhuma precisão é medida no sistema |
| "Relatórios: taxa de conciliação automática, tempo médio de processamento" | Não existem relatórios com essas métricas |

---

**Última revisão:** Dezembro/2026 — guia alinhado ao código da edge `conciliacao-ia`.
