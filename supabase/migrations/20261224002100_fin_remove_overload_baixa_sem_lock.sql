-- ============================================================================
-- FIN: derruba a sobrecarga antiga (sem lock otimista) das RPCs de baixa de
-- titulo, que o Postgres escolhia em silencio.
--
-- Estado medido antes desta migration (pg_proc, projeto bwwbeyolnnzppeuhgkcd):
--   registrar_pagamento_titulo(uuid,numeric,date,uuid,text)                   <- etapa 121, SEM lock
--   registrar_pagamento_titulo(uuid,numeric,date,uuid,text,timestamptz)       <- etapa 122, COM lock
--   registrar_recebimento_titulo(uuid,numeric,date,uuid,text)                 <- etapa 121, SEM lock
--   registrar_recebimento_titulo(uuid,numeric,date,uuid,text,timestamptz,text)<- etapa 122, COM lock
--
-- Quando o chamador omitia p_expected_updated_at, a resolucao de sobrecarga
-- caia na versao de 5 argumentos, sem controle de concorrencia: duas pessoas
-- baixando o mesmo titulo ao mesmo tempo gravavam as duas baixas, sem erro.
--
-- Derrubar e seguro: as versoes mantidas tratam p_expected_updated_at NULL
-- como "sem lock" (IF p_expected_updated_at IS NOT NULL AND ...), entao uma
-- chamada que omita o parametro continua funcionando igual, agora na versao
-- unica. Os call sites do app (dialogos de pagamento e de recebimento, baixa
-- em massa de contas a receber) passaram a enviar a versao do titulo na mesma
-- PR desta migration; a baixa automatica ja resolvia para a versao nova, por
-- enviar p_ref_origem, que so existe nela.
--
-- Idempotente para o replay do zero: DROP ... IF EXISTS com a assinatura exata.
-- Nenhuma migration posterior a 20261206091000 recria as versoes de 5 argumentos.
-- ============================================================================

DROP FUNCTION IF EXISTS public.registrar_pagamento_titulo(uuid, numeric, date, uuid, text);

DROP FUNCTION IF EXISTS public.registrar_recebimento_titulo(uuid, numeric, date, uuid, text);
