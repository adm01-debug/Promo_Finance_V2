CREATE OR REPLACE FUNCTION public.validar_duplicidade_financeira()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
    v_conflito_id UUID;
    v_motivo TEXT;
    v_regra record;
    v_liberacao uuid;
    v_novo jsonb;
BEGIN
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
        INSERT INTO public.alertas_tributarios (empresa_id, titulo, descricao, prioridade, categoria)
        VALUES (NEW.empresa_id, 'Bloqueio de Duplicidade', v_motivo || ' Documento: ' || NEW.numero_documento, 'alta', 'financeiro');
        RAISE EXCEPTION 'DUPLICIDADE_DETECTADA: %', v_motivo;
    END IF;
    IF TG_OP = 'INSERT' THEN
        SELECT * INTO v_regra FROM public.avaliar_regras_duplicidade_pagar(NEW);
        IF v_regra.o_conflito_id IS NOT NULL THEN
            v_novo := to_jsonb(NEW);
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
$function$
