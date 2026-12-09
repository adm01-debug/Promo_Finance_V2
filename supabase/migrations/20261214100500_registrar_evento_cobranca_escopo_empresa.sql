-- Editor de etapas da régua de cobrança: "Simular disparo" registra a ação no
-- histórico pela RPC public.registrar_evento_cobranca, chamada pelo front
-- (src/hooks/useReguaEtapas.ts -> useSimularEtapaRegua).
--
-- Estado medido em PROD em 2026-12-09 (pg_proc.proacl):
--   {postgres=X/postgres, service_role=X/postgres}  (E09 revogou authenticated: sem chamador)
-- A função é SECURITY DEFINER e NÃO conferia a empresa do título: com EXECUTE para
-- authenticated qualquer usuário gravaria histórico em título de outra empresa.
--
-- Esta migration:
--   1. recria a função com o guard de tenant: chamada de usuário (auth.uid() presente)
--      só grava se a empresa do título é acessível (empresa_acessivel); service_role/cron
--      (sem auth.uid()) seguem como antes;
--   2. devolve EXECUTE a authenticated (e mantém service_role); anon/PUBLIC continuam sem.
-- Corpo idêntico ao anterior fora o guard (mesma assinatura, mesmo retorno).
--
-- Quem altera esta lista de grants atualiza no mesmo PR:
--   scripts/integrity/baseline/allowed-secdef-exec.json
--   scripts/security/test-privilege-baseline.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.registrar_evento_cobranca(
  p_conta_id     uuid,
  p_evento       text,
  p_mensagem     text DEFAULT NULL,
  p_canal        text DEFAULT NULL,
  p_destinatario text DEFAULT NULL,
  p_metadata     jsonb DEFAULT '{}'::jsonb
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_id uuid;
  v_empresa uuid;
BEGIN
  SELECT empresa_id INTO v_empresa FROM public.contas_receber WHERE id = p_conta_id;

  IF auth.uid() IS NOT NULL
     AND (v_empresa IS NULL OR NOT public.empresa_acessivel(v_empresa)) THEN
    RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.historico_cobranca (
    conta_receber_id, empresa_id, evento, mensagem, canal, destinatario, metadata, created_at
  ) VALUES (
    p_conta_id, v_empresa, p_evento, p_mensagem, p_canal, p_destinatario, COALESCE(p_metadata, '{}'::jsonb), now()
  ) RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.registrar_evento_cobranca(uuid, text, text, text, text, jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_evento_cobranca(uuid, text, text, text, text, jsonb)
  TO authenticated, service_role;

COMMIT;
