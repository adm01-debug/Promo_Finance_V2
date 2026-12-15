-- E-168: anti-replay temporal dos webhooks.
--
-- A assinatura HMAC cobre apenas o corpo. Sem um identificador de requisicao,
-- uma assinatura capturada pode ser reenviada com um externalId sintetico novo
-- e passa pelo dedup (que e por external_id). A tabela abaixo guarda um nonce
-- por requisicao; a PK (source, nonce) e o arbitro do "primeiro ganha".

CREATE TABLE IF NOT EXISTS public.webhook_nonce (
  source     TEXT        NOT NULL,
  nonce      TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT webhook_nonce_pkey PRIMARY KEY (source, nonce)
);

COMMENT ON TABLE public.webhook_nonce IS
  'E-168: nonces de webhook para anti-replay. Retencao sugerida: 24h.';

CREATE INDEX IF NOT EXISTS ix_webhook_nonce_created_at
  ON public.webhook_nonce (created_at);

ALTER TABLE public.webhook_nonce ENABLE ROW LEVEL SECURITY;

-- Somente service_role (edge functions) escreve/le. Nenhuma policy = ninguem
-- com JWT de usuario acessa; service_role ignora RLS.
REVOKE ALL ON public.webhook_nonce FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.webhook_nonce TO service_role;
