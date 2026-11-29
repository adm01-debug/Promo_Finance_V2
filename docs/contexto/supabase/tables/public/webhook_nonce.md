# public.webhook_nonce

> E-168: nonces de webhook para anti-replay. Retencao sugerida: 24h.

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
| 1 | `source` | `text` | não |  |  |  |
| 2 | `nonce` | `text` | não |  |  |  |
| 3 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| webhook_nonce_pkey | PRIMARY KEY | `PRIMARY KEY (source, nonce)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ix_webhook_nonce_created_at | btree | created_at | não | sim |  | `CREATE INDEX ix_webhook_nonce_created_at ON public.webhook_nonce USING btree (created_at)` |
| webhook_nonce_pkey | btree | source, nonce | sim | sim |  | `CREATE UNIQUE INDEX webhook_nonce_pkey ON public.webhook_nonce USING btree (source, nonce)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
