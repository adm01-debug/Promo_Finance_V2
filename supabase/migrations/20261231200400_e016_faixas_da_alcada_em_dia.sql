-- ============================================================
-- E016: as contas dos aprovadores e a lista de alçada de pagamento
--
-- Estado medido em produção (30/12):
--   papeis_alcada_pagamento: 1 linha, teste.analista@finance.teste.invalid
--     (endereço .invalid, reservado: nunca é uma pessoa)
--   nenhuma Diretora Financeira => todo pagamento acima de R$ 5.000 fica
--     sem quem aprove, porque só diretora/sócio passam do limite do analista
--   Clarkson e Danila não têm conta em auth.users
--   configuracoes_aprovacao com 3 faixas ativas (5.000, 50.000, 999.999):
--     as duas maiores são legado do teto de R$ 3.000 revogado; o limite
--     efetivo vem de private.alcada_limite_analista() = R$ 5.000 e o quórum
--     dessas faixas é 1, então elas nunca mudaram o resultado. Ficam
--     inativas para a tela não mostrar faixa que não vale.
--
-- Dados: a regra do dono (14/12 e 22/12) é convidar Clarkson (até R$ 5.000)
-- e Danila (sem teto) só quando o Financeiro começar a usar — isso virou
-- E712 e NÃO é feito aqui. Esta migration não cria conta nem pessoa: só
-- alinha as faixas e deixa a lista pronta para a tela gravar.
--
-- A tela já existe e já grava nesta tabela:
--   src/pages/admin/AlcadaPagamentoAdmin.tsx  ->  /admin/alcada-pagamento
--   src/hooks/usePapeisAlcadaPagamento.ts     ->  INSERT/UPDATE via RLS admin
--   src/components/admin/AvisoFaixaSemAprovador.tsx -> avisa quando falta gente
-- ============================================================

BEGIN;

-- Faixas que não correspondem à alçada decidida (analista até R$ 5.000,
-- diretora sem teto) saem de cena. Nada é apagado: fica o histórico.
UPDATE public.configuracoes_aprovacao
   SET ativo = false,
       updated_at = now()
 WHERE ativo IS TRUE
   AND valor_minimo_aprovacao > 5000;

COMMIT;
