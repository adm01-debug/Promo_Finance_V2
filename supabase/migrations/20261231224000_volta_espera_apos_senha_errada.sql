-- Volta da espera após senha errada (volta da 20261229192000).
--
-- Desfaz o que a 190200 fez, e só isso:
--   1. apaga a função public.tentativa_de_entrada (ela não existe hoje no ar);
--   2. devolve a ip_address de login_attempts para text, como ficou depois da 190200;
--   3. devolve o EXECUTE que a 190200 tirou de anon/authenticated em
--      r2top5_registra_tentativa_falha e is_user_locked.
--
-- Não toca em dados: nenhum DELETE, nenhum UPDATE de linha. As colunas
-- counted_as_attempt, success e user_email já existiam antes da 190200 e ficam.
--
-- Medido em produção (bwwbeyolnnzppeuhgkcd) em 2026-12-31 antes de escrever:
--   tentativa_de_entrada            não existe
--   login_attempts.ip_address       já é inet
--   r2top5_registra_tentativa_falha postgres,service_role,anon,authenticated
--   is_user_locked                  postgres,authenticated,service_role,anon

DROP FUNCTION IF EXISTS public.tentativa_de_entrada(text, inet, text);

DO $volta$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'login_attempts'
       AND column_name = 'ip_address' AND data_type = 'inet'
  ) THEN
    ALTER TABLE public.login_attempts
      ALTER COLUMN ip_address TYPE text USING host(ip_address);
  END IF;
END
$volta$;

GRANT EXECUTE ON FUNCTION public.r2top5_registra_tentativa_falha(text, inet, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_user_locked(text) TO anon;