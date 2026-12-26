CREATE OR REPLACE FUNCTION private.analises_credito_grava_historico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status IN ('aprovado', 'reprovado') THEN
    INSERT INTO public.analises_credito_historico
      (analise_id, acao, sinal_percentual, modo_fiscal, motivo_recusa, motivo, usuario_id)
    VALUES (NEW.id, NEW.status, NEW.sinal_percentual, NEW.modo_fiscal, NEW.motivo_recusa,
            NEW.parecer, NEW.decidido_por);
  ELSIF OLD.status IN ('aprovado', 'reprovado') THEN
    INSERT INTO public.analises_credito_historico
      (analise_id, acao, modo_fiscal_anterior, usuario_id)
    VALUES (NEW.id, 'reaberto', OLD.modo_fiscal, OLD.decidido_por);
  END IF;
  RETURN NULL;
END
$function$
