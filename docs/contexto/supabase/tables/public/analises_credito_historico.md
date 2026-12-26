# public.analises_credito_historico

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
| 2 | `analise_id` | `uuid` | não |  |  |  |
| 3 | `acao` | `text` | não |  |  |  |
| 4 | `sinal_percentual` | `numeric(5,2)` | sim |  |  |  |
| 5 | `modo_fiscal_anterior` | `text` | sim |  |  |  |
| 6 | `modo_fiscal` | `text` | sim |  |  |  |
| 7 | `motivo_recusa` | `text` | sim |  |  |  |
| 8 | `motivo` | `text` | sim |  |  |  |
| 9 | `usuario_id` | `uuid` | sim |  |  |  |
| 10 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| analises_credito_historico_acao_check | CHECK | `CHECK (acao = ANY (ARRAY['aprovado'::text, 'reprovado'::text, 'reaberto'::text, 'modo_fiscal_alterado'::text]))` |  |  | sim |
| analises_credito_historico_analise_id_fkey | FOREIGN KEY | `FOREIGN KEY (analise_id) REFERENCES analises_credito(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| analises_credito_historico_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| analises_credito_historico_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX analises_credito_historico_pkey ON public.analises_credito_historico USING btree (id)` |
| idx_analises_credito_historico_analise | btree | analise_id, criado_em | não | sim |  | `CREATE INDEX idx_analises_credito_historico_analise ON public.analises_credito_historico USING btree (analise_id, criado_em)` |


## Policies (RLS)

### `analises_credito_historico_leitura_financeiro`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role]) AND (EXISTS ( SELECT 1    FROM analises_credito a   WHERE ((a.id = analises_credito_historico.analise_id) AND empresa_acessivel(a.empresa_id)))))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
