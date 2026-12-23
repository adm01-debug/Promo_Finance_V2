CREATE OR REPLACE FUNCTION public.saldo_aberto_titulo(p_conta_pagar_id uuid DEFAULT NULL::uuid, p_conta_receber_id uuid DEFAULT NULL::uuid)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_empresa uuid;
  v_saldo numeric;
BEGIN
  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT cp.empresa_id INTO v_empresa
      FROM public.contas_pagar cp
     WHERE cp.id = p_conta_pagar_id;
  ELSIF p_conta_receber_id IS NOT NULL THEN
    SELECT cr.empresa_id INTO v_empresa
      FROM public.contas_receber cr
     WHERE cr.id = p_conta_receber_id;
  ELSE
    RETURN 0;
  END IF;

  IF (SELECT auth.uid()) IS NOT NULL AND NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'permission denied: titulo fora das empresas do usuario'
      USING ERRCODE = '42501';
  END IF;

  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT COALESCE((SELECT cp.valor FROM public.contas_pagar cp WHERE cp.id = p_conta_pagar_id), 0)
         - COALESCE((
             SELECT sum(m.valor) FROM public.movimentacoes m
              WHERE m.conta_pagar_id = p_conta_pagar_id
                AND m.deleted_at IS NULL
           ), 0)
      INTO v_saldo;
  ELSE
    SELECT COALESCE((SELECT cr.valor FROM public.contas_receber cr WHERE cr.id = p_conta_receber_id), 0)
         - COALESCE((
             SELECT sum(m.valor) FROM public.movimentacoes m
              WHERE m.conta_receber_id = p_conta_receber_id
                AND m.deleted_at IS NULL
           ), 0)
      INTO v_saldo;
  END IF;

  RETURN COALESCE(v_saldo, 0);
END;
$function$
