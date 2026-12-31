-- Desfaz 20261231230000_e016_tela_da_alcada_mostra_os_nomes.sql
-- A tela volta a ler profiles direto (o que a RLS deixa: o próprio perfil).
BEGIN;

DROP FUNCTION IF EXISTS public.profiles_da_alcada();

COMMIT;
