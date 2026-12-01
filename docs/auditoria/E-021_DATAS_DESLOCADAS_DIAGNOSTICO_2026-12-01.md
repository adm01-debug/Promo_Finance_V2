# E-021 — Diagnóstico das datas gravadas com deslocamento de fuso (2026-12-01)

**Status:** consulta pronta, **não executada**. Nenhum dado foi lido nem alterado em produção.
Qualquer `UPDATE` de correção é decisão do dono (AGENTS.md, regra 6.6).

## Por que existe

Até o E-017 (commit `51c04e22`, 28/11/2026) e o E-023 (commit `851e9cb9`, 01/12/2026), o front
gravava datas a partir de `Date` em UTC enquanto o usuário está em BRT (UTC−3):

| Origem do erro                                            | Código antigo                                      | Efeito no banco                                                                                                                                               |
| --------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parcelas de acordo (`useAcordosParcelamento.ts`, criação) | `new Date(data_primeiro_vencimento)` + `addMonths` | `'2026-03-01'` vira 28/02 21h local → **toda a série** parte do dia anterior: 28/02, 28/03, 28/04… (não é só −1 dia: ao cruzar fim de mês a diferença cresce) |
| Quitação de acordo (`useAcordosParcelamento.ts`, quitar)  | `new Date().toISOString().slice(0, 10)`            | quitação feita entre 21h e 24h BRT gravou `data_recebimento` = **amanhã**                                                                                     |
| Oportunidade de elisão (`useOportunidadesElisao.ts`)      | idem                                               | `data_identificacao` = amanhã quando criada depois das 21h                                                                                                    |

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

Fora do alcance: acordos sem `data_primeiro_vencimento` (anteriores à coluna, migração
`20260519121027`) — sem a data de origem não há como saber a série esperada.

## Consulta (somente leitura)

Rodar no SQL Editor do projeto `bwwbeyolnnzppeuhgkcd` com papel que enxergue todas as
empresas. A transação é `READ ONLY`: qualquer escrita acidental falha.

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

## Premissas não verificadas

- A consulta **não foi executada** em nenhum banco (nem local: não havia Postgres utilizável
  nesta sessão). Sintaxe revisada à mão; rodar primeiro o bloco 1 e conferir a amostra 1b.

- Tipos de coluna lidos das migrações e de `src/integrations/supabase/types.ts`
  (`parcelas_acordo.data_vencimento DATE`, `contas_receber.data_recebimento DATE`), não do banco.
- Que nenhum outro caminho (função SQL, Edge Function) grava `parcelas_acordo`: `rg` em
  `supabase/functions` não acha insert; migrações só tratam RLS/colunas.
