CREATE OR REPLACE FUNCTION public.buscar_fornecedor_do_singu(p_empresa_id uuid, p_termo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_nome text := private.nome_normalizado(p_termo);
  v_documento text := private.documento_normalizado(p_termo);
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro']::public.app_role[])
     OR NOT public.empresa_acessivel(p_empresa_id) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'recebido', EXISTS (SELECT 1 FROM public.espelho_empresas e
                         WHERE e.source = 'singu.companies' AND e.papel = 'fornecedor'),
    'itens', COALESCE((
      SELECT jsonb_agg(to_jsonb(i) ORDER BY i.nome)
        FROM (SELECT * FROM (
                SELECT DISTINCT ON (e.source_id) e.source_id AS singu_empresa_id, e.nome, e.cnpj_cpf AS documento,
                       e.cidade, e.estado
                  FROM public.espelho_empresas e
                 WHERE e.source = 'singu.companies' AND e.papel = 'fornecedor' AND e.ativo
                   AND ((length(v_nome) >= 2 AND private.nome_normalizado(e.nome) LIKE '%' || v_nome || '%')
                        OR (length(v_documento) >= 4 AND v_documento ~ '^[0-9]'
                            AND private.documento_normalizado(e.cnpj_cpf) LIKE v_documento || '%'))
                 ORDER BY e.source_id, e.synced_at DESC) d
               ORDER BY d.nome LIMIT 20) i), '[]'::jsonb));
END
$function$
