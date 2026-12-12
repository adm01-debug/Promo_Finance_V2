# Contrato do evento `pagamento.efetuado` (Finance para Supply)

- **Cartão:** RB-012 (consumidor: Supply, RB-013)
- **Versão do contrato:** 1
- **Origem:** `finance` (Promo Finance V2)
- **Entrega:** kit de eventos do ecossistema (outbox + edge `eventos-despachante`, assinada com HMAC; receptor `eventos-inbox`). Mesmo envelope e mesma assinatura do `pagamento.solicitado`.

## Quando o evento nasce

Uma vez por **parcela** pedida pelo Supply (`pagamento.solicitado`), quando **todas** as condições são verdadeiras:

1. a transferência PIX do Asaas está `DONE` no banco do Finance **e** o retorno do Asaas (`GET /transfers/{id}`) também diz `DONE`;
2. o comprovante oficial foi baixado do Asaas (`transactionReceiptUrl`), conferido como PDF/PNG/JPEG e guardado no bucket privado `comprovantes-financeiro`;
3. a transferência paga a conta a pagar criada para a parcela (`pagamento_solicitado_parcelas`).

Nunca há evento para pagamento não confirmado pelo banco, nem sem o arquivo do comprovante. Transferência que não veio de um pedido do Supply não gera evento.

Quem dispara: `asaas-webhook` (`TRANSFER_DONE`) e `asaas-proxy` (`sincronizar_transferencia`). Se o Asaas ou o storage falhar, o webhook é reagendado (RetryableError) e o reenvio conclui; falha permanente (ex.: o link devolve HTML em vez de arquivo) vai para o DLQ do webhook.

## Envelope (corpo do POST)

```json
{
  "evento_id": "7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11",
  "tipo": "pagamento.efetuado",
  "versao": 1,
  "origem": "finance",
  "ocorrido_em": "2026-12-15T14:03:21.482913+00:00",
  "ids": {
    "supply_pedido_compra_id": "5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10",
    "supply_pagamento_id": "e3a6a0f0-61a4-4c3a-b1d1-7f6c2b9d0001",
    "finance_conta_pagar_id": "c1d2e3f4-0000-4000-8000-000000000001",
    "finance_transferencia_id": "9a8b7c6d-0000-4000-8000-000000000002"
  },
  "dados": {
    "idempotency_key": "pagamento.efetuado:5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10:2",
    "compra_numero": "OC-2026-0001",
    "parcela": 2,
    "total_parcelas": 3,
    "valor": 987.65,
    "valor_solicitado": 1000,
    "moeda": "BRL",
    "data_pagamento": "2026-12-15",
    "meio": "pix",
    "asaas_transfer_id": "tra_000000000001",
    "comprovante": {
      "bucket": "comprovantes-financeiro",
      "caminho": "<empresa_id>/pagamentos/<conta_pagar_id>/<transferencia_id>.pdf",
      "mime_type": "application/pdf",
      "tamanho_bytes": 48213,
      "sha256": "3f0c...64 caracteres hexadecimais minúsculos",
      "url_assinada": "https://<projeto>.supabase.co/storage/v1/object/sign/comprovantes-financeiro/...?token=...",
      "url_expira_em": "2026-12-22T14:03:21.000Z"
    }
  }
}
```

### Campos

| Campo                                    | Tipo               | Obrigatório | Significado                                                                                                                                                                     |
| ---------------------------------------- | ------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `evento_id`                              | uuid               | sim         | Id do evento. Idempotência do receptor: o mesmo `evento_id` nunca é processado duas vezes.                                                                                      |
| `tipo`                                   | texto              | sim         | Sempre `pagamento.efetuado`.                                                                                                                                                    |
| `versao`                                 | inteiro            | sim         | `1`. Mudança que quebra campo sobe a versão.                                                                                                                                    |
| `origem`                                 | texto              | sim         | `finance`.                                                                                                                                                                      |
| `ocorrido_em`                            | timestamp com fuso | sim         | Quando o Finance confirmou e registrou o comprovante.                                                                                                                           |
| `ids.supply_pedido_compra_id`            | uuid               | sim         | Pedido de compra do Supply (o mesmo do `pagamento.solicitado`).                                                                                                                 |
| `ids.supply_pagamento_id`                | uuid               | não         | Id do pagamento no Supply, quando ele o mandou no pedido (`pagamento_id` da parcela).                                                                                           |
| `ids.finance_conta_pagar_id`             | uuid               | sim         | Conta a pagar do Finance da parcela.                                                                                                                                            |
| `ids.finance_transferencia_id`           | uuid               | sim         | Transferência PIX do Finance que pagou.                                                                                                                                         |
| `dados.idempotency_key`                  | texto              | sim         | `pagamento.efetuado:<parcela_chave>`, onde `parcela_chave` é a chave de idempotência da parcela enviada pelo Supply (padrão `<pedido_compra_id>:<parcela>`). Única por parcela. |
| `dados.compra_numero`                    | texto              | não         | Número da OC, se o Supply mandou.                                                                                                                                               |
| `dados.parcela` / `dados.total_parcelas` | inteiros 1 a 12    | sim         | Parcela paga e total de parcelas da compra.                                                                                                                                     |
| `dados.valor`                            | número (2 casas)   | sim         | Valor **efetivamente transferido** (pode ser menor que o pedido quando houve crédito do fornecedor abatido).                                                                    |
| `dados.valor_solicitado`                 | número (2 casas)   | sim         | Valor que o Supply pediu para a parcela.                                                                                                                                        |
| `dados.moeda`                            | texto              | sim         | `BRL`.                                                                                                                                                                          |
| `dados.data_pagamento`                   | data `YYYY-MM-DD`  | sim         | Data efetiva do banco (Asaas `effectiveDate`); sem ela, a data da confirmação no fuso America/Sao_Paulo.                                                                        |
| `dados.meio`                             | texto              | sim         | `pix`.                                                                                                                                                                          |
| `dados.asaas_transfer_id`                | texto              | não         | Id da transferência no Asaas (rastreio).                                                                                                                                        |
| `dados.comprovante.bucket` / `caminho`   | texto              | sim         | Onde o arquivo mora no Finance (informativo; o acesso é pelo link assinado).                                                                                                    |
| `dados.comprovante.mime_type`            | texto              | sim         | `application/pdf`, `image/png` ou `image/jpeg` (conferido pelos bytes do arquivo, não pelo nome).                                                                               |
| `dados.comprovante.tamanho_bytes`        | inteiro            | sim         | Tamanho do arquivo (no máximo 10 MiB).                                                                                                                                          |
| `dados.comprovante.sha256`               | texto hex (64)     | sim         | SHA-256 do arquivo. O Supply deve conferir depois de baixar.                                                                                                                    |
| `dados.comprovante.url_assinada`         | url https          | sim         | Link assinado de leitura do arquivo no storage do Finance.                                                                                                                      |
| `dados.comprovante.url_expira_em`        | timestamp UTC      | sim         | Validade do link: 7 dias após a geração.                                                                                                                                        |

