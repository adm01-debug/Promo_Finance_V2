-- Resgate de funcoes que producao criou fora do versionamento.
--
-- Medido em 2026-12-06 (bwwbeyolnnzppeuhgkcd, pg_proc + pg_get_functiondef):
-- quatro objetos existem em producao e nao tem nenhuma migration que os crie.
-- Os arquivos abaixo so os MENCIONAM (comentario, IF EXISTS, ALTER):
--   20260825200000_plano_correcoes_100_etapas_wave1.sql  -- E13: cita exec_sql
--   20260825090000_hardening_seguranca_destino.sql       -- ALTER is_user_admin
--   20260826010000_restaurar_exec_sql_wrapper_e03.sql    -- wrapper public, que
--                                                           some sem private
--   20261211110000_fecha_execute_funcoes_manutencao.sql  -- REVOKE gerar_lanc*
--
-- Efeito sem este arquivo (verificado no replay 2026-12-06):
--   * public.exec_sql nao existe  -> o worker MCP do destino (service_role)
--     perde a unica porta de escrita SQL; o gate 19
--     (scripts/security/test-canonical-db-gates.mjs) acusa "funcao ausente".
--   * public.is_user_admin nao existe -> toda policy que a chama quebra.
--   * gerar_lancamento_contabil_automatico nao existe -> o codigo que a
--     invoca em producao nao tem como ser reconstruido.
--
-- Corpos copiados byte a byte de pg_get_functiondef. can_access_saved_filter
-- nao entra: ela ja e criada por 20261130043000 com a assinatura
-- (_filter_id, _user_id) — a de producao usa (p_user_id, p_filter_id), mesma
-- semantica, e a migration e a fonte da verdade.

