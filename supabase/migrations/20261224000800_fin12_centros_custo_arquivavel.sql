-- FIN-12 (complemento): `centros_custo` também passa a ser arquivável.
--
-- A 20261224000100_fin12_soft_delete_tabelas_de_negocio.sql cobriu `boletos`,
-- `notas_fiscais`, `clientes` e `fornecedores`; `centros_custo` ficou de fora.
-- Ele é referenciado por `contas_pagar.centro_custo_id`, então apagar de vez
-- deixaria lançamentos órfãos e perderia o vínculo histórico.
--
-- Sem `empresa_id` nesta tabela (diferente das outras quatro), o índice de
-- ativos é parcial sobre `id`: serve à varredura "só os ativos" sem depender de
-- coluna que não existe.

ALTER TABLE public.centros_custo ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

COMMENT ON COLUMN public.centros_custo.deleted_at IS
  'Arquivamento (FIN-12). NULL = ativo. Nunca apagar o registro: preserva o vínculo com lançamentos.';

CREATE INDEX IF NOT EXISTS idx_centros_custo_ativos
  ON public.centros_custo (id) WHERE deleted_at IS NULL;