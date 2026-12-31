-- Desfaz 20261231224000_perfil_do_usuario_novo.sql
-- Os perfis já criados ficam: são dados de usuário.
BEGIN;

DROP TRIGGER IF EXISTS perfil_do_usuario_novo ON auth.users;
DROP FUNCTION IF EXISTS private.perfil_do_usuario_novo();

COMMIT;
