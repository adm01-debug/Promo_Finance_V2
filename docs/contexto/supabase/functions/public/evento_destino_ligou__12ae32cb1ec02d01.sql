CREATE OR REPLACE FUNCTION public.evento_destino_ligou()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.ativo and (tg_op = 'INSERT' or not old.ativo or not new.tipos <@ old.tipos) then
    new.ligado_em := now();
  end if;
  return new;
end;
$function$
