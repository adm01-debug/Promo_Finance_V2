# public.ausencias_alcada

> Ausência de quem tem papel na alçada, com quem registrou. As férias vêm do Departamento Pessoal (tarefa_ferias).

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
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `inicio` | `date` | não |  |  |  |
| 4 | `fim` | `date` | não |  |  |  |
| 5 | `motivo` | `text` | sim |  |  |  |
| 6 | `marcada_em` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `registrada_por` | `uuid` | sim |  |  |  |
| 8 | `encerrada_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `encerrada_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ausencias_alcada_check | CHECK | `CHECK (fim >= inicio)` |  |  | sim |
| ausencias_alcada_encerrada_por_fkey | FOREIGN KEY | `FOREIGN KEY (encerrada_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| ausencias_alcada_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ausencias_alcada_registrada_por_fkey | FOREIGN KEY | `FOREIGN KEY (registrada_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| ausencias_alcada_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ausencias_alcada_encerrada_por | btree | encerrada_por | não | sim |  | `CREATE INDEX ausencias_alcada_encerrada_por ON public.ausencias_alcada USING btree (encerrada_por)` |
| ausencias_alcada_pessoa | btree | user_id, inicio, fim | não | sim |  | `CREATE INDEX ausencias_alcada_pessoa ON public.ausencias_alcada USING btree (user_id, inicio, fim)` |
| ausencias_alcada_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ausencias_alcada_pkey ON public.ausencias_alcada USING btree (id)` |
| ausencias_alcada_registrada_por | btree | registrada_por | não | sim |  | `CREATE INDEX ausencias_alcada_registrada_por ON public.ausencias_alcada USING btree (registrada_por)` |


## Policies (RLS)

### `ausencias_alcada_ler`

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
