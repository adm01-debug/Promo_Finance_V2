-- ============================================================================
-- Criar acordo de parcelamento numa única transação (ACH-HK-01, etapa 094)
-- ----------------------------------------------------------------------------
-- Por quê: useAcordosParcelamento.ts fazia TRÊS escritas soltas do navegador —
-- insert em acordos_parcelamento, insert em parcelas_acordo e update em
-- contas_receber. Se a segunda ou a terceira falhassem, o acordo ficava
-- gravado sem parcelas ou com as contas ainda na régua de cobrança, e nada
-- desfazia as anteriores. A etapa 093 fez o erro aparecer; esta função faz o
-- fluxo ser tudo-ou-nada no banco.
--
-- Escopo: a função recebe o payload JÁ calculado pelo cliente (valores das
-- parcelas e datas). O cálculo de centavos/fuso continua sendo um só, no
-- TypeScript (E-017/E-018 do plano de front). Não há segunda implementação.
--
-- Segurança: SECURITY DEFINER com search_path fixo, exige sessão autenticada,
-- exige empresa_acessivel() na empresa do payload e confere que TODAS as
-- contas_receber_ids pertencem a essa empresa e foram atualizadas. Qualquer
-- desvio levanta exceção e a transação inteira volta atrás (falha fechada).
--
-- Rollback: DROP FUNCTION public.criar_acordo_parcelamento(jsonb);
-- ============================================================================

CREATE OR REPLACE FUNCTION public.criar_acordo_parcelamento(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid            uuid := auth.uid();
  v_empresa_id     uuid := (p_payload->>'empresa_id')::uuid;
  v_numero         text;
  v_acordo_id      uuid;
  v_parcelas       jsonb := COALESCE(p_payload->'parcelas', '[]'::jsonb);
  v_contas_ids     uuid[];
  v_qtd_contas     integer := 0;
  v_contas_empresa integer := 0;
  v_atualizadas    integer := 0;
  v_parcelas_ins   integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF v_empresa_id IS NULL OR NOT public.empresa_acessivel(v_empresa_id) THEN
    RAISE EXCEPTION 'empresa_inacessivel' USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(v_parcelas) <> 'array' OR jsonb_array_length(v_parcelas) = 0 THEN
    RAISE EXCEPTION 'acordo_sem_parcelas' USING ERRCODE = '22023';
  END IF;

  IF (p_payload->>'numero_parcelas')::integer <> jsonb_array_length(v_parcelas) THEN
    RAISE EXCEPTION 'numero_parcelas_divergente_das_parcelas' USING ERRCODE = '22023';
  END IF;

  v_contas_ids := COALESCE(
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'contas_receber_ids', '[]'::jsonb)))::uuid[],
    '{}'::uuid[]
  );
  v_qtd_contas := COALESCE(array_length(v_contas_ids, 1), 0);

  IF v_qtd_contas > 0 THEN
    SELECT count(*)::integer
      INTO v_contas_empresa
      FROM public.contas_receber cr
     WHERE cr.id = ANY (v_contas_ids)
       AND cr.empresa_id = v_empresa_id;

    IF v_contas_empresa <> v_qtd_contas THEN
      RAISE EXCEPTION 'conta_receber_fora_da_empresa_do_acordo' USING ERRCODE = '42501';
    END IF;
  END IF;

  v_numero := public.gerar_numero_acordo();

  INSERT INTO public.acordos_parcelamento (
    numero_acordo, cliente_id, cliente_nome, cliente_email, cliente_telefone,
    valor_original, valor_total_acordo, desconto_aplicado, juros_aplicado,
    numero_parcelas, valor_parcela, data_primeiro_vencimento, dia_vencimento,
    observacoes, contas_receber_ids, empresa_id, created_by
  ) VALUES (
    v_numero,
    NULLIF(p_payload->>'cliente_id', '')::uuid,
    p_payload->>'cliente_nome',
    NULLIF(p_payload->>'cliente_email', ''),
    NULLIF(p_payload->>'cliente_telefone', ''),
    (p_payload->>'valor_original')::numeric,
    (p_payload->>'valor_total_acordo')::numeric,
    COALESCE((p_payload->>'desconto_aplicado')::numeric, 0),
    COALESCE((p_payload->>'juros_aplicado')::numeric, 0),
    (p_payload->>'numero_parcelas')::integer,
    (p_payload->>'valor_parcela')::numeric,
    (p_payload->>'data_primeiro_vencimento')::date,
    (p_payload->>'dia_vencimento')::integer,
    NULLIF(p_payload->>'observacoes', ''),
    v_contas_ids,
    v_empresa_id,
    v_uid
  )
  RETURNING id INTO v_acordo_id;

  INSERT INTO public.parcelas_acordo (acordo_id, numero_parcela, valor, data_vencimento, status)
  SELECT v_acordo_id,
         (p->>'numero_parcela')::integer,
         (p->>'valor')::numeric,
         (p->>'data_vencimento')::date,
         'pendente'
    FROM jsonb_array_elements(v_parcelas) AS p;

  GET DIAGNOSTICS v_parcelas_ins = ROW_COUNT;
  IF v_parcelas_ins <> jsonb_array_length(v_parcelas) THEN
    RAISE EXCEPTION 'parcelas_nao_gravadas' USING ERRCODE = 'P0001';
  END IF;

  IF v_qtd_contas > 0 THEN
    UPDATE public.contas_receber
       SET status = 'em_acordo',
           observacoes = 'Em acordo: ' || v_numero
     WHERE id = ANY (v_contas_ids);

    GET DIAGNOSTICS v_atualizadas = ROW_COUNT;
    IF v_atualizadas <> v_qtd_contas THEN
      RAISE EXCEPTION 'contas_nao_sairam_da_regua' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'acordo_id', v_acordo_id,
    'numero_acordo', v_numero,
    'parcelas', v_parcelas_ins,
    'contas_em_acordo', v_atualizadas
  );
END
$function$;

COMMENT ON FUNCTION public.criar_acordo_parcelamento(jsonb) IS
  'Cria acordo, parcelas e tira as contas da régua numa transação só '
  '(ACH-HK-01). Payload calculado no cliente (centavos/fuso = E-017/E-018). '
  'Falha fechada: qualquer divergência levanta exceção e desfaz tudo.';

REVOKE ALL ON FUNCTION public.criar_acordo_parcelamento(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_acordo_parcelamento(jsonb) TO authenticated, service_role;