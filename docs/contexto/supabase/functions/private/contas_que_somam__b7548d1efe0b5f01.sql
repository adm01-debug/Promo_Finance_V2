CREATE OR REPLACE FUNCTION private.contas_que_somam(p_conta_pagar_id uuid, p_dia date DEFAULT NULL::date)
 RETURNS TABLE(conta_pagar_id uuid, valor numeric, no_dia boolean, na_semana boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH conta AS (
    SELECT c.id, c.data_vencimento AS vence, private.tem_lastro(c.id) AS lastro, h.hoje,
           GREATEST(private.parametro_pagamento('soma_dias')::int - 1, 0) AS n,
           LEAST(COALESCE(p_dia, h.hoje), h.hoje) AS dia,
           private.chaves_do_recebedor(c.fornecedor_id, c.fornecedor_nome, c.fornecedor_documento, c.categoria_id) AS chaves
      FROM public.contas_pagar c, (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje) h
     WHERE c.id = p_conta_pagar_id
  ),
  -- Só o que vence perto, ou de que saiu dinheiro há pouco.
  candidatas AS (
    SELECT o.id FROM conta k JOIN public.contas_pagar o ON o.data_vencimento BETWEEN k.vence - k.n AND k.vence + k.n
    UNION
    SELECT s.conta_pagar_id FROM conta k JOIN private.saidas_registradas s
        ON s.registrado_em >= ((k.hoje - k.n)::timestamp AT TIME ZONE 'America/Sao_Paulo')
    UNION
    SELECT o.id FROM conta k JOIN public.contas_pagar o ON o.data_pagamento BETWEEN k.hoje - k.n AND k.hoje OR o.data_pagamento BETWEEN k.dia - k.n AND k.dia
    UNION
    SELECT COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) FROM conta k JOIN public.movimentacoes x
        ON x.data_movimentacao >= k.dia - k.n - 1 AND x.data_movimentacao < k.hoje + 2 AND x.tipo = 'saida'
       AND COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) IS NOT NULL
    UNION
    SELECT x.conta_pagar_id FROM conta k JOIN public.asaas_transfers x
        ON x.created_at >= ((k.hoje - k.n)::timestamp AT TIME ZONE 'America/Sao_Paulo') AND x.conta_pagar_id IS NOT NULL
  ),
  -- Quem recebe é descoberto uma vez por recebedor, não por conta.
  recebedores AS MATERIALIZED (
    SELECT DISTINCT o.fornecedor_id, o.fornecedor_nome, o.fornecedor_documento, o.categoria_id
      FROM candidatas x JOIN public.contas_pagar o ON o.id = x.id
  ),
  mesmos AS MATERIALIZED (
    SELECT r.* FROM recebedores r, conta k
     WHERE private.chaves_do_recebedor(r.fornecedor_id, r.fornecedor_nome, r.fornecedor_documento, r.categoria_id) && k.chaves
  ),
  outras AS (
    SELECT o.id, k.vence, k.dia, k.hoje, k.lastro, k.n, o.data_vencimento,
           GREATEST(o.valor, COALESCE(o.valor_pago, 0), COALESCE(m.total, 0), COALESCE(t.total, 0)) AS valor,
           (o.deleted_at IS NULL AND o.status <> 'cancelado') AS em_uso,
           (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial') OR COALESCE(m.total, 0) > 0 OR COALESCE(t.total, 0) > 0) AS saiu,
           -- Os dias em que saiu dinheiro: o do registro, que vale, e o informado, que também conta.
           (ARRAY(SELECT (s.registrado_em AT TIME ZONE 'America/Sao_Paulo')::date FROM private.saidas_registradas s WHERE s.conta_pagar_id = o.id)
            || COALESCE(m.dias, '{}') || COALESCE(t.dias, '{}')
            || CASE WHEN COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial') THEN ARRAY[o.data_pagamento] ELSE '{}' END) AS dias
      FROM conta k
      JOIN public.contas_pagar o
        ON o.id <> k.id AND o.id IN (SELECT id FROM candidatas)
      JOIN mesmos r ON r.fornecedor_id IS NOT DISTINCT FROM o.fornecedor_id AND r.fornecedor_nome IS NOT DISTINCT FROM o.fornecedor_nome
       AND r.fornecedor_documento IS NOT DISTINCT FROM o.fornecedor_documento AND r.categoria_id IS NOT DISTINCT FROM o.categoria_id
      LEFT JOIN LATERAL (
        SELECT GREATEST(sum(x.valor) FILTER (WHERE x.deleted_at IS NULL), max(x.valor)) AS total,
               array_agg(private.dia_do_lancamento(x.data_movimentacao)) AS dias
          FROM public.movimentacoes x
         WHERE (x.conta_pagar_id = o.id OR x.conta_pagar_desfeita_id = o.id) AND x.tipo = 'saida'
           AND (x.deleted_at IS NULL OR x.origem IS DISTINCT FROM 'conciliacao')) m ON true
      LEFT JOIN LATERAL (
        SELECT sum(x.valor) AS total, array_agg((x.created_at AT TIME ZONE 'America/Sao_Paulo')::date) AS dias
          FROM public.asaas_transfers x
         WHERE x.conta_pagar_id = o.id AND COALESCE(x.status, '') NOT IN ('FAILED', 'CANCELLED')) t ON true
  ),
  marcadas AS (
    SELECT o.id, o.valor,
           (o.dias && ARRAY[o.dia, o.hoje]) OR (o.data_vencimento = o.vence AND (o.em_uso OR o.saiu)) AS no_dia,
           NOT o.lastro AND NOT private.tem_lastro(o.id)
             AND ((o.em_uso AND o.data_vencimento BETWEEN o.vence - o.n AND o.vence + o.n)
                  OR EXISTS (SELECT 1 FROM unnest(o.dias) d WHERE d BETWEEN o.hoje - o.n AND o.hoje OR d BETWEEN o.dia - o.n AND o.dia)) AS na_semana
      FROM outras o
  )
  SELECT q.id, q.valor, COALESCE(q.no_dia, false), COALESCE(q.na_semana, false) FROM marcadas q WHERE q.no_dia OR q.na_semana
$function$
