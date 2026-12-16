-- ============================================================
-- Quorum de aprovacao respeita a faixa de valor
-- ------------------------------------------------------------
-- Achado na reconferencia da auditoria de docs de 2026-12-05 (item 49).
-- `aprovar_solicitacao_pagamento` escolhia o quorum com
-- ORDER BY valor_minimo_aprovacao ASC LIMIT 1, ou seja, sempre a faixa
-- mais baixa da empresa ou a global. Exigir 2 aprovadores acima de
-- R$ 50.000 era configuracao decorativa: a funcao nunca olhava o valor.
--
-- Agora a faixa e a mais alta cujo piso <= valor da conta, com a faixa da
-- propria empresa na frente da global; abaixo do menor piso cadastrado vale
-- a faixa mais baixa que cobre o valor (ou, sem nenhuma, a mais baixa do
-- escopo). Corpo identico ao de producao em 2026-12-13 (trava PIX/alçada),
-- com essa unica troca: nenhuma outra regra da aprovacao muda.
--
-- Mesma regra no gatilho `private.contas_pagar_alcada_aprovacao`: ele lia o
-- quorum com ORDER BY ASC NULLS LAST, entao exigia 2 aprovadores para
-- qualquer valor acima do piso da PRIMEIRA faixa, mesmo quando a faixa do
-- valor pedia 1. Sem este par, a RPC e o gatilho discordariam e o pagamento
-- ficaria travado mesmo com a aprovacao feita.
-- ============================================================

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

  v_quorum := private.quorum_aprovacao(v_empresa_id, v_valor);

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


-- CREATE OR REPLACE preserva os privilegios; reafirmar deixa o replay
-- deterministico e fecha a funcao para anon/PUBLIC.
REVOKE ALL ON FUNCTION public.aprovar_solicitacao_pagamento(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aprovar_solicitacao_pagamento(uuid) TO authenticated, service_role;
COMMENT ON FUNCTION public.aprovar_solicitacao_pagamento(uuid) IS
  'Aprova solicitacao de pagamento exigindo o quorum da faixa de valor da empresa (ou da faixa global correspondente).';
-- ============================================================
-- Quorum de aprovacao como funcao unica (RPC + gatilho)
-- ------------------------------------------------------------
-- Fonte unica da regra: a faixa mais alta cujo piso <= valor, com a faixa da
-- propria empresa na frente da global; sem faixa da empresa, valem as
-- globais. Abaixo do menor piso cobre-tudo vale a faixa mais baixa do escopo.
-- Sem nenhuma faixa cadastrada o quorum e 1.
-- ============================================================

CREATE OR REPLACE FUNCTION private.quorum_aprovacao(p_empresa_id uuid, p_valor numeric)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  WITH escopo AS (
    SELECT cf.aprovadores_obrigatorios AS quorum,
           cf.valor_minimo_aprovacao AS piso,
           (cf.empresa_id = p_empresa_id) AS da_empresa,
           (cf.valor_minimo_aprovacao IS NULL OR cf.valor_minimo_aprovacao <= p_valor) AS cobre
      FROM public.configuracoes_aprovacao cf
     WHERE cf.ativo
       AND (cf.empresa_id IS NULL OR cf.empresa_id = p_empresa_id)
  ),
  usaveis AS (
    SELECT * FROM escopo
     WHERE da_empresa
        OR NOT EXISTS (SELECT 1 FROM escopo WHERE da_empresa)
  )
  SELECT COALESCE(
    (SELECT u.quorum
       FROM usaveis u
      ORDER BY u.cobre DESC,
               CASE WHEN u.cobre THEN u.piso END DESC NULLS LAST,
               CASE WHEN NOT u.cobre THEN u.piso END ASC NULLS LAST
      LIMIT 1),
    1
  )
$$;

REVOKE ALL ON FUNCTION private.quorum_aprovacao(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.quorum_aprovacao(uuid, numeric) TO authenticated, service_role;
COMMENT ON FUNCTION private.quorum_aprovacao(uuid, numeric) IS
  'Quorum de aprovacao aplicavel a um valor: faixa mais alta cujo piso <= valor (empresa antes da global).';

-- 5b. Gatilho de alcada le o quorum pela mesma faixa da RPC ---------------------
-- Corpo identico ao de producao em 2026-12-13, com a unica troca: quorum pela
-- faixa de valor (private.quorum_aprovacao) e piso da faixa aplicavel.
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

  -- Mesma faixa da RPC: a mais alta cujo piso <= valor (empresa antes da
  -- global). O limite abaixo e o piso da faixa aplicavel: conta sem faixa
  -- ativa nao exige solicitacao de aprovacao.
  SELECT COALESCE(cf.valor_minimo_aprovacao, 0),
         private.quorum_aprovacao(NEW.empresa_id, GREATEST(OLD.valor, NEW.valor))
    INTO v_limite, v_quorum
  FROM public.configuracoes_aprovacao cf
  WHERE cf.ativo IS TRUE
    AND (cf.empresa_id IS NULL OR cf.empresa_id = NEW.empresa_id)
  ORDER BY (cf.empresa_id = NEW.empresa_id) DESC,
           (cf.valor_minimo_aprovacao IS NULL
            OR cf.valor_minimo_aprovacao <= GREATEST(OLD.valor, NEW.valor)) DESC,
           CASE WHEN cf.valor_minimo_aprovacao IS NULL
                     OR cf.valor_minimo_aprovacao <= GREATEST(OLD.valor, NEW.valor)
                THEN cf.valor_minimo_aprovacao END DESC NULLS LAST,
           cf.valor_minimo_aprovacao ASC NULLS LAST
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
