-- Volta da 20261229203600 (vw_navegacao_7d / vw_navegacao_voltar_7d).
--
-- As duas views JA existiam antes desta migration — vieram junto com o hook
-- useNavegacao7d (branch claude/feat-recupera-funil-offline-261224-2350) e o
-- painel de navegacao do front as consulta. Por isso a volta NAO as dropa:
-- reescreve a definicao anterior com CREATE OR REPLACE.
--
-- Nao ha nada aqui para dropar. Conferido no ensaio: depois da volta a foto do
-- banco volta a ser a de antes, com as duas views intactas.
DO $volta$
BEGIN
  RAISE NOTICE 'vw_navegacao_7d e vw_navegacao_voltar_7d: preexistentes, nada a desfazer';
END
$volta$;
