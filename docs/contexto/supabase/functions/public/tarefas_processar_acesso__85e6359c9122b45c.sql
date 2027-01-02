CREATE OR REPLACE FUNCTION public.tarefas_processar_acesso(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb, p_remetente text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_resultado jsonb;
begin
  if p_tipo is null or p_tipo not in ('acesso.provisionar', 'acesso.revogar') then
    raise exception 'tipo_nao_e_de_acesso: %', p_tipo using errcode = '22023';
  end if;
  if p_remetente is distinct from 'dp' then
    raise exception 'acesso_so_pelo_dp' using errcode = '42501';
  end if;
  perform set_config('promo_tarefas.remetente', 'dp', true);
  v_resultado := public.tarefas_processar_evento(p_evento_id, p_tipo, p_origem, p_dados);
  perform set_config('promo_tarefas.remetente', '', true);
  return v_resultado;
end;
$function$
