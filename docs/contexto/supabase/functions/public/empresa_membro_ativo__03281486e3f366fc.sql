CREATE OR REPLACE FUNCTION public.empresa_membro_ativo(_empresa_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- apelido de compatibilidade: as policies antigas citam este nome
  SELECT public.empresa_acessivel(_empresa_id)
$function$
