# public.asaas_transfers

> Dicionário estrutural de public.asaas_transfers (tabela). Chave primária declarada: id. Restrições declaradas no catálogo: UNIQUE (asaas_id); PRIMARY KEY (id); FOREIGN KEY (user_id) REFERENCES auth.users(id). A finalidade de negócio não está formalizada além do nome da relação e de suas colunas; não inferir regras adicionais. Comentário anterior no catálogo: nenhum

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
| usada por views | public.vw_transferencias_painel |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  | Dicionário estrutural da coluna id em public.asaas_transfers. Papel funcional indicado pelo identificador: id; o catálogo não especifica significado adicional. Tipo: uuid. Nulabilidade: NOT NULL. Geração: não declarada como gerada. Default: gen_random_uuid(). Valores de enum: não aplicável. Restrições que envolvem a coluna: PRIMARY KEY (id). Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 2 | `empresa_id` | `uuid` | sim |  |  | Dicionário estrutural da coluna empresa_id em public.asaas_transfers. Papel funcional indicado pelo identificador: empresa_id; o catálogo não especifica significado adicional. Tipo: uuid. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 3 | `asaas_id` | `text` | sim |  |  | Dicionário estrutural da coluna asaas_id em public.asaas_transfers. Papel funcional indicado pelo identificador: asaas_id; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: UNIQUE (asaas_id). Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 4 | `valor` | `numeric(14,2)` | sim | `0` |  | Dicionário estrutural da coluna valor em public.asaas_transfers. Papel funcional indicado pelo identificador: valor; o catálogo não especifica significado adicional. Tipo: numeric(14,2). Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: 0. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 5 | `chave_pix` | `text` | sim |  |  | Dicionário estrutural da coluna chave_pix em public.asaas_transfers. Papel funcional indicado pelo identificador: chave_pix; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 6 | `tipo_chave` | `text` | sim |  |  | Dicionário estrutural da coluna tipo_chave em public.asaas_transfers. Papel funcional indicado pelo identificador: tipo_chave; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 7 | `descricao` | `text` | sim |  |  | Dicionário estrutural da coluna descricao em public.asaas_transfers. Papel funcional indicado pelo identificador: descricao; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 8 | `status` | `text` | sim | `'PENDING'::text` |  | Dicionário estrutural da coluna status em public.asaas_transfers. Papel funcional indicado pelo identificador: status; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: 'PENDING'::text. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 9 | `idempotency_key` | `text` | sim |  |  | Dicionário estrutural da coluna idempotency_key em public.asaas_transfers. Papel funcional indicado pelo identificador: idempotency_key; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 10 | `metadata` | `jsonb` | sim | `'{}'::jsonb` |  | Dicionário estrutural da coluna metadata em public.asaas_transfers. Papel funcional indicado pelo identificador: metadata; o catálogo não especifica significado adicional. Tipo: jsonb. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: '{}'::jsonb. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. JSONB; as chaves e o contrato do documento não são definidos pelo tipo, salvo restrições listadas. Comentário anterior no catálogo: nenhum |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  | Dicionário estrutural da coluna created_at em public.asaas_transfers. Papel funcional indicado pelo identificador: created_at; o catálogo não especifica significado adicional. Tipo: timestamp with time zone. Nulabilidade: NOT NULL. Geração: não declarada como gerada. Default: now(). Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Instante temporal com fuso; PostgreSQL não preserva o nome original do fuso. Comentário anterior no catálogo: nenhum |
| 12 | `updated_at` | `timestamp with time zone` | não | `now()` |  | Dicionário estrutural da coluna updated_at em public.asaas_transfers. Papel funcional indicado pelo identificador: updated_at; o catálogo não especifica significado adicional. Tipo: timestamp with time zone. Nulabilidade: NOT NULL. Geração: não declarada como gerada. Default: now(). Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Instante temporal com fuso; PostgreSQL não preserva o nome original do fuso. Comentário anterior no catálogo: nenhum |
| 13 | `transaction_receipt_url` | `text` | sim |  |  | Dicionário estrutural da coluna transaction_receipt_url em public.asaas_transfers. Papel funcional indicado pelo identificador: transaction_receipt_url; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 14 | `user_id` | `uuid` | sim |  |  | Dicionário estrutural da coluna user_id em public.asaas_transfers. Papel funcional indicado pelo identificador: user_id; o catálogo não especifica significado adicional. Tipo: uuid. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: FOREIGN KEY (user_id) REFERENCES auth.users(id). Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 15 | `conta_pagar_id` | `uuid` | sim |  |  |  |
| 16 | `fornecedor_id` | `uuid` | sim |  |  |  |
| 17 | `fornecedor_chave_pix_id` | `uuid` | sim |  |  |  |
| 18 | `comprovante_storage_path` | `text` | sim |  |  | RB-012: caminho do comprovante oficial do Asaas no bucket privado comprovantes-financeiro. |
| 19 | `comprovante_sha256` | `text` | sim |  |  |  |
| 20 | `comprovante_mime` | `text` | sim |  |  |  |
| 21 | `comprovante_tamanho_bytes` | `integer` | sim |  |  |  |
| 22 | `comprovante_guardado_em` | `timestamp with time zone` | sim |  |  |  |
| 23 | `pagamento_efetuado_evento_id` | `uuid` | sim |  |  | RB-012: evento_id do pagamento.efetuado publicado para esta transferência (null = ainda não publicado). |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| asaas_transfers_asaas_id_key | UNIQUE | `UNIQUE (asaas_id)` |  |  | sim |
| asaas_transfers_conta_pagar_id_fkey | FOREIGN KEY | `FOREIGN KEY (conta_pagar_id) REFERENCES contas_pagar(id)` | NO ACTION | NO ACTION | sim |
| asaas_transfers_fornecedor_chave_pix_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_chave_pix_id) REFERENCES fornecedor_chaves_pix(id)` | NO ACTION | NO ACTION | sim |
| asaas_transfers_fornecedor_id_fkey | FOREIGN KEY | `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)` | NO ACTION | NO ACTION | sim |
| asaas_transfers_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| asaas_transfers_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| asaas_transfers_asaas_id_key | btree | asaas_id | sim | sim |  | `CREATE UNIQUE INDEX asaas_transfers_asaas_id_key ON public.asaas_transfers USING btree (asaas_id)` |
| asaas_transfers_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX asaas_transfers_pkey ON public.asaas_transfers USING btree (id)` |
| idx_asaas_transfers_conta_pagar_id | btree | conta_pagar_id | não | sim |  | `CREATE INDEX idx_asaas_transfers_conta_pagar_id ON public.asaas_transfers USING btree (conta_pagar_id)` |
| idx_asaas_transfers_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_asaas_transfers_empresa_id ON public.asaas_transfers USING btree (empresa_id)` |
| idx_asaas_transfers_fornecedor_chave_pix_id | btree | fornecedor_chave_pix_id | não | sim |  | `CREATE INDEX idx_asaas_transfers_fornecedor_chave_pix_id ON public.asaas_transfers USING btree (fornecedor_chave_pix_id)` |
| idx_asaas_transfers_fornecedor_dia | btree | fornecedor_id, created_at | não | sim |  | `CREATE INDEX idx_asaas_transfers_fornecedor_dia ON public.asaas_transfers USING btree (fornecedor_id, created_at)` |
| idx_asaas_transfers_idempotency | btree | empresa_id, idempotency_key | sim | sim |  | `CREATE UNIQUE INDEX idx_asaas_transfers_idempotency ON public.asaas_transfers USING btree (empresa_id, idempotency_key) NULLS NOT DISTINCT` |
| idx_asaas_transfers_user_id | btree | user_id | não | sim |  | `CREATE INDEX idx_asaas_transfers_user_id ON public.asaas_transfers USING btree (user_id)` |


## Policies (RLS)

### `Admins can insert transfers`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |

### `Admins can update transfers`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `empresa_acessivel(empresa_id)` |
| WITH CHECK | `empresa_acessivel(empresa_id)` |

### `asaas_transfers_empresa_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `empresa_acessivel(empresa_id)` |
| WITH CHECK |  |

### `asaas_transfers_tenant_rw`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT ( SELECT auth.uid() AS uid) AS uid), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |
| WITH CHECK | `(has_role(( SELECT ( SELECT auth.uid() AS uid) AS uid), 'admin'::app_role) AND empresa_acessivel(empresa_id))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| set_updated_at_750f942dec954ad99332 | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trg_pix_entra_no_caixa | AFTER | INSERT OR UPDATE | ROW | enabled | private.pix_entra_no_caixa |
| trg_transferencia_dentro_do_devido | BEFORE | INSERT | ROW | enabled | private.pagamento_dentro_do_devido |
| trg_transferencia_falha_nao_realizado | AFTER | UPDATE | ROW | enabled | private.transferencia_falha_abre_nao_realizado |
| trg_transferencia_refaz_encerramento | AFTER | UPDATE | ROW | enabled | private.refaz_encerramento |
| trg_transferencia_so_pelo_servidor | BEFORE | INSERT OR DELETE OR UPDATE | ROW | enabled | private.transferencia_so_pelo_servidor |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
