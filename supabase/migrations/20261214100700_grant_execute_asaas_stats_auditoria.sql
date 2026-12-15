-- Estatísticas de cobranças e exportação de auditoria do Asaas passam a ter chamador
-- no front (aba Auditoria e cards de estatísticas da página Asaas).
--
-- Medido em PROD em 2026-12-09 (has_function_privilege):
--   get_asaas_payment_stats(uuid)  -> authenticated=false, service_role=true
--   export_asaas_audit_csv(uuid)   -> authenticated=false, service_role=true
-- A E09 (20260826050000) revogou EXECUTE de authenticated em ambas por não haver
-- chamador em src/. Agora há: supabase.rpc() em src/hooks/useAsaasEstatisticas.ts.
-- Via service_role não serve: as duas validam auth.uid() dentro do corpo e
-- respondem "Acesso negado" quando ele é nulo.
--
-- A autorização continua dentro das funções (SECURITY DEFINER):
--   get_asaas_payment_stats: admin OU vínculo ativo em user_empresas com a empresa;
--   export_asaas_audit_csv:  admin E empresa_acessivel(p_empresa_id).
-- anon permanece sem EXECUTE (test-anon-surface.ts espera allowed:false).
--
-- enqueue_webhook_retry e get_active_uapi_token NÃO são tocadas: a primeira não
-- tem checagem de papel; a segunda é um stub que retorna zero linhas.

REVOKE EXECUTE ON FUNCTION public.get_asaas_payment_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_asaas_payment_stats(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.export_asaas_audit_csv(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.export_asaas_audit_csv(uuid) TO authenticated, service_role;
