CREATE OR REPLACE FUNCTION private.assinatura_so_pela_aprovacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_setting('app.aprovacao_rpc', true) IS NOT DISTINCT FROM 'on' THEN
      RETURN NEW;
    END IF;
    -- A assinatura que já existia é a registrada pela aprovação; a mesma pessoa não assina duas vezes.
    IF EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a
                WHERE a.solicitacao_id = NEW.solicitacao_id AND a.user_id = NEW.user_id) THEN
      RETURN NULL;
    END IF;
    RAISE EXCEPTION 'A assinatura sai da tela de aprovações' USING ERRCODE = '42501',
      HINT = 'Aprove o pagamento pela tela de aprovações: ela confere a alçada e registra quem assinou.';
  END IF;

  RAISE EXCEPTION 'Assinatura não muda e não se apaga' USING ERRCODE = '42501',
    HINT = 'Se a assinatura estiver errada, cancele o pedido de aprovação e peça de novo.';
END
$function$
