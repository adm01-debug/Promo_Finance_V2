CREATE OR REPLACE FUNCTION public.eventos_receber_historico(p_remetente text, p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_novo boolean;
begin
  if p_tipo like 'acesso.%' then
    raise exception 'acesso_nao_vai_como_historico' using errcode = '22023';
  end if;
  if p_ocorrido_em is null then
    raise exception 'historico_sem_data' using errcode = '22023';   -- sem a data original, passaria por atual
  end if;
  perform set_config('promo_eventos.historico', 'sim', true);
  v_novo := public.eventos_receber_identificado(p_remetente, p_evento_id, p_tipo, p_origem, p_ocorrido_em, p_ids, p_dados);
  perform set_config('promo_eventos.historico', '', true);
  return v_novo;
end;
$function$
