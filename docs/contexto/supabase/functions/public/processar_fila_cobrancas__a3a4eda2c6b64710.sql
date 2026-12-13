CREATE OR REPLACE FUNCTION public.processar_fila_cobrancas(p_limite integer DEFAULT 50)
 RETURNS TABLE(fila_id uuid, canal text, destinatario text, mensagem text, cliente_nome text, etapa text, conta_receber_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_limite INTEGER := GREATEST(COALESCE(p_limite, 0), 0);
BEGIN
  RETURN QUERY
    WITH reservadas AS (
      SELECT f.id,
             f.canal,
             f.destinatario,
             f.cliente_nome,
             f.etapa,
             f.conta_receber_id,
             f.etapa_id
        FROM public.fila_cobrancas f
       WHERE f.status = 'pendente'
         AND (f.scheduled_for IS NULL OR f.scheduled_for <= now())
       ORDER BY f.scheduled_for ASC NULLS FIRST, f.created_at ASC
       LIMIT v_limite
       FOR UPDATE OF f SKIP LOCKED
    )
    SELECT r.id,
           r.canal,
           r.destinatario,
           COALESCE(t.corpo, '')::TEXT AS mensagem,
           r.cliente_nome,
           r.etapa,
           r.conta_receber_id
      FROM reservadas r
      LEFT JOIN public.regua_cobranca_etapas e ON e.id = r.etapa_id
      LEFT JOIN public.templates_cobranca t ON t.id = e.template_id;
END;
$function$
