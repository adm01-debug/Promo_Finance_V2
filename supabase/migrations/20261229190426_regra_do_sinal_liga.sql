-- Prova do pedido de teste (E270): a regra R-13 abre a tarefa "Emitir boleto e cobrar o sinal" quando chega
-- pedido.formalizado do Champions. So abre tarefa, com conclusao manual: nao cria conta, nota, cobranca nem mensagem.
--
-- Idempotente. Volta: a outra migration do par (desliga de novo: 20261229190427).
DO $r13$
BEGIN
  PERFORM public.tarefas_regras_ligar('finance', ARRAY['R-13'], true);
  IF NOT EXISTS (SELECT 1 FROM public.regras_tarefa WHERE sistema = 'finance' AND chave_regra = 'R-13' AND ativa IS TRUE) THEN
    RAISE EXCEPTION 'regra R-13 do Finance nao existe ou nao ficou como pedido';
  END IF;
END
$r13$;
