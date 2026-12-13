CREATE OR REPLACE FUNCTION public.resolver_pagamento_nao_realizado(p_id uuid, p_resolucao text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid     uuid := auth.uid();
  v_empresa uuid;
BEGIN
  IF v_uid IS NULL
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Sem permissão para resolver pagamento não realizado' USING ERRCODE = '42501';
  END IF;
  IF NULLIF(btrim(COALESCE(p_resolucao, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Informe como o pagamento foi resolvido' USING ERRCODE = '22023';
  END IF;

  SELECT n.empresa_id INTO v_empresa
    FROM public.pagamentos_nao_realizados n
   WHERE n.id = p_id AND n.resolvido_em IS NULL;
  IF v_empresa IS NULL OR NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'Ocorrência não encontrada ou já resolvida' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.pagamentos_nao_realizados
     SET resolvido_em = now(), resolvido_por = v_uid, resolucao = btrim(p_resolucao)
   WHERE id = p_id;
END
$function$
