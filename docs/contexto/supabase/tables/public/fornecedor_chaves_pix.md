# public.fornecedor_chaves_pix

> Chave PIX do fornecedor. O PIX só sai para a chave validada (videochamada gravada registrada) e cadastrada há 24 h ou mais. Ver reservar_pix_fornecedor.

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
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `fornecedor_id` | `uuid` | não |  |  |  |
| 4 | `chave_pix` | `text` | não |  |  |  |
| 5 | `tipo_chave` | `text` | não |  |  |  |
| 6 | `titular_documento` | `text` | não |  |  |  |
| 7 | `status` | `text` | não | `'pendente'::text` |  |  |
| 8 | `cadastrada_por` | `uuid` | não |  |  |  |
| 9 | `cadastrada_em` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `video_validacao_ref` | `text` | sim |  |  | Link ou caminho do arquivo da videochamada gravada com o fornecedor. |
| 11 | `validada_por` | `uuid` | sim |  |  |  |
| 12 | `validada_em` | `timestamp with time zone` | sim |  |  |  |
| 13 | `revogada_por` | `uuid` | sim |  |  |  |
| 14 | `revogada_em` | `timestamp with time zone` | sim |  |  |  |
| 15 | `motivo_revogacao` | `text` | sim |  |  |  |
| 16 | `singu_chave_pix_id` | `uuid` | sim |  |  | Chave que veio validada do Singu. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedor_chaves_pix_chave_pix_check | CHECK | `CHECK (length(btrim(chave_pix)) > 0)` |  |  | sim |
| fornecedor_chaves_pix_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| fornecedor_chaves_pix_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| fornecedor_chaves_pix_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fornecedor_chaves_pix_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'validada'::text, 'revogada'::text]))` |  |  | sim |
| fornecedor_chaves_pix_tipo_chave_check | CHECK | `CHECK (tipo_chave = ANY (ARRAY['CPF'::text, 'CNPJ'::text, 'EMAIL'::text, 'PHONE'::text, 'EVP'::text]))` |  |  | sim |
| fornecedor_chaves_pix_titular_documento_check | CHECK | `CHECK (titular_documento ~ '^[0-9]{11}$\|^[0-9A-Z]{12}[0-9]{2}$'::text)` |  |  | sim |
| fornecedor_chaves_pix_validacao_completa | CHECK | `CHECK (status <> 'validada'::text OR length(btrim(COALESCE(video_validacao_ref, ''::text))) > 0 AND validada_por IS NOT NULL AND validada_em IS NOT NULL)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.asaas_transfers | asaas_transfers_fornecedor_chave_pix_id_fkey | fornecedor_chave_pix_id | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedor_chaves_pix_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX fornecedor_chaves_pix_empresa_id ON public.fornecedor_chaves_pix USING btree (empresa_id)` |
| fornecedor_chaves_pix_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fornecedor_chaves_pix_pkey ON public.fornecedor_chaves_pix USING btree (id)` |
| fornecedor_chaves_pix_uma_ativa | btree | fornecedor_id | sim | sim | `(status <> 'revogada'::text)` | `CREATE UNIQUE INDEX fornecedor_chaves_pix_uma_ativa ON public.fornecedor_chaves_pix USING btree (fornecedor_id) WHERE (status <> 'revogada'::text)` |


## Policies (RLS)

### `fornecedor_chaves_pix_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_acessivel(empresa_id) AND has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role]))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_chave_pix_do_singu | BEFORE | INSERT | ROW | enabled | private.chave_pix_do_singu |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
