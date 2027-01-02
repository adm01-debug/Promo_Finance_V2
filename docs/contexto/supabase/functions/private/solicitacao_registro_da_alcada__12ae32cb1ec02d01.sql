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
     OR NEW.solicitado_em IS DISTINCT FROM OLD.solicitado_em
     OR NEW.conta_pagar_id IS DISTINCT FROM OLD.conta_pagar_id THEN
    RAISE EXCEPTION 'Quem pediu, quando pediu e a conta do pedido não mudam' USING ERRCODE = '42501',
      HINT = 'O pedido guarda quem pediu e desde quando. Trocar a conta do pedido é recusado.';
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
  -- Ninguém troca quem aprovou pela mão: quem aprovou é quem assinou.
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND current_setting('app.aprovacao_rpc', true) IS DISTINCT FROM 'on'
     AND v_uid IS NOT NULL THEN
    RAISE EXCEPTION 'O pagamento é aprovado pela tela de aprovações' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
