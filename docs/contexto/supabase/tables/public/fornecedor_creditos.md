# public.fornecedor_creditos

> Saldo a favor da Promo com o fornecedor (devolução aceita). Abatido nas próximas parcelas pedidas pelo Supply para o mesmo fornecedor e a mesma empresa pagadora (RB-009).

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
| 3 | `fornecedor_id` | `uuid` | não |  |  |  |
| 4 | `origem` | `text` | não | `'devolucao'::text` |  |  |
| 5 | `referencia` | `text` | sim |  |  |  |
| 6 | `valor` | `numeric(14,2)` | não |  |  |  |
| 7 | `saldo` | `numeric(14,2)` | não |  |  |  |
| 8 | `status` | `text` | não | `'ativo'::text` |  |  |
| 9 | `descricao` | `text` | sim |  |  |  |
| 10 | `criado_por` | `uuid` | sim | `auth.uid()` |  |  |
| 11 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedor_creditos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| fornecedor_creditos_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)` | NO ACTION | NO ACTION | sim |
| fornecedor_creditos_origem_check | CHECK | `CHECK (origem = ANY (ARRAY['devolucao'::text, 'acordo'::text, 'manual'::text]))` |  |  | sim |
| fornecedor_creditos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fornecedor_creditos_referencia_key | UNIQUE | `UNIQUE (referencia)` |  |  | sim |
| fornecedor_creditos_saldo_ate_valor | CHECK | `CHECK (saldo <= valor)` |  |  | sim |
| fornecedor_creditos_saldo_check | CHECK | `CHECK (saldo >= 0::numeric)` |  |  | sim |
| fornecedor_creditos_status_check | CHECK | `CHECK (status = ANY (ARRAY['ativo'::text, 'esgotado'::text, 'cancelado'::text]))` |  |  | sim |
| fornecedor_creditos_valor_check | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.fornecedor_credito_usos | fornecedor_credito_usos_credito_id_fkey | credito_id | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedor_creditos_disponivel_idx | btree | fornecedor_id, empresa_id, criado_em | não | sim | `((status = 'ativo'::text) AND (saldo > (0)::numeric))` | `CREATE INDEX fornecedor_creditos_disponivel_idx ON public.fornecedor_creditos USING btree (fornecedor_id, empresa_id, criado_em) WHERE ((status = 'ativo'::text) AND (saldo > (0)::numeric))` |
| fornecedor_creditos_empresa_idx | btree | empresa_id | não | sim |  | `CREATE INDEX fornecedor_creditos_empresa_idx ON public.fornecedor_creditos USING btree (empresa_id)` |
| fornecedor_creditos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_creditos_pkey ON public.fornecedor_creditos USING btree (id)` |
| fornecedor_creditos_referencia_key | btree | referencia | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_creditos_referencia_key ON public.fornecedor_creditos USING btree (referencia)` |


## Policies (RLS)

### `fornecedor_creditos_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role]) AND empresa_acessivel(empresa_id) AND (saldo = valor) AND (status = 'ativo'::text) AND (criado_por = ( SELECT auth.uid() AS uid)))` |

### `fornecedor_creditos_select`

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
| authenticated | INSERT, SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
