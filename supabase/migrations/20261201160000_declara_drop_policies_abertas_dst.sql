-- Declara no versionamento o DROP de quatro policies amplas que producao ja
-- removeu fora do repositorio (achado ACH-RLS-01/ACH-RLS-07). Sem isso, o
-- replay das migrations a partir do zero recria o furo de tenant.
--
-- As quatro policies foram criadas nas migrations reconciliadas de 2026-08-25
-- (`20260825100000`, `20260825110000`) e em `20260825230000:477`, e valiam para
-- QUALQUER empresa, sem `empresa_acessivel(empresa_id)`:
--
-- * `per_dcomp_acesso` e `incentivos_fiscais_acesso` — PERMISSIVE FOR ALL, entao
--   quem tivesse o papel lia e gravava dados fiscais de todas as empresas.
-- * `rel_trib_agend_all` — mesmo problema em relatorios_tributarios_agendados;
--   o cron envia o PDF da empresa por e-mail para destinatarios arbitrarios.
-- * `admins_all_incentivos_fiscais` — PERMISSIVE FOR ALL para admin, novamente
--   sem vinculo com a empresa.
--
-- Por que DROP e nao recriar com escopo: sao PERMISSIVE e se somam por OR com as
-- policies corretas ja existentes. Recriar com qualquer predicado mantem o OR e
-- reabre o furo. As policies escopadas ja cobrem os quatro verbos nas tres
-- tabelas (4 em cada, todas com `empresa_acessivel(empresa_id)`), entao nada se
-- perde para quem tem vinculo ativo em `user_empresas`.
--
-- `oportunidades_elisao` NAO entra aqui: o caso dela ja foi tratado em
-- 20261124095000:35.
DROP POLICY IF EXISTS per_dcomp_acesso ON public.per_dcomp;
DROP POLICY IF EXISTS incentivos_fiscais_acesso ON public.incentivos_fiscais;
DROP POLICY IF EXISTS rel_trib_agend_all ON public.relatorios_tributarios_agendados;
DROP POLICY IF EXISTS admins_all_incentivos_fiscais ON public.incentivos_fiscais;

DO $verificacao$
DECLARE
  _tabela text;
  _nome text;
  _stmt text;
  _restantes int;
BEGIN
  -- Se o DROP deixar uma tabela sem nenhuma policy, o acesso quebra em silencio
  -- para o usuario legitimo; falha aqui e melhor.
  FOREACH _tabela IN ARRAY ARRAY['per_dcomp', 'incentivos_fiscais', 'relatorios_tributarios_agendados']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = _tabela
    ) THEN
      RAISE EXCEPTION '% ficou sem nenhuma policy', _tabela;
    END IF;

    -- Policy permissiva sem empresa_id vale para qualquer empresa e o OR com as
    -- escopadas reabre o furo sem nenhum sinal.
    FOR _nome, _stmt IN
      SELECT policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '')
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = _tabela
    LOOP
      IF _stmt NOT LIKE '%empresa_id%' THEN
        RAISE EXCEPTION 'policy %.% ficou sem escopo de empresa: %', _tabela, _nome, _stmt;
      END IF;
    END LOOP;

    SELECT count(*) INTO _restantes
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = _tabela;
    RAISE NOTICE '%: % policies, todas com escopo de empresa', _tabela, _restantes;
  END LOOP;
END
$verificacao$;
