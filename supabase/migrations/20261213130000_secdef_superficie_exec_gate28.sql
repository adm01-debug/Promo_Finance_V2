-- Gate #28 — reduz a superfície de execução das funções SECURITY DEFINER.
-- Já aplicado em produção (bwwbeyolnnzppeuhgkcd) via supabase_db_query; este arquivo versiona.
--
-- 1) fe_error_signature e mascarar_chave_pix são funções puras (md5 / máscara de texto),
--    sem acesso a tabela: SECURITY DEFINER não agrega nada. Viram SECURITY INVOKER e
--    mantêm EXECUTE para authenticated (mascarar_chave_pix é chamada por views
--    security_invoker: vw_contas_receber_painel e vw_transferencias_painel).
--    fe_error_signature existe em produção com 2 argumentos (p_component DEFAULT NULL) e nas
--    migrations antigas com 1 argumento: o ALTER tolera as duas assinaturas para o replay limpo.
DO $$
BEGIN
  IF to_regprocedure('public.fe_error_signature(text,text)') IS NOT NULL THEN
    ALTER FUNCTION public.fe_error_signature(text, text) SECURITY INVOKER;
  END IF;
  IF to_regprocedure('public.fe_error_signature(text)') IS NOT NULL THEN
    ALTER FUNCTION public.fe_error_signature(text) SECURITY INVOKER;
  END IF;
END
$$;
ALTER FUNCTION public.mascarar_chave_pix(text) SECURITY INVOKER;

-- 2) claim_frontend_error_alerts só é chamada pela Edge Function monitorar-erros-frontend
--    com service_role (index.ts:127-149); nenhum uso no front. Fica só com service_role.
REVOKE EXECUTE ON FUNCTION public.claim_frontend_error_alerts(integer, integer, integer, integer)
  FROM PUBLIC, anon, authenticated;

-- 3) fn_audit_tributario é função de gatilho: o disparo da trigger não exige EXECUTE do
--    chamador (as demais trigger functions SECURITY DEFINER já estão sem EXECUTE para
--    anon/authenticated e o gate triggers_sem_exec passa). Remove o grant padrão de PUBLIC.
REVOKE EXECUTE ON FUNCTION public.fn_audit_tributario() FROM PUBLIC, anon, authenticated;
