-- Checklist de execucao das tarefas de recuperacao de elisao.
-- O front (ElisaoFiscalTab) ja renderizava progresso do checklist, mas a coluna
-- nunca existiu: o progresso era sempre 0/0.
alter table public.elisao_tarefas_acionaveis
  add column if not exists checklist jsonb not null default '[]'::jsonb;

comment on column public.elisao_tarefas_acionaveis.checklist is
  'Itens de execucao da tarefa: [{ "texto": "...", "done": false }]';
