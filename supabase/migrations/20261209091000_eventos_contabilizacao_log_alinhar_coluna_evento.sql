-- Drift de schema descoberto no replay (issue #90) — NAO e etapa do plano.
--
-- `contabilizar_movimentacao_registro` (20261112023645) grava
-- `eventos_contabilizacao_log(evento, ...)`, mas o CREATE TABLE das migrations
-- (20260728164222 / 20260825100000) nunca declarou essa coluna. Em producao ela
-- existe, NOT NULL e sem default, com 100% das 30 linhas em
-- 'movimentacao.criada'. Ou seja: a coluna nasceu fora das migrations.
--
-- EFEITO HOJE em producao: nenhum, porque o valor gravado e sempre o mesmo
-- literal. EFEITO NO REPLAY DO ZERO: qualquer INSERT que chegue no caminho de
-- erro do trigger (`EXCEPTION WHEN OTHERS`) falha com
--   ERROR: column "evento" of relation "eventos_contabilizacao_log" does not exist
-- e derruba a movimentacao inteira — o tratamento de erro vira erro.
--
-- Corrige pela declaracao, com o mesmo tipo e o mesmo default de producao
-- (NOT NULL + DEFAULT 'movimentacao.criada') para que replay e producao
-- coincidam byte a byte. Idempotente: ALTER TABLE IF EXISTS + ADD COLUMN IF NOT
-- EXISTS.

ALTER TABLE IF EXISTS public.eventos_contabilizacao_log
  ADD COLUMN IF NOT EXISTS evento text NOT NULL DEFAULT 'movimentacao.criada';

COMMENT ON COLUMN public.eventos_contabilizacao_log.evento IS
  'Evento que disparou a contabilizacao (ex.: movimentacao.criada). Drift reconciliado por 20261209091000.';
