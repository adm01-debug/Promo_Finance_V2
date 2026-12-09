# public.sync_fontes

> Controle de sincronizacao das fontes externas. ultimo_erro preenchido = alarme.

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
| 1 | `fonte` | `text` | não |  |  |  |
| 2 | `descricao` | `text` | não |  |  |  |
| 3 | `tabela_origem` | `text` | não |  |  |  |
| 4 | `ultima_carga` | `timestamp with time zone` | sim |  |  |  |
| 5 | `ultima_ok` | `timestamp with time zone` | sim |  |  |  |
| 6 | `ultimo_erro` | `text` | sim |  |  |  |
| 7 | `total_linhas` | `integer` | não | `0` |  |  |
| 8 | `ativo` | `boolean` | não | `true` |  |  |
| 9 | `intervalo_minutos` | `integer` | não | `60` |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sync_fontes_pkey | PRIMARY KEY | `PRIMARY KEY (fonte)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| sync_fontes_pkey | btree | fonte | sim | sim |  | `CREATE UNIQUE INDEX sync_fontes_pkey ON public.sync_fontes USING btree (fonte)` |


## Policies (RLS)

### `sync_fontes escrita admin`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `sync_fontes leitura autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role])` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_sync_fontes_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
