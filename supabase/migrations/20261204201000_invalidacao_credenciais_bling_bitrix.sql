-- Etapas 075/076/077: estado de invalidação das credenciais de Bling e Bitrix.
--
-- O que existe hoje: nem bling_tokens nem bitrix_oauth_tokens têm campo de
-- estado (medido em produção: id, empresa_id, access_token, refresh_token,
-- expires_at, scope, created_at, updated_at, created_by/domain). Sem estado, o
-- refresh que falha só pode logar e devolver o access_token vencido
-- (bling-proxy) ou cair no token global do ambiente (bitrix24-sync, removido na
-- etapa 066). O usuário continua vendo "conectado" e nada avisa que é preciso
-- reconectar.
--
-- Decisão: duas colunas nullable por tabela, sem backfill. NULL = conexão
-- saudável, que é o estado atual de todas as linhas. Nenhum valor de token
-- entra aqui — só o instante e a CLASSE do erro.
--
-- `invalidado_motivo` guarda a classe do erro OAuth devolvido pelo provedor
-- ('invalid_grant', 'invalid_client', 'http_401', ...), nunca o corpo da
-- resposta nem o token: alimenta a mensagem ao usuário e o alerta.
--
-- Custo e risco: ADD COLUMN nullable sem DEFAULT não reescreve a tabela no
-- PG 17, o ALTER é só catálogo e as duas tabelas estão vazias hoje
-- (select count(*) = 0 em ambas), então o lock é instantâneo. Não há policy
-- nova: as duas `*_service_role_only` continuam sendo as únicas, e a RLS segue
-- habilitada nas duas tabelas. Nenhuma linha de credencial é apagada.

ALTER TABLE public.bling_tokens
  ADD COLUMN IF NOT EXISTS invalidado_em timestamptz,
  ADD COLUMN IF NOT EXISTS invalidado_motivo text;

ALTER TABLE public.bitrix_oauth_tokens
  ADD COLUMN IF NOT EXISTS invalidado_em timestamptz,
  ADD COLUMN IF NOT EXISTS invalidado_motivo text;

COMMENT ON COLUMN public.bling_tokens.invalidado_em IS
  'Etapa 075: instante em que o refresh OAuth do Bling passou a falhar. NULL = conexão saudável.';
COMMENT ON COLUMN public.bling_tokens.invalidado_motivo IS
  'Etapa 075: classe do erro OAuth (invalid_grant, invalid_client, http_401...). Nunca contém token.';
COMMENT ON COLUMN public.bitrix_oauth_tokens.invalidado_em IS
  'Etapa 075: instante em que o refresh OAuth do Bitrix24 passou a falhar. NULL = conexão saudável.';
COMMENT ON COLUMN public.bitrix_oauth_tokens.invalidado_motivo IS
  'Etapa 075: classe do erro OAuth (invalid_grant, invalid_client, http_401...). Nunca contém token.';