Campos ausentes (`null`) não são enviados (`jsonb_strip_nulls`): o receptor trata chave ausente como "não informado".

## Garantias e regras para o consumidor (Supply, RB-013)

- **Um evento por parcela.** Reprocessar o webhook, sincronizar de novo ou reenviar não gera segundo evento (`chave_unica` na outbox, `pagamento_efetuado_evento_id` na transferência). Se uma segunda transferência paga a mesma parcela (pagamento em dobro), **não** sai segundo evento: o Finance mantém o primeiro e o caso fica para decisão humana.
- **Entrega pelo menos uma vez.** O despachante reenvia até 8 vezes (espera 2, 4, 8, 16, 32, 64 e 64 minutos) enquanto a resposta não for 2xx. O Supply deve deduplicar por `evento_id` (e, por segurança, por `dados.idempotency_key`) e responder 2xx para repetido.
- **Assinatura.** `x-webhook-signature: sha256=<hmac>` e `x-timestamp`; HMAC-SHA256 sobre `<x-timestamp>.<corpo cru>` com o segredo do destino; janela de 5 minutos. O corpo é o envelope acima, exatamente como serializado.
- **Baixar o comprovante já.** O `url_assinada` vale 7 dias. O Supply deve baixar, conferir `sha256` e `tamanho_bytes` e guardar o arquivo (para enviá-lo ao fornecedor, regra B2: quem envia o comprovante ao fornecedor é o Supply, não o Finance). Link vencido: pedir reemissão ao Finance (ainda não existe endpoint, ver pendências do PR).
- **Dados do comprovante não são editáveis pelo Supply.** O arquivo oficial do Asaas é a prova; o primeiro arquivo guardado vale e não é trocado em reprocessamento.

## Configuração do destino (não faz parte da migration)

O Finance publica na outbox; a entrega só acontece com um destino ativo. Para o Supply de teste/produção, uma linha em `public.evento_destinos` (feita pelo dono da configuração, não hardcoded):

```sql
INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env)
VALUES ('supply.pagamentos', 'https://<projeto-supply>.supabase.co/functions/v1/eventos-inbox',
        ARRAY['pagamento.efetuado'], 'PROMO_EVENTOS_SUPPLY');
```

E o segredo `PROMO_EVENTOS_SUPPLY` (mesmo valor nos dois lados) nos secrets da edge `eventos-despachante` do Finance e da `eventos-inbox` do Supply. **Crie o destino antes do primeiro pagamento:** a entrega é enfileirada para os destinos ativos no momento em que o evento é publicado; evento publicado sem destino ativo fica só na outbox (registrado, mas sem entrega) e precisa ser reenfileirado à mão.

---

## Divergência conhecida com o registro central (reconferido em 2026-12-12)

Existem duas descrições do mesmo evento e elas **não** concordam:

| Fonte | `ids` | `dados.comprovante` |
| --- | --- | --- |
| Este documento e o payload **em produção** (Finance → Supply) | `ids.finance_conta_pagar_id` (uuid, obrigatório) | objeto `{bucket, caminho, mime_type, tamanho_bytes, sha256, url_assinada, url_expira_em}` |
| Registro central `promo-tarefas/contratos/eventos/pagamento.efetuado/v1.json` | `ids.finance_titulo_id` | string (a URL assinada) |

Medição feita contra o receptor real do Supply (`eventos-inbox`, `pagamentoEfetuado.ts`, RB-013, assinatura HMAC de verdade):

- payload que a produção publica hoje → `HTTP 200 {"ok":true,...}`;
- payload alinhado ao registro central → `HTTP 400 {"erro":"evento_invalido","campo":"finance_conta_pagar_id"}`.

Além do zod, `public.registrar_pagamento_efetuado` (Supply, migration `20261210200000`) grava `(p_ids->>'finance_conta_pagar_id')::uuid` numa coluna `not null` de `comprovantes_fornecedor`.

**Consequência:** o código do Finance está correto; **o registro central é o documento atrasado**. Enquanto ele não for corrigido em `promo-tarefas` (mudança de arquivo, sem deploy aqui), nenhuma alteração de payload no Finance deve ser aceita — ela quebraria a entrega do comprovante à OC. A tentativa de alinhar o Finance ao registro está registrada e arquivada na tag `arquivo/2026-12-12/pagamento-efetuado-contrato-v1` (PR #904, fechada sem merge).