-- Gate #35 reprovava desde a #1316 (FIN-13): `public.audit_logs_arquivo` e uma
-- tabela de log (tem `created_at`) e nasceu sem linha em `public.retencao_politicas`.
-- Isso deixou 5 PRs vermelhas pelo mesmo motivo.
--
-- A tabela guarda a trilha de auditoria que o FIN-13 copiou antes de apagar o
-- original. Ela NAO deve ser purgada: e o arquivo permanente do que foi removido.
-- Mesmo tratamento de `audit_logs` em `20261219160000_auditoria_guardada_para_sempre.sql`:
-- isencao com `dias NULL` + `coluna NULL` + motivo.

INSERT INTO public.retencao_politicas (tabela, coluna, dias, filtro, motivo)
VALUES (
  'public.audit_logs_arquivo',
  NULL,
  NULL,
  NULL,
  'Arquivo permanente da trilha de auditoria (FIN-13). Nunca purgada: guarda o hash e a copia integral do que foi apagado de audit_logs.'
)
ON CONFLICT (tabela) DO UPDATE
SET coluna = EXCLUDED.coluna,
    dias   = EXCLUDED.dias,
    filtro = EXCLUDED.filtro,
    motivo = EXCLUDED.motivo,
    ativo  = true;