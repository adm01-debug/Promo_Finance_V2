# public.nota_fiscal_pedidos

> Amarra a NF ao pedido do Champions. O contrato nf.autorizada@1 leva champions_pedido_id e remessa_id daqui; sem o vinculo a tarefa de faturar daquela remessa nao fecha sozinha.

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
| 2 | `nota_fiscal_id` | `uuid` | não |  |  |  |
| 3 | `champions_pedido_id` | `text` | não |  |  |  |
| 4 | `remessa_id` | `text` | sim |  |  |  |
| 5 | `pedido_numero` | `text` | sim |  |  |  |
| 6 | `despacho_limite` | `date` | sim |  |  |  |
| 7 | `evento_id` | `uuid` | sim |  |  | Evento nf.autorizada ja publicado para ESTE vinculo. A chave unica e o pedido: duas NFs (ou dois pedidos na mesma chave) nao se bloqueiam. |
| 8 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| nota_fiscal_pedidos_nota_fiscal_id_fkey | FOREIGN KEY | `FOREIGN KEY (nota_fiscal_id) REFERENCES notas_fiscais(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| nota_fiscal_pedidos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| nota_fiscal_pedidos_unico | UNIQUE | `UNIQUE (nota_fiscal_id, champions_pedido_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| nota_fiscal_pedidos_pedido_idx | btree | champions_pedido_id | não | sim |  | `CREATE INDEX nota_fiscal_pedidos_pedido_idx ON public.nota_fiscal_pedidos USING btree (champions_pedido_id)` |
| nota_fiscal_pedidos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX nota_fiscal_pedidos_pkey ON public.nota_fiscal_pedidos USING btree (id)` |
| nota_fiscal_pedidos_unico | btree | nota_fiscal_id, champions_pedido_id | sim | sim |  | `CREATE UNIQUE INDEX nota_fiscal_pedidos_unico ON public.nota_fiscal_pedidos USING btree (nota_fiscal_id, champions_pedido_id)` |


## Policies (RLS)

### `nota_fiscal_pedidos_da_empresa`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM notas_fiscais n   WHERE ((n.id = nota_fiscal_pedidos.nota_fiscal_id) AND empresa_acessivel(n.empresa_id))))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| nota_fiscal_pedidos_publica_para_nf_autorizada | AFTER | INSERT OR UPDATE | ROW | enabled | public.nota_fiscal_pedidos_publica_para_nf_autorizada |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
