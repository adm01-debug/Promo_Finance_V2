-- A regra da empresa passa na frente da regra geral no gatilho de alçada.
--
-- private.contas_pagar_alcada_aprovacao (20261221120000) escolhe a faixa com
-- ORDER BY (cf.empresa_id = NEW.empresa_id) DESC. Na regra geral empresa_id é
-- nulo, a comparação dá NULL, e em DESC o NULL vem primeiro: a regra geral
-- vencia a da empresa, ao contrário de private.quorum_aprovacao. Com piso da
-- empresa em 5 mil e geral em 20 mil, um pagamento de 10 mil saía sem aprovação.
-- Só essa expressão muda.
DO $mig$
DECLARE
  v_def  text := pg_get_functiondef('private.contas_pagar_alcada_aprovacao()'::regprocedure);
  c_de   constant text := 'ORDER BY (cf.empresa_id = NEW.empresa_id) DESC';
  c_para constant text := 'ORDER BY COALESCE(cf.empresa_id = NEW.empresa_id, false) DESC';
BEGIN
  IF strpos(v_def, c_para) > 0 THEN
    RETURN;
  END IF;
  IF length(v_def) - length(replace(v_def, c_de, '')) <> length(c_de) THEN
    RAISE EXCEPTION 'contas_pagar_alcada_aprovacao: ordenação esperada não encontrada exatamente uma vez';
  END IF;
  EXECUTE replace(v_def, c_de, c_para);
END
$mig$;
