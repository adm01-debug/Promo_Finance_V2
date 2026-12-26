CREATE OR REPLACE FUNCTION public.eventos_painel_reenfileirar(p_evento_id uuid, p_destino text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n int;
begin
  if not public.is_user_admin() then
    raise exception 'barramento: somente admin' using errcode = '42501';
  end if;
  if p_evento_id is null or coalesce(btrim(p_destino), '') = '' then
    raise exception 'barramento: informe o evento e o destino' using errcode = '22023';
  end if;
  v_n := public.eventos_reenfileirar(p_evento_id, p_destino);
  if coalesce(v_n, 0) = 0 then
    raise exception 'barramento: entrega % para % não está morta nem com erro (ou não existe)',
      p_evento_id, p_destino using errcode = '22023';
  end if;
  return 'pendente';
end;
$function$
