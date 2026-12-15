-- Etapas 026 e 027 de docs/qa/04-PLANO.md.
--
-- 026 auditoria_financeira: auditoria_user_insert validava so user_id = auth.uid().
--   Como user_id vem do cliente, dava para gravar linha de auditoria financeira
--   apontando para o empresa_id de outra empresa -- e auditoria_financeira e a
--   trilha de dados_antigos/dados_novos de registros fiscais. A tabela tem 0 linhas
--   em producao hoje, entao nao ha dado legado a migrar. Passa a exigir vinculo
--   ativo, igual as demais tabelas com empresa_id.
--
-- 027 frontend_error_logs: o INSERT aceita user_id IS NULL de proposito -- o front
--   reporta erro na tela de login, antes de existir sessao, e por isso a policy e
--   TO authenticated com OR user_id IS NULL. A tabela nao tem empresa_id, entao nao
--   ha leitura cruzada entre empresas. O que faltava era o teto de tamanho: sem
--   limite, um cliente autenticado grava error_stack/metadata de qualquer tamanho
--   em laco. Em producao ha 1 linha anonima e 1235 no total; o CHECK abaixo cobre
--   os dois casos (com e sem sessao).

ALTER POLICY "auditoria_user_insert" ON public.auditoria_financeira
  WITH CHECK ((SELECT auth.uid()) = user_id AND public.empresa_acessivel(empresa_id));

ALTER POLICY "frontend_error_user_insert" ON public.frontend_error_logs
  WITH CHECK (((( SELECT auth.uid()) = user_id) OR (user_id IS NULL))
    AND length(coalesce(error_message, '')) <= 4000
    AND length(coalesce(error_stack, '')) <= 16000
    AND length(coalesce(url, '')) <= 2000
    AND length(coalesce(user_agent, '')) <= 1000
    AND length(coalesce(metadata::text, '')) <= 16000);
