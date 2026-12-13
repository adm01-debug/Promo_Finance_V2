CREATE OR REPLACE FUNCTION public.validar_chave_pix_fornecedor(p_chave_id uuid, p_video_validacao_ref text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa_id uuid;
  v_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT c.empresa_id, c.status
    INTO v_empresa_id, v_status
    FROM public.fornecedor_chaves_pix c
   WHERE c.id = p_chave_id
   FOR UPDATE;

  IF NOT FOUND OR NOT public.empresa_acessivel(v_empresa_id) THEN
    RAISE EXCEPTION 'chave_inacessivel' USING ERRCODE = '42501';
  END IF;

  -- Quem valida precisa ocupar um papel de alçada do financeiro.
  IF NOT EXISTS (
    SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = v_uid AND p.ativo
  ) THEN
    RAISE EXCEPTION 'sem_papel_para_validar' USING ERRCODE = '42501';
  END IF;

  IF v_status <> 'pendente' THEN
    RAISE EXCEPTION 'chave_nao_pendente' USING ERRCODE = '22023';
  END IF;

  IF length(btrim(coalesce(p_video_validacao_ref, ''))) < 8 THEN
    RAISE EXCEPTION 'video_validacao_obrigatorio' USING ERRCODE = '22023',
      HINT = 'Informe o link ou o arquivo da videochamada gravada com o fornecedor.';
  END IF;

  UPDATE public.fornecedor_chaves_pix
     SET status = 'validada',
         video_validacao_ref = btrim(p_video_validacao_ref),
         validada_por = v_uid,
         validada_em = now()
   WHERE id = p_chave_id;
END
$function$
