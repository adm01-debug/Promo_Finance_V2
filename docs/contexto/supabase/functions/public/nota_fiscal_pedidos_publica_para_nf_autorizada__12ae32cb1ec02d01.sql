CREATE OR REPLACE FUNCTION public.nota_fiscal_pedidos_publica_para_nf_autorizada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.evento_id is null then
    perform private.notas_fiscais_publica_nf_autorizada_do_vinculo(new.nota_fiscal_id, new.champions_pedido_id);
  end if;
  return null;
end;
$function$
