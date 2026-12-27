CREATE OR REPLACE FUNCTION private.vincular_criador_empresa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_usuario uuid := auth.uid();
  v_papel public.app_role;
BEGIN
  IF v_usuario IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.has_role(v_usuario, 'admin'::public.app_role) THEN
    v_papel := 'admin';
  ELSIF public.has_role(v_usuario, 'financeiro'::public.app_role) THEN
    v_papel := 'financeiro';
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.user_empresas (user_id, empresa_id, role)
  VALUES (v_usuario, NEW.id, v_papel)
  ON CONFLICT (user_id, empresa_id) DO NOTHING;

  RETURN NEW;
END;
$function$
