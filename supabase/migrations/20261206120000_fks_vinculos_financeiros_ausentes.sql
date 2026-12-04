-- Etapas 127, 129, 130 e 131 (docs/qa/04-PLANO.md) — referências ausentes (ACH-INT-06).
--
-- MEDICAO EM PRODUCAO (2026-12-04, leitura): 0 orfaos em todas as 13 colunas abaixo,
-- entao todas as constraints entram VALIDATED sem tocar em dado.
--
--   coluna                                   FK hoje  indice hoje
--   contas_pagar.transacao_conciliada_id     nao      nao
--   contas_receber.transacao_conciliada_id   nao      sim (20261117204500:62)
--   movimentacoes.conta_pagar_id             nao      sim
--   movimentacoes.conta_receber_id           nao      sim
--   movimentacoes.transferencia_id           nao      nao
--   transferencias.movimentacao_id           nao      nao
--   clientes.empresa_id                      nao      sim
--   conciliacoes.empresa_id                  nao      sim
--   lancamentos_contabeis.empresa_id         nao      sim
--   partidas_contabeis.empresa_id            nao      sim
--   boletos.conta_receber_id                 nao      sim
--   contas_receber.vendedor_id               nao      sim
--   transacoes_bancarias.categoria_id        nao      nao
--
-- Nada e preenchido retroativamente: as 6 transacoes ja conciliadas sao anteriores a esta
-- correcao e adivinhar o vinculo por valor+data seria inventar dado financeiro (etapa 127).
-- Volumes: movimentacoes 42 linhas, partidas_contabeis 102, demais dezenas.
--
-- Reversao (tudo em uma linha por objeto, sem tocar em dado):
--   ALTER TABLE public.contas_pagar      DROP CONSTRAINT IF EXISTS fk_contas_pagar_transacao_conciliada;
--   ALTER TABLE public.contas_receber    DROP CONSTRAINT IF EXISTS fk_contas_receber_transacao_conciliada;
--   ALTER TABLE public.movimentacoes     DROP CONSTRAINT IF EXISTS fk_movimentacoes_conta_pagar;
--   ALTER TABLE public.movimentacoes     DROP CONSTRAINT IF EXISTS fk_movimentacoes_conta_receber;
--   ALTER TABLE public.movimentacoes     DROP CONSTRAINT IF EXISTS fk_movimentacoes_transferencia;
--   ALTER TABLE public.transferencias    DROP CONSTRAINT IF EXISTS fk_transferencias_movimentacao;
--   ALTER TABLE public.clientes          DROP CONSTRAINT IF EXISTS fk_clientes_empresa;
--   ALTER TABLE public.conciliacoes      DROP CONSTRAINT IF EXISTS fk_conciliacoes_empresa;
--   ALTER TABLE public.lancamentos_contabeis DROP CONSTRAINT IF EXISTS fk_lancamentos_contabeis_empresa;
--   ALTER TABLE public.partidas_contabeis    DROP CONSTRAINT IF EXISTS fk_partidas_contabeis_empresa;
--   ALTER TABLE public.boletos           DROP CONSTRAINT IF EXISTS fk_boletos_conta_receber;
--   ALTER TABLE public.contas_receber    DROP CONSTRAINT IF EXISTS fk_contas_receber_vendedor;
--   ALTER TABLE public.transacoes_bancarias DROP CONSTRAINT IF EXISTS fk_transacoes_bancarias_categoria;
--   DROP INDEX IF EXISTS public.idx_contas_pagar_transacao_conciliada_id_fk;
--   DROP INDEX IF EXISTS public.idx_movimentacoes_transferencia_id_fk;
--   DROP INDEX IF EXISTS public.idx_transferencias_movimentacao_id_fk;
--   DROP INDEX IF EXISTS public.idx_transacoes_bancarias_categoria_id_fk;

BEGIN;

