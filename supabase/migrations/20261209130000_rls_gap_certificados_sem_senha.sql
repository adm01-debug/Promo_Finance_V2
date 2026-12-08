-- RLS-GAP-P2 — empresas_certificados: a senha do .pfx era legível por qualquer
-- membro da empresa (a policy de leitura é só "está na empresa", e o SELECT da
-- tabela entregava password_encrypted junto com o resto).
--
-- Nenhum cliente lê a senha: o upload vai por `certificado_upsert` (SECURITY
-- DEFINER, pgp_sym_encrypt) e o consumo é das edge functions com service_role
-- (que não passa por estes grants). O acesso passa a ser por coluna.
REVOKE SELECT ON public.empresas_certificados FROM authenticated;
GRANT SELECT (
  id, empresa_id, cnpj, razao_social, valido_de, valido_ate,
  ambiente, uf, ativo, criado_por, created_at, updated_at,
  pfx_storage_path
) ON public.empresas_certificados TO authenticated;
