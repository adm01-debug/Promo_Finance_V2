# public.acesso_login_pedidos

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
| 1 | `conta` | `uuid` | não |  |  |  |
| 2 | `recado` | `text` | sim |  |  |  |
| 3 | `pedido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 4 | `atendido_em` | `timestamp with time zone` | sim |  |  |  |
| 5 | `atendido_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| acesso_login_pedidos_pkey | PRIMARY KEY | `PRIMARY KEY (conta)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| acesso_login_pedidos_pkey | btree | conta | sim | sim |  | `CREATE UNIQUE INDEX acesso_login_pedidos_pkey ON public.acesso_login_pedidos USING btree (conta)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
