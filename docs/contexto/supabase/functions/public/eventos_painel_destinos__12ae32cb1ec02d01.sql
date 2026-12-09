CREATE OR REPLACE FUNCTION public.eventos_painel_destinos()
 RETURNS TABLE(nome text, url text, tipos text[], segredo_env text, ativo boolean, max_tentativas integer, criado_em timestamp with time zone, pendentes bigint, entregues bigint, mortos bigint, ultima_entrega_em timestamp with time zone, ultimo_erro text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT d.nome, d.url, d.tipos, d.segredo_env, d.ativo, d.max_tentativas, d.criado_em,
         COALESCE(f.pendentes, 0), COALESCE(f.entregues, 0), COALESCE(f.mortos, 0),
         f.ultima_entrega_em, f.ultimo_erro
    FROM public.evento_destinos d
    LEFT JOIN (
      SELECT e.destino,
             count(*) FILTER (WHERE e.status IN ('pendente', 'enviando')) AS pendentes,
             count(*) FILTER (WHERE e.status = 'entregue')                AS entregues,
             count(*) FILTER (WHERE e.status = 'morto')                   AS mortos,
             max(e.entregue_em)                                           AS ultima_entrega_em,
             (ARRAY_AGG(e.ultimo_erro ORDER BY e.reservado_em DESC NULLS LAST)
                FILTER (WHERE e.ultimo_erro IS NOT NULL))[1]              AS ultimo_erro
        FROM public.outbox_entregas e
       GROUP BY e.destino
    ) f ON f.destino = d.nome
   ORDER BY d.nome;
END
$function$
