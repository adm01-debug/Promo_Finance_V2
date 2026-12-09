CREATE OR REPLACE FUNCTION public.eventos_destino_salvar(p_nome text, p_url text, p_tipos text[], p_segredo_env text, p_ativo boolean DEFAULT true, p_max_tentativas integer DEFAULT 8)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_tipo text;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  IF p_nome IS NULL OR btrim(p_nome) = '' THEN
    RAISE EXCEPTION 'barramento: destino sem nome' USING ERRCODE = '22023';
  END IF;
  IF p_url IS NULL OR NOT (
       p_url ~ '^https://'
       OR p_url ~ '^http://localhost(:[0-9]+)?(/|$)'
       OR p_url ~ '^http://127\.0\.0\.1(:[0-9]+)?(/|$)'
     ) THEN
    RAISE EXCEPTION 'barramento: a URL do destino precisa ser https (http só em localhost): %',
      COALESCE(p_url, '(vazia)') USING ERRCODE = '22023';
  END IF;
  IF p_tipos IS NULL OR cardinality(p_tipos) = 0 THEN
    RAISE EXCEPTION 'barramento: destino sem nenhum tipo assinado (use ''*'' para todos)'
      USING ERRCODE = '22023';
  END IF;
  FOREACH v_tipo IN ARRAY p_tipos LOOP
    IF v_tipo <> '*' AND v_tipo !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$' THEN
      RAISE EXCEPTION 'barramento: tipo de evento inválido (%); use dominio.fato ou ''*''', v_tipo
        USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF p_segredo_env IS NULL OR p_segredo_env !~ '^PROMO_EVENTOS_[A-Z0-9_]+$' THEN
    RAISE EXCEPTION 'barramento: segredo_env precisa ser o NOME de uma variável PROMO_EVENTOS_*: %',
      COALESCE(p_segredo_env, '(vazio)') USING ERRCODE = '22023';
  END IF;
  IF COALESCE(p_max_tentativas, 8) NOT BETWEEN 1 AND 20 THEN
    RAISE EXCEPTION 'barramento: max_tentativas fora de 1..20 (%)', p_max_tentativas
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, ativo, max_tentativas)
  VALUES (btrim(p_nome), p_url, p_tipos, p_segredo_env,
          COALESCE(p_ativo, true), COALESCE(p_max_tentativas, 8))
  ON CONFLICT (nome) DO UPDATE
    SET url = EXCLUDED.url,
        tipos = EXCLUDED.tipos,
        segredo_env = EXCLUDED.segredo_env,
        ativo = EXCLUDED.ativo,
        max_tentativas = EXCLUDED.max_tentativas;
  RETURN btrim(p_nome);
END
$function$
