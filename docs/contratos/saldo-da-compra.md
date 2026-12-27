# Contrato do saldo da compra (Supply e Estoki para Finance)

- **Consumidor:** Promo Finance V2
- **Versão:** 1 (proposta de 27/12/2026)
- **Entrega:** kit de eventos do ecossistema, mesmo envelope e assinatura do `pagamento.solicitado`

## Regra

O Finance só libera a parcela do saldo quando a compra está completa:

1. a soma das peças dos avisos cobre a quantidade comprada: as aprovadas, no `triagem.ok`; as recebidas, no `recebimento.conferido`;
2. no recebimento, o último aviso não tem divergência (`com_divergencia = false`);
3. na triagem, nenhum lote soma mais peças aprovadas do que recebeu.

Triagem "parcial" não segura quando as aprovadas cobrem a compra: "liberada" é o que segue para a personalização.

Compra que fecha com menos peças é encerrada por Compras, no Supply. O Finance paga as peças aceitas e mostra a diferença à Diretora Financeira. Sem isso, a parcela fica retida, com o motivo.

Vale para os gatilhos `triagem_aprovada` e `recebimento_conferido`. A entrada não muda. `coleta_liberada` não conta peças, mas espera enquanto houver ocorrência aberta (item 5).

## 1. `pagamento.solicitado`: campo novo

| Campo                           | Tipo               | Obrigatório                | Significado                                          |
| ------------------------------- | ------------------ | -------------------------- | ---------------------------------------------------- |
| `dados.compra.quantidade_total` | número maior que 0 | sim, para compra com saldo | total de peças da compra, na mesma unidade do Estoki |

O contrato atual já aceita campo a mais em `compra`: não precisa de versão nova.

## 2. `compra.encerrada`: evento novo

Dono: Supply. Nasce quando Compras encerra a compra com menos peças. Um por compra. Precisa entrar no kit antes do primeiro envio.

```json
{
  "tipo": "compra.encerrada",
  "versao": 1,
  "origem": "supply",
  "ids": { "supply_pedido_compra_id": "5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10" },
  "dados": {
    "quantidade_total": 100,
    "quantidade_final": 98,
    "motivo": "Fornecedor sem estoque para repor",
    "preco_unitario": 10,
    "compra_numero": "OC-2026-0001"
  }
}
```

| Campo              | Obrigatório                         | Significado                                                                                                    |
| ------------------ | ----------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `quantidade_total` | sim                                 | peças compradas                                                                                                |
| `quantidade_final` | sim                                 | peças aceitas, de 0 até o total                                                                                |
| `motivo`           | sim                                 | por que fechou com menos                                                                                       |
| `preco_unitario`   | se todas as peças têm o mesmo preço | preço de uma peça                                                                                              |
| `itens`            | se há preços diferentes             | lista com `quantidade_comprada`, `quantidade_aceita` e `preco_unitario`; as somas fecham com o total e o final |
| `compra_numero`    | não                                 | número da compra                                                                                               |

Sem preço nenhum, o Finance usa o total da compra dividido pela quantidade.

### O que o Finance faz

- **A pagar** = total da compra menos o preço das peças que faltaram. Sem frete nem desconto, é o preço unitário vezes as aceitas.
- O ajuste sai das parcelas ainda não pagas, inclusive a entrada. Parcela que fica em zero é cancelada.
- Conta paga em parte baixa até o que já saiu dela. PIX a caminho conta como dinheiro que saiu.
- O que já saiu além das peças aceitas fica em `valor_a_recuperar`, e o Financeiro é avisado. Se o PIX falha ou o pagamento é desfeito, a conta é refeita.
- Nenhum pagamento passa do devido, por nenhum caminho: PIX, manual, em lote ou depois de desfeito. Lançar no caixa um PIX que o banco já confirmou continua permitido.
- O saldo só é liberado quando chegam avisos que somam a quantidade final.
- A ordem dos eventos não importa.

### O que é recusado, com erro visível

- origem diferente do Supply;
- sem motivo, ou quantidade final maior que a comprada;
- itens que não fecham com as quantidades;
- segundo encerramento da mesma compra com outros números.

## 3. O que já existe e passa a contar

