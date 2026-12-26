CREATE OR REPLACE FUNCTION public.eventos_painel_destino_ativar(p_nome text, p_ativo boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_user_admin() then
    raise exception 'barramento: somente admin' using errcode = '42501';
  end if;
  return public.eventos_destino_ativar(p_nome, p_ativo);
end;
$function$
