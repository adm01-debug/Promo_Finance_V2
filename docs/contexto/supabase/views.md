# Views


## public.evento_fila_motivos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros, public.evento_publicacao_falha, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT 'sem_destino'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(f.criado_em) AS mais_antiga
   FROM evento_publicacao_falha f
  WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL
  GROUP BY 'sem_destino'::text
UNION ALL
 SELECT 'entrega_morta'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'morto'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'entrega_com_erro'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'erro'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'inbox_com_erro'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(x.primeiro_em) AS mais_antiga
   FROM evento_inbox_erros x
  WHERE x.resolvido_em IS NULL
 HAVING count(*) > 0
UNION ALL
 SELECT 'sem_tratador'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(i.recebido_em) AS mais_antiga
   FROM evento_inbox i
  WHERE i.processado_em IS NULL AND i.motivo = 'sem_tratador'::text
 HAVING count(*) > 0;
```

## public.evento_fila_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.evento_publicacao_falha, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
    count(*) FILTER (WHERE e.status = 'pendente'::text) AS pendentes,
    count(*) FILTER (WHERE (e.status = ANY (ARRAY['erro'::text, 'enviando'::text])) AND e.ultimo_erro IS NOT NULL) AS com_erro,
    count(*) FILTER (WHERE e.status = 'morto'::text) AS mortos,
    ( SELECT count(*) AS count
           FROM evento_publicacao_falha f
          WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL) AS sem_destino,
    COALESCE(round(EXTRACT(epoch FROM now() - min(o.ocorrido_em) FILTER (WHERE e.status = ANY (ARRAY['pendente'::text, 'erro'::text, 'enviando'::text]))) / 60.0, 2), 0::numeric) AS idade_minutos
   FROM evento_destinos d
     LEFT JOIN outbox_entregas e ON e.destino = d.nome
     LEFT JOIN outbox o ON o.evento_id = e.evento_id
  GROUP BY d.nome, d.ativo;
```

## public.evento_inbox_sem_tratador (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo,
    origem,
    count(*) AS quantidade,
    min(recebido_em) AS mais_antigo,
    max(recebido_em) AS mais_recente
   FROM evento_inbox i
  WHERE processado_em IS NULL AND (motivo = 'sem_tratador'::text OR (EXISTS ( SELECT 1
           FROM evento_inbox_erros x
          WHERE x.evento_id = i.evento_id AND x.resolvido_em IS NULL AND x.erro ~~ 'tipo_nao_tratado%'::text)))
  GROUP BY tipo, origem;
```

## public.evento_rota_entrada (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox |
| populada | n/a |
| comentário |  |


```sql
SELECT origem,
    max(recebido_em) AS ultimo_teste_recebido_em,
    count(*) AS testes_recebidos
   FROM evento_inbox i
  WHERE tipo = 'kit.rota.teste'::text
  GROUP BY origem;
```

## public.evento_rota_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
        CASE
            WHEN NOT d.ativo THEN 'desligado'::text
            WHEN t.status IS NULL THEN 'sem_teste'::text
            WHEN t.status = 'entregue'::text THEN 'ok'::text
            WHEN (t.status = ANY (ARRAY['pendente'::text, 'enviando'::text])) AND t.ultimo_erro IS NULL THEN 'aguardando'::text
            ELSE 'falhando'::text
        END AS situacao,
    t.pedido_em AS ultimo_teste_em,
    t.status AS ultimo_teste_status,
    t.entregue_em AS ultimo_teste_entregue_em,
    t.ultimo_erro AS ultimo_teste_erro,
    r.ultima_entrega_real_em
   FROM evento_destinos d
     LEFT JOIN LATERAL ( SELECT o.ocorrido_em AS pedido_em,
            e.status,
            e.entregue_em,
            e.ultimo_erro
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND o.tipo = 'kit.rota.teste'::text
          ORDER BY o.ocorrido_em DESC
         LIMIT 1) t ON true
     LEFT JOIN LATERAL ( SELECT max(e.entregue_em) AS ultima_entrega_real_em
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND e.status = 'entregue'::text AND o.tipo <> 'kit.rota.teste'::text) r ON true;
```

## public.extratos_bancarios_importados (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.extrato_bancario |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    user_id,
    conta_bancaria_id,
    data,
    descricao,
    valor,
    tipo,
    numero_documento,
    numero_documento_banco,
    codigo_transacao,
    arquivo_origem,
    importado_de,
    importado_em,
    linha_arquivo,
    hash_transacao,
    saldo,
    conciliado,
    created_at
   FROM extrato_bancario;
