-- ============================================================================
-- Kit de eventos 0.19.13 (evento 18) — o Finance passa a escutar
-- `compra.coleta_autorizada` para liberar a parcela de gravação externa.
--
-- Antes só `coleta.liberada` cumpria o gatilho `coleta_liberada` de
-- `pagamento_solicitado_parcelas`. O Supply foi instruído pelo coordenador do
-- ecossistema a emitir o evento 18 (`compra.coleta_autorizada`) quando o
-- comprador marca "Liberado para coleta" — com esse nome a parcela nunca
-- liberava e o pagamento ficava preso esperando alguém lembrar de liberar.
--
-- `coleta.liberada` continua mapeado: eventos já gravados em `evento_inbox`
-- (reenvio, reprocessamento) precisam continuar cumprindo o mesmo gatilho.
-- Só o mapeamento muda — nenhuma tabela, coluna ou grant é tocado.
--
-- Junto vai um bug que impedia o pedido de pagamento de virar conta a pagar:
-- `avaliar_regras_duplicidade_pagar` (disparada por `validar_duplicidade_financeira`
-- em todo INSERT de `contas_pagar`) chamava `jsonb_typeof` sobre
-- `configuracoes_duplicidade.campos_validacao`, que é `text[]` — não existe
-- `jsonb_typeof(text[])`. Toda conta do Supply morria em
-- `function jsonb_typeof(text[]) does not exist`, o evento ia para
-- `evento_inbox_erros` e nenhuma parcela nascia: o pagamento ficava preso e o
-- fornecedor sem previsão. `regras_duplicidade.campos_validacao` também é
-- `text[]`, então o array nativo já é o que as duas tabelas guardam.
--
-- O pedido de pagamento é reprocessado pelo próprio cron da inbox quando este
-- arquivo aplica (`eventos_reprocessar_entrada`).
-- ============================================================================

CREATE OR REPLACE FUNCTION private.gatilho_do_evento(p_tipo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE p_tipo
    WHEN 'triagem.aprovada'        THEN 'triagem_aprovada'
    WHEN 'triagem.ok'              THEN 'triagem_aprovada'
    WHEN 'recebimento.conferido'   THEN 'recebimento_conferido'
    WHEN 'coleta.liberada'         THEN 'coleta_liberada'
    -- evento 18 do kit 0.19.13 (dono: Supply). Mesmo gatilho do nome antigo.
    WHEN 'compra.coleta_autorizada' THEN 'coleta_liberada'
  END
$fn$;

-- `campos_validacao` é text[] nas duas tabelas (regras_duplicidade e
-- configuracoes_duplicidade): o legado já vem como array, só precisa do cast.
-- Resto da função idêntico ao de 20261214110100.
CREATE OR REPLACE FUNCTION public.avaliar_regras_duplicidade_pagar(p_novo contas_pagar)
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
$fn$;
