# public.devolucoes_sinal_historico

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
| 2 | `devolucao_id` | `uuid` | não |  |  |  |
| 3 | `acao` | `text` | não |  |  |  |
| 4 | `detalhe` | `text` | sim |  |  |  |
| 5 | `usuario_id` | `uuid` | sim |  |  |  |
| 6 | `criado_em` | `timestamp with time zone` | não | `clock_timestamp()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| devolucoes_sinal_historico_acao_check | CHECK | `CHECK (acao = ANY (ARRAY['registrada'::text, 'devolvida'::text, 'pagamento_desfeito'::text, 'anulada'::text]))` |  |  | sim |
| devolucoes_sinal_historico_devolucao_id_fkey | FOREIGN KEY | `FOREIGN KEY (devolucao_id) REFERENCES devolucoes_sinal(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| devolucoes_sinal_historico_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| devolucoes_sinal_historico_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX devolucoes_sinal_historico_pkey ON public.devolucoes_sinal_historico USING btree (id)` |
| idx_devolucoes_sinal_historico_devolucao | btree | devolucao_id, criado_em | não | sim |  | `CREATE INDEX idx_devolucoes_sinal_historico_devolucao ON public.devolucoes_sinal_historico USING btree (devolucao_id, criado_em)` |


## Policies (RLS)

### `devolucoes_sinal_historico_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM devolucoes_sinal d   WHERE (d.id = devolucoes_sinal_historico.devolucao_id)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
