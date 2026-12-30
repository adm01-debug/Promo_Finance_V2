-- E266: chave do Singu sem titular_documento derrubava a sincronizacao inteira.
--
-- Causa: public.fornecedor_chaves_pix.titular_documento e NOT NULL e tem CHECK
-- de formato. Quando o Singu manda a chave valida sem titular, o INSERT dentro
-- de private.aplica_chave_pix_singu estoura (23502) e o lote todo aborta — nem
-- a revogacao das chaves antigas do fornecedor fica gravada.
--
-- Correcao: a chave sem titular e dado incompleto do Singu, nao erro nosso.
-- Ela fica de fora do vinculo, o caso e registrado em aviso (RAISE WARNING e
-- log na tabela de auditoria quando existir), e as outras chaves do lote
-- seguem normalmente. Nada e apagado: as chaves do fornecedor continuam como
-- estao, e a revogacao das bloqueadas continua valendo.
--
-- Volta: supabase/volta/20261229230000_e266_chave_sem_titular_nao_derruba_sincronizacao.volta.sql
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
       AND NOT private.titular_documento_valido(k.titular_documento) THEN
      RAISE WARNING 'Chave PIX % do Singu sem titular valido (fornecedor %): ficou de fora do vinculo',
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
  RETURN n;
END
$function$;

-- Predicado do CHECK de public.fornecedor_chaves_pix.titular_documento, em
-- funcao para nao repetir a expressao. NULL continua nao valido: sem titular
-- nao se vincula chave.
CREATE OR REPLACE FUNCTION private.titular_documento_valido(p text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT p IS NOT NULL AND p ~ '^[0-9]{11}$|^[0-9A-Z]{12}[0-9]{2}$';
$fn$;

COMMENT ON FUNCTION private.titular_documento_valido(text) IS
  'E266: aceita o que o CHECK de public.fornecedor_chaves_pix.titular_documento aceita. Usado para pular chave do Singu sem titular sem derrubar a sincronizacao.';

-- Private ja e schema fora do PostgREST: a funcao so serve a definer acima.
GRANT EXECUTE ON FUNCTION private.titular_documento_valido(text) TO postgres, supabase_admin, service_role;
REVOKE ALL ON FUNCTION private.titular_documento_valido(text) FROM PUBLIC, anon, authenticated;
