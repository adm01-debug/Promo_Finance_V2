CREATE OR REPLACE FUNCTION private.saldo_retido(p_oc uuid, p_gatilho text, p_compra jsonb DEFAULT NULL::jsonb)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH avisos AS (
    -- O mesmo lote ou recebimento reenviado vale uma vez, na versão mais nova.
    SELECT DISTINCT ON (k.chave) i.ocorrido_em,
           CASE p_gatilho WHEN 'triagem_aprovada' THEN i.dados ->> 'liberacao' = 'total'
                          ELSE i.dados ->> 'com_divergencia' = 'false' END AS inteiro,
           CASE p_gatilho
             WHEN 'triagem_aprovada'
               THEN private.numero_ou_zero(i.dados ->> 'quantidade_aprovada')
             ELSE private.numero_ou_zero(i.dados ->> 'quantidade_recebida') END AS pecas,
           CASE WHEN p_gatilho = 'triagem_aprovada' THEN NULLIF(i.dados ->> 'estoki_lote_id', '') END AS lote,
           NULLIF(i.dados ->> 'triagem_origem_id', '') IS NULL AS primeira,
           private.numero_ou_zero(NULLIF(i.dados ->> 'quantidade_recebida', '')) AS recebidas
      FROM public.evento_inbox i,
           LATERAL (SELECT COALESCE(
             CASE p_gatilho WHEN 'triagem_aprovada'
               THEN COALESCE(i.dados ->> 'estoki_triagem_id', i.ids ->> 'estoki_triagem_id',
                             (i.dados ->> 'lote') || '|' || (i.dados ->> 'aprovado_em'))
               ELSE i.ids ->> 'estoki_recebimento_id' END, i.evento_id::text)) k(chave)
     WHERE private.gatilho_do_evento(i.tipo) = p_gatilho
       AND private.oc_do_evento(i.ids, i.dados) = p_oc
     ORDER BY k.chave, i.ocorrido_em DESC, i.recebido_em DESC
  ),
  -- A reposição entra com `triagem_origem_id`. Sem saber quanto chegou, duas primeiras triagens já é repetição.
  repetidas AS (
    SELECT lote FROM avisos WHERE lote IS NOT NULL GROUP BY lote
    HAVING sum(pecas) > COALESCE(max(recebidas) FILTER (WHERE primeira), max(recebidas),
                                 CASE WHEN count(*) FILTER (WHERE primeira) > 1 THEN 0 END)
  ),
  resumo AS (
    -- Peça com defeito aceita com desconto só conta quando o Estoque a aprova numa nova triagem.
    SELECT count(*) AS n, COALESCE(sum(pecas), 0) AS pecas,
           COALESCE((array_agg(inteiro ORDER BY ocorrido_em DESC))[1], false) AS ultimo_inteiro
      FROM avisos
  ),
  ocorrencias AS (
    SELECT COALESCE(bool_or(o.aberta), false) AS aberta, COALESCE(bool_or(o.sem_valor), false) AS sem_valor,
           COALESCE(bool_or(o.espera_encerramento), false) AS espera
      FROM private.ocorrencias_da_compra(p_oc) o
  ),
  -- Coleta: Compras pode autorizar mesmo com a ocorrência aberta, com o motivo, depois que ela abriu.
  autorizada AS (
    SELECT EXISTS (
      SELECT 1 FROM public.evento_inbox i
       WHERE private.gatilho_do_evento(i.tipo) = 'coleta_liberada' AND private.oc_do_evento(i.ids, i.dados) = p_oc
         AND i.origem IN ('supply', 'promo_supply') AND i.dados ->> 'apesar_da_ocorrencia' = 'true'
         AND NULLIF(btrim(i.dados ->> 'motivo_codigo'), '') IS NOT NULL
         AND i.ocorrido_em > (SELECT max(o.aberta_em) FROM private.ocorrencias_da_compra(p_oc) o WHERE o.aberta)) AS sim
  ),
  compra AS (
    SELECT q.quantidade, e.quantidade_final AS encerrada_com,
           -- Encerramento que chegou antes do pedido, falando de outra quantidade.
           COALESCE(q.quantidade, 0) > 0 AND e.quantidade_total <> q.quantidade AS divergente
      FROM (SELECT private.quantidade_da_compra(p_oc, p_compra) AS quantidade) q
      LEFT JOIN public.compras_encerradas e ON e.supply_pedido_compra_id = p_oc
  )
  SELECT CASE
    WHEN p_gatilho IS NULL OR p_gatilho NOT IN ('triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN NULL
    WHEN r.n = 0 THEN 'sem_aviso'
    WHEN p_gatilho = 'coleta_liberada' THEN CASE WHEN o.aberta AND NOT a.sim THEN 'ocorrencia_aberta' END
    WHEN o.aberta THEN 'ocorrencia_aberta'
    WHEN o.sem_valor THEN 'ocorrencia_sem_valor'
    WHEN o.espera THEN 'aguarda_encerramento'
    WHEN c.divergente THEN 'encerramento_com_outra_quantidade'
    WHEN EXISTS (SELECT 1 FROM repetidas) THEN 'triagem_repetida'
    -- Encerrada por Compras: basta ter chegado e sido aprovado o que ela aceitou.
    WHEN c.encerrada_com IS NOT NULL
      THEN CASE WHEN r.pecas < c.encerrada_com THEN 'compra_incompleta' END
    -- Triagem: aprovou tudo o que foi comprado, o saldo sai, mesmo que o último lote tenha sido parcial.
    WHEN NOT r.ultimo_inteiro AND NOT (p_gatilho = 'triagem_aprovada' AND COALESCE(c.quantidade, 0) > 0 AND r.pecas >= c.quantidade)
      THEN CASE p_gatilho WHEN 'triagem_aprovada' THEN 'triagem_parcial' ELSE 'recebimento_com_divergencia' END
    WHEN COALESCE(c.quantidade, 0) <= 0 THEN 'quantidade_da_compra_nao_informada'
    WHEN r.pecas < c.quantidade THEN 'compra_incompleta'
  END
    FROM resumo r, compra c, ocorrencias o, autorizada a
$function$
