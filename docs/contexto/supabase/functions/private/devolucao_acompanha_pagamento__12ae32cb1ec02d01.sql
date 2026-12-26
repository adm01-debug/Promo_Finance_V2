CREATE OR REPLACE FUNCTION private.devolucao_acompanha_pagamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_devolucao uuid;
BEGIN
  IF NEW.status = 'pago' THEN
    UPDATE public.devolucoes_sinal SET status = 'devolvida', devolvida_em = now()
     WHERE conta_pagar_id = NEW.id AND status = 'pendente'
    RETURNING id INTO v_devolucao;
  ELSE
    UPDATE public.devolucoes_sinal SET status = 'pendente', devolvida_em = NULL
     WHERE conta_pagar_id = NEW.id AND status = 'devolvida'
    RETURNING id INTO v_devolucao;
  END IF;
  IF v_devolucao IS NOT NULL THEN
    INSERT INTO public.devolucoes_sinal_historico (devolucao_id, acao, usuario_id)
    VALUES (v_devolucao, CASE WHEN NEW.status = 'pago' THEN 'devolvida' ELSE 'pagamento_desfeito' END, auth.uid());
  END IF;
  RETURN NULL;
END
$function$
