CREATE OR REPLACE FUNCTION private.impedimento_cancelar_transferencia(p_transferencia_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN t.status = 'cancelado' THEN 'Esta transferência já foi cancelada.'
    WHEN t.conta_destino_id IS NULL THEN 'O dinheiro saiu para fora da empresa. Registre a entrada quando ele voltar.'
    WHEN (SELECT count(*) FROM public.movimentacoes m
           WHERE m.transferencia_id = t.id AND m.deleted_at IS NULL AND m.estorno_de IS NULL) <> 2
      THEN 'Esta transferência não tem os dois lançamentos no caixa. Fale com o administrador antes de cancelar.'
    WHEN EXISTS (SELECT 1 FROM public.fechamentos_tributarios f
                  WHERE f.empresa_id = t.empresa_id AND f.status = 'fechado'
                    AND (f.ano, f.mes) = (SELECT extract(year FROM h.dia)::int, extract(month FROM h.dia)::int
                                            FROM (SELECT GREATEST((now() AT TIME ZONE 'America/Sao_Paulo')::date, t.data_transferencia) AS dia) h))
      THEN 'O mês do cancelamento está fechado. Reabra em Tributário > Fechamento Mensal.'
  END
    FROM public.transferencias t WHERE t.id = p_transferencia_id
$function$
