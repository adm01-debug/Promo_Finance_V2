-- ============================================================
-- Trava do PIX a fornecedor: chave cadastrada e validada + alçada
-- ------------------------------------------------------------
-- Regras do dono (06/12/2026, REGRAS-PAGAMENTO-FORNECEDOR A8–A10, B3–B4):
--   * o PIX só sai para a chave CADASTRADA e VALIDADA do fornecedor;
--   * titular da chave = CNPJ do fornecedor;
--   * chave nova ou trocada fica bloqueada até a validação, com 24 h de
--     espera desde a troca e o registro da videochamada gravada
--     (referência ao arquivo/link + quem validou + quando);
--   * aprovação obrigatória antes de pagar: até R$ 5.000 aprova o papel
--     "analista financeiro"; acima, só o papel "coordenador financeiro";
--     SEM teto de valor;
--   * recusa exige motivo; sem aprovação o sistema não deixa marcar "pago";
--   * trava contra PIX em dobro além da idempotência: mesma chave + valor +
--     fornecedor no mesmo dia exige confirmação explícita.
--
-- Antes desta migration, `transferir_pix` (edge asaas-proxy) pagava a chave
-- digitada na requisição, sem comparar com cadastro, sem titular, sem espera
-- e sem alçada. A edge passa a chamar `public.reservar_pix_fornecedor`, que
-- decide e reserva a transferência na mesma transação.
--
-- Papéis por tabela (não por nome de pessoa): quem ocupa cada papel é
-- cadastrado em `public.papeis_alcada_pagamento` por um admin.
-- ============================================================

-- 1. Papéis de alçada --------------------------------------------------------
CREATE TABLE public.papeis_alcada_pagamento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  papel text NOT NULL
    CONSTRAINT papeis_alcada_pagamento_papel_check
    CHECK (papel IN ('analista_financeiro', 'coordenador_financeiro')),
  ativo boolean NOT NULL DEFAULT true,
  atribuido_por uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT papeis_alcada_pagamento_unico UNIQUE (user_id, papel)
);

COMMENT ON TABLE public.papeis_alcada_pagamento IS
  'Quem aprova pagamento a fornecedor: analista_financeiro (até o limite de '
  'private.alcada_limite_analista()) e coordenador_financeiro (qualquer valor).';

ALTER TABLE public.papeis_alcada_pagamento ENABLE ROW LEVEL SECURITY;

CREATE POLICY papeis_alcada_pagamento_select ON public.papeis_alcada_pagamento
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY papeis_alcada_pagamento_admin_insert ON public.papeis_alcada_pagamento
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY papeis_alcada_pagamento_admin_update ON public.papeis_alcada_pagamento
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY papeis_alcada_pagamento_admin_delete ON public.papeis_alcada_pagamento
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

REVOKE ALL ON public.papeis_alcada_pagamento FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.papeis_alcada_pagamento TO authenticated;
GRANT ALL ON public.papeis_alcada_pagamento TO service_role;

-- Limite do analista (regra A9). Mudar o valor = nova migration.
CREATE OR REPLACE FUNCTION private.alcada_limite_analista()
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$ SELECT 5000::numeric $$;

-- O usuário tem papel ativo para aprovar um pagamento a fornecedor deste valor?
CREATE OR REPLACE FUNCTION private.aprovador_na_alcada(p_user_id uuid, p_valor numeric)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT p_user_id IS NOT NULL
     AND p_valor IS NOT NULL
     AND EXISTS (
       SELECT 1
         FROM public.papeis_alcada_pagamento p
        WHERE p.user_id = p_user_id
          AND p.ativo
          AND (
                p.papel = 'coordenador_financeiro'
             OR (p.papel = 'analista_financeiro' AND p_valor <= private.alcada_limite_analista())
          )
     )
$$;

