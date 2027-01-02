CREATE OR REPLACE FUNCTION public.eventos_receber_identificado(p_remetente text, p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_novo boolean;
begin
  perform set_config('promo_eventos.remetente', coalesce(p_remetente, ''), true);
  v_novo := public.eventos_receber(p_evento_id, p_tipo, p_origem, p_ocorrido_em, p_ids, p_dados);
  perform set_config('promo_eventos.remetente', '', true);
  return v_novo;
end;
$function$
