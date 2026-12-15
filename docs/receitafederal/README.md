# Módulo Tributário — Reforma Tributária (RT) / Receita Federal

Este documento descreve o estado do módulo de Reforma Tributária após a
execução do plano de conformidade em 100 etapas. O plano detalhado vive em
`docs/receitafederal/PLANO_CONFORMIDADE_RT_RECEITAFEDERAL_100_ETAPAS.md`.

## Visão geral

O módulo `reforma-tributaria` calcula CBS/IBS/IS e orienta a apuração e o
cumprimento de obrigações acessórias introduzidas pela **LC 214/2025** e pela
**EC 132/2023**. O motor local (sem chamadas a calculadora externa) é a única
via de cálculo, conforme **ADR-004**.

## Regras de negócio principais

| Tema | Comportamento |
|---|---|
| CBS | alíquota definida por `cClassTrib`; transição 2026 = 0,9%, plena 2027 = ~9% |
| IBS | UF + Municipal; transição 2026 = 0,1%, plena 2033 = ~18% |
| IS | Imposto Seletivo, grupo próprio por item |
| Crédito | apenas NF-e com grupo `xml_destacado` e `efeito_tributario = true` |
| 2026 | resultado marcado "informativo — compensável com PIS/COFINS, dispensa art. 348" |
| Split Payment | aguardando ato conjunto do CGIBS + RFB + Banco Central (piloto 15/10/2026) |

## Estrutura de arquivos

- `src/lib/reforma-tributaria/` — motor de cálculo e simulador
- `src/lib/tributario/obrigacoes/` — catálogo de obrigações acessórias e calendário
- `src/lib/nfe/parse-ibscbs.ts` — parser do grupo IBS/CBS/IS da NF-e (etapa 41)
- `src/components/reforma-tributaria/` — painéis (Apuração, Split, Simulador, Conciliação)
- `supabase/functions/_shared/obrigacoes/` — espelho Deno do catálogo (drift guard)
- `supabase/functions/exportar-sped-contribuicoes/` — bloqueia EFD-Contribuições ≥ 2027-01
- `supabase/functions/gerar-pdf-tributario/` — PDF com memória de cálculo IBS/CBS

## Testes

- `src/lib/tributario/__tests__/` — 80+ arquivos de teste (apuração, obrigações, paridade)
- `src/lib/__tests__/rfb-paridade.test.ts` — fixtures NT 2025.002 (paridade local × RFB)
- `src/lib/tributario/__tests__/conciliacao-extrato.test.ts` — diff por chave de acesso
- `e2e/rt-ponta-a-ponta.e2e.ts` — jornada produto → NF-e → XML → crédito → apuração

## Fases executadas

Fases 0-5, 8, 9 e 10 do plano foram executadas. As fases 6-7 foram descartadas
por **ADR-004** (não há calculadora remota; motor local é a única via).

## Reconferência 2026-12-14 — os 9 achados do ADR-003, um a um

Cada achado foi reaberto contra o código da `main` (não contra o que o ADR
declarava) e contra o banco de produção.

| # | Achado do ADR-003 | Estado | Evidência |
|---|---|---|---|
| 1 | CBS 8,8% fixa no código | corrigido | `reforma-tributaria.ts:3` importa `obterLinhaCronograma` de `@/lib/reforma-tributaria/cronograma-oficial`; não existe mais literal `8.8` |
| 2 | soma de tributo novo + antigo em 2026 | corrigido | `calcular-tributos.ts:143-145` expõe `cbsIbsCompensavel`; `ResultadoTributos.tsx:35,70,84,103,133,228` excluem CBS/IBS da carga efetiva quando o flag é `true` |
| 3 | split IBS fixo em 75/25 | corrigido | `calcular-tributos.ts:75-77` usa a proporção real UF/(UF+Município), 50/50 quando não há base |
| 4 | split payment ativo em 2026 | corrigido | `calcular-tributos.ts:110-113` `valorSplitPaymentCBS = 0`, com a justificativa dos arts. 31-35 (ato conjunto CMN/BACEN) |
| 5 | CFOP de exportação por 1º dígito | corrigido | `regras.ts:85-115` usa `Set` explícito com os CFOPs reais (7101, 7102, 7103, 7105, 7106, 7127, 7129, 7201…7667, 7930) |
| 6 | alíquota-base de IS fabricada | corrigido | `types/reforma-tributaria/imposto-seletivo.ts:5` — sem `aliquotaBase`/`aliquotaMaxima` até a regulamentação |
| 7 | regimes especiais sem lastro legal | corrigido | `regimes.ts` — `fundamentoLegal: 'Art. 446 a 460 LC 214/2025'`, `origem: 'lei'`, imobiliário com redução 50%, ZFM 100/100 até 2073 |
| 8 | crédito reduzido pelo regime do comprador | corrigido | `creditos.ts` (etapa 27) — crédito pelas alíquotas do ano da **aquisição**; regime especial reduz a saída do fornecedor, não o crédito do tomador |
| 9 | alíquotas antigas (ICMS/ISS/PIS/COFINS) fixas | **parcial** | `calcular-tributos.ts:87-90` passaram a ser *defaults* sobrescrevíveis (`?? 18`, `?? 5`, `?? 1.65`, `?? 7.6`). A queda no default **deixou de ser silenciosa** em 2026-12-14: o resultado agora expõe `aliquotasPadrao` e o `detalhamento` avisa, com banner no topo de `ResultadoTributos` (PR #1049). Resta o outro lado: `CalculadoraTributos.tsx:66-79` não oferece campo para informar as alíquotas, então 100% dos cálculos da tela continuam usando o padrão — agora avisado, não escondido |

### DANFSE — descopado com prova, não é backlog executável

O plano previa renderização de DANFSE. Não existe, e nunca existiu neste
repositório, nenhum insumo para renderizá-la:

- `git log --all -- "*danfse*"` → **zero arquivos e zero branches**, inclusive
  branches não mescladas;
- nenhuma Edge Function de NFS-e (`supabase/functions/*nfse*` → vazio);
- menções a NFS-e em `src/` são apenas tipos (`types/reforma-tributaria/creditos.ts`,
  `operacoes.ts`) e entrada de command palette — nenhum documento fiscal gerado.

Sem nota de serviço emitida, DANFSE é dependência de produto inexistente, não
etapa pendente de código. Reabrir exige antes decidir emitir NFS-e.

## Encerramento (etapa 100)

- ADR-003: auditoria do motor de RT (21/11/2026) — achados resolvidos no plano;
  reconferência item a item em 2026-12-14 (tabela acima)
- `CHANGELOG.md`: seção `[Unreleased]` documenta as etapas 88-96
- `VERSOES_RFB.md`: tags em uso (leiaute NF-e 4.00; NT 2025.002-RTC v1.51+)
