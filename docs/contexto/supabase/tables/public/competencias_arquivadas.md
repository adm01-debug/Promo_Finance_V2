# public.competencias_arquivadas

> Meses de folha e faturamento retirados da tela: linha inteira, quem e quando. So inclui, nunca apaga.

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
| 2 | `tabela` | `text` | não |  |  |  |
| 3 | `registro_id` | `uuid` | não |  |  |  |
| 4 | `empresa_id` | `uuid` | não |  |  |  |
| 5 | `ano` | `integer` | sim |  |  |  |
| 6 | `mes` | `integer` | sim |  |  |  |
| 7 | `registro` | `jsonb` | não |  |  |  |
| 8 | `arquivado_por` | `uuid` | não |  |  |  |
| 9 | `arquivado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| competencias_arquivadas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| competencias_arquivadas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| competencias_arquivadas_tabela_check | CHECK | `CHECK (tabela = ANY (ARRAY['folha_pagamento'::text, 'faturamento_mensal'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| competencias_arquivadas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX competencias_arquivadas_pkey ON public.competencias_arquivadas USING btree (id)` |
| idx_competencias_arquivadas_empresa | btree | empresa_id, tabela, ano, mes | não | sim |  | `CREATE INDEX idx_competencias_arquivadas_empresa ON public.competencias_arquivadas USING btree (empresa_id, tabela, ano, mes)` |


## Policies (RLS)

### `competencias_arquivadas_select_financeiro`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role]) AND empresa_acessivel(empresa_id))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