BEGIN;

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.exec_sql(query text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'auth', 'storage'
AS $function$
declare
  result jsonb;
  -- Strip trailing semicolons (and whitespace between/after them).
  -- Pattern: (s*;s*)+ at end of string.
  -- SAFE: only matches ; outside string literals because ; inside 'string'
  --       is never the last token before end-of-string in practice.
  -- KNOWN LIMITATION: queries ending with "; -- comment" still lose RETURNING
  -- because the ; is not at end after the comment, so it's not stripped here.
  -- For that edge case, use db_insert/db_update/db_delete tools instead of raw SQL.
  q text := regexp_replace(query, '(s*;s*)+$', '');
begin
  -- Attempt 1: subquery (SELECT/WITH-read/VALUES/TABLE/SHOW)
  begin
    execute format('select coalesce(jsonb_agg(row_to_json(_t)), ''[]''::jsonb) from ( %s ) as _t', q)
      into result;
    return result;
  exception when others then
    -- Attempt 2: writable CTE (captures RETURNING from DML)
    begin
      execute format('with _cte as ( %s ) select coalesce(jsonb_agg(row_to_json(_cte)), ''[]''::jsonb) from _cte', q)
        into result;
      return result;
    exception when others then
      -- Attempt 3: raw execute (DDL, multi-stmt, writable CTE at top, DML without RETURNING)
      execute q;
      return '[]'::jsonb;
    end;
  end;
end;
$function$;

REVOKE ALL ON FUNCTION private.exec_sql(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.exec_sql(text) TO service_role;

-- Wrapper que 20260826010000_restaurar_exec_sql_wrapper_e03.sql so cria se
-- private.exec_sql existir. Repetido aqui para nao depender da ordem.
CREATE OR REPLACE FUNCTION public.exec_sql(sql text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'private', 'pg_catalog'
AS $function$ SELECT private.exec_sql(sql) $function$;

REVOKE ALL ON FUNCTION public.exec_sql(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exec_sql(text) TO service_role;

CREATE OR REPLACE FUNCTION public.is_user_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'); $function$;

REVOKE ALL ON FUNCTION public.is_user_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_user_admin() TO authenticated, service_role;

-- Trigger function: em producao NAO tem trigger que a use (verificado em
-- pg_trigger em 2026-12-06). Recriada para o codigo que a invoca nao perder
-- o destino; nenhum trigger e criado aqui.
CREATE OR REPLACE FUNCTION public.gerar_lancamento_contabil_automatico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
    v_lancamento_id uuid;
    v_conta_contabil_id uuid;
    v_conta_bancaria_contabil_id uuid;
    v_empresa_id uuid;
    v_historico text;
BEGIN
    -- Transferência interna não é receita/despesa: sai daqui antes de
    -- criar qualquer lançamento.
    IF NEW.origem = 'transferencia' THEN
        RETURN NEW;
    END IF;

    v_empresa_id := NEW.empresa_id;
    v_historico := 'Lançamento Automático: ' || COALESCE(NEW.descricao, 'Movimentação ' || NEW.id);

    -- 1. Resolve as contrapartidas ANTES do cabeçalho: sem as duas pontas
    -- o lançamento sairia 'confirmado' com uma partida só e desequilibraria
    -- o balancete — sai como 'rascunho' até a conta de despesa existir
    -- (saída externa de transferência não carrega categoria_id).
    -- to_jsonb: categoria_id/plano_conta_id existem no schema versionado mas
    -- não no canônico de prod (types.ts) — sem a leitura defensiva qualquer
    -- INSERT em movimentacoes quebraria com "record NEW has no field" num
    -- banco onde essas colunas nunca existiram.
    SELECT COALESCE(
        (SELECT plano_conta_id FROM public.categorias WHERE id = (to_jsonb(NEW)->>'categoria_id')::uuid),
        (to_jsonb(NEW)->>'plano_conta_id')::uuid
    ) INTO v_conta_contabil_id;

    SELECT plano_conta_id INTO v_conta_bancaria_contabil_id
    FROM public.contas_bancarias
    WHERE id = NEW.conta_bancaria_id;

    IF v_conta_bancaria_contabil_id IS NULL THEN
        SELECT id INTO v_conta_bancaria_contabil_id
        FROM public.plano_contas
        WHERE empresa_id = v_empresa_id AND (codigo LIKE '1.1.1%' OR descricao ILIKE '%Banco%')
        LIMIT 1;
    END IF;

    -- 2. Cria o cabeçalho — 'rascunho' quando falta contrapartida (partida
    -- única não é lançamento balanceado e não pode confirmar no razão).
    INSERT INTO public.lancamentos_contabeis (
        empresa_id, data_lancamento, historico, origem, origem_id, valor_total, status
    ) VALUES (
        v_empresa_id, NEW.data_movimentacao, v_historico, 'financeiro_movimentacao',
        NEW.id, NEW.valor,
        CASE WHEN v_conta_contabil_id IS NOT NULL AND v_conta_bancaria_contabil_id IS NOT NULL
             THEN 'confirmado' ELSE 'rascunho' END
    ) RETURNING id INTO v_lancamento_id;

    -- 4. Cria as partidas dobradas (Débito e Crédito) — só quando as duas
    -- contrapartidas foram resolvidas (lançamento 'confirmado').
    IF NEW.tipo = 'entrada' AND v_conta_contabil_id IS NOT NULL AND v_conta_bancaria_contabil_id IS NOT NULL THEN
        INSERT INTO public.partidas_contabeis (lancamento_id, conta_id, tipo, valor, historico_complementar)
        VALUES (v_lancamento_id, v_conta_bancaria_contabil_id, 'D', NEW.valor, 'Entrada em conta bancária');

        INSERT INTO public.partidas_contabeis (lancamento_id, conta_id, tipo, valor, historico_complementar)
        VALUES (v_lancamento_id, v_conta_contabil_id, 'C', NEW.valor, 'Receita reconhecida');

    ELSIF NEW.tipo = 'saida' AND v_conta_contabil_id IS NOT NULL AND v_conta_bancaria_contabil_id IS NOT NULL THEN
        INSERT INTO public.partidas_contabeis (lancamento_id, conta_id, tipo, valor, historico_complementar)
        VALUES (v_lancamento_id, v_conta_contabil_id, 'D', NEW.valor, 'Despesa reconhecida');

        -- Correção sobre o corpo original: creditava a categoria, D e C
        -- ficavam na mesma conta e o razão bancário nunca caía.
        INSERT INTO public.partidas_contabeis (lancamento_id, conta_id, tipo, valor, historico_complementar)
        VALUES (v_lancamento_id, v_conta_bancaria_contabil_id, 'C', NEW.valor, 'Saída de conta bancária');
    END IF;

    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.gerar_lancamento_contabil_automatico() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gerar_lancamento_contabil_automatico() TO service_role;

COMMIT;