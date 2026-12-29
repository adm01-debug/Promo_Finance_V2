# public.indicadores_chaves_leitura

> Chaves de leitura da porta indicadores-360, uma por consumidor (Promo 360). Guarda so o SHA-256 da credencial.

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
| 2 | `consumidor` | `text` | não |  |  |  |
| 3 | `chave_hash` | `text` | não |  |  |  |
| 4 | `chave_prefixo` | `text` | não |  |  |  |
| 5 | `ativo` | `boolean` | não | `true` |  |  |
| 6 | `criada_por` | `uuid` | sim |  |  |  |
| 7 | `criada_em` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `ultimo_uso_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `revogada_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| indicadores_chaves_leitura_chave_hash_key | UNIQUE | `UNIQUE (chave_hash)` |  |  | sim |
| indicadores_chaves_leitura_criada_por_fkey | FOREIGN KEY | `FOREIGN KEY (criada_por) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| indicadores_chaves_leitura_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_indicadores_chaves_criada_por | btree | criada_por | não | sim |  | `CREATE INDEX idx_indicadores_chaves_criada_por ON public.indicadores_chaves_leitura USING btree (criada_por)` |
| idx_indicadores_chaves_hash_ativo | btree | chave_hash | não | sim | `ativo` | `CREATE INDEX idx_indicadores_chaves_hash_ativo ON public.indicadores_chaves_leitura USING btree (chave_hash) WHERE ativo` |
| indicadores_chaves_leitura_chave_hash_key | btree | chave_hash | sim | sim |  | `CREATE UNIQUE INDEX indicadores_chaves_leitura_chave_hash_key ON public.indicadores_chaves_leitura USING btree (chave_hash)` |
| indicadores_chaves_leitura_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX indicadores_chaves_leitura_pkey ON public.indicadores_chaves_leitura USING btree (id)` |


## Policies (RLS)

### `indicadores_chaves_admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
