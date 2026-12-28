# private.fornecedor_chaves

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
| 1 | `chave` | `text` | não |  |  |  |
| 2 | `fornecedor_id` | `uuid` | não |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedor_chaves_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| fornecedor_chaves_pkey | PRIMARY KEY | `PRIMARY KEY (chave, fornecedor_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedor_chaves_fornecedor | btree | fornecedor_id | não | sim |  | `CREATE INDEX fornecedor_chaves_fornecedor ON private.fornecedor_chaves USING btree (fornecedor_id)` |
| fornecedor_chaves_pkey | btree | chave, fornecedor_id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_chaves_pkey ON private.fornecedor_chaves USING btree (chave, fornecedor_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

_nenhum_
