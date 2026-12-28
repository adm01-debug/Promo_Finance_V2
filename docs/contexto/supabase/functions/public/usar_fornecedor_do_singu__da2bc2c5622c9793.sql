CREATE OR REPLACE FUNCTION public.usar_fornecedor_do_singu(p_empresa_id uuid, p_singu_empresa_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  e public.espelho_empresas%ROWTYPE;
  v_documento text;
  v_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[])
     OR NOT public.empresa_acessivel(p_empresa_id) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO e FROM public.espelho_empresas x
   WHERE x.source = 'singu.companies' AND x.source_id = p_singu_empresa_id AND x.papel = 'fornecedor' AND x.ativo
   ORDER BY x.synced_at DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fornecedor não encontrado na lista do Singu' USING ERRCODE = 'P0002';
  END IF;
  v_documento := private.documento_normalizado(e.cnpj_cpf);
  PERFORM pg_advisory_xact_lock(hashtextextended('fornecedor_singu:' || p_empresa_id, 0));

  -- O mesmo fornecedor, pelo vínculo ou pelo CNPJ. O que está na lixeira volta a valer, com o
  -- histórico dele, em vez de nascer outro.
  SELECT f.id INTO v_id FROM public.fornecedores f
   WHERE f.empresa_id = p_empresa_id
     AND (f.singu_empresa_id = p_singu_empresa_id
          OR private.chave_documento(COALESCE(f.cnpj, f.cnpj_cpf)) = private.chave_documento(e.cnpj_cpf))
   ORDER BY (f.deleted_at IS NULL) DESC, (f.singu_empresa_id = p_singu_empresa_id) DESC NULLS LAST, f.created_at
   LIMIT 1;
  IF v_id IS NOT NULL THEN
    UPDATE public.fornecedores f
       SET deleted_at = NULL,
           ativo = CASE WHEN f.deleted_at IS NULL THEN f.ativo ELSE true END,
           singu_empresa_id = COALESCE(f.singu_empresa_id, p_singu_empresa_id)
     WHERE f.id = v_id AND (f.deleted_at IS NOT NULL OR f.singu_empresa_id IS NULL);
    RETURN v_id;
  END IF;

  INSERT INTO public.fornecedores (empresa_id, user_id, razao_social, cnpj, email, telefone, cidade, estado, singu_empresa_id)
  VALUES (p_empresa_id, v_uid, e.nome, v_documento, e.email, e.telefone, e.cidade, e.estado, p_singu_empresa_id)
  RETURNING id INTO v_id;
  RETURN v_id;
END
$function$
