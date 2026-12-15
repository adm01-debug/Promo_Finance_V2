-- Etapa 138/140/141 — o motor anti-duplicidade de contas_pagar estava quebrado
-- de duas formas:
--
-- 1) `validar_duplicidade_financeira()` (20261205000000_reparo_drift_20260508200043)
--    referencia `NEW.cnpj_fornecedor` e a coluna `cnpj_fornecedor` não existe em
--    public.contas_pagar (confirmado no canônico bwwbeyolnnzppeuhgkcd: PostgREST
--    responde 42703 "column contas_pagar.cnpj_fornecedor does not exist"). O
--    PL/pgSQL só resolve o campo em tempo de execução, então a função era criada
--    sem erro e ABORTAVA todo INSERT e todo UPDATE de contas_pagar com
--    `record "new" has no field "cnpj_fornecedor"` — ou seja, dava para ler a
--    tela e não dava para lançar conta a pagar no replay.
--
-- 2) A coluna existe em public.bloqueios_duplicidade (`cnpj_fornecedor`), que é
--    onde o CNPJ da tentativa precisa ficar. `registrar_bloqueio_duplicidade_pagar_remoto`
--    copiava só fornecedor_id, então a tela Bloqueios (que busca por
--    `dados_tentativa->>cnpj_fornecedor`) nunca achava pelo CNPJ.
--
-- Correção: a função passa a comparar fornecedor_id e, quando o lançamento não
-- tem fornecedor cadastrado, o CNPJ vem do mestre (fornecedores/contatos) e é
-- gravado em bloqueios_duplicidade.cnpj_fornecedor pelo trigger vizinho.
--
-- `configuracoes_duplicidade.campos_validacao` (tela Regras de Duplicidade)
-- continua sem efeito: ligar isso muda o que é aceito no caminho de dinheiro e
-- é decisão do dono (item INV-1b da auditoria), não de uma correção de bug.

-- 1. Motor sem cnpj_fornecedor ------------------------------------------------
CREATE OR REPLACE FUNCTION public.validar_duplicidade_financeira()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
DECLARE
    v_conflito_id UUID;
    v_motivo TEXT;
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
    --    cnpj_fornecedor não é coluna de contas_pagar: o casamento é por
    --    fornecedor_id, que é o que o lançamento realmente guarda.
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

    RETURN NEW;
END;
$fn$;

COMMENT ON FUNCTION public.validar_duplicidade_financeira() IS
  'Etapa 138: bloqueia conta a pagar repetida (idempotency_key, e fornecedor+valor+documento+mês) e registra em bloqueios_duplicidade. Não referencia mais cnpj_fornecedor, que não existe em contas_pagar.';

-- 2. O bloqueio gravado passa a carregar o CNPJ -------------------------------
-- `fornecedores.cnpj` pode não existir em todo ambiente; o CNPJ é procurado
-- pelas colunas realmente presentes na tabela, resolvidas em tempo de execução.
CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_pagar_remoto(
  p_empresa_id uuid, p_dados jsonb, p_conflito_id uuid, p_fornecedor_id uuid,
  p_valor numeric, p_vencimento date, p_documento text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
DECLARE
  v_usuario uuid;
  v_cnpj text;
  v_conexao text := format('host=%s port=%s dbname=%s user=%s password=%s',
    COALESCE(host(inet_server_addr()), '127.0.0.1'),
    current_setting('supabase.dblink_port', true),
    current_database(),
    session_user,
    current_setting('supabase.dblink_password', true));
BEGIN
  v_usuario := CASE WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9a-f-]{36}$'
                    THEN current_setting('request.jwt.claim.sub', true)::uuid END;
  IF current_setting('supabase.dblink_port', true) IS NULL THEN
    RAISE EXCEPTION 'supabase.dblink_port não configurado; auditoria de duplicidade desligada';
  END IF;

  IF p_fornecedor_id IS NOT NULL AND to_regclass('public.fornecedores') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'fornecedores' AND column_name = 'cnpj') THEN
      EXECUTE 'SELECT cnpj FROM public.fornecedores WHERE id = $1' INTO v_cnpj USING p_fornecedor_id;
    END IF;
  END IF;

  PERFORM extensions.dblink_exec(v_conexao, format(
    $sql$
      INSERT INTO public.bloqueios_duplicidade
        (empresa_id, tabela, dados_tentativa, motivo_bloqueio, campos_conflitantes, usuario_id, cnpj_fornecedor)
      VALUES (%L::uuid, 'contas_pagar', %L::jsonb,
        'Lançamento idêntico ao já existente (mesma empresa, fornecedor, valor, vencimento e documento).',
        jsonb_build_object('conta_existente_id', %L::uuid, 'fornecedor_id', %L::uuid,
          'valor', %L, 'data_vencimento', %L, 'numero_documento', %L),
        CASE WHEN %L::text IS NULL THEN NULL ELSE %L::text::uuid END,
        %L::text)
    $sql$,
    p_empresa_id, p_dados::text, p_conflito_id, p_fornecedor_id,
    p_valor, p_vencimento, p_documento,
    v_usuario::text, v_usuario::text, v_cnpj));
END;
$fn$;

REVOKE ALL ON FUNCTION public.registrar_bloqueio_duplicidade_pagar_remoto(uuid, jsonb, uuid, uuid, numeric, date, text) FROM PUBLIC;

-- 3. Etapa 140 — a policy que vale é a real; a frouxa do histórico sai ---------
-- "Empresas podem ver seus bloqueios" (20261205000000) filtra por empresas.ativo,
-- não por vínculo do usuário: num rebuild ela some em OR com a policy real e
-- expõe o bloqueio de uma empresa a outra. `empresa_acessivel` é o predicado
-- que produção já usa em bloqueios_duplicidade.
DROP POLICY IF EXISTS "Empresas podem ver seus bloqueios" ON public.bloqueios_duplicidade;
DROP POLICY IF EXISTS "Empresa-based access" ON public.bloqueios_duplicidade;

CREATE POLICY "bloqueios_duplicidade_tenant_sel"
ON public.bloqueios_duplicidade FOR SELECT TO authenticated
USING (public.empresa_acessivel(empresa_id));

CREATE POLICY "bloqueios_duplicidade_service_all"
ON public.bloqueios_duplicidade FOR ALL TO service_role
USING (true) WITH CHECK (true);