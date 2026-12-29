# public.registro_operacional

> Substituto nativo do "Deal/Tarefa no Bitrix24": cada linha é um fato da operação do Finance (análise tributária, SPED, anomalia, boleto, elisão).

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `titulo` | `text` | não |  |  |  |
| 5 | `resumo` | `text` | sim |  |  |  |
| 6 | `status` | `text` | não | `'aberto'::text` |  |  |
| 7 | `prioridade` | `text` | não | `'media'::text` |  |  |
| 8 | `origem_tabela` | `text` | sim |  |  |  |
| 9 | `origem_id` | `uuid` | sim |  |  |  |
| 10 | `valor` | `numeric` | sim |  |  |  |
| 11 | `dados` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 12 | `responsavel_id` | `uuid` | sim |  |  |  |
| 13 | `criado_por` | `uuid` | sim |  |  |  |
| 14 | `chave_unica` | `text` | sim |  |  | Idempotência: o mesmo fato publicado duas vezes devolve o mesmo registro (mesma ideia de chave_unica do barramento de eventos). |
| 15 | `concluido_em` | `timestamp with time zone` | sim |  |  |  |
| 16 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 17 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| registro_operacional_criado_por_fkey | FOREIGN KEY | `FOREIGN KEY (criado_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| registro_operacional_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| registro_operacional_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| registro_operacional_prioridade_check | CHECK | `CHECK (prioridade = ANY (ARRAY['baixa'::text, 'media'::text, 'alta'::text, 'urgente'::text]))` |  |  | sim |
| registro_operacional_responsavel_id_fkey | FOREIGN KEY | `FOREIGN KEY (responsavel_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| registro_operacional_status_check | CHECK | `CHECK (status = ANY (ARRAY['aberto'::text, 'em_andamento'::text, 'concluido'::text, 'cancelado'::text]))` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.registro_operacional_eventos | registro_operacional_eventos_registro_id_fkey | registro_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| registro_operacional_criado_por_idx | btree | criado_por | não | sim |  | `CREATE INDEX registro_operacional_criado_por_idx ON public.registro_operacional USING btree (criado_por)` |
| registro_operacional_empresa_chave_uidx | btree | empresa_id, chave_unica | sim | sim |  | `CREATE UNIQUE INDEX registro_operacional_empresa_chave_uidx ON public.registro_operacional USING btree (empresa_id, chave_unica)` |
| registro_operacional_empresa_idx | btree | empresa_id, criado_em | não | sim |  | `CREATE INDEX registro_operacional_empresa_idx ON public.registro_operacional USING btree (empresa_id, criado_em DESC)` |
| registro_operacional_origem_idx | btree | origem_tabela, origem_id | não | sim |  | `CREATE INDEX registro_operacional_origem_idx ON public.registro_operacional USING btree (origem_tabela, origem_id)` |
| registro_operacional_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX registro_operacional_pkey ON public.registro_operacional USING btree (id)` |
| registro_operacional_responsavel_idx | btree | responsavel_id | não | sim |  | `CREATE INDEX registro_operacional_responsavel_idx ON public.registro_operacional USING btree (responsavel_id)` |
| registro_operacional_tipo_idx | btree | tipo, status, criado_em | não | sim |  | `CREATE INDEX registro_operacional_tipo_idx ON public.registro_operacional USING btree (tipo, status, criado_em DESC)` |


## Policies (RLS)

### `registro_operacional_membro`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `empresa_acessivel(empresa_id)` |
| WITH CHECK | `empresa_acessivel(empresa_id)` |

### `so_leitura_nao_apaga`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AS has_any_role)` |
| WITH CHECK |  |

### `so_leitura_nao_insere`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `( SELECT has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AS has_any_role)` |

### `so_leitura_nao_muda`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AS has_any_role)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| registro_operacional_carimba | BEFORE | INSERT OR UPDATE | ROW | enabled | public.registro_operacional_carimba |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
