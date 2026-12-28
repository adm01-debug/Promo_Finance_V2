CREATE OR REPLACE FUNCTION public.definir_exigencia_fornecedor(p_tipo text, p_ligado boolean, p_categoria_id uuid DEFAULT NULL::uuid, p_motivo text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'Só o administrador muda esta regra' USING ERRCODE = '42501';
  END IF;
  IF p_ligado IS NULL OR p_tipo IS NULL OR p_tipo NOT IN ('isencao', 'bloqueio')
     OR (p_tipo = 'isencao') <> (p_categoria_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Informe a categoria para a isenção, e nenhuma para o bloqueio' USING ERRCODE = '22023';
  END IF;
  IF p_categoria_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.categorias c
        WHERE c.id = p_categoria_id AND c.tipo = 'despesa' AND public.empresa_acessivel(c.empresa_id)) THEN
    RAISE EXCEPTION 'Categoria de despesa não encontrada' USING ERRCODE = 'P0002';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('exigencia_fornecedor', 0));
  IF private.exigencia_fornecedor_ligada(p_tipo, p_categoria_id) = p_ligado THEN
    RETURN false;   -- já estava assim: não cria linha de mudança
  END IF;
  INSERT INTO public.exigencia_fornecedor_registro (tipo, categoria_id, ligado, motivo, alterado_por)
  VALUES (p_tipo, p_categoria_id, p_ligado, NULLIF(btrim(p_motivo), ''), v_uid);
  RETURN true;
END
$function$