REVOKE ALL ON FUNCTION private.alcada_limite_analista() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.aprovador_na_alcada(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.alcada_limite_analista() TO authenticated, service_role;
-- `aprovar_solicitacao_pagamento` é SECURITY INVOKER: o aprovador precisa
-- executar a checagem. Ela só responde verdadeiro/falso sobre um usuário.
GRANT EXECUTE ON FUNCTION private.aprovador_na_alcada(uuid, numeric) TO authenticated, service_role;

-- A solicitação MAIS RECENTE da conta está aprovada e assinada por alguém,
-- diferente de quem pediu, com papel suficiente para o valor?
-- Mesma ordenação do gatilho de alçada e do diálogo (DESC sem NULLS LAST).
CREATE OR REPLACE FUNCTION private.pagamento_fornecedor_aprovado(p_conta_pagar_id uuid, p_valor numeric)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM (
        SELECT s.id, s.status, s.user_id, s.solicitado_por
          FROM public.solicitacoes_aprovacao s
         WHERE s.conta_pagar_id = p_conta_pagar_id
         ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
         LIMIT 1
      ) ult
      JOIN public.aprovacao_assinaturas a ON a.solicitacao_id = ult.id
     WHERE ult.status = 'aprovado'
       AND a.user_id IS DISTINCT FROM ult.user_id
       AND a.user_id IS DISTINCT FROM ult.solicitado_por
       AND private.aprovador_na_alcada(a.user_id, p_valor)
  )
$$;

REVOKE ALL ON FUNCTION private.pagamento_fornecedor_aprovado(uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.pagamento_fornecedor_aprovado(uuid, numeric) TO service_role;

-- 2. Chave PIX do fornecedor ----------------------------------------------------
-- Uma linha por chave cadastrada. Troca de chave = nova linha `pendente` e a
-- anterior `revogada` (o histórico fica). Escrita só pelas RPCs abaixo.
CREATE TABLE public.fornecedor_chaves_pix (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas (id),
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores (id) ON DELETE RESTRICT,
  chave_pix text NOT NULL CHECK (length(btrim(chave_pix)) > 0),
  tipo_chave text NOT NULL CHECK (tipo_chave IN ('CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP')),
  titular_documento text NOT NULL CHECK (titular_documento ~ '^[0-9]{11}$|^[0-9]{14}$'),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'validada', 'revogada')),
  cadastrada_por uuid NOT NULL,
  cadastrada_em timestamptz NOT NULL DEFAULT now(),
  video_validacao_ref text,
  validada_por uuid,
  validada_em timestamptz,
  revogada_por uuid,
  revogada_em timestamptz,
  motivo_revogacao text,
  CONSTRAINT fornecedor_chaves_pix_validacao_completa CHECK (
    status <> 'validada'
    OR (length(btrim(coalesce(video_validacao_ref, ''))) > 0
        AND validada_por IS NOT NULL
        AND validada_em IS NOT NULL)
  )
);

COMMENT ON TABLE public.fornecedor_chaves_pix IS
  'Chave PIX do fornecedor. O PIX só sai para a chave validada (videochamada '
  'gravada registrada) e cadastrada há 24 h ou mais. Ver reservar_pix_fornecedor.';
COMMENT ON COLUMN public.fornecedor_chaves_pix.video_validacao_ref IS
  'Link ou caminho do arquivo da videochamada gravada com o fornecedor.';

-- No máximo uma chave em uso (pendente ou validada) por fornecedor.
CREATE UNIQUE INDEX fornecedor_chaves_pix_uma_ativa
  ON public.fornecedor_chaves_pix (fornecedor_id)
  WHERE status <> 'revogada';
CREATE INDEX fornecedor_chaves_pix_empresa_id ON public.fornecedor_chaves_pix (empresa_id);

ALTER TABLE public.fornecedor_chaves_pix ENABLE ROW LEVEL SECURITY;

