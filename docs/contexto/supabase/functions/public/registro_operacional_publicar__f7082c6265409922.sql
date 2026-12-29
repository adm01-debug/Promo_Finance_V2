CREATE OR REPLACE FUNCTION public.registro_operacional_publicar(p_tipo text, p_origem text, p_ids jsonb, p_dados jsonb, p_chave_unica text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Os ids universais (Parte 2.5) entram em `dados` para as regras dos
  -- recebedores os enxergarem como campos, como no envelope do kit de eventos.
  -- A assinatura de 6 argumentos (com a versão do contrato) é a canônica do
  -- kit promo-tarefas 0.23.0, que devolve text: o id quando publica, o motivo
  -- quando não há destino ativo.
  RETURN public.eventos_publicar(
    p_tipo,
    p_origem,
    coalesce(p_dados, '{}'::jsonb) || coalesce(p_ids, '{}'::jsonb),
    coalesce(p_ids, '{}'::jsonb),
    p_chave_unica,
    1
  );
EXCEPTION
  -- Barramento ainda nao existir neste ambiente (ex.: banco de teste sem a
  -- migration de eventos) ou a chamada nao bater com a assinatura real:
  -- o registro local continua valendo, so nao e propagado. Nao e erro de
  -- negocio e nao pode derrubar o fato que o usuario acabou de registrar.
  WHEN undefined_function OR undefined_object THEN
    RETURN NULL;
  WHEN OTHERS THEN
    IF SQLERRM ILIKE '%function%does not exist%' THEN
      RETURN NULL;
    END IF;
    RAISE;
END;
$function$
