-- =============================================================================
-- folha_pagamento e faturamento_mensal: acesso por papel e arquivamento.
--
-- 1. Ler, incluir e alterar: admin e financeiro com acesso a empresa, o mesmo
--    padrao de fornecedor_creditos e fechamentos_tributarios.
-- 2. Ninguem apaga pela tela. arquivar_competencia_financeira() guarda a linha
--    inteira em competencias_arquivadas, com quem e quando, e libera o mes para
--    novo lancamento. Nada se perde (regra do dono).
--
-- vw_dre_mensal e security_invoker: herda a regra do faturamento.
-- service_role (edges de apuracao) nao muda. Idempotente.
--
-- Rollback: recriar em cada tabela a policy "Empresa-based access"
--   FOR ALL TO authenticated USING (public.empresa_acessivel(empresa_id)),
--   remover as policies *_financeiro e GRANT DELETE ... TO authenticated.
--   competencias_arquivadas fica: guarda dado.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.competencias_arquivadas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela        text NOT NULL CHECK (tabela IN ('folha_pagamento', 'faturamento_mensal')),
  registro_id   uuid NOT NULL,
  empresa_id    uuid NOT NULL REFERENCES public.empresas (id),
  ano           integer,
  mes           integer,
  registro      jsonb NOT NULL,
  arquivado_por uuid NOT NULL,
  arquivado_em  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_competencias_arquivadas_empresa
  ON public.competencias_arquivadas (empresa_id, tabela, ano, mes);

COMMENT ON TABLE public.competencias_arquivadas IS
  'Meses de folha e faturamento retirados da tela: linha inteira, quem e quando. So inclui, nunca apaga.';

ALTER TABLE public.competencias_arquivadas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.competencias_arquivadas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.competencias_arquivadas TO authenticated;
GRANT SELECT, INSERT ON public.competencias_arquivadas TO service_role;

DROP POLICY IF EXISTS competencias_arquivadas_select_financeiro ON public.competencias_arquivadas;
CREATE POLICY competencias_arquivadas_select_financeiro ON public.competencias_arquivadas
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
    AND public.empresa_acessivel(empresa_id)
  );

DO $blk$
DECLARE
  t text;
  v_regra constant text :=
    'public.has_any_role((SELECT auth.uid()), ARRAY[''admin'', ''financeiro'']::public.app_role[]) '
    'AND public.empresa_acessivel(empresa_id)';
BEGIN
  FOREACH t IN ARRAY ARRAY['folha_pagamento', 'faturamento_mensal'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Empresa-based access', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select_financeiro', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_insert_financeiro', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_update_financeiro', t);

    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (%s)',
                   t || '_select_financeiro', t, v_regra);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)',
                   t || '_insert_financeiro', t, v_regra);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
                   t || '_update_financeiro', t, v_regra, v_regra);

    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon', t);
    EXECUTE format('REVOKE DELETE, TRUNCATE ON public.%I FROM authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', t);
  END LOOP;
END
$blk$;

CREATE OR REPLACE FUNCTION public.arquivar_competencia_financeira(p_tabela text, p_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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
$function$;

REVOKE ALL ON FUNCTION public.arquivar_competencia_financeira(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arquivar_competencia_financeira(text, uuid) TO authenticated;
