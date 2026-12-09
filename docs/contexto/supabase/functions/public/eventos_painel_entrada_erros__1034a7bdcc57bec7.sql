CREATE OR REPLACE FUNCTION public.eventos_painel_entrada_erros(p_resolvidos boolean DEFAULT false, p_limite integer DEFAULT 100)
 RETURNS TABLE(evento_id uuid, tipo text, erro text, tentativas integer, primeiro_em timestamp with time zone, ultimo_em timestamp with time zone, resolvido_em timestamp with time zone, origem text, recebido_em timestamp with time zone, processado_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT x.evento_id, x.tipo, x.erro, x.tentativas,
         x.primeiro_em, x.ultimo_em, x.resolvido_em,
         i.origem, i.recebido_em, i.processado_em
    FROM public.evento_inbox_erros x
    LEFT JOIN public.evento_inbox i ON i.evento_id = x.evento_id
   WHERE COALESCE(p_resolvidos, false) OR x.resolvido_em IS NULL
   ORDER BY x.ultimo_em DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END
$function$
