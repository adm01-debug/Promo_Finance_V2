CREATE OR REPLACE FUNCTION private.lancamento_de_pix_protegido()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated', 'service_role') THEN
    -- Entrou sem conta bancária: ligar à conta do banco, uma vez, pode. O resto não muda.
    IF TG_OP = 'UPDATE' AND (OLD.ref_origem LIKE 'pix:%' OR OLD.ref_origem LIKE 'cobranca%') AND OLD.conta_bancaria_id IS NULL AND NEW.conta_bancaria_id IS NOT NULL
       AND to_jsonb(NEW) - 'conta_bancaria_id' - 'observacoes' - 'updated_at' = to_jsonb(OLD) - 'conta_bancaria_id' - 'observacoes' - 'updated_at' THEN
      RETURN NEW;
    END IF;
    IF TG_OP <> 'INSERT' AND (OLD.ref_origem LIKE 'pix:%' OR OLD.ref_origem LIKE 'cobranca%' OR OLD.transacao_bancaria_id IS NOT NULL) THEN
      RAISE EXCEPTION 'Lançamento confirmado pelo Asaas não muda nem se exclui' USING ERRCODE = '42501';
    END IF;
    IF TG_OP <> 'DELETE' AND (NEW.ref_origem LIKE 'pix:%' OR NEW.ref_origem LIKE 'cobranca%' OR NEW.transacao_bancaria_id IS NOT NULL OR NEW.conta_receber_desfeita_id IS NOT NULL) THEN
      RAISE EXCEPTION 'Este lançamento nasce com a confirmação do Asaas' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END
$function$
