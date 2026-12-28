CREATE OR REPLACE FUNCTION private.situacao_do_cadastro(p_conta_pagar_id uuid, p_fornecedor_id uuid, p_categoria_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN p_fornecedor_id IS NOT NULL
      OR EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.conta_pagar_id = p_conta_pagar_id) THEN 'ok'
    WHEN private.categoria_dispensada(p_categoria_id) THEN 'isento'
    WHEN private.exigencia_fornecedor_ligada('bloqueio') THEN 'bloquear'
    ELSE 'avisar'
  END
$function$
