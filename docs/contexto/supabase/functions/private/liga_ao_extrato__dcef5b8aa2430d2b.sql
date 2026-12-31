CREATE OR REPLACE FUNCTION private.liga_ao_extrato(p_movimentacao uuid, p_transacao uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.movimentacoes SET transacao_bancaria_id = p_transacao WHERE id = p_movimentacao;
  UPDATE public.transacoes_bancarias SET status = 'confirmado', conciliada = true, data_confirmacao = now() WHERE id = p_transacao;
END
$function$
