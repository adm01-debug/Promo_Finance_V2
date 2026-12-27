CREATE OR REPLACE FUNCTION private.descreve_conta_pagar(p_conta_pagar_id uuid, p_empresa_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE((
  SELECT format('Já existe a conta "%s"%s, de R$ %s, com vencimento em %s (%s).',
           c.descricao,
           CASE WHEN COALESCE(c.numero_documento, '') <> '' THEN ', documento ' || c.numero_documento ELSE '' END,
           translate(to_char(c.valor, 'FM999,999,999,990.00'), ',.', '.,'),
           to_char(c.data_vencimento, 'DD/MM/YYYY'),
           CASE WHEN c.deleted_at IS NOT NULL THEN 'na lixeira' ELSE c.status END)
    FROM public.contas_pagar c
   WHERE c.id = p_conta_pagar_id
     AND c.empresa_id = p_empresa_id
     AND (auth.uid() IS NULL OR public.empresa_acessivel(c.empresa_id))
  ), 'Já existe uma conta com estes dados.')
$function$
