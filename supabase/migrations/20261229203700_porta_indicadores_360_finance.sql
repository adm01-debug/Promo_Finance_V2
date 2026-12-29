-- ============================================================
-- Porta `indicadores-360` do Finance (contrato do Promo 360)
-- Pedido 119/120 do Promo_360_V1 (docs/plano/PEDIDOS-AOS-DONOS.md)
--
-- Somente leitura. Autentica por chave propria de leitura
-- (`indicadores_chaves_leitura`, guarda so o SHA-256 da credencial),
-- nunca por JWT de usuario. Devolve indicadores JA CALCULADOS por
-- este dono, mais o bloco `cadastros.empresas` (cadastros v1.4).
--
-- Nenhum dado pessoal: so chave e nome de exibicao da empresa.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.indicadores_chaves_leitura (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  consumidor TEXT NOT NULL,
  chave_hash TEXT NOT NULL UNIQUE,
  chave_prefixo TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criada_por UUID REFERENCES auth.users(id),
  criada_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  ultimo_uso_em TIMESTAMPTZ,
  revogada_em TIMESTAMPTZ
);

COMMENT ON TABLE public.indicadores_chaves_leitura IS
  'Chaves de leitura da porta indicadores-360, uma por consumidor (Promo 360). Guarda so o SHA-256 da credencial.';

CREATE INDEX IF NOT EXISTS idx_indicadores_chaves_hash_ativo
  ON public.indicadores_chaves_leitura(chave_hash) WHERE ativo;

-- Toda FK nasce com indice na coluna que referencia.
CREATE INDEX IF NOT EXISTS idx_indicadores_chaves_criada_por
  ON public.indicadores_chaves_leitura(criada_por);

-- A chave nasce, muda e é revogada só pelo servidor. O administrador consulta.
REVOKE ALL ON public.indicadores_chaves_leitura FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.indicadores_chaves_leitura TO authenticated;
GRANT ALL ON public.indicadores_chaves_leitura TO service_role;

ALTER TABLE public.indicadores_chaves_leitura ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS indicadores_chaves_admin ON public.indicadores_chaves_leitura;
CREATE POLICY indicadores_chaves_admin ON public.indicadores_chaves_leitura
  FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'));

