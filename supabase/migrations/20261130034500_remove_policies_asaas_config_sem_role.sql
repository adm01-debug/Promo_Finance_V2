-- asaas_config tinha 3 policies legadas sem checagem de papel
-- ("Users can view/update/insert their own company asaas config",
-- qual = empresa_acessivel(empresa_id) só), coexistindo (OR) com as
-- policies corretas (asaas_config_select_financeiro,
-- asaas_config_update_admin, asaas_config_insert_admin) que exigem
-- admin/financeiro/contador. Como RLS é permissivo por padrão, a
-- policy legada vencia: qualquer membro ativo da empresa, de qualquer
-- papel, lia/alterava api_key_encrypted e webhook_secret do Asaas
-- (achado da auditoria, seção 7 "Segurança").
drop policy if exists "Users can view their own company asaas config" on public.asaas_config;
drop policy if exists "Users can update their own company asaas config" on public.asaas_config;
drop policy if exists "Users can insert their own company asaas config" on public.asaas_config;
