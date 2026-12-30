-- Desfaz 20261230120000_e266_bloqueio_vale_pela_chave.sql
-- Volta reservar_pix_fornecedor e aplica_chave_pix_singu ao comportamento
-- anterior (bloqueio so no fornecedor ligado ao Singu) e remove o predicado.
BEGIN;

DO $volta$
DECLARE v_corpo text;
BEGIN
  -- reservar_pix_fornecedor: tira o bloco do codigo chave_bloqueada_no_singu
  SELECT prosrc INTO v_corpo FROM pg_proc
   WHERE proname='reservar_pix_fornecedor' AND pronamespace='public'::regnamespace;
  IF v_corpo LIKE '%chave_bloqueada_no_singu%' THEN
    v_corpo := regexp_replace(v_corpo,
      '\s*IF v_chave\.id IS NOT NULL THEN.*?END IF;', '', 'ns');
    EXECUTE format($f$CREATE OR REPLACE FUNCTION public.reservar_pix_fornecedor(
      p_user_id uuid, p_empresa_id uuid, p_conta_pagar_id uuid, p_valor numeric,
      p_chave_idempotencia text, p_telefone_recebedor text, p_mensagem text, p_whatsapp boolean
    ) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public, pg_temp AS $b$%s$b$$f$, v_corpo);
  END IF;

  -- aplica_chave_pix_singu: tira a revogacao por chave
  SELECT prosrc INTO v_corpo FROM pg_proc
   WHERE proname='aplica_chave_pix_singu' AND pronamespace='private'::regnamespace;
  IF v_corpo LIKE '%revoga_chaves_bloqueadas%' OR v_corpo LIKE '%a revogacao vale pela chave%' THEN
    v_corpo := regexp_replace(v_corpo,
      '\s*-- a revogacao vale pela chave.*?END LOOP;', '', 'ns');
    EXECUTE format($f$CREATE OR REPLACE FUNCTION private.aplica_chave_pix_singu(p_singu_empresa_id uuid)
      RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public, private, pg_temp
      AS $b$%s$b$$f$, v_corpo);
  END IF;
END $volta$;

DROP FUNCTION IF EXISTS private.chave_bloqueada_no_singu(text, text);

COMMIT;
