# public.creditos_sinal_uso

> Cada abatimento de crédito, ligado ao pedido em que foi usado. Repetir a chamada não abate de novo.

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
| 3 | `pedido_numero` | `text` | não |  |  |  |
| 4 | `chave_idempotencia` | `text` | não |  |  |  |
| 5 | `valor_usado` | `numeric(15,2)` | não |  |  |  |
| 6 | `valor_pedido` | `numeric(15,2)` | sim |  |  |  |
| 7 | `saldo_depois` | `numeric(15,2)` | não |  |  |  |
| 8 | `criado_por` | `uuid` | sim |  |  |  |
| 9 | `criado_em` | `timestamp with time zone` | não | `clock_timestamp()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| creditos_sinal_uso_chave_idempotencia_check | CHECK | `CHECK (btrim(chave_idempotencia) <> ''::text)` |  |  | sim |
| creditos_sinal_uso_credito_id_fkey | FOREIGN KEY | `FOREIGN KEY (credito_id) REFERENCES creditos_sinal(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| creditos_sinal_uso_pedido_numero_check | CHECK | `CHECK (btrim(pedido_numero) <> ''::text)` |  |  | sim |
| creditos_sinal_uso_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| creditos_sinal_uso_saldo_depois_check | CHECK | `CHECK (saldo_depois >= 0::numeric)` |  |  | sim |
| creditos_sinal_uso_valor_usado_check | CHECK | `CHECK (valor_usado > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| creditos_sinal_uso_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX creditos_sinal_uso_pkey ON public.creditos_sinal_uso USING btree (id)` |
| idx_creditos_sinal_uso_credito | btree | credito_id | não | sim |  | `CREATE INDEX idx_creditos_sinal_uso_credito ON public.creditos_sinal_uso USING btree (credito_id)` |
| uq_creditos_sinal_uso_chave | btree | chave_idempotencia | sim | sim |  | `CREATE UNIQUE INDEX uq_creditos_sinal_uso_chave ON public.creditos_sinal_uso USING btree (chave_idempotencia)` |
| uq_creditos_sinal_uso_pedido | btree | credito_id, pedido_numero | sim | sim |  | `CREATE UNIQUE INDEX uq_creditos_sinal_uso_pedido ON public.creditos_sinal_uso USING btree (credito_id, pedido_numero)` |


## Policies (RLS)

### `creditos_sinal_uso_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM creditos_sinal c   WHERE (c.id = creditos_sinal_uso.credito_id)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
