CREATE OR REPLACE FUNCTION private.singu_chave_pix(p_evento_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  e public.evento_inbox%ROWTYPE;
  v_chave uuid;
  v_empresa uuid;
  v_bloqueio boolean;
  v_titular text;
BEGIN
  SELECT * INTO e FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  v_chave := private.uuid_ou_nulo(e.ids ->> 'singu_chave_pix_id');
  v_empresa := private.uuid_ou_nulo(e.ids ->> 'singu_fornecedor_id');
  v_bloqueio := e.tipo = 'fornecedor.chave_pix.bloqueada';
  v_titular := private.documento_normalizado(e.dados ->> 'titular_documento');
  IF v_chave IS NULL OR v_empresa IS NULL OR NULLIF(btrim(e.dados ->> 'chave_pix'), '') IS NULL
     OR COALESCE(e.dados ->> 'tipo_chave', '') NOT IN ('CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP') THEN
    RAISE EXCEPTION '% incompleto: fornecedor, chave ou tipo', e.tipo;
  END IF;
  IF NOT v_bloqueio AND (COALESCE(v_titular, '') !~ '^[0-9]{11}$|^[0-9A-Z]{12}[0-9]{2}$' OR NULLIF(btrim(e.dados ->> 'video_validacao_ref'), '') IS NULL
                         OR NULLIF(e.dados ->> 'validada_em', '') IS NULL OR e.dados ->> 'status' <> 'validada') THEN
    RAISE EXCEPTION 'fornecedor.chave_pix.validada sem titular, gravação ou data da validação';
  END IF;
  INSERT INTO private.singu_chaves_pix AS s
    (singu_chave_pix_id, singu_empresa_id, tipo_chave, chave_pix, titular_documento, video_validacao_ref,
     cadastrada_por, cadastrada_em, validada_por, validada_em, bloqueada_em, motivo_bloqueio)
  VALUES (v_chave, v_empresa, e.dados ->> 'tipo_chave', btrim(e.dados ->> 'chave_pix'), v_titular,
          NULLIF(btrim(e.dados ->> 'video_validacao_ref'), ''), private.uuid_ou_nulo(e.dados ->> 'cadastrada_por'),
          NULLIF(e.dados ->> 'cadastrada_em', '')::timestamptz, private.uuid_ou_nulo(e.dados ->> 'validada_por'),
          CASE WHEN NOT v_bloqueio THEN (e.dados ->> 'validada_em')::timestamptz END,
          CASE WHEN v_bloqueio THEN COALESCE(NULLIF(e.dados ->> 'bloqueada_em', '')::timestamptz, now()) END,
          CASE WHEN v_bloqueio THEN NULLIF(btrim(e.dados ->> 'motivo_bloqueio'), '') END)
  -- Bloqueio é final: a validação que chega depois não o desfaz.
  ON CONFLICT (singu_chave_pix_id) DO UPDATE SET
    validada_por = COALESCE(s.validada_por, excluded.validada_por), validada_em = COALESCE(s.validada_em, excluded.validada_em),
    titular_documento = COALESCE(s.titular_documento, excluded.titular_documento),
    video_validacao_ref = COALESCE(s.video_validacao_ref, excluded.video_validacao_ref),
    bloqueada_em = COALESCE(s.bloqueada_em, excluded.bloqueada_em), motivo_bloqueio = COALESCE(s.motivo_bloqueio, excluded.motivo_bloqueio),
    atualizada_em = now();
  RETURN jsonb_build_object('bloqueada', v_bloqueio, 'aplicada_em', private.aplica_chave_pix_singu(v_empresa));
END
$function$
