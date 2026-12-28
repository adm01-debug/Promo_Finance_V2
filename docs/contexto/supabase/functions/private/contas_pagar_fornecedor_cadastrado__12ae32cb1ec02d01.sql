CREATE OR REPLACE FUNCTION private.contas_pagar_fornecedor_cadastrado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_situacao text;
BEGIN
  IF NOT private.sessao_da_api() THEN
    RETURN NULL;
  END IF;
  v_situacao := private.situacao_do_cadastro(NEW.id, NEW.fornecedor_id, NEW.categoria_id);
  IF v_situacao = 'ok' THEN
    RETURN NULL;
  END IF;
  IF v_situacao = 'bloquear' THEN
    RAISE EXCEPTION 'Pagamento exige fornecedor cadastrado'
      USING ERRCODE = '42501',
            HINT = 'Escolha o fornecedor na conta ou peça o cadastro no Singu.';
  END IF;
  INSERT INTO public.pagamentos_sem_cadastro
    (conta_pagar_id, empresa_id, situacao, sem_aprovacao, valor_pago, fornecedor_nome, fornecedor_documento, categoria_id, pago_por)
  VALUES (NEW.id, NEW.empresa_id, CASE v_situacao WHEN 'isento' THEN 'isento' ELSE 'avisado' END,
          NOT private.pagamento_na_alcada(NEW.id, COALESCE(NEW.valor_pago, NEW.valor)),
          COALESCE(NEW.valor_pago, 0), NEW.fornecedor_nome, NEW.fornecedor_documento, NEW.categoria_id, auth.uid());
  RETURN NULL;
END
$function$