CREATE POLICY fornecedor_chaves_pix_select ON public.fornecedor_chaves_pix
  FOR SELECT TO authenticated
  USING (
    public.empresa_acessivel(empresa_id)
    AND public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
  );

REVOKE ALL ON public.fornecedor_chaves_pix FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.fornecedor_chaves_pix TO authenticated;
GRANT ALL ON public.fornecedor_chaves_pix TO service_role;

-- Normaliza a chave para comparação (documento/telefone só dígitos; e-mail e
-- aleatória em minúsculas).
CREATE OR REPLACE FUNCTION private.normalizar_chave_pix(p_chave text, p_tipo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN p_chave IS NULL THEN NULL
    WHEN upper(p_tipo) IN ('CPF', 'CNPJ', 'PHONE') THEN regexp_replace(p_chave, '[^0-9]', '', 'g')
    ELSE lower(btrim(p_chave))
  END
$$;

REVOKE ALL ON FUNCTION private.normalizar_chave_pix(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.normalizar_chave_pix(text, text) TO authenticated, service_role;

-- Cadastra (ou troca) a chave do fornecedor. A anterior é revogada e a nova
-- nasce `pendente`: bloqueada até a validação e as 24 h.
CREATE OR REPLACE FUNCTION public.cadastrar_chave_pix_fornecedor(
  p_fornecedor_id uuid,
  p_chave_pix text,
  p_tipo_chave text,
  p_titular_documento text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa_id uuid;
  v_cnpj text;
  v_titular text := regexp_replace(coalesce(p_titular_documento, ''), '[^0-9]', '', 'g');
  v_tipo text := upper(btrim(coalesce(p_tipo_chave, '')));
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT f.empresa_id, regexp_replace(coalesce(f.cnpj, f.cnpj_cpf, ''), '[^0-9]', '', 'g')
    INTO v_empresa_id, v_cnpj
    FROM public.fornecedores f
   WHERE f.id = p_fornecedor_id
   FOR UPDATE;

  IF NOT FOUND OR NOT public.empresa_acessivel(v_empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'fornecedor_inacessivel' USING ERRCODE = '42501';
  END IF;

  IF v_cnpj = '' THEN
    RAISE EXCEPTION 'fornecedor_sem_cnpj' USING ERRCODE = '22023',
      HINT = 'Cadastre o CNPJ do fornecedor antes da chave PIX.';
  END IF;

  IF v_titular <> v_cnpj THEN
    RAISE EXCEPTION 'titular_diferente_do_fornecedor' USING ERRCODE = '22023',
      DETAIL = 'O titular da chave PIX precisa ser o CNPJ do fornecedor.';
  END IF;

  IF v_tipo NOT IN ('CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP') OR btrim(coalesce(p_chave_pix, '')) = '' THEN
    RAISE EXCEPTION 'chave_pix_invalida' USING ERRCODE = '22023';
  END IF;

  UPDATE public.fornecedor_chaves_pix
     SET status = 'revogada',
         revogada_por = v_uid,
         revogada_em = now(),
         motivo_revogacao = 'troca de chave'
   WHERE fornecedor_id = p_fornecedor_id
     AND status <> 'revogada';

  INSERT INTO public.fornecedor_chaves_pix
    (empresa_id, fornecedor_id, chave_pix, tipo_chave, titular_documento, cadastrada_por)
  VALUES
    (v_empresa_id, p_fornecedor_id, btrim(p_chave_pix), v_tipo, v_titular, v_uid)
  RETURNING id INTO v_id;

  RETURN v_id;
END
$$;

-- Registra a videochamada gravada e libera a chave (o PIX ainda espera as
-- 24 h desde o cadastro: as duas travas valem juntas).
CREATE OR REPLACE FUNCTION public.validar_chave_pix_fornecedor(
  p_chave_id uuid,
  p_video_validacao_ref text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa_id uuid;
  v_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT c.empresa_id, c.status
    INTO v_empresa_id, v_status
    FROM public.fornecedor_chaves_pix c
   WHERE c.id = p_chave_id
   FOR UPDATE;

  IF NOT FOUND OR NOT public.empresa_acessivel(v_empresa_id) THEN
    RAISE EXCEPTION 'chave_inacessivel' USING ERRCODE = '42501';
  END IF;

  -- Quem valida precisa ocupar um papel de alçada do financeiro.
  IF NOT EXISTS (
    SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = v_uid AND p.ativo
  ) THEN
    RAISE EXCEPTION 'sem_papel_para_validar' USING ERRCODE = '42501';
  END IF;

  IF v_status <> 'pendente' THEN
    RAISE EXCEPTION 'chave_nao_pendente' USING ERRCODE = '22023';
  END IF;

  IF length(btrim(coalesce(p_video_validacao_ref, ''))) < 8 THEN
    RAISE EXCEPTION 'video_validacao_obrigatorio' USING ERRCODE = '22023',
      HINT = 'Informe o link ou o arquivo da videochamada gravada com o fornecedor.';
  END IF;

  UPDATE public.fornecedor_chaves_pix
     SET status = 'validada',
         video_validacao_ref = btrim(p_video_validacao_ref),
         validada_por = v_uid,
         validada_em = now()
   WHERE id = p_chave_id;
END
$$;

REVOKE ALL ON FUNCTION public.cadastrar_chave_pix_fornecedor(uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.validar_chave_pix_fornecedor(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cadastrar_chave_pix_fornecedor(uuid, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validar_chave_pix_fornecedor(uuid, text) TO authenticated, service_role;

-- 3. Recusa exige motivo ---------------------------------------------------------
-- NOT VALID: duas recusas antigas sem motivo ficam como estão; vale daqui em diante.
ALTER TABLE public.solicitacoes_aprovacao
  ADD CONSTRAINT solicitacoes_aprovacao_recusa_com_motivo
  CHECK (status <> 'rejeitado' OR length(btrim(coalesce(motivo_rejeicao, ''))) > 0)
  NOT VALID;

-- 4. Aprovação respeita a alçada por papel ----------------------------------------
-- Mesmo corpo da versão de produção (20261130150000 + quorum), com a checagem
-- de papel para contas de fornecedor.
CREATE OR REPLACE FUNCTION public.aprovar_solicitacao_pagamento(p_solicitacao_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_conta_pagar_id uuid;
  v_empresa_id uuid;
  v_solicitante_id uuid;
  v_fornecedor_id uuid;
  v_valor numeric;
  v_fornecedor text;
  v_linhas integer;
  v_assinaturas integer;
  v_quorum integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa aprovações concorrentes da mesma solicitação.
  SELECT s.conta_pagar_id, cp.empresa_id, s.user_id, cp.fornecedor_id, cp.valor
    INTO v_conta_pagar_id, v_empresa_id, v_solicitante_id, v_fornecedor_id, v_valor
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

  -- Segregação de função: quem solicitou nunca aprova a própria solicitação.
  IF v_uid = v_solicitante_id THEN
    RAISE EXCEPTION 'autoaprovacao_nao_permitida' USING ERRCODE = '42501';
  END IF;

  -- Alçada por papel (A9): pagamento a fornecedor até o limite aprova o
  -- analista financeiro; acima, só o coordenador financeiro. Sem teto.
  IF v_fornecedor_id IS NOT NULL AND NOT private.aprovador_na_alcada(v_uid, v_valor) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = format(
        'Pagamento a fornecedor de R$ %s: até R$ %s aprova o analista financeiro; acima, só o coordenador financeiro.',
        v_valor, private.alcada_limite_analista()
      );
  END IF;

  SELECT COALESCE(
    (SELECT cf.aprovadores_obrigatorios
       FROM public.configuracoes_aprovacao cf
      WHERE cf.ativo
        AND (cf.empresa_id IS NULL OR cf.empresa_id = v_empresa_id)
      ORDER BY cf.valor_minimo_aprovacao ASC NULLS LAST
      LIMIT 1),
    1
  ) INTO v_quorum;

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

-- 5. Sem aprovação na alçada, conta de fornecedor não vira "pago" ---------------
-- Mesmo corpo da versão de produção (20261129061500), com o bloco do
-- fornecedor antes da faixa configurável: para fornecedor não existe valor
-- abaixo do qual o pagamento dispense aprovação.
CREATE OR REPLACE FUNCTION private.contas_pagar_alcada_aprovacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_pagamento boolean;
  v_limite numeric;
  v_quorum integer;
  v_solicitacao_id uuid;
  v_solicitacao_status text;
  v_assinaturas integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Autoaprovação: só a RPC de aprovação grava aprovado_por, e com o próprio
  -- aprovador. Limpar ou trocar o aprovador também é bloqueado.
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND NOT (
       current_setting('app.aprovacao_rpc', true) IS NOT DISTINCT FROM 'on'
       AND NEW.aprovado_por IS NOT DISTINCT FROM v_uid
     ) THEN
    RAISE EXCEPTION 'aprovado_por só pode ser gravado pela aprovação formal do pagamento'
      USING ERRCODE = '42501',
            HINT = 'Use a solicitação de aprovação (aprovar_solicitacao_pagamento).';
  END IF;

  v_pagamento :=
       (NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago')
    OR (NEW.status = 'parcial'
        AND OLD.status IS DISTINCT FROM 'parcial'
        AND OLD.status IS DISTINCT FROM 'pago')
    OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0);

  IF NOT v_pagamento THEN
    RETURN NEW;
  END IF;

  IF NEW.fornecedor_id IS NOT NULL
     AND NOT private.pagamento_fornecedor_aprovado(NEW.id, GREATEST(OLD.valor, NEW.valor)) THEN
    RAISE EXCEPTION 'Pagamento a fornecedor exige aprovação na alçada'
      USING ERRCODE = '42501',
            DETAIL = format(
              'conta_pagar %s: valor %s; até R$ %s aprova o analista financeiro, acima só o coordenador financeiro',
              NEW.id, GREATEST(OLD.valor, NEW.valor), private.alcada_limite_analista()
            );
  END IF;

  SELECT COALESCE(cf.valor_minimo_aprovacao, 0),
         COALESCE(cf.aprovadores_obrigatorios, 1)
    INTO v_limite, v_quorum
  FROM public.configuracoes_aprovacao cf
  WHERE cf.ativo IS TRUE
    AND (cf.empresa_id IS NULL OR cf.empresa_id = NEW.empresa_id)
  ORDER BY cf.valor_minimo_aprovacao ASC NULLS LAST
  LIMIT 1;

  IF NOT FOUND OR GREATEST(OLD.valor, NEW.valor) < v_limite THEN
    RETURN NEW;
  END IF;

  -- DESC sem NULLS LAST: mesma ordem do .order('solicitado_em', desc) do
  -- PostgREST usado pelo diálogo.
  SELECT s.id, s.status
    INTO v_solicitacao_id, v_solicitacao_status
  FROM public.solicitacoes_aprovacao s
  WHERE s.conta_pagar_id = NEW.id
  ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
  LIMIT 1;

  IF v_solicitacao_status = 'aprovado' THEN
    SELECT count(DISTINCT a.user_id)::int
      INTO v_assinaturas
    FROM public.aprovacao_assinaturas a
    WHERE a.solicitacao_id = v_solicitacao_id;

    IF v_assinaturas >= v_quorum THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Pagamento acima da alçada exige aprovação'
    USING ERRCODE = '42501',
          DETAIL = format(
            'conta_pagar %s: valor %s >= alçada %s; solicitação mais recente: %s',
            NEW.id, GREATEST(OLD.valor, NEW.valor), v_limite,
            COALESCE(v_solicitacao_status, 'nenhuma')
          );
END
$function$;

-- 6. Transferência ligada à conta, ao fornecedor e à chave usada ----------------
ALTER TABLE public.asaas_transfers
  ADD COLUMN conta_pagar_id uuid REFERENCES public.contas_pagar (id),
  ADD COLUMN fornecedor_id uuid REFERENCES public.fornecedores (id),
  ADD COLUMN fornecedor_chave_pix_id uuid REFERENCES public.fornecedor_chaves_pix (id);

CREATE INDEX idx_asaas_transfers_fornecedor_dia
  ON public.asaas_transfers (fornecedor_id, created_at);
CREATE INDEX idx_asaas_transfers_conta_pagar_id ON public.asaas_transfers (conta_pagar_id);
CREATE INDEX idx_asaas_transfers_fornecedor_chave_pix_id ON public.asaas_transfers (fornecedor_chave_pix_id);

-- 7. Decisão + reserva do PIX a fornecedor, numa transação só ------------------
-- Chamada só pela edge asaas-proxy (service_role), que já autenticou o usuário
-- e conferiu o vínculo com a empresa. Devolve:
--   {liberado: false, codigo, mensagem}             → não paga
--   {liberado: true, nova: true|false, reserva: {}} → nova=false: idempotência
-- O lock por fornecedor fecha a janela entre a checagem de duplicidade e a
-- reserva (duas abas com chaves de idempotência diferentes).
CREATE OR REPLACE FUNCTION public.reservar_pix_fornecedor(
  p_user_id uuid,
  p_empresa_id uuid,
  p_conta_pagar_id uuid,
  p_valor numeric,
  p_idempotency_key text,
  p_chave_informada text DEFAULT NULL,
  p_descricao text DEFAULT NULL,
  p_confirmar_duplicado boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_existente public.asaas_transfers%ROWTYPE;
  v_reserva public.asaas_transfers%ROWTYPE;
  v_conta record;
  v_chave public.fornecedor_chaves_pix%ROWTYPE;
  v_cnpj text;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_duplicado boolean;
BEGIN
  IF p_user_id IS NULL OR p_empresa_id IS NULL OR p_conta_pagar_id IS NULL
     OR btrim(coalesce(p_idempotency_key, '')) = '' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'dados_incompletos',
      'mensagem', 'Informe a conta a pagar, a empresa e a chave de idempotência.');
  END IF;

  -- Idempotência: a mesma chave devolve a reserva existente, sem novo PIX.
  SELECT * INTO v_existente
    FROM public.asaas_transfers t
   WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  SELECT cp.id, cp.empresa_id, cp.fornecedor_id, cp.valor, cp.valor_pago, cp.status, cp.deleted_at
    INTO v_conta
    FROM public.contas_pagar cp
   WHERE cp.id = p_conta_pagar_id;

  IF NOT FOUND OR v_conta.deleted_at IS NOT NULL OR v_conta.empresa_id IS DISTINCT FROM p_empresa_id THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_nao_encontrada',
      'mensagem', 'Conta a pagar não encontrada nesta empresa.');
  END IF;

  IF v_conta.fornecedor_id IS NULL THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_sem_fornecedor',
      'mensagem', 'O PIX só sai para conta a pagar de fornecedor cadastrado.');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('pix_fornecedor:' || v_conta.fornecedor_id::text, 0));

  IF v_conta.status IN ('pago', 'cancelado') THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_encerrada',
      'mensagem', 'Esta conta já está paga ou cancelada.');
  END IF;

  IF p_valor IS NULL OR p_valor <= 0
     OR p_valor > v_conta.valor - coalesce(v_conta.valor_pago, 0) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'valor_invalido',
      'mensagem', 'O valor precisa ser positivo e no máximo o saldo da conta.');
  END IF;

  SELECT * INTO v_chave
    FROM public.fornecedor_chaves_pix c
   WHERE c.fornecedor_id = v_conta.fornecedor_id
     AND c.status <> 'revogada';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_nao_cadastrada',
      'mensagem', 'O fornecedor não tem chave PIX cadastrada.');
  END IF;

  IF v_chave.status <> 'validada' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_aguardando_validacao',
      'mensagem', 'A chave PIX do fornecedor aguarda a validação por videochamada gravada.');
  END IF;

  IF v_chave.cadastrada_em > now() - interval '24 hours' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_em_espera',
      'mensagem', 'Chave PIX nova ou trocada: o pagamento só é liberado 24 h depois do cadastro.',
      'liberada_em', v_chave.cadastrada_em + interval '24 hours');
  END IF;

  SELECT regexp_replace(coalesce(f.cnpj, f.cnpj_cpf, ''), '[^0-9]', '', 'g')
    INTO v_cnpj
    FROM public.fornecedores f
   WHERE f.id = v_conta.fornecedor_id;

  IF v_chave.empresa_id IS DISTINCT FROM p_empresa_id
     OR coalesce(v_cnpj, '') = '' OR v_chave.titular_documento IS DISTINCT FROM v_cnpj THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'titular_diferente',
      'mensagem', 'O titular da chave PIX não é o CNPJ do fornecedor.');
  END IF;

  IF btrim(coalesce(p_chave_informada, '')) <> ''
     AND private.normalizar_chave_pix(p_chave_informada, v_chave.tipo_chave)
         IS DISTINCT FROM private.normalizar_chave_pix(v_chave.chave_pix, v_chave.tipo_chave) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_diferente_do_cadastro',
      'mensagem', 'A chave informada não é a chave cadastrada e validada do fornecedor.');
  END IF;

  IF NOT private.pagamento_fornecedor_aprovado(v_conta.id, GREATEST(v_conta.valor, p_valor)) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'sem_aprovacao_na_alcada',
      'mensagem', format(
        'Pagamento sem aprovação na alçada: até R$ %s aprova o analista financeiro; acima, só o coordenador financeiro.',
        private.alcada_limite_analista()));
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.asaas_transfers t
     WHERE t.fornecedor_id = v_conta.fornecedor_id
       AND t.valor = p_valor
       AND t.chave_pix = v_chave.chave_pix
       AND coalesce(t.status, '') NOT IN ('FAILED', 'CANCELLED')
       AND (t.created_at AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
  ) INTO v_duplicado;

  IF v_duplicado AND NOT coalesce(p_confirmar_duplicado, false) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'possivel_duplicidade',
      'mensagem', 'Já existe PIX hoje para este fornecedor, com a mesma chave e o mesmo valor. Confirme para pagar de novo.');
  END IF;

  INSERT INTO public.asaas_transfers
    (empresa_id, valor, chave_pix, tipo_chave, descricao, status, idempotency_key, user_id,
     conta_pagar_id, fornecedor_id, fornecedor_chave_pix_id, metadata)
  VALUES
    (p_empresa_id, p_valor, v_chave.chave_pix, v_chave.tipo_chave, p_descricao, 'PENDING',
     p_idempotency_key, p_user_id, v_conta.id, v_conta.fornecedor_id, v_chave.id,
     jsonb_build_object('duplicidade_confirmada', v_duplicado))
  ON CONFLICT (empresa_id, idempotency_key) DO NOTHING
  RETURNING * INTO v_reserva;

  IF v_reserva.id IS NULL THEN
    SELECT * INTO v_existente
      FROM public.asaas_transfers t
     WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  RETURN jsonb_build_object('liberado', true, 'nova', true, 'reserva', to_jsonb(v_reserva));
END
$$;

REVOKE ALL ON FUNCTION public.reservar_pix_fornecedor(uuid, uuid, uuid, numeric, text, text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_pix_fornecedor(uuid, uuid, uuid, numeric, text, text, text, boolean)
  TO service_role;
