# public.pagamentos_desfeitos

> Pedido de desfazer um pagamento manual, com quem pediu e quem decidiu. Só as funções gravam.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `movimentacao_id` | `uuid` | não |  |  |  |
| 3 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 4 | `empresa_id` | `uuid` | não |  |  |  |
| 5 | `valor` | `numeric` | não |  |  |  |
| 6 | `motivo` | `text` | não |  |  |  |
| 7 | `status` | `text` | não | `'pendente'::text` |  |  |
| 8 | `pedido_por` | `uuid` | não |  |  |  |
| 9 | `pedido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `decidido_por` | `uuid` | sim |  |  |  |
| 11 | `decidido_em` | `timestamp with time zone` | sim |  |  |  |
| 12 | `motivo_decisao` | `text` | sim |  |  |  |
| 13 | `estorno_id` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pagamentos_desfeitos_check | CHECK | `CHECK ((status = 'pendente'::text) = (decidido_em IS NULL))` |  |  | sim |
| pagamentos_desfeitos_check1 | CHECK | `CHECK ((status = 'confirmado'::text) = (estorno_id IS NOT NULL))` |  |  | sim |
| pagamentos_desfeitos_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| pagamentos_desfeitos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| pagamentos_desfeitos_estorno_id_fkey | FOREIGN KEY | `FOREIGN KEY (estorno_id) REFERENCES movimentacoes(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| pagamentos_desfeitos_motivo_check | CHECK | `CHECK (length(btrim(motivo)) >= 5)` |  |  | sim |
| pagamentos_desfeitos_movimentacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (movimentacao_id) REFERENCES movimentacoes(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| pagamentos_desfeitos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pagamentos_desfeitos_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'confirmado'::text, 'recusado'::text, 'cancelado'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pagamentos_desfeitos_conta | btree | conta_pagar_id | não | sim |  | `CREATE INDEX pagamentos_desfeitos_conta ON public.pagamentos_desfeitos USING btree (conta_pagar_id)` |
| pagamentos_desfeitos_empresa | btree | empresa_id, status, pedido_em | não | sim |  | `CREATE INDEX pagamentos_desfeitos_empresa ON public.pagamentos_desfeitos USING btree (empresa_id, status, pedido_em DESC)` |
| pagamentos_desfeitos_estorno | btree | estorno_id | não | sim |  | `CREATE INDEX pagamentos_desfeitos_estorno ON public.pagamentos_desfeitos USING btree (estorno_id)` |
| pagamentos_desfeitos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pagamentos_desfeitos_pkey ON public.pagamentos_desfeitos USING btree (id)` |
| pagamentos_desfeitos_um_por_pagamento | btree | movimentacao_id | sim | sim | `(status = ANY (ARRAY['pendente'::text, 'confirmado'::text]))` | `CREATE UNIQUE INDEX pagamentos_desfeitos_um_por_pagamento ON public.pagamentos_desfeitos USING btree (movimentacao_id) WHERE (status = ANY (ARRAY['pendente'::text, 'confirmado'::text]))` |


## Policies (RLS)

### `pagamentos_desfeitos_ler`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role]) AND empresa_acessivel(empresa_id))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
