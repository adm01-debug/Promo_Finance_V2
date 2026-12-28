# public.compras_encerradas

> Compra encerrada pelo Supply com menos peças: o que se paga, a diferença e o que já saiu a mais. Só o servidor grava.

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
| 1 | `supply_pedido_compra_id` | `uuid` | não |  |  |  |
| 2 | `evento_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | sim |  |  |  |
| 4 | `compra_numero` | `text` | sim |  |  |  |
| 5 | `quantidade_total` | `numeric` | não |  |  |  |
| 6 | `quantidade_final` | `numeric` | não |  |  |  |
| 7 | `motivo` | `text` | não |  |  |  |
| 8 | `valor_faltante` | `numeric` | sim |  |  |  |
| 9 | `valor_total` | `numeric` | sim |  |  |  |
| 10 | `valor_a_pagar` | `numeric` | sim |  |  |  |
| 11 | `valor_a_recuperar` | `numeric` | não | `0` |  | Já pago ou abatido além das peças aceitas: a cobrar do fornecedor. |
| 12 | `encerrada_em` | `timestamp with time zone` | não |  |  |  |
| 13 | `aplicada_em` | `timestamp with time zone` | sim |  |  |  |
| 14 | `recebida_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| compras_encerradas_check | CHECK | `CHECK (quantidade_final >= 0::numeric AND quantidade_final <= quantidade_total)` |  |  | sim |
| compras_encerradas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| compras_encerradas_motivo_check | CHECK | `CHECK (btrim(motivo) <> ''::text)` |  |  | sim |
| compras_encerradas_pkey | PRIMARY KEY | `PRIMARY KEY (supply_pedido_compra_id)` |  |  | sim |
| compras_encerradas_quantidade_total_check | CHECK | `CHECK (quantidade_total > 0::numeric)` |  |  | sim |
| compras_encerradas_valor_faltante_check | CHECK | `CHECK (valor_faltante >= 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| compras_encerradas_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX compras_encerradas_empresa ON public.compras_encerradas USING btree (empresa_id)` |
| compras_encerradas_pkey | btree | supply_pedido_compra_id | sim | sim |  | `CREATE UNIQUE INDEX compras_encerradas_pkey ON public.compras_encerradas USING btree (supply_pedido_compra_id)` |


## Policies (RLS)

### `compras_encerradas_ler`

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
