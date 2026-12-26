# public.registros_arquivados

> Cópia permanente das linhas removidas de acoes_recomendadas e creditos_tributarios.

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
| 1 | `id` | `bigint` | não |  | a |  |
| 2 | `tabela` | `text` | não |  |  |  |
| 3 | `registro_id` | `uuid` | não |  |  |  |
| 4 | `dados` | `jsonb` | não |  |  |  |
| 5 | `arquivado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `arquivado_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| registros_arquivados_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_registros_arquivados_origem | btree | tabela, registro_id | não | sim |  | `CREATE INDEX idx_registros_arquivados_origem ON public.registros_arquivados USING btree (tabela, registro_id)` |
| registros_arquivados_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX registros_arquivados_pkey ON public.registros_arquivados USING btree (id)` |


## Policies (RLS)

### `registros_arquivados_select_admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) AND empresa_acessivel((NULLIF((dados ->> 'empresa_id'::text), ''::text))::uuid))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
