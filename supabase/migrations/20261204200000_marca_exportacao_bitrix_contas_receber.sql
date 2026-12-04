-- Etapa 072 (ACH-ITG-06): marca de progresso da exportação de recebimento ao
-- Bitrix em contas_receber.
--
-- O que existe hoje: contas_receber não tem nenhuma coluna de "já enviei isso"
-- (o único campo com bitrix no nome é bitrix_deal_id, medido em produção). Sem
-- a marca, exportPaymentStatus do bitrix24-sync relê TODOS os títulos pagos a
-- cada execução e reenvia crm.deal.update para cada um: chamada repetida ao
-- Bitrix, consumo de cota e, no limite, QUERY_LIMIT_EXCEEDED por minuto.
--
-- Por que uma coluna e não a varredura: a etapa 073 passa a ler só
-- bitrix_exportado_em IS NULL, e uma execução travada no meio retoma de onde
-- parou em vez de recomeçar.
--
-- Forma segura para tabela financeira de produção (AGENTS §4):
--   * ADD COLUMN nullable sem DEFAULT não reescreve a tabela no PG 17 —
--     só atualiza o catálogo;
--   * o índice é PARCIAL e fica vazio no instante da criação (nenhuma linha
--     publicada com bitrix_deal_id preenchido tem a marca), então não precisa
--     de CONCURRENTLY, que o gateway transacional do Supabase recusa;
--   * IF NOT EXISTS nos dois DDL deixa a migration reentrante.
--
-- Escopo por empresa: o predicado do índice começa por empresa_id, que é a
-- chave de toda leitura de service_role (AGENTS §4). Hoje o banco tem 1
-- empresa.
--
-- Nada de bitrix_deal_id, status, data_recebimento ou empresa_id é alterado, e
-- os índices UNIQUE anti-duplicata (idx_contas_receber_prevent_duplicates) e o
-- trigger legado não são tocados.

ALTER TABLE public.contas_receber
  ADD COLUMN IF NOT EXISTS bitrix_exportado_em timestamp with time zone;

COMMENT ON COLUMN public.contas_receber.bitrix_exportado_em IS
  'Etapa 072: instante em que o recebimento pago foi enviado ao Bitrix (crm.deal.update WON). NULL = pendente de exportação.';

CREATE INDEX IF NOT EXISTS idx_contas_receber_bitrix_pendente_export
  ON public.contas_receber (empresa_id, bitrix_exportado_em)
  WHERE bitrix_deal_id IS NOT NULL;