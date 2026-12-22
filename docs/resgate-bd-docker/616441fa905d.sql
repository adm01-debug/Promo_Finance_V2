-- Resgatado de volume Docker orfao (esquema 616441fa905d); NAO e migration.
-- Itens: TABLE:public_jobs_antes
-- Bancos de origem (exemplos): 94485be08d80/fin (+0)

CREATE TABLE cron.public_jobs_antes (
    jobname text
);
ALTER TABLE ONLY cron.public_jobs_antes ALTER COLUMN jobname SET (pg_attver=47089736);