-- Data de estreia da fonte: antes dela o painel mostra "aguardando implantacao".
CREATE TABLE IF NOT EXISTS public.indicadores_fonte_config (
  fonte TEXT PRIMARY KEY,
  data_de_estreia DATE NOT NULL,
  observacao TEXT NOT NULL DEFAULT '',
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.indicadores_fonte_config IS
  'Parametros da porta indicadores-360 por fonte. data_de_estreia e o unico dado que o dono informa a mao.';

-- A data de estreia vale para todas as empresas: muda por migration, não pela API.
REVOKE ALL ON public.indicadores_fonte_config FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.indicadores_fonte_config TO authenticated;
GRANT ALL ON public.indicadores_fonte_config TO service_role;

ALTER TABLE public.indicadores_fonte_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS indicadores_fonte_config_admin ON public.indicadores_fonte_config;
CREATE POLICY indicadores_fonte_config_admin ON public.indicadores_fonte_config
  FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'));

INSERT INTO public.indicadores_fonte_config (fonte, data_de_estreia, observacao)
VALUES ('finance', '2027-01-05', 'Estreia declarada no contrato do Promo 360 (Q51).')
ON CONFLICT (fonte) DO NOTHING;

-- ============================================================
-- Funcao principal da porta. Recebe a chave em texto no header
-- (a edge function repassa o SHA-256), valida e devolve o JSON.
-- ============================================================

CREATE OR REPLACE FUNCTION public.indicadores_360_finance(p_chave_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_chave_id UUID;
  v_estreia DATE;
  v_agora TIMESTAMPTZ := now();
  -- O dia e o mes sao os de Sao Paulo, nao os de UTC: as 21h de Brasilia o UTC ja virou,
  -- e uma conta paga de noite cairia no dia errado.
  v_hoje DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_itens JSONB := '[]'::jsonb;
  v_empresas JSONB;
  v_item JSONB;
BEGIN
  SELECT id INTO v_chave_id
  FROM public.indicadores_chaves_leitura
  WHERE chave_hash = p_chave_hash AND ativo AND revogada_em IS NULL
  LIMIT 1;

  IF v_chave_id IS NULL THEN
    RAISE EXCEPTION 'chave_invalida' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.indicadores_chaves_leitura
  SET ultimo_uso_em = v_agora
  WHERE id = v_chave_id;

  SELECT data_de_estreia INTO v_estreia
  FROM public.indicadores_fonte_config WHERE fonte = 'finance';
  v_estreia := COALESCE(v_estreia, v_hoje);

  v_empresas := (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'chave', e.id::text,
      'nome', COALESCE(NULLIF(e.nome_fantasia, ''), e.razao_social),
      'ativo', e.ativo
    ) ORDER BY COALESCE(NULLIF(e.nome_fantasia, ''), e.razao_social)), '[]'::jsonb)
    FROM public.empresas e
  );

  -- ---- P04.F4: contas a receber (pedido 119, itens 2) ----
  -- Foto do momento: em aberto + vencido, por empresa.
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F4.I01',
      'recorte', jsonb_build_object(
        'empresa', cr.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora',
        'inicio', v_hoje, 'fim', v_hoje),
      'valor', ROUND(SUM(cr.valor - COALESCE(cr.valor_recebido, 0)), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-a-receber?empresa=' || cr.empresa_id::text || '&status=pendente'
    ) AS j
    FROM public.contas_receber cr
    WHERE cr.status IN ('pendente', 'vencido', 'parcial') AND cr.deleted_at IS NULL
      AND cr.data_emissao >= v_estreia
    GROUP BY cr.empresa_id
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  -- Vencido, por empresa.
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F4.I02',
      'recorte', jsonb_build_object(
        'empresa', cr.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora',
        'inicio', v_hoje, 'fim', v_hoje),
      'valor', ROUND(SUM(cr.valor - COALESCE(cr.valor_recebido, 0)), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-a-receber?empresa=' || cr.empresa_id::text || '&status=vencido'
    ) AS j
    FROM public.contas_receber cr
    WHERE cr.status IN ('pendente', 'vencido', 'parcial') AND cr.deleted_at IS NULL
      AND cr.data_vencimento < v_hoje
      AND cr.data_emissao >= v_estreia
    GROUP BY cr.empresa_id
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  -- Recebido no mes, por empresa (acontecimento).
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F4.I03',
      'recorte', jsonb_build_object(
        'empresa', cr.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'mes',
        'inicio', date_trunc('month', v_hoje)::date,
        'fim', (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date),
      'valor', ROUND(SUM(COALESCE(cr.valor_recebido, cr.valor)), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-a-receber?empresa=' || cr.empresa_id::text || '&status=pago'
    ) AS j
    FROM public.contas_receber cr
    WHERE cr.status = 'pago' AND cr.deleted_at IS NULL
      AND COALESCE(cr.valor_recebido, cr.valor) > 0
      AND COALESCE(cr.data_recebimento, cr.data_emissao) >= GREATEST(v_estreia, date_trunc('month', v_hoje)::date)
    GROUP BY cr.empresa_id
    HAVING SUM(COALESCE(cr.valor_recebido, cr.valor)) > 0
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  -- ---- P04.F5: contas a pagar (pedido 119, item 3) ----
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F5.I01',
      'recorte', jsonb_build_object(
        'empresa', cp.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora',
        'inicio', v_hoje, 'fim', v_hoje),
      'valor', ROUND(SUM(cp.valor - COALESCE(cp.valor_pago, 0)), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-a-pagar?empresa=' || cp.empresa_id::text || '&status=pendente'
    ) AS j
    FROM public.contas_pagar cp
    WHERE cp.status IN ('pendente', 'vencido', 'parcial') AND cp.deleted_at IS NULL
      AND cp.data_competencia >= v_estreia
    GROUP BY cp.empresa_id
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F5.I02',
      'recorte', jsonb_build_object(
        'empresa', cp.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora',
        'inicio', v_hoje, 'fim', v_hoje),
      'valor', ROUND(SUM(cp.valor - COALESCE(cp.valor_pago, 0)), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-a-pagar?empresa=' || cp.empresa_id::text || '&status=vencido'
    ) AS j
    FROM public.contas_pagar cp
    WHERE cp.status IN ('pendente', 'vencido', 'parcial') AND cp.deleted_at IS NULL
      AND cp.data_vencimento < v_hoje
      AND cp.data_competencia >= v_estreia
    GROUP BY cp.empresa_id
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  -- Pago no mes, por empresa (acontecimento).
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F5.I03',
      'recorte', jsonb_build_object(
        'empresa', cp.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'mes',
        'inicio', date_trunc('month', v_hoje)::date,
        'fim', (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date),
      'valor', ROUND(SUM(COALESCE(cp.valor_pago, cp.valor)), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-a-pagar?empresa=' || cp.empresa_id::text || '&status=pago'
    ) AS j
    FROM public.contas_pagar cp
    WHERE cp.status = 'pago' AND cp.deleted_at IS NULL
      AND COALESCE(cp.valor_pago, cp.valor) > 0
      AND COALESCE(cp.data_pagamento, cp.data_competencia) >= GREATEST(v_estreia, date_trunc('month', v_hoje)::date)
    GROUP BY cp.empresa_id
    HAVING SUM(COALESCE(cp.valor_pago, cp.valor)) > 0
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  -- ---- P04.F3: saldo por conta e ultima conciliacao (item 4) ----
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F3.I01',
      'recorte', jsonb_build_object(
        'empresa', cb.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora',
        'inicio', v_hoje, 'fim', v_hoje),
      'valor', ROUND(SUM(cb.saldo_atual), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-bancarias?empresa=' || cb.empresa_id::text
    ) AS j
    FROM public.contas_bancarias cb
    WHERE cb.ativo
    GROUP BY cb.empresa_id
    HAVING SUM(cb.saldo_atual) <> 0
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  -- ---- P04.F6: impostos apurados por tributo e empresa (item 5) ----
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F6.I01',
      'recorte', jsonb_build_object(
        'empresa', a.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'mes',
        'inicio', date_trunc('month', v_hoje)::date,
        'fim', (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date),
      'valor', ROUND(COALESCE(SUM(
        COALESCE(a.cbs_debitos, 0) - COALESCE(a.cbs_creditos, 0)
      ), 0), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/apuracao-tributaria?empresa=' || a.empresa_id::text
    ) AS j
    FROM public.apuracoes_tributarias a
    -- Medido em produção (bwwbeyolnnzppeuhgkcd) em 2026-12-29: 3 linhas, `competencia`
    -- NULA em 100% delas — quem grava a apuração preenche `ano` e `mes`. Filtrar por
    -- `competencia` sozinho devolvia zero e o item P04.F6.I01 nunca aparecia.
    -- A competência é a de `competencia` quando existe, senão a de `ano`/`mes`:
    --   `competencia` é DATE no banco montado pelas migrations e texto AAAA-MM em
    --   produção, então os 7 primeiros caracteres valem nos dois formatos.
    WHERE COALESCE(
            left(a.competencia::text, 7),
            lpad(a.ano::text, 4, '0') || '-' || lpad(a.mes::text, 2, '0')
          ) = to_char(v_hoje, 'YYYY-MM')
      AND COALESCE(
            left(a.competencia::text, 7),
            lpad(a.ano::text, 4, '0') || '-' || lpad(a.mes::text, 2, '0')
          ) >= to_char(v_estreia, 'YYYY-MM')
    GROUP BY a.empresa_id
    HAVING COUNT(*) > 0
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  -- ---- P04.F7: despesas por categoria e centro de custo (item 6) ----
  FOR v_item IN
    SELECT jsonb_build_object(
      'codigo', 'P04.F7.I01',
      'recorte', jsonb_build_object(
        'empresa', cp.empresa_id::text, 'setor', NULL, 'pessoa', NULL,
        'cliente', NULL, 'ramo', NULL, 'produto', NULL,
        'etapa', cc.nome),
      'periodo', jsonb_build_object('tipo', 'mes',
        'inicio', date_trunc('month', v_hoje)::date,
        'fim', (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date),
      'valor', ROUND(SUM(COALESCE(cp.valor_pago, cp.valor)), 2),
      'unidade', 'BRL',
      'n_amostra', COUNT(*),
      'referencia_abrir', '/contas-a-pagar?empresa=' || cp.empresa_id::text || '&centro=' || cc.id::text
    ) AS j
    FROM public.contas_pagar cp
    JOIN public.centros_custo cc ON cc.id = cp.centro_custo_id
    WHERE cp.status = 'pago' AND cp.deleted_at IS NULL
      AND COALESCE(cp.data_pagamento, cp.data_competencia) >= GREATEST(v_estreia, date_trunc('month', v_hoje)::date)
    GROUP BY cp.empresa_id, cc.id, cc.nome
  LOOP v_itens := v_itens || jsonb_build_array(v_item); END LOOP;

  RETURN jsonb_build_object(
    'contrato_versao', '1.4',
    'fonte', 'finance',
    'gerado_em', to_char(v_agora AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS') || '-03:00',
    'sinal_de_vida', to_char(v_agora AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS') || '-03:00',
    'data_de_estreia', to_char(v_estreia, 'YYYY-MM-DD'),
    'itens', v_itens,
    'cadastros', jsonb_build_object('empresas', v_empresas)
  );
END;
$fn$;

COMMENT ON FUNCTION public.indicadores_360_finance(TEXT) IS
  'Porta indicadores-360 do Finance. Somente leitura, autenticada por SHA-256 da chave de leitura.';

REVOKE ALL ON FUNCTION public.indicadores_360_finance(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.indicadores_360_finance(TEXT) TO service_role;