```

## public.mv_performance_alerts_weekly (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.performance_alerts |
| populada | sim |
| comentário |  |


```sql
WITH weekly AS (
         SELECT date_trunc('week'::text, performance_alerts.created_at)::date AS week_start,
            performance_alerts.source,
            performance_alerts.severity,
            count(*) AS alert_count,
            count(DISTINCT performance_alerts.alert_key) AS distinct_keys,
            round(avg(NULLIF(performance_alerts.current_value, 0::numeric)), 2) AS avg_current_ms,
            round(max(performance_alerts.current_value), 2) AS max_current_ms,
            round(avg(NULLIF(performance_alerts.ratio, 0::numeric)), 2) AS avg_ratio,
            round(max(performance_alerts.ratio), 2) AS max_ratio,
            sum(COALESCE(performance_alerts.sample_count, 0)) AS total_samples
           FROM performance_alerts
          WHERE performance_alerts.created_at > (now() - '90 days'::interval)
          GROUP BY (date_trunc('week'::text, performance_alerts.created_at)::date), performance_alerts.source, performance_alerts.severity
        )
 SELECT week_start,
    source,
    severity,
    alert_count,
    distinct_keys,
    avg_current_ms,
    max_current_ms,
    avg_ratio,
    max_ratio,
    total_samples,
    round((alert_count::numeric - lag(alert_count) OVER (PARTITION BY source, severity ORDER BY week_start)::numeric) / NULLIF(lag(alert_count) OVER (PARTITION BY source, severity ORDER BY week_start), 0)::numeric * 100::numeric, 1) AS delta_pct_vs_prev_week,
    now() AS refreshed_at
   FROM weekly
  ORDER BY week_start DESC, source, severity;
```

## public.tarefa_inbox_sem_tratador (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.tarefa_inbox |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo,
    origem,
    count(*) AS quantidade,
    min(recebido_em) AS mais_antigo,
    max(recebido_em) AS mais_recente
   FROM tarefa_inbox i
  WHERE processado_em IS NULL AND (resultado ->> 'sem_tratador'::text) = 'true'::text
  GROUP BY tipo, origem;
```

## public.v_sefaz_observability (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.integrity_alerts, public.nfe_recebidas, public.sefaz_dfe_cursor |
| populada | n/a |
| comentário |  |


```sql
SELECT c.cnpj,
    c.ambiente,
    c.ultimo_nsu,
    c.max_nsu,
    c.ultima_consulta,
    c.ultimo_status,
    c.circuit_open,
    c.retry_count,
    c.next_run_at,
    EXTRACT(epoch FROM now() - c.ultima_consulta)::integer AS seconds_since_last,
    COALESCE(n.nfe_24h, 0::bigint) AS nfe_24h,
    COALESCE(n.nfe_7d, 0::bigint) AS nfe_7d,
    COALESCE(a.open_alerts, 0::bigint) AS open_alerts
   FROM sefaz_dfe_cursor c
     LEFT JOIN LATERAL ( SELECT count(*) FILTER (WHERE r.created_at > (now() - '24:00:00'::interval)) AS nfe_24h,
            count(*) FILTER (WHERE r.created_at > (now() - '7 days'::interval)) AS nfe_7d
           FROM nfe_recebidas r
          WHERE r.cnpj_destinatario = c.cnpj AND r.ambiente = c.ambiente) n ON true
     LEFT JOIN LATERAL ( SELECT count(*) AS open_alerts
           FROM integrity_alerts ia
          WHERE ia.domain = 'nfe_sefaz'::text AND ia.resolved_at IS NULL AND (ia.metadata ->> 'cnpj'::text) = c.cnpj) a ON true;
```

## public.v_table_bloat (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | pg_catalog.pg_stat_user_tables |
| populada | n/a |
| comentário |  |


