# ADR-0005 — Fluxo do ecossistema e o papel do Financeiro

- **Status:** aceito
- **Data:** 2026-12-11
- **Decisor:** dono do produto

## Contexto

O dono descreveu, em 2026-12-11, o caminho de negócio ponta a ponta:

> a proposta (orçamento) é gerada no sistema Promo Gifts V4, enviado para o
> Promo Champions V2.1, depois de aprovado o orçamento se torna uma venda e vai
> para o Promo Finance V2, para o Promo Supply V2, Para o Promo Design V2
> (fechar a ordem de serviço).

O ADR-0004 definiu **de onde vem cada dado** (cliente, transportadora, produto,
colaborador). Este ADR define **por onde o trabalho passa**: qual sistema faz o
quê e qual artefato atravessa cada salto. Sem isso, cada repo inventa seu próprio
contrato e o Financeiro recebe venda por um caminho que ninguém declarou.

## Decisão

O ecossistema tem 7 sistemas em operação. O fluxo é uma esteira de um sentido
só, com o **Champions como orquestrador do comercial** e o **Financeiro como
dono de crédito e dinheiro**.

```
                       ┌──────────────────┐
                       │  Promo_Gifts_V4  │  catálogo + orçamento
                       └────────┬─────────┘
                                │ quote.sent
                                ▼
                       ┌──────────────────┐
                       │ Promo_Champions  │  CRM: conduz a venda
                       │      V2.1        │  e aprova o orçamento
                       └────────┬─────────┘
                    aprovado = venda (pedido)
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
        ▼                       ▼                       ▼
┌───────────────┐      ┌───────────────┐      ┌───────────────┐
│ Promo_Finance │      │ Promo_Supply  │      │ Promo_Design  │
│      V2       │      │      V2       │      │      V2       │
└───────────────┘      └───────────────┘      └───────────────┘
   título a receber       compra do brinde       mockup / arte da OS
   análise de crédito     cotação e pedido       ↓
                                                  │ os.closed
                                                  ▼
                                          ┌───────────────┐
                                          │ Fast_Gravacoes│
                                          │      V2       │
                                          └───────────────┘
                                          personalização física
```

### Papel de cada sistema

| Sistema                | Papel no fluxo                                | É dono de                                           |
| ---------------------- | --------------------------------------------- | --------------------------------------------------- |
| `Promo_Gifts_V4`       | Origem: catálogo e orçamento                  | Produto, personalização, orçamento                  |
| `Promo_Champions_V2.1` | Conduz a venda; aprova e transforma em pedido | Cliente, vendedor, comissão, funil, aprovação       |
| `Promo_Finance_V2`     | Dinheiro e crédito                            | Título a receber, lançamento, fiscal, crédito       |
| `Promo_Supply_V2`      | Compra do brinde                              | Solicitação de compra, cotação, pedido a fornecedor |
| `Promo_Design_V2`      | Arte e fechamento da OS                       | Mockup, ativo (DAM), ordem de serviço               |
| `Fast_Gravacoes_V2`    | Personalização física                         | Fila de gravação, técnica executada                 |
| `Singu_V2`             | Cadastro mestre de empresa e contato          | Empresa, contato (inclusive transportadora)         |

### Contratos verificados no código

Todos abaixo foram lidos nos repositórios, não inferidos do relato.

