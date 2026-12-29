-- Fim da prova do pedido de teste (E270): a regra R-13 volta a ficar desligada, como estava. As tarefas que ela abriu
-- ficam no quadro. Com ela desligada, um pedido.formalizado que chegar fica guardado, com erro aberto, ate alguem ligar.
--
-- Idempotente. Volta: a outra migration do par (liga de novo: 20261229190426).
DO $r13$
BEGIN
  PERFORM public.tarefas_regras_ligar('finance', ARRAY['R-13'], false);
  IF NOT EXISTS (SELECT 1 FROM public.regras_tarefa WHERE sistema = 'finance' AND chave_regra = 'R-13' AND ativa IS FALSE) THEN
    RAISE EXCEPTION 'regra R-13 do Finance nao existe ou nao ficou como pedido';
  END IF;
END
$r13$;
