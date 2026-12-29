CREATE OR REPLACE FUNCTION private.ocorrencias_da_compra(p_oc uuid)
 RETURNS TABLE(ocorrencia_id text, aberta boolean, sem_valor boolean, espera_encerramento boolean, abatido numeric, aberta_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH avisos AS (
    SELECT i.tipo, i.dados ->> 'ocorrencia_id' AS id, i.ocorrido_em, i.recebido_em, i.dados ->> 'desfecho' AS desfecho,
           COALESCE(private.numero_ou_zero(i.dados ->> 'quantidade_divergente'), 0) AS pecas,
           CASE WHEN i.dados ? 'quantidade_considerada' THEN COALESCE(private.numero_ou_zero(i.dados ->> 'quantidade_considerada'), 0) END AS considerada,
           CASE WHEN i.dados ->> 'valor_abatimento' ~ '^[0-9]+([.][0-9]+)?$' THEN (i.dados ->> 'valor_abatimento')::numeric END AS valor,
           CASE WHEN pg_input_is_valid(i.dados ->> 'resolvida_em', 'timestamptz') THEN (i.dados ->> 'resolvida_em')::timestamptz END AS resolvida_em
      FROM public.evento_inbox i
     WHERE private.oc_do_evento(i.ids, i.dados) = p_oc AND NULLIF(i.dados ->> 'ocorrencia_id', '') IS NOT NULL
       AND ((i.tipo = 'ocorrencia.aberta' AND i.origem IN ('estoki', 'promo_estoki'))
            -- Abertura com erro segura do mesmo jeito; resolução com erro ou sem data não vale.
            OR (i.tipo = 'ocorrencia.resolvida' AND i.origem IN ('supply', 'promo_supply') AND pg_input_is_valid(i.dados ->> 'resolvida_em', 'timestamptz')
                AND NOT EXISTS (SELECT 1 FROM public.evento_inbox_erros e WHERE e.evento_id = i.evento_id AND e.resolvido_em IS NULL)))
  ),
  aberturas AS (
    SELECT a.id, max(a.ocorrido_em) AS em, (array_agg(a.pecas ORDER BY a.ocorrido_em DESC, a.recebido_em DESC))[1] AS pecas,
           max(a.recebido_em) FILTER (WHERE a.pecas <> a.pecas_antes AND a.ocorrido_em >= a.em_antes) AS corrigida_em
      FROM (SELECT x.*, lag(x.pecas) OVER (PARTITION BY x.id ORDER BY x.recebido_em, x.ocorrido_em) AS pecas_antes,
                     max(x.ocorrido_em) OVER (PARTITION BY x.id ORDER BY x.recebido_em, x.ocorrido_em ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS em_antes
              FROM avisos x WHERE x.tipo = 'ocorrencia.aberta') a
     GROUP BY a.id
  ),
  -- Vale só a resolução mais nova de cada ocorrência: o desconto dela substitui o anterior, e pode ser zero.
  ultimas AS (
    SELECT DISTINCT ON (r.id) r.id, max(r.ocorrido_em) OVER (PARTITION BY r.id) AS em, r.valor, r.desfecho, r.ocorrido_em, r.considerada, max(r.recebido_em) OVER (PARTITION BY r.id) AS chegou_em
      FROM avisos r WHERE r.tipo = 'ocorrencia.resolvida'
     ORDER BY r.id, r.resolvida_em DESC NULLS LAST, r.ocorrido_em DESC, r.valor IS NULL, r.recebido_em DESC
  )
  SELECT COALESCE(a.id, u.id),
         COALESCE(u.id IS NULL OR a.em > u.em OR CASE WHEN u.considerada IS NULL THEN a.corrigida_em > u.chegou_em ELSE a.pecas <> u.considerada END, false),
         COALESCE(u.valor IS NULL AND u.desfecho IN ('abatimento', 'conserto_cobrado'), false),
         -- Peça devolvida não se paga: a quantidade certa vem no encerramento.
         COALESCE(u.valor IS NULL AND u.desfecho = 'devolucao', false) AND NOT EXISTS (
           SELECT 1 FROM public.compras_encerradas e WHERE e.supply_pedido_compra_id = p_oc AND e.encerrada_em >= u.ocorrido_em),
         COALESCE(u.valor, 0), a.em
    FROM aberturas a FULL JOIN ultimas u ON u.id = a.id
$function$
