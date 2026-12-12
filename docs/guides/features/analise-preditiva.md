# 🔮 Análise Preditiva de Inadimplência

## Visão Geral

Estimativa de risco de inadimplência e de fluxo de caixa gerada por **um modelo de linguagem** (LLM),
não por um modelo de machine learning treinado neste sistema.

A edge function `analise-preditiva` envia os dados financeiros reais da empresa para o Lovable AI
Gateway (`google/gemini-2.5-flash`) e devolve um JSON estruturado com estimativas, tendências e
recomendações. Não há treinamento, não há pesos ajustados, não há acurácia medida.

## Como Funciona

1. O app chama `supabase.functions.invoke('analise-preditiva', { body: { empresa_id } })`
   (`src/components/dashboard/PrevisaoIA.tsx:102`).
2. A function valida o JWT **e o vínculo do usuário com a empresa** (`exigirUsuarioComEmpresa`) e aplica
   rate limit de 30 chamadas/minuto por IP — cada chamada é paga.
3. Ela lê do banco: contas a receber, contas a pagar, clientes com seus scores e o histórico mensal de
   transações/receitas.
4. Monta um prompt com esses dados e pede um JSON no formato abaixo.
5. A resposta é devolvida como `data.analise` e renderizada no card do dashboard.

### Formato da resposta

- `resumo_executivo`
- `analise_inadimplencia` — taxa estimada, tendência, clientes em risco, valor em risco
- `projecao_fluxo_caixa` — 7, 30 e 90 dias
- `analise_tendencias` — receitas, despesas, inadimplência, margem líquida + série para gráfico
- `alertas`, `recomendacoes`, `score_saude_financeira`, `indicadores_chave`

## Scores de Risco

Os cortes usados na leitura do resultado:

```
🟢 BAIXO (0-30%):   Pagamento provável
🟡 MÉDIO (31-60%):  Atenção recomendada
🔴 ALTO (61-100%):  Risco elevado
```

Esses cortes são critério de leitura humana do número devolvido — o sistema não classifica clientes
automaticamente em uma tabela.

## Ações Recomendadas

### Risco Baixo
- ✅ Crédito normal
- ✅ Prazos padrão
- ✅ Acompanhamento trimestral

### Risco Médio
- ⚠️ Limite reduzido
- ⚠️ Prazos menores
- ⚠️ Cobrança preventiva
- ⚠️ Monitoramento mensal

### Risco Alto
- 🚨 Venda à vista ou antecipada
- 🚨 Garantias adicionais
- 🚨 Cobrança proativa
- 🚨 Monitoramento semanal

## Dashboard

O card `PrevisaoIA` mostra o resultado da última análise gerada manualmente (**"Gerar análise"**). Não há
atualização automática nem cache local: cada clique é uma nova chamada paga.

## Limitações

- Os números são **estimativas do modelo** sobre os dados enviados, não apuração contábil.
- Sem histórico suficiente, a estimativa perde sentido — a resposta depende inteiramente do que existe
  nas tabelas consultadas.
- Não considera eventos macroeconômicos, cenário setorial nem dados externos.
- Custo por chamada (Gateway de IA) — por isso o rate limit.

## O que este guia NÃO descreve (removido em 12/12/2026)

A versão anterior deste guia afirmava coisas que não existem no código. Ficam registradas para que
ninguém as reintroduza como promessa:

| Promessa antiga | Realidade |
|---|---|
| "Regressão Logística + Random Forest" | Uma chamada de LLM (`google/gemini-2.5-flash`) |
| "15 variáveis preditivas" | As tabelas financeiras da empresa, sem seleção de features |
| "Treinamento mensal" / "Retreino quando acurácia < 85%" | Não há treinamento |
| "Acurácia ~87%" / "Acurácia atual: 87.3%" | Nenhuma métrica de acurácia é medida |
| "Precisão do modelo" e "ROC curve" no dashboard | Não existem |
| `inadimplenciaIA.predict({ clienteId, valorTransacao })` | Módulo inexistente; a única entrada é `empresa_id` |

---

**Última revisão:** Dezembro/2026 — guia alinhado ao código da edge `analise-preditiva`.
