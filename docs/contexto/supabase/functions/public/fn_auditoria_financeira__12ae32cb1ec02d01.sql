CREATE OR REPLACE FUNCTION public.fn_auditoria_financeira()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_old jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
  v_new jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
BEGIN
  IF TG_OP = 'UPDATE' AND v_old - 'updated_at' = v_new - 'updated_at' THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.auditoria_financeira
    (tabela, operacao, registro_id, empresa_id, dados_antigos, dados_novos, user_id)
  VALUES
    (TG_TABLE_NAME, TG_OP, (COALESCE(v_new, v_old) ->> 'id')::uuid,
     (COALESCE(v_new, v_old) ->> 'empresa_id')::uuid, v_old, v_new, auth.uid());
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'fn_auditoria_financeira falhou em % (%): % / %', TG_TABLE_NAME, TG_OP, SQLSTATE, SQLERRM;
  RETURN NULL;
END
$function$
