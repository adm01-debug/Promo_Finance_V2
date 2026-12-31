-- Volta de 20261229191300_desfazer_pagamento_e_cadastro_do_singu.sql
-- Devolve o estado anterior da pilha "desfazer pagamento / cadastro do Singu".
-- Guardas: nada e derrubado se estiver em uso (linha, dependencia ou funcao que a usa).
\set ON_ERROR_STOP on

BEGIN;

DO $guarda$
DECLARE
  v_n bigint;
  v_alvo text;
  v_lista text[] := ARRAY[
    'public.pagamentos_desfeitos',
    'private.singu_chaves_pix',
    'public.pagamentos_sem_cadastro',
    'public.exigencia_fornecedor_registro',
    'private.fornecedor_chaves'
  ];
BEGIN
  FOREACH v_alvo IN ARRAY v_lista LOOP
    IF to_regclass(v_alvo) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM %s', v_alvo) INTO v_n;
      IF v_n > 0 THEN
        RAISE EXCEPTION '% tem % linha(s). Volta abortada: nao derruba objeto com dado em uso.', v_alvo, v_n;
      END IF;
    END IF;
  END LOOP;

  IF to_regclass('public.movimentacoes') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='movimentacoes' AND column_name='estorno_de') THEN
    EXECUTE 'SELECT count(*) FROM public.movimentacoes WHERE estorno_de IS NOT NULL' INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'movimentacoes.estorno_de tem % estorno(s). Volta abortada.', v_n;
    END IF;
  END IF;
END
$guarda$;

-- Gatilhos que dependem de colunas removidas: saem primeiro.
DROP TRIGGER IF EXISTS trg_fornecedor_recebe_chave_singu_i ON public.fornecedores;
DROP TRIGGER IF EXISTS trg_fornecedor_recebe_chave_singu_u ON public.fornecedores;
DROP TRIGGER IF EXISTS trg_fornecedor_do_singu_nao_se_edita ON public.fornecedores;
DROP TRIGGER IF EXISTS trg_chave_pix_do_singu ON public.fornecedor_chaves_pix;
DROP TRIGGER IF EXISTS trg_fornecedor_guarda_chaves ON public.fornecedores;
DROP TRIGGER IF EXISTS trg_movimentacao_desfeita_protegida ON public.movimentacoes;
DROP TRIGGER IF EXISTS trg_contas_pagar_fornecedor_cadastrado ON public.contas_pagar;
DROP TRIGGER IF EXISTS trg_contas_pagar_reabre_alcada ON public.contas_pagar;

DROP FUNCTION IF EXISTS private.fornecedor_recebe_chave_singu();
DROP FUNCTION IF EXISTS private.fornecedor_do_singu_nao_se_edita();
DROP FUNCTION IF EXISTS private.chave_pix_do_singu();
DROP FUNCTION IF EXISTS private.fornecedor_guarda_chaves();
DROP FUNCTION IF EXISTS private.chaves_do_cadastro(public.fornecedores);
DROP FUNCTION IF EXISTS private.aplica_chave_pix_singu(uuid);

-- Funcoes da pilha.
DROP FUNCTION IF EXISTS public.pagamentos_da_conta(uuid);
DROP FUNCTION IF EXISTS public.decidir_desfazer_pagamento(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.pedir_desfazer_pagamento(uuid, text);
DROP FUNCTION IF EXISTS private.impedimento_desfazer(uuid);
DROP FUNCTION IF EXISTS private.movimentacao_desfeita_protegida();
DROP FUNCTION IF EXISTS private.valor_para_alcada(uuid, numeric, boolean);
DROP FUNCTION IF EXISTS private.valor_para_alcada(uuid, numeric);
DROP FUNCTION IF EXISTS private.dia_do_lancamento(timestamptz);
DROP FUNCTION IF EXISTS private.categoria_sem_aprovacao(uuid);
DROP FUNCTION IF EXISTS private.categoria_dispensada(uuid);
DROP FUNCTION IF EXISTS private.recebedor_digitado(text, text);
DROP FUNCTION IF EXISTS private.chave_documento(text);
DROP FUNCTION IF EXISTS private.documento_normalizado(text);
DROP FUNCTION IF EXISTS private.nome_normalizado(text);

-- Tabelas (todas conferidas vazias acima).
DROP TABLE IF EXISTS public.pagamentos_desfeitos;
DROP TABLE IF EXISTS private.singu_chaves_pix;
DROP TABLE IF EXISTS public.pagamentos_sem_cadastro;
DROP TABLE IF EXISTS public.exigencia_fornecedor_registro;
DROP TABLE IF EXISTS private.fornecedor_chaves;

-- Indices.
DROP INDEX IF EXISTS public.movimentacoes_estorno_unico;
DROP INDEX IF EXISTS public.movimentacoes_conta_desfeita;
DROP INDEX IF EXISTS public.pagamentos_desfeitos_um_por_pagamento;
DROP INDEX IF EXISTS public.pagamentos_desfeitos_conta;
DROP INDEX IF EXISTS public.pagamentos_desfeitos_estorno;
DROP INDEX IF EXISTS public.pagamentos_desfeitos_empresa;
DROP INDEX IF EXISTS public.fornecedores_singu_empresa_key;
DROP INDEX IF EXISTS public.exigencia_fornecedor_registro_chave;
DROP INDEX IF EXISTS public.exigencia_fornecedor_registro_categoria;
DROP INDEX IF EXISTS public.exigencia_fornecedor_registro_alterado_por;
DROP INDEX IF EXISTS public.pagamentos_sem_cadastro_empresa;
DROP INDEX IF EXISTS public.pagamentos_sem_cadastro_conta;
DROP INDEX IF EXISTS public.pagamentos_sem_cadastro_pago_por;
DROP INDEX IF EXISTS public.singu_chaves_pix_empresa;
DROP INDEX IF EXISTS public.evento_inbox_singu_empresa;
DROP INDEX IF EXISTS public.espelho_empresas_do_grupo;
DROP INDEX IF EXISTS private.fornecedor_chaves_fornecedor;

-- Colunas: so saem desvinculando o gatilho que as usa (ja removido acima).
ALTER TABLE IF EXISTS public.fornecedores DROP COLUMN IF EXISTS singu_empresa_id;
ALTER TABLE IF EXISTS public.contas_pagar DROP COLUMN IF EXISTS fornecedor_documento;
ALTER TABLE IF EXISTS public.fornecedor_chaves_pix DROP COLUMN IF EXISTS singu_chave_pix_id;
ALTER TABLE IF EXISTS public.espelho_empresas DROP COLUMN IF EXISTS versao_registro;

COMMIT;
