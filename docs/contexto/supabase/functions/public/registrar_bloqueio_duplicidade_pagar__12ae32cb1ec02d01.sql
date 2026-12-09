CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_pagar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_copia public.contas_pagar;
BEGIN
  IF NEW.fornecedor_id IS NULL OR NEW.numero_documento IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT cp.* INTO v_copia
  FROM public.contas_pagar cp
  WHERE cp.empresa_id IS NOT DISTINCT FROM NEW.empresa_id
    AND cp.fornecedor_id = NEW.fornecedor_id
    AND cp.valor = NEW.valor
    AND cp.data_vencimento = NEW.data_vencimento
    AND cp.numero_documento = NEW.numero_documento
    AND cp.status <> 'cancelado'
    AND (TG_OP <> 'UPDATE' OR cp.id <> NEW.id)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- A gravação precisa SOBREVIVER ao abort do INSERT que ela acompanha, e o
  -- EXCEPTION interno não basta (no PL/pgSQL um erro que escapa do bloco
  -- desfaz a subtransação inteira, inclusive o que foi escrito dentro dela).
  -- Por isso a auditoria é feita por um segundo servidor de banco
  -- (autonomous transaction) e commita sozinha, antes da recusa.
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'dblink') THEN
    PERFORM public.registrar_bloqueio_duplicidade_pagar_remoto(
      NEW.empresa_id, to_jsonb(NEW), v_copia.id, NEW.fornecedor_id,
      NEW.valor, NEW.data_vencimento, NEW.numero_documento);
  END IF;

  RAISE sqlstate '23505' USING
    message = 'duplicate key value violates unique constraint "idx_contas_pagar_prevent_duplicates"',
    detail = format('Conta a pagar duplicada; já existe a conta %s.', v_copia.id),
    schema = 'public',
    table = 'contas_pagar',
    constraint = 'idx_contas_pagar_prevent_duplicates';
END;
$function$
