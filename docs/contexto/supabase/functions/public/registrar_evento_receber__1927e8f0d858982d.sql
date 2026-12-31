CREATE OR REPLACE FUNCTION public.registrar_evento_receber(p_conta_id uuid, p_evento text DEFAULT NULL::text, p_detalhes jsonb DEFAULT '{}'::jsonb, p_tipo text DEFAULT 'sistema'::text, p_mensagem text DEFAULT NULL::text, p_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := (select auth.uid());
  v_empresa uuid;
  v_found boolean;
BEGIN
  IF p_conta_id IS NULL THEN
    RAISE EXCEPTION 'Conta nao informada';
  END IF;

  SELECT true, cr.empresa_id INTO v_found, v_empresa
  FROM public.contas_receber cr WHERE cr.id = p_conta_id;

  IF NOT COALESCE(v_found, false) THEN
    RAISE EXCEPTION 'Conta a receber inexistente';
  END IF;

  -- Guarda so para quem veio como pessoa. Servico (sem auth.uid()) escreve o log.
  IF v_uid IS NOT NULL
     AND v_empresa IS NOT NULL
     AND NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'Acesso negado a empresa da conta informada';
  END IF;

  -- `empresa_id` nao existe na tabela em producao (o log e por usuario e por
  -- titulo); o valor continua em `detalhes` para nao perder a informacao.
  INSERT INTO public.logs_baixa_automatica (
    user_id, conta_receber_id, resultado, mensagem, detalhes, created_at
  ) VALUES (
    v_uid,
    p_conta_id,
    COALESCE(p_tipo, p_evento, 'evento'),
    p_mensagem,
    COALESCE(NULLIF(p_metadata, '{}'::jsonb), p_detalhes, '{}'::jsonb)
      || CASE WHEN v_empresa IS NULL THEN '{}'::jsonb
              ELSE jsonb_build_object('empresa_id', v_empresa) END,
    now()
  );
END;
$function$
