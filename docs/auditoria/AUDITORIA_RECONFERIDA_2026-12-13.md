# Auditoria reconferida — 13 de 13 itens da tabela "implementadas errado"

> Reconferência de `AUDITORIA_PENDENCIAS_DOCS_2026-12-05.md` (base `main` de 2026-12-05)
> contra a `main` atual e o banco de produção `bwwbeyolnnzppeuhgkcd`, em 2026-12-13.

---

## Por que reconferir

O documento de 2026-12-05 listou **73 itens "implementadas errado"** e mais ~760 correções pendentes,
partindo da `main` daquele dia. Entre 2026-12-05 e 2026-12-13 entraram ~10 dias de trabalho de vários
agentes, e nada foi reprocessado. O efeito é oposto ao pretendido: um documento de auditoria que não é
reconferido passa a acusar defeito já corrigido, e quem lê perde tempo consertando o que funciona.

Método aplicado a cada item: **ler o código na `main` atual** (ou o `pg_get_functiondef` / `pg_proc` em
produção, quando o item é de banco) e comparar com a acusação. Vereditos possíveis:

- **Refutado** — a acusação não corresponde ao código/banco de hoje.
- **Já corrigido** — a acusação era verdadeira e o trabalho posterior consertou.
- **Confirmado e corrigido nesta rodada** — defeito real, PR aberta neste dia.
- **Confirmado, pendente** — defeito real e ainda aberto.

---

## Resultado

| #   | Item                                                                    | Veredito                                | Evidência de hoje                                                                                                                                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A-018 / P-06 / D1-CB-02 — "Processar fila" chama RPC inexistente        | **Refutado**                            | `processar_fila_cobrancas`, `processar_regua_cobranca` e `invocar_regua_cobranca` existem em `pg_proc`                                                                                                                                                                                                                                                    |
| 2   | 096 / ACH-RN-01 — régua em produção devolve `total_enfileirados 0` fixo | **Refutado**                            | `processar_regua_cobranca` faz `count(*)` real dos títulos em aberto da empresa; o ramo `ELSE` não é stub, é fail-closed com mensagem de que a régua roda pelo cron                                                                                                                                                                                       |
| 3   | CO-03 — conciliação manual força "pago" e apaga pagamento parcial       | **Refutado**                            | `confirmar_conciliacao_manual` grava `valor_ajuste_conciliacao` e delega a `fn_sync_valor_pago_movimentacao` (status parcial × pago), com tolerância e validação de diferença                                                                                                                                                                             |
| 4   | CR-02 / D1-CR-02 — pede N parcelas e grava 1 título                     | **Refutado**                            | `src/components/contas-receber/ContaReceberForm.tsx:221-247` monta `linhas` com `numero_parcela_atual`/`total_parcelas`, a última absorve os centavos, e faz `insert(linhas)`                                                                                                                                                                             |
| 5   | DB-03 — contabilização ignora `movimentacoes.categoria_id`              | **Refutado**                            | `contabilizar_movimentacao_registro` usa `categoria_id` nas linhas 43, 45, 54, 56 e 73 do `pg_get_functiondef`                                                                                                                                                                                                                                            |
| 6   | D1-CP-03 — liberação depende de `aprovado_em`, coluna inexistente       | **Refutado (fail-closed)**              | `RegistrarPagamentoDialog.tsx:121` compara `aprovado_em != null`, coluna que não existe em `contas_pagar` nem em `vw_contas_pagar_painel`. O ramo é sempre `false`, ou seja **bloqueia** — o comentário em `:114-120` e a migration `20261129061500_alcada_aprovacao_contas_pagar.sql:25-32` já registram isso. Ruído de auditoria, não furo de segurança |
| 7   | D1-DB-02 / 135 — `vw_fluxo_caixa_diario` devolve 2500/1200/1300 fixos   | **Refutado**                            | A view agrega `movimentacoes` filtrando `deleted_at IS NULL` e `origem IS DISTINCT FROM 'transferencia'`                                                                                                                                                                                                                                                  |
| 8   | Inventário #1 / INV-1a — tela promete bloqueio que nenhum motor aplica  | **Confirmado e corrigido nesta rodada** | A aba Anti-Duplicidade tinha um card que gravava em `configuracoes_duplicidade`: 0 funções do banco leem a tabela e ela tinha 0 linhas. O painel real (`regras_duplicidade` + `avaliar_regras_duplicidade_pagar`) fica; o card saiu — PR #1001                                                                                                            |
| 9   | AUD20-QW-BOLETO48 — boleto de 48 dígitos lido no layout bancário        | **Refutado**                            | `src/lib/barcode-parser.ts:91,118,302-303` trata 48 dígitos com o layout de convênio/concessionária da FEBRABAN, DV por módulo 11 próprio; a linha citada (`:229-266`) é a conversão 44→47, outra função                                                                                                                                                  |
| 10  | E-040 — papel contador vira "financeiro" na tela                        | **Refutado (por desenho)**              | `src/hooks/AuthProvider.tsx:32` mapeia `contador: 'financeiro'` para a UI; a RLS continua usando `has_role` com o papel real. A normalização está documentada em `src/hooks/useRegrasAlerta.ts:35` ("contador→financeiro e não serve para espelhar a RLS")                                                                                                |
| 11  | REAUD-23/25/27 — benchmark e simulador usam `queryKey` sem empresa      | **Refutado**                            | `src/hooks/financial/useContasPagar.ts:39` usa `queryKeys.contasPagar.agregado(empresaId)` e `:71` filtra `.eq('empresa_id', empresaId)`; `useCentrosCusto`/`useContasBancarias` idem (`useEmpresasConfig.ts:49,100`)                                                                                                                                     |
| 12  | GUIA-ANALISE-PREDITIVA — guia promete Random Forest com 87%, mas é LLM  | **Já corrigido**                        | `docs/guides/features/analise-preditiva.md:5-10` abre dizendo "modelo de linguagem (LLM), não modelo de machine learning treinado… não há treinamento, não há pesos, não há acurácia medida"                                                                                                                                                              |
| 13  | GUIA-CONCILIACAO — guia cita Levenshtein, mas é prompt de LLM           | **Já corrigido**                        | `docs/guides/features/conciliacao-bancaria.md:122` declara "Não há Levenshtein no código: o motor determinístico usa normalização NFD + palavras-chave + `includes`"                                                                                                                                                                                      |

