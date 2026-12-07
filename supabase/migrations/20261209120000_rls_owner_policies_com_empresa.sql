-- RLS-GAP (RLS_MATRIZ_NEGATIVA §31–§62) — policies "Owner …" ignoravam a empresa.
--
-- Todas elas são `FOR ALL USING (uid() = dono)` e somam por OR com as policies
-- tenantizadas. O OR anula o papel: qualquer autenticado grava a linha com o
-- próprio user_id e o empresa_id de OUTRO cliente. A coluna de dono continua na
-- expressão (o registro segue sendo do usuário), mas agora a empresa também
-- precisa ser dele e o papel precisa permitir escrita.
--
-- Nenhuma linha deixa de ser acessível ao dono legítimo dentro da própria
-- empresa; o que sai é a gravação cruzada entre empresas.

-- boletos: qualquer papel operacional+ insere; financeiro+ atualiza.
DROP POLICY IF EXISTS "Owner manage boletos" ON public.boletos;
CREATE POLICY "Owner manage boletos" ON public.boletos
  FOR ALL TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND empresa_acessivel(empresa_id)
    AND has_any_role((SELECT auth.uid()), ARRAY['admin','financeiro','operacional']::app_role[])
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND empresa_acessivel(empresa_id)
    AND has_any_role((SELECT auth.uid()), ARRAY['admin','financeiro','operacional']::app_role[])
  );

-- conciliacoes: leitura operacional+, escrita financeiro+ (quem opera confere,
-- quem fecha é o financeiro). Aqui a policy cobre os dois lados.
DROP POLICY IF EXISTS conciliacoes_owner_all ON public.conciliacoes;
CREATE POLICY conciliacoes_owner_all ON public.conciliacoes
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND empresa_acessivel(empresa_id)
    AND has_any_role((SELECT auth.uid()), ARRAY['admin','financeiro']::app_role[])
  );

DROP POLICY IF EXISTS "Owner manage acordos" ON public.acordos_parcelamento;
CREATE POLICY "Owner manage acordos" ON public.acordos_parcelamento
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND empresa_acessivel(empresa_id)
    AND has_any_role((SELECT auth.uid()), ARRAY['admin','financeiro','operacional']::app_role[])
  );

DROP POLICY IF EXISTS "Owner manage execucoes" ON public.execucoes_cobranca;
CREATE POLICY "Owner manage execucoes" ON public.execucoes_cobranca
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND empresa_acessivel(empresa_id)
    AND has_any_role((SELECT auth.uid()), ARRAY['admin','financeiro','operacional']::app_role[])
  );

DROP POLICY IF EXISTS hap_user_insert ON public.historico_analises_preditivas;
CREATE POLICY hap_user_insert ON public.historico_analises_preditivas
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS "Owner manage alertas" ON public.alertas;
CREATE POLICY "Owner manage alertas" ON public.alertas
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id))
  WITH CHECK (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS "Owner manage sessoes" ON public.sessoes_conciliacao;
CREATE POLICY "Owner manage sessoes" ON public.sessoes_conciliacao
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id))
  WITH CHECK (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id));

-- logs_conciliacao_retroativa existe só em produção (criada à mão), e lá sem
-- empresa_id; o replay não a tem. Nesse caso a policy antiga continua sendo a
-- única — a coluna precisa existir antes de escopar por empresa.
DO $$
BEGIN
  IF to_regclass('public.logs_conciliacao_retroativa') IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'logs_conciliacao_retroativa'
          AND column_name = 'empresa_id'
     ) THEN
    EXECUTE 'DROP POLICY IF EXISTS logs_retro_owner_all ON public.logs_conciliacao_retroativa';
    EXECUTE $sql$
      CREATE POLICY logs_retro_owner_all ON public.logs_conciliacao_retroativa
        FOR ALL TO authenticated
        USING (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id))
        WITH CHECK (user_id = (SELECT auth.uid()) AND empresa_acessivel(empresa_id))
    $sql$;
  END IF;
END
$$;

-- conciliacoes_parciais não tem empresa_id nem conciliacao_id: a empresa vem
-- pelo título (conta a pagar ou a receber) que a baixa parcial referencia.
DROP POLICY IF EXISTS concil_parciais_owner_all ON public.conciliacoes_parciais;
CREATE POLICY concil_parciais_owner_all ON public.conciliacoes_parciais
  FOR ALL TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    AND (
      EXISTS (SELECT 1 FROM public.contas_pagar cp
               WHERE cp.id = conciliacoes_parciais.conta_pagar_id
                 AND empresa_acessivel(cp.empresa_id))
      OR EXISTS (SELECT 1 FROM public.contas_receber cr
                  WHERE cr.id = conciliacoes_parciais.conta_receber_id
                    AND empresa_acessivel(cr.empresa_id))
    )
  )
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (
      EXISTS (SELECT 1 FROM public.contas_pagar cp
               WHERE cp.id = conciliacoes_parciais.conta_pagar_id
                 AND empresa_acessivel(cp.empresa_id))
      OR EXISTS (SELECT 1 FROM public.contas_receber cr
                  WHERE cr.id = conciliacoes_parciais.conta_receber_id
                    AND empresa_acessivel(cr.empresa_id))
    )
  );
