CREATE OR REPLACE FUNCTION private.assunto_do_aviso(p_ids jsonb, p_dados jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT concat_ws('|', private.oc_do_evento(p_ids, p_dados),
                   COALESCE(p_dados ->> 'ocorrencia_id', p_dados ->> 'estoki_triagem_id', p_ids ->> 'estoki_recebimento_id', p_dados ->> 'estoki_recebimento_id'))
$function$
