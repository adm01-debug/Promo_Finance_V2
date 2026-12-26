CREATE OR REPLACE FUNCTION public.eventos_painel_fila(p_status text DEFAULT NULL::text, p_limite integer DEFAULT 100)
 RETURNS TABLE(evento_id uuid, destino text, status text, tentativas integer, proxima_tentativa_em timestamp with time zone, reservado_em timestamp with time zone, entregue_em timestamp with time zone, ultimo_erro text, tipo text, origem text, ocorrido_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_user_admin() then
    raise exception 'barramento: somente admin' using errcode = '42501';
  end if;
  if p_status is not null and p_status not in ('pendente', 'erro', 'enviando', 'entregue', 'morto') then
    raise exception 'barramento: status inválido (%)', p_status using errcode = '22023';
  end if;

  return query
  select e.evento_id, e.destino, e.status, e.tentativas,
         e.proxima_tentativa_em, e.reservado_em, e.entregue_em, e.ultimo_erro,
         o.tipo, o.origem, o.ocorrido_em
    from public.outbox_entregas e
    join public.outbox o on o.evento_id = e.evento_id
   where p_status is null or e.status = p_status
   order by e.proxima_tentativa_em desc
   limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$function$
