CREATE OR REPLACE FUNCTION private.quorum_aprovacao(p_empresa_id uuid, p_valor numeric)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  WITH escopo AS (
    SELECT cf.aprovadores_obrigatorios AS quorum,
           cf.valor_minimo_aprovacao AS piso,
           (cf.empresa_id = p_empresa_id) AS da_empresa,
           (cf.valor_minimo_aprovacao IS NULL OR cf.valor_minimo_aprovacao <= p_valor) AS cobre
      FROM public.configuracoes_aprovacao cf
     WHERE cf.ativo
       AND (cf.empresa_id IS NULL OR cf.empresa_id = p_empresa_id)
  ),
  usaveis AS (
    SELECT * FROM escopo
     WHERE da_empresa
        OR NOT EXISTS (SELECT 1 FROM escopo WHERE da_empresa)
  )
  SELECT COALESCE(
    (SELECT u.quorum
       FROM usaveis u
      ORDER BY u.cobre DESC,
               CASE WHEN u.cobre THEN u.piso END DESC NULLS LAST,
               CASE WHEN NOT u.cobre THEN u.piso END ASC NULLS LAST
      LIMIT 1),
    1
  )
$function$
