-- ADR-0005: a venda aprovada no Promo Champions vira título a receber aqui.
--
-- `referencia_externa` é a chave de idempotência (`venda:<os_id>:<event>`):
-- o dispatcher do Champions reenvia com backoff, e o índice único parcial
-- garante que um reenvio nunca abre segundo título.
--
-- Idempotente: ADD COLUMN IF NOT EXISTS + CREATE INDEX IF NOT EXISTS.

ALTER TABLE public.contas_receber
  ADD COLUMN IF NOT EXISTS referencia_externa TEXT,
  ADD COLUMN IF NOT EXISTS origem TEXT,
  ADD COLUMN IF NOT EXISTS correlation_key TEXT,
  ADD COLUMN IF NOT EXISTS pedido_numero TEXT;

COMMENT ON COLUMN public.contas_receber.referencia_externa IS
  'Chave de idempotência do documento de origem (ex.: venda:<os_id>:<event>). Nula em título manual.';
COMMENT ON COLUMN public.contas_receber.origem IS
  'Sistema que originou o título (ex.: promo_champions). Nulo = lançado à mão no Financeiro.';
COMMENT ON COLUMN public.contas_receber.pedido_numero IS
  'Número do pedido no sistema de origem, para o financeiro achar a venda.';

-- Um documento de origem gera no máximo um título. Parcial porque título
-- manual não tem origem e vários podem coexistir com referencia_externa nula.
CREATE UNIQUE INDEX IF NOT EXISTS uq_contas_receber_referencia_externa
  ON public.contas_receber (referencia_externa)
  WHERE referencia_externa IS NOT NULL;

-- A tela de contas a receber filtra por origem para separar venda de lançamento manual.
CREATE INDEX IF NOT EXISTS idx_contas_receber_origem
  ON public.contas_receber (origem)
  WHERE origem IS NOT NULL;

-- Traço do recebimento (incorporado da PR #770): qual pedido do Champions virou
-- qual título. Sem isso não há como auditar uma venda que "sumiu" no caminho.
CREATE TABLE IF NOT EXISTS public.vendas_recebidas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_key text NOT NULL,
  pedido_id text,
  pedido_numero text,
  conta_receber_id uuid REFERENCES public.contas_receber(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vendas_recebidas_correlation_key_key UNIQUE (correlation_key)
);

CREATE INDEX IF NOT EXISTS idx_vendas_recebidas_pedido
  ON public.vendas_recebidas (pedido_id);

-- ON DELETE SET NULL no pai varre a filha: sem este indice todo DELETE de
-- contas_receber vira Seq Scan de vendas_recebidas (gate 17_fk_sem_indice).
CREATE INDEX IF NOT EXISTS idx_vendas_recebidas_conta_receber
  ON public.vendas_recebidas (conta_receber_id);

ALTER TABLE public.vendas_recebidas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Financeiro le vendas recebidas" ON public.vendas_recebidas;
CREATE POLICY "Financeiro le vendas recebidas"
  ON public.vendas_recebidas FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'financeiro')
  );

REVOKE ALL ON public.vendas_recebidas FROM anon;
GRANT SELECT ON public.vendas_recebidas TO authenticated;

COMMENT ON TABLE public.vendas_recebidas
  IS 'Vendas entregues pelo Promo Champions (receber-venda-aprovada) e o título gerado em contas_receber.';

CREATE INDEX IF NOT EXISTS idx_contas_receber_origem_documento
  ON public.contas_receber (origem, pedido_numero)
  WHERE origem IS NOT NULL AND pedido_numero IS NOT NULL;