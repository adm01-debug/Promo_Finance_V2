-- E266, pendencia 1 do Sentinela: fornecedor SEM ligacao com o Singu pagava numa chave
-- que o Singu ja tinha bloqueado.
--
-- Causa: o bloqueio do Singu so era aplicado dentro de private.aplica_chave_pix_singu,
-- que percorre public.fornecedores x WHERE x.singu_empresa_id = p_singu_empresa_id.
-- Quem foi cadastrado aqui na mao, sem singu_empresa_id, nunca entrava nesse laco:
-- a chave dele nunca era revogada e o PIX saia mesmo com a chave bloqueada no Singu.
--
-- Decisao do dono: o bloqueio vale pela CHAVE. Se o Singu bloqueou aquela chave,
-- nenhum pagamento sai para ela, tenha o fornecedor ligacao com o Singu ou nao,
-- com o motivo na tela.
--
-- O que muda:
--   * private.chave_bloqueada_no_singu(p_chave, p_tipo) -> texto com o motivo, ou NULL.
--     Casa pela chave comparavel, ignorando o singu_empresa_id de proposito.
--   * public.reservar_pix_fornecedor passa a recusar antes das outras checagens, com
--     o codigo 'chave_bloqueada_no_singu' e o motivo na mensagem.
--   * A revogacao de chaves do Singu ganha um laco por CHAVE bloqueada, para que a
--     chave de fornecedor sem ligacao tambem fique revogada e o motivo gravado.
--     Sem ele a recusa acima impediria o pagamento, mas o cartao do fornecedor
--     continuaria mostrando a chave como valida -- dois lugares dizendo coisas
--     diferentes sobre a mesma chave.
--
-- Volta: supabase/volta/20261230120000_e266_bloqueio_vale_pela_chave.volta.sql
CREATE OR REPLACE FUNCTION private.chave_bloqueada_no_singu(p_chave text, p_tipo text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE(NULLIF(btrim(b.motivo_bloqueio), ''), 'Bloqueada no Singu')
    FROM private.singu_chaves_pix b
   WHERE b.bloqueada_em IS NOT NULL
     AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave)
         = private.chave_pix_comparavel(p_chave, p_tipo)
   ORDER BY b.bloqueada_em DESC
   LIMIT 1
$function$;

COMMENT ON FUNCTION private.chave_bloqueada_no_singu(text, text) IS
  'E266: motivo do bloqueio do Singu para esta chave, ou NULL. Vale pela chave, sem olhar a ligacao do fornecedor com o Singu.';

GRANT EXECUTE ON FUNCTION private.chave_bloqueada_no_singu(text, text) TO postgres, supabase_admin, service_role;
REVOKE ALL ON FUNCTION private.chave_bloqueada_no_singu(text, text) FROM PUBLIC, anon, authenticated;

-- Recusa do pagamento: um IF so, antes da checagem de status, para o motivo aparecer na tela.
DO $bloco$
DECLARE
  v_def text;
  v_novo text;
  v_ancora constant text := '  IF v_chave.status <> ''validada'' THEN';
  v_bloco constant text := $if$
  -- E266: o bloqueio do Singu vale pela CHAVE, nao pela ligacao do fornecedor com o Singu.
  DECLARE
    v_bloqueio text := private.chave_bloqueada_no_singu(v_chave.chave_pix, v_chave.tipo_chave);
  BEGIN
    IF v_bloqueio IS NOT NULL THEN
      RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_bloqueada_no_singu',
        'mensagem', format('A chave PIX %s está bloqueada no Singu: %s. Nenhum pagamento sai para ela até a chave ser liberada ou trocada.',
          v_chave.chave_pix, v_bloqueio));
    END IF;
  END;
$if$;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'reservar_pix_fornecedor'
     AND pg_get_function_identity_arguments(p.oid) =
         'p_user_id uuid, p_empresa_id uuid, p_conta_pagar_id uuid, p_valor numeric, p_idempotency_key text, p_chave_informada text, p_descricao text, p_confirmar_duplicado boolean';
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'public.reservar_pix_fornecedor nao existe com a assinatura esperada - base divergente, abortando';
  END IF;
  IF v_def LIKE '%chave_bloqueada_no_singu%' THEN
    RETURN;   -- ja aplicada: reaplicar e no-op
  END IF;
  IF position(v_ancora IN v_def) = 0 THEN
    RAISE EXCEPTION 'ancora da checagem de status nao encontrada em reservar_pix_fornecedor - abortando para nao sobrescrever';
  END IF;
  v_novo := replace(v_def, v_ancora, v_bloco || v_ancora);
  EXECUTE v_novo;
END
$bloco$;

-- Revogacao por CHAVE: o laco de aplica_chave_pix_singu so passa por fornecedor
-- ligado ao Singu. Aqui a mesma revogacao roda para qualquer fornecedor, casando
-- pela chave comparavel.
DO $bloco2$
DECLARE
  v_def text;
  v_novo text;
  v_ancora constant text := '  RETURN n;';
  v_trecho constant text := $rev$
  -- E266: o bloqueio vale pela CHAVE. Revoga tambem em fornecedor sem ligacao com o
  -- Singu, que o laco acima nao alcanca.
  FOR f IN SELECT DISTINCT c.fornecedor_id AS id, c.empresa_id
             FROM public.fornecedor_chaves_pix c
            WHERE c.status <> 'revogada'
              AND EXISTS (SELECT 1 FROM private.singu_chaves_pix b
                           WHERE b.bloqueada_em IS NOT NULL
                             AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave)
                                 = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave)) LOOP
    UPDATE public.fornecedor_chaves_pix c
       SET status = 'revogada', revogada_em = now(),
           motivo_revogacao = private.chave_bloqueada_no_singu(c.chave_pix, c.tipo_chave)
     WHERE c.fornecedor_id = f.id AND c.status <> 'revogada'
       AND EXISTS (SELECT 1 FROM private.singu_chaves_pix b
                    WHERE b.bloqueada_em IS NOT NULL
                      AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave)
                          = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave));
  END LOOP;
$rev$;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'private' AND p.proname = 'aplica_chave_pix_singu'
     AND pg_get_function_identity_arguments(p.oid) = 'p_singu_empresa_id uuid';
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'private.aplica_chave_pix_singu(uuid) nao existe - base divergente, abortando';
  END IF;
  IF v_def LIKE '%chave_bloqueada_no_singu(c.chave_pix%' THEN
    RETURN;
  END IF;
  IF position(v_ancora IN v_def) = 0 THEN
    RAISE EXCEPTION 'ancora do RETURN n nao encontrada em aplica_chave_pix_singu - abortando';
  END IF;
  -- f e record declarado como x.id, x.empresa_id: o laco acima mantem esse formato.
  v_novo := replace(v_def, v_ancora, v_trecho || v_ancora);
  EXECUTE v_novo;
END
$bloco2$;
