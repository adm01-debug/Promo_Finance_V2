-- FIN-12: histórico financeiro não pode ser apagado em definitivo.
--
-- `contas_pagar`, `contas_receber` e `transacoes_bancarias` já têm `deleted_at`
-- e a UI já as arquiva. Faltavam `boletos`, `notas_fiscais`, `clientes`,
-- `fornecedores` e `centros_custo`, que a ação em massa excluía com DELETE
-- (removendo pagamento, nota e cadastro de vez). A partir daqui o app arquiva
-- (soft delete) e o registro continua auditável e restaurável.

ALTER TABLE public.boletos       ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.notas_fiscais ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.clientes       ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.fornecedores   ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.centros_custo  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

COMMENT ON COLUMN public.boletos.deleted_at IS
  'Arquivamento (FIN-12). NULL = ativo. Nunca apagar o registro: preserva o histórico financeiro.';
COMMENT ON COLUMN public.notas_fiscais.deleted_at IS
  'Arquivamento (FIN-12). NULL = ativo. Nunca apagar o registro: preserva o histórico fiscal.';
COMMENT ON COLUMN public.clientes.deleted_at IS
  'Arquivamento (FIN-12). NULL = ativo. Nunca apagar o registro: preserva o histórico de relacionamento.';
COMMENT ON COLUMN public.fornecedores.deleted_at IS
  'Arquivamento (FIN-12). NULL = ativo. Nunca apagar o registro: preserva o histórico de compras.';
COMMENT ON COLUMN public.centros_custo.deleted_at IS
  'Arquivamento (FIN-12). NULL = ativo. Nunca apagar o registro: preserva o vínculo com lançamentos.';

CREATE INDEX IF NOT EXISTS idx_boletos_ativos         ON public.boletos (empresa_id)                WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_ativos   ON public.notas_fiscais (empresa_id)          WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_clientes_ativos        ON public.clientes (empresa_id)               WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_fornecedores_ativos    ON public.fornecedores (empresa_id)           WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_centros_custo_ativos   ON public.centros_custo (empresa_id)          WHERE deleted_at IS NULL;
