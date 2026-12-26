CREATE OR REPLACE FUNCTION public.eventos_painel_resumo()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v jsonb;
begin
  if not public.is_user_admin() then
    raise exception 'barramento: somente admin' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'destinos_total',      (select count(*) from public.evento_destinos),
    'destinos_ativos',     (select count(*) from public.evento_destinos where ativo),
    'eventos_total',       (select count(*) from public.outbox),
    'saida_pendente',      (select count(*) from public.outbox_entregas where status in ('pendente', 'erro')),
    'saida_com_erro',      (select count(*) from public.outbox_entregas where status = 'erro'),
    'saida_enviando',      (select count(*) from public.outbox_entregas where status = 'enviando'),
    'saida_entregue',      (select count(*) from public.outbox_entregas where status = 'entregue'),
    'saida_morta',         (select count(*) from public.outbox_entregas where status = 'morto'),
    -- Idade da entrega pendente mais velha: e o sinal de "o despachante parou".
    'atraso_minutos',      (select coalesce(
                              round(max(extract(epoch from (now() - e.proxima_tentativa_em)) / 60)::numeric, 1), 0)
                              from public.outbox_entregas e
                             where e.status in ('pendente', 'erro', 'enviando')
                               and e.proxima_tentativa_em <= now()),
    'ultima_entrega_em',   (select max(entregue_em) from public.outbox_entregas),
    'entrada_total',       (select count(*) from public.evento_inbox),
    'entrada_processada',  (select count(*) from public.evento_inbox where processado_em is not null),
    'entrada_com_erro',    (select count(*) from public.evento_inbox_erros where resolvido_em is null),
    -- Recebido, nao processado e sem erro aberto: o buraco silencioso.
    -- Tem que ser 0; qualquer numero aqui e evento perdido sem rastro.
    'entrada_parada',      (select count(*) from public.evento_inbox i
                             where i.processado_em is null
                               and not exists (select 1 from public.evento_inbox_erros x
                                                where x.evento_id = i.evento_id
                                                  and x.resolvido_em is null)),
    'medido_em',           now()
  ) into v;
  return v;
end;
$function$
