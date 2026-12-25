# public.audit_logs_arquivo

> Arquivo frio da trilha de auditoria (FIN-13). Nada é apagado de audit_logs sem cópia aqui.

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
| 2 | `user_id` | `uuid` | sim |  |  |  |
| 3 | `action` | `text` | não |  |  |  |
| 4 | `table_name` | `text` | sim |  |  |  |
| 5 | `record_id` | `text` | sim |  |  |  |
| 6 | `old_data` | `jsonb` | sim |  |  |  |
| 7 | `new_data` | `jsonb` | sim |  |  |  |
| 8 | `details` | `text` | sim |  |  |  |
| 9 | `ip_address` | `text` | sim |  |  |  |
| 10 | `user_agent` | `text` | sim |  |  |  |
| 11 | `user_email` | `text` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `arquivado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

_nenhum_


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_audit_logs_arquivo_created | btree | created_at | não | sim |  | `CREATE INDEX idx_audit_logs_arquivo_created ON public.audit_logs_arquivo USING btree (created_at)` |
| uq_audit_logs_arquivo_id | btree | id | sim | sim |  | `CREATE UNIQUE INDEX uq_audit_logs_arquivo_id ON public.audit_logs_arquivo USING btree (id)` |


## Policies (RLS)

### `audit_logs_arquivo_select_admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
