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
| 32 | `cliente_novo` | `boolean` | não | `true` |  | Cliente novo exige sinal definido pelo Financeiro. Padrão true: sem informação do Champions, o campo é cobrado. |
| 33 | `sinal_percentual` | `numeric(5,2)` | sim |  |  | Percentual de sinal definido caso a caso pelo Financeiro (DD-28). Nunca sugerido nem calculado pelo sistema. |
| 34 | `modo_fiscal` | `text` | sim |  |  | remessa_e_venda_apos_entrega \| venda_na_saida. Definido por pedido pelo Financeiro com o vendedor. |
| 35 | `modo_fiscal_sugerido` | `text` | sim |  |  |  |
| 36 | `modo_fiscal_alinhado` | `boolean` | não | `false` |  | O analista confirmou que combinou o modo fiscal com o vendedor. |
| 37 | `modo_fiscal_versao` | `integer` | não | `0` |  |  |
| 38 | `modo_fiscal_callback_status` | `text` | não | `'nao_aplicavel'::text` |  |  |
| 39 | `modo_fiscal_callback_erro` | `text` | sim |  |  |  |
| 40 | `margem_multiplo_custo` | `numeric(10,4)` | sim |  |  |  |
| 41 | `margem_abaixo_de_2x` | `boolean` | sim |  |  |  |
| 42 | `aprovacao_comercial` | `jsonb` | sim |  |  | Aprovação do Coordenador Comercial para margem abaixo de 2x, com o motivo. Informa a decisão; não a substitui. |
| 43 | `motivo_recusa` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| analises_credito_callback_check | CHECK | `CHECK (callback_status = ANY (ARRAY['pendente'::text, 'enviado'::text, 'falhou'::text, 'nao_aplicavel'::text]))` |  |  | sim |
| analises_credito_cliente_id_fkey | FOREIGN KEY | `FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| analises_credito_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| analises_credito_modo_fiscal_callback_check | CHECK | `CHECK (modo_fiscal_callback_status = ANY (ARRAY['nao_aplicavel'::text, 'pendente'::text, 'enviado'::text, 'falhou'::text]))` |  |  | sim |
| analises_credito_modo_fiscal_check | CHECK | `CHECK (modo_fiscal IS NULL OR (modo_fiscal = ANY (ARRAY['remessa_e_venda_apos_entrega'::text, 'venda_na_saida'::text])))` |  |  | sim |
| analises_credito_modo_fiscal_sugerido_check | CHECK | `CHECK (modo_fiscal_sugerido IS NULL OR (modo_fiscal_sugerido = ANY (ARRAY['remessa_e_venda_apos_entrega'::text, 'venda_na_saida'::text])))` |  |  | sim |
| analises_credito_motivo_recusa_check | CHECK | `CHECK (motivo_recusa IS NULL OR (motivo_recusa = ANY (ARRAY['credito'::text, 'margem'::text, 'outro'::text])))` |  |  | sim |
| analises_credito_origem_ref_key | UNIQUE | `UNIQUE (origem, referencia_externa)` |  |  | sim |
| analises_credito_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| analises_credito_sinal_percentual_check | CHECK | `CHECK (sinal_percentual IS NULL OR sinal_percentual > 0::numeric AND sinal_percentual <= 100::numeric)` |  |  | sim |
| analises_credito_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'em_analise'::text, 'aprovado'::text, 'reprovado'::text]))` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.analises_credito_historico | analises_credito_historico_analise_id_fkey | analise_id | RESTRICT |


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
| trg_analises_credito_exige_campos | BEFORE | INSERT OR UPDATE | ROW | enabled | private.analises_credito_exige_campos |
| trg_analises_credito_historico | AFTER | UPDATE | ROW | enabled | private.analises_credito_grava_historico |
| trg_analises_credito_updated_at | BEFORE | UPDATE | ROW | enabled | public.tg_analises_credito_updated_at |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