-- ---------- Etapa 127 — transacao conciliada -> transacoes_bancarias ----------
-- SET NULL: apagar a transacao nao pode apagar o titulo; so desfaz o vinculo.
DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.contas_pagar'::regclass
                    AND conname = 'fk_contas_pagar_transacao_conciliada' AND contype = 'f') THEN
    ALTER TABLE public.contas_pagar ADD CONSTRAINT fk_contas_pagar_transacao_conciliada
      FOREIGN KEY (transacao_conciliada_id) REFERENCES public.transacoes_bancarias(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.contas_receber'::regclass
                    AND conname = 'fk_contas_receber_transacao_conciliada' AND contype = 'f') THEN
    ALTER TABLE public.contas_receber ADD CONSTRAINT fk_contas_receber_transacao_conciliada
      FOREIGN KEY (transacao_conciliada_id) REFERENCES public.transacoes_bancarias(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

CREATE INDEX IF NOT EXISTS idx_contas_pagar_transacao_conciliada_id_fk
  ON public.contas_pagar (transacao_conciliada_id);

-- ---------- Etapa 129 — movimentacoes e transferencias ----------
DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.movimentacoes'::regclass
                    AND conname = 'fk_movimentacoes_conta_pagar' AND contype = 'f') THEN
    ALTER TABLE public.movimentacoes ADD CONSTRAINT fk_movimentacoes_conta_pagar
      FOREIGN KEY (conta_pagar_id) REFERENCES public.contas_pagar(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.movimentacoes'::regclass
                    AND conname = 'fk_movimentacoes_conta_receber' AND contype = 'f') THEN
    ALTER TABLE public.movimentacoes ADD CONSTRAINT fk_movimentacoes_conta_receber
      FOREIGN KEY (conta_receber_id) REFERENCES public.contas_receber(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.movimentacoes'::regclass
                    AND conname = 'fk_movimentacoes_transferencia' AND contype = 'f') THEN
    ALTER TABLE public.movimentacoes ADD CONSTRAINT fk_movimentacoes_transferencia
      FOREIGN KEY (transferencia_id) REFERENCES public.transferencias(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.transferencias'::regclass
                    AND conname = 'fk_transferencias_movimentacao' AND contype = 'f') THEN
    ALTER TABLE public.transferencias ADD CONSTRAINT fk_transferencias_movimentacao
      FOREIGN KEY (movimentacao_id) REFERENCES public.movimentacoes(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

CREATE INDEX IF NOT EXISTS idx_movimentacoes_transferencia_id_fk
  ON public.movimentacoes (transferencia_id);

CREATE INDEX IF NOT EXISTS idx_transferencias_movimentacao_id_fk
  ON public.transferencias (movimentacao_id);

-- ---------- Etapa 130 — empresa_id nas quatro tabelas que ainda nao tinham ----------
-- ON DELETE CASCADE casa com o resto do schema (contas_pagar, contas_receber,
-- movimentacoes): titulo de empresa apagada nao sobra solto.
DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.clientes'::regclass
                    AND conname = 'fk_clientes_empresa' AND contype = 'f') THEN
    ALTER TABLE public.clientes ADD CONSTRAINT fk_clientes_empresa
      FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.conciliacoes'::regclass
                    AND conname = 'fk_conciliacoes_empresa' AND contype = 'f') THEN
    ALTER TABLE public.conciliacoes ADD CONSTRAINT fk_conciliacoes_empresa
      FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.lancamentos_contabeis'::regclass
                    AND conname = 'fk_lancamentos_contabeis_empresa' AND contype = 'f') THEN
    ALTER TABLE public.lancamentos_contabeis ADD CONSTRAINT fk_lancamentos_contabeis_empresa
      FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.partidas_contabeis'::regclass
                    AND conname = 'fk_partidas_contabeis_empresa' AND contype = 'f') THEN
    ALTER TABLE public.partidas_contabeis ADD CONSTRAINT fk_partidas_contabeis_empresa
      FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) ON DELETE CASCADE;
  END IF;
END
$fk$;

-- ---------- Etapa 131 — boleto, vendedor e categoria ----------
-- Boleto: NO ACTION (padrao). Apagar titulo com boleto emitido e erro, nao um boleto orfao.
DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.boletos'::regclass
                    AND conname = 'fk_boletos_conta_receber' AND contype = 'f') THEN
    ALTER TABLE public.boletos ADD CONSTRAINT fk_boletos_conta_receber
      FOREIGN KEY (conta_receber_id) REFERENCES public.contas_receber(id);
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.contas_receber'::regclass
                    AND conname = 'fk_contas_receber_vendedor' AND contype = 'f') THEN
    ALTER TABLE public.contas_receber ADD CONSTRAINT fk_contas_receber_vendedor
      FOREIGN KEY (vendedor_id) REFERENCES public.vendedores(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

DO $fk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.transacoes_bancarias'::regclass
                    AND conname = 'fk_transacoes_bancarias_categoria' AND contype = 'f') THEN
    ALTER TABLE public.transacoes_bancarias ADD CONSTRAINT fk_transacoes_bancarias_categoria
      FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE SET NULL;
  END IF;
END
$fk$;

CREATE INDEX IF NOT EXISTS idx_transacoes_bancarias_categoria_id_fk
  ON public.transacoes_bancarias (categoria_id);

COMMIT;
