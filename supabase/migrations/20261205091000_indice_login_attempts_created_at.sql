-- Cria o índice que a tela de Segurança usa para ordenar `login_attempts`.
--
-- Sintoma. src/components/configuracoes/SecuritySettings.tsx ordena a tabela por
-- `created_at DESC` com `LIMIT 20`, e nenhum dos 4 índices existentes começa por
-- `created_at`: `login_attempts_pkey(id)`, `idx_login_attempts_email(email)`,
-- `idx_login_attempts_email_last(lower(email), last_attempt_at DESC)` e
-- `idx_login_attempts_locked_until(locked_until)`. Cada abertura da tela faz
-- Seq Scan + Sort na tabela inteira.
--
-- Medição em produção (2026-12-04, pg_stat_user_tables): `login_attempts` tem
-- n_live_tup = 3728, seq_scan = 5606 e seq_tup_read = 8.349.373 — o maior
-- consumidor de leitura sequencial do schema. É a única tabela com volume real.
--
-- Os outros leitores (`check_login_lockout` e afins) filtram por e-mail e já usam
-- `idx_login_attempts_email`; não há ganho em tocá-los. Também não serve reaproveitar
-- `idx_login_attempts_email_last`: ele começa por `lower(email)` e não ordena
-- globalmente por data.
--
-- `CREATE INDEX` simples, sem CONCURRENTLY, como manda AGENTS.md §4 (CONCURRENTLY
-- falha no gateway transacional). Seguro aqui: 3,7 mil linhas, lock de milissegundos.
--
-- Reversão: DROP INDEX IF EXISTS public.idx_login_attempts_created_at;

CREATE INDEX IF NOT EXISTS idx_login_attempts_created_at
  ON public.login_attempts USING btree (created_at DESC);
