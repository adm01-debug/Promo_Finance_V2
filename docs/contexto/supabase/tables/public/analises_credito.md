# public.analises_credito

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
| 2 | `origem` | `text` | não | `'promo_champions'::text` |  |  |
| 3 | `referencia_externa` | `text` | não |  |  |  |
| 4 | `correlation_key` | `text` | sim |  |  |  |
| 5 | `pedido_numero` | `text` | sim |  |  |  |
| 6 | `valor_pedido` | `numeric(14,2)` | sim |  |  |  |
| 7 | `cliente_id` | `uuid` | sim |  |  |  |
| 8 | `empresa_id` | `uuid` | sim |  |  |  |
| 9 | `cliente_nome` | `text` | sim |  |  |  |
| 10 | `cliente_empresa` | `text` | sim |  |  |  |
| 11 | `cliente_email` | `text` | sim |  |  |  |
| 12 | `cliente_telefone` | `text` | sim |  |  |  |
| 13 | `cnpj` | `text` | sim |  |  |  |
| 14 | `vendedor_email` | `text` | sim |  |  |  |
| 15 | `status` | `text` | não | `'pendente'::text` |  |  |
| 16 | `dados_cnpja` | `jsonb` | sim |  |  |  |
| 17 | `dados_escavador` | `jsonb` | sim |  |  |  |
| 18 | `dados_consulta_financeira` | `jsonb` | sim |  |  |  |
| 19 | `alertas` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 20 | `limite_aprovado` | `numeric(14,2)` | sim |  |  |  |
| 21 | `parcelas_max` | `integer` | sim |  |  |  |
| 22 | `parecer` | `text` | sim |  |  |  |
| 23 | `decidido_por` | `uuid` | sim |  |  |  |
| 24 | `decidido_em` | `timestamp with time zone` | sim |  |  |  |
| 25 | `callback_status` | `text` | não | `'pendente'::text` |  |  |
| 26 | `callback_erro` | `text` | sim |  |  |  |
| 27 | `callback_em` | `timestamp with time zone` | sim |  |  |  |
| 28 | `solicitado_em` | `timestamp with time zone` | sim |  |  |  |
| 29 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 30 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 31 | `limite_aplicado_em` | `timestamp with time zone` | sim |  |  | Quando o limite aprovado foi gravado no cadastro do cliente; reenvio ao Champions não reescreve limite já aplicado. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| analises_credito_callback_check | CHECK | `CHECK (callback_status = ANY (ARRAY['pendente'::text, 'enviado'::text, 'falhou'::text, 'nao_aplicavel'::text]))` |  |  | sim |
| analises_credito_cliente_id_fkey | FOREIGN KEY | `FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| analises_credito_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| analises_credito_origem_ref_key | UNIQUE | `UNIQUE (origem, referencia_externa)` |  |  | sim |
| analises_credito_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| analises_credito_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'em_analise'::text, 'aprovado'::text, 'reprovado'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| analises_credito_origem_ref_key | btree | origem, referencia_externa | sim | sim |  | `CREATE UNIQUE INDEX analises_credito_origem_ref_key ON public.analises_credito USING btree (origem, referencia_externa)` |
| analises_credito_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX analises_credito_pkey ON public.analises_credito USING btree (id)` |
| idx_analises_credito_cliente_id | btree | cliente_id | não | sim |  | `CREATE INDEX idx_analises_credito_cliente_id ON public.analises_credito USING btree (cliente_id)` |
| idx_analises_credito_cnpj | btree | cnpj | não | sim | `(cnpj IS NOT NULL)` | `CREATE INDEX idx_analises_credito_cnpj ON public.analises_credito USING btree (cnpj) WHERE (cnpj IS NOT NULL)` |
| idx_analises_credito_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_analises_credito_empresa_id ON public.analises_credito USING btree (empresa_id)` |
| idx_analises_credito_status_created | btree | status, created_at | não | sim |  | `CREATE INDEX idx_analises_credito_status_created ON public.analises_credito USING btree (status, created_at DESC)` |


## Policies (RLS)

### `analises_credito_leitura_financeiro`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(auth.uid(), ARRAY['admin'::app_role, 'financeiro'::app_role]) AND empresa_acessivel(empresa_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_analises_credito_updated_at | BEFORE | UPDATE | ROW | enabled | public.tg_analises_credito_updated_at |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
