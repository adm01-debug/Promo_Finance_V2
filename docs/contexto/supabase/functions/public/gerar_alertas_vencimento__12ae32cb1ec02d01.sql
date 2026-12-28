CREATE OR REPLACE FUNCTION public.gerar_alertas_vencimento()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inseridos integer := 0;
BEGIN
  -- Conta resolvida, ou com o vencimento mudado: o aviso dela deixa de ficar pendente.
  UPDATE public.alertas a
     SET lido = true
   WHERE a.tipo = 'vencimento' AND a.lido IS NOT TRUE
     AND (EXISTS (SELECT 1 FROM public.contas_pagar c
                   WHERE c.id = a.entidade_id AND (c.deleted_at IS NOT NULL OR c.status IN ('pago', 'cancelado')
                         OR (a.mensagem LIKE '%com vencimento em __/__/____'
                             AND right(a.mensagem, 10) <> to_char(c.data_vencimento, 'DD/MM/YYYY'))))
       OR EXISTS (SELECT 1 FROM public.contas_receber c
                   WHERE c.id = a.entidade_id AND (c.deleted_at IS NOT NULL OR c.status IN ('recebido', 'pago', 'cancelado')
                         OR (a.mensagem LIKE '%com vencimento em __/__/____'
                             AND right(a.mensagem, 10) <> to_char(c.data_vencimento, 'DD/MM/YYYY')))));

  WITH preferencias AS (
    SELECT up.user_id,
           CASE
             WHEN up.payload->>'alertasVencimento' ~ '^[0-9]+$'
               THEN LEAST(7, GREATEST(1, (up.payload->>'alertasVencimento')::integer))
             ELSE 7
           END AS janela
    FROM public.user_preferences up
    WHERE up.key = 'configuracoes.sistema'
  ), titulos AS (
    SELECT cp.id, cp.empresa_id, cp.descricao AS titulo_desc, cp.valor,
           cp.data_vencimento, 'conta_pagar'::text AS entidade_tipo
    FROM public.contas_pagar cp
    WHERE cp.deleted_at IS NULL
      AND COALESCE(cp.status,'pendente') NOT IN ('pago','cancelado')
      AND cp.data_vencimento <= CURRENT_DATE + 60
    UNION ALL
    SELECT cr.id, cr.empresa_id, COALESCE(cr.numero_documento, 'Título a receber'), cr.valor,
           cr.data_vencimento, 'conta_receber'
    FROM public.contas_receber cr
    WHERE cr.deleted_at IS NULL
      AND COALESCE(cr.status,'pendente') NOT IN ('recebido','pago','cancelado')
      AND cr.data_vencimento <= CURRENT_DATE + 60
  ), destinos AS (
    SELECT t.*, ue.user_id,
      COALESCE(p.janela, 7) AS janela,
      CASE
        WHEN t.data_vencimento < CURRENT_DATE THEN 'critica'
        WHEN t.data_vencimento <= CURRENT_DATE + LEAST(3, COALESCE(p.janela, 7)) THEN 'alta'
        ELSE 'media'
      END AS prioridade
    FROM titulos t
    JOIN public.user_empresas ue
      ON ue.empresa_id = t.empresa_id AND COALESCE(ue.ativo, true)
    LEFT JOIN preferencias p ON p.user_id = ue.user_id
    WHERE t.data_vencimento <= CURRENT_DATE + COALESCE(p.janela, 7)
  ), novos AS (
    INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
    SELECT d.user_id,
           d.empresa_id,
           'vencimento',
           CASE WHEN d.data_vencimento < CURRENT_DATE
                THEN 'Título vencido' ELSE 'Vencimento próximo' END,
           format('%s - R$ %s com vencimento em %s',
                  COALESCE(d.titulo_desc, 'Título'),
                  to_char(COALESCE(d.valor, 0), 'FM999G999G990D00'),
                  to_char(d.data_vencimento, 'DD/MM/YYYY')),
           d.prioridade,
           d.id,
           d.entidade_tipo,
           CASE WHEN d.entidade_tipo = 'conta_pagar' THEN '/contas-pagar' ELSE '/contas-receber' END
    FROM destinos d
    WHERE NOT EXISTS (
      SELECT 1 FROM public.alertas a
      WHERE a.user_id = d.user_id
        AND a.entidade_id = d.id
        AND a.tipo = 'vencimento'
        AND (a.created_at > now() - INTERVAL '24 hours'
             -- Ainda não lido e com a mesma gravidade: não repete. Venceu, avisa de novo.
             OR (a.lido IS NOT TRUE AND (a.prioridade = d.prioridade OR a.prioridade = 'critica')))
    )
    RETURNING 1
  )
  SELECT count(*)::integer INTO v_inseridos FROM novos;

  RETURN v_inseridos;
END;
$function$
