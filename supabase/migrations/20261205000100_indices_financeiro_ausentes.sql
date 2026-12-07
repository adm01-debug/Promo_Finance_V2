-- Etapa 142: 12 índices declarados nas migrations e nunca presente em produção
-- (medido em 2026-12-01 no projeto bwwbeyolnnzppeuhgkcd). Sem eles o caminho
-- financeiro varre tabela inteira por empresa, vencimento e vínculo.
-- Idempotente: IF NOT EXISTS em todos.

CREATE INDEX IF NOT EXISTS idx_contas_pagar_data_vencimento
  ON public.contas_pagar (data_vencimento);

CREATE INDEX IF NOT EXISTS idx_contas_pagar_empresa
  ON public.contas_pagar (empresa_id);

CREATE INDEX IF NOT EXISTS idx_contas_pagar_fornecedor
  ON public.contas_pagar (fornecedor_id);

CREATE INDEX IF NOT EXISTS idx_contas_receber_data_vencimento
  ON public.contas_receber (data_vencimento);

CREATE INDEX IF NOT EXISTS idx_contas_receber_empresa
  ON public.contas_receber (empresa_id);

CREATE INDEX IF NOT EXISTS idx_contas_receber_cliente
  ON public.contas_receber (cliente_id);

CREATE INDEX IF NOT EXISTS idx_movimentacoes_conta_pagar
  ON public.movimentacoes (conta_pagar_id) WHERE conta_pagar_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_movimentacoes_conta_receber
  ON public.movimentacoes (conta_receber_id) WHERE conta_receber_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_movimentacoes_empresa_data
  ON public.movimentacoes (empresa_id, data_movimentacao);

CREATE INDEX IF NOT EXISTS idx_acordos_empresa
  ON public.acordos_parcelamento (empresa_id);

CREATE INDEX IF NOT EXISTS idx_acordos_cliente
  ON public.acordos_parcelamento (cliente_id);

CREATE INDEX IF NOT EXISTS idx_boletos_conta_receber
  ON public.boletos (conta_receber_id) WHERE conta_receber_id IS NOT NULL;