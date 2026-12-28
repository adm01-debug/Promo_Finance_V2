# private.singu_chaves_pix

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
| 1 | `singu_chave_pix_id` | `uuid` | não |  |  |  |
| 2 | `singu_empresa_id` | `uuid` | não |  |  |  |
| 3 | `tipo_chave` | `text` | não |  |  |  |
| 4 | `chave_pix` | `text` | não |  |  |  |
| 5 | `titular_documento` | `text` | sim |  |  |  |
| 6 | `video_validacao_ref` | `text` | sim |  |  |  |
| 7 | `cadastrada_por` | `uuid` | sim |  |  |  |
| 8 | `cadastrada_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `validada_por` | `uuid` | sim |  |  |  |
| 10 | `validada_em` | `timestamp with time zone` | sim |  |  |  |
| 11 | `bloqueada_em` | `timestamp with time zone` | sim |  |  |  |
| 12 | `motivo_bloqueio` | `text` | sim |  |  |  |
| 13 | `atualizada_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| singu_chaves_pix_pkey | PRIMARY KEY | `PRIMARY KEY (singu_chave_pix_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| singu_chaves_pix_empresa | btree | singu_empresa_id | não | sim |  | `CREATE INDEX singu_chaves_pix_empresa ON private.singu_chaves_pix USING btree (singu_empresa_id)` |
| singu_chaves_pix_pkey | btree | singu_chave_pix_id | sim | sim |  | `CREATE UNIQUE INDEX singu_chaves_pix_pkey ON private.singu_chaves_pix USING btree (singu_chave_pix_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

_nenhum_
