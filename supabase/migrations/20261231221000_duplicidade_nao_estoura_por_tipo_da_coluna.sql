-- ============================================================
-- E266 / #1515: avaliar_regras_duplicidade_pagar não pode estourar por causa do TIPO da coluna
--
-- Causa medida em 30/12:
--   configuracoes_duplicidade.campos_validacao é text[] no replay (migrations) e
--   **jsonb em produção** (20260518173107). A função da main (20261222110000) lê
--   a coluna como text[] direto — `cardinality(c.campos_validacao)` e
--   `COALESCE(c.campos_validacao, ARRAY[]::text[])` — então em produção estoura
--   `function cardinality(jsonb) does not exist` / cast jsonb→text[] no primeiro
--   INSERT ou UPDATE em contas_pagar de empresa que tenha configuração de duplicidade.
--   É dinheiro: a conta a pagar não grava.
--   (O caminho inverso, usado pela #1515, troca por `cardinality` genérico e passa a
--   estourar `jsonb_array_elements_text(text[])` no replay.)
--
-- Correção: a função deixa de adivinhar o tipo. A linha da configuração é lida com
-- `to_jsonb(...) ->> 'campos_validacao'` e traduzida em array pelos dois caminhos
-- (`jsonb_array_elements_text` quando o texto começa com '[', senão pelo array
-- literal do Postgres). Funciona igual com text[] e com jsonb, sem checar tipo.
--
-- Nenhuma regra muda: mesmos campos aceitos, mesma precedência (regras_duplicidade
-- antes do legado), mesma tolerância, mesma exclusão de parcelas da mesma série.
-- Idempotente. Desfazer em supabase/volta/20261231221000_duplicidade_nao_estoura_por_tipo_da_coluna.volta.sql
-- ============================================================

BEGIN;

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
      -- Sem checar o tipo da coluna (text[] no replay, jsonb em produção): a linha vira
      -- jsonb e os campos saem de um caminho que serve para os dois formatos.
      SELECT COALESCE(
               -- to_jsonb() converte text[] e jsonb para o MESMO array JSON; não há
               -- adivinhação de tipo nem cast que só valha em um dos ambientes.
               ARRAY(SELECT e.v FROM jsonb_array_elements_text(
                       CASE jsonb_typeof(to_jsonb(c0) -> 'campos_validacao')
                         WHEN 'array' THEN to_jsonb(c0) -> 'campos_validacao'
                         WHEN 'string' THEN (to_jsonb(c0) ->> 'campos_validacao')::jsonb
                         ELSE NULL END) e(v)),
               ARRAY[]::text[]) AS campos,
             c0.tolerancia_dias * 1440 AS tempo,
             'configuracoes_duplicidade'::text AS origem, c0.created_at, c0.id
      FROM (
        SELECT c1.* FROM public.configuracoes_duplicidade c1
        WHERE c1.empresa_id = p_novo.empresa_id AND c1.ativo
        ORDER BY c1.versao DESC, c1.created_at DESC
        LIMIT 1
      ) c0
      CROSS JOIN LATERAL (SELECT c0.tolerancia_dias AS tolerancia_dias,
                                 c0.created_at AS created_at, c0.id AS id) x
      WHERE x.tolerancia_dias > 0
        AND NOT EXISTS (SELECT 1 FROM ativas)
    )
    SELECT a.campos, a.tempo, a.origem, a.created_at, a.id FROM ativas a
    UNION ALL
    SELECT l.campos, l.tempo, l.origem, l.created_at, l.id FROM legado l
    WHERE COALESCE(array_length(l.campos, 1), 0) > 0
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
$fn$;

COMMENT ON FUNCTION public.avaliar_regras_duplicidade_pagar(public.contas_pagar) IS
  'Primeiro lançamento que viola uma regra de duplicidade ativa da empresa. Lê configuracoes_duplicidade.campos_validacao como text[] ou jsonb (o tipo difere entre reprodução e produção), sem testar o tipo.';

COMMIT;
