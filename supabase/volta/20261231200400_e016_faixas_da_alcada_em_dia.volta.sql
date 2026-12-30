-- Volta da E016: reativa as faixas que a ida desativou.
-- Não desfaz nada em papeis_alcada_pagamento: a ida não grava nela.
BEGIN;
UPDATE public.configuracoes_aprovacao
   SET ativo = true,
       updated_at = now()
 WHERE ativo IS FALSE
   AND valor_minimo_aprovacao > 5000;
COMMIT;
