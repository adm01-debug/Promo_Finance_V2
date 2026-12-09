CREATE OR REPLACE FUNCTION public.gerar_alertas_pendencias_conciliacao(p_dias_limite integer DEFAULT 7)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inseridos integer := 0;
  v_limite integer := greatest(coalesce(p_dias_limite, 7), 1);
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT public.has_any_role(auth.uid(), array['admin','financeiro']::app_role[]) THEN
    RAISE EXCEPTION 'Somente admin ou financeiro pode gerar alertas de pendencia de conciliacao';
  END IF;

  WITH pendentes AS (
    SELECT tb.id, tb.descricao, tb.valor, tb.data,
           cb.empresa_id, cb.banco, cb.conta
    FROM public.transacoes_bancarias tb
    JOIN public.contas_bancarias cb ON cb.id = tb.conta_bancaria_id
    WHERE tb.conciliada = false
      AND tb.deleted_at IS NULL
      AND cb.empresa_id IS NOT NULL
      AND tb.data < CURRENT_DATE - (v_limite || ' days')::interval
  ), destinos AS (
    SELECT p.*, ue.user_id,
           CASE WHEN p.data < CURRENT_DATE - interval '15 days' THEN 'alta' ELSE 'media' END AS prioridade
    FROM pendentes p
    JOIN public.user_empresas ue
      ON ue.empresa_id = p.empresa_id AND ue.ativo = true
  ), novos AS (
    INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
    SELECT d.user_id,
           d.empresa_id,
           'pendencia_conciliacao',
           format('Transacao sem conciliacao ha mais de %s dias', v_limite),
           format('%s - R$ %s de %s, banco %s conta %s, segue pendente de conciliacao.',
                  COALESCE(NULLIF(d.descricao, ''), 'Transacao bancaria'),
                  to_char(COALESCE(d.valor, 0), 'FM999G999G990D00'),
                  to_char(d.data, 'DD/MM/YYYY'),
                  COALESCE(NULLIF(d.banco, ''), '-'),
                  COALESCE(NULLIF(d.conta, ''), '-')),
           d.prioridade,
           d.id,
           'transacao_bancaria',
           '/conciliacao'
    FROM destinos d
    WHERE NOT EXISTS (
      SELECT 1 FROM public.alertas a
      WHERE a.user_id = d.user_id
        AND a.entidade_id = d.id
        AND a.tipo = 'pendencia_conciliacao'
        AND a.created_at > now() - interval '7 days'
    )
    RETURNING 1
  )
  SELECT count(*)::integer INTO v_inseridos FROM novos;

  RETURN v_inseridos;
END;
$function$
