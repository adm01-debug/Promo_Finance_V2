# public.espelho_contatos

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
| 3 | `espelho_empresa_id` | `uuid` | sim |  |  |  |
| 4 | `source` | `text` | não | `'singu.contacts'::text` |  |  |
| 5 | `source_id` | `uuid` | não |  |  |  |
| 6 | `nome` | `text` | não |  |  |  |
| 7 | `cargo` | `text` | sim |  |  |  |
| 8 | `email` | `text` | sim |  |  |  |
| 9 | `telefone` | `text` | sim |  |  |  |
| 10 | `whatsapp` | `text` | sim |  |  |  |
| 11 | `ativo` | `boolean` | não | `true` |  |  |
| 12 | `dados_fonte` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 13 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 14 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 15 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_contatos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| espelho_contatos_empresa_id_source_source_id_key | UNIQUE | `UNIQUE (empresa_id, source, source_id)` |  |  | sim |
| espelho_contatos_espelho_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (espelho_empresa_id) REFERENCES espelho_empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| espelho_contatos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_contatos_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  | `CREATE UNIQUE INDEX espelho_contatos_empresa_id_source_source_id_key ON public.espelho_contatos USING btree (empresa_id, source, source_id)` |
| espelho_contatos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX espelho_contatos_pkey ON public.espelho_contatos USING btree (id)` |
| idx_espelho_contatos_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_espelho_contatos_empresa ON public.espelho_contatos USING btree (empresa_id)` |
| idx_espelho_contatos_vinculo | btree | espelho_empresa_id | não | sim |  | `CREATE INDEX idx_espelho_contatos_vinculo ON public.espelho_contatos USING btree (espelho_empresa_id)` |


## Policies (RLS)

### `espelho_contatos escrita admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |

### `espelho_contatos leitura autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role, 'visualizador'::app_role]) AND empresa_acessivel(empresa_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_espelho_contatos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