| Evento                  | Campo usado                                                                                      | Mesmo aviso reenviado                               |
| ----------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| `triagem.ok`            | `quantidade_aprovada`, `quantidade_recebida`, `estoki_lote_id`, `triagem_origem_id`, `liberacao` | reconhecido por `estoki_triagem_id`, ou lote e hora |
| `recebimento.conferido` | `com_divergencia`, `quantidade_recebida`                                                         | reconhecido por `estoki_recebimento_id`             |

`quantidade_recebida` é opcional no contrato atual do Estoki. Sem ela, o recebimento conta como zero peças e o saldo fica retido.

Parcela liberada que volta a esperar perde a aprovação já dada: quem aprova confere de novo.

## 4. Motivos de retenção

Ficam em `pagamento_solicitado_parcelas.pendencias`:

| Código                               | O que falta                                                                                                                              |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `triagem_parcial`                    | a última triagem não é total, e as aprovadas ainda não cobrem a compra                                                                   |
| `triagem_repetida`                   | um lote soma mais peças aprovadas do que recebeu: foi triado duas vezes                                                                  |
| `recebimento_com_divergencia`        | o último recebimento tem divergência                                                                                                     |
| `quantidade_da_compra_nao_informada` | o Supply não mandou `quantidade_total`                                                                                                   |
| `compra_incompleta`                  | as peças ainda não cobrem a compra                                                                                                       |
| `encerramento_com_outra_quantidade`  | o encerramento chegou antes do pedido de pagamento e fala de outra quantidade; o valor não muda até o Supply mandar o encerramento certo |
| `ocorrencia_aberta`                  | há ocorrência aberta na compra                                                                                                           |
| `ocorrencia_sem_valor`               | resolvida com desconto, sem o valor                                                                                                      |
| `aguarda_encerramento`               | houve devolução: falta `compra.encerrada` com a quantidade aceita                                                                        |

## 5. Ocorrência da compra

`ocorrencia.aberta` vem do Estoki e `ocorrencia.resolvida`, do Supply, com o mesmo `dados.ocorrencia_id`. Entre os dois, o saldo e a parcela da coleta esperam, mesmo com todas as peças aprovadas. A entrada não muda.

- **Aberta** é a que tem o último aviso de abertura mais novo que o de resolução. A ordem de chegada não importa. Sem a quantidade, ou com zero, segura do mesmo jeito, e o Financeiro é avisado.
- **Mais de uma na mesma compra:** só solta quando não restar nenhuma.
- **Desconto (`valor_abatimento`), em qualquer desfecho:** sai das parcelas ainda não pagas, da última para a primeira. O que não couber vira valor a recuperar. Vale só o da resolução mais nova (`resolvida_em`) de cada ocorrência, no lugar do anterior; ocorrências diferentes somam. Se o desconto diminui, ou a resolução nova vem sem valor, a parcela ainda não paga volta a subir, até o valor que tinha, e pede nova aprovação. Se ela já foi paga, a diferença fica em `valor_a_completar`, e o Financeiro é avisado.
- **`abatimento` ou `conserto_cobrado` sem valor:** o saldo espera, e o Financeiro é avisado.
- **`devolucao` sem valor:** espera a `compra.encerrada`, que traz a quantidade sem as peças devolvidas.
- **Resolver não aprova peça:** a soma das peças continua valendo. Peça com defeito aceita com desconto só conta quando o Estoque a aprova numa nova triagem.
- **`reposicao` sem valor:** solta direto.
- **Coleta com ocorrência aberta:** Compras pode soltar com `compra.coleta_autorizada` mais nova que a abertura, com `dados.apesar_da_ocorrencia = true` e `dados.motivo_codigo`. Ocorrência nova depois disso segura de novo.
- **Recusada, com erro visível:** resolução sem `resolvida_em` válida, com desfecho desconhecido ou desconto inválido. Recusada não solta. Abertura que falhou ao ser processada segura mesmo assim.
- **Compra já paga:** nada é estornado; o Financeiro é avisado.

## O pedido muda no Supply depois de enviado

Pedido registrado não muda por reenvio. Reenvio idêntico é aceito e não faz nada. Com outro valor, outra quantidade ou outra parcela, é recusado, com erro no painel de integrações. Quem compra resolve de um destes jeitos: encerra a compra com a quantidade aceita (`compra.encerrada`) ou cancela e refaz o pedido de pagamento. Pedido que não informou a quantidade pode recebê-la depois.

`compra.encerrada` com quantidade final zero não deixa nada a pagar, nem o frete. Com parte aceita, o frete vai inteiro. Preço maior que o do pedido registrado é recusado.
