-- Etapa 104a: historico_cobranca.status passa a ter domínio declarado.
--
-- A coluna é escrita por caminhos diferentes: confirmar_envio_cobranca e o
-- whatsapp-webhook gravam estado de ENVIO ('enviado','entregue','lido',
-- 'falhou'); o trigger log_etapa_cobranca_change e o front gravam a ETAPA de
-- cobrança (etapa/etapa_anterior/etapa_nova ficam em 'pendente'/'enviado').
-- Sem CHECK, qualquer string entrava calada.
--
-- Forma igual à chk_contas_pagar_status do repo.
-- NOT VALID: o legado (hoje 10 linhas, nenhuma com provider_message_id) não
-- bloqueia a criação; linhas novas e alteradas já pagam o CHECK. A validação
-- do legado é decisão do dono (nunca UPDATE em dado histórico aqui).

ALTER TABLE public.historico_cobranca
  DROP CONSTRAINT IF EXISTS chk_historico_cobranca_status;

ALTER TABLE public.historico_cobranca
  ADD CONSTRAINT chk_historico_cobranca_status
  CHECK (
    status IS NULL
    OR status = ANY (ARRAY['pendente', 'enviado', 'entregue', 'lido', 'falhou']::text[])
  )
  NOT VALID;
