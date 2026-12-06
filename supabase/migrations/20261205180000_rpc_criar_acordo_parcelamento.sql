-- 20261205180000 — rpc_criar_acordo_parcelamento
--
-- Reconstruída a partir do estado atual de produção (bwwbeyolnnzppeuhgkcd):
-- a migration foi aplicada em produção sem arquivo no repo e
-- supabase_migrations.schema_migrations.statements está NULL (DDL aplicado via
-- supabase_db_query, que não guarda o texto). O corpo abaixo é o
-- pg_get_functiondef vigente; replay reproduz o estado atual.
--
-- O que faz: grava acordo de parcelamento, parcelas e a marcação das contas a
-- receber numa única transação, com checagem de autenticação e de acesso à
-- empresa. Antes disso o front fazia 4 escritas soltas e engolia a falha da
-- última, deixando cliente negociado sendo cobrado pela régua (ver PR #763).

CREATE OR REPLACE FUNCTION public.criar_acordo_parcelamento(
  p_empresa_id uuid,
  p_acordo jsonb,
  p_parcelas jsonb,
  p_contas_receber_ids uuid[]
)
 RETURNS acordos_parcelamento
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_acordo public.acordos_parcelamento;
  v_numero text;
  v_parcelas integer := COALESCE(jsonb_array_length(COALESCE(p_parcelas, '[]'::jsonb)), 0);
  v_linhas integer;
  v_esperado integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF NOT public.empresa_acessivel(p_empresa_id) THEN
    RAISE EXCEPTION 'forbidden_empresa_access' USING ERRCODE = '42501';
  END IF;

  IF p_acordo IS NULL OR jsonb_typeof(p_acordo) <> 'object' THEN
    RAISE EXCEPTION 'acordo_invalido' USING ERRCODE = '22023';
  END IF;

  IF v_parcelas = 0 THEN
    RAISE EXCEPTION 'acordo_sem_parcelas' USING ERRCODE = '22023';
  END IF;

  -- Numeração oficial: reaproveita a função existente, não reimplementa.
  v_numero := public.gerar_numero_acordo();

  INSERT INTO public.acordos_parcelamento (
    numero_acordo,
    cliente_id,
    cliente_nome,
    cliente_email,
    cliente_telefone,
    valor_original,
    valor_total_acordo,
    desconto_aplicado,
    juros_aplicado,
    numero_parcelas,
    valor_parcela,
    data_primeiro_vencimento,
    dia_vencimento,
    observacoes,
    contas_receber_ids,
    empresa_id,
    created_by
  )
  SELECT
    v_numero,
    NULLIF(p_acordo->>'cliente_id', '')::uuid,
    p_acordo->>'cliente_nome',
    NULLIF(p_acordo->>'cliente_email', ''),
    NULLIF(p_acordo->>'cliente_telefone', ''),
    (p_acordo->>'valor_original')::numeric,
    (p_acordo->>'valor_total_acordo')::numeric,
    COALESCE((p_acordo->>'desconto_aplicado')::numeric, 0),
    COALESCE((p_acordo->>'juros_aplicado')::numeric, 0),
    (p_acordo->>'numero_parcelas')::integer,
    (p_acordo->>'valor_parcela')::numeric,
    (p_acordo->>'data_primeiro_vencimento')::date,
    (p_acordo->>'dia_vencimento')::integer,
    NULLIF(p_acordo->>'observacoes', ''),
    p_contas_receber_ids,
    p_empresa_id,
    auth.uid()
  RETURNING * INTO v_acordo;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'acordo_nao_gravado: % linhas', v_linhas USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.parcelas_acordo (acordo_id, numero_parcela, valor, data_vencimento, status)
  SELECT
    v_acordo.id,
    (p->>'numero_parcela')::integer,
    (p->>'valor')::numeric,
    (p->>'data_vencimento')::date,
    COALESCE(NULLIF(p->>'status', ''), 'pendente')
  FROM jsonb_array_elements(p_parcelas) AS p;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> v_parcelas THEN
    RAISE EXCEPTION 'parcelas_nao_gravadas: % de % linhas', v_linhas, v_parcelas
      USING ERRCODE = '42501';
  END IF;

  IF p_contas_receber_ids IS NOT NULL AND array_length(p_contas_receber_ids, 1) > 0 THEN
    UPDATE public.contas_receber
       SET status = 'em_acordo',
           observacoes = 'Em acordo: ' || v_numero
     WHERE id = ANY (p_contas_receber_ids);

    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    v_esperado := array_length(p_contas_receber_ids, 1);
    IF v_linhas <> v_esperado THEN
      RAISE EXCEPTION 'contas_nao_marcadas: % de % linhas', v_linhas, v_esperado
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN v_acordo;
END
$function$;

-- Grants vigentes em produção: sem PUBLIC, sem anon.
REVOKE ALL ON FUNCTION public.criar_acordo_parcelamento(uuid, jsonb, jsonb, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.criar_acordo_parcelamento(uuid, jsonb, jsonb, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.criar_acordo_parcelamento(uuid, jsonb, jsonb, uuid[]) TO service_role;
