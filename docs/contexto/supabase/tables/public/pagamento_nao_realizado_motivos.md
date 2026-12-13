# public.pagamento_nao_realizado_motivos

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
| 1 | `codigo` | `text` | não |  |  |  |
| 2 | `rotulo` | `text` | não |  |  |  |
| 3 | `ordem` | `smallint` | não |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pagamento_nao_realizado_motivos_codigo_check | CHECK | `CHECK (codigo ~ '^[a-z_]+$'::text)` |  |  | sim |
| pagamento_nao_realizado_motivos_ordem_key | UNIQUE | `UNIQUE (ordem)` |  |  | sim |
| pagamento_nao_realizado_motivos_pkey | PRIMARY KEY | `PRIMARY KEY (codigo)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.pagamentos_nao_realizados | pagamentos_nao_realizados_motivo_fkey | motivo | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pagamento_nao_realizado_motivos_ordem_key | btree | ordem | sim | sim |  | `CREATE UNIQUE INDEX pagamento_nao_realizado_motivos_ordem_key ON public.pagamento_nao_realizado_motivos USING btree (ordem)` |
| pagamento_nao_realizado_motivos_pkey | btree | codigo | sim | sim |  | `CREATE UNIQUE INDEX pagamento_nao_realizado_motivos_pkey ON public.pagamento_nao_realizado_motivos USING btree (codigo)` |


## Policies (RLS)

### `pagamento_nao_realizado_motivos_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role])` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
