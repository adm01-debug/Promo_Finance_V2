CREATE OR REPLACE FUNCTION private.papel_alcada_vincula_empresas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
  SELECT NEW.user_id, adm.empresa_id, 'financeiro', true
    FROM public.user_empresas adm
    JOIN public.empresas e ON e.id = adm.empresa_id AND e.ativo
    JOIN auth.users u ON u.id = NEW.user_id AND u.email NOT ILIKE '%.invalid'
   WHERE adm.user_id = auth.uid() AND adm.ativo AND adm.role = 'admin'
  ON CONFLICT (user_id, empresa_id) DO NOTHING;
  RETURN NULL;
END
$function$
