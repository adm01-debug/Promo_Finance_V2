-- Fase 4 do Bitrix24 — apaga as colunas e as tabelas `bitrix_*` que ficaram
-- inertes depois da substituicao nativa (registro_operacional + modulo de
-- tarefas, PR #1268).
--
-- Medido em producao (projeto bwwbeyolnnzppeuhgkcd, REST com service_role) em
-- 2026-12-21, antes desta migration:
--   * 6 tabelas de integracao: bitrix24_activities, bitrix24_tokens,
--     bitrix_oauth_tokens, bitrix_field_mappings, bitrix_sync_logs,
--     bitrix_webhook_events — todas com 0 linhas em producao. Unica excecao:
--     bitrix_field_mappings nasce no replay com o seed de 13 linhas da migration
--     20251214201733; so apaga se TODAS forem exatamente essas 13 (conferido
--     linha a linha contra o seed, qualquer diferenca aborta);
--   * bitrix24_stage_mappings NAO e apagada: desde 20261214100600 ela guarda o
--     status interno do titulo (status_interno <-> lalamove_status) e tem
--     gatilho proprio (fn_bitrix_stage_mappings_sync_status);
--   * todas as colunas de negocio com 0 valores preenchidos, com uma excecao
--     medida em 2026-12-23 no projeto bwwbeyolnnzppeuhgkcd:
--     elisao_tarefas_acionaveis.bitrix_sync_status tem 5 linhas
--     (todas de 2026-07-29) com o valor 'pendente' e bitrix_task_id NULL —
--     tarefas que ficaram na fila de uma sincronizacao que nunca rodou e
--     nunca chegaram ao Bitrix. Essa coluna so aceita 'pendente' e
--     'nao_sincronizado'; qualquer 'sincronizado'/'erro' aborta;
--   * as colunas notificacoes do Bitrix em alert_configurations
--     (notify_bitrix24_task = false em 100% das linhas, bitrix24_user_ids NULL).
-- As colunas de business que nunca existiram em producao (contas_pagar,
-- notas_fiscais, movimentacoes, transferencias, centros_custo, fornecedores,
-- contatos_financeiros, asaas_config, boletos.bitrix_sync_*) usam IF EXISTS:
-- elas so nascem no replay das migrations do zero.
--
-- Antes do DROP, cada tabela e cada coluna e conferida com um DO block que
-- aborta a migration (raise exception) se houver qualquer linha/valor
-- preenchido — nada e apagado sem a medicao bater com zero.
--
-- Ordem: colunas de negocio -> tabelas de integracao -> funcoes de gatilho.
--
-- Excecao medida: alert_configurations.notify_bitrix24_task nasce com
-- DEFAULT false, entao toda linha tem valor (false) e a guarda "tem valor
-- preenchido" dispararia no replay. Para essa coluna a guarda e o que importa
-- de verdade: nenhuma configuracao com o aviso LIGADO.

-- 1. Colunas de negocio ------------------------------------------------------
DO $$
DECLARE
  alvo record;
  n bigint;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('clientes',                 'bitrix_contact_id'),
      ('clientes',                 'bitrix_company_id'),
      ('contas_receber',           'bitrix_deal_id'),
      ('contas_receber',           'bitrix_activity_id'),
      ('contas_receber',           'bitrix_exportado_em'),
      ('contas_pagar',             'bitrix_activity_id'),
      ('boletos',                  'bitrix_id'),
      ('boletos',                  'bitrix_status'),
      ('boletos',                  'bitrix_task_id'),
      ('boletos',                  'bitrix_sync_status'),
      ('boletos',                  'bitrix_error_message'),
      ('anomalias_detectadas',     'bitrix_task_id'),
      ('elisao_tarefas_acionaveis','bitrix_task_id'),
      ('elisao_tarefas_acionaveis','bitrix_sync_status'),
      ('elisao_tarefas_acionaveis','bitrix_sync_erro'),
      ('sped_contabil_arquivos',   'bitrix_deal_id'),
      ('notas_fiscais',            'bitrix_deal_id'),
      ('movimentacoes',            'bitrix_deal_id'),
      ('transferencias',           'bitrix_deal_id'),
      ('centros_custo',            'bitrix_deal_id'),
      ('fornecedores',             'bitrix_company_id'),
      ('contatos_financeiros',     'bitrix_contact_id'),
      ('contatos_financeiros',     'bitrix_company_id'),
      ('alert_configurations',     'notify_bitrix24_task'),
      ('alert_configurations',     'bitrix24_user_ids'),
      ('asaas_config',             'bitrix_trigger_stage')
    ) AS t(tabela, coluna)
  LOOP
    CONTINUE WHEN to_regclass(format('public.%I', alvo.tabela)) IS NULL;
    CONTINUE WHEN NOT EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = alvo.tabela
         AND column_name = alvo.coluna
    );
    -- boolean com DEFAULT false carrega valor em toda linha; o que nao pode
    -- existir e configuracao que ainda aponte o aviso para o Bitrix24.
    IF alvo.coluna = 'notify_bitrix24_task' THEN
      EXECUTE format('SELECT count(*) FROM public.%I WHERE %I IS TRUE', alvo.tabela, alvo.coluna)
        INTO n;
    -- excecao medida em producao em 2026-12-23: 5 linhas de
    -- elisao_tarefas_acionaveis (todas de 2026-07-29) com
    -- bitrix_sync_status = 'pendente' e bitrix_task_id NULL — ficaram
    -- esperando uma sincronizacao que nunca aconteceu e nunca chegaram ao
    -- Bitrix. Nenhum codigo le essa coluna (so migrations antigas). O que nao
    -- pode existir e uma tarefa que tenha ido ao Bitrix: bitrix_task_id,
    -- bitrix_sync_erro e bitrix_sync_status = 'sincronizado' continuam
    -- abortando se aparecer qualquer linha.
    ELSIF alvo.tabela = 'elisao_tarefas_acionaveis'
          AND alvo.coluna = 'bitrix_sync_status' THEN
      EXECUTE format($f$
        SELECT count(*) FROM public.%I
         WHERE %I IS NOT NULL
           AND %I <> 'pendente'
           AND %I <> 'nao_sincronizado'
      $f$, alvo.tabela, alvo.coluna, alvo.coluna, alvo.coluna)
        INTO n;
    ELSE
      EXECUTE format('SELECT count(*) FROM public.%I WHERE %I IS NOT NULL', alvo.tabela, alvo.coluna)
        INTO n;
    END IF;
    IF n > 0 THEN
      RAISE EXCEPTION 'bitrix24 fase 4: %.% tem % linha(s) preenchida(s); nao apagar sem backfill',
        alvo.tabela, alvo.coluna, n;
    END IF;
    EXECUTE format('ALTER TABLE public.%I DROP COLUMN IF EXISTS %I', alvo.tabela, alvo.coluna);
  END LOOP;
