CREATE OR REPLACE FUNCTION public.cadastrar_chave_pix_fornecedor(p_fornecedor_id uuid, p_chave_pix text, p_tipo_chave text, p_titular_documento text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa_id uuid;
  v_cnpj text;
  v_titular text := regexp_replace(coalesce(p_titular_documento, ''), '[^0-9]', '', 'g');
  v_tipo text := upper(btrim(coalesce(p_tipo_chave, '')));
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT f.empresa_id, regexp_replace(coalesce(f.cnpj, f.cnpj_cpf, ''), '[^0-9]', '', 'g')
    INTO v_empresa_id, v_cnpj
    FROM public.fornecedores f
   WHERE f.id = p_fornecedor_id
   FOR UPDATE;

  IF NOT FOUND OR NOT public.empresa_acessivel(v_empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'fornecedor_inacessivel' USING ERRCODE = '42501';
  END IF;

  IF v_cnpj = '' THEN
    RAISE EXCEPTION 'fornecedor_sem_cnpj' USING ERRCODE = '22023',
      HINT = 'Cadastre o CNPJ do fornecedor antes da chave PIX.';
  END IF;

  IF v_titular <> v_cnpj THEN
    RAISE EXCEPTION 'titular_diferente_do_fornecedor' USING ERRCODE = '22023',
      DETAIL = 'O titular da chave PIX precisa ser o CNPJ do fornecedor.';
  END IF;

  IF v_tipo NOT IN ('CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP') OR btrim(coalesce(p_chave_pix, '')) = '' THEN
    RAISE EXCEPTION 'chave_pix_invalida' USING ERRCODE = '22023';
  END IF;

  UPDATE public.fornecedor_chaves_pix
     SET status = 'revogada',
         revogada_por = v_uid,
         revogada_em = now(),
         motivo_revogacao = 'troca de chave'
   WHERE fornecedor_id = p_fornecedor_id
     AND status <> 'revogada';

  INSERT INTO public.fornecedor_chaves_pix
    (empresa_id, fornecedor_id, chave_pix, tipo_chave, titular_documento, cadastrada_por)
  VALUES
    (v_empresa_id, p_fornecedor_id, btrim(p_chave_pix), v_tipo, v_titular, v_uid)
  RETURNING id INTO v_id;

  RETURN v_id;
END
$function$
