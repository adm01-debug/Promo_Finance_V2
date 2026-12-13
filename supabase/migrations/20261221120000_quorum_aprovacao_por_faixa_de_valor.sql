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
-- a faixa mais baixa. Corpo identico ao de producao em 2026-12-13, com essa
-- unica troca: nenhuma outra regra da aprovacao muda.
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

  -- Quorum da faixa em que o pagamento cai: a faixa mais alta cujo piso e
  -- menor ou igual ao valor. A faixa da propria empresa tem precedencia: com
  -- faixas proprias ativas, a global (empresa_id NULL) nao decide. Valor
  -- abaixo de todos os pisos cai na faixa mais baixa do escopo. Antes,
  -- ORDER BY valor_minimo_aprovacao ASC LIMIT 1 pegava sempre a faixa mais
  -- baixa, entao exigir 2 aprovadores acima de R$ 50.000 nunca valia.
  SELECT c.aprovadores_obrigatorios
    INTO v_quorum
  FROM (
    SELECT cf.aprovadores_obrigatorios,
           cf.valor_minimo_aprovacao,
           (cf.empresa_id = v_empresa_id) AS da_empresa,
           (cf.valor_minimo_aprovacao IS NULL
            OR cf.valor_minimo_aprovacao <= v_valor) AS cobre
      FROM public.configuracoes_aprovacao cf
     WHERE cf.ativo
       AND (cf.empresa_id IS NULL OR cf.empresa_id = v_empresa_id)
  ) c
  WHERE c.da_empresa
     OR NOT EXISTS (
          SELECT 1 FROM public.configuracoes_aprovacao e
           WHERE e.ativo AND e.empresa_id = v_empresa_id)
  ORDER BY c.da_empresa DESC,
           c.cobre DESC,
           CASE WHEN c.cobre THEN c.valor_minimo_aprovacao END DESC NULLS LAST,
           CASE WHEN NOT c.cobre THEN c.valor_minimo_aprovacao END ASC NULLS LAST
  LIMIT 1;

  v_quorum := COALESCE(v_quorum, 1);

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
