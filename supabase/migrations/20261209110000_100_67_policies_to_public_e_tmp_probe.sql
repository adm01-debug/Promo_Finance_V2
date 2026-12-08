-- 100-67 / 100-9 — Policies criadas `TO public` e função de sondagem esquecida.
--
-- `TO public` em policy inclui o papel `public`, que no Postgres é o conjunto de
-- TODOS os papéis: qualquer um que consiga falar com o PostgREST (inclusive
-- `anon`) entra na policy. Nenhuma das tabelas abaixo deveria ser acessível sem
-- sessão, mas a policy sozinha não prova acesso negado — por isso o teste no
-- replay verifica o efeito real (SELECT/INSERT com role anon).
--
-- `tmp_probe_045` (função de sondagem criada à mão durante uma auditoria) não é
-- usada por nada e está executável por `public`.

DO $$
DECLARE
  r record;
  v_sql text;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, cmd, qual, with_check
      FROM pg_policies
     WHERE schemaname IN ('public', 'cron')
       AND 'public' = ANY (roles::text[])
  LOOP
    -- Troca apenas o alvo da policy; a expressão de USING/WITH CHECK é preservada.
    v_sql := format('ALTER POLICY %I ON %I.%I TO authenticated',
                    r.policyname, r.schemaname, r.tablename);
    -- `cron` pertence ao supabase_admin: em producao o ALTER aborta com "must be
    -- owner of table". O schema nao esta exposto no PostgREST, entao pular a
    -- policy dele nao abre superficie nenhuma — e sem pular o push inteiro morre.
    BEGIN
      EXECUTE v_sql;
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'policy % em %.% pertence a outro dono — ignorada', r.policyname, r.schemaname, r.tablename;
    END;
  END LOOP;
END
$$;

DROP FUNCTION IF EXISTS public.tmp_probe_045(text);

-- Defesa em profundidade: além da policy, o papel `anon` não precisa de nenhum
-- privilégio de tabela nessas relações.
REVOKE ALL ON TABLE public.asaas_credit_risk_analysis FROM anon;
REVOKE ALL ON TABLE public.asaas_transfers             FROM anon;
REVOKE ALL ON TABLE public.elisao_simulacoes_regime    FROM anon;
REVOKE ALL ON TABLE public.elisao_tarefas_acionaveis   FROM anon;
REVOKE ALL ON TABLE public.notas_fiscais_itens         FROM anon;
REVOKE ALL ON TABLE public.pedidos_compra              FROM anon;
REVOKE ALL ON TABLE public.user_preferences            FROM anon;

-- Funções sem finalidade expostas a `public` sem querer.
-- Criada à mão em produção, nunca versionada: o replay não a tem.
DO $$
BEGIN
  IF to_regprocedure('public.get_active_uapi_token()') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.get_active_uapi_token() FROM PUBLIC';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION public.can_access_saved_filter(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_saved_filter(uuid, uuid) TO authenticated;

-- 100-67 — `Admins can insert transfers` (INSERT) e `Admins can update transfers`
-- (UPDATE) se declaram "Admins" mas só exigem `empresa_acessivel(empresa_id)`:
-- provado em produção que um membro comum insere em asaas_transfers. A intenção
-- declarada passa a valer para o INSERT (o UPDATE já está coberto pela policy
-- `asaas_transfers_tenant_rw`, que exige admin); o resto do acesso fica igual.
DROP POLICY IF EXISTS "Admins can insert transfers" ON public.asaas_transfers;
CREATE POLICY "Admins can insert transfers" ON public.asaas_transfers
  FOR INSERT TO authenticated
  WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role) AND empresa_acessivel(empresa_id));
