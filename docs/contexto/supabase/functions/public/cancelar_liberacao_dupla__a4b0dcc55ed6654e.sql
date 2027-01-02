CREATE OR REPLACE FUNCTION public.cancelar_liberacao_dupla(p_conta_pagar_id uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_solicitacao uuid;
  v_linhas integer;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
       WHERE p.user_id = v_uid AND p.ativo AND p.papel IN ('diretora_financeira', 'socio'))
     OR NOT EXISTS (SELECT 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id AND public.empresa_acessivel(c.empresa_id)) THEN
    RAISE EXCEPTION 'Só a Diretora Financeira ou um sócio cancela a liberação' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'Diga o motivo do cancelamento' USING ERRCODE = '22023';
  END IF;
  -- Quem está pagando segura a conta; quem cancela espera e vê o que aconteceu.
  PERFORM 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.contas_pagar c
              WHERE c.id = p_conta_pagar_id AND (c.status IN ('pago', 'parcial') OR COALESCE(c.valor_pago, 0) > 0))
     OR EXISTS (SELECT 1 FROM public.asaas_transfers t
                 WHERE t.conta_pagar_id = p_conta_pagar_id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')) THEN
    RAISE EXCEPTION 'O pagamento já saiu ou está saindo' USING ERRCODE = '22023';
  END IF;
  SELECT s.id INTO v_solicitacao FROM public.solicitacoes_aprovacao s WHERE s.conta_pagar_id = p_conta_pagar_id
   ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC LIMIT 1;
  PERFORM set_config('app.aprovacao_rpc', 'on', true);
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado', aprovado_por = v_uid, aprovado_em = now(), motivo_rejeicao = 'Liberação cancelada: ' || btrim(p_motivo)
   WHERE s.id = v_solicitacao AND s.status = 'aprovado'
     AND EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a WHERE a.solicitacao_id = s.id AND a.como = 'substituto');
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  PERFORM set_config('app.aprovacao_rpc', 'off', true);
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'Este pagamento não foi liberado por dois substitutos' USING ERRCODE = '22023';
  END IF;
END
$function$
