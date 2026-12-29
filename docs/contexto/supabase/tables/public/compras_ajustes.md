# public.compras_ajustes

> Quanto se deve na compra encerrada com menos peças ou com desconto de ocorrência. Escrita só pelo banco.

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
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `compra_numero` | `text` | sim |  |  |  |
| 4 | `valor_total` | `numeric` | não |  |  |  |
| 5 | `valor_faltante` | `numeric` | não | `0` |  |  |
| 6 | `valor_abatido` | `numeric` | não | `0` |  |  |
| 7 | `valor_a_pagar` | `numeric` | não |  |  |  |
| 8 | `valor_a_recuperar` | `numeric` | não | `0` |  |  |
| 9 | `valor_a_completar` | `numeric` | não | `0` |  |  |
| 10 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| compras_ajustes_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| compras_ajustes_pkey | PRIMARY KEY | `PRIMARY KEY (supply_pedido_compra_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| compras_ajustes_empresa | btree | empresa_id, atualizado_em | não | sim |  | `CREATE INDEX compras_ajustes_empresa ON public.compras_ajustes USING btree (empresa_id, atualizado_em DESC)` |
| compras_ajustes_pkey | btree | supply_pedido_compra_id | sim | sim |  | `CREATE UNIQUE INDEX compras_ajustes_pkey ON public.compras_ajustes USING btree (supply_pedido_compra_id)` |


## Policies (RLS)

### `compras_ajustes_ler`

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
