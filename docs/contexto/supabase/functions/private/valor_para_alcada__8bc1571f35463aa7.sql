CREATE OR REPLACE FUNCTION private.valor_para_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL::date)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH conta AS (
    SELECT c.id, c.data_vencimento,
           private.chaves_do_recebedor(c.fornecedor_id, c.fornecedor_nome, c.fornecedor_documento, c.categoria_id) AS chaves,
           COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia
      FROM public.contas_pagar c
     WHERE c.id = p_conta_pagar_id
  ),
  -- Só as contas que vencem no mesmo dia ou de que saiu dinheiro no dia do pagamento.
  candidatas AS (
    SELECT o.id FROM conta k JOIN public.contas_pagar o ON o.data_vencimento = k.data_vencimento
    UNION
    SELECT o.id FROM conta k JOIN public.contas_pagar o
        ON (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial'))
       AND COALESCE(o.data_pagamento, (o.updated_at AT TIME ZONE 'America/Sao_Paulo')::date) = k.dia
    UNION
    SELECT COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) FROM conta k JOIN public.movimentacoes x
        ON x.data_movimentacao >= k.dia - 1 AND x.data_movimentacao < k.dia + 2
       AND private.dia_do_lancamento(x.data_movimentacao) = k.dia AND x.tipo = 'saida'
       AND COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) IS NOT NULL
    UNION
    SELECT x.conta_pagar_id FROM conta k JOIN public.asaas_transfers x
        ON (x.created_at AT TIME ZONE 'America/Sao_Paulo')::date = k.dia AND x.conta_pagar_id IS NOT NULL
  ),
  outras AS (
    SELECT GREATEST(o.valor, COALESCE(o.valor_pago, 0), COALESCE(m.total, 0), COALESCE(t.total, 0)) AS valor,
           (o.deleted_at IS NULL AND o.status <> 'cancelado') AS em_uso,
           (o.data_vencimento = k.data_vencimento) AS vence_no_dia,
           (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial')
            OR COALESCE(m.total, 0) > 0 OR COALESCE(t.total, 0) > 0) AS saiu_dinheiro,
           (COALESCE(m.no_dia, false) OR COALESCE(t.no_dia, false)
            OR ((COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial'))
                AND COALESCE(o.data_pagamento, (o.updated_at AT TIME ZONE 'America/Sao_Paulo')::date) = k.dia)
           ) AS saiu_no_dia
      FROM conta k
      JOIN public.contas_pagar o
        ON o.id <> k.id AND o.id IN (SELECT id FROM candidatas)
       AND private.chaves_do_recebedor(o.fornecedor_id, o.fornecedor_nome, o.fornecedor_documento, o.categoria_id) && k.chaves
      LEFT JOIN LATERAL (
        SELECT GREATEST(sum(x.valor) FILTER (WHERE x.deleted_at IS NULL), max(x.valor)) AS total,
               bool_or(private.dia_do_lancamento(x.data_movimentacao) = k.dia) AS no_dia
          FROM public.movimentacoes x
         WHERE (x.conta_pagar_id = o.id OR x.conta_pagar_desfeita_id = o.id) AND x.tipo = 'saida'
           AND (x.deleted_at IS NULL OR x.origem IS DISTINCT FROM 'conciliacao')) m ON true
      LEFT JOIN LATERAL (
        SELECT sum(x.valor) AS total,
               bool_or((x.created_at AT TIME ZONE 'America/Sao_Paulo')::date = k.dia) AS no_dia
          FROM public.asaas_transfers x
         WHERE x.conta_pagar_id = o.id AND COALESCE(x.status, '') NOT IN ('FAILED', 'CANCELLED')) t ON true
  ),
  ordem AS (
    SELECT COALESCE(sum(p.valor_solicitado), 0) AS total
      FROM public.pagamento_solicitado_parcelas p
     WHERE p.supply_pedido_compra_id = (
             SELECT x.supply_pedido_compra_id
               FROM public.pagamento_solicitado_parcelas x
              WHERE x.conta_pagar_id = p_conta_pagar_id
              LIMIT 1)
  )
  SELECT GREATEST(
    p_valor + (SELECT COALESCE(sum(valor), 0) FROM outras
                WHERE saiu_no_dia OR (vence_no_dia AND (em_uso OR saiu_dinheiro))),
    (SELECT total FROM ordem))
$function$
