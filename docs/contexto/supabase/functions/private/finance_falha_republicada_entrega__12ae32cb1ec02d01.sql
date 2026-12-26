CREATE OR REPLACE FUNCTION private.finance_falha_republicada_entrega()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.outbox_entregas (evento_id, destino)
  select new.evento_id, d.nome
    from public.evento_destinos d
   where d.ativo and (new.tipo = any (d.tipos) or '*' = any (d.tipos))
     and exists (select 1 from public.outbox o where o.evento_id = new.evento_id)
  on conflict (evento_id, destino) do nothing;
  return null;
end;
$function$
