CREATE OR REPLACE FUNCTION public.avaliar_regras_duplicidade_pagar(p_novo contas_pagar)
 RETURNS TABLE(o_conflito_id uuid, o_origem text, o_campos text[], o_tempo_minutos integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_regra record;
  v_cnpj text;
  v_conflito uuid;
BEGIN
  IF p_novo.empresa_id IS NULL THEN
    RETURN;
  END IF;

  FOR v_regra IN
    WITH ativas AS (
      SELECT r.campos_validacao AS campos, r.tempo_bloqueio_minutos AS tempo,
             'regras_duplicidade'::text AS origem, r.created_at, r.id
      FROM public.regras_duplicidade r
      WHERE r.empresa_id = p_novo.empresa_id
        AND COALESCE(r.ativa, true)
        AND cardinality(r.campos_validacao) > 0
        AND r.campos_validacao <@ ARRAY['fornecedor_id','cnpj_cpf','valor','numero_documento','mes_vencimento','data_vencimento']::text[]
    ), legado AS (
      -- configuracoes_duplicidade.campos_validacao e jsonb no ambiente real
      -- (20260518173107); so regras_duplicidade e text[]. Mantem o cast do
      -- jsonb para o array nativo.
      SELECT CASE WHEN jsonb_typeof(c.campos_validacao) = 'array'
                  THEN ARRAY(SELECT jsonb_array_elements_text(c.campos_validacao))
                  ELSE ARRAY[]::text[] END AS campos,
             c.tolerancia_dias * 1440 AS tempo,
             'configuracoes_duplicidade'::text AS origem, c.created_at, c.id
      FROM (
        SELECT c0.* FROM public.configuracoes_duplicidade c0
        WHERE c0.empresa_id = p_novo.empresa_id AND c0.ativo
        ORDER BY c0.versao DESC, c0.created_at DESC
        LIMIT 1
      ) c
      WHERE c.tolerancia_dias > 0
        AND NOT EXISTS (SELECT 1 FROM ativas)
    )
    SELECT a.campos, a.tempo, a.origem, a.created_at, a.id FROM ativas a
    UNION ALL
    SELECT l.campos, l.tempo, l.origem, l.created_at, l.id FROM legado l
    WHERE cardinality(l.campos) > 0
      AND l.campos <@ ARRAY['fornecedor_id','cnpj_cpf','valor','numero_documento','mes_vencimento','data_vencimento']::text[]
    ORDER BY created_at, id
  LOOP
    v_cnpj := NULL;
    IF 'cnpj_cpf' = ANY (v_regra.campos) AND p_novo.fornecedor_id IS NOT NULL THEN
      -- to_jsonb(): não depende de qual das colunas (cnpj / cnpj_cpf) existe no ambiente.
      SELECT NULLIF(regexp_replace(COALESCE(to_jsonb(f)->>'cnpj_cpf', to_jsonb(f)->>'cnpj', ''), '\D', '', 'g'), '')
        INTO v_cnpj
      FROM public.fornecedores f
      WHERE f.id = p_novo.fornecedor_id;
    END IF;

    SELECT cp.id INTO v_conflito
    FROM public.contas_pagar cp
    WHERE cp.empresa_id = p_novo.empresa_id
      AND cp.id IS DISTINCT FROM p_novo.id
      AND cp.deleted_at IS NULL
      AND COALESCE(cp.status, 'pendente') <> 'cancelado'
      AND (v_regra.tempo IS NULL OR cp.created_at >= now() - make_interval(mins => v_regra.tempo))
      AND ('fornecedor_id' <> ALL (v_regra.campos)
           OR (p_novo.fornecedor_id IS NOT NULL AND cp.fornecedor_id = p_novo.fornecedor_id))
      AND ('valor' <> ALL (v_regra.campos) OR cp.valor = p_novo.valor)
      AND ('numero_documento' <> ALL (v_regra.campos)
           OR (p_novo.numero_documento IS NOT NULL AND cp.numero_documento = p_novo.numero_documento))
      AND ('mes_vencimento' <> ALL (v_regra.campos)
           OR date_trunc('month', cp.data_vencimento) = date_trunc('month', p_novo.data_vencimento))
      AND ('data_vencimento' <> ALL (v_regra.campos) OR cp.data_vencimento = p_novo.data_vencimento)
      AND ('cnpj_cpf' <> ALL (v_regra.campos)
           OR (v_cnpj IS NOT NULL AND EXISTS (
                 SELECT 1 FROM public.fornecedores f2
                 WHERE f2.id = cp.fornecedor_id
                   AND regexp_replace(COALESCE(to_jsonb(f2)->>'cnpj_cpf', to_jsonb(f2)->>'cnpj', ''), '\D', '', 'g') = v_cnpj)))
      -- parcelas da mesma série não são duplicidade
      AND NOT COALESCE(
            p_novo.total_parcelas > 1
            AND cp.total_parcelas = p_novo.total_parcelas
            AND cp.fornecedor_id IS NOT DISTINCT FROM p_novo.fornecedor_id
            AND cp.parcela_atual IS DISTINCT FROM p_novo.parcela_atual, false)
    ORDER BY cp.created_at DESC
    LIMIT 1;

    IF v_conflito IS NOT NULL THEN
      RETURN QUERY SELECT v_conflito, v_regra.origem, v_regra.campos, v_regra.tempo;
      RETURN;
    END IF;
  END LOOP;
END;
$function$
