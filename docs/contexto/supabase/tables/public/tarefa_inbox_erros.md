# public.tarefa_inbox_erros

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
| 1 | `evento_id` | `uuid` | não |  |  |  |
| 2 | `efeito` | `text` | não |  |  |  |
| 3 | `erro` | `text` | não |  |  |  |
| 4 | `tentativas` | `integer` | não | `1` |  |  |
| 5 | `primeiro_em` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `proxima_em` | `timestamp with time zone` | não |  |  |  |
| 7 | `resolvido_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefa_inbox_erros_evento_id_fkey | FOREIGN KEY | `FOREIGN KEY (evento_id) REFERENCES tarefa_inbox(evento_id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| tarefa_inbox_erros_pkey | PRIMARY KEY | `PRIMARY KEY (evento_id, efeito)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| tarefa_inbox_erros_abertos_idx | btree | proxima_em | não | sim | `(resolvido_em IS NULL)` | `CREATE INDEX tarefa_inbox_erros_abertos_idx ON public.tarefa_inbox_erros USING btree (proxima_em) WHERE (resolvido_em IS NULL)` |
| tarefa_inbox_erros_pkey | btree | evento_id, efeito | sim | sim |  | `CREATE UNIQUE INDEX tarefa_inbox_erros_pkey ON public.tarefa_inbox_erros USING btree (evento_id, efeito)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
