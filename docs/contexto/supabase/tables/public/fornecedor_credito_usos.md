# public.fornecedor_credito_usos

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
| 2 | `credito_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | não |  |  |  |
| 4 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 5 | `valor` | `numeric(14,2)` | não |  |  |  |
| 6 | `usado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedor_credito_usos_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id)` | NO ACTION | NO ACTION | sim |
| fornecedor_credito_usos_credito_id_fkey | FOREIGN KEY | `FOREIGN KEY (credito_id) REFERENCES fornecedor_creditos(id)` | NO ACTION | NO ACTION | sim |
| fornecedor_credito_usos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| fornecedor_credito_usos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fornecedor_credito_usos_valor_check | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedor_credito_usos_conta_idx | btree | conta_pagar_id | não | sim |  | `CREATE INDEX fornecedor_credito_usos_conta_idx ON public.fornecedor_credito_usos USING btree (conta_pagar_id)` |
| fornecedor_credito_usos_credito_idx | btree | credito_id | não | sim |  | `CREATE INDEX fornecedor_credito_usos_credito_idx ON public.fornecedor_credito_usos USING btree (credito_id)` |
| fornecedor_credito_usos_empresa_idx | btree | empresa_id | não | sim |  | `CREATE INDEX fornecedor_credito_usos_empresa_idx ON public.fornecedor_credito_usos USING btree (empresa_id)` |
| fornecedor_credito_usos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_credito_usos_pkey ON public.fornecedor_credito_usos USING btree (id)` |


## Policies (RLS)

### `fornecedor_credito_usos_select`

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
