-- Fila de saida Financeiro: a venda aprovada no Promo Champions precisa gerar
-- titulo em `contas_receber`. Ate aqui isso so acontecia por lancamento manual
-- ou pelo bitrix24-sync; o Finance nunca recebia a venda do Champions.
--
-- O Champions cria a linha em `sales_outbox` (mesmo desenho da supply_outbox) e
-- o `sales-dispatch` entrega ao `receber-venda` deste projeto. Aqui fica apenas
-- o traco do recebimento: qual venda virou qual titulo.

CREATE TABLE IF NOT EXISTS public.vendas_recebidas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_key text NOT NULL,
  pedido_id text NOT NULL,
  pedido_numero text,
  conta_receber_id uuid REFERENCES public.contas_receber(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vendas_recebidas_correlation_key_key UNIQUE (correlation_key)
);

CREATE INDEX IF NOT EXISTS idx_vendas_recebidas_pedido
  ON public.vendas_recebidas (pedido_id);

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
  IS 'Vendas entregues pelo Promo Champions (receber-venda) e o titulo gerado em contas_receber.';

-- Indice para a idempotencia do receber-venda: origem + numero_documento.
CREATE INDEX IF NOT EXISTS idx_contas_receber_origem_documento
  ON public.contas_receber (origem, numero_documento)
  WHERE origem IS NOT NULL AND numero_documento IS NOT NULL;
