-- Passkeys (WebAuthn) e sessões MFA: só o servidor escreve o que prova segurança.
--
-- Contexto: user_passkeys, webauthn_challenges e mfa_sessions existiam sem uso.
-- Agora as Edge Functions webauthn-registro, webauthn-autenticacao e mfa-sessoes
-- (service_role) validam desafio, atestação, assinatura e contador antes de gravar.
-- As policies atuais deixavam o próprio usuário gravar direto pelo cliente:
--   * user_passkeys: INSERT de chave pública arbitrária e UPDATE do contador/chave
--     (zerar o contador reabriria a janela de replay);
--   * webauthn_challenges: o usuário criava/alterava os desafios que o servidor
--     deveria controlar;
--   * mfa_sessions: o usuário forjava uma linha "verificada" sem ter feito TOTP.
--
-- Este arquivo só ajusta GRANTs (sem policy, função ou índice novos), então os
-- baselines de scripts/integrity não mudam. As policies seguem valendo como
-- segunda camada: cada usuário só enxerga/altera as próprias linhas.
--
-- Resultado para o role authenticated:
--   user_passkeys        SELECT, DELETE e UPDATE só da coluna friendly_name (renomear)
--   webauthn_challenges  nenhum acesso (server-only)
--   mfa_sessions         SELECT e DELETE (consultar e limpar o próprio histórico)

BEGIN;

REVOKE INSERT, UPDATE ON public.user_passkeys FROM authenticated;
GRANT UPDATE (friendly_name) ON public.user_passkeys TO authenticated;

REVOKE ALL ON public.webauthn_challenges FROM anon, authenticated;

REVOKE INSERT, UPDATE ON public.mfa_sessions FROM authenticated;

COMMIT;
