# Resgate de trabalho de agentes encontrado em bancos Docker orfaos

Estes arquivos **nao sao migrations** e **nao devem ser aplicados automaticamente**.
Cada `.sql` traz a definicao (DDL) de objetos que existiam em bancos de teste criados por agentes
(volumes Docker orfaos) e que **nao apareciam em nenhuma migration** deste repositorio nem de outro.

Foram preservados aqui para nao se perder nada antes da limpeza desses volumes. Muitos itens sao
sondas descartaveis (`dbg*`, `trg1`, `nova3`...). Outros podem ser trabalho real; revisar e, se for o
caso, transformar em migration propria.

Backup completo (esquema + dados logicos de todos os bancos auditados): `D:\Backups\docker-db-dumps-20261221`.

| Arquivo (hash do esquema) | Bancos que o continham | Objetos |
|---|---|---|
| `3932d39e9101.sql` | 1 | TRIGGER:set_updated_at_8dec7ce0a31888031a79, TRIGGER:set_updated_at_d93c3adef07f4b4861ed, TRIGGER:set_updated_at_0baf5861928358058458, TABLE:frontend_error_logs_2026_12, TRIGGER:set_updated_at_c6af87048e385d16c9ae, TRIGGER:set_updated_at_2c66c36d5e34d044e6d7, TRIGGER:set_updated_at_90a68e3386bf29750f15 |
| `570434b55ba0.sql` | 1 | TABLE:outbox_chamadas |
| `616441fa905d.sql` | 1 | TABLE:public_jobs_antes |
| `ae4e40a22144.sql` | 1 | TABLE:logs_tecnicos |
