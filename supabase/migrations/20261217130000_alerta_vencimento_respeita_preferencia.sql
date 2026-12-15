-- Janela do alerta de vencimento por usuário (#3 do inventário de trabalho inacabado).
--
-- Por que: `Configurações > Sistema` grava `alertasVencimento` em
-- `user_preferences` (key `configuracoes.sistema`, migration 20261121000000) e a
-- tela mostra o valor salvo, mas nenhum consumidor o lia. A função lia o literal
-- `CURRENT_DATE + 7` e a prioridade em `CURRENT_DATE + 3`: o usuário escolhia 1..7
-- dias e recebia sempre 7. Preferência de tela que não governa o comportamento é
-- mentira na cara do usuário.
--
-- O que muda: só a janela de leitura. Cada destinatário do alerta (ativos de
-- `user_empresas`) recebe os títulos dentro da SUA janela; sem preferência salva
-- vale 7, que é exatamente o comportamento vigente — nenhum usuário perde alerta
-- que recebe hoje. A prioridade `alta` continua em 3 dias, limitada à janela
-- escolhida (janela de 1 dia não pode ter faixa "média" acima dela).
-- Deduplicidade de 24h, destino, título, mensagem e `acao_url` ficam idênticos.
--
-- Limites: 1..7 é o intervalo do controle na tela (`NotificacoesPreferencias.tsx`,
-- slider min=1 max=7); a função clampa no mesmo intervalo para payload adulterado,
-- e a consulta grossa corta em 60 dias para não varrer título sem data.

DROP FUNCTION IF EXISTS public.gerar_alertas_vencimento();

CREATE OR REPLACE FUNCTION public.gerar_alertas_vencimento()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inseridos integer := 0;
BEGIN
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
    INSERT INTO public.alertas (user_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
    SELECT d.user_id,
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
        AND a.created_at > now() - INTERVAL '24 hours'
    )
    RETURNING 1
  )
  SELECT count(*)::integer INTO v_inseridos FROM novos;

  RETURN v_inseridos;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.gerar_alertas_vencimento() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gerar_alertas_vencimento() TO service_role;

COMMENT ON FUNCTION public.gerar_alertas_vencimento() IS
  'Alertas de vencimento (cron diário 08:00). Janela por usuário: user_preferences key=configuracoes.sistema, campo alertasVencimento (1..7, default 7).';