CREATE OR REPLACE FUNCTION private.assinatura_grava_valor_visto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Sempre do banco: o que vier de quem insere é ignorado.
  NEW.valor_assinado := NULL;
  NEW.fornecedor_assinado := NULL;
  SELECT c.valor, c.fornecedor_id INTO NEW.valor_assinado, NEW.fornecedor_assinado
    FROM public.solicitacoes_aprovacao s
    JOIN public.contas_pagar c ON c.id = s.conta_pagar_id
   WHERE s.id = NEW.solicitacao_id;
  -- Em que condição a pessoa assinou, quando, e quem estava ausente. Também só do banco.
  NEW.assinado_em := clock_timestamp();
  NEW.como := NULL;
  NEW.titular_ausente := NULL;
  SELECT CASE WHEN private.aprovador_na_alcada(NEW.user_id, private.valor_para_alcada(s.conta_pagar_id, NEW.valor_assinado)) THEN 'titular'
              WHEN private.substituto_vale(NEW.user_id, s.conta_pagar_id) THEN 'substituto' END
    INTO NEW.como FROM public.solicitacoes_aprovacao s WHERE s.id = NEW.solicitacao_id AND s.conta_pagar_id IS NOT NULL;
  IF NEW.como = 'substituto' THEN
    SELECT private.titulares_fora(s.conta_pagar_id) INTO NEW.titular_ausente
      FROM public.solicitacoes_aprovacao s WHERE s.id = NEW.solicitacao_id;
  END IF;
  RETURN NEW;
END
$function$
