-- Volta da 20261229190425: tira as duas regras; as de antes não mudaram.
-- Não é migration: a integração só aplica supabase/migrations. Rode à mão, inteiro.
BEGIN;
DROP POLICY IF EXISTS lancamento_de_conta_insere ON public.movimentacoes;
DROP POLICY IF EXISTS lancamento_de_conta_muda ON public.movimentacoes;
COMMIT;
