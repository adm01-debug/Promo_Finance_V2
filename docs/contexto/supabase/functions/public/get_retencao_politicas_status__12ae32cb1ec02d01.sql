CREATE OR REPLACE FUNCTION public.get_retencao_politicas_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_retorno jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'tabela', tabela,
    'coluna', coluna,
    'dias', dias,
    'ativo', ativo,
    'motivo', motivo
  ) ORDER BY tabela)
  INTO v_retorno
  FROM public.retencao_politicas;

  RETURN v_retorno;
END
$function$
