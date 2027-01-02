CREATE OR REPLACE FUNCTION public.tarefas_marcar_papel_tirado(p_colaborador uuid, p_sistema text, p_papel text, p_evento_id uuid, p_em timestamp with time zone)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  insert into public.acesso_papeis as p (colaborador_id, sistema, papel, ativo, origem_evento_id, fato_em)
  values (p_colaborador, p_sistema, p_papel, false, p_evento_id, p_em)
  on conflict (colaborador_id, sistema, papel) do update
    set fato_em = greatest(p.fato_em, excluded.fato_em), atualizado_em = now()
  where not p.ativo;
$function$
