CREATE OR REPLACE FUNCTION private.conta_assinaturas(p_solicitacao_id uuid, p_dupla boolean)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT count(DISTINCT a.user_id)::int FROM public.aprovacao_assinaturas a
   WHERE a.solicitacao_id = p_solicitacao_id AND (NOT p_dupla OR a.como = 'substituto')
$function$
