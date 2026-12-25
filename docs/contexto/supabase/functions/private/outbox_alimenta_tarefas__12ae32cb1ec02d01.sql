CREATE OR REPLACE FUNCTION private.outbox_alimenta_tarefas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  BEGIN
    PERFORM public.tarefas_processar_evento(
      NEW.evento_id, NEW.tipo, NEW.origem,
      private.tarefas_contexto_pagamento(NEW.ids, NEW.dados));
  EXCEPTION WHEN others THEN
    INSERT INTO public.evento_publicacao_falha (evento_id, tipo, chave_negocio, origem, motivo)
    VALUES (NEW.evento_id, NEW.tipo, NEW.chave_unica, NEW.origem,
            'tarefa_nao_processada: ' || left(SQLERRM, 500));
    RAISE WARNING 'tarefa_nao_processada: % %: %', NEW.tipo, NEW.evento_id, SQLERRM;
  END;
  RETURN NULL;
END
$function$
