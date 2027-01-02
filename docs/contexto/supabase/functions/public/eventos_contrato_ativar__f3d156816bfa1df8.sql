CREATE OR REPLACE FUNCTION public.eventos_contrato_ativar(p_tipo text, p_ativo boolean, p_por text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo text := nullif(btrim(coalesce(p_tipo, '')), '');
  v_por  text := nullif(btrim(coalesce(p_por, '')), '');
begin
  if v_tipo is null or p_ativo is null then
    raise exception 'parametro_invalido' using errcode = '22023';
  end if;
  if v_por is null then
    raise exception 'quem_mudou_obrigatorio' using errcode = '22023';
  end if;
  if not exists (select 1 from public.contratos_produzidos c where c.tipo = v_tipo) then
    raise exception 'contrato_inexistente: %', v_tipo using errcode = '22023';
  end if;
  update public.contratos_produzidos
     set ativo = p_ativo, ativo_mudou_em = now(), ativo_mudou_por = v_por
   where tipo = v_tipo and ativo is distinct from p_ativo;   -- repetir nao troca quem mudou
  return p_ativo;
end;
$function$
