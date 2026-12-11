-- ============================================================
-- pgTAP: has_any_role / has_role nunca voltam a decidir sem is_active
-- (guarda permanente de regressão — etapa E030)
-- ------------------------------------------------------------
-- O furo: no sistema que paga PIX e aprova alçada, papel revogado continuava
-- valendo, porque `has_any_role` só olhava se existia linha em `user_roles`
-- (ver 20260728140000_fix_has_any_role.sql:9-14, sem is_active). A correção
-- entrou em 20261204090000_has_role_filtra_validade.sql e já está aplicada em
-- produção — medido em 11/12/2026: o corpo vivo da função tem `is_active` e
-- `expires_at`, e 109 policies herdam a checagem sem serem reescritas.
--
-- Por que esta guarda existe: a PR #772 (aplicada em E054) recria funções de
-- aprovação e policies de alçada com CREATE OR REPLACE. Sem um teste no
-- caminho, ela desfaz a correção EM SILÊNCIO — o pipeline fica verde e o
-- acesso volta a valer para papel revogado.
--
-- Teste ESTÁTICO (pg_get_functiondef): não escreve nada, não cria fixture e
-- pode rodar contra produção. O comportamental (papel inativo devolve false)
-- precisa de fixtures em auth.users e fica no Postgres descartável, igual ao
-- trava_pix_fornecedor.test.sql.
--
-- Como rodar:
--   psql "$DATABASE_URL" -f supabase/tests/sql/has_any_role_is_active.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(10);

-- ---------- metade (a): LIGADA, vale a partir desta etapa ----------

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'has_any_role'
  ),
  'public.has_any_role deve existir'
);

SELECT ok(
  position('is_active' IN pg_get_functiondef('public.has_any_role(uuid, public.app_role[])'::regprocedure)) > 0,
  'has_any_role deve exigir is_active (papel revogado NAO pode valer)'
);

SELECT ok(
  position('expires_at' IN pg_get_functiondef('public.has_any_role(uuid, public.app_role[])'::regprocedure)) > 0,
  'regressao: has_any_role deve continuar descartando papel com expires_at vencido'
);

SELECT ok(
  position('user_roles' IN pg_get_functiondef('public.has_any_role(uuid, public.app_role[])'::regprocedure)) > 0,
  'regressao: has_any_role deve continuar lendo public.user_roles'
);

SELECT ok(
  (SELECT p.prosecdef FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'has_any_role'),
  'has_any_role deve ser SECURITY DEFINER (as policies dependem disso)'
);

SELECT ok(
  (SELECT p.proconfig::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'has_any_role') ILIKE '%search_path%',
  'has_any_role deve ter search_path fixo'
);

SELECT ok(
  position('is_active' IN pg_get_functiondef('public.has_role(uuid, public.app_role)'::regprocedure)) > 0,
  'has_role deve exigir is_active (a mesma garantia, a funcao irma)'
);

SELECT ok(
  position('expires_at' IN pg_get_functiondef('public.has_role(uuid, public.app_role)'::regprocedure)) > 0,
  'regressao: has_role deve continuar descartando papel com expires_at vencido'
);

-- ---------- metade (b): DESLIGADA nesta etapa, ligada em E031 ----------
-- Medido em 11/12/2026: contas_pagar tem 2 policies (1 decide por papel),
-- solicitacoes_aprovacao tem 4 (nenhuma por papel) e asaas_transfers tem 4
-- (2 por papel); NENHUMA policy do Finance usa acesso_pode, que ainda nao
-- existe neste banco. Ligada agora, esta metade reprovaria o estado normal.
-- E031 grava a lista de policies como baseline e troca os dois `skip` abaixo
-- pelas asserções de verdade.

SELECT skip(
  'metade (b) ligada em E031: policy de pagamento decidindo so por papel. '
  'Hoje acesso_pode nao existe no Finance, logo isto reprovaria o estado normal.'
);

SELECT skip(
  'metade (b) ligada em E031: baseline das policies de contas_pagar e '
  'solicitacoes_aprovacao gravado naquela etapa.'
);

SELECT * FROM finish();

ROLLBACK;
