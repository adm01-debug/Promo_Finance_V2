CREATE OR REPLACE FUNCTION public.resolver_bloqueio_duplicidade(p_bloqueio_id uuid, p_acao text, p_observacao text DEFAULT NULL::text)
 RETURNS bloqueios_duplicidade
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_obs text := NULLIF(btrim(p_observacao), '');
  v_b public.bloqueios_duplicidade;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '28000';
  END IF;
  IF p_acao IS NULL OR p_acao NOT IN ('liberar', 'confirmar') THEN
    RAISE EXCEPTION 'Ação inválida: use liberar ou confirmar.' USING ERRCODE = '22023';
  END IF;
  IF v_obs IS NOT NULL AND char_length(v_obs) > 500 THEN
    RAISE EXCEPTION 'A observação pode ter no máximo 500 caracteres.' USING ERRCODE = '22023';
  END IF;
  IF p_acao = 'liberar' AND (v_obs IS NULL OR char_length(v_obs) < 10) THEN
    RAISE EXCEPTION 'Para liberar, explique o motivo (mínimo 10 caracteres).' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_b FROM public.bloqueios_duplicidade WHERE id = p_bloqueio_id FOR UPDATE;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_b.empresa_id) THEN
    RAISE EXCEPTION 'Bloqueio não encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF NOT (
    EXISTS (SELECT 1 FROM public.user_empresas ue
            WHERE ue.user_id = v_uid AND ue.empresa_id = v_b.empresa_id AND ue.ativo
              AND ue.role::text IN ('admin', 'financeiro'))
    OR public.has_role(v_uid, 'admin')
  ) THEN
    RAISE EXCEPTION 'Somente administrador ou financeiro pode revisar bloqueios.' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(v_b.status, 'ativo') <> 'ativo' THEN
    RAISE EXCEPTION 'Este bloqueio já foi revisado (situação: %).', v_b.status USING ERRCODE = '22023';
  END IF;
  UPDATE public.bloqueios_duplicidade
     SET status = CASE p_acao WHEN 'liberar' THEN 'liberado' ELSE 'confirmado' END,
         resolvido_por = v_uid,
         resolvido_em = now(),
         observacao_resolucao = v_obs
   WHERE id = p_bloqueio_id
  RETURNING * INTO v_b;
  RETURN v_b;
END;
$function$
