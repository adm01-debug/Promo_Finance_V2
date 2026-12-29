CREATE OR REPLACE FUNCTION private.chaves_do_recebedor(p_fornecedor_id uuid, p_nome text, p_documento text, p_categoria_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH digitadas AS (
    SELECT v.chave
      FROM (VALUES (private.chave_documento(p_documento)),
                   ('nome:' || private.nome_normalizado(p_nome))) v(chave)
     WHERE v.chave IS NOT NULL
  ),
  cadastros AS (
    SELECT p_fornecedor_id AS id WHERE p_fornecedor_id IS NOT NULL
    UNION
    SELECT c.fornecedor_id FROM digitadas d JOIN private.fornecedor_chaves c ON c.chave = d.chave
  ),
  k AS (
    SELECT chave FROM digitadas
    UNION
    SELECT 'forn:' || x.id FROM cadastros x
    UNION
    SELECT c.chave FROM cadastros x JOIN private.fornecedor_chaves c ON c.fornecedor_id = x.id
    UNION   -- outro CNPJ da mesma empresa
    SELECT 'raiz:' || left(d.doc, 8) FROM (
      SELECT upper(regexp_replace(COALESCE(p_documento, ''), '[^0-9A-Za-z]', '', 'g')) AS doc
      UNION ALL
      SELECT upper(regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '[^0-9A-Za-z]', '', 'g'))
        FROM cadastros x JOIN public.fornecedores f ON f.id = x.id) d
     WHERE length(d.doc) = 14
    UNION   -- outro cadastro com a mesma chave PIX; a revogada continua dizendo quem recebia por ela
    SELECT 'pix:' || private.normalizar_chave_pix(c.chave_pix, c.tipo_chave)
      FROM cadastros x JOIN public.fornecedor_chaves_pix c ON c.fornecedor_id = x.id
    UNION
    SELECT 'tarifa-bancaria' WHERE private.categoria_sem_aprovacao(p_categoria_id)
  )
  SELECT COALESCE(
    (SELECT array_agg(chave ORDER BY chave) FROM k),
    ARRAY[CASE WHEN p_categoria_id IS NOT NULL AND private.exigencia_fornecedor_ligada('isencao', p_categoria_id)
               THEN 'categoria:' || p_categoria_id ELSE 'sem-identificacao' END])
$function$
