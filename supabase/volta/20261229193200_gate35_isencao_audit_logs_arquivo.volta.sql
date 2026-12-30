-- Volta de 20261229193200_gate35_isencao_audit_logs_arquivo.sql (PR #1475).
--
-- A migration insere UMA linha em public.retencao_politicas para a tabela
-- public.audit_logs_arquivo. A volta remove essa linha, e so ela, e so se ela
-- estiver exatamente com o conteudo que a migration escreveu -- qualquer
-- ajuste posterior feito por outra entrega e preservado.
\set ON_ERROR_STOP on

BEGIN;

DELETE FROM public.retencao_politicas
 WHERE tabela = 'public.audit_logs_arquivo'
   AND dias IS NULL
   AND coluna IS NULL
   AND filtro IS NULL
   AND motivo LIKE 'Arquivo permanente da trilha de auditoria (FIN-13)%';

COMMIT;
