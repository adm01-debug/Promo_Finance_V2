CREATE OR REPLACE FUNCTION private.pagamento_manual_exige_comprovante()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ultimo_pagamento timestamptz;
  v_tem_comprovante  boolean;
BEGIN
  IF NEW.tipo IS DISTINCT FROM 'saida'
     OR NEW.conta_pagar_id IS NULL
     OR NEW.origem IS DISTINCT FROM 'manual'
     OR NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF private.dia_do_lancamento(NEW.data_movimentacao) < (now() AT TIME ZONE 'America/Sao_Paulo')::date
     AND length(btrim(COALESCE(NEW.observacoes, ''))) < 5 THEN
    RAISE EXCEPTION 'Diga por que a data é anterior a hoje'
      USING ERRCODE = '22023', HINT = 'Escreva o motivo nas observações do pagamento.';
  END IF;

  -- Dois pagamentos simultâneos da mesma conta não gastam o mesmo comprovante.
  PERFORM pg_advisory_xact_lock(hashtextextended('comprovante_pagamento:' || NEW.conta_pagar_id::text, 0));

  SELECT max(m.created_at) INTO v_ultimo_pagamento
    FROM public.movimentacoes m
   WHERE (m.conta_pagar_id = NEW.conta_pagar_id OR m.conta_pagar_desfeita_id = NEW.conta_pagar_id)
     AND m.tipo = 'saida'
     AND m.origem = 'manual'
     AND m.deleted_at IS NULL
     AND m.id IS DISTINCT FROM NEW.id;

  SELECT EXISTS (
    SELECT 1
      FROM public.anexos_financeiros a
     WHERE a.entidade_id = NEW.conta_pagar_id
       AND a.entidade_tipo IN ('contas_pagar', 'conta_pagar')
       AND a.finalidade = 'comprovante_pagamento'
       AND a.storage_path IS NOT NULL
       AND (v_ultimo_pagamento IS NULL OR a.created_at > v_ultimo_pagamento)
       AND EXISTS (
         SELECT 1 FROM storage.objects o
          WHERE o.bucket_id = 'financeiro' AND o.name = a.storage_path
       )
  ) INTO v_tem_comprovante;

  IF NOT v_tem_comprovante THEN
    RAISE EXCEPTION 'Pagamento manual só fecha com comprovante: anexe o comprovante deste pagamento (PDF ou imagem) à conta e registre de novo'
      USING ERRCODE = '23514',
            HINT = 'Cada pagamento manual, inclusive parcial, exige um comprovante anexado depois do pagamento anterior. Se o pagamento não saiu, registre como "não realizado" com o motivo.';
  END IF;
  RETURN NEW;
END
$function$
