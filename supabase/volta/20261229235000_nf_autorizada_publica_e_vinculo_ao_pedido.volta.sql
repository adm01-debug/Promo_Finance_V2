-- Volta de supabase/migrations/20261229235000_nf_autorizada_publica_e_vinculo_ao_pedido.sql
-- (PR #1495). Roda a mao, na ordem, e pode ser aplicada de novo depois (a migration reaplicada
-- devolve tudo).
--
-- RESSALVA DO COMEX (aprovada com ressalva em 30/12): a versao anterior apagava
-- public.nota_fiscal_pedidos com CASCADE sem conferir se estava vazia. Com 6 vinculos gravados
-- a volta rodava rc=0 e apagava. Agora ela RECUSA quando ha vinculo e nao apaga nada.

\set ON_ERROR_STOP on

BEGIN;

DO $guarda$
DECLARE
  v_n bigint;
BEGIN
  IF to_regclass('public.nota_fiscal_pedidos') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.nota_fiscal_pedidos' INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'public.nota_fiscal_pedidos tem % vinculo(s) gravado(s). Volta abortada: nao apaga nota ligada a pedido.', v_n;
    END IF;
  END IF;

  IF to_regclass('public.notas_fiscais') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='notas_fiscais'
                    AND column_name='nf_autorizada_evento_id') THEN
    EXECUTE 'SELECT count(*) FROM public.notas_fiscais WHERE nf_autorizada_evento_id IS NOT NULL' INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'notas_fiscais.nf_autorizada_evento_id tem % nota(s) preenchida(s). Volta abortada.', v_n;
    END IF;
  END IF;
END
$guarda$;

DO $g$ BEGIN
  IF to_regclass('public.nota_fiscal_pedidos') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS nota_fiscal_pedidos_publica_para_nf_autorizada ON public.nota_fiscal_pedidos;
  END IF;
  IF to_regclass('public.notas_fiscais') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS notas_fiscais_publica_nf_autorizada ON public.notas_fiscais;
  END IF;
END $g$;

DROP FUNCTION IF EXISTS public.nota_fiscal_pedidos_publica_para_nf_autorizada();
DROP FUNCTION IF EXISTS public.notas_fiscais_publica_nf_autorizada();
DROP FUNCTION IF EXISTS private.notas_fiscais_publica_nf_autorizada_do_vinculo(uuid, text);

-- Sem CASCADE: se algo depender da tabela, a volta para em vez de derrubar em cadeia.
DROP TABLE IF EXISTS public.nota_fiscal_pedidos;
ALTER TABLE IF EXISTS public.notas_fiscais DROP COLUMN IF EXISTS nf_autorizada_evento_id;

COMMIT;
