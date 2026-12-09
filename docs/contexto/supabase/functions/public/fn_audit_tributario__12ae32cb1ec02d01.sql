CREATE OR REPLACE FUNCTION public.fn_audit_tributario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  INSERT INTO public.auditoria_tributaria
    (empresa_id, user_id, user_email, acao, entidade_tipo, entidade_id,
     payload_anterior, payload_novo, criado_em)
  VALUES (
    COALESCE(NEW.empresa_id, OLD.empresa_id),
    auth.uid(),
    (auth.jwt() ->> 'email'),
    lower(TG_OP)::public.acao_auditoria_tributaria,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END,
    now()
  );
  RETURN COALESCE(NEW, OLD);
END;
$function$