```sql
SELECT schemaname,
    relname AS table_name,
    n_live_tup AS live_rows,
    n_dead_tup AS dead_rows,
        CASE
            WHEN (n_live_tup + n_dead_tup) > 0 THEN round(n_dead_tup::numeric / (n_live_tup + n_dead_tup)::numeric * 100::numeric, 2)
            ELSE 0::numeric
        END AS dead_ratio_pct,
    pg_size_pretty(pg_total_relation_size(relid::regclass)) AS total_size_pretty,
    pg_total_relation_size(relid::regclass) AS total_size_bytes,
    pg_size_pretty(pg_relation_size(relid::regclass)) AS table_size_pretty,
    last_vacuum,
    last_autovacuum,
    last_analyze,
    last_autoanalyze,
    vacuum_count,
    autovacuum_count,
    analyze_count,
    autoanalyze_count
   FROM pg_stat_user_tables
  WHERE schemaname = 'public'::name;
```

## public.vw_auditoria_tributaria_recente (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.auditoria_tributaria, public.empresas, public.profiles |
| populada | n/a |
| comentário |  |


```sql
SELECT a.id,
    a.empresa_id,
    e.razao_social AS empresa_nome,
    a.user_id,
    p.full_name AS user_nome,
    a.user_email,
    a.acao,
    a.entidade_tipo,
    a.entidade_id,
    a.payload_anterior,
    a.payload_novo,
    a.criado_em
   FROM auditoria_tributaria a
     LEFT JOIN empresas e ON e.id = a.empresa_id
     LEFT JOIN profiles p ON p.user_id = a.user_id
  ORDER BY a.criado_em DESC
 LIMIT 500;
```

## public.vw_contas_pagar_painel (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.centros_custo, public.contas_bancarias, public.contas_pagar, public.fornecedores, public.pagamento_solicitado_parcelas, public.pagamentos_nao_realizados |
| populada | n/a |
| comentário | Painel de contas a pagar. Exclui títulos com deleted_at (D1-CP-08). RB-011: prioridade_pagamento (urgente/diaria, do pedido do Supply), ordem_fila (0 urgente em aberto, 1 diária em aberto, 2 o resto) e nao_realizado_motivo (ocorrência aberta). |


```sql
SELECT cp.id,
    cp.descricao,
    cp.valor,
    cp.data_vencimento,
    cp.data_pagamento,
    cp.status,
    cp.fornecedor_id,
    cp.user_id,
    cp.created_at,
    cp.updated_at,
    cp.empresa_id,
    cp.categoria_id,
    cp.centro_custo_id,
    cp.forma_pagamento,
    cp.conta_bancaria_id,
    cp.numero_documento,
    cp.observacoes,
    cp.valor_pago,
    cp.juros,
    cp.multa,
    cp.desconto,
    cp.recorrente,
    cp.parcela_atual,
    cp.total_parcelas,
    cp.anexo_url,
    cp.metadata,
    cp.categoria,
    cp.fornecedor_nome,
    cp.categoria_nome,
    cp.centro_resultado,
    cp.aprovado_por,
    cp.tipo_cobranca,
    f.razao_social AS fornecedor_razao_social,
    f.nome_fantasia AS fornecedor_nome_fantasia,
    COALESCE(cp.fornecedor_nome, f.razao_social::text, 'Fornecedor não identificado'::text) AS fornecedor_nome_display,
    cc.nome AS centro_custo_nome,
    cb.banco AS conta_bancaria_nome,
    psp.prioridade AS prioridade_pagamento,
        CASE
            WHEN cp.status::text = ANY (ARRAY['pago'::text, 'cancelado'::text]) THEN 2
            WHEN psp.prioridade = 'urgente'::text THEN 0
            WHEN psp.prioridade = 'diaria'::text THEN 1
            ELSE 2
        END::smallint AS ordem_fila,
    nr.motivo AS nao_realizado_motivo
   FROM contas_pagar cp
     LEFT JOIN fornecedores f ON cp.fornecedor_id = f.id
     LEFT JOIN centros_custo cc ON cp.centro_custo_id = cc.id
     LEFT JOIN contas_bancarias cb ON cp.conta_bancaria_id = cb.id
     LEFT JOIN pagamento_solicitado_parcelas psp ON psp.conta_pagar_id = cp.id
     LEFT JOIN pagamentos_nao_realizados nr ON nr.conta_pagar_id = cp.id AND nr.resolvido_em IS NULL
  WHERE cp.deleted_at IS NULL;
```

## public.vw_contas_receber_painel (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.centros_custo, public.clientes, public.contas_bancarias, public.contas_receber |
| populada | n/a |
| comentário | Painel de contas a receber. Exclui títulos com deleted_at (D1-CR-14). |


