CREATE OR REPLACE FUNCTION public.processar_fila_cobrancas(p_limite integer DEFAULT 50)
 RETURNS TABLE(fila_id uuid, canal text, destinatario text, mensagem text, cliente_nome text, etapa text, conta_receber_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
    UPDATE fila_cobrancas fc
       SET processado_em = now()
     WHERE fc.id IN (
       SELECT f.id
         FROM fila_cobrancas f
        WHERE f.status = 'pendente'
          AND (f.agendado_para IS NULL OR f.agendado_para <= now())
        ORDER BY f.prioridade, f.created_at
        LIMIT p_limite
        FOR UPDATE SKIP LOCKED
     )
    RETURNING fc.id, fc.canal, fc.destinatario, fc.mensagem_renderizada,
              fc.cliente_nome, fc.etapa, fc.conta_receber_id;
END;
$function$
