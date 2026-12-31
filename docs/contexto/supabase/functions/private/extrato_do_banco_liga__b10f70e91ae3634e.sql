CREATE OR REPLACE FUNCTION private.extrato_do_banco_liga(p_trx transacoes_bancarias)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_par uuid;
  v_empresa uuid;
BEGIN
  IF COALESCE(p_trx.conciliada, false) OR p_trx.deleted_at IS NOT NULL OR NOT private.e_conta_asaas(p_trx.conta_bancaria_id) THEN
    RETURN;
  END IF;
  -- Extrato e aviso do banco ao mesmo tempo: um espera o outro, e o segundo encontra o primeiro.
  SELECT b.empresa_id INTO v_empresa FROM public.contas_bancarias b WHERE b.id = p_trx.conta_bancaria_id;
  PERFORM pg_advisory_xact_lock(hashtextextended('caixa_asaas:' || v_empresa, 0));
  SELECT m.id INTO v_par FROM public.movimentacoes m
     WHERE m.conta_bancaria_id = p_trx.conta_bancaria_id AND m.transacao_bancaria_id IS NULL AND m.deleted_at IS NULL
       AND m.origem <> 'conciliacao' AND private.lancado_pelo_asaas(m.ref_origem, m.estorno_de)
       AND m.tipo = CASE WHEN p_trx.tipo::text IN ('debito', 'saida', 'despesa') OR p_trx.valor < 0 THEN 'saida' ELSE 'entrada' END
       AND abs(m.valor - abs(p_trx.valor)) <= 0.01 AND abs(private.dia_do_lancamento(m.data_movimentacao) - p_trx.data) <= 5
     ORDER BY abs(private.dia_do_lancamento(m.data_movimentacao) - p_trx.data), m.created_at LIMIT 1;
  IF FOUND THEN
    PERFORM private.liga_ao_extrato(v_par, p_trx.id);
  END IF;
END
$function$
