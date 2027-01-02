CREATE OR REPLACE FUNCTION public.acesso_login_configurar(p_automatico boolean, p_dominios text[], p_cadastro_fechado_visto_por text, p_por text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_antes jsonb;
begin
  if nullif(btrim(coalesce(p_por, '')), '') is null then
    raise exception 'diga_quem_mudou' using errcode = '22023';
  end if;
  select to_jsonb(c) into v_antes from public.acesso_login_config c where unica for update;
  update public.acesso_login_config
     set automatico = p_automatico, mudou_em = now(), mudou_por = btrim(p_por),
         dominios = (select coalesce(array_agg(distinct lower(btrim(d))), '{}') from unnest(p_dominios) d where btrim(d) <> ''),
         cadastro_fechado_visto_por = nullif(btrim(p_cadastro_fechado_visto_por), '')
   where unica;
  perform public.acesso_auditar('acesso_login', 'config', 'configurou', null, v_antes,
    (select to_jsonb(c) from public.acesso_login_config c where unica), 'sistema');
end;
$function$
