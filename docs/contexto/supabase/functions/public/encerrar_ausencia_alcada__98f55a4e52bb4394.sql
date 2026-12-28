CREATE OR REPLACE FUNCTION public.encerrar_ausencia_alcada(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  UPDATE public.ausencias_alcada a SET encerrada_em = now(), encerrada_por = v_uid
   WHERE a.id = p_id AND a.encerrada_em IS NULL
     AND (a.user_id = v_uid OR EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
                                        WHERE p.user_id = v_uid AND p.ativo AND p.papel IN ('diretora_financeira', 'socio')));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ausência não encontrada' USING ERRCODE = '42501';
  END IF;
END
$function$
