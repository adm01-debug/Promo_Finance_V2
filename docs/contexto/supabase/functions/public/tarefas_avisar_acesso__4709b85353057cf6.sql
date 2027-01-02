CREATE OR REPLACE FUNCTION public.tarefas_avisar_acesso(p_evento_id uuid, p_colaborador uuid, p_sistema text, p_papel text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sla  numeric;
  v_quem uuid;
begin
  v_sla := (public.tarefas_config('robo_parado_sla_horas_uteis', '4'::jsonb) #>> '{}')::numeric;
  v_quem := (public.tarefas_ocupantes('admin', null, 'tarefa') || public.tarefas_ocupantes('*', null, 'tarefa'))[1];
  insert into public.tarefas (sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
                              prazo, sla_horas_uteis, ref_tipo, ref_id, chave_idempotencia)
  values (coalesce(public.tarefas_sistema_da_casa(), p_sistema), 'acesso_em_duvida',
    left('Conferir acesso: ' || coalesce(p_papel, 'todos os papéis') || ' em ' || p_sistema, 200),
    'O Departamento Pessoal mandou tirar e dar este acesso, e não dá para saber qual foi o último. A pessoa ficou SEM o acesso. '
      || 'Se ela deve ter, conceda de novo no Departamento Pessoal. Aviso ' || p_evento_id || '.',
    v_quem, case when v_quem is not null then 'papel' else 'fila' end,
    nullif(public.tarefas_config('aviso_parado', '{}'::jsonb)->>'time_id', ''), 'todo', 'high',
    public.tarefas_prazo_horas_uteis(now(), v_sla), v_sla, 'colaborador', p_colaborador, 'acesso_em_duvida:' || p_evento_id)
  on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing;
exception when others then
  raise warning 'tarefas_avisar_acesso: % (evento %)', sqlerrm, p_evento_id;
end;
$function$
