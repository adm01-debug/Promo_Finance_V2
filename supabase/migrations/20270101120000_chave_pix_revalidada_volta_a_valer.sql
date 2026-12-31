-- Chave PIX bloqueada no Singu e validada de novo depois volta a valer.
--
-- A 20261231223000 (E266) fez o bloqueio valer pela chave, "até a chave ser liberada
-- ou trocada", mas olhava qualquer bloqueio da história: a chave validada de novo
-- entrava e era revogada na mesma chamada, e o pagamento seguia recusado. O teste
-- cadastro_do_singu ("volta a valer") passava antes dela e passou a falhar.
--
-- Agora o bloqueio deixa de valer quando o MESMO cadastro do Singu valida a mesma
-- chave depois dele. Bloqueio feito por outro cadastro continua valendo: a validação
-- de um não libera a chave que outro bloqueou.
--
-- Volta: supabase/volta/20270101120000_chave_pix_revalidada_volta_a_valer.volta.sql
CREATE OR REPLACE FUNCTION private.chave_bloqueada_no_singu(p_chave text, p_tipo text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE(NULLIF(btrim(b.motivo_bloqueio), ''), 'Bloqueada no Singu')
    FROM private.singu_chaves_pix b
   WHERE b.bloqueada_em IS NOT NULL
     AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave)
         = private.chave_pix_comparavel(p_chave, p_tipo)
     AND NOT EXISTS (
       SELECT 1 FROM private.singu_chaves_pix v
        WHERE v.singu_empresa_id = b.singu_empresa_id
          AND v.bloqueada_em IS NULL AND v.validada_em > b.bloqueada_em
          AND private.chave_pix_comparavel(v.chave_pix, v.tipo_chave)
              = private.chave_pix_comparavel(b.chave_pix, b.tipo_chave))
   ORDER BY b.bloqueada_em DESC
   LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION private.aplica_chave_pix_singu(p_singu_empresa_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  k private.singu_chaves_pix%ROWTYPE;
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
            OR (c.singu_chave_pix_id IS NULL AND EXISTS (
                  SELECT 1 FROM private.singu_chaves_pix b
                   WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em IS NOT NULL
                     AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave))));
    -- Chave sem titular: dado incompleto do Singu. Nao entra no vinculo e nao
    -- derruba o lote. Registra e segue.
    IF k.singu_chave_pix_id IS NOT NULL
       AND NOT private.chave_pix_singu_vinculavel(k.titular_documento, k.video_validacao_ref, k.validada_por, k.validada_em) THEN
      RAISE WARNING 'Chave PIX % do Singu incompleta (titular/video/validacao) para o fornecedor %: ficou de fora do vinculo',
        k.singu_chave_pix_id, f.id;
      CONTINUE;
    END IF;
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

  -- E266: o bloqueio vale pela CHAVE. Revoga tambem em fornecedor sem ligacao com o
  -- Singu, que o laco acima nao alcanca.
  FOR f IN SELECT DISTINCT c.fornecedor_id AS id, c.empresa_id
             FROM public.fornecedor_chaves_pix c
            WHERE c.status <> 'revogada'
              AND private.chave_bloqueada_no_singu(c.chave_pix, c.tipo_chave) IS NOT NULL LOOP
    UPDATE public.fornecedor_chaves_pix c
       SET status = 'revogada', revogada_em = now(),
           motivo_revogacao = private.chave_bloqueada_no_singu(c.chave_pix, c.tipo_chave)
     WHERE c.fornecedor_id = f.id AND c.status <> 'revogada'
       AND private.chave_bloqueada_no_singu(c.chave_pix, c.tipo_chave) IS NOT NULL;
  END LOOP;
  RETURN n;
END
$function$;

COMMENT ON FUNCTION private.chave_bloqueada_no_singu(text, text) IS
  'E266: motivo do bloqueio do Singu ainda em vigor para esta chave, ou NULL. Vale pela chave, sem olhar a ligacao do fornecedor com o Singu; cai quando o mesmo cadastro do Singu valida a chave depois do bloqueio.';
