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
  RETURN NEW;
END
$function$
