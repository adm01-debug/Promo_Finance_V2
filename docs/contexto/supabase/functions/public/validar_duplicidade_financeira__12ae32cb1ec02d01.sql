CREATE OR REPLACE FUNCTION public.validar_duplicidade_financeira()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
$function$
