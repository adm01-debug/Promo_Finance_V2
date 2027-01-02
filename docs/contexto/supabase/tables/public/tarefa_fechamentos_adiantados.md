# public.tarefa_fechamentos_adiantados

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
| 1 | `regra_id` | `uuid` | não |  |  |  |
| 2 | `chave` | `text` | não |  |  |  |
| 3 | `evento_id` | `uuid` | não |  |  |  |
| 4 | `evento_tipo` | `text` | não |  |  |  |
| 5 | `ocorrido_em` | `timestamp with time zone` | não |  |  |  |
| 6 | `recebido_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefa_fechamentos_adiantados_pkey | PRIMARY KEY | `PRIMARY KEY (regra_id, chave)` |  |  | sim |
| tarefa_fechamentos_adiantados_regra_id_fkey | FOREIGN KEY | `FOREIGN KEY (regra_id) REFERENCES regras_tarefa(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| tarefa_fechamentos_adiantados_pkey | btree | regra_id, chave | sim | sim |  | `CREATE UNIQUE INDEX tarefa_fechamentos_adiantados_pkey ON public.tarefa_fechamentos_adiantados USING btree (regra_id, chave)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
