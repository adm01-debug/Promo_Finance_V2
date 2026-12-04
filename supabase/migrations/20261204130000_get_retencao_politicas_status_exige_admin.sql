-- Etapa 046 de docs/qa/04-PLANO.md (ACH-RLS-04): `get_retencao_politicas_status`
-- passa a exigir papel admin dentro da função.
--
-- Medido em produção em 2026-12-04: SECURITY DEFINER, STABLE, EXECUTE para
-- `authenticated` ({postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres})
-- e corpo sem qualquer referência a auth.uid()/has_role. Como ignora RLS, a
-- REST API devolvia a qualquer usuário logado o TTL, o volume e a quantidade
-- de registros vencidos das tabelas de log do sistema inteiro.
--
-- O único chamador de produto é src/components/admin/telemetry/RetentionPoliciesPanel.tsx:81
-- (useQuery com o JWT do usuário), em rota /admin. Por isso NÃO se revoga o
-- EXECUTE de `authenticated`: o painel deixaria de funcionar. A RPC continua
-- executável e decide por papel no corpo.
--
-- `Acesso negado` é reconhecido como guarda interna pelo gate
-- scripts/integrity/07_exec_grants.sql:45 (regex `has_role|...|Acesso negado`),
-- então a função sai de `secdef.guard_interno` sem entrar em allowlist.
--
-- Assinatura, tipo de retorno, SECURITY DEFINER, STABLE e SET search_path são
-- idênticos aos de produção; só o corpo mudou.
--
-- Reverter: CREATE OR REPLACE com o corpo original
--   SELECT jsonb_agg(jsonb_build_object('tabela', tabela, 'coluna', coluna,
--     'dias', dias, 'ativo', ativo, 'motivo', motivo) ORDER BY tabela)
--   FROM public.retencao_politicas

-- A guarda precisa RECUSAR, não devolver vazio: o painel trata null como lista
-- vazia e o erro ficaria invisível. Por isso o corpo é plpgsql com RAISE 42501.
CREATE OR REPLACE FUNCTION public.get_retencao_politicas_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_retorno jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'tabela', tabela,
    'coluna', coluna,
    'dias', dias,
    'ativo', ativo,
    'motivo', motivo
  ) ORDER BY tabela)
  INTO v_retorno
  FROM public.retencao_politicas;

  RETURN v_retorno;
END
$function$;
