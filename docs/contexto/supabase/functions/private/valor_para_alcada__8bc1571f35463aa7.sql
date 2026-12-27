CREATE OR REPLACE FUNCTION private.valor_para_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL::date)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH conta AS (
    SELECT c.id, c.fornecedor_id, c.data_vencimento,
           regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g') AS documento,
           COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia
      FROM public.contas_pagar c
      LEFT JOIN public.fornecedores f ON f.id = c.fornecedor_id
     WHERE c.id = p_conta_pagar_id
  ),
  mesmo_fornecedor AS (
    SELECT f.id
      FROM conta k
      JOIN public.fornecedores f
        ON f.id = k.fornecedor_id
        OR (k.documento <> ''
            AND regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g') = k.documento)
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
        ON o.id <> k.id AND o.fornecedor_id IN (SELECT id FROM mesmo_fornecedor)
      LEFT JOIN LATERAL (
        SELECT GREATEST(sum(x.valor) FILTER (WHERE x.deleted_at IS NULL), max(x.valor)) AS total,
               bool_or(x.data_movimentacao::date = k.dia) AS no_dia
          FROM public.movimentacoes x
         WHERE x.conta_pagar_id = o.id AND x.tipo = 'saida'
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
