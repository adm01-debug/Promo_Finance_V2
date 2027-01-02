CREATE OR REPLACE FUNCTION public.tarefas_feriados_do_espelho(p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text)
 RETURNS date[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with local as (
    select nullif(btrim(p_uf), '') as uf, p_cidade as cidade where nullif(btrim(p_uf), '') is not null
    union all
    select nullif(btrim(c.valor->>'uf'), ''), c.valor->>'cidade'
      from public.tarefa_config c where c.chave = 'calendario_local' and nullif(btrim(p_uf), '') is null
  )
  select coalesce(array_agg(f.data order by f.data), '{}'::date[])
    from (select distinct a.data
            from public.tarefa_feriados a
            left join local l on true
           where a.removido_em is null
             and (l.uf is null
               or a.origem = 'nacional'
               or (nullif(btrim(a.uf), '') is null and nullif(btrim(a.cidade), '') is null)
               or ((nullif(btrim(a.uf), '') is null or lower(btrim(a.uf)) = lower(l.uf))
                   and (nullif(btrim(a.cidade), '') is null
                        or lower(btrim(a.cidade)) = lower(btrim(coalesce(l.cidade, ''))))))) f;
$function$
