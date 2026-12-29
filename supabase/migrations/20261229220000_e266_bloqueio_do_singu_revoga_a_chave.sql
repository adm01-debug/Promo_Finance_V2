-- ============================================================
-- E266: bloqueio do Singu revoga a chave PIX aqui, mesmo sem vínculo (migration corretiva)
-- ------------------------------------------------------------
-- Causa: em private.aplica_chave_pix_singu, quando o Singu não tem chave válida
--   (k fica NULL, e é NULL justamente quando a chave foi bloqueada), a comparação
--   chave_pix_comparavel(b.chave_pix, b.tipo_chave) = chave_pix_comparavel(c.chave_pix, c.tipo_chave)
--   devolvia NULL. A chave digitada no Finance, ainda sem singu_chave_pix_id, não
--   era revogada e continuava liberando PIX para um fornecedor bloqueado no Singu.
-- Correção: a chave bloqueada é procurada antes do laço (v_chave_bloqueada) e a
--   comparação passa a ser feita contra ela, sempre texto não nulo.
-- Volta: docs/migracao/E266-VOLTA.md.
-- ============================================================

CREATE OR REPLACE FUNCTION private.aplica_chave_pix_singu(p_singu_empresa_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  k private.singu_chaves_pix%ROWTYPE;
  v_chave_bloqueada text;
  v_tipo_bloqueado text;
  f record;
  n integer := 0;
  c_singu constant uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('singu_pix:' || p_singu_empresa_id, 0));
  SELECT * INTO k FROM private.singu_chaves_pix x
   WHERE x.singu_empresa_id = p_singu_empresa_id AND x.validada_em IS NOT NULL
   ORDER BY x.validada_em DESC, x.singu_chave_pix_id LIMIT 1;
  IF k.bloqueada_em IS NOT NULL OR EXISTS (
       SELECT 1 FROM private.singu_chaves_pix b
        WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em >= k.validada_em
          AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(k.chave_pix, k.tipo_chave)) THEN
    k := NULL;
  END IF;
  -- A chave digitada aqui, ainda sem vínculo com o Singu, que é a mesma que ele bloqueou.
  SELECT b.chave_pix, b.tipo_chave
    INTO v_chave_bloqueada, v_tipo_bloqueado
    FROM private.singu_chaves_pix b
   WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em IS NOT NULL
   ORDER BY b.bloqueada_em DESC LIMIT 1;
  FOR f IN SELECT x.id, x.empresa_id FROM public.fornecedores x
            WHERE x.singu_empresa_id = p_singu_empresa_id AND x.empresa_id IS NOT NULL ORDER BY x.id FOR UPDATE LOOP
    UPDATE public.fornecedor_chaves_pix c
       SET status = 'revogada', revogada_em = now(),
           motivo_revogacao = COALESCE((SELECT 'Bloqueada no Singu: ' || COALESCE(b.motivo_bloqueio, 'sem motivo') FROM private.singu_chaves_pix b
                                         WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em IS NOT NULL
                                           AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave)
                                         ORDER BY b.bloqueada_em DESC LIMIT 1),
                                       'Substituída pela chave validada no Singu')
     WHERE c.fornecedor_id = f.id AND c.status <> 'revogada'
       AND ((c.singu_chave_pix_id IS NOT NULL AND c.singu_chave_pix_id IS DISTINCT FROM k.singu_chave_pix_id)
            OR (c.singu_chave_pix_id IS NULL AND k.singu_chave_pix_id IS NOT NULL)
            -- Cadastrada aqui, antes do vínculo, e bloqueada lá: é a mesma chave.
            OR (c.singu_chave_pix_id IS NULL AND v_chave_bloqueada IS NOT NULL
                AND private.chave_pix_comparavel(c.chave_pix, c.tipo_chave)
                    = private.chave_pix_comparavel(v_chave_bloqueada, v_tipo_bloqueado))
            -- sem tipo confiável no registro do bloqueio: a mesma chave, sem o tipo, é a mesma chave.
            OR (c.singu_chave_pix_id IS NULL AND v_chave_bloqueada IS NOT NULL
                AND private.documento_normalizado(c.chave_pix) = private.documento_normalizado(v_chave_bloqueada)));
    IF k.singu_chave_pix_id IS NOT NULL AND NOT EXISTS (
         SELECT 1 FROM public.fornecedor_chaves_pix c
          WHERE c.fornecedor_id = f.id AND c.singu_chave_pix_id = k.singu_chave_pix_id AND c.status <> 'revogada') THEN
      INSERT INTO public.fornecedor_chaves_pix
        (empresa_id, fornecedor_id, chave_pix, tipo_chave, titular_documento, status, cadastrada_por, cadastrada_em,
         video_validacao_ref, validada_por, validada_em, singu_chave_pix_id)
      VALUES (f.empresa_id, f.id, k.chave_pix, k.tipo_chave, k.titular_documento, 'validada', COALESCE(k.cadastrada_por, c_singu),
              COALESCE(k.cadastrada_em, k.validada_em), k.video_validacao_ref, COALESCE(k.validada_por, c_singu), k.validada_em, k.singu_chave_pix_id);
      UPDATE public.pagamento_solicitado_parcelas p
         SET pendencias = array_remove(p.pendencias, 'chave_pix_validada_ausente')
       WHERE p.fornecedor_id = f.id AND 'chave_pix_validada_ausente' = ANY (p.pendencias);
      n := n + 1;
    END IF;
  END LOOP;
  RETURN n;
END
$function$;
