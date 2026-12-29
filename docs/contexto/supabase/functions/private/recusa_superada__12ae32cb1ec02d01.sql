CREATE OR REPLACE FUNCTION private.recusa_superada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc uuid := private.oc_do_evento(NEW.ids, NEW.dados);
BEGIN
  IF v_oc IS NULL THEN
    RETURN NULL;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
  UPDATE public.alertas SET lido = true, status = 'resolvido'
   WHERE tipo = 'aviso_recusado' AND status IS DISTINCT FROM 'resolvido' AND metadata ->> 'tipo' = NEW.tipo
     AND metadata ->> 'assunto' = private.assunto_do_aviso(NEW.ids, NEW.dados)
     AND ((metadata ->> 'ocorrido_em')::timestamptz, (metadata ->> 'recebido_em')::timestamptz) < (LEAST(NEW.ocorrido_em, NEW.recebido_em), NEW.recebido_em);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Aceitar o aviso vale mais que fechar o alerta.
  RAISE WARNING 'aviso_recusado: alerta superado pelo aviso % não fechou: %', NEW.evento_id, SQLERRM;
  RETURN NULL;
END
$function$
