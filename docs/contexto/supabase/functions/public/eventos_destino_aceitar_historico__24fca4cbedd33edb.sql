CREATE OR REPLACE FUNCTION public.eventos_destino_aceitar_historico(p_nome text, p_aceita boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.evento_destinos set aceita_historico = p_aceita where nome = btrim(p_nome) and p_aceita is not null;
  if not found then
    raise exception 'destino_inexistente: %', p_nome using errcode = '22023';
  end if;
  return p_aceita;
end;
$function$
