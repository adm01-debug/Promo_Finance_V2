CREATE OR REPLACE FUNCTION private.saldo_ajustavel(p pagamento_solicitado_parcelas, c contas_pagar)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p.gatilho IN ('entrada', 'triagem_aprovada', 'recebimento_conferido')
     AND c.status IN ('pendente', 'vencido', 'parcial')
     AND private.ja_saiu(c.id, c.valor_pago) <= COALESCE(c.valor_pago, 0)
$function$
