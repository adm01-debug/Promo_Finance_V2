CREATE OR REPLACE FUNCTION private.gatilho_do_evento(p_tipo text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT CASE p_tipo
    WHEN 'triagem.aprovada'        THEN 'triagem_aprovada'
    WHEN 'triagem.ok'              THEN 'triagem_aprovada'
    WHEN 'recebimento.conferido'   THEN 'recebimento_conferido'
    WHEN 'coleta.liberada'         THEN 'coleta_liberada'
    -- evento 18 do kit 0.19.13 (dono: Supply). Mesmo gatilho do nome antigo.
    WHEN 'compra.coleta_autorizada' THEN 'coleta_liberada'
  END
$function$
