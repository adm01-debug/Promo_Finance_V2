# public.acesso_usuario

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `colaborador_id` | `uuid` | não |  |  |  |
| 2 | `auth_user_id` | `uuid` | sim |  |  |  |
| 3 | `email` | `text` | não |  |  |  |
| 4 | `ativo` | `boolean` | não | `true` |  |  |
| 5 | `valido_ate` | `timestamp with time zone` | sim |  |  |  |
| 6 | `departamento_id` | `text` | sim |  |  |  |
| 7 | `chefe_id` | `uuid` | sim |  |  |  |
| 8 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `cargo_id` | `text` | sim |  |  |  |
| 10 | `situacao` | `text` | sim |  |  |  |
| 11 | `dp_atualizado_em` | `timestamp with time zone` | sim |  |  |  |
| 12 | `user_id` | `uuid` | sim |  |  |  |
| 13 | `dp_colaborador_id` | `uuid` | sim |  |  |  |
| 14 | `time_id` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| acesso_usuario_auth_user_id_key | UNIQUE | `UNIQUE (auth_user_id)` |  |  | sim |
| acesso_usuario_chefe_fk | FOREIGN KEY | `FOREIGN KEY (chefe_id) REFERENCES acesso_usuario(colaborador_id) NOT VALID` | NO ACTION | NO ACTION | não |
| acesso_usuario_pkey | PRIMARY KEY | `PRIMARY KEY (colaborador_id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.acesso_usuario | acesso_usuario_chefe_fk | chefe_id | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| acesso_usuario_auth_user_id_key | btree | auth_user_id | sim | sim |  | `CREATE UNIQUE INDEX acesso_usuario_auth_user_id_key ON public.acesso_usuario USING btree (auth_user_id)` |
| acesso_usuario_auth_user_id_uidx | btree | auth_user_id | sim | sim | `(auth_user_id IS NOT NULL)` | `CREATE UNIQUE INDEX acesso_usuario_auth_user_id_uidx ON public.acesso_usuario USING btree (auth_user_id) WHERE (auth_user_id IS NOT NULL)` |
| acesso_usuario_chefe_idx | btree | chefe_id | não | sim |  | `CREATE INDEX acesso_usuario_chefe_idx ON public.acesso_usuario USING btree (chefe_id)` |
| acesso_usuario_colaborador_uidx | btree | colaborador_id | sim | sim | `(colaborador_id IS NOT NULL)` | `CREATE UNIQUE INDEX acesso_usuario_colaborador_uidx ON public.acesso_usuario USING btree (colaborador_id) WHERE (colaborador_id IS NOT NULL)` |
| acesso_usuario_conta_uidx | btree |  | sim | sim | `(COALESCE(user_id, auth_user_id) IS NOT NULL)` | `CREATE UNIQUE INDEX acesso_usuario_conta_uidx ON public.acesso_usuario USING btree (COALESCE(user_id, auth_user_id)) WHERE (COALESCE(user_id, auth_user_id) IS NOT NULL)` |
| acesso_usuario_departamento_idx | btree | departamento_id | não | sim |  | `CREATE INDEX acesso_usuario_departamento_idx ON public.acesso_usuario USING btree (departamento_id)` |
| acesso_usuario_dp_idx | btree | dp_colaborador_id | não | sim |  | `CREATE INDEX acesso_usuario_dp_idx ON public.acesso_usuario USING btree (dp_colaborador_id)` |
| acesso_usuario_dp_uidx | btree | dp_colaborador_id | sim | sim | `(dp_colaborador_id IS NOT NULL)` | `CREATE UNIQUE INDEX acesso_usuario_dp_uidx ON public.acesso_usuario USING btree (dp_colaborador_id) WHERE (dp_colaborador_id IS NOT NULL)` |
| acesso_usuario_pkey | btree | colaborador_id | sim | sim |  | `CREATE UNIQUE INDEX acesso_usuario_pkey ON public.acesso_usuario USING btree (colaborador_id)` |
| acesso_usuario_time_idx | btree | time_id | não | sim |  | `CREATE INDEX acesso_usuario_time_idx ON public.acesso_usuario USING btree (time_id)` |
| acesso_usuario_user_id_uidx | btree | user_id | sim | sim | `(user_id IS NOT NULL)` | `CREATE UNIQUE INDEX acesso_usuario_user_id_uidx ON public.acesso_usuario USING btree (user_id) WHERE (user_id IS NOT NULL)` |


## Policies (RLS)

### `acesso_usuario_atualizar_proprio`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR (auth_user_id = auth.uid()))` |
| WITH CHECK | `((user_id = auth.uid()) OR (auth_user_id = auth.uid()))` |

### `acesso_usuario_ler_proprio`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR (auth_user_id = auth.uid()))` |
| WITH CHECK |  |

### `acesso_usuario_ler_time`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((time_id IS NOT NULL) AND (time_id = ( SELECT x.time_id    FROM acesso_usuario x   WHERE ((x.user_id = auth.uid()) OR (x.auth_user_id = auth.uid()))  LIMIT 1)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| email | authenticated | UPDATE |
