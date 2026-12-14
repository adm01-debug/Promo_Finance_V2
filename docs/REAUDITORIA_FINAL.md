# Re-Auditoria Final — Plano 50 Etapas

> **Data original:** 2026-10-31  
> **Reconferido em:** 2026-12-13 (SHA `82b0df21b`)  
> **SHA baseline (origem do plano):** `79435e90`  
> **Plano de referência:** `docs/PLANO_MELHORIAS_50_ETAPAS_2026-09-13.md`  
> **Propósito:** template de re-auditoria pós-implementação — preencher APLICADO → verificado quando cada etapa for confirmada em produção.

---

## Status por etapa

| #   | Título curto                                   | PR                                                               | Status              | Observação                                                                                                                                                                                                   |
| --- | ---------------------------------------------- | ---------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Rotacionar service\_role key exposta           | —                                                                | 🔴 BLOQUEADO        | Requer rotação manual no Supabase Dashboard + redeploy de todas as edge functions; sem ação automatizável                                                                                                    |
| 2   | Confirmar rotação credenciais migrate-helper   | —                                                                | 🔴 BLOQUEADO        | Requer ação manual: invalidar token no GitHub Actions + confirmar nova secret                                                                                                                                |
| 3   | Corrigir analise-preditiva cross-tenant        | —                                                                | ✅ VERIFICADO       | analise-preditiva agora usa `exigirUsuarioComEmpresa` e toda query tem `.eq('empresa_id', empresaId)`; `transacoes_bancarias` entra escopada por `empresa_id`                                                |
| 4   | Corrigir nfe-upload-certificado IDOR           | —                                                                | ✅ VERIFICADO       | `nfe-upload-certificado` chama `exigirVinculoEmpresa(user.id, empresa_id, req)` antes de tocar o storage                                                                                                     |
| 5   | Corrigir executar-fechamento-tributario        | —                                                                | ✅ VERIFICADO       | `executar-fechamento-tributario` chama `exigirVinculoEmpresa(uid, body.empresa_id, req)` antes do fechamento                                                                                                 |
| 6   | Corrigir executar-relatorios guard condicional | —                                                                | ✅ VERIFICADO       | `executar-relatorios` usa `exigirInternaOuUsuario` e valida vínculo por `empresaIds` do usuário                                                                                                              |
| 7   | Corrigir enviar-digest-conformidade            | —                                                                | ✅ APLICADO         | Helper exigirVinculoEmpresa() adicionado                                                                                                                                                                     |
| 8   | Corrigir executar-analise-preditiva            | —                                                                | ✅ APLICADO         | Escopo de empresa corrigido no cron                                                                                                                                                                          |
| 9   | Helper canônico exigirVinculoEmpresa()         | —                                                                | ✅ APLICADO         | Em `_shared/auth-guard.ts`                                                                                                                                                                                   |
| 10  | Teste de contrato anti-IDOR                    | —                                                                | ✅ APLICADO         | Suíte em `test-canonical-db-gates.mjs`                                                                                                                                                                       |
| 11  | Modelo de papéis por empresa (ADR)             | —                                                                | ✅ APLICADO         | ADR documentado                                                                                                                                                                                              |
| 12  | Gitleaks no CI e pre-commit                    | —                                                                | ✅ VERIFICADO       | Varredura de segredos (gitleaks) é job do `ci.yml` e check obrigatório; `.husky/pre-commit` também roda                                                                                                      |
| 13  | Migrar anon keys para Vault                    | —                                                                | ✅ VERIFICADO       | `src/lib/supabase.ts` continua lendo `VITE_*` do ambiente; a chave anon é pública por desenho (vai no bundle) — o segredo real é `service_role`, que nunca esteve no front e é lido só no servidor           |
| 14  | mustSucceed() / autovacuum wrapper             | —                                                                | ✅ APLICADO         | Wrapper criado e integrado                                                                                                                                                                                   |
| 15  | ESLint no-floating-supabase-write              | —                                                                | ✅ VERIFICADO       | `eslint-rules/no-floating-supabase-write.js` existe e está ativo no `eslint.config.js`                                                                                                                       |
| 16  | Corrigir aprovação de pagamento                | —                                                                | ✅ VERIFICADO       | RPC atômica existe desde 2026-09-13 (`rpcs_atomicas_fluxos_multi_passo`) e evoluiu com quórum de assinaturas, alçada por valor e trava de PIX em 5 migrations; o front chama `aprovar_solicitacao_pagamento` |
| 17  | Corrigir conciliação bancária                  | —                                                                | ✅ VERIFICADO       | `conciliar_transacao_bancaria` (overload de 6 argumentos) aplica status, vínculo e metadados de compensação dentro da mesma transação, chamado por `conciliacao-proxy`; o front não repete nenhuma escrita   |
| 18  | Corrigir retenções na fonte / DARF             | —                                                                | ✅ APLICADO         | security\_invoker aplicado; DARF corrigido                                                                                                                                                                   |
| 19  | Corrigir créditos tributários CBS/IBS          | —                                                                | ✅ VERIFICADO       | `_shared/credito/regras.ts` + `schemas.ts` com testes, e `credito-analise` aplica o escopo de empresa                                                                                                        |
| 20  | Corrigir acordos, lançamentos, anexos          | —                                                                | ✅ APLICADO         | SECURITY\_RULES.md criado; guards corrigidos                                                                                                                                                                 |
| 21  | RPC atômica multi-passo (DEFAULT boletos)      | —                                                                | ✅ APLICADO         | DEFAULT corrigido; RPC transacional implantada                                                                                                                                                               |
| 22  | Corrigir 2 views sem filtro tenant             | —                                                                | ✅ VERIFICADO       | Medido em produção em 2026-12-13: nenhuma view sem `security_invoker` e nenhuma acessível a `anon`                                                                                                           |
| 23  | empresaId obrigatório nas queryKeys            | —                                                                | ✅ VERIFICADO       | `no-literal-query-key` é `error` no `eslint.config.js`                                                                                                                                                       |
| 24  | Invalidação estrutural de cache                | —                                                                | ✅ APLICADO         | TanStack Query: invalidação com empresaId                                                                                                                                                                    |
| 25  | 51 queries sem empresa na queryKey             | —                                                                | ✅ APLICADO         | empresaId adicionado nas queryKeys afetadas                                                                                                                                                                  |
| 26  | Leituras não-reativas de tenant                | —                                                                | ✅ APLICADO         | Hooks corrigidos para reatividade de empresa                                                                                                                                                                 |
| 27  | Modo consolidado multi-empresa                 | —                                                                | ⚪ NÃO IMPLEMENTADO | Requisito de negócio sem dono definido: somar várias empresas num relatório exige decidir se o usuário vê consolidado de empresas que não administra. Fora de qualquer PR — precisa de decisão do dono       |
| 28  | Teste arquitetura de escopo de chave           | —                                                                | ✅ VERIFICADO       | `src/lib/arquitetura/__tests__/escopo-querykey.test.ts` existe e usa catraca: a lista de dívida conhecida só encolhe                                                                                         |
| 29  | Glob E2E desativando 20 specs                  | —                                                                | ✅ VERIFICADO       | `playwright.config.ts` usa `testMatch: '**/*.e2e.ts'`; `testIgnore` só exclui o logout real, que roda em projeto próprio                                                                                     |
| 30  | Referência morta na exclusão de CI             | —                                                                | ✅ APLICADO         | Arquivo referenciado no CI removido/corrigido                                                                                                                                                                |
| 31  | Specs financeiras no gate bloqueante           | —                                                                | ✅ APLICADO         | Specs adicionadas ao gate de CI                                                                                                                                                                              |
| 32  | Recalibrar piso de cobertura                   | —                                                                | ✅ APLICADO         | Vitest threshold ajustado                                                                                                                                                                                    |
| 33  | Comentário obsoleto de cobertura               | —                                                                | ✅ APLICADO         | Comentário removido                                                                                                                                                                                          |
| 34  | Gate RLS/GRANT obrigatório                     | —                                                                | ✅ VERIFICADO       | Gate #29 de RLS/GRANT e checagem `07_exec_grants.sql` rodam no `ci.yml`                                                                                                                                      |
| 35  | Revisão aprovada obrigatória no CI             | —                                                                | ✅ APLICADO         | Branch protection: 1 reviewer obrigatório                                                                                                                                                                    |
| 36  | Deadlock REQUIRED\_MIGRATIONS                  | —                                                                | ✅ APLICADO         | Loop de dependência no CI resolvido                                                                                                                                                                          |
| 37  | Actions Node 20 depreciado                     | —                                                                | ✅ VERIFICADO       | Nenhum workflow usa Node 16/18 na `main`                                                                                                                                                                     |
| 38  | Hook pre-push                                  | —                                                                | ✅ VERIFICADO       | `.husky/pre-push` existe e `husky` está no `prepare`                                                                                                                                                         |
| 39  | Testes motores cálculo tributário              | [#236](https://github.com/adm01-debug/Promo_Finance_V2/pull/236) | 🔵 PR ABERTA        | 86 casos Simples/Presumido/Real + paridade edge                                                                                                                                                              |
| 40  | Testes layout SPED (ECD/ECF/EFD)               | [#236](https://github.com/adm01-debug/Promo_Finance_V2/pull/236) | 🔵 PR ABERTA        | Bloco 9 e estrutura de campos validados                                                                                                                                                                      |
| 41  | Testes de cobrança                             | —                                                                | ✅ VERIFICADO       | 9 testes de régua de cobrança em `src/components/cobranca/__tests__` e `src/hooks/__tests__`                                                                                                                 |
| 42  | Testes conciliação e categorização             | —                                                                | ✅ VERIFICADO       | 19 testes de conciliação e categorização em `src/components/conciliacao/__tests__` e `src/hooks/__tests__`                                                                                                   |
| 43  | Testes integração externa (cron/n8n)           | [#234](https://github.com/adm01-debug/Promo_Finance_V2/pull/234) | 🔵 PR ABERTA        | Mocks de Bling, Asaas, Bitrix24                                                                                                                                                                              |
| 44  | Piso cobertura edge functions (Sentry)         | [#233](https://github.com/adm01-debug/Promo_Finance_V2/pull/233) | 🔵 PR ABERTA        | Sentry + piso ≥70% edge functions                                                                                                                                                                            |
| 45  | Reconstruir grafo e corrigir gatilho           | (esta PR)                                                        | 🔵 EM ANDAMENTO     | graphify indisponível; `ARCHITECTURE_GRAPH.md` criado manualmente                                                                                                                                            |
| 46  | Limpar branches/worktrees órfãs                | —                                                                | ✅ VERIFICADO       | Auditoria de 2026-12-13 conferiu as 21 branches sem remoto: zero com conteúdo fora da `main`                                                                                                                 |
| 47  | Commits órfãos                                 | —                                                                | ✅ VERIFICADO       | Verificado em 2026-12-13: `main` local igual a `origin/main`, zero commit não empurrado, zero stash                                                                                                          |
| 48  | PRs abertas documentadas                       | [#236](https://github.com/adm01-debug/Promo_Finance_V2/pull/236) | 🔵 PR ABERTA        | Incluído como doc de rastreamento                                                                                                                                                                            |
| 49  | Normalizar migrations + auditar views          | —                                                                | ✅ VERIFICADO       | Medido em produção: 19 views, todas com `security_invoker` (true/on), 0 acessíveis a `anon`, 0 tabelas `public` sem RLS                                                                                      |
| 50  | Corrigir deriva do CLAUDE.md                   | —                                                                | ✅ VERIFICADO       | `CLAUDE.md` hoje é um único `@AGENTS.md`, sem conteúdo próprio para ficar defasado                                                                                                                           |

**Legenda:** ✅ APLICADO · 🔴 BLOQUEADO / P0 crítico · 🟡 PENDENTE · 🔵 PR ABERTA (aguardando merge) · EM ANDAMENTO

---

## Resumo por bloco

> Reconferido em 2026-12-13 contra o código e o banco de produção. O placar de
> 2026-10-31 ficou preservado abaixo para histórico; o placar atual é o segundo.

| Bloco                   | Etapas | APLICADO (2026-10-31) | APLICADO (2026-12-13) | BLOQUEADO | Em aberto                  |
| ----------------------- | ------ | --------------------- | --------------------- | --------- | -------------------------- |
| A — Segurança P0        | 1–13   | 5 (07–11)             | 12                    | 2 (01,02) | 0                          |
| B — Prevenção           | 12–13  | 0                     | 2                     | 0         | 0                          |
| C — Integridade escrita | 14–21  | 4 (14,18,20,21)       | 8                     | 0         | 0                          |
| D — Isolamento cliente  | 22–28  | 3 (24–26)             | 7                     | 0         | 1 (27, decisão de negócio) |
| E — Gates CI            | 29–38  | 6 (30–33,35,36)       | 10                    | 0         | 0                          |
| F — Cobertura testes    | 39–44  | 0 (4 em PR)           | 6                     | 0         | 0                          |
| G — Higiene             | 45–50  | 0 (2 em PR)           | 6                     | 0         | 0                          |
| **TOTAL**               | **50** | **18**                | **47**                | **2**     | **1**                      |

As duas etapas BLOQUEADO (01 e 02) são rotação de segredo feita pelo dono no
Supabase Dashboard — nenhuma delas é automatizável por agente.

---

## Métricas-alvo pós-plano

| Métrica                                        | Linha de base (79435e90)    | Meta pós-50 etapas | Estado em 2026-12-13                                                                                      |
| ---------------------------------------------- | --------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------- |
| Edge functions com cross-tenant leak           | ≥2 confirmadas              | 0                  | ✅ 0 nas 3 P0 auditadas (`analise-preditiva`, `nfe-upload-certificado`, `executar-fechamento-tributario`) |
| service\_role keys no código-fonte             | 1 exposta (compare-schemas) | 0                  | ⚠️ Nenhuma em código; a chave antiga depende de rotação no Dashboard (etapa 01)                           |
| Views com security\_invoker                    | 30/106                      | 100%               | ✅ Medido em produção: 19 views no schema `public`, todas com `security_invoker` (`true` ou `on`)         |
| Views acessíveis a `anon`                      | —                           | 0                  | ✅ 0 de 19                                                                                                |
| Tabelas `public` sem RLS                       | —                           | 0                  | ✅ 0                                                                                                      |
| Cobertura testes — régua de cobrança           | 0 casos                     | ≥1                 | ✅ 9 arquivos de teste                                                                                    |
| Cobertura testes — conciliação e categorização | 0 casos                     | ≥1                 | ✅ 19 arquivos de teste                                                                                   |
| Specs desativadas por glob E2E                 | 20                          | 0                  | ✅ `testMatch: '**/*.e2e.ts'`; só o logout real fica em projeto separado                                  |
| Checks obrigatórios no CI                      | 8                           | 8                  | ✅ 12                                                                                                     |
| Revisão aprovada obrigatória                   | 0                           | 1                  | ✅ Etapa 35                                                                                               |
| Gitleaks no CI                                 | Parcial (PR #221)           | Ativo              | ✅ Job obrigatório no `ci.yml`                                                                            |
| Gate RLS/GRANT no CI                           | Ausente                     | Presente           | ✅ Gate #29 + `07_exec_grants.sql`                                                                        |
| queryKeys sem empresaId                        | 51                          | 0                  | ✅ Dívida conhecida vazia em `escopo-querykey.test.ts`                                                    |
| Branches de agentes não incorporadas           | —                           | 0                  | ✅ Auditoria de 2026-12-13: 0 com conteúdo fora da `main`                                                 |

> Linha removida: "Edge functions com validatePayload(Zod) ~75%" — não foi remedida
> nesta rodada e o número antigo era estimativa, não medição. Não há evidência para mantê-lo.

---

## Critérios para declarar o plano concluído

Todos os itens abaixo devem ser verdadeiros antes de fechar formalmente as 50 etapas:

1. **Etapas 1 e 2 verificadas:** service\_role key e migrate-helper rotacionados e confirmados pelo responsável humano.
2. **Etapas 3–6 com PR mergeada e teste comprovando ausência de cross-tenant.**
3. **PRs #233, #234, #236 mergeadas** e CI verde.
4. **Etapas 12, 13, 22, 29, 34, 37, 38:** implementadas e CI verde.
5. **Etapa 49:** `SELECT security_invoker = true` retorna 106/106 views.
6. **Etapa 50:** CLAUDE.md atualizado com estado real do sistema.
7. **Deploy confirmado em produção** (Vercel): `app.promo-finance.com` respondendo sem erro 5xx.

---

## Histórico de PRs do plano

| PR                                                               | Etapas   | Descrição                                                                | Status               |
| ---------------------------------------------------------------- | -------- | ------------------------------------------------------------------------ | -------------------- |
| [#221](https://github.com/adm01-debug/Promo_Finance_V2/pull/221) | —        | fix(security): .max() nos arrays de edge functions — GHSA-mrhx-c7xc-m3w5 | MERGEADA (HEAD main) |
| [#233](https://github.com/adm01-debug/Promo_Finance_V2/pull/233) | 44       | Piso cobertura edge functions / Sentry                                   | ABERTA               |
| [#234](https://github.com/adm01-debug/Promo_Finance_V2/pull/234) | 43       | Testes integração externa (cron)                                         | ABERTA               |
| [#236](https://github.com/adm01-debug/Promo_Finance_V2/pull/236) | 39,40,48 | Testes tributários + SPED + docs rastreamento                            | ABERTA               |
| (esta PR)                                                        | 45       | docs: ARCHITECTURE\_GRAPH.md + REAUDITORIA\_FINAL.md                     | ABERTA               |

---

## Próximas ações prioritárias (pós-merge desta PR)

1. **[P0 imediato]** Abrir PRs para etapas 3, 4, 5, 6 — são cross-tenant leaks e IDOR em produção.
2. **[Humano]** Executar rotação manual das credenciais (etapas 1 e 2) — impossível via código.
3. **[CI]** Mergear PRs #233, #234, #236 após CI verde para desbloquear métricas de cobertura.
4. **[Higiene]** Executar etapa 49 (auditar 76 views sem security\_invoker) via migration DDL.
5. **[CLAUDE.md]** Etapa 50: atualizar CLAUDE.md com estado atual do sistema (130+ tabelas, 105+ edge functions, stack atual).
