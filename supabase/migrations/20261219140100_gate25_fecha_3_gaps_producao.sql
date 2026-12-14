-- Fecha os 3 gaps que gate_25_policies_sem_tenant() ainda reporta em producao
-- (medido em 2026-12-13 no projeto bwwbeyolnnzppeuhgkcd):
--
--   alertas.Admins podem ver alertas do vigia de saude (SELECT, vinculo direto)
--   user_active_filters.admins_all_user_active_filters (ALL, vinculo por FK)
--   vendas_recebidas.Financeiro le vendas recebidas (SELECT, vinculo por FK)
--
-- Ordem dos fatos:
-- 1. `20261213110000_rls_admin_escopo_empresa_gate25.sql` fechou 12 gaps do gate #25,
--    inclusive esta policy de `alertas`, com a decisao registrada do dono
--    ("APROVADO 3"): o papel continua global so para linha de SISTEMA
--    (empresa_id NULL); linha de empresa exige vinculo ativo (empresa_acessivel).
-- 2. `20261217120000_rls_admin_le_alertas_vigia_saude.sql`, do resgate do painel do
--    vigia, faz DROP + CREATE da policy de `alertas` sem o escopo de empresa e
--    desfaz o item 1. A regressao passou porque o gate #25 do CI roda contra um
--    schema minimo sintetico (scripts/security/test_gates_sql.py) e nao contra a
--    cadeia de migrations aplicada em producao.
-- 3. As outras duas policies nunca foram cobertas pela 20261213110000: a de
--    `user_active_filters` libera ao admin as linhas de qualquer usuario, e a de
--    `vendas_recebidas` libera admin/financeiro de qualquer empresa (o vinculo de
--    tenant vem do titulo, `conta_receber_id`).
--
-- Efeito medido em producao antes desta migration: 1 empresa, 3 usuarios todos
-- vinculados a ela e `vendas_recebidas` vazia -- nenhuma linha muda de
-- visibilidade hoje. O ganho e impedir o vazamento entre empresas quando a
-- segunda empresa existir.
--
-- So ALTER POLICY: nenhuma policy e criada ou removida, entao
-- scripts/integrity/baseline/expected-policies.json (alertas 3,
-- user_active_filters 2, vendas_recebidas 1) continua valido.

ALTER POLICY "Admins podem ver alertas do vigia de saude" ON public.alertas
  USING (tipo = 'monitor_health' AND has_role((SELECT auth.uid()), 'admin'::app_role)
         AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));

-- `user_active_filters` nao tem empresa_id: o vinculo sai do dono do filtro
-- (profiles.empresa_id). Filtro de usuario sem empresa (perfil global) continua
-- visivel ao admin, igual ao vocabulario da 20261213110000.
ALTER POLICY "admins_all_user_active_filters" ON public.user_active_filters
  USING (
    user_id = (SELECT auth.uid())
    OR (has_role((SELECT auth.uid()), 'admin'::app_role)
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = user_active_filters.user_id
            AND (p.empresa_id IS NULL OR empresa_acessivel(p.empresa_id))
        ))
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    OR (has_role((SELECT auth.uid()), 'admin'::app_role)
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = user_active_filters.user_id
            AND (p.empresa_id IS NULL OR empresa_acessivel(p.empresa_id))
        ))
  );

-- `vendas_recebidas.conta_receber_id` e anulavel (ON DELETE SET NULL): linha sem
-- titulo nao tem empresa a que pertencer e fica fora do alcance de quem nao e
-- service_role, em vez de vazar para toda empresa.
ALTER POLICY "Financeiro le vendas recebidas" ON public.vendas_recebidas
  USING (
    (has_role((SELECT auth.uid()), 'admin'::app_role)
     OR has_role((SELECT auth.uid()), 'financeiro'::app_role))
    AND EXISTS (
      SELECT 1 FROM public.contas_receber cr
      WHERE cr.id = vendas_recebidas.conta_receber_id
        AND (cr.empresa_id IS NULL OR empresa_acessivel(cr.empresa_id))
    )
  );

-- Guarda: se alguma das 3 policies continuar sem vinculo de tenant, a aplicacao
-- aborta aqui em vez de registrar a migration como aplicada com o gap aberto.
--
-- O gate global tambem reprova policies herdadas de tabelas que esta migration
-- nao toca (bitrix24_stage_mappings, evidencias_pacotes, portal_cliente_acessos,
-- security_alerts). Sem o filtro, o replay do zero abortava com essas 11 linhas
-- e a migration nunca aplicava num banco novo -- por isso o recorte nas 3.
DO $$
DECLARE
  v_total int;
  v_lista text;
BEGIN
  IF to_regprocedure('public.gate_25_policies_sem_tenant()') IS NULL THEN
    RETURN;
  END IF;

  SELECT count(*),
         string_agg(format('%s.%s (%s)', g.tabela, g.policy_name, g.cmd), ', ')
    INTO v_total, v_lista
  FROM public.gate_25_policies_sem_tenant() g
  WHERE (g.tabela, g.policy_name) IN (
    ('alertas',             'Admins podem ver alertas do vigia de saude'),
    ('user_active_filters', 'admins_all_user_active_filters'),
    ('vendas_recebidas',    'Financeiro le vendas recebidas')
  );

  IF v_total > 0 THEN
    RAISE EXCEPTION 'gate #25 ainda reprova nas 3 policies desta migration depois do ALTER: %', v_lista;
  END IF;
END $$;