```sql
SELECT cr.id,
    cr.descricao,
    cr.valor,
    cr.data_vencimento,
    cr.data_recebimento,
    cr.status,
    cr.cliente_id,
    cr.user_id,
    cr.created_at,
    cr.updated_at,
    cr.empresa_id,
    cr.categoria_id,
    cr.centro_custo_id,
    cr.forma_recebimento,
    cr.conta_bancaria_id,
    cr.numero_documento,
    cr.observacoes,
    cr.valor_recebido,
    cr.juros,
    cr.multa,
    cr.desconto,
    cr.recorrente,
    cr.parcela_atual,
    cr.total_parcelas,
    cr.anexo_url,
    cr.score,
    cr.metadata,
    cr.cliente_nome,
    cr.etapa_cobranca,
    cr.tipo_cobranca,
    cr.numero_parcela_atual,
    cr.valor_desconto,
        CASE
            WHEN pode_ver_dado_sensivel() THEN cr.chave_pix
            ELSE mascarar_chave_pix(cr.chave_pix)
        END AS chave_pix,
    cr.data_emissao,
    cr.categoria_nome,
    cl.razao_social AS cliente_razao_social,
    cl.nome_fantasia AS cliente_nome_fantasia,
    COALESCE(cr.cliente_nome, cl.razao_social, 'Cliente não identificado'::text) AS cliente_nome_display,
    cc.nome AS centro_custo_nome,
    cb.banco AS conta_bancaria_nome
   FROM contas_receber cr
     LEFT JOIN clientes cl ON cr.cliente_id = cl.id
     LEFT JOIN centros_custo cc ON cr.centro_custo_id = cc.id
     LEFT JOIN contas_bancarias cb ON cr.conta_bancaria_id = cb.id
  WHERE cr.deleted_at IS NULL;
```

## public.vw_dre_mensal (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.faturamento_mensal |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    ano,
    mes,
    receita_bruta,
    receita_servicos,
    receita_vendas,
    valor_impostos AS total_tributos,
    impostos_federais,
    impostos_municipais,
    round(
        CASE
            WHEN receita_bruta > 0::numeric THEN valor_impostos / receita_bruta * 100::numeric
            ELSE 0::numeric
        END, 2) AS carga_tributaria_pct
   FROM faturamento_mensal fm;
```

## public.vw_dso_aging (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contas_receber |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    cliente_id,
    cliente_nome,
    sum(valor) AS valor_total,
    count(*) AS qtd_titulos,
    avg(dias_vencido) AS dias_vencido_medio,
    faixa_aging
   FROM ( SELECT cr.empresa_id,
            cr.cliente_id,
            cr.cliente_nome,
            cr.valor,
            CURRENT_DATE - cr.data_vencimento AS dias_vencido,
                CASE
                    WHEN (CURRENT_DATE - cr.data_vencimento) <= 30 THEN '0-30'::text
                    WHEN (CURRENT_DATE - cr.data_vencimento) <= 60 THEN '31-60'::text
                    WHEN (CURRENT_DATE - cr.data_vencimento) <= 90 THEN '61-90'::text
                    ELSE '90+'::text
                END AS faixa_aging
           FROM contas_receber cr
          WHERE cr.status::text <> 'recebido'::text) sub
  GROUP BY empresa_id, cliente_id, cliente_nome, faixa_aging;
```

## public.vw_edge_health (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.edge_function_logs |
| populada | n/a |
| comentário |  |


```sql
SELECT function_name,
    count(*) AS total_calls,
    count(*) FILTER (WHERE level = 'error'::text OR error_message IS NOT NULL OR status_code >= 500) AS error_count,
    round(100.0 * count(*) FILTER (WHERE level = 'error'::text OR error_message IS NOT NULL OR status_code >= 500)::numeric / NULLIF(count(*), 0)::numeric, 2) AS error_rate_pct,
    round(percentile_cont(0.5::double precision) WITHIN GROUP (ORDER BY (duration_ms::double precision))::numeric, 2) AS p50_ms,
    round(percentile_cont(0.95::double precision) WITHIN GROUP (ORDER BY (duration_ms::double precision))::numeric, 2) AS p95_ms,
    max(created_at) AS last_call_at
   FROM edge_function_logs l
  WHERE created_at >= (now() - '24:00:00'::interval) AND (event = ANY (ARRAY['request_end'::text, 'request_error'::text]))
  GROUP BY function_name;
```

