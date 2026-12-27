# Contrato da decisão do pedido (Champions ↔ Finance)

- **Regras do dono:** DD-28 (14/12/2026, sinal caso a caso), item 28 (15/12/2026, modo fiscal por
  pedido) e item 12 (15/12/2026, o Financeiro ainda pode recusar margem abaixo de 2x).
- **Transporte:** o mesmo da análise de crédito. HMAC SHA-256 do corpo cru em `x-webhook-signature`,
  envelope `{ event, correlation_key, payload }`.
- **Compatibilidade:** todos os campos novos são opcionais na ida. Na volta são só acréscimos.

## 1. Ida: `credito.solicitado` (Champions → `credito-solicitacao`)

Campos novos em `payload`:

| Campo | Tipo | Regra |
| --- | --- | --- |
| `cliente_novo` | boolean | `false` só para cliente que já comprou. **Ausente = novo**, e o sinal é cobrado. |
| `modo_fiscal_sugerido` | `remessa_e_venda_apos_entrega` \| `venda_na_saida` | O que o vendedor combinou com o cliente. É sugestão: quem define é o Financeiro. |
| `margem.abaixo_de_2x` | boolean | Obrigatório quando `margem` vai. |
| `margem.multiplo_custo` | number | Venda ÷ custo, para exibição. |
| `aprovacao_comercial.motivo` | string | Obrigatório quando `aprovacao_comercial` vai. É o que o Financeiro lê para decidir. |
| `aprovacao_comercial.aprovado_por` / `aprovado_em` | string | Nome ou cargo e data ISO. Não mandar e-mail nem telefone. |

O Finance guarda a **primeira** solicitação de cada pedido e ignora reenvios. Com margem abaixo de 2x,
mandar só depois da aprovação do Coordenador Comercial, já com o motivo.

## 2. Volta: `credito.decidido` (Finance → `receive-credit-decision`)

`correlation_key` = id da análise. Campos novos em `payload`:

| Campo | Aprovado | Reprovado |
| --- | --- | --- |
| `sinal_percentual` | 30, 50 ou 100, escolhido na tela; sempre presente para cliente novo; `null` = sem sinal exigido | `null` |
| `sinal_valor` | `valor_pedido × percentual`, em reais; `null` se o pedido veio sem valor | `null` |
| `modo_fiscal` | sempre presente | `null` |
| `modo_fiscal_versao` | inteiro ≥ 1 | inteiro |
| `motivo_recusa` | `null` | `credito` \| `margem` \| `outro`; o texto continua em `parecer` |

**O que o Champions precisa fazer**

1. Gravar os campos no pedido e mostrá-los ao vendedor. Hoje o validador de lá descarta campos que não
   conhece, então a decisão chega, mas sinal e modo fiscal se perdem.
2. Não calcular nem sugerir percentual de sinal.
3. Não liberar produção enquanto `sinal_percentual` não estiver pago.
4. `modo_fiscal` passa a ser somente leitura no pedido depois da decisão.
5. `motivo_recusa = margem` volta para renegociação, mesmo com aprovação comercial.

## 3. Mudança depois de aprovado: `pedido.modo_fiscal_alterado`

Mesma URL e mesma assinatura. `correlation_key` = `<analise_id>:modo_fiscal:<versao>`.

```json
{
  "event": "pedido.modo_fiscal_alterado",
  "correlation_key": "<analise_id>:modo_fiscal:2",
  "payload": {
    "pedido_id": "<id do pedido no Champions>",
    "analise_id": "<uuid>",
    "modo_fiscal": "venda_na_saida",
    "modo_fiscal_versao": 2,
    "motivo": "texto do Financeiro"
  }
}
```

O Champions aplica só se `modo_fiscal_versao` for maior que a gravada e responde 200. Enquanto não
tratar este evento, ele responde 400 e o Finance mostra "Champions não avisado", com botão de reenvio:
nada se perde.
