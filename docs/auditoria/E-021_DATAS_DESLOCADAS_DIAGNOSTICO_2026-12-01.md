# E-021 — Diagnóstico das datas gravadas com deslocamento de fuso (2026-12-01)

**Status:** executado em 01/12/2026 no banco oficial `bwwbeyolnnzppeuhgkcd` (MCP
`SUPABASE - PROMO FINANCE V2 - MCP`, `supabase_db_query`, só `SELECT`). **Nenhuma linha afetada
pelo bug de fuso em nenhum dos 5 caminhos** — não há o que corrigir no banco hoje. Nada foi
alterado. Qualquer `UPDATE` futuro é decisão do dono (AGENTS.md, regra 6.6).

## Resultado (01/12/2026)

| Caminho                                           | Linhas na tabela                               | Afetadas pelo bug | Observação                                                                                                                                                                                 |
| ------------------------------------------------- | ---------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1/1b. Parcelas de acordo                          | `acordos_parcelamento` 0, `parcelas_acordo` 0  | **0**             | Bloco 1 rodado: 0 linhas por classe; amostra 1b vazia (nenhuma parcela a listar).                                                                                                          |
| 2. Quitação de acordo com "amanhã"                | `contas_receber` com `acordo_rateio`: 0        | **0**             | Bloco 2 rodado: 0 linhas.                                                                                                                                                                  |
| 3. Oportunidade de elisão com "amanhã"            | `oportunidades_elisao`: 4                      | **0**             | As 4 (empresa `610db558…`) têm `data_identificacao` 25/08/2026 e `created_at` 29/07/2026 14:17 UTC: carga única (mesmo timestamp), não gravação pela tela; diferença de 27 dias, não de 1. |
| 4. Retenção com vencimento = fato − 1 dia         | `retencoes_fonte`: 14                          | **0**             | 8 com vencimento = fato gerador + 5 ou + 10 dias (`outra_regra`), 6 sem `data_vencimento`/`tipo_retencao` (criadas em 28/07 às 19:09 e 19:16 UTC, em lote de 3). Nenhuma com fato − 1.     |
| 5. Operação de 01/01 com alíquota do ano anterior | `operacoes_tributaveis`: 8 (06/2026 a 08/2026) | **0**             | Nenhuma operação com `data_operacao` em 01/01. Todas as 8 gravaram CBS 0,009 / IBS 0,001 (alíquotas de 2026).                                                                              |

Amostra de 50 linhas: não há linha fora da classe correta em nenhum caminho, então a amostra é
vazia. As linhas lidas dos caminhos 3, 4 e 5 estão resumidas na tabela acima.

Como reexecutar: os blocos abaixo são somente leitura e rodam pelo MCP (`supabase_db_query`).
Até o E-022 chegar a produção, os caminhos 4 (toda retenção criada pela tela) e 5 (operação
lançada em 01/01) continuam gravando com o bug: reexecutar os blocos 4 e 5 depois do deploy.

## Por que existe

Até o E-017 (commit `51c04e22`, 28/11/2026), o E-023 (commit `851e9cb9`, 01/12/2026) e o E-022
(commit `229ce9e1`, 01/12/2026), o front
gravava datas a partir de `Date` em UTC enquanto o usuário está em BRT (UTC−3):

| Origem do erro                                              | Código antigo                                       | Efeito no banco                                                                                                                                                                              |
| ----------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parcelas de acordo (`useAcordosParcelamento.ts`, criação)   | `new Date(data_primeiro_vencimento)` + `addMonths`  | `'2026-03-01'` vira 28/02 21h local → **toda a série** parte do dia anterior: 28/02, 28/03, 28/04… (não é só −1 dia: ao cruzar fim de mês a diferença cresce)                                |
| Quitação de acordo (`useAcordosParcelamento.ts`, quitar)    | `new Date().toISOString().slice(0, 10)`             | quitação feita entre 21h e 24h BRT gravou `data_recebimento` = **amanhã**                                                                                                                    |
| Oportunidade de elisão (`useOportunidadesElisao.ts`)        | idem                                                | `data_identificacao` = amanhã quando criada depois das 21h                                                                                                                                   |
| Retenções na Fonte (`RetencoesFonte.tsx`, criar)            | `format(new Date(data_fato_gerador), 'yyyy-MM-dd')` | `'2026-07-18'` vira 17/07 21h local → `data_vencimento` = **fato gerador − 1 dia** (corrigido no E-022, commit `229ce9e1`)                                                                   |
| Operações tributáveis (`useOperacoesTributaveis.ts`, criar) | `new Date(data_operacao).getFullYear()`             | operação de **01/01** vira 31/12 21h do ano anterior → `obterAliquotasAno` usa as alíquotas CBS/IBS/residuais **do ano anterior**, gravadas na linha (corrigido no E-022, commit `229ce9e1`) |

Corrigir só o código deixa acordos antigos com vencimentos um dia (ou mais) antes do combinado
com o cliente, misturados com os novos, já corretos.

## O que a consulta detecta

