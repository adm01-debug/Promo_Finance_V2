# public.espelho_cargos

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `source` | `text` | não | `'dp.cargos'::text` |  |  |
| 4 | `source_id` | `uuid` | não |  |  |  |
| 5 | `nome` | `text` | não |  |  |  |
| 6 | `departamento` | `text` | sim |  |  |  |
| 7 | `cbo` | `text` | sim |  |  |  |
| 8 | `salario_base` | `numeric(14,2)` | sim |  |  |  |
| 9 | `ativo` | `boolean` | não | `true` |  |  |
| 10 | `dados_fonte` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 11 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_cargos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| espelho_cargos_empresa_id_source_source_id_key | UNIQUE | `UNIQUE (empresa_id, source, source_id)` |  |  | sim |
| espelho_cargos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_cargos_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  | `CREATE UNIQUE INDEX espelho_cargos_empresa_id_source_source_id_key ON public.espelho_cargos USING btree (empresa_id, source, source_id)` |
| espelho_cargos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX espelho_cargos_pkey ON public.espelho_cargos USING btree (id)` |
| idx_espelho_cargos_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_espelho_cargos_empresa ON public.espelho_cargos USING btree (empresa_id)` |


## Policies (RLS)

### `espelho_cargos escrita admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |

### `espelho_cargos leitura autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND empresa_acessivel(empresa_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_espelho_cargos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
