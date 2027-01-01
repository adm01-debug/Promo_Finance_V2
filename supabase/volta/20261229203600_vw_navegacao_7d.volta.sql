-- Volta da 20261229203600 (vw_navegacao_7d / vw_navegacao_voltar_7d).
--
-- As duas views JA existiam antes desta migration — vieram junto com o hook
-- useNavegacao7d (branch claude/feat-recupera-funil-offline-261224-2350) e o
-- painel de navegacao do front as consulta. Por isso a volta NAO as dropa.
-- Aqui nao ha nada a desfazer nesta migration.
BEGIN;

DO $volta$
BEGIN
  RAISE NOTICE 'vw_navegacao_7d e vw_navegacao_voltar_7d: preexistentes, nada a desfazer';
END
$volta$;

-- ===========================================================================
-- Volta das outras seis da mesma PR (#1492): 20261229203000 e 20261229203900.
--
-- Trava: cada tabela so e derrubada se estiver VAZIA. Com qualquer linha, o
-- bloco levanta excecao e a volta inteira para (sem COMMIT parcial). Tabela
-- com dado e dado de producao: nao se apaga por aqui.
-- ===========================================================================
DO $volta$
DECLARE
  v_linhas bigint;
  v_nome   text;
  v_sql    text;
BEGIN
  FOREACH v_nome IN ARRAY ARRAY[
    'registro_operacional_eventos',
    'registro_operacional',
    'indicadores_chaves_leitura'
  ] LOOP
    IF to_regclass('public.' || v_nome) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_nome) INTO v_linhas;
      IF v_linhas > 0 THEN
        RAISE EXCEPTION
          'Volta abortada: public.% tem % linha(s). Nao derrubo tabela com dado.', v_nome, v_linhas
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END LOOP;

  -- indicadores_fonte_config nasce com a linha de estreia ('finance'), semeada
  -- pela propria 20261229203900. Por isso a trava permite exatamente essa
  -- linha e nada alem dela: qualquer outra fonte e dado de alguem.
  IF to_regclass('public.indicadores_fonte_config') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.indicadores_fonte_config WHERE fonte <> ''finance''' INTO v_linhas;
    IF v_linhas > 0 THEN
      RAISE EXCEPTION
        'Volta abortada: public.indicadores_fonte_config tem % linha(s) alem da semeada pela migration.', v_linhas
        USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Funcoes e gatilhos primeiro (dependentes das tabelas).
  EXECUTE 'DROP TRIGGER IF EXISTS registro_operacional_carimba ON public.registro_operacional';
  EXECUTE 'DROP TRIGGER IF EXISTS registro_operacional_evento_carimba ON public.registro_operacional_eventos';
  DROP FUNCTION IF EXISTS public.registro_operacional_publicar(text, text, jsonb, jsonb, text);
  DROP FUNCTION IF EXISTS public.registro_operacional_carimba();
  DROP FUNCTION IF EXISTS public.registro_operacional_evento_carimba();
  DROP FUNCTION IF EXISTS public.indicadores_360_finance(text);

  -- Tabelas (vazias, conferidas acima).
  DROP TABLE IF EXISTS public.registro_operacional_eventos;
  DROP TABLE IF EXISTS public.registro_operacional;
  DROP TABLE IF EXISTS public.indicadores_fonte_config;
  DROP TABLE IF EXISTS public.indicadores_chaves_leitura;

  RAISE NOTICE 'Volta concluida: 4 tabelas vazias derrubadas, views preexistentes intactas.';
END
$volta$;

COMMIT;
