# public.papeis_alcada_pagamento

> Quem aprova pagamento a fornecedor, por papel: analista_financeiro (até private.alcada_limite_analista()) e diretora_financeira (qualquer valor).

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `papel` | `text` | não |  |  |  |
| 4 | `ativo` | `boolean` | não | `true` |  |  |
| 5 | `atribuido_por` | `uuid` | sim | `auth.uid()` |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| papeis_alcada_pagamento_papel_check | CHECK | `CHECK (papel = ANY (ARRAY['analista_financeiro'::text, 'diretora_financeira'::text, 'socio'::text, 'substituto_diretora'::text, 'substituto_reserva'::text]))` |  |  | sim |
| papeis_alcada_pagamento_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| papeis_alcada_pagamento_unico | UNIQUE | `UNIQUE (user_id, papel)` |  |  | sim |
| papeis_alcada_pagamento_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| papeis_alcada_pagamento_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX papeis_alcada_pagamento_pkey ON public.papeis_alcada_pagamento USING btree (id)` |
| papeis_alcada_pagamento_unico | btree | user_id, papel | sim | sim |  | `CREATE UNIQUE INDEX papeis_alcada_pagamento_unico ON public.papeis_alcada_pagamento USING btree (user_id, papel)` |


## Policies (RLS)

### `papeis_alcada_pagamento_admin_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |

### `papeis_alcada_pagamento_admin_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |

### `papeis_alcada_pagamento_admin_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |

### `papeis_alcada_pagamento_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = ( SELECT auth.uid() AS uid)) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_papel_alcada_vincula_empresas | AFTER | INSERT OR UPDATE | ROW | enabled | private.papel_alcada_vincula_empresas |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
