-- Índices das 5 FKs do motor promo-tarefas 0.17.1 que o modelo do kit cria sem
-- índice na coluna (gate scripts/integrity/17_fk_sem_indice.sql reprovava o replay).
-- Sem o índice, apagar/arquivar uma coluna ou um quadro varre tarefas e regras
-- inteiras para conferir a FK. Os índices devem subir para o kit
-- (adm01-debug/Promo_Tarefas_Integra-o_Sistemas, sql/promo_tarefas_modelo.sql);
-- com IF NOT EXISTS, esta migration continua inofensiva quando o kit trouxer os seus.
create index if not exists tarefas_coluna_idx on public.tarefas (coluna_id);
create index if not exists tarefas_coluna_retida_idx on public.tarefas (coluna_retida_id);
create index if not exists regras_tarefa_quadro_idx on public.regras_tarefa (quadro_id);
create index if not exists regras_tarefa_coluna_idx on public.regras_tarefa (coluna_id);
create index if not exists tarefa_motivos_cancelamento_quadro_idx on public.tarefa_motivos_cancelamento (quadro_id);
