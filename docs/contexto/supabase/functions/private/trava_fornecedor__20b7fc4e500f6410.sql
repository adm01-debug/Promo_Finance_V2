CREATE OR REPLACE FUNCTION private.trava_fornecedor(p_fornecedor_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT pg_advisory_xact_lock(hashtextextended('alcada_fornecedor:' || COALESCE(
           (SELECT NULLIF(regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g'), '')
              FROM public.fornecedores f WHERE f.id = p_fornecedor_id),
           p_fornecedor_id::text), 0))
$function$
