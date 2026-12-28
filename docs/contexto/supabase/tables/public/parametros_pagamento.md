# public.parametros_pagamento

> Limites e prazos das regras de pagamento. Só cresce: vale a linha mais nova de cada chave.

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
| 1 | `id` | `bigint` | não |  | a |  |
| 2 | `chave` | `text` | não |  |  |  |
| 3 | `valor` | `numeric` | não |  |  |  |
| 4 | `motivo` | `text` | não |  |  |  |
| 5 | `definido_por` | `uuid` | sim |  |  |  |
| 6 | `definido_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| parametros_pagamento_definido_por_fkey | FOREIGN KEY | `FOREIGN KEY (definido_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| parametros_pagamento_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| parametros_pagamento_chave | btree | chave, id | não | sim |  | `CREATE INDEX parametros_pagamento_chave ON public.parametros_pagamento USING btree (chave, id DESC)` |
| parametros_pagamento_definido_por | btree | definido_por | não | sim |  | `CREATE INDEX parametros_pagamento_definido_por ON public.parametros_pagamento USING btree (definido_por)` |
| parametros_pagamento_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX parametros_pagamento_pkey ON public.parametros_pagamento USING btree (id)` |


## Policies (RLS)

### `parametros_pagamento_ler`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role])` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
