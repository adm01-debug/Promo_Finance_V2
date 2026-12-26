CREATE OR REPLACE FUNCTION private.processar_evento_recebido(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.evento_inbox i
                  where i.evento_id = p_evento_id and i.processado_em is null) then
    return false;
  end if;
  perform public.evento_inbox_processar(p_evento_id, null);
  return exists (select 1 from public.evento_inbox i
                  where i.evento_id = p_evento_id and i.processado_em is not null);
end;
$function$
