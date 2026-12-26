CREATE OR REPLACE FUNCTION public.eventos_painel_destinos()
 RETURNS TABLE(nome text, url text, tipos text[], segredo_env text, ativo boolean, max_tentativas integer, criado_em timestamp with time zone, pendentes bigint, entregues bigint, mortos bigint, ultima_entrega_em timestamp with time zone, ultimo_erro text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_user_admin() then
    raise exception 'barramento: somente admin' using errcode = '42501';
  end if;

  return query
  select d.nome, d.url, d.tipos, d.segredo_env, d.ativo, d.max_tentativas, d.criado_em,
         coalesce(f.pendentes, 0), coalesce(f.entregues, 0), coalesce(f.mortos, 0),
         f.ultima_entrega_em, f.ultimo_erro
    from public.evento_destinos d
    left join (
      select e.destino,
             count(*) filter (where e.status in ('pendente', 'erro', 'enviando')) as pendentes,
             count(*) filter (where e.status = 'entregue')                        as entregues,
             count(*) filter (where e.status = 'morto')                           as mortos,
             max(e.entregue_em)                                                   as ultima_entrega_em,
             (array_agg(e.ultimo_erro order by e.reservado_em desc nulls last)
                filter (where e.ultimo_erro is not null))[1]                      as ultimo_erro
        from public.outbox_entregas e
       group by e.destino
    ) f on f.destino = d.nome
   order by d.nome;
end;
$function$
