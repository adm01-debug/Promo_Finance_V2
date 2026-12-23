-- =============================================================================
-- folha_pagamento e faturamento_mensal: DELETE negado tambem por policy.
--
-- Causa: duas migrations se anulavam. 20261224000500_fin14_... criava
--   <tabela>_sem_delete AS RESTRICTIVE FOR DELETE TO authenticated USING (false)
-- mas 20261220130000_folha_faturamento_acesso_e_arquivo.sql (que roda depois)
-- faz DROP POLICY IF EXISTS em *_write_financeiro e nao recria a _sem_delete.
-- Resultado no codigo: a unica barreira ao DELETE era o REVOKE ... FROM
-- authenticated, que um GRANT futuro desfaz sem aviso. Em producao as duas
-- policies foram recriadas a mao (por isso o baseline acusava drift de +2
-- policies em cada tabela); esta migration repoe exatamente esse estado no
-- codigo, de forma idempotente.
--
-- service_role mantem o DELETE: e por ele que arquivar_competencia_financeira()
-- move a linha para competencias_arquivadas. Nada se perde.
-- =============================================================================

DO $blk$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['folha_pagamento', 'faturamento_mensal']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_sem_delete', t);
    EXECUTE format($f$
      CREATE POLICY %I ON public.%I
        AS RESTRICTIVE FOR DELETE TO authenticated
        USING (false)
    $f$, t || '_sem_delete', t);

    EXECUTE format('REVOKE DELETE, TRUNCATE ON public.%I FROM authenticated, anon', t);
  END LOOP;
END
$blk$;