END
$$;

-- 2. Tabelas de integracao ---------------------------------------------------
DO $$
DECLARE
  alvo text;
  n bigint;
  n_seed bigint;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'bitrix24_activities',
    'bitrix24_tokens',
    'bitrix_oauth_tokens',
    'bitrix_field_mappings',
    'bitrix_sync_logs',
    'bitrix_webhook_events'
  ]
  LOOP
    CONTINUE WHEN to_regclass(format('public.%I', alvo)) IS NULL;
    EXECUTE format('SELECT count(*) FROM public.%I', alvo) INTO n;
    -- Unica excecao: bitrix_field_mappings nasce no replay com as 13 linhas do
    -- seed da migration 20251214201733 (mapeamento de campos do CRM legado).
    -- Em producao a tabela mediu 0 linhas. Se TODAS as linhas forem exatamente
    -- esse seed, elas somem junto com a tabela; qualquer linha diferente aborta.
    IF alvo = 'bitrix_field_mappings' AND n > 0 THEN
      IF n = 13 THEN
        SELECT count(*) INTO n_seed FROM (
          SELECT entidade::text, campo_bitrix::text, campo_sistema::text, ativo, obrigatorio
            FROM public.bitrix_field_mappings
          EXCEPT
          SELECT * FROM (VALUES
            ('deal', 'ID', 'bitrix_deal_id', true, true),
            ('deal', 'TITLE', 'descricao', true, true),
            ('deal', 'OPPORTUNITY', 'valor', true, true),
            ('deal', 'CLOSEDATE', 'data_vencimento', true, false),
            ('deal', 'COMPANY_ID', 'cliente_id', true, false),
            ('contact', 'ID', 'bitrix_id', true, true),
            ('contact', 'NAME', 'razao_social', true, true),
            ('contact', 'EMAIL', 'email', true, false),
            ('contact', 'PHONE', 'telefone', true, false),
            ('company', 'ID', 'bitrix_id', true, true),
            ('company', 'TITLE', 'razao_social', true, true),
            ('company', 'EMAIL', 'email', true, false),
            ('company', 'PHONE', 'telefone', true, false)
          ) AS seed(entidade, campo_bitrix, campo_sistema, ativo, obrigatorio)
        ) AS fora_do_seed;
      ELSE
        n_seed := 1;
      END IF;
      IF n_seed > 0 THEN
        RAISE EXCEPTION 'bitrix24 fase 4: bitrix_field_mappings tem % linha(s) alem do seed de 20251214201733; nao apagar sem backfill', n;
      END IF;
      DELETE FROM public.bitrix_field_mappings;
    ELSIF n > 0 THEN
      RAISE EXCEPTION 'bitrix24 fase 4: tabela % tem % linha(s); nao apagar sem backfill', alvo, n;
    END IF;
    EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', alvo);
  END LOOP;
END
$$;

-- trigger_bitrix24_sync e legado sem gatilho ligado (referencia bitrix24_sync,
-- tabela que nao existe) e some aqui. A funcao de sincronizacao das stage
-- mappings fica: a tabela continua viva como catalogo de status interno.
DROP FUNCTION IF EXISTS public.trigger_bitrix24_sync() CASCADE;
