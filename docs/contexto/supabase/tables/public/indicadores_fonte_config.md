# public.indicadores_fonte_config

> Parametros da porta indicadores-360 por fonte. data_de_estreia e o unico dado que o dono informa a mao.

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
| 1 | `fonte` | `text` | não |  |  |  |
| 2 | `data_de_estreia` | `date` | não |  |  |  |
| 3 | `observacao` | `text` | não | `''::text` |  |  |
| 4 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| indicadores_fonte_config_pkey | PRIMARY KEY | `PRIMARY KEY (fonte)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| indicadores_fonte_config_pkey | btree | fonte | sim | sim |  | `CREATE UNIQUE INDEX indicadores_fonte_config_pkey ON public.indicadores_fonte_config USING btree (fonte)` |


## Policies (RLS)

### `indicadores_fonte_config_admin`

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
