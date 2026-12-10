-- Regras de duplicidade configuráveis: o banco passa a LER public.regras_duplicidade
-- (com fallback em public.configuracoes_duplicidade) e o bloqueio ganha revisão
-- (liberar / confirmar). NÃO aplicada em produção: depende de aprovação do dono.
--
-- Estado medido em produção (projeto bwwbeyolnnzppeuhgkcd, 2026-12-09):
--   * regras_duplicidade: 4 linhas (2 regras distintas, cada uma duplicada), todas ativas,
--     da empresa 610db558-22b8-45e9-821f-f203cca01c3a:
--       ["valor","fornecedor_id"] 60 min   e   ["cnpj_cpf","valor"] 30 min.
--     Nenhuma função lia a tabela; configuracoes_duplicidade está vazia.
--   * validar_duplicidade_financeira() só aplicava fornecedor+valor+documento+mês fixos.
--   * bloqueios_duplicidade: o authenticated só tem SELECT; não existia como revisar um bloqueio.
--
-- O que muda
--   1. bloqueios_duplicidade ganha resolvido_por / resolvido_em / observacao_resolucao.
--   2. avaliar_regras_duplicidade_pagar(contas_pagar): devolve o 1o lançamento que viola alguma
--      regra ativa da empresa. Sem regra ativa, usa a configuração ativa mais recente de
--      configuracoes_duplicidade (janela = tolerancia_dias; só vale com tolerancia_dias > 0, para nunca
--      virar bloqueio sem janela). Sem nenhuma das duas,
--      não devolve nada e vale só o bloqueio padrão que já existia.
--   3. validar_duplicidade_financeira(): os passos 1 e 2 ficam IDÊNTICOS; entra o passo 3 (só em
--      INSERT) que chama a função acima. Bloqueio liberado por revisão passa uma vez.
--   4. registrar_bloqueio_duplicidade_regra_remoto(): grava o bloqueio fora da transação que será
--      desfeita pelo RAISE (mesmo mecanismo dblink de registrar_bloqueio_duplicidade_pagar_remoto),
--      mas SEM abortar se o dblink não estiver configurado: o bloqueio vale mesmo sem auditoria.
--      Em produção supabase.dblink_port está nulo; enquanto estiver, o bloqueio por regra barra o
--      lançamento mas não aparece na lista de bloqueios.
--   5. resolver_bloqueio_duplicidade(): RPC usada pela tela Bloqueios (liberar / confirmar).
--
-- Regra com campo fora do vocabulário (ex.: erro de digitação) é IGNORADA por inteiro: descartar só o
-- campo desconhecido deixaria a regra mais larga do que o dono quis.
--
-- Semântica da regra: um INSERT em contas_pagar é barrado quando existe outro lançamento da
-- mesma empresa, não cancelado, criado dentro de tempo_bloqueio_minutos, com TODOS os campos da
-- regra iguais. Campos: fornecedor_id, cnpj_cpf (do cadastro do fornecedor), valor,
-- numero_documento, mes_vencimento, data_vencimento. Parcelas da mesma série (mesmo fornecedor e
-- total_parcelas > 1, parcela_atual diferente) não contam como duplicidade.
--
-- ATENÇÃO ao aplicar: as 4 regras existentes ficam em vigor no mesmo instante. "valor + fornecedor
-- em 60 min" barra dois lançamentos diferentes do mesmo fornecedor com o mesmo valor feitos em
-- sequência (fora de parcelamento). Revise/desative em Configurações > Anti-Duplicidade antes.

-- 1. Colunas de revisão -------------------------------------------------------
ALTER TABLE public.bloqueios_duplicidade
  ADD COLUMN IF NOT EXISTS resolvido_por uuid,
  ADD COLUMN IF NOT EXISTS resolvido_em timestamptz,
  ADD COLUMN IF NOT EXISTS observacao_resolucao text;

