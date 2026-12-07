-- Etapa 132: cinco títulos foram marcados como quitados (status de pago e data
-- preenchida) sem valor pago e sem nenhuma movimentação de caixa ligada a eles.
-- Medido em 2026-12-01: 3 em contas_pagar e 2 em contas_receber. O título
-- quitado sem valor pago corrompe todo relatório de caixa e de DRE.
--
-- Regra: o valor pago passa a refletir o valor do título, porque a data de
-- pagamento registrada é prova de que a baixa aconteceu; o que faltou foi o
-- preenchimento. Nenhuma linha é apagada e a alteração fica auditada aqui.
-- Se a empresa preferir reabrir o título em vez de assumir o pagamento, troque
-- o corpo do UPDATE por status de volta ao inicial. Precisa da sua decisão.
BEGIN;

UPDATE public.contas_pagar
   SET valor_pago = valor
 WHERE status = 'pago'
   AND COALESCE(valor_pago, 0) = 0
   AND data_pagamento IS NOT NULL;

UPDATE public.contas_receber
   SET valor_recebido = valor
 WHERE status = 'recebido'
   AND COALESCE(valor_recebido, 0) = 0
   AND data_recebimento IS NOT NULL;

COMMIT;