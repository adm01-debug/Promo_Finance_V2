CREATE OR REPLACE FUNCTION public.listar_auditoria_reset_senha(p_limite integer DEFAULT 100)
 RETURNS TABLE(id uuid, user_email text, token_final text, emitido_em timestamp with time zone, expira_em timestamp with time zone, usado_em timestamp with time zone, ip_origem text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'acesso_negado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT t.id, u.email::text, right(t.token_hash, 6), t.created_at, t.expires_at, t.used_at, host(t.ip_address)
    FROM public.password_reset_tokens t
    LEFT JOIN auth.users u ON u.id = t.user_id
   ORDER BY t.created_at DESC NULLS LAST
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END;
$function$
