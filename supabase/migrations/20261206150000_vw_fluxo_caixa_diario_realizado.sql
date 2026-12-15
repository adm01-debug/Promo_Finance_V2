-- Etapa 135 (docs/qa/04-PLANO.md:1657) — vw_fluxo_caixa_diario passa a ler movimentacoes de
-- verdade (ACH-RN-11).
--
-- Antes (pg_get_viewdef em producao, 2026-12-04) a view devolvia numero fixo:
--
--   SELECT gen_random_uuid() AS id, id AS empresa_id, now()::date AS dia,
--          2500.00 AS entradas_reais, 1200.00 AS saidas_reais, 1300.00 AS saldo_final
--     FROM empresas;
--
-- Literais de scaffolding de 20260519160631 que nenhuma das migrations seguintes reescreveu.
-- A view esta exposta (SELECT para authenticated) e `useFluxoCaixaDiario`
-- (src/hooks/useViews.ts) ja a consome: qualquer tela mostrava R$ 2.500 de entrada e R$ 1.300
-- de saldo para toda empresa como se fosse realizado.
--
-- Agregacao copiada de obter_totais_movimentacoes
-- (20261027120000_transferencias_movimentacao_bilateral.sql:756-767): SUM(valor) FILTER por
-- tipo, deleted_at IS NULL e origem IS DISTINCT FROM 'transferencia' — assim a view bate com os
-- totais que a tela de Movimentacoes mostra. Divergir daquela agregacao criaria dois realizados
-- diferentes no mesmo sistema.
--
-- Mantidas as 6 colunas com os mesmos nomes e tipos (id uuid, empresa_id uuid, dia date,
-- entradas_reais numeric, saidas_reais numeric, saldo_final numeric) — e a forma declarada em
-- src/integrations/supabase/types.ts, que e gerado. `id` passa a ser chave deterministica
-- md5(empresa_id || dia)::uuid para a linha ter identidade estavel entre refetches do TanStack
-- Query; `gen_random_uuid()` daria id novo a cada leitura.
--
-- Mudanca de forma de resultado: antes 1 linha por empresa com a data de hoje; agora 1 linha por
-- empresa POR DIA com movimentacao. Nenhum consumidor dependia da linha de hoje (dep. = 0).
-- security_invoker mantido: a view continua respeitando a RLS de movimentacoes.
-- Nenhum GRANT novo. Reversao: pg_get_viewdef anterior esta na PR (etapa 135).

DROP VIEW IF EXISTS public.vw_fluxo_caixa_diario;

CREATE VIEW public.vw_fluxo_caixa_diario
WITH (security_invoker = 'on') AS
SELECT md5(m.empresa_id::text || m.dia::text)::uuid AS id,
       m.empresa_id,
       m.dia,
       m.entradas_reais,
       m.saidas_reais,
       m.entradas_reais - m.saidas_reais AS saldo_final
  FROM (SELECT empresa_id,
               data_movimentacao::date AS dia,
               COALESCE(SUM(valor) FILTER (WHERE tipo = 'entrada'), 0) AS entradas_reais,
               COALESCE(SUM(valor) FILTER (WHERE tipo = 'saida'), 0) AS saidas_reais
          FROM public.movimentacoes
         WHERE deleted_at IS NULL
           AND origem IS DISTINCT FROM 'transferencia'
         GROUP BY 1, 2) m;

COMMENT ON VIEW public.vw_fluxo_caixa_diario IS
  'Realizado por empresa e dia, a partir de movimentacoes (mesma agregacao de obter_totais_movimentacoes; transferencias ficam de fora para nao contar duas vezes). Etapa 135.';
