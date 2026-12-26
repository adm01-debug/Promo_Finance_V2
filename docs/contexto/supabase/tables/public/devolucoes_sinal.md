# public.devolucoes_sinal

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
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `cliente_id` | `uuid` | sim |  |  |  |
| 4 | `cliente_nome` | `text` | sim |  |  |  |
| 5 | `pedido_numero` | `text` | sim |  |  |  |
| 6 | `valor` | `numeric(15,2)` | não |  |  |  |
| 7 | `motivo` | `text` | não |  |  |  |
| 8 | `status` | `text` | não | `'pendente'::text` |  |  |
| 9 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 10 | `criado_por` | `uuid` | não |  |  |  |
| 11 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `devolvida_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| devolucoes_sinal_cliente_id_fkey | FOREIGN KEY | `FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| devolucoes_sinal_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| devolucoes_sinal_conta_pagar_id_key | UNIQUE | `UNIQUE (conta_pagar_id)` |  |  | sim |
| devolucoes_sinal_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| devolucoes_sinal_motivo_check | CHECK | `CHECK (btrim(motivo) <> ''::text)` |  |  | sim |
| devolucoes_sinal_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| devolucoes_sinal_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'devolvida'::text, 'anulada'::text]))` |  |  | sim |
| devolucoes_sinal_valor_check | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.devolucoes_sinal_historico | devolucoes_sinal_historico_devolucao_id_fkey | devolucao_id | RESTRICT |
| public.devolucoes_sinal_titulos | devolucoes_sinal_titulos_devolucao_id_fkey | devolucao_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| devolucoes_sinal_conta_pagar_id_key | btree | conta_pagar_id | sim | sim |  | `CREATE UNIQUE INDEX devolucoes_sinal_conta_pagar_id_key ON public.devolucoes_sinal USING btree (conta_pagar_id)` |
| devolucoes_sinal_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX devolucoes_sinal_pkey ON public.devolucoes_sinal USING btree (id)` |
| idx_devolucoes_sinal_cliente | btree | cliente_id | não | sim |  | `CREATE INDEX idx_devolucoes_sinal_cliente ON public.devolucoes_sinal USING btree (cliente_id)` |
| idx_devolucoes_sinal_empresa | btree | empresa_id, criado_em | não | sim |  | `CREATE INDEX idx_devolucoes_sinal_empresa ON public.devolucoes_sinal USING btree (empresa_id, criado_em DESC)` |


## Policies (RLS)

### `devolucoes_sinal_leitura_financeiro`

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
