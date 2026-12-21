-- ============================================================================
-- Gate #35: declara a retenção de public.tarefa_eventos
-- ----------------------------------------------------------------------------
-- Por quê: a migration 20261221115000_promo_tarefas_modelo.sql (adotada na main
-- pelo #1259) criou a tabela de histórico public.tarefa_eventos -- append-only,
-- uma linha por alteração de tarefa -- sem cadastrar política em
-- public.retencao_politicas. O Gate #35 reprovou em toda PR a partir daí:
--   retencao.toda_tabela_log_tem_politica  fail  1  sem política de retenção: public.tarefa_eventos
-- Sem política, a tabela cresce para sempre e o prune diário (cleanup_log_tables
-- -> purge_old_rows) nunca a alcança.
--
-- Janela escolhida: 730 dias (2 anos), cortando por `criado_em`.
-- Justificativa: o histórico é auditável e sustenta a trilha de conclusão de
-- tarefa usada no painel e no "Minhas tarefas"; 2 anos cobrem o ciclo fiscal
-- completo e a comparação ano a ano, sem manter o volume integral (cada
-- evento carrega o snapshot `dados` em jsonb). É mais longo que qualquer log
-- operacional (14 a 180d) e mais curto que a guarda fiscal de 5 anos, porque a
-- tarefa em si -- status, responsável, datas -- vive em public.tarefas, que não
-- é purgada; o que expira é o histórico detalhado de cada alteração.
--
-- Idempotente: ON CONFLICT (tabela) DO UPDATE, sem DDL de tabela/coluna/índice
-- -- não altera as contagens do Gate #26.
-- ============================================================================

INSERT INTO public.retencao_politicas (tabela, coluna, dias, filtro, motivo)
VALUES (
  'public.tarefa_eventos',
  'criado_em',
  730,
  NULL,
  'Hist?rico append-only de altera??es de tarefa (promo-tarefas). 730d mant?m a trilha auditável e o comparativo ano a ano; o estado atual da tarefa vive em public.tarefas e n?o expira.'
)
ON CONFLICT (tabela) DO UPDATE
   SET coluna     = EXCLUDED.coluna,
       dias       = EXCLUDED.dias,
       filtro     = EXCLUDED.filtro,
       motivo     = EXCLUDED.motivo,
       ativo      = true,
       updated_at = now();
