# public.espelho_produtos

> Espelho de Promo_Gifts_V4.products, incluindo personalizacao. Nao editar aqui.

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
| 3 | `source` | `text` | não | `'promo_gifts.products'::text` |  |  |
| 4 | `source_id` | `uuid` | não |  |  |  |
| 5 | `sku` | `text` | não |  |  |  |
| 6 | `nome` | `text` | não |  |  |  |
| 7 | `descricao` | `text` | sim |  |  |  |
| 8 | `categoria` | `text` | sim |  |  |  |
| 9 | `preco_base` | `numeric(14,2)` | sim |  |  |  |
| 10 | `custo` | `numeric(14,2)` | sim |  |  |  |
| 11 | `unidades` | `text` | sim | `'un'::text` |  |  |
| 12 | `permite_personalizacao` | `boolean` | não | `false` |  |  |
| 13 | `areas_personalizacao` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 14 | `opcoes_personalizacao` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 15 | `cores` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 16 | `materiais` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 17 | `imagem_principal` | `text` | sim |  |  |  |
| 18 | `ativo` | `boolean` | não | `true` |  |  |
| 19 | `dados_fonte` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 20 | `synced_at` | `timestamp with time zone` | não | `now()` |  |  |
| 21 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 22 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| espelho_produtos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| espelho_produtos_empresa_id_source_source_id_key | UNIQUE | `UNIQUE (empresa_id, source, source_id)` |  |  | sim |
| espelho_produtos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| espelho_produtos_empresa_id_source_source_id_key | btree | empresa_id, source, source_id | sim | sim |  | `CREATE UNIQUE INDEX espelho_produtos_empresa_id_source_source_id_key ON public.espelho_produtos USING btree (empresa_id, source, source_id)` |
| espelho_produtos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX espelho_produtos_pkey ON public.espelho_produtos USING btree (id)` |
| idx_espelho_produtos_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_espelho_produtos_empresa ON public.espelho_produtos USING btree (empresa_id)` |
| idx_espelho_produtos_fonte | btree | source_id | não | sim |  | `CREATE INDEX idx_espelho_produtos_fonte ON public.espelho_produtos USING btree (source_id)` |
| idx_espelho_produtos_sku | btree | empresa_id, sku | não | sim |  | `CREATE INDEX idx_espelho_produtos_sku ON public.espelho_produtos USING btree (empresa_id, sku)` |


## Policies (RLS)

### `espelho_produtos escrita admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |

### `espelho_produtos leitura autenticada`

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
| trg_espelho_produtos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