-- 2. Avaliação das regras ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.avaliar_regras_duplicidade_pagar(p_novo public.contas_pagar)
RETURNS TABLE (o_conflito_id uuid, o_origem text, o_campos text[], o_tempo_minutos integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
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

COMMENT ON FUNCTION public.avaliar_regras_duplicidade_pagar(public.contas_pagar) IS
  'Devolve o 1o lançamento de contas_pagar que viola alguma regra ativa de regras_duplicidade da empresa (fallback: configuracoes_duplicidade ativa). Chamada por validar_duplicidade_financeira().';

REVOKE ALL ON FUNCTION public.avaliar_regras_duplicidade_pagar(public.contas_pagar)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.avaliar_regras_duplicidade_pagar(public.contas_pagar) TO service_role;

-- 3. Gravação do bloqueio por regra fora da transação abortada -----------------
CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_regra_remoto(
  p_empresa_id uuid, p_dados jsonb, p_motivo text, p_campos jsonb, p_valor numeric,
  p_documento text, p_fornecedor_id uuid, p_vencimento date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
DECLARE
  v_usuario uuid;
  v_cnpj text;
  v_nome text;
  v_conexao text;
BEGIN
  IF current_setting('supabase.dblink_port', true) IS NULL THEN
    RAISE WARNING 'supabase.dblink_port não configurado; o bloqueio por regra de duplicidade vale, mas não foi auditado em bloqueios_duplicidade';
    RETURN;
  END IF;

  v_usuario := CASE WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9a-f-]{36}$'
                    THEN current_setting('request.jwt.claim.sub', true)::uuid END;

  IF p_fornecedor_id IS NOT NULL THEN
    SELECT COALESCE(to_jsonb(f)->>'cnpj', to_jsonb(f)->>'cnpj_cpf'),
           COALESCE(to_jsonb(f)->>'nome_fantasia', to_jsonb(f)->>'razao_social', to_jsonb(f)->>'nome')
      INTO v_cnpj, v_nome
    FROM public.fornecedores f WHERE f.id = p_fornecedor_id;
  END IF;

  v_conexao := format('host=%s port=%s dbname=%s user=%s password=%s',
    COALESCE(host(inet_server_addr()), '127.0.0.1'),
    current_setting('supabase.dblink_port', true),
    current_database(),
    session_user,
    current_setting('supabase.dblink_password', true));

  BEGIN
    PERFORM extensions.dblink_exec(v_conexao, format(
      $sql$
        INSERT INTO public.bloqueios_duplicidade
          (empresa_id, tabela, dados_tentativa, motivo_bloqueio, campos_conflitantes, match_type,
           nivel_criticidade, valor_bloqueado, numero_documento, fornecedor_nome, cnpj_fornecedor,
           mes_vencimento, usuario_id, status)
        VALUES (%L::uuid, 'contas_pagar', %L::jsonb, %L, %L::jsonb, 'regra_duplicidade',
                'medio', %L::numeric, %L, %L, %L, %L,
                CASE WHEN %L::text IS NULL THEN NULL ELSE %L::text::uuid END, 'ativo')
      $sql$,
      p_empresa_id, p_dados::text, p_motivo, p_campos::text, p_valor, p_documento, v_nome, v_cnpj,
      CASE WHEN p_vencimento IS NULL THEN NULL ELSE to_char(p_vencimento, 'MM/YYYY') END,
      v_usuario::text, v_usuario::text));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'falha ao auditar bloqueio por regra de duplicidade: %', SQLERRM;
  END;
END;
$fn$;

REVOKE ALL ON FUNCTION public.registrar_bloqueio_duplicidade_regra_remoto(uuid, jsonb, text, jsonb, numeric, text, uuid, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_bloqueio_duplicidade_regra_remoto(uuid, jsonb, text, jsonb, numeric, text, uuid, date)
  TO service_role;

-- 4. Motor: passos 1 e 2 idênticos a 20261209200000; passo 3 novo ---------------
CREATE OR REPLACE FUNCTION public.validar_duplicidade_financeira()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
DECLARE
    v_conflito_id UUID;
    v_motivo TEXT;
    v_regra record;
    v_liberacao uuid;
    v_novo jsonb;
BEGIN
    -- 1. Idempotency Key
    IF NEW.idempotency_key IS NOT NULL THEN
        SELECT id INTO v_conflito_id FROM public.contas_pagar
        WHERE idempotency_key = NEW.idempotency_key
          AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        LIMIT 1;

        IF v_conflito_id IS NOT NULL THEN
            v_motivo := 'Chave de idempotência duplicada (Reenvio de API)';
            INSERT INTO public.bloqueios_duplicidade (empresa_id, tabela, dados_tentativa, motivo_bloqueio, campos_conflitantes, usuario_id)
            VALUES (NEW.empresa_id, 'contas_pagar', to_jsonb(NEW), v_motivo,
                    jsonb_build_object('idempotency_key', NEW.idempotency_key), auth.uid());
            RAISE EXCEPTION 'DUPLICIDADE_DETECTADA: %', v_motivo;
        END IF;
    END IF;

    -- 2. Regra de Negócio: Fornecedor + Valor + Documento + Mês
    SELECT id INTO v_conflito_id FROM public.contas_pagar
    WHERE empresa_id = NEW.empresa_id
      AND fornecedor_id IS NOT NULL
      AND fornecedor_id = NEW.fornecedor_id
      AND valor = NEW.valor
      AND numero_documento = NEW.numero_documento
      AND date_trunc('month', data_vencimento) = date_trunc('month', NEW.data_vencimento)
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND status != 'cancelado'
    LIMIT 1;

    IF v_conflito_id IS NOT NULL THEN
        v_motivo := 'Pagamento idêntico detectado para o mesmo fornecedor/CNPJ, valor e documento no mês.';
        INSERT INTO public.bloqueios_duplicidade (empresa_id, tabela, dados_tentativa, motivo_bloqueio, campos_conflitantes, usuario_id)
        VALUES (NEW.empresa_id, 'contas_pagar', to_jsonb(NEW), v_motivo,
                jsonb_build_object('fornecedor', NEW.fornecedor_id::text, 'valor', NEW.valor, 'documento', NEW.numero_documento),
                auth.uid());

        -- Alerta Automático
        INSERT INTO public.alertas_tributarios (empresa_id, titulo, descricao, prioridade, categoria)
        VALUES (NEW.empresa_id, 'Bloqueio de Duplicidade', v_motivo || ' Documento: ' || NEW.numero_documento, 'alta', 'financeiro');

        RAISE EXCEPTION 'DUPLICIDADE_DETECTADA: %', v_motivo;
    END IF;

    -- 3. Regras configuráveis da empresa (regras_duplicidade; fallback configuracoes_duplicidade).
    --    Só em INSERT: a janela mede "tentativa repetida", e baixar/editar um lançamento antigo
    --    não pode ser barrado por um gêmeo recente.
    IF TG_OP = 'INSERT' THEN
        SELECT * INTO v_regra FROM public.avaliar_regras_duplicidade_pagar(NEW);

        IF v_regra.o_conflito_id IS NOT NULL THEN
            v_novo := to_jsonb(NEW);

            -- Bloqueio revisado como "liberado" para este mesmo lançamento passa uma única vez.
            SELECT b.id INTO v_liberacao
            FROM public.bloqueios_duplicidade b
            WHERE b.empresa_id = NEW.empresa_id
              AND b.tabela = 'contas_pagar'
              AND b.status = 'liberado'
              AND b.dados_tentativa->'fornecedor_id' IS NOT DISTINCT FROM v_novo->'fornecedor_id'
              AND b.dados_tentativa->'valor' IS NOT DISTINCT FROM v_novo->'valor'
              AND b.dados_tentativa->'numero_documento' IS NOT DISTINCT FROM v_novo->'numero_documento'
              AND b.dados_tentativa->'data_vencimento' IS NOT DISTINCT FROM v_novo->'data_vencimento'
            ORDER BY b.resolvido_em NULLS LAST, b.created_at
            LIMIT 1
            FOR UPDATE;

            IF v_liberacao IS NOT NULL THEN
                UPDATE public.bloqueios_duplicidade SET status = 'utilizado' WHERE id = v_liberacao;
            ELSE
                v_motivo := format('Regra de duplicidade acionada (campos: %s; janela: %s).',
                    array_to_string(v_regra.o_campos, ', '),
                    COALESCE(v_regra.o_tempo_minutos::text || ' min', 'sem limite'));

                PERFORM public.registrar_bloqueio_duplicidade_regra_remoto(
                    NEW.empresa_id, v_novo, v_motivo,
                    jsonb_build_object('conta_existente_id', v_regra.o_conflito_id,
                                       'campos', to_jsonb(v_regra.o_campos),
                                       'origem', v_regra.o_origem),
                    NEW.valor, NEW.numero_documento, NEW.fornecedor_id, NEW.data_vencimento);

                RAISE EXCEPTION 'DUPLICIDADE_DETECTADA: %', v_motivo;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$fn$;

COMMENT ON FUNCTION public.validar_duplicidade_financeira() IS
  'Bloqueia conta a pagar repetida: idempotency_key; fornecedor+valor+documento+mês; e (INSERT) as regras de regras_duplicidade/configuracoes_duplicidade. Bloqueio "liberado" por revisão passa uma vez.';

-- 5. Revisão do bloqueio (liberar / confirmar) -----------------------------------
CREATE OR REPLACE FUNCTION public.resolver_bloqueio_duplicidade(
  p_bloqueio_id uuid, p_acao text, p_observacao text DEFAULT NULL)
RETURNS public.bloqueios_duplicidade
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_obs text := NULLIF(btrim(p_observacao), '');
  v_b public.bloqueios_duplicidade;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '28000';
  END IF;
  IF p_acao IS NULL OR p_acao NOT IN ('liberar', 'confirmar') THEN
    RAISE EXCEPTION 'Ação inválida: use liberar ou confirmar.' USING ERRCODE = '22023';
  END IF;
  IF v_obs IS NOT NULL AND char_length(v_obs) > 500 THEN
    RAISE EXCEPTION 'A observação pode ter no máximo 500 caracteres.' USING ERRCODE = '22023';
  END IF;
  IF p_acao = 'liberar' AND (v_obs IS NULL OR char_length(v_obs) < 10) THEN
    RAISE EXCEPTION 'Para liberar, explique o motivo (mínimo 10 caracteres).' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_b FROM public.bloqueios_duplicidade WHERE id = p_bloqueio_id FOR UPDATE;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_b.empresa_id) THEN
    RAISE EXCEPTION 'Bloqueio não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    EXISTS (SELECT 1 FROM public.user_empresas ue
            WHERE ue.user_id = v_uid AND ue.empresa_id = v_b.empresa_id AND ue.ativo
              AND ue.role::text IN ('admin', 'financeiro'))
    OR public.has_role(v_uid, 'admin')
  ) THEN
    RAISE EXCEPTION 'Somente administrador ou financeiro pode revisar bloqueios.' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(v_b.status, 'ativo') <> 'ativo' THEN
    RAISE EXCEPTION 'Este bloqueio já foi revisado (situação: %).', v_b.status USING ERRCODE = '22023';
  END IF;

  UPDATE public.bloqueios_duplicidade
     SET status = CASE p_acao WHEN 'liberar' THEN 'liberado' ELSE 'confirmado' END,
         resolvido_por = v_uid,
         resolvido_em = now(),
         observacao_resolucao = v_obs
   WHERE id = p_bloqueio_id
  RETURNING * INTO v_b;

  RETURN v_b;
END;
$fn$;

COMMENT ON FUNCTION public.resolver_bloqueio_duplicidade(uuid, text, text) IS
  'Revisa um bloqueio de duplicidade: liberar (lançamento legítimo, exige justificativa) ou confirmar (era duplicidade). Só admin/financeiro da empresa.';

REVOKE ALL ON FUNCTION public.resolver_bloqueio_duplicidade(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolver_bloqueio_duplicidade(uuid, text, text)
  TO authenticated, service_role;
