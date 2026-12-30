-- Volta de 20261229204500_nf_autorizada_publica_e_vinculo_ao_pedido.sql (PR #1494, E272).
--
-- A migration so CRIA: tabela nota_fiscal_pedidos, uma coluna
-- notas_fiscais.nf_autorizada_evento_id, o publicador
-- notas_fiscais_publica_nf_autorizada() e o gatilho dele. Nao altera nem remove
-- nada que ja existia, e nao semeia linha nenhuma.
--
-- Guarda (regra do coordenador, recado 4413 + 4415): tabela ou coluna que nao
-- estiver vazia nao e derrubada. Se o gatilho ja publicou evento
-- (nf_autorizada_evento_id preenchido) ou se ja ha NF amarrada a pedido, a
-- volta para com erro em vez de apagar registro.
\set ON_ERROR_STOP on

BEGIN;

DO $guarda$
DECLARE
  v_vinculos bigint := 0;
  v_publicadas bigint := 0;
BEGIN
  IF to_regclass('public.nota_fiscal_pedidos') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.nota_fiscal_pedidos' INTO v_vinculos;
    IF v_vinculos > 0 THEN
      RAISE EXCEPTION
        'nota_fiscal_pedidos tem % vinculo(s) NF<->pedido: ha dado real, a volta NAO derruba a tabela.',
        v_vinculos;
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'notas_fiscais'
       AND column_name = 'nf_autorizada_evento_id'
  ) THEN
    EXECUTE 'SELECT count(*) FROM public.notas_fiscais WHERE nf_autorizada_evento_id IS NOT NULL'
       INTO v_publicadas;
    IF v_publicadas > 0 THEN
      RAISE EXCEPTION
        'notas_fiscais tem % NF(s) que ja publicaram nf.autorizada: apagar a coluna perderia a marca de idempotencia e o evento sairia de novo. A volta NAO roda.',
        v_publicadas;
    END IF;
  END IF;
END
$guarda$;

DROP TRIGGER IF EXISTS notas_fiscais_publica_nf_autorizada ON public.notas_fiscais;
-- A policy cai junto com a tabela; este DROP so vale quando a tabela ainda existe
-- (voltar duas vezes nao pode estourar por causa de uma policy orfa).
DO $drop_policy$
BEGIN
  IF to_regclass('public.nota_fiscal_pedidos') IS NOT NULL THEN
    DROP POLICY IF EXISTS nota_fiscal_pedidos_da_empresa ON public.nota_fiscal_pedidos;
  END IF;
END
$drop_policy$;
DROP FUNCTION IF EXISTS public.notas_fiscais_publica_nf_autorizada();
DROP TABLE IF EXISTS public.nota_fiscal_pedidos;
ALTER TABLE IF EXISTS public.notas_fiscais
  DROP COLUMN IF EXISTS nf_autorizada_evento_id;

COMMIT;