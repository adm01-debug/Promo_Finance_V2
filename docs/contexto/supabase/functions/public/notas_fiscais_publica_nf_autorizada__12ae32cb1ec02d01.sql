CREATE OR REPLACE FUNCTION public.notas_fiscais_publica_nf_autorizada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_vinculo   record;
  v_evento_id uuid;
  v_primeiro  uuid;
begin
  -- So vale a transicao para 'autorizada', nao cada UPDATE em cima dela.
  if new.status is distinct from 'autorizada' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status is not distinct from 'autorizada' then
    return new;
  end if;
  -- Nao olhar nf_autorizada_evento_id aqui: a marca e por vinculo (um pedido por
  -- evento). A guarda de "ja autorizada" acima ja barra a repeticao da transicao.

  -- Sem vinculo com pedido nao ha champions_pedido_id, que o contrato exige.
  -- A NF tem de faturar contra um pedido: sem isso, a tentativa fica registrada
  -- e o financeiro resolve o vinculo em vez de o evento sair incompleto.
  for v_vinculo in
    select champions_pedido_id
      from public.nota_fiscal_pedidos
     where nota_fiscal_id = new.id
  loop
    v_evento_id := private.notas_fiscais_publica_nf_autorizada_do_vinculo(new.id, v_vinculo.champions_pedido_id);
    v_primeiro  := coalesce(v_primeiro, v_evento_id);
  end loop;

  new.nf_autorizada_evento_id := coalesce(new.nf_autorizada_evento_id, v_primeiro);
  return new;
end;
$function$
