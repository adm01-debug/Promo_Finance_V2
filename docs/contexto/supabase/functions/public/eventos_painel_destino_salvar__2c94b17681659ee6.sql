CREATE OR REPLACE FUNCTION public.eventos_painel_destino_salvar(p_nome text, p_url text, p_tipos text[], p_segredo_env text, p_ativo boolean DEFAULT true, p_max_tentativas integer DEFAULT 8)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_user_admin() then
    raise exception 'barramento: somente admin' using errcode = '42501';
  end if;
  return public.eventos_destino_salvar(p_nome, p_url, p_tipos, p_segredo_env,
                                       coalesce(p_ativo, true), coalesce(p_max_tentativas, 8));
end;
$function$
