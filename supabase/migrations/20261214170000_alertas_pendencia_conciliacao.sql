-- 20261214170000_alertas_pendencia_conciliacao.sql
--
-- Resgate de funcionalidade: `gerar_alertas_pendencias_conciliacao` foi escrita
-- em 20260314162749_cae9a2de-e2f0-4b8b-8ff9-99d855fdb489.sql e nunca chegou a
-- producao (`pg_proc` nao tem a funcao em 09/12/2026). O corpo original tambem
-- nao rodaria hoje: insere `entidade_id` como text (a coluna e uuid) e nao
-- preenche `user_id`, que e NOT NULL.
--
-- Estado medido: 10 transacoes bancarias nao conciliadas com data anterior a
-- 7 dias, todas com mais de 30 dias, e nenhum alerta sobre elas. O cron so
-- cobria vencimento (`gerar-alertas-vencimento-diario`) e tributario.
--
-- Decisoes:
--   * fan-out por usuario com vinculo ativo em `user_empresas`, igual a
--     `gerar_alertas_vencimento`, e `empresa_id` preenchido na insercao (a UI
--     filtra por empresa);
--   * prioridade `media` ate 15 dias e `alta` acima — nunca `critica`, porque
--     `trg_notificar_alerta_critico_push` dispara um push por alerta critico e
--     pendencia de conciliacao nao e emergencia;
--   * deduplicacao de 7 dias por (usuario, transacao);
--   * chamavel pela UI por admin ou financeiro; pelo cron roda com
--     `auth.uid()` nulo e passa direto.

create or replace function public.gerar_alertas_pendencias_conciliacao(p_dias_limite integer default 7)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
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
$function$;

revoke all on function public.gerar_alertas_pendencias_conciliacao(integer) from public;
grant execute on function public.gerar_alertas_pendencias_conciliacao(integer) to authenticated, service_role;

comment on function public.gerar_alertas_pendencias_conciliacao(integer) is
  'Cria alertas tipo pendencia_conciliacao para transacoes bancarias nao conciliadas ha mais de p_dias_limite dias, um por usuario com vinculo ativo na empresa da conta, deduplicado em 7 dias. Prioridade media ate 15 dias e alta acima; nunca critica, para nao disparar o push de fn_notificar_alerta_critico_push. Chamada pelo cron gerar-alertas-pendencia-conciliacao-diario e pelo botao do painel de conciliacao (admin ou financeiro).';

-- Cron diario as 08:20 UTC (o de vencimento roda 08:00; 20 minutos depois evita
-- os dois lotes na mesma janela).
select cron.schedule(
  'gerar-alertas-pendencia-conciliacao-diario',
  '20 8 * * *',
  $cmd$select public.gerar_alertas_pendencias_conciliacao(7);$cmd$
);
