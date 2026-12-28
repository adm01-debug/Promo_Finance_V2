# public.exigencia_fornecedor_registro

> Categorias dispensadas de fornecedor cadastrado, a que paga sem aprovação e a chave do bloqueio, com quem mudou e quando.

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
| 2 | `tipo` | `text` | não |  |  |  |
| 3 | `categoria_id` | `uuid` | sim |  |  |  |
| 4 | `ligado` | `boolean` | não |  |  |  |
| 5 | `motivo` | `text` | sim |  |  |  |
| 6 | `alterado_por` | `uuid` | sim |  |  |  |
| 7 | `alterado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| exigencia_fornecedor_registro_alterado_por_fkey | FOREIGN KEY | `FOREIGN KEY (alterado_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| exigencia_fornecedor_registro_categoria_id_fkey | FOREIGN KEY | `FOREIGN KEY (categoria_id) REFERENCES categorias(id)` | NO ACTION | NO ACTION | sim |
| exigencia_fornecedor_registro_check | CHECK | `CHECK ((tipo = 'bloqueio'::text) = (categoria_id IS NULL))` |  |  | sim |
| exigencia_fornecedor_registro_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| exigencia_fornecedor_registro_tipo_check | CHECK | `CHECK (tipo = ANY (ARRAY['isencao'::text, 'bloqueio'::text, 'sem_aprovacao'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| exigencia_fornecedor_registro_alterado_por | btree | alterado_por | não | sim |  | `CREATE INDEX exigencia_fornecedor_registro_alterado_por ON public.exigencia_fornecedor_registro USING btree (alterado_por)` |
| exigencia_fornecedor_registro_categoria | btree | categoria_id | não | sim |  | `CREATE INDEX exigencia_fornecedor_registro_categoria ON public.exigencia_fornecedor_registro USING btree (categoria_id)` |
| exigencia_fornecedor_registro_chave | btree | tipo, categoria_id, id | não | sim |  | `CREATE INDEX exigencia_fornecedor_registro_chave ON public.exigencia_fornecedor_registro USING btree (tipo, categoria_id, id DESC)` |
| exigencia_fornecedor_registro_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX exigencia_fornecedor_registro_pkey ON public.exigencia_fornecedor_registro USING btree (id)` |


## Policies (RLS)

### `exigencia_fornecedor_registro_ler`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role]) AND ((categoria_id IS NULL) OR (EXISTS ( SELECT 1    FROM categorias c   WHERE ((c.id = exigencia_fornecedor_registro.categoria_id) AND empresa_acessivel(c.empresa_id))))))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
