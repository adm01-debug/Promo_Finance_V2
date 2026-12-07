-- ============================================================================
-- Régua: o modo produção de processar_regua_cobranca para de reportar sucesso
-- sem ter disparado nada (ACH-RN-01, etapa 096)
-- ----------------------------------------------------------------------------
-- Por quê: o corpo publicado (pg_get_functiondef, 2026-12-04) é um stub no ramo
-- de produção — `jsonb_build_object('total_enfileirados', 0, 'message',
-- 'Lógica de produção: disparos agendados.')` — sem nenhum INSERT nem UPDATE em
-- fila_cobrancas. A tela interpretava esse retorno como vitória
-- ("Régua processada! 0 cobranças enfileiradas.") e o operador achava que a
-- régua rodou. Prova do vazio: fila_cobrancas tinha 0 linhas.
--
-- A régua real é a edge function executar-regua-cobranca, chamada pelo cron
-- 'executar-regua-cobranca-diaria' (jobid 2) via invocar_regua_cobranca, que
-- não tem EXECUTE para authenticated e dispara TODAS as empresas — não pode ser
-- chamada da tela.
--
-- O que muda: SÓ o ramo de produção (ELSE) passa a levantar 0A000
-- (feature_not_supported) dizendo onde a régua roda. O ramo de simulação está
-- copiado byte a byte do corpo em produção e continua funcionando.
--
-- Corpo anterior, para rollback (pg_get_functiondef em 2026-12-04):
--   ELSE
--       result := jsonb_build_object(
--           'total_enfileirados', 0,
--           'message', 'Lógica de produção: disparos agendados.'
--       );
--   END IF;
-- ============================================================================

CREATE OR REPLACE FUNCTION public.processar_regua_cobranca(
  p_empresa_id uuid DEFAULT NULL::uuid,
  p_simulate boolean DEFAULT false
)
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
$function$;

COMMENT ON FUNCTION public.processar_regua_cobranca(uuid, boolean) IS
  'Simula a régua por empresa (p_simulate = true). O modo produção levanta '
  '0A000: o disparo real é da edge executar-regua-cobranca, no cron diário '
  '(ACH-RN-01, etapa 096).';