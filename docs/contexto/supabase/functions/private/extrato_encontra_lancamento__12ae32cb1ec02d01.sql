CREATE OR REPLACE FUNCTION private.extrato_encontra_lancamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_trx public.transacoes_bancarias%ROWTYPE;
  v_mov public.movimentacoes%ROWTYPE;
BEGIN
  -- Cada ramo mora numa funcao propria e recebe a linha do tipo da SUA tabela:
  -- plpgsql resolve NEW em tempo de execucao, mas a chamada tipada nao perdoa
  -- passar a linha de `movimentacoes` onde a funcao pede `transacoes_bancarias`.
  IF TG_TABLE_NAME = 'transacoes_bancarias' THEN
    v_trx := NEW;
    PERFORM private.extrato_do_banco_liga(v_trx);
  ELSIF TG_TABLE_NAME = 'movimentacoes' THEN
    v_mov := NEW;
    PERFORM private.lancamento_encontra_extrato(v_mov);
  END IF;
  RETURN NULL;
END
$function$
