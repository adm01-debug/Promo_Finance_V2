# public.creditos_sinal

> Sinal de pedido cancelado DEPOIS da compra: vira crédito do cliente (regra do dono 27/12, item 10). Um crédito por título de origem.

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
| 4 | `cliente_nome` | `text` | não |  |  |  |
| 5 | `pedido_numero` | `text` | não |  |  |  |
| 6 | `conta_receber_id` | `uuid` | não |  |  | Título que originou o crédito. UNIQUE: cancelar duas vezes não gera dois créditos. |
| 7 | `valor` | `numeric(15,2)` | não |  |  |  |
| 8 | `valor_usado` | `numeric(15,2)` | não | `0` |  | Quanto do crédito já foi abatido em pedidos. Nunca passa do valor (constraint). |
| 9 | `motivo` | `text` | não |  |  |  |
| 10 | `status` | `text` | não | `'aberto'::text` |  |  |
| 11 | `criado_por` | `uuid` | sim |  |  |  |
| 12 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| creditos_sinal_cliente_id_fkey | FOREIGN KEY | `FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| creditos_sinal_cliente_nome_check | CHECK | `CHECK (btrim(cliente_nome) <> ''::text)` |  |  | sim |
| creditos_sinal_conta_receber_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_receber_id) REFERENCES contas_receber(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| creditos_sinal_conta_receber_id_key | UNIQUE | `UNIQUE (conta_receber_id)` |  |  | sim |
| creditos_sinal_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| creditos_sinal_motivo_check | CHECK | `CHECK (btrim(motivo) <> ''::text)` |  |  | sim |
| creditos_sinal_pedido_numero_check | CHECK | `CHECK (btrim(pedido_numero) <> ''::text)` |  |  | sim |
| creditos_sinal_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| creditos_sinal_saldo_confere | CHECK | `CHECK ((status = 'usado'::text) = (valor_usado = valor))` |  |  | sim |
| creditos_sinal_status_check | CHECK | `CHECK (status = ANY (ARRAY['aberto'::text, 'usado'::text, 'anulado'::text]))` |  |  | sim |
| creditos_sinal_uso_dentro_do_valor | CHECK | `CHECK (valor_usado <= valor)` |  |  | sim |
| creditos_sinal_valor_check | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |
| creditos_sinal_valor_usado_check | CHECK | `CHECK (valor_usado >= 0::numeric)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.creditos_sinal_uso | creditos_sinal_uso_credito_id_fkey | credito_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| creditos_sinal_conta_receber_id_key | btree | conta_receber_id | sim | sim |  | `CREATE UNIQUE INDEX creditos_sinal_conta_receber_id_key ON public.creditos_sinal USING btree (conta_receber_id)` |
| creditos_sinal_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX creditos_sinal_pkey ON public.creditos_sinal USING btree (id)` |
| idx_creditos_sinal_cliente | btree | empresa_id, cliente_id, status | não | sim |  | `CREATE INDEX idx_creditos_sinal_cliente ON public.creditos_sinal USING btree (empresa_id, cliente_id, status)` |
| idx_creditos_sinal_cliente_id_fk | btree | cliente_id | não | sim |  | `CREATE INDEX idx_creditos_sinal_cliente_id_fk ON public.creditos_sinal USING btree (cliente_id)` |
| idx_creditos_sinal_pedido | btree | pedido_numero | não | sim |  | `CREATE INDEX idx_creditos_sinal_pedido ON public.creditos_sinal USING btree (pedido_numero)` |


## Policies (RLS)

### `creditos_sinal_leitura_financeiro`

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
