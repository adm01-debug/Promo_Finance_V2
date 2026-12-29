# public.registro_operacional_eventos

> Timeline do registro_operacional: substitui o comentário/histórico que morava no Deal do Bitrix24.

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
| 1 | `id` | `bigint` | não | `nextval('registro_operacional_eventos_id_seq'::regclass)` |  |  |
| 2 | `registro_id` | `uuid` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `mensagem` | `text` | sim |  |  |  |
| 5 | `dados` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 6 | `autor_id` | `uuid` | sim |  |  |  |
| 7 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| registro_operacional_eventos_autor_id_fkey | FOREIGN KEY | `FOREIGN KEY (autor_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| registro_operacional_eventos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| registro_operacional_eventos_registro_id_fkey | FOREIGN KEY | `FOREIGN KEY (registro_id) REFERENCES registro_operacional(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| registro_operacional_eventos_autor_idx | btree | autor_id | não | sim |  | `CREATE INDEX registro_operacional_eventos_autor_idx ON public.registro_operacional_eventos USING btree (autor_id)` |
| registro_operacional_eventos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX registro_operacional_eventos_pkey ON public.registro_operacional_eventos USING btree (id)` |
| registro_operacional_eventos_registro_idx | btree | registro_id, criado_em | não | sim |  | `CREATE INDEX registro_operacional_eventos_registro_idx ON public.registro_operacional_eventos USING btree (registro_id, criado_em)` |


## Policies (RLS)

### `registro_operacional_eventos_membro`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM registro_operacional r   WHERE ((r.id = registro_operacional_eventos.registro_id) AND empresa_acessivel(r.empresa_id))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM registro_operacional r   WHERE ((r.id = registro_operacional_eventos.registro_id) AND empresa_acessivel(r.empresa_id))))` |

### `so_leitura_nao_apaga`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AS has_any_role)` |
| WITH CHECK |  |

### `so_leitura_nao_insere`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `( SELECT has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AS has_any_role)` |

### `so_leitura_nao_muda`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AS has_any_role)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| registro_operacional_evento_carimba | BEFORE | INSERT | ROW | enabled | public.registro_operacional_evento_carimba |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
