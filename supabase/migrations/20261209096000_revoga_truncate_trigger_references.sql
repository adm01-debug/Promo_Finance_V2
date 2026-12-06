-- Etapa 029 / P100-029 / S-31 de docs/qa/04-PLANO.md e da auditoria de 2026-12-05.
--
-- Medicao em producao antes desta migration: o role authenticated tinha
-- TRUNCATE, TRIGGER e REFERENCES em 283 tabelas de public. Nenhum desses tres e
-- filtrado por RLS -- TRUNCATE apaga a tabela inteira mesmo com RLS habilitado e
-- policy restritiva --, entao qualquer usuario logado podia zerar qualquer tabela
-- do sistema chamando a RPC/PostgREST.
--
-- Origem: pg_default_acl do role postgres em public concede `arwdDxtm` a
-- authenticated (D=TRUNCATE, t=TRIGGER, x=REFERENCES). Corrigir so as tabelas de
-- hoje deixaria a proxima migration nascer com o mesmo grant, entao o default
-- tambem e ajustado.
--
-- anon nao tinha nenhum dos tres (count=0), nao ha o que revogar para ele.
-- service_role mantem tudo: e o role de backend e ja ignora RLS de proposito.

REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLES FROM authenticated;

-- O REVOKE acima derruba o item inteiro do default (medido no replay: a tabela de
-- prova nasceria sem nenhum grant para authenticated, nem SELECT). Reaplica so o
-- que o front precisa, que e o `arwd` original sem `Dxt`.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

-- INSERT/UPDATE/DELETE do default continuam: o modelo do projeto e grant + RLS,
-- e revogar o DML padrao faria toda tabela nova nascer inacessivel para o front
-- (medido no ensaio: a tabela de prova ficaria sem nenhum grant de escrita).
