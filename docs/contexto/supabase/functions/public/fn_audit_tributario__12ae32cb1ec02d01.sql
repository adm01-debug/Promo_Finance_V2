CREATE OR REPLACE FUNCTION public.fn_audit_tributario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_acao public.auditoria_tributaria.acao%TYPE := lower(TG_OP);
BEGIN
  INSERT INTO public.auditoria_tributaria
    (empresa_id, user_id, user_email, acao, entidade_tipo, entidade_id,
     payload_anterior, payload_novo, criado_em)
  VALUES (
    COALESCE(NEW.empresa_id, OLD.empresa_id), auth.uid(), (auth.jwt() ->> 'email'),
    v_acao, TG_TABLE_NAME, COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END,
    now()
  );
  RETURN COALESCE(NEW, OLD);
END;
$function$
