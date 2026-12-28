# public.pagamentos_sem_cadastro

> Pagamentos de conta sem fornecedor cadastrado: os avisados e os dispensados pela categoria.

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
| 2 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | não |  |  |  |
| 4 | `situacao` | `text` | não |  |  |  |
| 5 | `sem_aprovacao` | `boolean` | não | `false` |  |  |
| 6 | `valor_pago` | `numeric` | não |  |  |  |
| 7 | `fornecedor_nome` | `text` | sim |  |  |  |
| 8 | `fornecedor_documento` | `text` | sim |  |  |  |
| 9 | `categoria_id` | `uuid` | sim |  |  |  |
| 10 | `pago_por` | `uuid` | sim |  |  |  |
| 11 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pagamentos_sem_cadastro_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| pagamentos_sem_cadastro_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| pagamentos_sem_cadastro_pago_por_fkey | FOREIGN KEY | `FOREIGN KEY (pago_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| pagamentos_sem_cadastro_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pagamentos_sem_cadastro_situacao_check | CHECK | `CHECK (situacao = ANY (ARRAY['avisado'::text, 'isento'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pagamentos_sem_cadastro_conta | btree | conta_pagar_id | não | sim |  | `CREATE INDEX pagamentos_sem_cadastro_conta ON public.pagamentos_sem_cadastro USING btree (conta_pagar_id)` |
| pagamentos_sem_cadastro_empresa | btree | empresa_id, criado_em | não | sim |  | `CREATE INDEX pagamentos_sem_cadastro_empresa ON public.pagamentos_sem_cadastro USING btree (empresa_id, criado_em DESC)` |
| pagamentos_sem_cadastro_pago_por | btree | pago_por | não | sim |  | `CREATE INDEX pagamentos_sem_cadastro_pago_por ON public.pagamentos_sem_cadastro USING btree (pago_por)` |
| pagamentos_sem_cadastro_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pagamentos_sem_cadastro_pkey ON public.pagamentos_sem_cadastro USING btree (id)` |


## Policies (RLS)

### `pagamentos_sem_cadastro_ler`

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
| service_role | SELECT |
