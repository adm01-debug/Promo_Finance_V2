# public.vendas_recebidas

> Vendas entregues pelo Promo Champions (receber-venda) e o titulo gerado em contas_receber.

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
| 2 | `correlation_key` | `text` | não |  |  |  |
| 3 | `pedido_id` | `text` | sim |  |  |  |
| 4 | `pedido_numero` | `text` | sim |  |  |  |
| 5 | `conta_receber_id` | `uuid` | sim |  |  |  |
| 6 | `payload` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| vendas_recebidas_conta_receber_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_receber_id) REFERENCES contas_receber(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| vendas_recebidas_correlation_key_key | UNIQUE | `UNIQUE (correlation_key)` |  |  | sim |
| vendas_recebidas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_vendas_recebidas_conta_receber | btree | conta_receber_id | não | sim |  | `CREATE INDEX idx_vendas_recebidas_conta_receber ON public.vendas_recebidas USING btree (conta_receber_id)` |
| idx_vendas_recebidas_pedido | btree | pedido_id | não | sim |  | `CREATE INDEX idx_vendas_recebidas_pedido ON public.vendas_recebidas USING btree (pedido_id)` |
| vendas_recebidas_correlation_key_key | btree | correlation_key | sim | sim |  | `CREATE UNIQUE INDEX vendas_recebidas_correlation_key_key ON public.vendas_recebidas USING btree (correlation_key)` |
| vendas_recebidas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX vendas_recebidas_pkey ON public.vendas_recebidas USING btree (id)` |


## Policies (RLS)

### `Financeiro le vendas recebidas`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'financeiro'::app_role)) AND (EXISTS ( SELECT 1    FROM contas_receber cr   WHERE ((cr.id = vendas_recebidas.conta_receber_id) AND ((cr.empresa_id IS NULL) OR empresa_acessivel(cr.empresa_id))))))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
