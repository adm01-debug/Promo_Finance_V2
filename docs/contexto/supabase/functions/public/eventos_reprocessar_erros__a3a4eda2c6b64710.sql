CREATE OR REPLACE FUNCTION public.eventos_reprocessar_erros(p_limite integer DEFAULT 50)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_n int := 0;
begin
  for v_id in
    select x.evento_id
      from public.evento_inbox_erros x
      join public.evento_inbox i on i.evento_id = x.evento_id and i.processado_em is null
     where x.resolvido_em is null and x.tentativas < 12 and x.tipo not like 'acesso.%'
       and x.ultimo_em + least(interval '5 minutes' * power(2, x.tentativas - 1), interval '6 hours') <= now()
     order by x.ultimo_em
     limit p_limite
     for update of x skip locked
  loop
    perform public.evento_inbox_processar(v_id, null);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$
