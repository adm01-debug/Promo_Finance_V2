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

-- Reprodutibilidade (replay do zero): em produção user_passkeys já tem estas colunas, mas a
-- migration 20260825110000 cria a tabela só com id/user_id/credential_id/public_key/created_at.
-- Em produção o bloco abaixo é no-op.
ALTER TABLE public.user_passkeys
  ADD COLUMN IF NOT EXISTS counter bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_type text,
  ADD COLUMN IF NOT EXISTS backed_up boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS transports text[],
  ADD COLUMN IF NOT EXISTS friendly_name text,
  ADD COLUMN IF NOT EXISTS last_used_at timestamptz;

BEGIN;

REVOKE INSERT, UPDATE ON public.user_passkeys FROM authenticated;
GRANT UPDATE (friendly_name) ON public.user_passkeys TO authenticated;

REVOKE ALL ON public.webauthn_challenges FROM anon, authenticated;

REVOKE INSERT, UPDATE ON public.mfa_sessions FROM authenticated;

COMMIT;
