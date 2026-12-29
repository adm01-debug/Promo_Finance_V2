# public.transferencias_canceladas

> Pedidos para cancelar transferência entre contas. Quem pede não confirma.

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
| 2 | `transferencia_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | não |  |  |  |
| 4 | `valor` | `numeric` | não |  |  |  |
| 5 | `motivo` | `text` | não |  |  |  |
| 6 | `status` | `text` | não | `'pendente'::text` |  |  |
| 7 | `pedido_por` | `uuid` | não |  |  |  |
| 8 | `pedido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `decidido_por` | `uuid` | sim |  |  |  |
| 10 | `decidido_em` | `timestamp with time zone` | sim |  |  |  |
| 11 | `motivo_decisao` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| transferencias_canceladas_check | CHECK | `CHECK ((status = 'pendente'::text) = (decidido_em IS NULL))` |  |  | sim |
| transferencias_canceladas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| transferencias_canceladas_motivo_check | CHECK | `CHECK (length(btrim(motivo)) >= 5)` |  |  | sim |
| transferencias_canceladas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| transferencias_canceladas_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'confirmado'::text, 'recusado'::text, 'cancelado'::text]))` |  |  | sim |
| transferencias_canceladas_transferencia_id_fkey | FOREIGN KEY | `FOREIGN KEY (transferencia_id) REFERENCES transferencias(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| transferencias_canceladas_empresa | btree | empresa_id, status, pedido_em | não | sim |  | `CREATE INDEX transferencias_canceladas_empresa ON public.transferencias_canceladas USING btree (empresa_id, status, pedido_em DESC)` |
| transferencias_canceladas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX transferencias_canceladas_pkey ON public.transferencias_canceladas USING btree (id)` |
| transferencias_canceladas_transferencia | btree | transferencia_id | não | sim |  | `CREATE INDEX transferencias_canceladas_transferencia ON public.transferencias_canceladas USING btree (transferencia_id)` |
| transferencias_canceladas_uma | btree | transferencia_id | sim | sim | `(status = ANY (ARRAY['pendente'::text, 'confirmado'::text]))` | `CREATE UNIQUE INDEX transferencias_canceladas_uma ON public.transferencias_canceladas USING btree (transferencia_id) WHERE (status = ANY (ARRAY['pendente'::text, 'confirmado'::text]))` |


## Policies (RLS)

### `transferencias_canceladas_ler`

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
