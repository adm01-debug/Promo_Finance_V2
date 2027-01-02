# public.acesso_login_config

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
| 1 | `unica` | `boolean` | não | `true` |  |  |
| 2 | `automatico` | `boolean` | não | `false` |  |  |
| 3 | `dominios` | `text[]` | não | `'{}'::text[]` |  |  |
| 4 | `cadastro_fechado_visto_por` | `text` | sim |  |  |  |
| 5 | `mudou_em` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `mudou_por` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| acesso_login_config_pkey | PRIMARY KEY | `PRIMARY KEY (unica)` |  |  | sim |
| acesso_login_config_trava | CHECK | `CHECK (NOT automatico OR cardinality(dominios) > 0 AND btrim(COALESCE(cadastro_fechado_visto_por, ''::text)) <> ''::text)` |  |  | sim |
| acesso_login_config_unica_check | CHECK | `CHECK (unica)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| acesso_login_config_pkey | btree | unica | sim | sim |  | `CREATE UNIQUE INDEX acesso_login_config_pkey ON public.acesso_login_config USING btree (unica)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
