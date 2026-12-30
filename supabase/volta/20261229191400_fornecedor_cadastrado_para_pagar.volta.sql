-- Volta de 20261229191400_fornecedor_cadastrado_para_pagar.sql (PR #1472), parte 2.
-- Devolve o estado anterior do cadastro de fornecedor ligado ao Singu.
\set ON_ERROR_STOP on

BEGIN;

-- Guardas: nao derruba tabela que ja tem dado.
DO $guarda$
DECLARE
  v_n bigint;
  v_alvo text;
BEGIN
  FOREACH v_alvo IN ARRAY ARRAY[
    'public.exigencia_fornecedor_registro',
    'public.pagamentos_sem_cadastro',
    'private.fornecedor_chaves'
  ]
  LOOP
    IF to_regclass(v_alvo) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM %s', v_alvo) INTO v_n;
      IF v_n > 0 THEN
        RAISE EXCEPTION '% tem % linha(s). NAO derruba tabela com dado.', v_alvo, v_n;
      END IF;
    END IF;
  END LOOP;

  -- Colunas: nao remove se estiverem preenchidas.
  IF to_regclass('public.contas_pagar') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='contas_pagar'
                    AND column_name='fornecedor_documento') THEN
    EXECUTE 'SELECT count(*) FROM public.contas_pagar WHERE fornecedor_documento IS NOT NULL' INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'contas_pagar.fornecedor_documento tem % linha(s) preenchida(s). NAO remove a coluna.', v_n;
    END IF;
  END IF;

  IF to_regclass('public.fornecedores') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='fornecedores'
                    AND column_name='singu_empresa_id') THEN
    EXECUTE 'SELECT count(*) FROM public.fornecedores WHERE singu_empresa_id IS NOT NULL' INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'fornecedores.singu_empresa_id tem % linha(s) preenchida(s). NAO remove a coluna.', v_n;
    END IF;
  END IF;
END
$guarda$;

DROP TRIGGER IF EXISTS trg_fornecedor_guarda_chaves ON public.fornecedores;
DROP FUNCTION IF EXISTS private.fornecedor_guarda_chaves();
DROP FUNCTION IF EXISTS private.chaves_do_cadastro(public.fornecedores);

DROP TABLE IF EXISTS private.fornecedor_chaves;
DROP TABLE IF EXISTS public.pagamentos_sem_cadastro;
DROP TABLE IF EXISTS public.exigencia_fornecedor_registro;

DROP INDEX IF EXISTS public.fornecedores_singu_empresa_key;
ALTER TABLE IF EXISTS public.fornecedores DROP COLUMN IF EXISTS singu_empresa_id;
ALTER TABLE IF EXISTS public.contas_pagar DROP COLUMN IF EXISTS fornecedor_documento;

DROP FUNCTION IF EXISTS private.recebedor_digitado(text, text);
DROP FUNCTION IF EXISTS private.chave_documento(text);
DROP FUNCTION IF EXISTS private.documento_normalizado(text);
DROP FUNCTION IF EXISTS private.nome_normalizado(text);

COMMIT;
