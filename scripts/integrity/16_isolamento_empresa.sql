-- 16_isolamento_empresa.sql — inventário do isolamento multi-empresa (achado ACH-DB-01).
--
-- Métrica binária: tabela `public` que tem coluna `empresa_id` e cuja lista de
-- policies não cita `empresa_acessivel(` em `qual` nem em `with_check`.
-- Tabela que já cita o predicado sai da lista, mesmo que ainda tenha policies
-- legadas — nesse caso o que fecha a etapa de lote é a contagem dupla (etapa 004).
--
-- `empresa_acessivel(` dentro de `EXISTS (...)` conta como citação (o casamento
-- é textual), então sub-tabelas que delegam o isolamento à tabela-mãe ficam
-- fora do inventário pelo mesmo critério do achado.
--
-- Baseline: 51 tabelas fora do predicado, medido em produção (projeto
-- bwwbeyolnnzppeuhgkcd) em 2026-12-03. Baixou para 42 com o piloto da etapa
-- 002 (`movimentacoes`) e para 8 com os lotes 1 e 2 (etapas 009-013), medidos no replay em 2026-12-04. O plano citava 58 tabelas medidas em
-- 2026-11-22; a diferença está registrada em `docs/qa/05-PROGRESSO.md` (etapa
-- 001). Esta assertion é de inventário: o valor `expected` acompanha o número
-- medido e deve cair conforme as etapas de lote fecharem cada tabela.
--
-- As 8 restantes foram triadas uma a uma e NAO sao vazamento de tenant:
--   * integration_secrets -- policy USING(false), acesso so por service_role
--     (edge function), nenhum caminho para usuario final.
--   * kpis_operacionais, sessoes_conciliacao, user_filter_presets,
--     logs_baixa_automatica -- isoladas por user_id = auth.uid(), escopo de
--     dono do registro, mais restritivo que empresa; correto por desenho.
--   * bitrix24_stage_mappings, query_telemetry, scim_tokens -- so
--     has_role(...,'admin'|'manager'), catalogo operacional global, nao
--     guardam dado de cliente.
-- Fechar essas 8 exigiria mudar o desenho da tabela, nao a policy: a lista fica
-- fixa nesse numero e e este o valor que a etapa 014 (gate bloqueante) usa.
--
-- 2026-12-06 (etapa 014): caiu de 8 para 7 porque
-- 20261209120000_rls_owner_policies_com_empresa.sql criou a policy
-- "Owner manage sessoes" com empresa_acessivel(empresa_id) em
-- sessoes_conciliacao. O numero e lido do REPLAY (esquema candidato), nunca de
-- producao: medir producao daria 51 tabelas ate o dono aplicar a fila de
-- migrations, e um gate que nasce vermelho por definicao acaba desligado.
--
-- 2026-12-07: caiu de 7 para 6 porque 20261213110000_rls_admin_escopo_empresa_gate25.sql
-- (linhas 56-64) reescreveu as tres policies de query_telemetry com
-- empresa_acessivel(empresa_id). Medido no Replay das migrations do zero (run
-- 47876785023, gate "isolamento multi-empresa (replay)"), que listou exatamente
-- bitrix24_stage_mappings, integration_secrets, kpis_operacionais,
-- logs_baixa_automatica, scim_tokens e user_filter_presets.
-- logs_baixa_automatica, scim_tokens e user_filter_presets — todas ja triadas
-- acima como corretas por desenho.
--
-- 2026-12-27: caiu de 6 para 4 porque 20261229160000_escopo_de_empresa_nas_regras.sql
-- soma empresa_acessivel(empresa_id) em kpis_operacionais e user_filter_presets.
-- E de 4 para 3 porque 20261229160100_escopo_do_administrador.sql faz o mesmo em scim_tokens.
\pset format unaligned
\pset tuples_only on
\pset fieldsep '\t'

WITH tab AS (
  SELECT c.table_name
  FROM information_schema.columns c
  JOIN information_schema.tables t
    ON t.table_schema = c.table_schema
   AND t.table_name = c.table_name
   AND t.table_type = 'BASE TABLE'
  WHERE c.table_schema = 'public'
    AND c.column_name = 'empresa_id'
),
fora_do_predicado AS (
  SELECT tab.table_name
  FROM tab
  JOIN pg_policies p
    ON p.schemaname = 'public'
   AND p.tablename = tab.table_name
  GROUP BY tab.table_name
  HAVING max(
    CASE
      WHEN COALESCE(p.qual, '') LIKE '%empresa_acessivel(%'
        OR COALESCE(p.with_check, '') LIKE '%empresa_acessivel(%'
      THEN 1 ELSE 0
    END
  ) = 0
)
SELECT
  'rls.empresa_id_fora_do_predicado_unico'::text AS check,
  count(*)::text AS actual,
  '3'::text AS expected,
  CASE WHEN count(*) = 3 THEN 'pass' ELSE 'fail' END AS veredito,
  COALESCE(
    string_agg(table_name, ', ' ORDER BY table_name),
    'nenhuma tabela fora do predicado'
  )::text AS detail
FROM fora_do_predicado;