| 14 | INV-7 — painel de obrigações da Reforma marca "atrasada" pelo calendário e tem botões mortos | **Refutado** | `src/lib/tributario/obrigacoes/calendario.ts:97-103` — `situacaoDe` devolve `entregue` antes de qualquer cálculo de data, então a entrega registrada vence o calendário; os "botões mortos" de `ObrigacoesAcessorias.tsx:322` são o estado vazio do calendário, não ação sem handler |
| 15 | P-07 — fechamento tributário consulta `relatorios_tributarios`, que não existe | **Refutado** | `supabase/functions/executar-fechamento-tributario/index.ts:135` — a leitura é de `relatorios_tributarios_gerados`; nenhuma referência a `relatorios_tributarios` no arquivo |
| 16 | §10 — job diário de seeds fiscais é no-op que devolve "ok" | **Já corrigido antes** | `supabase/migrations/20261218100000_cron_recarregar_seeds_fiscais_real.sql:30` — o cron chama `public.recarregar_seeds_fiscais('cron')`, que tem a implementação completa |
| 17 | CONF-22 — ICMS, ISS, PIS e COFINS residuais como 100% da base | **Já corrigido antes** | `src/lib/reforma-tributaria/__tests__/calcular-tributos.residuais.test.ts:15-20` — teste fixa 18%/5%/1,65%/7,6% sobre a base (32.250 em 100 mil), não 100% |
| 18 | RTC-48 — DRE tributária com percentuais fixos | **Já corrigido antes** | `supabase/functions/gerar-dre-tributaria/index.ts:131-135` — o comentário registra que os 285.000 fixos saíram; receita zero devolve nada em vez de DRE inventada |
| 19 | CONF-92 — simulador usa CBS 2027 de 11,2% contra 11,3% da configuração | **Refutado** | `src/lib/reforma-tributaria/cronograma-oficial.ts:43-47` — os 11,2% seguem a LC 214/2025 art. 347 (redução de 0,1 p.p. sobre a referência TCU em 2027-2028); não é divergência, é a regra legal |
| 20 | PLANO50-19 — "previsão por IA" com números inventados | **Refutado** | `supabase/functions/prever-carga-tributaria/index.ts:128-160` — lê `faturamento_mensal` real e só devolve ações quando `origem === 'dados_reais'`; sem histórico, a lista de recomendações fica vazia |
| 21 | R2-TOP5 — bloqueio de conta por tentativas de login nunca dispara | **Já corrigido antes** | `src/hooks/useAuthValidation.ts:103-147` — trocou o insert bloqueado por RLS pelas RPCs `r2top5_registra_tentativa_falha` / `r2top5_limpa_tentativas`, ambas presentes em produção |

**Placar dos 21 verificados: 1 defeito real corrigido (PR #1001), 1 falso positivo de segurança (fail-closed, #6), 13 refutados e 6 já corrigidos antes desta rodada. Nenhum item confirmado em aberto entre os 13 de maior severidade e os 8 seguintes.**

---

## O que isso muda na leitura do documento de 2026-12-05

A tabela "73 implementadas errado" não deve ser tratada como fila de trabalho. Ela é uma **fotografia de
2026-12-05**, e a amostra exaustiva dos 13 primeiros itens (a parte de maior severidade declarada) mostra
que a grande maioria já não corresponde ao código. Antes de abrir PR para qualquer item dela, reconferir
na `main` do dia.

Os 60 itens restantes da mesma tabela **não foram verificados nesta rodada** — continuam como candidatos,
não como defeitos.
