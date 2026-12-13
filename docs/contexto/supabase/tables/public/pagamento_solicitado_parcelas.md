# public.pagamento_solicitado_parcelas

> RB-009: cada parcela de um pagamento.solicitado do Supply e a conta a pagar criada para ela. Única por (OC, parcela): o mesmo pedido reenviado nunca cria outra conta.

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
| usada por views | public.vw_contas_pagar_painel |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `evento_id` | `uuid` | não |  |  |  |
| 3 | `origem` | `text` | não |  |  |  |
| 4 | `supply_pedido_compra_id` | `uuid` | não |  |  |  |
| 5 | `compra_numero` | `text` | sim |  |  |  |
| 6 | `parcela` | `smallint` | não |  |  |  |
| 7 | `total_parcelas` | `smallint` | não |  |  |  |
| 8 | `parcela_chave` | `text` | não |  |  |  |
| 9 | `supply_pagamento_id` | `uuid` | sim |  |  |  |
| 10 | `gatilho` | `text` | não |  |  |  |
| 11 | `liberacao_status` | `text` | não |  |  |  |
| 12 | `liberada_em` | `timestamp with time zone` | sim |  |  |  |
| 13 | `liberada_por_evento_id` | `uuid` | sim |  |  |  |
| 14 | `percentual` | `numeric(5,2)` | sim |  |  |  |
| 15 | `valor_solicitado` | `numeric(14,2)` | não |  |  |  |
| 16 | `credito_abatido` | `numeric(14,2)` | não | `0` |  |  |
| 17 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 18 | `empresa_id` | `uuid` | não |  |  |  |
| 19 | `fornecedor_id` | `uuid` | não |  |  |  |
| 20 | `solicitante_id` | `uuid` | sim |  |  |  |
| 21 | `prioridade` | `text` | sim |  |  |  |
| 22 | `pendencias` | `text[]` | não | `'{}'::text[]` |  |  |
| 23 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pagamento_solicitado_liberacao_coerente | CHECK | `CHECK ((liberacao_status = 'liberada'::text) = (liberada_em IS NOT NULL))` |  |  | sim |
| pagamento_solicitado_parcela_chave_unica | UNIQUE | `UNIQUE (parcela_chave)` |  |  | sim |
| pagamento_solicitado_parcela_unica | UNIQUE | `UNIQUE (supply_pedido_compra_id, parcela)` |  |  | sim |
| pagamento_solicitado_parcelas_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id)` | NO ACTION | NO ACTION | sim |
| pagamento_solicitado_parcelas_conta_pagar_id_key | UNIQUE | `UNIQUE (conta_pagar_id)` |  |  | sim |
| pagamento_solicitado_parcelas_credito_abatido_check | CHECK | `CHECK (credito_abatido >= 0::numeric)` |  |  | sim |
| pagamento_solicitado_parcelas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| pagamento_solicitado_parcelas_evento_id_fkey | FOREIGN KEY | `FOREIGN KEY (evento_id) REFERENCES evento_inbox(evento_id)` | NO ACTION | NO ACTION | sim |
| pagamento_solicitado_parcelas_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)` | NO ACTION | NO ACTION | sim |
| pagamento_solicitado_parcelas_gatilho_check | CHECK | `CHECK (gatilho = ANY (ARRAY['entrada'::text, 'triagem_aprovada'::text, 'recebimento_conferido'::text, 'coleta_liberada'::text]))` |  |  | sim |
| pagamento_solicitado_parcelas_liberacao_status_check | CHECK | `CHECK (liberacao_status = ANY (ARRAY['liberada'::text, 'aguardando_gatilho'::text]))` |  |  | sim |
| pagamento_solicitado_parcelas_parcela_check | CHECK | `CHECK (parcela >= 1 AND parcela <= 12)` |  |  | sim |
| pagamento_solicitado_parcelas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pagamento_solicitado_parcelas_prioridade_check | CHECK | `CHECK (prioridade = ANY (ARRAY['urgente'::text, 'diaria'::text]))` |  |  | sim |
| pagamento_solicitado_parcelas_total_parcelas_check | CHECK | `CHECK (total_parcelas >= 1 AND total_parcelas <= 12)` |  |  | sim |
| pagamento_solicitado_parcelas_valor_solicitado_check | CHECK | `CHECK (valor_solicitado > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pagamento_solicitado_parcela_chave_unica | btree | parcela_chave | sim | sim |  | `CREATE UNIQUE INDEX pagamento_solicitado_parcela_chave_unica ON public.pagamento_solicitado_parcelas USING btree (parcela_chave)` |
| pagamento_solicitado_parcela_unica | btree | supply_pedido_compra_id, parcela | sim | sim |  | `CREATE UNIQUE INDEX pagamento_solicitado_parcela_unica ON public.pagamento_solicitado_parcelas USING btree (supply_pedido_compra_id, parcela)` |
| pagamento_solicitado_parcelas_aguardando_idx | btree | supply_pedido_compra_id, gatilho | não | sim | `(liberacao_status = 'aguardando_gatilho'::text)` | `CREATE INDEX pagamento_solicitado_parcelas_aguardando_idx ON public.pagamento_solicitado_parcelas USING btree (supply_pedido_compra_id, gatilho) WHERE (liberacao_status = 'aguardando_gatilho'::text)` |
| pagamento_solicitado_parcelas_conta_pagar_id_key | btree | conta_pagar_id | sim | sim |  | `CREATE UNIQUE INDEX pagamento_solicitado_parcelas_conta_pagar_id_key ON public.pagamento_solicitado_parcelas USING btree (conta_pagar_id)` |
| pagamento_solicitado_parcelas_empresa_idx | btree | empresa_id | não | sim |  | `CREATE INDEX pagamento_solicitado_parcelas_empresa_idx ON public.pagamento_solicitado_parcelas USING btree (empresa_id)` |
| pagamento_solicitado_parcelas_evento_idx | btree | evento_id | não | sim |  | `CREATE INDEX pagamento_solicitado_parcelas_evento_idx ON public.pagamento_solicitado_parcelas USING btree (evento_id)` |
| pagamento_solicitado_parcelas_fornecedor_idx | btree | fornecedor_id | não | sim |  | `CREATE INDEX pagamento_solicitado_parcelas_fornecedor_idx ON public.pagamento_solicitado_parcelas USING btree (fornecedor_id)` |
| pagamento_solicitado_parcelas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pagamento_solicitado_parcelas_pkey ON public.pagamento_solicitado_parcelas USING btree (id)` |


## Policies (RLS)

### `pagamento_solicitado_parcelas_select`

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
