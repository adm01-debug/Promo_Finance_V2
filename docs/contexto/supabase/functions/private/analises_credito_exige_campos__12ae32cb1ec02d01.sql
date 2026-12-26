CREATE OR REPLACE FUNCTION private.analises_credito_exige_campos()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_status_antes text := CASE WHEN TG_OP = 'UPDATE' THEN OLD.status END;
BEGIN
  IF NEW.status = 'aprovado' AND v_status_antes IS DISTINCT FROM 'aprovado' THEN
    IF NEW.cliente_novo AND NEW.sinal_percentual IS NULL THEN
      RAISE EXCEPTION 'sinal_obrigatorio' USING ERRCODE = '23514',
        DETAIL = 'Cliente novo só é aprovado com o percentual de sinal definido pelo Financeiro.';
    END IF;
    IF NEW.modo_fiscal IS NULL THEN
      RAISE EXCEPTION 'modo_fiscal_obrigatorio' USING ERRCODE = '23514',
        DETAIL = 'O pedido só é aprovado com o modo fiscal definido pelo Financeiro.';
    END IF;
    IF NOT NEW.modo_fiscal_alinhado THEN
      RAISE EXCEPTION 'modo_fiscal_sem_alinhamento' USING ERRCODE = '23514',
        DETAIL = 'O modo fiscal é definido em conjunto com o vendedor: confirme o alinhamento.';
    END IF;
    NEW.motivo_recusa := NULL;
    NEW.modo_fiscal_versao := NEW.modo_fiscal_versao + 1;
  ELSIF NEW.status = 'reprovado' AND v_status_antes IS DISTINCT FROM 'reprovado' THEN
    IF NEW.motivo_recusa IS NULL THEN
      RAISE EXCEPTION 'motivo_recusa_obrigatorio' USING ERRCODE = '23514';
    END IF;
    IF btrim(COALESCE(NEW.parecer, '')) = '' THEN
      RAISE EXCEPTION 'parecer_obrigatorio' USING ERRCODE = '23514',
        DETAIL = 'A recusa precisa do motivo escrito para o vendedor.';
    END IF;
    NEW.sinal_percentual := NULL;
    NEW.modo_fiscal := NULL;
    NEW.modo_fiscal_alinhado := false;
  ELSIF NEW.status = 'aprovado' THEN
    IF NEW.sinal_percentual IS DISTINCT FROM OLD.sinal_percentual THEN
      RAISE EXCEPTION 'sinal_ja_decidido' USING ERRCODE = '23514';
    END IF;
    IF NEW.modo_fiscal IS DISTINCT FROM OLD.modo_fiscal
       AND current_setting('app.modo_fiscal_rpc', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'modo_fiscal_so_por_alteracao_registrada' USING ERRCODE = '23514',
        HINT = 'Use alterar_modo_fiscal_pedido, que exige motivo e grava o histórico.';
    END IF;
  END IF;
  RETURN NEW;
END
$function$
