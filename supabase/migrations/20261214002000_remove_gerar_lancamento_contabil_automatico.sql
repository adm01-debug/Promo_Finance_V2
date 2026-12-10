-- Etapa 032 · gerar_lancamento_contabil_automatico(): convergir producao com a cadeia versionada
--
-- Achado ACH-DB-08: entre as funcoes SECURITY DEFINER de public, esta era a
-- unica sem search_path fixo.
--
-- Medicao em producao (2026-12-14, Management API):
--   pg_proc    : 1 linha, prosecdef = true,
--                proconfig = {search_path=public, pg_catalog}  <- ja fixo
--   pg_trigger : 0 gatilhos apontando para a funcao
--   pg_proc SECURITY DEFINER com proconfig IS NULL em public = 0
--   Ou seja: o criterio de aceite da etapa (contagem = 0) ja e verdadeiro
--   em producao, e a contabilizacao automatica nao esta ligada a gatilho
--   nenhum — nada roda por essa funcao hoje.
--
-- A cadeia versionada decidiu apaga-la:
--   supabase/migrations/20261112023354_contabilizacao_automatica_movimentacoes.sql
--   dropa o gatilho (:12) e a funcao (:149). Esta migration so torna a
--   decisao idempotente para o estado real de producao — DROP ... IF EXISTS
--   em ambos, na ordem que respeita a dependencia (gatilho primeiro).
--
-- Apagar a funcao NAO desliga nada: ela nao tem gatilho, e
-- fn_transferencia_movimentacao() (que continua viva) nao a chama.
--
-- Reversao: recriar a funcao pela migration original citada acima.

DO $convergencia$
DECLARE
  v_restantes integer;
BEGIN
  -- gatilho antes da funcao: DROP FUNCTION falharia por dependencia.
  DROP TRIGGER IF EXISTS trigger_gerar_contabilidade ON public.movimentacoes;
  DROP FUNCTION IF EXISTS public.gerar_lancamento_contabil_automatico() CASCADE;

  -- Se restou algum chamador (funcao, view ou gatilho com outro nome), nao
  -- siga: o DROP abaixo nao aconteceu e a etapa precisa de nova medicao.
  SELECT count(*)
    INTO v_restantes
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.prosecdef
     AND p.proconfig IS NULL;

  IF v_restantes <> 0 THEN
    RAISE EXCEPTION 'Etapa 032: ainda ha % funcao(oes) SECURITY DEFINER sem search_path em public', v_restantes;
  END IF;
END
$convergencia$;