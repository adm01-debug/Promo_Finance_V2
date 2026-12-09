CREATE OR REPLACE FUNCTION public.processar_regua_cobranca(p_empresa_id uuid DEFAULT NULL::uuid, p_simulate boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
    result JSONB;
BEGIN
    IF p_empresa_id IS NULL OR NOT public.empresa_acessivel(p_empresa_id) THEN
        RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
    END IF;

    IF p_simulate THEN
        result := jsonb_build_object(
            'total_enfileirados', (SELECT count(*) FROM public.contas_receber
                                    WHERE status IN ('pendente', 'vencido', 'parcial', 'atrasado')
                                      AND empresa_id = p_empresa_id),
            'message', 'Simulação concluída com base nos títulos em aberto.'
        );
    ELSE
        RAISE EXCEPTION 'Execução manual da régua não disponível: a régua roda pelo agendamento diário (cron executar-regua-cobranca-diaria).'
          USING ERRCODE = '0A000';
    END IF;
    RETURN result;
END;
$function$
