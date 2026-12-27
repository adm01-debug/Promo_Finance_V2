CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_pagar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_copia public.contas_pagar;
BEGIN
  IF NEW.numero_documento IS NULL OR (NEW.fornecedor_id IS NULL AND NEW.fornecedor_nome IS NULL) THEN
    RETURN NEW;
  END IF;

  -- Os mesmos dois índices únicos da tabela: por fornecedor e, sem cadastro, por nome.
  SELECT cp.* INTO v_copia
  FROM public.contas_pagar cp
  WHERE cp.empresa_id IS NOT DISTINCT FROM NEW.empresa_id
    AND (cp.fornecedor_id = NEW.fornecedor_id
         OR (cp.fornecedor_id IS NULL AND NEW.fornecedor_id IS NULL
             AND cp.fornecedor_nome = NEW.fornecedor_nome))
    AND cp.valor = NEW.valor
    AND cp.data_vencimento = NEW.data_vencimento
    AND cp.numero_documento = NEW.numero_documento
    AND cp.status <> 'cancelado'
    AND (TG_OP <> 'UPDATE' OR cp.id <> NEW.id)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- A gravação precisa SOBREVIVER ao abort do INSERT que ela acompanha: é feita por uma
  -- segunda conexão, que confirma sozinha antes da recusa. Sem ela configurada, a recusa
  -- continua valendo e continua explicada.
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'dblink') THEN
    BEGIN
      PERFORM public.registrar_bloqueio_duplicidade_pagar_remoto(
        NEW.empresa_id, to_jsonb(NEW), v_copia.id, NEW.fornecedor_id,
        NEW.valor, NEW.data_vencimento, NEW.numero_documento);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'falha ao registrar bloqueio de duplicidade: %', SQLERRM;
    END;
  END IF;

  RAISE sqlstate '23505' USING
    message = 'DUPLICIDADE_DETECTADA: ' || private.descreve_conta_pagar(v_copia.id, NEW.empresa_id),
    detail = format('Conta a pagar duplicada; já existe a conta %s.', v_copia.id),
    schema = 'public',
    table = 'contas_pagar',
    constraint = CASE WHEN NEW.fornecedor_id IS NOT NULL THEN 'idx_contas_pagar_prevent_duplicates'
                      ELSE 'idx_contas_pagar_name_prevent_duplicates' END;
END;
$function$
