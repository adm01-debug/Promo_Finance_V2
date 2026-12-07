-- Indice da FK logs_baixa_automatica.conta_receber_id (A7).
-- A constraint foi criada em 20261209160000_a7_colunas_inexistentes.sql sem
-- indice na coluna filha; o gate rls.fk_sem_indice (ci.yml) passou a acusar.
-- Sem o indice, ON DELETE SET NULL em contas_receber faz varredura completa
-- da tabela de logs.
CREATE INDEX IF NOT EXISTS idx_logs_baixa_automatica_conta_receber_id
  ON public.logs_baixa_automatica (conta_receber_id);
