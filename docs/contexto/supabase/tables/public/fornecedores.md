# public.fornecedores

> Dicionário estrutural de public.fornecedores (tabela). Chave primária declarada: id. Restrições declaradas no catálogo: UNIQUE (cnpj); FOREIGN KEY (empresa_id) REFERENCES empresas(id); PRIMARY KEY (id); FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE. A finalidade de negócio não está formalizada além do nome da relação e de suas colunas; não inferir regras adicionais. Comentário anterior no catálogo: nenhum

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| usada por views | public.vw_contas_pagar_painel |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `uuid_generate_v4()` |  | Dicionário estrutural da coluna id em public.fornecedores. Papel funcional indicado pelo identificador: id; o catálogo não especifica significado adicional. Tipo: uuid. Nulabilidade: NOT NULL. Geração: não declarada como gerada. Default: uuid_generate_v4(). Valores de enum: não aplicável. Restrições que envolvem a coluna: PRIMARY KEY (id). Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 2 | `razao_social` | `character varying(255)` | não |  |  | Dicionário estrutural da coluna razao_social em public.fornecedores. Papel funcional indicado pelo identificador: razao_social; o catálogo não especifica significado adicional. Tipo: character varying(255). Nulabilidade: NOT NULL. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 3 | `cnpj` | `character varying(20)` | sim |  |  | Dicionário estrutural da coluna cnpj em public.fornecedores. Papel funcional indicado pelo identificador: cnpj; o catálogo não especifica significado adicional. Tipo: character varying(20). Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: UNIQUE (cnpj). Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 4 | `user_id` | `uuid` | sim |  |  | Dicionário estrutural da coluna user_id em public.fornecedores. Papel funcional indicado pelo identificador: user_id; o catálogo não especifica significado adicional. Tipo: uuid. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 5 | `created_at` | `timestamp with time zone` | sim | `now()` |  | Dicionário estrutural da coluna created_at em public.fornecedores. Papel funcional indicado pelo identificador: created_at; o catálogo não especifica significado adicional. Tipo: timestamp with time zone. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: now(). Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Instante temporal com fuso; PostgreSQL não preserva o nome original do fuso. Comentário anterior no catálogo: nenhum |
| 6 | `updated_at` | `timestamp with time zone` | sim | `now()` |  | Dicionário estrutural da coluna updated_at em public.fornecedores. Papel funcional indicado pelo identificador: updated_at; o catálogo não especifica significado adicional. Tipo: timestamp with time zone. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: now(). Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Instante temporal com fuso; PostgreSQL não preserva o nome original do fuso. Comentário anterior no catálogo: nenhum |
| 7 | `nome_fantasia` | `text` | sim |  |  | Dicionário estrutural da coluna nome_fantasia em public.fornecedores. Papel funcional indicado pelo identificador: nome_fantasia; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 8 | `ativo` | `boolean` | não | `true` |  | Dicionário estrutural da coluna ativo em public.fornecedores. Papel funcional indicado pelo identificador: ativo; o catálogo não especifica significado adicional. Tipo: boolean. Nulabilidade: NOT NULL. Geração: não declarada como gerada. Default: true. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 9 | `cidade` | `text` | sim |  |  | Dicionário estrutural da coluna cidade em public.fornecedores. Papel funcional indicado pelo identificador: cidade; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 10 | `cnpj_cpf` | `text` | sim |  |  | Dicionário estrutural da coluna cnpj_cpf em public.fornecedores. Papel funcional indicado pelo identificador: cnpj_cpf; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 11 | `contato` | `text` | sim |  |  | Dicionário estrutural da coluna contato em public.fornecedores. Papel funcional indicado pelo identificador: contato; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 12 | `email` | `text` | sim |  |  | Dicionário estrutural da coluna email em public.fornecedores. Papel funcional indicado pelo identificador: email; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 13 | `endereco` | `text` | sim |  |  | Dicionário estrutural da coluna endereco em public.fornecedores. Papel funcional indicado pelo identificador: endereco; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 14 | `estado` | `text` | sim |  |  | Dicionário estrutural da coluna estado em public.fornecedores. Papel funcional indicado pelo identificador: estado; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 15 | `limite_credito` | `numeric` | sim | `0` |  | Dicionário estrutural da coluna limite_credito em public.fornecedores. Papel funcional indicado pelo identificador: limite_credito; o catálogo não especifica significado adicional. Tipo: numeric. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: 0. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Convenção previamente confirmada para valores monetários: reais (BRL), em unidades monetárias e não centavos; aplicar somente quando o campo representar valor monetário. Comentário anterior no catálogo: nenhum |
| 16 | `nome` | `text` | sim |  |  | Dicionário estrutural da coluna nome em public.fornecedores. Papel funcional indicado pelo identificador: nome; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 17 | `observacoes` | `text` | sim |  |  | Dicionário estrutural da coluna observacoes em public.fornecedores. Papel funcional indicado pelo identificador: observacoes; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 18 | `ramo_atividade` | `text` | sim |  |  | Dicionário estrutural da coluna ramo_atividade em public.fornecedores. Papel funcional indicado pelo identificador: ramo_atividade; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 19 | `score` | `numeric` | sim | `0` |  | Dicionário estrutural da coluna score em public.fornecedores. Papel funcional indicado pelo identificador: score; o catálogo não especifica significado adicional. Tipo: numeric. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: 0. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Unidade, escala ou interpretação de negócio não determinadas pelo tipo PostgreSQL; usar apenas limites explicitamente registrados nas restrições. Comentário anterior no catálogo: nenhum |
| 20 | `telefone` | `text` | sim |  |  | Dicionário estrutural da coluna telefone em public.fornecedores. Papel funcional indicado pelo identificador: telefone; o catálogo não especifica significado adicional. Tipo: text. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: nenhuma. Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 21 | `empresa_id` | `uuid` | sim |  |  | Dicionário estrutural da coluna empresa_id em public.fornecedores. Papel funcional indicado pelo identificador: empresa_id; o catálogo não especifica significado adicional. Tipo: uuid. Nulabilidade: NULL permitido. Geração: não declarada como gerada. Default: nenhum. Valores de enum: não aplicável. Restrições que envolvem a coluna: FOREIGN KEY (empresa_id) REFERENCES empresas(id). Não há domínio enumerado imposto pelo banco quando nenhuma restrição ou enum é listada. Comentário anterior no catálogo: nenhum |
| 22 | `deleted_at` | `timestamp with time zone` | sim |  |  | Arquivamento (FIN-12). NULL = ativo. Nunca apagar o registro: preserva o histórico de compras. |
| 23 | `singu_empresa_id` | `uuid` | sim |  |  | Empresa correspondente no Singu, que é o dono do cadastro. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fornecedores_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| fornecedores_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fornecedores_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| private.fornecedor_chaves | fornecedor_chaves_fornecedor_id_fkey | fornecedor_id | CASCADE |
| public.asaas_transfers | asaas_transfers_fornecedor_id_fkey | fornecedor_id | NO ACTION |
| public.contas_pagar | contas_pagar_fornecedor_id_fkey | fornecedor_id | SET NULL |
| public.contratos | contratos_fornecedor_id_fkey | fornecedor_id | SET NULL |
| public.creditos_tributarios | creditos_tributarios_fornecedor_id_fkey | fornecedor_id | SET NULL |
| public.fornecedor_chaves_pix | fornecedor_chaves_pix_fornecedor_id_fkey | fornecedor_id | RESTRICT |
| public.fornecedor_creditos | fornecedor_creditos_fornecedor_id_fkey | fornecedor_id | NO ACTION |
| public.pagamento_solicitado_parcelas | pagamento_solicitado_parcelas_fornecedor_id_fkey | fornecedor_id | NO ACTION |
| public.pedidos_compra | pedidos_compra_fornecedor_id_fkey | fornecedor_id | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fornecedores_empresa_cnpj_key | btree | cnpj | sim | sim |  | `CREATE UNIQUE INDEX fornecedores_empresa_cnpj_key ON public.fornecedores USING btree (COALESCE(empresa_id, '00000000-0000-0000-0000-000000000000'::uuid), cnpj)` |
| fornecedores_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fornecedores_pkey ON public.fornecedores USING btree (id)` |
| fornecedores_singu_empresa_key | btree | empresa_id, singu_empresa_id | sim | sim | `(singu_empresa_id IS NOT NULL)` | `CREATE UNIQUE INDEX fornecedores_singu_empresa_key ON public.fornecedores USING btree (empresa_id, singu_empresa_id) WHERE (singu_empresa_id IS NOT NULL)` |
| idx_fornecedores_ativo | btree | ativo | não | sim |  | `CREATE INDEX idx_fornecedores_ativo ON public.fornecedores USING btree (ativo)` |
| idx_fornecedores_ativos | btree | empresa_id | não | sim | `(deleted_at IS NULL)` | `CREATE INDEX idx_fornecedores_ativos ON public.fornecedores USING btree (empresa_id) WHERE (deleted_at IS NULL)` |
| idx_fornecedores_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_fornecedores_empresa_id ON public.fornecedores USING btree (empresa_id)` |
| idx_fornecedores_razao_social | btree | razao_social | não | sim |  | `CREATE INDEX idx_fornecedores_razao_social ON public.fornecedores USING btree (razao_social)` |
| idx_fornecedores_user_id | btree | user_id | não | sim |  | `CREATE INDEX idx_fornecedores_user_id ON public.fornecedores USING btree (user_id)` |


## Policies (RLS)

### `fornecedores_tenant_manage`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND empresa_acessivel(empresa_id))` |
| WITH CHECK | `(has_any_role(( SELECT auth.uid() AS uid), ARRAY['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role]) AND empresa_acessivel(empresa_id))` |

### `fornecedores_tenant_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `empresa_acessivel(empresa_id)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| set_updated_at_d05a1e8f4af4f67d1bb5 | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trg_fornecedor_do_singu_nao_se_edita | BEFORE | INSERT OR UPDATE | ROW | enabled | private.fornecedor_do_singu_nao_se_edita |
| trg_fornecedor_guarda_chaves | AFTER | INSERT OR UPDATE | ROW | enabled | private.fornecedor_guarda_chaves |
| trg_fornecedor_recebe_chave_singu_i | AFTER | INSERT | ROW | enabled | private.fornecedor_recebe_chave_singu |
| trg_fornecedor_recebe_chave_singu_u | AFTER | UPDATE | ROW | enabled | private.fornecedor_recebe_chave_singu |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
