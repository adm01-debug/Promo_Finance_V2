CREATE OR REPLACE FUNCTION private.transferencia_protegida()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status = 'cancelado' AND NEW.status <> 'cancelado' THEN
    RAISE EXCEPTION 'Transferência cancelada não volta: faça outra' USING ERRCODE = '42501';
  END IF;
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Transferência não se exclui: peça o cancelamento' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := COALESCE((SELECT auth.uid()), NEW.user_id);   -- quem fez é quem está logado
    RETURN NEW;
  END IF;
  IF (NEW.status, NEW.valor, NEW.empresa_id, NEW.conta_origem_id, NEW.conta_destino_id, NEW.data_transferencia, NEW.user_id, NEW.cancelado_em, NEW.movimentacao_id)
     IS DISTINCT FROM (OLD.status, OLD.valor, OLD.empresa_id, OLD.conta_origem_id, OLD.conta_destino_id, OLD.data_transferencia, OLD.user_id, OLD.cancelado_em, OLD.movimentacao_id) THEN
    RAISE EXCEPTION 'Transferência feita não muda: peça o cancelamento' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
