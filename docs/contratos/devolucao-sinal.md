# Cancelamento com sinal pago (Champions → Finance)

- **Regra do dono (15/12/2026, item 36):** devolve **tudo** o que o cliente pagou. Não desconta gasto e
  não vira crédito.
- **Hoje:** o Financeiro registra em **Devoluções de Sinal** (`/devolucoes-sinal`). O banco soma os
  recebimentos do pedido (`contas_receber.pedido_numero`), cria a conta a pagar do valor integral e
  guarda a trilha.

## Aviso automático: ainda não ligado

O Champions não publica `pedido.cancelado` e o tratador de entrada do Finance é o do kit de eventos.
Para ligar, faltam três acertos no contrato `pedido.cancelado@1`:

1. O contrato é **por item** (`champions_item_id` obrigatório). A devolução integral só vale quando o
   **pedido inteiro** é cancelado: o evento precisa dizer isso.
2. `destino_do_sinal` aceita `retido`, `credito_cliente` e `abater_em_outro_pedido`. Pela regra do dono,
   em cancelamento só vale `devolver`.
3. O evento precisa trazer o `numero` do pedido, igual ao que vai em `pedido_numero` na venda.

O aviso deve abrir uma tarefa para o Financeiro, que confirma o registro. Nunca paga sozinho.
