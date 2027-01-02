CREATE OR REPLACE FUNCTION public.acesso_ligar_login(p_colaborador uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s record;
begin
  perform 1 from public.acesso_usuario where colaborador_id = p_colaborador for update;
  select * into s from public.acesso_login_situacao(p_colaborador);
  if s.motivo <> 'pode_ligar' then
    return s.motivo;
  end if;
  perform public.acesso_login_gravar(p_colaborador, s.conta, 'Departamento Pessoal', 'e-mail da empresa igual ao do login', 'automatico');
  return 'ligado';
end;
$function$
