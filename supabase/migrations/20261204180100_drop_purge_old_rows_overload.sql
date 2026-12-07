-- Por quê: a sobrecarga purge_old_rows(text, text, integer) foi criada direto no banco,
-- fora das migrations, e faz DELETE sem lote e sem validar que a coluna é temporal.
-- Com o mesmo nome da versão canônica, a resolução de sobrecarga escolhe pelos tipos
-- passados: uma chamada com (text,text,integer) cai na versão frágil. O drift foi
-- documentado em 20260826050000_revoke_execute_authenticated_e09.sql, que só revogou
-- o privilégio. cleanup_log_tables e todos os chamadores usam a variante regclass;
-- nenhuma referência no repositório usa a assinatura de 3 argumentos.
-- Reversão: recriar a função pelo texto de pg_get_functiondef (transcrito na PR).
DROP FUNCTION IF EXISTS public.purge_old_rows(text, text, integer);
NOTIFY pgrst, 'reload schema';
