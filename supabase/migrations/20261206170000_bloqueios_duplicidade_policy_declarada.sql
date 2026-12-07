-- Etapa 140 (docs/qa/04-PLANO.md) / ACH-INT-02: declara a policy REAL de
-- bloqueios_duplicidade e aposenta no histórico a policy que a 20260508200043
-- prometeu e nunca existiu.
--
-- A 20260508200043:15-16 declara
--   CREATE POLICY "Empresas podem ver seus bloqueios" ... FOR SELECT
--   USING (empresa_id IN (SELECT id FROM public.empresas WHERE ativo = true));
-- e o repositório foi registrado como aplicado sem executar.
--
-- Medição de produção (2026-12-05, pg_policies / pg_policy):
--
--   policyname            | Empresa-based access
--   cmd                   | ALL
--   permissive            | PERMISSIVE
--   roles                 | {authenticated}
--   with_check            | (null)
--   qual (pg_get_expr)    | ((empresa_id IN ( SELECT user_empresas.empresa_id FROM user_empresas
--                          WHERE ((user_empresas.user_id = ( SELECT uid() AS uid))
--                             AND (user_empresas.ativo = true))))
--                          OR (EXISTS ( SELECT 1 FROM user_roles
--                          WHERE ((user_roles.user_id = ( SELECT uid() AS uid))
--                             AND (user_roles.role = 'admin'::app_role)))))
--   relrowsecurity        | true
--   linhas na tabela      | 6 (seed)
--
-- Duas conclusões:
--   1. A policy declarada no arquivo NÃO existe — e NÃO deve ser criada. Policies
--      permissivas somam em OR e a mais frouxa manda: `empresa_id IN (SELECT id
--      FROM empresas WHERE ativo = true)` libera QUALQUER empresa ativa do banco,
--      não a do usuário. Criar essa policy hoje abriria o isolamento por empresa
--      (AGENTS §4), porque ela entraria ao lado da real e o OR das duas valeria.
--   2. O predicado real é MAIS RESTRITO que o declarado: escopa por user_empresas
--      do usuário logado, com bypass explícito para admin. O repositório é que
--      está errado; o banco está certo.
--
-- Por isso: (a) `DROP POLICY IF EXISTS` da policy inventada — no-op em produção e
-- faz um replay do zero convergir para o estado real em vez de instalar a frouxa;
-- (b) par DROP + CREATE da policy real, reproduzindo LITERALMENTE o `qual` acima,
-- para o arquivo passar a descrever o banco. Postgres não tem CREATE POLICY IF NOT EXISTS.
--
-- O par (b) fica em UMA transação (BEGIN/COMMIT abaixo) para que nenhuma sessão veja
-- a tabela sem policy de leitura no intervalo.
--
-- Não toca em empresa_acessivel(), user_empresas, RLS on/off, grants nem nas 6 linhas.

BEGIN;

DROP POLICY IF EXISTS "Empresas podem ver seus bloqueios" ON public.bloqueios_duplicidade;

DROP POLICY IF EXISTS "Empresa-based access" ON public.bloqueios_duplicidade;

-- uid() sem schema resolve via search_path da SESSÃO. No replay do zero o
-- search_path não inclui auth, e a policy quebrava em "function uid() does
-- not exist". auth.uid() é a mesma função (é para lá que o search_path de
-- produção resolve) e não depende do search_path de quem cria a policy.
SET LOCAL search_path = public, auth, extensions, pg_catalog;

CREATE POLICY "Empresa-based access" ON public.bloqueios_duplicidade
  AS PERMISSIVE
  FOR ALL
  TO authenticated
  USING (
    (empresa_id IN ( SELECT user_empresas.empresa_id
       FROM user_empresas
      WHERE ((user_empresas.user_id = ( SELECT uid() AS uid)) AND (user_empresas.ativo = true))))
    OR (EXISTS ( SELECT 1
       FROM user_roles
      WHERE ((user_roles.user_id = ( SELECT uid() AS uid)) AND (user_roles.role = 'admin'::app_role))))
  );

COMMIT;
