-- Por quê: a policy frontend_error_anon_insert (WITH CHECK (true)) somada ao GRANT de
-- INSERT para anon deixava qualquer pessoa com a chave pública da SPA gravar linhas
-- ilimitadas em frontend_error_logs. O cliente nunca usou essa porta: telemetria.ts
-- descarta a fila quando não há usuário logado e aborta o flush sem token.
-- Policies permissivas somam em OR — enquanto a anônima existisse, ela decidia sozinha;
-- por isso a correção é remover a porta, não endurecer as vizinhas.
-- O caminho autenticado continua em frontend_error_user_insert (uid() = user_id).
-- Reversão: recriar a policy e o GRANT para anon (texto no corpo da PR).
DROP POLICY IF EXISTS frontend_error_anon_insert ON public.frontend_error_logs;
REVOKE INSERT ON public.frontend_error_logs FROM anon;
NOTIFY pgrst, 'reload schema';
