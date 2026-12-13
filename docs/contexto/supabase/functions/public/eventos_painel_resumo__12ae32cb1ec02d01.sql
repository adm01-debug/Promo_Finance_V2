CREATE OR REPLACE FUNCTION public.eventos_painel_resumo()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v jsonb;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'destinos_total',      (SELECT count(*) FROM public.evento_destinos),
    'destinos_ativos',     (SELECT count(*) FROM public.evento_destinos WHERE ativo),
    'eventos_total',       (SELECT count(*) FROM public.outbox),
    'saida_pendente',      (SELECT count(*) FROM public.outbox_entregas WHERE status = 'pendente'),
    'saida_enviando',      (SELECT count(*) FROM public.outbox_entregas WHERE status = 'enviando'),
    'saida_entregue',      (SELECT count(*) FROM public.outbox_entregas WHERE status = 'entregue'),
    'saida_morta',         (SELECT count(*) FROM public.outbox_entregas WHERE status = 'morto'),
    -- Idade da entrega pendente mais velha: é o sinal de "o despachante parou".
    'atraso_minutos',      (SELECT COALESCE(
                              round(max(extract(epoch FROM (now() - e.proxima_tentativa_em)) / 60)::numeric, 1), 0)
                              FROM public.outbox_entregas e
                             WHERE e.status IN ('pendente', 'enviando')
                               AND e.proxima_tentativa_em <= now()),
    'ultima_entrega_em',   (SELECT max(entregue_em) FROM public.outbox_entregas),
    'entrada_total',       (SELECT count(*) FROM public.evento_inbox),
    'entrada_processada',  (SELECT count(*) FROM public.evento_inbox WHERE processado_em IS NOT NULL),
    'entrada_com_erro',    (SELECT count(*) FROM public.evento_inbox_erros WHERE resolvido_em IS NULL),
    -- Recebido, não processado e sem erro aberto: o buraco silencioso.
    -- Tem que ser 0; qualquer número aqui é evento perdido sem rastro.
    'entrada_parada',      (SELECT count(*) FROM public.evento_inbox i
                             WHERE i.processado_em IS NULL
                               AND NOT EXISTS (SELECT 1 FROM public.evento_inbox_erros x
                                                WHERE x.evento_id = i.evento_id
                                                  AND x.resolvido_em IS NULL)),
    'medido_em',           now()
  ) INTO v;
  RETURN v;
END
$function$
