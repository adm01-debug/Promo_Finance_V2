# Conta Asaas por empresa

Cada empresa do grupo cobra e paga pela própria conta Asaas. A chave fica só no servidor, como segredo da função.

## Como configurar

| Segredo | Valor |
|---|---|
| `ASAAS_API_KEY_<ID_DA_EMPRESA>` | chave da conta daquela empresa. O id é o de `empresas.id`, em maiúsculas, com `_` no lugar de `-` |
| `ASAAS_EMPRESA_ID` | id da empresa dona da chave antiga, `ASAAS_API_KEY`. Só enquanto essa chave existir |

Empresa sem conta configurada é recusada com `409` e `motivo: "empresa_sem_conta_asaas"`. Nada é enviado ao Asaas.
Empresa desligada no cadastro também é recusada, com `motivo: "empresa_inativa"`, mesmo com a chave guardada. O aviso de pagamento que chega do Asaas continua sendo registrado.

## O que muda em cada ação

- Cobrança, assinatura, link, PIX, estorno, segunda via, extrato, saldo e listas usam a conta da empresa do pedido.
- Cliente de uma empresa com cobrança por outra: recusado com `422`.
- Saldo e cancelamento de assinatura recebem `empresa_id`. Quem acessa uma empresa só pode omitir.
- A fila de sincronização e o webhook usam a conta da empresa do pagamento.

## Webhook

Cada conta Asaas aponta para o mesmo endereço, com o mesmo `ASAAS_WEBHOOK_TOKEN`.