## public.vw_fluxo_caixa (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contas_pagar, public.contas_receber, public.empresas |
| populada | n/a |
| comentário |  |


```sql
SELECT e.id AS empresa_id,
    d.dia::date AS dia,
    COALESCE(r.valor, 0::numeric) AS receitas_previstas,
    COALESCE(p.valor, 0::numeric) AS despesas_previstas,
    COALESCE(r.valor, 0::numeric) - COALESCE(p.valor, 0::numeric) AS saldo_dia
   FROM empresas e
     CROSS JOIN generate_series(CURRENT_DATE::timestamp without time zone, (CURRENT_DATE + 90)::timestamp without time zone, '1 day'::interval) d(dia)
     LEFT JOIN ( SELECT contas_receber.empresa_id,
            contas_receber.data_vencimento AS dia,
            sum(contas_receber.valor - COALESCE(contas_receber.valor_recebido, 0::numeric)) AS valor
           FROM contas_receber
          WHERE (contas_receber.status::text <> ALL (ARRAY['pago'::text, 'recebido'::text, 'cancelado'::text])) AND contas_receber.deleted_at IS NULL
          GROUP BY contas_receber.empresa_id, contas_receber.data_vencimento) r ON r.empresa_id = e.id AND r.dia = d.dia::date
     LEFT JOIN ( SELECT contas_pagar.empresa_id,
            contas_pagar.data_vencimento AS dia,
            sum(contas_pagar.valor - COALESCE(contas_pagar.valor_pago, 0::numeric)) AS valor
           FROM contas_pagar
          WHERE (contas_pagar.status::text <> ALL (ARRAY['pago'::text, 'cancelado'::text])) AND contas_pagar.deleted_at IS NULL
          GROUP BY contas_pagar.empresa_id, contas_pagar.data_vencimento) p ON p.empresa_id = e.id AND p.dia = d.dia::date;
```

## public.vw_fluxo_caixa_diario (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.movimentacoes |
| populada | n/a |
| comentário | Realizado por empresa e dia, a partir de movimentacoes (mesma agregacao de obter_totais_movimentacoes; transferencias ficam de fora para nao contar duas vezes). Etapa 135. |


```sql
SELECT md5(empresa_id::text || dia::text)::uuid AS id,
    empresa_id,
    dia,
    entradas_reais,
    saidas_reais,
    entradas_reais - saidas_reais AS saldo_final
   FROM ( SELECT movimentacoes.empresa_id,
            movimentacoes.data_movimentacao::date AS dia,
            COALESCE(sum(movimentacoes.valor) FILTER (WHERE movimentacoes.tipo = 'entrada'::text), 0::numeric) AS entradas_reais,
            COALESCE(sum(movimentacoes.valor) FILTER (WHERE movimentacoes.tipo = 'saida'::text), 0::numeric) AS saidas_reais
           FROM movimentacoes
          WHERE movimentacoes.deleted_at IS NULL AND movimentacoes.origem IS DISTINCT FROM 'transferencia'::text AND movimentacoes.estorno_de IS NULL AND movimentacoes.conta_pagar_desfeita_id IS NULL
          GROUP BY movimentacoes.empresa_id, (movimentacoes.data_movimentacao::date)) m;
```

## public.vw_frontend_performance_24h (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.frontend_performance_logs |
| populada | n/a |
| comentário |  |


```sql
SELECT metric_name,
    avg(value) AS avg_value,
    count(*) AS count
   FROM frontend_performance_logs
  WHERE created_at >= (now() - '24:00:00'::interval)
  GROUP BY metric_name;
```

## public.vw_gastos_centro_custo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contas_pagar |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    categoria,
    date_trunc('month'::text, data_vencimento::timestamp with time zone) AS mes,
    sum(valor) AS total_gasto
   FROM contas_pagar cp
  WHERE status::text = 'pago'::text
  GROUP BY empresa_id, categoria, (date_trunc('month'::text, data_vencimento::timestamp with time zone));
