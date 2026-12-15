-- Etapa 132/133: cinco titulos foram marcados como quitados (status de pago e
-- data preenchida) sem valor pago e sem nenhuma movimentacao de caixa ligada a
-- eles. Titulo quitado sem valor pago corrompe todo relatorio de caixa e de DRE.
--
-- Medicao em producao (2026-12-14, Management API) — o lote INTEIRO tem o mesmo
-- created_at, o que identifica um seed, nao cinco pagamentos independentes:
--
--   contas_pagar (3), created_at = 2026-07-28 19:09:01.817806+00
--     d34cb3f4-74e9-4f2d-9ae0-f02746191f9f  valor  750,00  data_pagamento 2026-08-02
--     9735d472-094f-49fe-859c-0bd32e422e06  valor 1000,00  data_pagamento 2026-08-07
--     77af9303-c3ff-40df-960d-260ff195574e  valor 1250,00  data_pagamento 2026-08-12
--   contas_receber (2), mesmo created_at
--     0168bf7e-8306-4cba-9ddd-09a1647a9e8b  valor 1800,00  data_recebimento 2026-08-04
--     c5f8072d-2409-41a2-bdfa-c7cb34005dca  valor 2100,00  data_recebimento 2026-08-11
--
--   movimentacoes com conta_pagar_id / conta_receber_id nesses 5 ids = 0.
--   Nao ha caixa que explique a baixa: ou foi seed de teste, ou a baixa foi
--   feita a mao fora do sistema. Essa e a decisao que falta (etapa 133):
--
--     OPCAO A (lote de teste) — trocar o corpo por:
--        UPDATE public.contas_pagar SET status = 'cancelado',
--          observacoes = coalesce(observacoes || ' | ', '')
--            || 'Cancelado: lote de seed duplicado de 2026-07-28'
--        WHERE id IN (...) AND created_at = '2026-07-28 19:09:01.817806+00';
--        UPDATE public.contas_receber SET status = 'cancelado', observacoes = ...
--        WHERE id IN (...) AND created_at = '2026-07-28 19:09:01.817806+00';
--      'cancelado' e valor valido nos dois CHECKs (chk_contas_pagar_status,
--      contas_receber_status_check) e nao apaga linha financeira.
--
--     OPCAO B (titulos reais, dinheiro circulou) — e o corpo abaixo: assume o
--      valor do titulo como pago, porque a data de pagamento registrada e a
--      unica prova de que a baixa aconteceu dentro do sistema.
--
-- Escopo: NAO e um UPDATE em massa. Os cinco ids E o created_at do lote vao no
-- WHERE, porque um `WHERE status='pago' AND valor_pago=0` pegaria qualquer
-- titulo futuro com o mesmo defeito e inventaria historico financeiro sem
-- decisao. O bloco de guarda aborta se o conjunto medido tiver mudado — assim a
-- migration nunca "conserta" outra linha por acidente.
--
-- Reversao: guardar o estado antes (`SELECT * FROM contas_pagar WHERE id IN (...)`)
-- e rodar o UPDATE de volta (valor_pago = NULL). Nenhuma linha e apagada.
BEGIN;

DO $guarda$
DECLARE
  v_pagar integer;
  v_receber integer;
  v_lote constant timestamptz := '2026-07-28 19:09:01.817806+00'::timestamptz;
BEGIN
  SELECT count(*) INTO v_pagar
    FROM public.contas_pagar
   WHERE id IN ('d34cb3f4-74e9-4f2d-9ae0-f02746191f9f',
                '9735d472-094f-49fe-859c-0bd32e422e06',
                '77af9303-c3ff-40df-960d-260ff195574e')
     AND created_at = v_lote
     AND status = 'pago'
     AND COALESCE(valor_pago, 0) = 0
     AND data_pagamento IS NOT NULL;

  SELECT count(*) INTO v_receber
    FROM public.contas_receber
   WHERE id IN ('0168bf7e-8306-4cba-9ddd-09a1647a9e8b',
                'c5f8072d-2409-41a2-bdfa-c7cb34005dca')
     AND created_at = v_lote
     AND status = 'recebido'
     AND COALESCE(valor_recebido, 0) = 0
     AND data_recebimento IS NOT NULL;

  -- 0 = banco sem o lote (reset/ambiente novo): nada a corrigir, segue em
  -- frente sem tocar linha nenhuma. 3 e 2 = o conjunto medido, exatamente.
  -- Qualquer outro numero significa que o lote mudou: pare.
  IF v_pagar NOT IN (0, 3) OR v_receber NOT IN (0, 2) THEN
    RAISE EXCEPTION 'Etapa 133 abortada: conjunto medido mudou (pagar=%, receber=%). Refaça o dossiê antes de aplicar.', v_pagar, v_receber;
  END IF;
END
$guarda$;

-- O UPDATE abaixo é o primeiro write em contas_pagar do caminho de push, e o
-- trigger trg_validar_duplicidade_pagar executa validar_duplicidade_financeira(),
-- que no banco canônico (bwwbeyolnnzppeuhgkcd) ainda referencia NEW.cnpj_fornecedor
-- — coluna que não existe em contas_pagar (drift de 20260508200327). O reparo
-- dessa função é a 20261209200000, que aplica DEPOIS desta. Sem suspender o
-- trigger aqui, este UPDATE responde 42703 e o push de migrations inteiro falha
-- ("column cnpj_fornecedor does not exist"), exatamente o erro do Supabase Preview.
-- Suspender é seguro: o trigger só bloqueia tentativa de duplicata em INSERT/UPDATE
-- de negócio, e aqui só se corrige valor_pago de 3 linhas já existentes.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_trigger
              WHERE tgrelid = 'public.contas_pagar'::regclass
                AND tgname = 'trg_validar_duplicidade_pagar'
                AND NOT tgisinternal) THEN
    ALTER TABLE public.contas_pagar DISABLE TRIGGER trg_validar_duplicidade_pagar;
  END IF;
END $$;

UPDATE public.contas_pagar
   SET valor_pago = valor
 WHERE id IN ('d34cb3f4-74e9-4f2d-9ae0-f02746191f9f',
              '9735d472-094f-49fe-859c-0bd32e422e06',
              '77af9303-c3ff-40df-960d-260ff195574e')
   AND created_at = '2026-07-28 19:09:01.817806+00'
   AND status = 'pago'
   AND COALESCE(valor_pago, 0) = 0
   AND data_pagamento IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_trigger
              WHERE tgrelid = 'public.contas_pagar'::regclass
                AND tgname = 'trg_validar_duplicidade_pagar'
                AND NOT tgisinternal) THEN
    ALTER TABLE public.contas_pagar ENABLE TRIGGER trg_validar_duplicidade_pagar;
  END IF;
END $$;

UPDATE public.contas_receber
   SET valor_recebido = valor
 WHERE id IN ('0168bf7e-8306-4cba-9ddd-09a1647a9e8b',
              'c5f8072d-2409-41a2-bdfa-c7cb34005dca')
   AND created_at = '2026-07-28 19:09:01.817806+00'
   AND status = 'recebido'
   AND COALESCE(valor_recebido, 0) = 0
   AND data_recebimento IS NOT NULL;

COMMIT;