-- Usuário novo nasce com perfil [DDL]
--
-- O convite (`convidar-usuario`) e o login SSO contam com um gatilho em auth.users que cria a linha em `profiles`.
-- Esse gatilho existe nas migrations antigas e não existe em produção: quem é convidado recebe o papel e fica sem perfil.
--
-- Só o perfil: papel e empresa continuam vindo de quem convida. Se o perfil falhar, o usuário é criado mesmo assim.

CREATE OR REPLACE FUNCTION private.perfil_do_usuario_novo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, user_id, email, full_name)
  VALUES (NEW.id, NEW.id, NEW.email, COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), NEW.email))
  ON CONFLICT DO NOTHING;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'perfil do usuário % não foi criado: %', NEW.id, SQLERRM;
  RETURN NULL;
END
$function$;

REVOKE ALL ON FUNCTION private.perfil_do_usuario_novo() FROM PUBLIC, anon, authenticated;

-- O nome vem depois de `on_auth_user_created` na ordem alfabética: onde o antigo existe, ele roda antes.
DROP TRIGGER IF EXISTS perfil_do_usuario_novo ON auth.users;
CREATE TRIGGER perfil_do_usuario_novo
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.perfil_do_usuario_novo();

-- Quem já ficou sem perfil (2 usuários em 2026-12-31).
INSERT INTO public.profiles (id, user_id, email, full_name)
SELECT u.id, u.id, u.email, COALESCE(NULLIF(btrim(u.raw_user_meta_data ->> 'full_name'), ''), u.email)
  FROM auth.users u
 WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT DO NOTHING;