```

## public.vw_metricas_cobranca (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contas_receber |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    date_trunc('month'::text, data_vencimento::timestamp with time zone) AS mes,
    count(*) AS total_titulos,
    count(*) FILTER (WHERE status::text = ANY (ARRAY['pago'::text, 'recebido'::text])) AS titulos_recebidos,
    count(*) FILTER (WHERE status::text <> ALL (ARRAY['pago'::text, 'recebido'::text, 'cancelado'::text])) AS titulos_pendentes,
    round(count(*) FILTER (WHERE status::text = ANY (ARRAY['pago'::text, 'recebido'::text]))::numeric * 100.0 / NULLIF(count(*) FILTER (WHERE status::text <> ALL (ARRAY['pago'::text, 'recebido'::text, 'cancelado'::text])), 0)::numeric, 2) AS taxa_recebimento_pct,
    sum(valor) AS valor_total,
    sum(valor) FILTER (WHERE status::text = ANY (ARRAY['pago'::text, 'recebido'::text])) AS valor_recebido,
    avg(COALESCE(data_recebimento, CURRENT_DATE) - data_vencimento) FILTER (WHERE status::text = ANY (ARRAY['pago'::text, 'recebido'::text])) AS prazo_medio_recebimento
   FROM contas_receber cr
  WHERE deleted_at IS NULL
  GROUP BY empresa_id, (date_trunc('month'::text, data_vencimento::timestamp with time zone));
```

## public.vw_navegacao_7d (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.frontend_performance_logs |
| populada | n/a |
| comentário |  |


```sql
SELECT url,
    count(*) AS visitas,
    avg(value) AS permanencia_media_ms
   FROM frontend_performance_logs
  WHERE metric_name = 'nav_page_view'::text AND created_at >= (now() - '7 days'::interval)
  GROUP BY url
  ORDER BY (count(*)) DESC;
```

## public.vw_navegacao_voltar_7d (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.frontend_performance_logs |
| populada | n/a |
| comentário |  |


```sql
SELECT url AS origem,
    rating AS metodo,
    count(*) AS voltas
   FROM frontend_performance_logs
  WHERE metric_name = 'nav_back'::text AND created_at >= (now() - '7 days'::interval)
  GROUP BY url, rating
  ORDER BY (count(*)) DESC;
```

## public.vw_saldos_contas (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contas_bancarias, public.empresas |
| populada | n/a |
| comentário |  |


```sql
SELECT e.id AS empresa_id,
    cb.id AS conta_bancaria_id,
    cb.banco,
    cb.agencia,
    cb.numero_conta,
    cb.tipo_conta,
    cb.saldo_atual
   FROM empresas e
     JOIN contas_bancarias cb ON cb.empresa_id = e.id;
```

## public.vw_transferencias_painel (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.asaas_transfers, public.empresas |
| populada | n/a |
| comentário |  |


```sql
SELECT t.id,
    t.empresa_id,
    e.razao_social,
    t.asaas_id,
    t.valor,
    t.status,
    t.tipo_chave,
        CASE
            WHEN pode_ver_dado_sensivel() THEN t.chave_pix
            ELSE mascarar_chave_pix(t.chave_pix)
        END AS chave_pix,
    t.descricao,
    t.created_at,
    t.updated_at
   FROM asaas_transfers t
     LEFT JOIN empresas e ON e.id = t.empresa_id;
```

## public.vw_tributario_dashboard (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.apuracoes_tributarias, public.empresas |
| populada | n/a |
| comentário |  |


```sql
SELECT e.id AS empresa_id,
    e.razao_social,
    COALESCE(e.regime_tributario, 'nao_informado'::text) AS regime_tributario,
    at_.ano,
    at_.mes,
    at_.competencia,
    COALESCE(at_.total_geral, 0::numeric) AS total_tributos,
    COALESCE(at_.total_tributos_novos, 0::numeric) AS tributos_novos,
    COALESCE(at_.total_tributos_residuais, 0::numeric) AS tributos_residuais,
    COALESCE(at_.cbs_a_pagar, 0::numeric) AS cbs,
    COALESCE(at_.ibs_a_pagar, 0::numeric) AS ibs,
    COALESCE(at_.is_a_pagar, 0::numeric) AS imposto_seletivo,
    at_.status AS status_apuracao
   FROM empresas e
     LEFT JOIN apuracoes_tributarias at_ ON at_.empresa_id = e.id
  WHERE e.id IS NOT NULL;
```

## public.vw_webhooks_recentes (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.webhooks_log |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    source AS endpoint,
    event_type AS evento,
    status AS status_code,
    created_at,
    error_message,
    attempts
   FROM webhooks_log wl
  ORDER BY created_at DESC
 LIMIT 100;
```
