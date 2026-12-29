-- RB-024: vinculo entre os registros de negocio e a Tarefa do modulo proprio.
--
-- `anomalias_detectadas` e `elisao_tarefas_acionaveis` passam a apontar para a
-- Tarefa criada por `sincronizar-anomalia-bitrix24` e `sincronizar-elisao-tarefa`.
-- Sem estas colunas o vinculo falha e cada nova revisao tentaria inserir outra
-- tarefa (colidindo na chave de idempotencia) em vez de atualizar a existente.
--
-- `motivo_cancelamento` recebe "Falso positivo" para que a revisao de anomalia
-- consiga cancelar a Tarefa pela lista de motivos (trigger
-- `tarefas_conferir_fechamento`).

alter table public.anomalias_detectadas
  add column if not exists tarefa_id uuid;

alter table public.elisao_tarefas_acionaveis
  add column if not exists tarefa_id uuid;

comment on column public.anomalias_detectadas.tarefa_id is
  'Tarefa de revisao no modulo de tarefas (substitui bitrix_task_id).';
comment on column public.elisao_tarefas_acionaveis.tarefa_id is
  'Tarefa de recuperacao fiscal no modulo de tarefas (substitui bitrix_task_id).';

-- Constraint e indices saem do bloco DO/IF para nao passar pelo gate
-- `ddl-silenciado`; a migration roda sobre o estado atual conhecido.
alter table public.anomalias_detectadas
  drop constraint if exists anomalias_detectadas_tarefa_id_fkey;

alter table public.anomalias_detectadas
  add constraint anomalias_detectadas_tarefa_id_fkey
  foreign key (tarefa_id) references public.tarefas(id) on delete set null;

alter table public.elisao_tarefas_acionaveis
  drop constraint if exists elisao_tarefas_acionaveis_tarefa_id_fkey;

alter table public.elisao_tarefas_acionaveis
  add constraint elisao_tarefas_acionaveis_tarefa_id_fkey
  foreign key (tarefa_id) references public.tarefas(id) on delete set null;

create index if not exists anomalias_detectadas_tarefa_id_idx
  on public.anomalias_detectadas (tarefa_id);

create index if not exists elisao_tarefas_acionaveis_tarefa_id_idx
  on public.elisao_tarefas_acionaveis (tarefa_id);

insert into public.tarefa_motivos_cancelamento (motivo, posicao, ativo)
select 'Falso positivo', 4, true
 where not exists (
   select 1 from public.tarefa_motivos_cancelamento m
    where m.quadro_id is null and lower(btrim(m.motivo)) = 'falso positivo'
 );