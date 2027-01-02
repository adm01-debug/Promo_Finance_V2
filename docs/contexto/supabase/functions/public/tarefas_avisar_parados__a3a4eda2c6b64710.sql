CREATE OR REPLACE FUNCTION public.tarefas_avisar_parados(p_limite integer DEFAULT 50)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sla  numeric := (public.tarefas_config('robo_parado_sla_horas_uteis', '4'::jsonb) #>> '{}')::numeric;
  -- As telas filtram pelo sistema da casa, e tarefa sem dono só aparece para o time dela. Vale o da
  -- regra ou do quadro que falhou; o que não é de regra vai para o padrão abaixo.
  v_padrao jsonb := public.tarefas_config('aviso_parado', '{}'::jsonb);
  v_casa text := public.tarefas_sistema_da_casa();
  v_quem jsonb;
  i record;
  v_n int := 0;
begin
  update public.tarefas t set status = 'done',
         resultado = coalesce(nullif(btrim(t.resultado), ''), 'O aviso foi refeito e terminou bem.')
   where t.tipo = 'aviso_parado' and t.status not in ('done', 'cancelled')
     and not exists (select 1 from public.tarefa_inbox_erros e
                      where 'aviso_parado:' || e.evento_id = t.chave_idempotencia and e.resolvido_em is null);
  for i in select e.evento_id, x.tipo, x.origem, string_agg(e.efeito, ', ' order by e.efeito) as efeitos,
                  (array_agg(d.sistema order by e.efeito) filter (where d.sistema is not null))[1] as sistema,
                  (array_agg(d.time_id order by e.efeito) filter (where d.sistema is not null))[1] as time_id
             from public.tarefa_inbox_erros e join public.tarefa_inbox x on x.evento_id = e.evento_id
             left join lateral (
               select r.sistema, r.time_id from public.regras_tarefa r where e.efeito in ('criar:' || r.id, 'concluir:' || r.id)
               union all
               select b.sistema, q.time_id from public.tarefa_robos b left join public.tarefa_quadros q on q.id = b.quadro_id
                where e.efeito = 'robo:' || b.id) d on true
            where e.resolvido_em is null and e.tentativas >= 5
              and not exists (select 1 from public.tarefas t where t.chave_idempotencia = 'aviso_parado:' || e.evento_id)
            group by e.evento_id, x.tipo, x.origem order by min(e.primeiro_em) limit p_limite loop
    i.sistema := coalesce(i.sistema, v_casa);
    i.time_id := coalesce(i.time_id, nullif(v_padrao->>'time_id', ''));
    if i.sistema is null then
      raise warning 'aviso parado sem sistema da casa (tarefa_config.aviso_parado): evento %', i.evento_id;
      continue;                                       -- ninguém veria; a linha segue em tarefa_inbox_erros
    end if;
    v_quem := public.tarefas_resolver_responsavel(jsonb_strip_nulls(jsonb_build_object('tipo', 'papel',
      'papel', public.tarefas_config('papel_coordenador', '"coordenador"'::jsonb) #>> '{}', 'departamento_id', i.time_id)),
      '{}'::jsonb, i.time_id);
    -- 0.23.4: time sem ninguém (ou nenhum time) deixaria a tarefa sem quem a visse: vai para quem administra.
    if v_quem->>'colaborador_id' is null and not exists (
         select 1 from public.acesso_usuario u
          where u.time_id = i.time_id and public.tarefas_disponivel(coalesce(u.dp_colaborador_id, u.colaborador_id))) then
      v_quem := jsonb_build_object('colaborador_id',
        (public.tarefas_ocupantes('admin', null, 'tarefa') || public.tarefas_ocupantes('*', null, 'tarefa'))[1]);
    end if;
    -- O texto do erro pode citar dado de pessoa: fica só na tabela.
    insert into public.tarefas (sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
                                prazo, sla_horas_uteis, chave_idempotencia)
    values (i.sistema, 'aviso_parado', left('Tratar aviso parado: ' || i.tipo, 200),
      'O aviso "' || i.tipo || '", de ' || coalesce(nullif(i.origem, ''), 'origem não informada') || ', chegou e uma parte dele falha há 5 tentativas: '
        || i.efeitos || '. O resto foi feito. O motivo está em tarefa_inbox_erros, evento ' || i.evento_id
        || '. Corrigida a causa, ele é refeito sozinho por dois dias; depois disso, refaça com tarefas_processar_evento. Esta tarefa fecha quando der certo.',
      nullif(v_quem->>'colaborador_id', '')::uuid,
      case when v_quem->>'colaborador_id' is not null then 'papel' else 'fila' end, i.time_id,
      'todo', 'high', public.tarefas_prazo_horas_uteis(now(), v_sla), v_sla, 'aviso_parado:' || i.evento_id)
    on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$
