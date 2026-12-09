# public.espelho_empresas

> Espelho de Singu_V2.companies. Fonte da verdade do cadastro (ADR-0004). Nao editar aqui.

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
| 3 | `source` | `text` | não | `'singu.companies'::text` |  |  |
| 4 | `source_id` | `uuid` | não |  |  |  |
| 5 | `papel` | `text` | não | `'cliente'::text` |  |  |
| 6 | `nome` | `text` | não |  |  |  |
| 7 | `cnpj_cpf` | `text` | sim |  |  |  |
| 8 | `email` | `text` | sim |  |  |  |
| 9 | `telefone` | `text` | sim |  |  |  |
| 10 | `cidade` | `text` | sim |  |  |  |
| 11 | `estado` | `text` | sim |  |  |  |
| 12 | `endereco` | `text` | sim |  |  |  |
| 13 | `site` | `text` | sim |  |  |  |
| 14 | `tags` | `text[]` | sim | `'{}'::text[]` |  |  |
| 15 | `ativo` | `boolean` | não | `true` |  |  |
| 16 | `dados_fonte` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 17 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 18 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 19 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_empresas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| espelho_empresas_empresa_id_source_source_id_papel_key | UNIQUE | `UNIQUE (empresa_id, source, source_id, papel)` |  |  | sim |
| espelho_empresas_papel_check | CHECK | `CHECK (papel = ANY (ARRAY['cliente'::text, 'fornecedor'::text, 'transportadora'::text, 'prospect'::text]))` |  |  | sim |
| espelho_empresas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.espelho_contatos | espelho_contatos_espelho_empresa_id_fkey | espelho_empresa_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_empresas_empresa_id_source_source_id_papel_key | btree | empresa_id, source, source_id, papel | sim | sim |  | `CREATE UNIQUE INDEX espelho_empresas_empresa_id_source_source_id_papel_key ON public.espelho_empresas USING btree (empresa_id, source, source_id, papel)` |
| espelho_empresas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX espelho_empresas_pkey ON public.espelho_empresas USING btree (id)` |
| idx_espelho_empresas_cnpj | btree | cnpj_cpf | não | sim |  | `CREATE INDEX idx_espelho_empresas_cnpj ON public.espelho_empresas USING btree (cnpj_cpf)` |
| idx_espelho_empresas_empresa | btree | empresa_id, papel | não | sim |  | `CREATE INDEX idx_espelho_empresas_empresa ON public.espelho_empresas USING btree (empresa_id, papel)` |
| idx_espelho_empresas_source_id | btree | source_id | não | sim |  | `CREATE INDEX idx_espelho_empresas_source_id ON public.espelho_empresas USING btree (source_id)` |


## Policies (RLS)

### `espelho_empresas escrita admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |

### `espelho_empresas leitura autenticada`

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
| trg_espelho_empresas_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