| Salto                   | Emissor                                               | Receptor                  | Envelope                                                      | Segredo                                |
| ----------------------- | ----------------------------------------------------- | ------------------------- | ------------------------------------------------------------- | -------------------------------------- |
| Gifts → Champions       | `quote-sync-promo-champions`                          | `receive-quote-sync`      | `{ event, payload, correlation_key }` + `x-webhook-signature` | `PROMO_CHAMPIONS_WEBHOOK_SECRET`       |
| Champions → Finance     | `credit-dispatch` (fila `credit_outbox`)              | `credito-solicitacao`     | igual ao `supply-dispatch`                                    | `PROMO_FINANCE_CREDITO_WEBHOOK_SECRET` |
| Finance → Champions     | `credito-analise`                                     | `receive-credit-decision` | decisão de crédito                                            | `FINANCE_CREDITO_WEBHOOK_SECRET`       |
| Champions → Supply      | `supply-dispatch` (fila `supply_outbox`)              | `receive-os-sync`         | `buildEnvelope` + HMAC SHA-256                                | `PROMO_CHAMPIONS_WEBHOOK_SECRET`       |
| Design → Champions      | `integration-dispatcher` (`design.created`/`updated`) | `receive-design-sync`     | mesmo envelope do Gifts                                       | `DESIGN_SYNC_WEBHOOK_SECRET`           |
| Design → Supply         | `integration-dispatcher` (`os.closed`)                | `receive-os-sync`         | payload de `solicitacoes`                                     | `PROMO_DESIGN_WEBHOOK_SECRET`          |
| Design → Fast_Gravacoes | `integration-dispatcher` (`os.closed`)                | `erp-api POST /jobs`      | job de personalização                                         | `x-api-key`                            |

Regra comum a todos: HMAC SHA-256 sobre o corpo cru, `x-webhook-signature`,
fail-closed (sem segredo o receptor responde 503 em vez de aceitar), idempotência
por chave determinística (reenvio devolve 200 com replay, nunca duplica
documento), fila com backoff e dead-letter quando o emissor é outbox.

### O que o Financeiro faz no fluxo

1. **Recebe a venda aprovada** e emite o título a receber.
2. **Analisa o crédito** na primeira venda do cliente — é o único sistema que
   pode dizer "aprovado", "aprovado com limite" ou "recusado". A decisão volta
   para o Champions por `receive-credit-decision`.
3. **Não compra, não vende, não faz arte.** Se o pedido aprovado não chegou, o
   defeito está no Champions ou no transporte — nunca se cria título à mão para
   "fechar o mês".

### Ordem de implantação

O fluxo está implementado em partes desiguais. Medido em 2026-12-11:

- **Completo:** Gifts → Champions (`receive-quote-sync` com dedupe), Champions →
  Supply (`supply-dispatch` → `receive-os-sync` idempotente), Design → Champions,
  Design → Supply, Design → Fast_Gravacoes.
- **Completo no papel, sem segredo publicado:** Champions → Finance
  (`credit-dispatch`) — `DEFAULT_FINANCE_URL` já aponta para este projeto.
- **Implementado em 2026-12-11:** venda aprovada → título a receber. Ver
  `receber-venda-aprovada` (receptor de `pedido.criado`) e a migration
  `20261211150000_venda_aprovada_contas_receber.sql`. Falta só a variável
  `CHAMPIONS_VENDA_WEBHOOK_SECRET` nos dois projetos para o fluxo ligar.

## Consequências

1. Nenhum sistema cria documento que pertence a outro. O Financeiro não cria
   pedido, o Supply não cria título, o Design não cria venda.
2. Todo salto tem segredo próprio por origem; ligar um sistema novo não exige
   mexer no código de quem já está no ar.
3. O título da venda nasce pelo receptor, nunca à mão: `referencia_externa`
   guarda `venda:<os_id>:<event>` e o índice único parcial impede que um
   reenvio do dispatcher abra segundo título.
4. Este ADR não revoga o ADR-0004: a **fronteira de dado** continua sendo a
   dele; aqui é o **fluxo de trabalho**.

## Referências

- `Promo_Gifts_V4/supabase/functions/quote-sync-promo-champions/index.ts:1-16`
- `Promo_Champions_V2.1/supabase/functions/receive-quote-sync/index.ts:1-20`
- `Promo_Champions_V2.1/supabase/functions/credit-dispatch/index.ts:1-32`
- `Promo_Champions_V2.1/supabase/functions/supply-dispatch/index.ts:1-22`
- `Promo_Design_V2/supabase/functions/integration-dispatcher/index.ts:1-16`
- `Promo_Supply_V2/supabase/functions/receive-os-sync/index.ts:1-25`
- `Promo_Design_V2/docs/pendencias/PND-10-webhooks-erp.md:60-135`
