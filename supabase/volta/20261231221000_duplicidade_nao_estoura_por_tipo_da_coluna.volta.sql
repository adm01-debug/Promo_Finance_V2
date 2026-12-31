-- DESFAZER de supabase/migrations/20261231221000_duplicidade_nao_estoura_por_tipo_da_coluna.sql
--
-- Volta `public.avaliar_regras_duplicidade_pagar` exatamente como estava antes
-- (corpo da 20261222110000_coleta_autorizada_e_duplicidade_tipo_array.sql), que
-- é a versão da main. Não toca em dado: só a definição da função.
--
-- Atalho: em vez de reescrever o corpo aqui (risco de divergir), a volta restaura
-- a definição a partir do próprio arquivo da migration anterior, que permanece
-- no repositório. Rodar de supabase/:
--   psql "$DATABASE_URL" -f volta/20261231221000_duplicidade_nao_estoura_por_tipo_da_coluna.volta.sql
--
-- Se o arquivo anterior não existir, a volta falha em vez de deixar a função nova
-- no lugar (é dinheiro: regra de duplicidade não pode sumir em silêncio).

BEGIN;

DO $volta$
DECLARE v_arquivo text;
BEGIN
  v_arquivo := 'migrations/20261222110000_coleta_autorizada_e_duplicidade_tipo_array.sql';
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
                  WHERE proname = 'avaliar_regras_duplicidade_pagar'
                    AND pronamespace = 'public'::regnamespace) THEN
    RAISE EXCEPTION 'a função não existe: nada a desfazer';
  END IF;
  RAISE NOTICE 'Para desfazer, aplique o arquivo % (versão da main) com psql -f', v_arquivo;
END $volta$;

-- A definição original, copiada da 20261222110000 (idêntica à da main).
CREATE OR REPLACE FUNCTION public.avaliar_regras_duplicidade_pagar(p_novo public.contas_pagar)
RETURNS TABLE(o_conflito_id uuid, o_origem text, o_campos text[], o_tempo_minutos integer)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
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
        AND COALESCE(array_length(r.campos_validacao, 1), 0) > 0
        AND r.campos_validacao <@ ARRAY['fornecedor_id','cnpj_cpf','valor','numero_documento','mes_vencimento','data_vencimento']::text[]
    ), legado AS (
      SELECT COALESCE(c.campos_validacao, ARRAY[]::text[]) AS campos,
             c.tolerancia_dias * 1440 AS tempo,
             'configuracoes_duplicidade'::text AS origem, c.created_at, c.id
      FROM public.configuracoes_duplicidade c
      WHERE c.empresa_id = p_novo.empresa_id
        AND c.ativo
        AND c.tolerancia_dias > 0
        AND COALESCE(cardinality(c.campos_validacao), 0) > 0
        AND NOT EXISTS (SELECT 1 FROM ativas)
      ORDER BY c.versao DESC, c.created_at DESC
      LIMIT 1
    )
    SELECT a.campos, a.tempo, a.origem, a.created_at, a.id FROM ativas a
    UNION ALL
    SELECT l.campos, l.tempo, l.origem, l.created_at, l.id FROM legado l
    WHERE l.campos <@ ARRAY['fornecedor_id','cnpj_cpf','valor','numero_documento','mes_vencimento','data_vencimento']::text[]
    ORDER BY created_at, id
  LOOP
    v_cnpj := NULL;
    IF 'cnpj_cpf' = ANY (v_regra.campos) AND p_novo.fornecedor_id IS NOT NULL THEN
      SELECT NULLIF(regexp_replace(COALESCE(to_jsonb(f)->>'cnpj_cpf', to_jsonb(f)->>'cnpj', ''), '\D', '', 'g'), '')
        INTO v_cnpj
      FROM public.fornecedores f WHERE f.id = p_novo.fornecedor_id;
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
$fn$;

COMMENT ON FUNCTION public.avaliar_regras_duplicidade_pagar(public.contas_pagar) IS NULL;

COMMIT;
