# private.saidas_registradas

> Cada pagamento registrado, com a hora do servidor. Só cresce; a data informada pela pessoa é informação.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | não |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `bigint` | não |  | a |  |
| 2 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 3 | `valor` | `numeric` | não |  |  |  |
| 4 | `data_informada` | `date` | sim |  |  |  |
| 5 | `registrado_por` | `uuid` | sim |  |  |  |
| 6 | `registrado_em` | `timestamp with time zone` | não | `clock_timestamp()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| saidas_registradas_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| saidas_registradas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| saidas_registradas_valor_check | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| saidas_registradas_conta | btree | conta_pagar_id | não | sim |  | `CREATE INDEX saidas_registradas_conta ON private.saidas_registradas USING btree (conta_pagar_id)` |
| saidas_registradas_em | btree | registrado_em | não | sim |  | `CREATE INDEX saidas_registradas_em ON private.saidas_registradas USING btree (registrado_em)` |
| saidas_registradas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX saidas_registradas_pkey ON private.saidas_registradas USING btree (id)` |


## Policies (RLS)

> ⚠️ RLS **desabilitado** nesta tabela.



## Triggers

_nenhum_


## Grants

_nenhum_
