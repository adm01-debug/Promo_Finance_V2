-- =====================================================================
-- DESFAZER — devolve o texto que o banco tinha antes de 20270101190000 (E708).
--
-- Devolve:
--   * `private.solicitacao_registro_da_alcada()`, o corpo de antes: sem a checagem de
--     troca do `solicitado_por` e sem a trava do `aprovado_por` fora da RPC. (O corpo
--     antigo não tinha a trava do `aprovado_por`; quem tem é o de depois.)
--   * os grants de escrita em `aprovacao_assinaturas` e em `auditoria_financeira` como
--     estavam: o cliente logado e a chave de serviço podiam escrever.
-- Apaga:
--   * o gatilho `trg_assinatura_so_pela_aprovacao` e a função dele.
-- Não apaga linha nenhuma de dado: o que a trilha gravou fica.
-- Rode com: psql -v ON_ERROR_STOP=1 -f <este arquivo>   (o arquivo já tem BEGIN/COMMIT)
-- =====================================================================
BEGIN;

DROP TRIGGER IF EXISTS trg_assinatura_so_pela_aprovacao ON public.aprovacao_assinaturas;
DROP FUNCTION IF EXISTS private.assinatura_so_pela_aprovacao();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.aprovacao_assinaturas TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.auditoria_financeira TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.solicitacao_registro_da_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF NOT private.sessao_da_api() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- O pedido nasce em aberto, agora e em nome de quem está logado.
    IF v_uid IS NOT NULL THEN
      NEW.user_id := v_uid;
      NEW.solicitado_por := v_uid;
    END IF;
    NEW.status := 'pendente';
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
    NEW.solicitado_em := clock_timestamp();
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.solicitado_por IS DISTINCT FROM OLD.solicitado_por
     OR NEW.conta_pagar_id IS DISTINCT FROM OLD.conta_pagar_id
     OR NEW.solicitado_em IS DISTINCT FROM OLD.solicitado_em THEN
    RAISE EXCEPTION 'Quem pediu, quando pediu e a conta do pedido não mudam' USING ERRCODE = '42501';
  END IF;
  -- "Aprovado" só sai da função de aprovar, que confere a alçada e conta as assinaturas; e pedido
  -- encerrado não volta a ficar em aberto. Recusar e cancelar o pedido continuam livres.
  IF NEW.conta_pagar_id IS NOT NULL AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('rejeitado', 'cancelado')
     AND current_setting('app.aprovacao_rpc', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'O pagamento é aprovado pela tela de aprovações' USING ERRCODE = '42501';
  END IF;
  IF NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em AND NEW.aprovado_em IS NOT NULL THEN
    NEW.aprovado_em := now();
  END IF;
  RETURN NEW;
END
$function$;

COMMIT;