1. **Parcelas fora da série esperada.** Para cada acordo com `data_primeiro_vencimento`, refaz a
   série exatamente como o código atual (`parseISO` + `addMonths` iterativo; no Postgres,
   `date + interval '1 month'` iterativo tem o mesmo truncamento de fim de mês: 31/01 → 28/02 →
   28/03) e a série do bug (mesma iteração a partir do dia anterior). Classifica cada parcela:
   - `correta` — bate com a série esperada;
   - `deslocada_bug_fuso` — bate com a série do bug (alvo da correção);
   - `divergente_outra` — não bate com nenhuma (edição manual ou outra causa; **não** corrigir em
     lote, olhar caso a caso).
2. **Quitações com data de amanhã.** `contas_receber` quitadas pelo acordo (marcadas em
   `metadata.acordo_rateio`) cujo `data_recebimento` é o dia seguinte à data local (BRT) do
   `updated_at`. Heurística: se a conta foi editada depois da quitação, `updated_at` mudou e o
   caso some do resultado (falso negativo, nunca falso positivo do tipo "amanhã").
3. **Oportunidades de elisão com identificação de amanhã.** `data_identificacao` = data local
   do `created_at` + 1.
4. **Retenções com vencimento no dia anterior ao fato gerador.** `data_vencimento` =
   `data_fato_gerador` − 1 (o código antigo gravava o próprio fato gerador, deslocado).
5. **Operações tributáveis de 01/01 com alíquota do ano anterior.** Para cada operação em 01/01
   (não isenta, não exportação), compara CBS/IBS gravadas com as mais frequentes nas outras
   operações do mesmo ano e mesmo regime especial. Diferente = suspeita (o ano anterior a 2026
   não está no cronograma e cai nas alíquotas "pós-2033", 0,088/0,172 — fácil de ver).

Fora do alcance: acordos sem `data_primeiro_vencimento` (anteriores à coluna, migração
`20260519121027`) — sem a data de origem não há como saber a série esperada.

## Consulta (somente leitura)

Executada pelo MCP `supabase_db_query` (service_role, enxerga todas as empresas), um bloco por
chamada, só `SELECT`. O `BEGIN TRANSACTION READ ONLY`/`ROLLBACK` fica no texto para quem rodar o
arquivo inteiro de uma vez: qualquer escrita acidental falha.

