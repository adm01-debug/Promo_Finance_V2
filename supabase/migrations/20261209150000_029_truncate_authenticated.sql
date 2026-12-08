-- Etapa 029 / P100-029 — authenticated tem TRUNCATE em todas as tabelas de
-- public (283). RLS não cobre TRUNCATE: qualquer sessão autenticada, com um
-- único comando, esvazia qualquer tabela do financeiro.
--
-- Revoga TRUNCATE (e REFERENCES) de authenticated e anon em TODA tabela e
-- view de public; INSERT/UPDATE/DELETE/SELECT seguem como estão, porque os
-- grants são por tabela e há tabelas em que o acesso legítimo depende deles.
-- service_role mantém os seus (uso das edge functions).
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.oid::regclass AS rel
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  LOOP
    EXECUTE format('REVOKE TRUNCATE, REFERENCES, TRIGGER ON %s FROM authenticated, anon', r.rel);
  END LOOP;
END
$$;
