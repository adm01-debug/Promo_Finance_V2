CREATE OR REPLACE FUNCTION public.eventos_republicar(p_tipo text, p_limite integer, p_historico boolean)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  v_id text;
  v_n int := 0;
  v_ja_publicado boolean;
  v_historico boolean;
  v_presos text;
  v_retidos int := 0;
  v_motivo text;
begin
  if p_limite is null or p_limite < 1 then
    raise exception 'limite_invalido' using errcode = '22023';
  end if;
  for r in
    select f.id, f.tipo, f.origem, f.dados, f.ids, f.chave_negocio, f.versao, f.criado_em
      from public.evento_publicacao_falha f
     where f.motivo = 'sem_destino'
       and f.republicado_em is null
       and f.dados is not null
       and (p_tipo is null or f.tipo = p_tipo)
       and exists (select 1 from public.evento_destinos d
                    where d.ativo and (f.tipo = any (d.tipos) or '*' = any (d.tipos)))
     order by f.id
       for update of f skip locked
  loop
    exit when v_n >= p_limite;                         -- o que ficou retido não gasta o limite
    v_ja_publicado := exists (select 1 from public.outbox o where o.tipo = r.tipo and o.chave_unica = r.chave_negocio);
    select coalesce(p_historico, bool_or(r.criado_em < coalesce(d.ligado_em, d.criado_em))),
           string_agg(d.nome, ', ') filter (where not d.aceita_historico)
      into v_historico, v_presos
      from public.evento_destinos d
     where d.ativo and (r.tipo = any (d.tipos) or '*' = any (d.tipos));
    if v_historico and not v_ja_publicado and (v_presos is not null or r.tipo like 'acesso.%') then
      v_retidos := v_retidos + 1;
      v_motivo := r.tipo || case when r.tipo like 'acesso.%' then ' não vai como histórico' else ', destino sem aceita_historico: ' || v_presos end;
      continue;
    end if;
    -- 0.23.3: a hora do fato e a da primeira tentativa, nao a de agora. Quem recebe decide por
    -- ela o que veio antes: com a hora de agora, um "na fila" antigo passaria por mais novo
    -- que o "entregue" que ja saiu, e abriria uma tarefa que nunca fecha.
    v_id := public.eventos_publicar_em(r.tipo, r.origem, r.dados, r.ids, r.chave_negocio, coalesce(r.versao, 1), r.criado_em, v_historico);
    -- 0.19.30: o retorno e texto; 'sem_destino_ativo' nao conta como republicado.
    if v_id is not null and v_id <> 'sem_destino_ativo' then
      update public.evento_publicacao_falha
         set republicado_em = now(), evento_id = v_id::uuid
       where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  if v_retidos > 0 then
    raise warning 'historico_retido: % aviso(s) seguem guardados (ex.: %)', v_retidos, v_motivo;
  end if;
  return v_n;
end;
$function$
