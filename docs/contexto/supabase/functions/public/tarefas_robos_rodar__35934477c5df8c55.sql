CREATE OR REPLACE FUNCTION public.tarefas_robos_rodar(p_limite integer DEFAULT 100, p_agora timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_status text;
  v_conta jsonb := '{"ok":0,"erro":0,"morta":0,"ignorada":0}'::jsonb;
  v_prazos int := 0;
  v_n int := 0;
begin
  insert into public.tarefa_robo_execucoes (robo_id, robo_versao, tarefa_id, gatilho, chave_unica)
  select r.id, r.versao, t.id, 'prazo_vencido',
         'robo:' || r.id || ':' || t.id || ':prazo:' || floor(extract(epoch from t.prazo))::bigint
    from public.tarefa_robos r
    join public.tarefas t on coalesce(t.quadro_id, (select c.quadro_id from public.tarefa_colunas c where c.id = t.coluna_id)) = r.quadro_id
   where r.ativo and r.gatilho = 'prazo_vencido'
     and t.prazo < p_agora and t.status not in ('done', 'cancelled')
  on conflict (chave_unica) do nothing;
  get diagnostics v_prazos = row_count;

  loop
    exit when v_n >= p_limite;
    select e.id into v_id from public.tarefa_robo_execucoes e
     where e.status in ('pendente', 'erro') and e.proxima_em <= p_agora
     order by e.proxima_em, e.criado_em, e.id
     limit 1 for update skip locked;
    exit when v_id is null;
    v_status := public.tarefas_robo_executar(v_id, p_agora);
    v_n := v_n + 1;
    if v_status is not null then
      v_conta := jsonb_set(v_conta, array[v_status], to_jsonb((v_conta->>v_status)::int + 1));
    end if;
    v_id := null;
  end loop;
  v_conta := v_conta || jsonb_build_object('executadas', v_n, 'prazos_enfileirados', v_prazos);
  -- O que falhou no recebimento volta aqui (0.23.3): os efeitos do kit e, se houver, a caixa de eventos.
  v_n := public.tarefas_reprocessar_erros(p_limite, p_agora);
  perform public.acesso_ligar_logins();                -- login que nasceu depois da pessoa (0.23.4)
  if to_regprocedure('public.eventos_reprocessar_erros(integer)') is not null then
    v_n := v_n + public.eventos_reprocessar_erros(p_limite);
  end if;
  return v_conta || case when v_n > 0 then jsonb_build_object('avisos_refeitos', v_n) else '{}'::jsonb end;
end;
$function$
