# private.contas_dispensadas_depois

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 2 | `categoria_id` | `uuid` | não |  |  |  |
| 3 | `trocada_por` | `uuid` | sim |  |  |  |
| 4 | `trocada_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| contas_dispensadas_depois_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| contas_dispensadas_depois_pkey | PRIMARY KEY | `PRIMARY KEY (conta_pagar_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| contas_dispensadas_depois_pkey | btree | conta_pagar_id | sim | sim |  | `CREATE UNIQUE INDEX contas_dispensadas_depois_pkey ON private.contas_dispensadas_depois USING btree (conta_pagar_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

_nenhum_
