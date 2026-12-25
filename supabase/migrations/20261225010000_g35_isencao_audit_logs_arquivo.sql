-- Gate #35 — `audit_logs_arquivo` é arquivo permanente, não log descartável.
--
-- Contexto: o FIN-13 (#1316, migration 20261224000700) criou
-- `public.audit_logs_arquivo` como arquivo frio da trilha de auditoria: o
-- `cleanup_log_tables()` copia a linha de `audit_logs` para cá e só então
-- apaga o original. A tabela entrou depois do seed de `retencao_politicas`
-- (20260730125124), cuja cláusula "isenções justificadas (dias NULL)" não a
-- conhecia. Resultado: `public.gate_35_tabelas_sem_retencao()` passou a
-- devolver `public.audit_logs_arquivo` e o Gate #35 reprova toda PR e a main
-- desde o merge do #1316 (Quality Gate & Tests, job "Gate").
--
-- A política correta é ISENÇÃO, não TTL: expurgar o arquivo reconstruiria
-- exatamente o problema que o FIN-13 resolveu (auditoria apagada em vez de
-- guardada). O CHECK da tabela exige `dias IS NULL AND coluna IS NULL` para
-- isenção.
--
-- Idempotência: `ON CONFLICT (tabela) DO NOTHING` preserva a política se ela
-- já existir; o replay do zero passa pelo mesmo caminho.

INSERT INTO public.retencao_politicas (tabela, coluna, dias, filtro, motivo) VALUES
  ('public.audit_logs_arquivo', NULL, NULL, NULL, 'Arquivo frio da trilha de auditoria (FIN-13): nada sai do sistema; apagar esta tabela desfaria o FIN-13')
ON CONFLICT (tabela) DO NOTHING;