CREATE OR REPLACE FUNCTION public.tarefas_reprocessar_erros(p_limite integer DEFAULT 50, p_agora timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  i record;
  v_n int := 0;
begin
  for i in select e.evento_id from public.tarefa_inbox_erros e
            where e.resolvido_em is null and e.tentativas < 12
            group by e.evento_id having min(e.proxima_em) <= p_agora
            order by min(e.proxima_em) limit p_limite loop
    begin
      perform public.tarefas_processar_evento(i.evento_id, x.tipo, x.origem, x.dados)
         from public.tarefa_inbox x where x.evento_id = i.evento_id;
      v_n := v_n + 1;
    exception when others then
      update public.tarefa_inbox_erros
         set erro = left(sqlerrm, 2000), tentativas = tentativas + 1, proxima_em = now() + interval '6 hours'
       where evento_id = i.evento_id and resolvido_em is null;
    end;
  end loop;
  begin
    perform public.tarefas_avisar_parados(p_limite);
  exception when others then
    raise warning 'tarefas_avisar_parados: %', sqlerrm;  -- não segura o que acabou de ser refeito
  end;
  return v_n;
end;
$function$
