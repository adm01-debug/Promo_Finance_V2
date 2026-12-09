# public.espelho_colaboradores

> Espelho de Departamento_Pessoal_V3.colaboradores. Nao editar aqui.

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
| 3 | `source` | `text` | não | `'dp.colaboradores'::text` |  |  |
| 4 | `source_id` | `uuid` | não |  |  |  |
| 5 | `nome` | `text` | não |  |  |  |
| 6 | `matricula` | `text` | sim |  |  |  |
| 7 | `cpf` | `text` | sim |  |  |  |
| 8 | `cargo` | `text` | sim |  |  |  |
| 9 | `departamento` | `text` | sim |  |  |  |
| 10 | `status` | `text` | sim |  |  |  |
| 11 | `email` | `text` | sim |  |  |  |
| 12 | `telefone` | `text` | sim |  |  |  |
| 13 | `data_admissao` | `date` | sim |  |  |  |
| 14 | `data_demissao` | `date` | sim |  |  |  |
| 15 | `ativo` | `boolean` | não | `true` |  |  |
| 16 | `dados_fonte` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 17 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 18 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 19 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_colaboradores_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| espelho_colaboradores_empresa_id_source_source_id_key | UNIQUE | `UNIQUE (empresa_id, source, source_id)` |  |  | sim |
| espelho_colaboradores_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_colaboradores_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  | `CREATE UNIQUE INDEX espelho_colaboradores_empresa_id_source_source_id_key ON public.espelho_colaboradores USING btree (empresa_id, source, source_id)` |
| espelho_colaboradores_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX espelho_colaboradores_pkey ON public.espelho_colaboradores USING btree (id)` |
| idx_espelho_colaboradores_cargo | btree | empresa_id, cargo | não | sim |  | `CREATE INDEX idx_espelho_colaboradores_cargo ON public.espelho_colaboradores USING btree (empresa_id, cargo)` |
| idx_espelho_colaboradores_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_espelho_colaboradores_empresa ON public.espelho_colaboradores USING btree (empresa_id)` |


## Policies (RLS)

### `espelho_colaboradores escrita admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |

### `espelho_colaboradores leitura autenticada`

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
| trg_espelho_colaboradores_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
