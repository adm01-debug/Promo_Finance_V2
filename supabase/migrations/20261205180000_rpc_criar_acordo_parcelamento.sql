-- Etapa 152 · RPC transacional criar_acordo_parcelamento (ACH-HK-10)
--
-- Medido em produção em 05/12/2026:
--   max(version) em supabase_migrations.schema_migrations = 20261203233000
--   public.criar_acordo_parcelamento                     = não existia
--
-- Antes: o cliente (src/hooks/useAcordosParcelamento.ts:62/67/114/120) fazia
-- quatro idas ao banco dentro de um mutationFn, cada uma na sua própria
-- transação PostgREST. Falha no insert das parcelas deixava o acordo gravado
-- com zero parcelas, e falha no update das contas era só logada — a mutation
-- reportava sucesso com as contas fora de 'em_acordo' e a régua de cobrança
-- continuava cobrando uma dívida já renegociada.
--
-- Depois: as quatro escritas acontecem na mesma transação. Divergência de
-- contagem em qualquer uma delas reverte tudo.
--
-- SECURITY INVOKER de propósito, como registrar_nfe_com_creditos: a RLS das
-- tabelas continua valendo. Isolamento por empresa vem do guard explícito
-- porque a policy 'Owner manage acordos' (uid() = user_id) é PERMISSIVE e
-- somaria em OR com 'Empresa-based access', deixando passar qualquer empresa.

CREATE OR REPLACE FUNCTION public.criar_acordo_parcelamento(
  p_empresa_id uuid,
  p_acordo jsonb,
  p_parcelas jsonb,
  p_contas_receber_ids uuid[]
)
RETURNS public.acordos_parcelamento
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

COMMENT ON FUNCTION public.criar_acordo_parcelamento(uuid, jsonb, jsonb, uuid[]) IS
  'Cria o acordo, suas parcelas e marca as contas como em_acordo na mesma transação (Etapa 152). '
  'Antes eram quatro requests PostgREST independentes e um acordo podia nascer sem parcelas.';

REVOKE ALL ON FUNCTION public.criar_acordo_parcelamento(uuid, jsonb, jsonb, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_acordo_parcelamento(uuid, jsonb, jsonb, uuid[])
  TO authenticated, service_role;
