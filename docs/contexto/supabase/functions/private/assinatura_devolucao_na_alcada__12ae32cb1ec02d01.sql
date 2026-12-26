CREATE OR REPLACE FUNCTION private.assinatura_devolucao_na_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_valor numeric;
BEGIN
  SELECT d.valor INTO v_valor
    FROM public.solicitacoes_aprovacao s
    JOIN public.devolucoes_sinal d ON d.conta_pagar_id = s.conta_pagar_id
   WHERE s.id = NEW.solicitacao_id;
  IF FOUND AND NOT private.aprovador_na_alcada(NEW.user_id, v_valor) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = 'Devolução de sinal segue a alçada de pagamento: analista até o limite, acima só o coordenador financeiro.';
  END IF;
  RETURN NEW;
END
$function$
