CREATE OR REPLACE FUNCTION public.eventos_painel_reprocessar_entrada(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_user_admin() then
    raise exception 'barramento: somente admin' using errcode = '42501';
  end if;
  if not public.eventos_reprocessar_entrada(p_evento_id) then
    raise exception 'barramento: evento % não está na caixa de entrada', p_evento_id
      using errcode = '22023';
  end if;
  return exists (select 1 from public.evento_inbox i
                  where i.evento_id = p_evento_id and i.processado_em is not null);
end;
$function$
