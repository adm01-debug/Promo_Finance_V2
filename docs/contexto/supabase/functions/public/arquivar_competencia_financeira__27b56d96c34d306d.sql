CREATE OR REPLACE FUNCTION public.arquivar_competencia_financeira(p_tabela text, p_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid     uuid := (SELECT auth.uid());
  v_linha   jsonb;
  v_arquivo uuid;
BEGIN
  IF v_uid IS NULL
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Somente administrador ou financeiro pode arquivar.' USING ERRCODE = '42501';
  END IF;

  IF p_tabela IS NULL OR p_tabela NOT IN ('folha_pagamento', 'faturamento_mensal') THEN
    RAISE EXCEPTION 'Tabela não permitida.' USING ERRCODE = '22023';
  END IF;

  EXECUTE format('SELECT to_jsonb(x) FROM public.%I x WHERE x.id = $1 FOR UPDATE', p_tabela)
    INTO v_linha USING p_id;

  -- Mesma resposta para inexistente e para empresa sem acesso.
  IF v_linha IS NULL OR NOT public.empresa_acessivel((v_linha ->> 'empresa_id')::uuid) THEN
    RAISE EXCEPTION 'Mês não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.competencias_arquivadas
    (tabela, registro_id, empresa_id, ano, mes, registro, arquivado_por)
  VALUES
    (p_tabela, p_id, (v_linha ->> 'empresa_id')::uuid,
     (v_linha ->> 'ano')::integer, (v_linha ->> 'mes')::integer, v_linha, v_uid)
  RETURNING id INTO v_arquivo;

  EXECUTE format('DELETE FROM public.%I WHERE id = $1', p_tabela) USING p_id;
  RETURN v_arquivo;
END;
$function$
