# public.pagamentos_nao_realizados

> RB-011: pagamento que falhou ou foi barrado, com motivo padronizado. Uma ocorrência aberta (resolvido_em nulo) por conta.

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
| 2 | `conta_pagar_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | não |  |  |  |
| 4 | `motivo` | `text` | não |  |  |  |
| 5 | `detalhe` | `text` | sim |  |  |  |
| 6 | `registrado_por` | `uuid` | sim |  |  |  |
| 7 | `registrado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `resolvido_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `resolvido_por` | `uuid` | sim |  |  |  |
| 10 | `resolucao` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pagamentos_nao_realizados_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id)` | NO ACTION | NO ACTION | sim |
| pagamentos_nao_realizados_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| pagamentos_nao_realizados_motivo_fkey | FOREIGN KEY | `FOREIGN KEY (motivo) REFERENCES pagamento_nao_realizado_motivos(codigo)` | NO ACTION | NO ACTION | sim |
| pagamentos_nao_realizados_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pagamentos_nao_realizados_resolucao_coerente | CHECK | `CHECK ((resolvido_em IS NULL) = (resolucao IS NULL))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pagamentos_nao_realizados_aberto_idx | btree | conta_pagar_id | sim | sim | `(resolvido_em IS NULL)` | `CREATE UNIQUE INDEX pagamentos_nao_realizados_aberto_idx ON public.pagamentos_nao_realizados USING btree (conta_pagar_id) WHERE (resolvido_em IS NULL)` |
| pagamentos_nao_realizados_empresa_idx | btree | empresa_id | não | sim |  | `CREATE INDEX pagamentos_nao_realizados_empresa_idx ON public.pagamentos_nao_realizados USING btree (empresa_id)` |
| pagamentos_nao_realizados_motivo_idx | btree | motivo | não | sim |  | `CREATE INDEX pagamentos_nao_realizados_motivo_idx ON public.pagamentos_nao_realizados USING btree (motivo)` |
| pagamentos_nao_realizados_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pagamentos_nao_realizados_pkey ON public.pagamentos_nao_realizados USING btree (id)` |


## Policies (RLS)

### `pagamentos_nao_realizados_select`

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
