-- Indices liderados por empresa_id nas tabelas que o gate 31 acusa.
--
-- Medicao real de producao (14/12/2026), chamando a RPC do proprio repo:
--
--   POST /rest/v1/rpc/gate_31_tenant_sem_indice  ->  9 tabelas
--
--     acessos_suspeitos, alertas_preditivos, asaas_customers, asaas_payments,
--     asaas_reconciliation_suggestions, auditoria_financeira, centros_custo,
--     configuracoes_duplicidade, divergencias_conciliacao
--
-- Todas tem RLS por empresa_id e nenhuma tem indice com empresa_id como PRIMEIRA
-- coluna. Indice cuja primeira coluna e outro campo nao ajuda a policy: o
-- predicado `empresa_id = <tenant>` nao consegue usar o indice, e cada consulta
-- do cliente vira Seq Scan na tabela inteira, com o custo crescendo junto com o
-- numero de tenants.
--
-- A migration NAO fixa a lista de criacao as cegas: para cada tabela ela confere
-- no catalogo se ja existe algum indice liderado por empresa_id (inclui o da
-- constraint/PK) e, se existir, nao cria nada. Assim o arquivo e idempotente e
-- nao produz indice redundante em ambiente que ja tenha sido corrigido a mao.
--
-- Sem CONCURRENTLY: o gateway transacional do Supabase recusa. As nove tabelas
-- estao na casa dos milhares de linhas, entao o lock de escrita e desprezivel.

DO $$
DECLARE
  tabelas text[] := ARRAY[
    'acessos_suspeitos',
    'alertas_preditivos',
    'asaas_customers',
    'asaas_payments',
    'asaas_reconciliation_suggestions',
    'auditoria_financeira',
    'centros_custo',
    'configuracoes_duplicidade',
    'divergencias_conciliacao'
  ];
  t          text;
  nome_idx   text;
  tem_coluna boolean;
  tem_idx    boolean;
BEGIN
  FOREACH t IN ARRAY tabelas LOOP
    SELECT EXISTS (
      SELECT 1
        FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name   = t
         AND column_name  = 'empresa_id'
    ) INTO tem_coluna;

    IF NOT tem_coluna THEN
      RAISE NOTICE 'gate 31: % nao tem coluna empresa_id, pulando', t;
      CONTINUE;
    END IF;

    SELECT EXISTS (
      SELECT 1
        FROM pg_index i
        JOIN pg_class     c ON c.oid = i.indrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = i.indkey[0]
       WHERE n.nspname = 'public'
         AND c.relname = t
         AND a.attname = 'empresa_id'
    ) INTO tem_idx;

    IF tem_idx THEN
      RAISE NOTICE 'gate 31: % ja tem indice liderado por empresa_id, pulando', t;
      CONTINUE;
    END IF;

    nome_idx := 'idx_' || t || '_empresa_id';

    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (empresa_id)', nome_idx, t);

    EXECUTE format(
      'COMMENT ON INDEX public.%I IS %L',
      nome_idx,
      'RLS por empresa_id sem indice liderado pela coluna faz a policy varrer a tabela inteira (gate 31, 14/12/2026).'
    );

    RAISE NOTICE 'gate 31: criado %', nome_idx;
  END LOOP;
END $$;