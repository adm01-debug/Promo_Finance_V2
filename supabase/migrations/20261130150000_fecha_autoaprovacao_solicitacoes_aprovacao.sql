-- ============================================================================
-- Fecha a autoaprovação em solicitacoes_aprovacao
-- ----------------------------------------------------------------------------
-- Por quê: a única policy da tabela era "Owner manage aprovacoes" (ALL,
-- USING/WITH CHECK user_id = auth.uid()): o solicitante via, editava e
-- apagava só a própria linha — e mais ninguém via nada.
--
-- 1) aprovar_solicitacao_pagamento() é SECURITY INVOKER; o SELECT inicial
--    (FOR UPDATE) já roda sob RLS do chamador. Com a policy antiga, um
--    segundo aprovador não enxergava a solicitação pendente — NOT FOUND,
--    erro solicitacao_nao_pendente. Com aprovadores_obrigatorios=1 (as 3
--    únicas faixas ativas em produção hoje), o próprio solicitante já
--    fecha o quorum sozinho: toda aprovação registrada até agora é
--    autoaprovação por construção.
-- 2) A policy ALL também cobria UPDATE: nada impedia o dono gravar
--    status='aprovado'/aprovado_por direto na tabela, sem passar pela RPC.
--
-- Desenho da visibilidade (2 funções, não 1 — ver nota de segurança):
-- - private.solicitacao_aprovacao_empresa_id(entidade_id, entidade_tipo,
--   conta_pagar_id): resolve o empresa_id via entidade_id (ou
--   conta_pagar_id, fallback legado) contra contas_pagar/contas_receber.
--   Schema private: NUNCA exposto pelo PostgREST. REVOKE ALL de
--   PUBLIC/anon/authenticated — só postgres/service_role têm EXECUTE.
--   Não é SECURITY DEFINER: só é chamada de dentro de uma função DEFINER
--   (que já trocou o current_user), por isso ainda atravessa a RLS de
--   contas_pagar/contas_receber sem precisar da própria elevação.
-- - public.solicitacao_aprovacao_visivel(p_solicitante_id, p_entidade_id,
--   p_entidade_tipo, p_conta_pagar_id) RETURNS boolean, SECURITY DEFINER:
--   única função pública do desenho. Reavalia auth.uid()/has_role/
--   empresa_acessivel do CHAMADOR real a cada chamada — rodar via RPC
--   direto com o user_id de outra pessoa não revela nada que o próprio
--   chamador já não enxergaria (true/false sobre a própria visibilidade,
--   nunca um dado bruto de outro inquilino).
--
--   NOTA DE SEGURANÇA (por que não é só 1 função retornando empresa_id):
--   uma 1a versão deste desenho tinha só um resolver público SECURITY
--   DEFINER retornando o empresa_id bruto, com EXECUTE para authenticated
--   (necessário pra RLS funcionar). PostgREST expõe toda função com
--   EXECUTE como RPC — então qualquer usuário logado podia chamar com um
--   conta_pagar_id arbitrário de QUALQUER empresa e descobrir a qual
--   empresa ele pertence (enumeração cross-tenant, mesma classe do Gap
--   #31 que scripts/security/test-privilege-baseline.sql já documenta).
--   Corrigido antes de abrir a PR, rodando esse próprio gate contra o que
--   já estava aplicado.
--
-- RLS nova: SELECT/UPDATE liberadas para quem solicitou OU para quem
-- solicitacao_aprovacao_visivel() devolve true (admin/financeiro com
-- acesso à empresa da entidade; só admin se a entidade não resolve
-- empresa — dados de hoje: 100% das 10 linhas têm entidade_id E
-- conta_pagar_id NULL). WITH CHECK do UPDATE: quem solicitou nunca pode
-- gravar status='aprovado' nem preencher aprovado_por na própria linha;
-- quem aprova tem que ser user_id <> auth.uid().
--
-- aprovar_solicitacao_pagamento() ganha guarda explícita:
-- auth.uid() = solicitante -> RAISE EXCEPTION autoaprovacao_nao_permitida
-- (42501), antes de registrar qualquer assinatura.
--
-- Achado à parte (não corrigido aqui): as 10 linhas reais têm entidade_id
-- E conta_pagar_id NULL — a RPC nunca funcionou para nenhuma delas; as 2
-- já "aprovadas" foram gravadas via UPDATE direto, só possível com a
-- policy antiga.
--
-- Idempotente (CREATE OR REPLACE + DROP/CREATE POLICY); sem CONCURRENTLY.
-- ============================================================================

DROP POLICY IF EXISTS "Owner manage aprovacoes" ON public.solicitacoes_aprovacao;
DROP POLICY IF EXISTS solicitacoes_aprovacao_select ON public.solicitacoes_aprovacao;
DROP POLICY IF EXISTS solicitacoes_aprovacao_update ON public.solicitacoes_aprovacao;

-- Drift de replay: a tabela nasceu em 20251214183409 sem entidade_id/entidade_tipo
-- e o CREATE TABLE IF NOT EXISTS de 20260518180000 nunca as acrescentou. Em
-- produção as colunas existem; num replay do zero esta migration quebrava em
-- "column entidade_id does not exist". Garantir aqui, antes de qualquer uso.
ALTER TABLE public.solicitacoes_aprovacao
  ADD COLUMN IF NOT EXISTS entidade_tipo text,
  ADD COLUMN IF NOT EXISTS entidade_id uuid,
  ADD COLUMN IF NOT EXISTS user_id uuid DEFAULT auth.uid();

DROP FUNCTION IF EXISTS public.solicitacao_aprovacao_empresa_id(uuid, text, uuid);

CREATE OR REPLACE FUNCTION private.solicitacao_aprovacao_empresa_id(
  p_entidade_id uuid, p_entidade_tipo text, p_conta_pagar_id uuid
)
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_catalog'
AS $fn$
  SELECT COALESCE(
    (SELECT cp.empresa_id FROM public.contas_pagar  cp WHERE cp.id = COALESCE(p_entidade_id, p_conta_pagar_id)),
    (SELECT cr.empresa_id FROM public.contas_receber cr WHERE cr.id = COALESCE(p_entidade_id, p_conta_pagar_id))
  );
$fn$;

REVOKE ALL ON FUNCTION private.solicitacao_aprovacao_empresa_id(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.solicitacao_aprovacao_empresa_id(uuid, text, uuid) TO postgres, service_role;

COMMENT ON FUNCTION private.solicitacao_aprovacao_empresa_id(uuid, text, uuid) IS
  'Resolve o empresa_id de uma solicitacoes_aprovacao via entidade_id (ou conta_pagar_id legado), contra contas_pagar/contas_receber. Schema private: nunca exposta via PostgREST, e sem EXECUTE para anon/authenticated — só chamada de dentro de public.solicitacao_aprovacao_visivel() (SECURITY DEFINER), que já trocou o current_user. Evita que qualquer authenticated chame direto e enumere empresa_id por conta_pagar_id de outro inquilino.';

CREATE OR REPLACE FUNCTION public.solicitacao_aprovacao_visivel(
  p_solicitante_id uuid, p_entidade_id uuid, p_entidade_tipo text, p_conta_pagar_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $fn$
  SELECT p_solicitante_id = auth.uid()
    OR (
      has_role(auth.uid(), 'admin'::app_role)
      AND (
        private.solicitacao_aprovacao_empresa_id(p_entidade_id, p_entidade_tipo, p_conta_pagar_id) IS NULL
        OR empresa_acessivel(private.solicitacao_aprovacao_empresa_id(p_entidade_id, p_entidade_tipo, p_conta_pagar_id))
      )
    )
    OR (
      has_role(auth.uid(), 'financeiro'::app_role)
      AND empresa_acessivel(private.solicitacao_aprovacao_empresa_id(p_entidade_id, p_entidade_tipo, p_conta_pagar_id))
    )
$fn$;

REVOKE ALL ON FUNCTION public.solicitacao_aprovacao_visivel(uuid, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.solicitacao_aprovacao_visivel(uuid, uuid, text, uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.solicitacao_aprovacao_visivel(uuid, uuid, text, uuid) IS
  'Predicado de RLS de solicitacoes_aprovacao: true se quem chama (auth.uid()) é o próprio solicitante OU admin/financeiro com empresa_acessivel na empresa da entidade referenciada (ou admin, se a entidade não resolve empresa). DEFINER só para poder ler contas_pagar/contas_receber de qualquer empresa ao resolver o vínculo via private.solicitacao_aprovacao_empresa_id(); a decisão em si sempre reavalia auth.uid()/has_role/empresa_acessivel do chamador — chamar via RPC direto com p_solicitante_id de outra pessoa não revela nada que o próprio chamador já não enxergaria.';

CREATE POLICY solicitacoes_aprovacao_select ON public.solicitacoes_aprovacao
  FOR SELECT TO authenticated
  USING (
    -- auth.uid() literal aqui (não só dentro da função) para o Gate #15 de
    -- scripts/security/test-privilege-baseline.sql reconhecer o predicado de
    -- inquilino na própria policy, sem depender do search_path na hora de
    -- decompilar o texto da policy (pg_get_expr esconde o "auth." quando o
    -- schema auth está no search_path de quem lê pg_policies).
    user_id = auth.uid()
    OR public.solicitacao_aprovacao_visivel(user_id, entidade_id, entidade_tipo, conta_pagar_id)
  );

CREATE POLICY solicitacoes_aprovacao_insert ON public.solicitacoes_aprovacao
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY solicitacoes_aprovacao_update ON public.solicitacoes_aprovacao
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR public.solicitacao_aprovacao_visivel(user_id, entidade_id, entidade_tipo, conta_pagar_id)
  )
  WITH CHECK (
    -- Quem solicitou pode editar/cancelar a própria solicitação, mas nunca
    -- aprová-la: nem status='aprovado' nem aprovado_por preenchido.
    (user_id = auth.uid() AND status <> 'aprovado' AND aprovado_por IS NULL)
    OR (
      -- Aprovador tem que ser outra pessoa, nunca quem pediu.
      user_id <> auth.uid()
      AND public.solicitacao_aprovacao_visivel(user_id, entidade_id, entidade_tipo, conta_pagar_id)
    )
  );

CREATE POLICY solicitacoes_aprovacao_delete ON public.solicitacoes_aprovacao
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND status = 'pendente');

-- ----------------------------------------------------------------------------
-- aprovar_solicitacao_pagamento: guarda explícita contra autoaprovação
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.aprovar_solicitacao_pagamento(p_solicitacao_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_conta_pagar_id uuid;
  v_empresa_id uuid;
  v_solicitante_id uuid;
  v_fornecedor text;
  v_linhas integer;
  v_assinaturas integer;
  v_quorum integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa aprovações concorrentes da mesma solicitação: a
  -- segunda transação só enxerga a linha depois do commit da primeira, já fora
  -- do filtro `status = 'pendente'` (ou já com o quorum atingido no status
  -- 'aprovado').
  SELECT s.conta_pagar_id, cp.empresa_id, s.user_id
    INTO v_conta_pagar_id, v_empresa_id, v_solicitante_id
  FROM public.solicitacoes_aprovacao s
  LEFT JOIN public.contas_pagar cp ON cp.id = s.conta_pagar_id
  WHERE s.id = p_solicitacao_id
    AND s.status = 'pendente'
  FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'solicitacao_nao_pendente' USING ERRCODE = 'P0002';
  END IF;

  IF v_conta_pagar_id IS NULL THEN
    RAISE EXCEPTION 'solicitacao_sem_conta_pagar' USING ERRCODE = '22023';
  END IF;

  -- Segregação de função: quem solicitou nunca pode contar como aprovador da
  -- própria solicitação, nenhuma faixa de alçada admite exceção.
  IF v_uid = v_solicitante_id THEN
    RAISE EXCEPTION 'autoaprovacao_nao_permitida' USING ERRCODE = '42501';
  END IF;

  -- Quorum = aprovadores_obrigatorios da menor faixa ativa da empresa
  -- (mesma regra de leitura do painel de alçada).
  SELECT COALESCE(
    (SELECT cf.aprovadores_obrigatorios
       FROM public.configuracoes_aprovacao cf
      WHERE cf.ativo
        AND (cf.empresa_id IS NULL OR cf.empresa_id = v_empresa_id)
      ORDER BY cf.valor_minimo_aprovacao ASC NULLS LAST
      LIMIT 1),
    1
  ) INTO v_quorum;

  -- Registra a assinatura (idempotente por usuário).
  INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
  VALUES (p_solicitacao_id, v_uid)
  ON CONFLICT (solicitacao_id, user_id) DO NOTHING;

  SELECT COUNT(DISTINCT user_id)::int
    INTO v_assinaturas
  FROM public.aprovacao_assinaturas
  WHERE solicitacao_id = p_solicitacao_id;

  IF v_assinaturas < v_quorum THEN
    RETURN jsonb_build_object(
      'solicitacao_id', p_solicitacao_id,
      'status', 'pendente',
      'assinaturas', v_assinaturas,
      'quorum', v_quorum
    );
  END IF;

  -- Quorum atingido: aprova de fato, na mesma transação.
  -- Libera a guarda de autoaprovação do gatilho private.contas_pagar_alcada_aprovacao
  -- só para este UPDATE (local à transação).
  PERFORM set_config('app.aprovacao_rpc', 'on', true);

  UPDATE public.contas_pagar
     SET aprovado_por = v_uid,
         updated_at = now()
   WHERE id = v_conta_pagar_id
  RETURNING fornecedor_nome INTO v_fornecedor;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  PERFORM set_config('app.aprovacao_rpc', 'off', true);
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;

  UPDATE public.solicitacoes_aprovacao
     SET status = 'aprovado',
         aprovado_por = v_uid,
         aprovado_em = now()
   WHERE id = p_solicitacao_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'solicitacao_inacessivel' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'solicitacao_id', p_solicitacao_id,
    'conta_pagar_id', v_conta_pagar_id,
    'fornecedor_nome', v_fornecedor,
    'status', 'aprovado',
    'aprovado_por', v_uid,
    'assinaturas', v_assinaturas,
    'quorum', v_quorum
  );
END
$function$;

COMMENT ON FUNCTION public.aprovar_solicitacao_pagamento(uuid) IS
  'Registra assinatura de aprovação e, ao atingir o quorum da alçada, aprova de fato (libera o gatilho private.contas_pagar_alcada_aprovacao via app.aprovacao_rpc). SECURITY INVOKER: roda com RLS do chamador em solicitacoes_aprovacao/contas_pagar. Bloqueia explicitamente quem solicitou (autoaprovacao_nao_permitida, 42501) — a assinatura do próprio solicitante nunca é registrada.';

NOTIFY pgrst, 'reload schema';
