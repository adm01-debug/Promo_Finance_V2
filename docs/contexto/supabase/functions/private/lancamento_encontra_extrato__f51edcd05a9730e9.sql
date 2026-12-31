CREATE OR REPLACE FUNCTION private.lancamento_encontra_extrato(p_mov movimentacoes)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_par uuid;
  v_empresa uuid;
BEGIN
  -- So o lancamento que nasceu do Asaas procura linha no extrato (#1483/#1503): um
  -- lancamento posicionado a mao nao pode ser sequestrado por uma linha parecida.
  IF NOT private.lancado_pelo_asaas(p_mov.ref_origem, p_mov.estorno_de) THEN
    RETURN;
  END IF;
  SELECT t.id INTO v_par FROM public.transacoes_bancarias t
     WHERE t.conta_bancaria_id = p_mov.conta_bancaria_id AND NOT COALESCE(t.conciliada, false) AND t.deleted_at IS NULL
       AND p_mov.tipo = CASE WHEN t.tipo::text IN ('debito', 'saida', 'despesa') OR t.valor < 0 THEN 'saida' ELSE 'entrada' END
       AND abs(p_mov.valor - abs(t.valor)) <= 0.01 AND abs(private.dia_do_lancamento(p_mov.data_movimentacao) - t.data) <= 5
     ORDER BY abs(private.dia_do_lancamento(p_mov.data_movimentacao) - t.data), t.created_at LIMIT 1 FOR UPDATE;
  IF FOUND AND NOT EXISTS (SELECT 1 FROM public.transacoes_bancarias t WHERE t.id = v_par AND t.conciliada) THEN
    PERFORM private.liga_ao_extrato(p_mov.id, v_par);
  END IF;
END
$function$
