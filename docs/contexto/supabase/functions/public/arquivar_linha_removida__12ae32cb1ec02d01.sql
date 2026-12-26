CREATE OR REPLACE FUNCTION public.arquivar_linha_removida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  INSERT INTO public.registros_arquivados (tabela, registro_id, dados, arquivado_por)
  VALUES (TG_TABLE_NAME, OLD.id, to_jsonb(OLD), auth.uid());
  RETURN OLD;
END;
$function$