```sql
BEGIN TRANSACTION READ ONLY;

-- 1) Parcelas de acordo: série esperada x série do bug de fuso
WITH RECURSIVE base AS (
  SELECT a.id AS acordo_id,
         a.empresa_id,
         a.numero_acordo,
         a.created_at,
         a.data_primeiro_vencimento AS primeiro,
         LEAST((SELECT max(p.numero_parcela) FROM public.parcelas_acordo p WHERE p.acordo_id = a.id), 240) AS ultima
  FROM public.acordos_parcelamento a
  WHERE a.data_primeiro_vencimento IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.parcelas_acordo p WHERE p.acordo_id = a.id)
),
serie AS (
  SELECT acordo_id, 1 AS n, primeiro AS esperado, (primeiro - 1) AS esperado_bug, ultima
  FROM base
  UNION ALL
  SELECT acordo_id, n + 1,
         (esperado + interval '1 month')::date,
         (esperado_bug + interval '1 month')::date,
         ultima
  FROM serie
  WHERE n < ultima
),
classificadas AS (
  SELECT b.empresa_id, b.numero_acordo, b.acordo_id, b.created_at AS acordo_criado_em,
         p.id AS parcela_id, p.numero_parcela, p.status,
         p.data_vencimento AS gravado, s.esperado, s.esperado_bug,
         CASE
           WHEN p.data_vencimento = s.esperado THEN 'correta'
           WHEN p.data_vencimento = s.esperado_bug THEN 'deslocada_bug_fuso'
           ELSE 'divergente_outra'
         END AS classe
  FROM public.parcelas_acordo p
  JOIN serie s ON s.acordo_id = p.acordo_id AND s.n = p.numero_parcela
  JOIN base b ON b.acordo_id = p.acordo_id
)
SELECT classe,
       count(*)                          AS parcelas,
       count(DISTINCT acordo_id)         AS acordos,
       count(*) FILTER (WHERE status IN ('pendente', 'vencido')) AS parcelas_em_aberto,
       min(acordo_criado_em)             AS acordo_mais_antigo,
       max(acordo_criado_em)             AS acordo_mais_recente
FROM classificadas
GROUP BY classe
ORDER BY classe;

-- 1b) Amostra (repita o WITH acima e troque o SELECT final por este)
-- SELECT empresa_id, numero_acordo, numero_parcela, status, gravado, esperado, esperado_bug, classe
-- FROM classificadas
-- WHERE classe <> 'correta'
-- ORDER BY acordo_criado_em DESC, numero_acordo, numero_parcela
-- LIMIT 50;

-- 2) Quitações de acordo gravadas com "amanhã"
SELECT cr.empresa_id,
       cr.id                                   AS conta_receber_id,
       cr.metadata::jsonb -> 'acordo_rateio' ->> 'acordo_id' AS acordo_id,
       cr.data_recebimento,
       cr.updated_at,
       (cr.updated_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia_local_da_quitacao
FROM public.contas_receber cr
WHERE cr.metadata::jsonb ? 'acordo_rateio'
  AND cr.data_recebimento IS NOT NULL
  AND cr.updated_at IS NOT NULL
  AND cr.data_recebimento::date = (cr.updated_at AT TIME ZONE 'America/Sao_Paulo')::date + 1
ORDER BY cr.updated_at DESC
LIMIT 200;

-- 3) Oportunidades de elisão identificadas "amanhã"
SELECT o.empresa_id, o.id, o.data_identificacao, o.created_at,
       (o.created_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia_local_da_criacao
FROM public.oportunidades_elisao o
WHERE o.data_identificacao::date = (o.created_at AT TIME ZONE 'America/Sao_Paulo')::date + 1
ORDER BY o.created_at DESC
LIMIT 200;

-- 4) Retenções na fonte com vencimento = fato gerador - 1 dia
SELECT r.empresa_id, r.id AS retencao_id, r.tipo_retencao, r.status,
       r.data_fato_gerador, r.data_vencimento, r.created_at
FROM public.retencoes_fonte r
WHERE r.data_vencimento IS NOT NULL
  AND r.data_vencimento::date = r.data_fato_gerador::date - 1
ORDER BY r.created_at DESC
LIMIT 200;

-- 5) Operações tributáveis de 01/01 com alíquota diferente da do ano
SELECT o.empresa_id, o.id AS operacao_id, o.data_operacao, o.tipo_operacao, o.regime_especial,
       o.cbs_aliquota, o.ibs_aliquota, ref.cbs_do_ano, ref.ibs_do_ano,
       CASE WHEN ref.cbs_do_ano IS NULL THEN 'sem_referencia_no_ano'
            WHEN o.cbs_aliquota IS NOT DISTINCT FROM ref.cbs_do_ano
             AND o.ibs_aliquota IS NOT DISTINCT FROM ref.ibs_do_ano THEN 'aliquota_do_ano'
            ELSE 'aliquota_diferente_suspeita_ano_anterior' END AS classe
FROM public.operacoes_tributaveis o
LEFT JOIN LATERAL (
  SELECT mode() WITHIN GROUP (ORDER BY x.cbs_aliquota) AS cbs_do_ano,
         mode() WITHIN GROUP (ORDER BY x.ibs_aliquota) AS ibs_do_ano
  FROM public.operacoes_tributaveis x
  WHERE extract(year FROM x.data_operacao) = extract(year FROM o.data_operacao)
    AND to_char(x.data_operacao, 'MM-DD') <> '01-01'
    AND x.isento IS NOT TRUE AND x.tipo_operacao <> 'exportacao'
    AND x.regime_especial IS NOT DISTINCT FROM o.regime_especial
) ref ON true
WHERE to_char(o.data_operacao, 'MM-DD') = '01-01'
  AND o.isento IS NOT TRUE AND o.tipo_operacao <> 'exportacao'
ORDER BY o.data_operacao DESC;

ROLLBACK;
```

## Como ler o resultado

- `deslocada_bug_fuso` com `parcelas_em_aberto > 0` é o que importa para o negócio: boleto,
  régua de cobrança e "vencido" usam a data gravada — o cliente pode estar sendo cobrado antes
  do dia combinado.
- Parcelas `deslocada_bug_fuso` já pagas: corrigir só muda relatório histórico; decidir se vale.
- `divergente_outra`: não entra em correção automática.
- A data de corte esperada é 28/11/2026 (merge do E-017): acordos `deslocada_bug_fuso` criados
  depois disso indicariam outro caminho de gravação ainda com o bug.

## Correção (só com aprovação do dono)

Esboço, **não executar sem aprovação**: para cada parcela `deslocada_bug_fuso` em aberto,
`UPDATE public.parcelas_acordo SET data_vencimento = <esperado> WHERE id = <parcela_id>`, em
migração datada com backup prévio (`CREATE TABLE ... AS SELECT` das linhas afetadas) e conferência
de boletos já emitidos com a data antiga.

## Premissas e limites

- Executado em 01/12/2026; os números da tabela "Resultado" valem para essa data.
- O MCP roda como service_role: as contagens não sofrem filtro de RLS.
- Caminhos cobertos: os 3 do E-017/E-023 e os 2 corrigidos no E-022 que **gravam** dado
  (retenções e operações tributáveis). As demais trocas do E-022 (BI, aging, simuladores,
  conciliação, scoring, relatórios) só leem e calculam na tela; não deixaram dado errado no banco.
- O caminho 5 usa como referência as alíquotas mais frequentes no mesmo ano: se todas as
  operações de um ano forem de 01/01, o resultado é `sem_referencia_no_ano` e exige olhar à mão.
- `parcelas_acordo` não é gravada por função SQL nem Edge Function (`rg` em `supabase/functions`
  não acha insert; migrações só tratam RLS/colunas).
