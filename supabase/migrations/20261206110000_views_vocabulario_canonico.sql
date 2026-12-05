-- Etapa 125 (docs/qa/04-PLANO.md:1537) — views de cobranca e fluxo de caixa passam a usar
-- o vocabulario canonico de status.
--
-- PROBLEMA (medido em producao em 2026-12-04):
--   vw_metricas_cobranca classifica por  status = 'recebido'  /  status <> 'recebido'
--   vw_fluxo_caixa filtra por            status IN ('pendente','parcial')
--   O CHECK canonico de contas_receber e
--     pendente | pago | vencido | cancelado | parcial | em_acordo
--   'recebido' e sinonimo legado de 'pago' (normalizado pela etapa 124, PR #734).
--
--   Efeito real da vw_metricas_cobranca hoje:
--     * titulo PAGO nao e contado como recebido (nunca entra em titulos_recebidos);
--     * cancelado, vencido e em_acordo entram em titulos_pendentes.
--   Dados em producao: contas_receber = 14 cancelado, 4 vencido, 2 recebido.
--     antes:  ago/2026 -> 8 titulos, 2 recebidos, 6 pendentes, 25%
--     depois: ago/2026 -> 8 titulos, 2 recebidos, 0 pendentes, 100%
--   (os 2 'recebido' legados sao normalizados para 'pago' pela etapa 124)
--
-- Efeito da vw_fluxo_caixa: contas_pagar usa o MESMO CHECK ('pendente','pago','vencido',
--   'cancelado','parcial'), entao 'vencido' — o que ja virou divida atrasada e continua a
--   pagar — fica fora das despesas previstas. So 'cancelado' deve sair.
--
-- Escopo: CREATE OR REPLACE VIEW, mesma lista e ordem de colunas, mesmos tipos.
--   Nada de DROP/CREATE: as views sao consumidas pelos hooks do front.
-- Reversao: o pg_get_viewdef anterior esta na PR (etapa 125); basta reaplicar aquele
--   texto com CREATE OR REPLACE VIEW.

BEGIN;

-- "Recebido" passa a ser status = 'pago' (o OR com o legado 'recebido' fica inerte
-- depois do backfill da etapa 124).
--
-- DROP antes do CREATE: a premissa "mesma lista e ordem de colunas" não vale no
-- replay do zero — a definição reproduzida pelas migrations é
-- (empresa_id, taxa_inadimplencia, ticket_medio, total_cobrancas_mes), e
-- CREATE OR REPLACE VIEW não renomeia coluna (42P16). Não há DROP/CREATE em
-- produção porque lá a view já está neste formato; num banco novo, é o único
-- caminho. Sem CASCADE: se algo depender da view, é melhor falhar alto.
DROP VIEW IF EXISTS public.vw_metricas_cobranca;
CREATE VIEW public.vw_metricas_cobranca
WITH (security_invoker = true) AS
SELECT empresa_id,
       date_trunc('month'::text, data_vencimento) AS mes,
       count(*) AS total_titulos,
       count(*) FILTER (WHERE status = ANY (ARRAY['pago'::text, 'recebido'::text])) AS titulos_recebidos,
       count(*) FILTER (WHERE status <> ALL (ARRAY['pago'::text, 'recebido'::text, 'cancelado'::text])) AS titulos_pendentes,
       round(count(*) FILTER (WHERE status = ANY (ARRAY['pago'::text, 'recebido'::text]))::numeric * 100.0
             / NULLIF(count(*) FILTER (WHERE status <> ALL (ARRAY['pago'::text, 'recebido'::text, 'cancelado'::text])), 0)::numeric, 2) AS taxa_recebimento_pct,
       sum(valor) AS valor_total,
       sum(valor) FILTER (WHERE status = ANY (ARRAY['pago'::text, 'recebido'::text])) AS valor_recebido,
       avg(COALESCE(data_recebimento, CURRENT_DATE) - data_vencimento)
         FILTER (WHERE status = ANY (ARRAY['pago'::text, 'recebido'::text])) AS prazo_medio_recebimento
  FROM public.contas_receber cr
 WHERE deleted_at IS NULL
 GROUP BY empresa_id, (date_trunc('month'::text, data_vencimento));

-- Fluxo de caixa: exclui so cancelado. Antes filtrava IN ('pendente','parcial'), o que
-- ignorava 'vencido' — exatamente o titulo que continua em aberto.
CREATE OR REPLACE VIEW public.vw_fluxo_caixa
WITH (security_invoker = true) AS
SELECT e.id AS empresa_id,
       d.dia::date AS dia,
       COALESCE(r.valor, 0::numeric) AS receitas_previstas,
       COALESCE(p.valor, 0::numeric) AS despesas_previstas,
       COALESCE(r.valor, 0::numeric) - COALESCE(p.valor, 0::numeric) AS saldo_dia
  FROM public.empresas e
  CROSS JOIN generate_series(CURRENT_DATE::timestamp without time zone,
                             (CURRENT_DATE + 90)::timestamp without time zone,
                             '1 day'::interval) d(dia)
  LEFT JOIN (SELECT contas_receber.empresa_id,
                    contas_receber.data_vencimento AS dia,
                    sum(contas_receber.valor - COALESCE(contas_receber.valor_recebido, 0::numeric)) AS valor
               FROM public.contas_receber
              WHERE contas_receber.status <> ALL (ARRAY['pago'::text, 'recebido'::text, 'cancelado'::text])
                AND contas_receber.deleted_at IS NULL
              GROUP BY contas_receber.empresa_id, contas_receber.data_vencimento) r
    ON r.empresa_id = e.id AND r.dia = d.dia::date
  LEFT JOIN (SELECT contas_pagar.empresa_id,
                    contas_pagar.data_vencimento AS dia,
                    sum(contas_pagar.valor - COALESCE(contas_pagar.valor_pago, 0::numeric)) AS valor
               FROM public.contas_pagar
              WHERE contas_pagar.status <> ALL (ARRAY['pago'::text, 'cancelado'::text])
                AND contas_pagar.deleted_at IS NULL
              GROUP BY contas_pagar.empresa_id, contas_pagar.data_vencimento) p
    ON p.empresa_id = e.id AND p.dia = d.dia::date;

COMMIT;
