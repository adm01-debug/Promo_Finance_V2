# public.devolucoes_sinal_titulos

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
| 1 | `devolucao_id` | `uuid` | não |  |  |  |
| 2 | `conta_receber_id` | `uuid` | não |  |  |  |
| 3 | `valor` | `numeric(15,2)` | não |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| devolucoes_sinal_titulos_conta_receber_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_receber_id) REFERENCES contas_receber(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| devolucoes_sinal_titulos_devolucao_id_fkey | FOREIGN KEY | `FOREIGN KEY (devolucao_id) REFERENCES devolucoes_sinal(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| devolucoes_sinal_titulos_pkey | PRIMARY KEY | `PRIMARY KEY (devolucao_id, conta_receber_id)` |  |  | sim |
| devolucoes_sinal_titulos_valor_check | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| devolucoes_sinal_titulos_pkey | btree | devolucao_id, conta_receber_id | sim | sim |  | `CREATE UNIQUE INDEX devolucoes_sinal_titulos_pkey ON public.devolucoes_sinal_titulos USING btree (devolucao_id, conta_receber_id)` |
| idx_devolucoes_sinal_titulos_conta | btree | conta_receber_id | não | sim |  | `CREATE INDEX idx_devolucoes_sinal_titulos_conta ON public.devolucoes_sinal_titulos USING btree (conta_receber_id)` |


## Policies (RLS)

### `devolucoes_sinal_titulos_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM devolucoes_sinal d   WHERE (d.id = devolucoes_sinal_titulos.devolucao_id)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
