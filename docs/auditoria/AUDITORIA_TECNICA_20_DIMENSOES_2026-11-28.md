# Auditoria técnica — 20 dimensões — 2026-11-28

> Base: `main` @ `9e700e1` (PR 590). Banco de produção `bwwbeyolnnzppeuhgkcd`, consultado só para leitura.
> Método: 4 agentes de levantamento (front, edge functions, CI/testes/docs, regras de negócio), consultas diretas ao banco, API do GitHub e advisors do Supabase. Depois, 9 verificadores céticos tentaram derrubar os achados críticos (43 checagens). Os achados marcados "Confirmado" ou "Parcial" sobreviveram a essa checagem.
> Retrato de 2026-11-28, não fonte de verdade: em conflito, `AGENTS.md` e o código vencem.

## Nota geral: 5,0 / 10

A base técnica é boa: RLS em todas as tabelas, dinheiro em `numeric` no banco, CI com vários gates e observabilidade nas 114 edge functions. Os controles que protegem dinheiro e identidade, porém, foram construídos e não ligados, ou só existem na tela: cadastro público aberto, nenhum MFA, alçada de pagamento só no front, tabelas financeiras sem trilha de auditoria e monitor de integridade vazio há três meses. O uso real é de piloto (1 empresa, 20 contas a pagar, 0 PIX), então quase todos os riscos ainda são latentes.

## Inventário

| Item | Valor |
|---|---|
| Stack (lockfile) | React 19.3, Vite 8.3, TS 5.9, Tailwind 3.4, shadcn/ui, TanStack Query 5.90, Zod 4.6 |
| Código | 2.161 arquivos .ts/.tsx em `src/`, ~338 mil linhas (sem o `types.ts` gerado) |
| Edge functions | 114 (Deno); 99 usam service role |
| Banco | Postgres 17.6, 414 MB; 271 tabelas, 17 views, 1 matview, 220 funções (172 SECURITY DEFINER), 175 triggers, 596 policies, 262 FKs, 758 índices, 39 crons ativos |
| Migrations | 1.091 no repo; 1.084 no ledger de produção |
| CI | 21 workflows; CI principal de 32 a 40 min |
| Uso real | 1 empresa, 5 usuários (3 ativos em 30 dias), 20 contas a pagar, 20 a receber, 0 transferências Asaas |
| Integrações | Asaas (nunca usado em produção), Bling, SEFAZ DF-e, Open Finance, n8n, WhatsApp, Resend, IA (OpenAI/Lovable), CNPJá, Bitrix24 (vai ser desligado) |
| Ambientes | Produção na Vercel e no Supabase Cloud; staging não comprovado |

## Placar

Pesos: ×3 Segurança, Autenticação, Autorização e Integridade de dados. ×2 Banco, Tipagem, Validação, Testes e Arquitetura. ×1 as demais. O roteiro lista 20 dimensões (o título falava em 22); avaliei as 20.

| # | Dimensão | Peso | Nota | Principal lacuna para 10/10 |
|---|---|---|---|---|
| 1 | Arquitetura | ×2 | 6 | Não há camada de dados: 315 arquivos falam direto com o banco |
| 2 | Autenticação | ×3 | 3 | Cadastro público aberto, 0 MFA, bloqueio por tentativas inoperante |
| 3 | Autorização | ×3 | 5 | Alçada de pagamento só na tela; a baixa em lote passa por cima dela |
| 4 | Banco de dados | ×2 | 6 | Ledger de migrations divergente; funções vazias em produção |
| 5 | CI/CD | ×1 | 6,5 | Environment Production sem trava de branch; CI de 35 min; nenhum aviso de falha |
| 6 | Integridade de dados | ×3 | 3 | Tabelas financeiras sem auditoria; PIX sem idempotência real; baixa sem lock |
| 7 | Documentação | ×1 | 5 | Documentos centrais desatualizados (stack errado, "estado atual" de agosto) |
| 8 | Infraestrutura / DevOps | ×1 | 5 | DR nunca ensaiado, staging não comprovado, sem IaC |
| 9 | Logging / Monitoring | ×1 | 5 | Monitor de integridade vazio; 2.286 alertas abertos sem dono |
| 10 | Observabilidade | ×1 | 5 | Sem SLO, alertas sem ação definida, nenhuma feature flag |
| 11 | Lógica de negócio | ×1 | 4 | Dinheiro somado em float no navegador; boleto sem vencimento desde fev/2025 |
| 12 | Manutenibilidade | ×1 | 6 | 48 arquivos órfãos, 9 formatadores de moeda, dependências atrasadas |
| 13 | Operacionalidade | ×1 | 5 | Sem feature flags; circuit breaker em 2 de 59 integrações; migrations sem volta |
| 14 | Performance | ×1 | 6 | Listagens sem paginação (truncamento silencioso quando houver volume) |
| 15 | Qualidade de código | ×1 | 6 | CI aceita warnings; 105 `catch` vazios |
| 16 | Segurança | ×3 | 4 | `mcp-query`: um segredo dá controle total; senha de admin exposta em jobs de PR |
| 17 | Testes | ×2 | 6 | Testes de RLS fora do CI; 18 de 29 E2E em quarentena; nenhum teste de carga |
| 18 | Tipagem | ×2 | 7 | 156 `as unknown as`; testes não passam pelo type-check |
| 19 | Validação | ×2 | 5 | Valor do PIX não validado no servidor; CNPJ alfanumérico rejeitado |
| 20 | Operações (processos) | ×1 | 6 | Sem post-mortem, sem aviso de falha, CHANGELOG parado em 2025 |
| | **Nota geral ponderada** | 33 | **5,0** | 164,5 pontos ÷ 33 de peso |

## Achados críticos verificados

### 1. Qualquer pessoa da internet pode criar conta (Confirmado · alto)
O cadastro público do Supabase está ligado. Há 2 contas desconhecidas criadas por `/auth/v1/signup`, sem nome e sem papel (uma gmail.com de 01/10 e outra de 19/11). Não há trigger que restrinja domínio. Uma conta confirmada vira `authenticated` e já lê 24 tabelas de catálogo, lê e apaga arquivos do bucket `comprovantes-financeiro` e grava linhas falsas em `audit_logs`.
**Correção:** desligar "Allow new users to sign up", criar usuários só por convite, tirar a aba de cadastro de `src/pages/Auth.tsx` e `Auth.hooks.ts:333-373`, e apagar as 2 contas órfãs (precisa do aval do dono).

### 2. Ninguém tem MFA, e a senha de um admin de produção roda nos E2E (Confirmado · alto)
`auth.mfa_factors` tem 0 fatores para os 5 usuários e as 8 sessões estão em `aal1`. A exigência de MFA para admin existe (`_shared/auth-guard.ts:159-164`), mas está desligada. O usuário de E2E é admin de produção (`e2e/auth/admin-rbac.e2e.ts:10`), e a senha dele chega a jobs de pull request (`.github/workflows/ci.yml:388-407`, `:558-572`) sem environment com revisor. Há sessões de 15 dias seguidos e um refresh token de agosto ainda ativo.
**Correção:** os 2 admins cadastram TOTP em `/seguranca`; ligar `MFA_ADMIN_ENFORCED=true`; conferir `aal2` no `AuthProvider`; tirar a conta admin dos E2E e trocar a senha; time-box de sessão de 12 h.

### 3. A alçada de pagamento acima de R$ 5.000 é contornada pela baixa em lote (Confirmado · alto)
As faixas de aprovação (0–5 mil, 5–50 mil, 50 mil+) estão em `configuracoes_aprovacao`, mas só o diálogo individual as aplica. "Marcar como pago" em lote (`src/hooks/useContasPagarLogic.ts:334-348`) grava `status='pago'` sem aprovação. A policy `contas_pagar_tenant_rw` não olha status e nenhum trigger exige aprovação. O usuário financeiro também consegue gravar `aprovado_por` como ele mesmo.
**Correção:** trigger `BEFORE UPDATE` em `contas_pagar` que exija solicitação aprovada para virar pago acima da menor faixa e impeça alterar `aprovado_por` fora da RPC. Paliativo imediato: o lote pula títulos que pedem aprovação.

### 4. Tabelas financeiras sem auditoria, e a trilha existente aceita registro forjado (Confirmado · alto)
Em produção, nenhuma das 6 tabelas financeiras (`contas_pagar`, `contas_receber`, `transacoes_bancarias`, `contas_bancarias`, `boletos`, `lancamentos_contabeis`) tem trigger de auditoria. `fn_auditoria_financeira` não existe e `auditoria_financeira` tem 0 linhas. Em `audit_logs`, a policy "System can insert audit logs" (`WITH CHECK (true)`) soma por OR com `audit_logs_insert_self_attributed`, então qualquer logado insere evento em nome de outra pessoa. O gate de CI não pega isso porque a policy está na allowlist (`scripts/security/test-canonical-db-gates.mjs:111`).
**Correção:** migration com `audit_trigger_generic()` nas 6 tabelas e `DROP POLICY "System can insert audit logs"`, tirando a linha da allowlist.

### 5. O monitor de integridade está vazio há 3 meses e responde "ok" (Confirmado · alto)
Em produção, `public.run_integrity_cycle()` só devolve `{'status':'ok'}` e não chama `check_integrity_invariants()`; o cron de hora em hora aparece como sucesso. Hoje há 3 contas a pagar "pagas" com `valor_pago` nulo e 2 a receber "recebidas" sem `valor_recebido`, e nenhum alerta novo desde 25/08. Dos 2.286 alertas abertos, 2.279 são ruído de um cursor SEFAZ de teste (CNPJ 00000000000100). O botão "resolver alerta" falha para todos: a sobrecarga `resolve_integrity_alert(uuid, text)` não tem SECURITY DEFINER e não há policy de UPDATE.
**Correção:** restaurar o corpo real (de `20260728122339_3830e7ef-…sql:231`) numa migration nova; `DROP FUNCTION resolve_integrity_alert(uuid, text)`; agendar `close_stale_integrity_alerts()`; limpar os cursores e alertas de teste (aval do dono). O dono decide o destino das 5 contas inconsistentes.

### 6. PIX pode sair em duplicidade quando o Asaas for ligado (Confirmado · alto, latente)
`asaas-proxy` faz SELECT da chave, depois POST em `/transfers`, depois INSERT (`index.ts:731-768`), sem reserva atômica. `asaas_transfers.idempotency_key` não tem UNIQUE em produção, embora a migration `20260508181512` declare. A chave não vai para o Asaas. `TransferenciaPixDialog.tsx:80` gera chave nova a cada envio, então uma nova tentativa após erro paga de novo. Não há teto nem alçada no servidor, e o valor não é validado (`z.record(z.any())`). Hoje: 0 PIX feitos.
**Correção, antes de ativar o Asaas:** `CREATE UNIQUE INDEX … (empresa_id, idempotency_key)`; reserva por INSERT antes do POST; chave estável por abertura do diálogo; alçadas de pagamento valendo para o PIX; Zod no valor.

### 7. `mcp-query`: um segredo estático dá escrita no banco e controle de contas (Confirmado · alto)
A função tem `verify_jwt=false` e a única barreira é o header `x-mcp-secret` (comparação timing-safe). Com ele dá para fazer SQL de escrita sem RLS (inclusive `allow_all_rows`), `generate_link`, DELETE de usuários e operações de storage. Não há rate limit, allowlist de IP nem assinatura com timestamp ou nonce.
**Correção:** HMAC do corpo com timestamp (±60 s); bloquear rotas de admin de auth e `allow_all_rows`; rate limit.

### 8. Migrations fora de sincronia: o deploy de banco vai travar e a análise de crédito está quebrada (Confirmado · médio)
Das 7 migrations do repo que faltam no ledger, 2 já estão aplicadas por fora (`20261126120000`, `20261126121500`). A `20261126120000` usa `create` sem `IF NOT EXISTS`, então o `prod-migrate.yml` falha nela e trava as outras. Pendentes de verdade: o cron de alertas tributários (`122000`), o endurecimento de RLS de `relatorios_tributarios_agendados` (`123000`) e a tabela `analises_credito` (`193000`/`200000`). A tela "Análise de Crédito (1ª venda)" (PR 578) está no menu, mas `analises_credito` não existe e `credito-analise` responde 500. `credito-analise` e `credito-solicitacao` não têm bloco no `config.toml`.
**Correção:** `supabase migration repair --status applied 20261126120000 20261126121500`, aplicar as demais pelo `prod-migrate` e registrar as duas funções no `config.toml`. É DDL em produção, com aval do dono.

### 9. A cobrança automática nunca funcionou (corrigido na verificação · médio)
O job `processar-regua-cobranca-diario` falha todo dia desde 14/11 ("Sem permissão para esta empresa"), mas chama uma função vazia, então não houve efeito. O caminho real (job 2, que chama a edge function `executar-regua-cobranca` às 12:00 UTC) roda, só que as 2 réguas cadastradas têm `auto_executar=false` e `dias_gatilho=[]`. Nenhuma cobrança automática foi enviada até hoje. Há 4 títulos vencidos há 80 a 100 dias, somando R$ 11.400 (podem ser dados de teste). O job vazio já gerou 30 alertas críticos.
**Correção:** `cron.unschedule('processar-regua-cobranca-diario')`; configurar dias de disparo e ligar uma das duas "Régua Padrão" depois de um teste com `dry_run`.

### 10. Baixa de pagamento perde atualização e deixa apagar título pago (Confirmado · médio)
`RegistrarPagamentoDialog.tsx:148-158` (e `RegistrarRecebimentoDialog.tsx:110-126`) soma o valor do cache com o digitado e grava com um `update` simples. O helper `updateComLockOtimista` (`src/lib/optimistic-lock.ts`) existe e não é usado ali. O banco não tem `CHECK valor_pago <= valor`. O delete é físico (`useContasPagar.ts:209`, `useContasReceberLogic.ts:141`) sem checar status nem mês fechado, embora `deleted_at` exista. O lote "marcar como recebido" (`useContasReceberLogic.ts:277-293`) transforma cancelada em recebida.
**Correção:** lock otimista nos dois diálogos; CHECK no banco (hoje 0 violações); trigger `BEFORE DELETE` que bloqueie título pago, conciliado ou de mês fechado; soft delete.

### 11. Funções com service role sem checar quem chama (Confirmado · médio)
Das 95 funções com service role, 48 checam papel ou empresa, 22 usam segredo ou assinatura, 20 só exigem login e 4 não checam nada (`whatsapp-ai-analyzer`, `validate-ip-geo`, `validar-token-contador`, `sso-initiate`). As piores:
- `relatorio-diario-anomalias`: qualquer logado envia as anomalias de todas as empresas para qualquer e-mail.
- `whatsapp-ai-analyzer`: update por `id` arbitrário e gasto de OpenAI.
- `copilot-tributario`: lê dados de outra empresa (`index.ts:102-107`).
- `sso-validate-config`: SSRF (`:45,79`).

**Correção:** `exigirChamadaInterna` / `exigirPapel` / `exigirVinculoEmpresa` de `_shared/auth-guard.ts` em cada uma; ignorar `destinatarios` do payload.

### 12. Leitor de boleto sem vencimento desde fev/2025; CNPJ alfanumérico rejeitado (Confirmado · médio)
`src/lib/barcode-parser.ts:97-110` não trata o reinício do fator de vencimento em 22/02/2025. Testado: fator 1644 deveria dar 28/11/2026 e dá vazio. Boletos de concessionária (48 dígitos) usam o layout errado (`:219`), e os DVs mod10 dos campos não são conferidos. O CNPJ alfanumérico (vigente desde jul/2026) perde as letras em `brazilian-validators/cnpj.ts:3`, `masks.ts:4`, `cnpja-lookup/index.ts:22` e nas funções SQL de NF-e (`regexp_replace(…,'\D','','g')`).
**Correção:** somar 9.000 dias no ciclo novo e incluir testes; normalizar o CNPJ em `[0-9A-Z]` com o DV novo.

## Top 10 ações por retorno (impacto ÷ esforço)

1. Fechar o cadastro público e apagar as 2 contas desconhecidas. Impacto alto, esforço baixo.
2. MFA obrigatório para os 2 admins e conta admin fora dos E2E, com a senha trocada. Impacto alto, esforço baixo.
3. Trilha de auditoria nas 6 tabelas financeiras e remoção da policy `WITH CHECK (true)` de `audit_logs`. Impacto alto, esforço baixo.
4. Religar o monitor de integridade, apagar a sobrecarga quebrada e limpar o ruído. Impacto alto, esforço baixo.
5. Alçada de pagamento no banco, inclusive na baixa em lote. Impacto alto, esforço médio.
6. Reconciliar o ledger de migrations e destravar a análise de crédito. Impacto alto, esforço baixo a médio.
7. Guardas nas funções expostas e HMAC no `mcp-query`. Impacto alto, esforço baixo.
8. Baixa com lock otimista, CHECK de valor e bloqueio de delete de título pago. Impacto médio a alto, esforço baixo.
9. PIX à prova de duplicidade, antes de ativar o Asaas. Impacto alto quando ligado, esforço médio.
10. Leitor de boleto (ciclo do fator) e CNPJ alfanumérico. Impacto médio e crescente, esforço baixo a médio.

## Roadmap

Estimativa de nota: cerca de 6,2 depois dos Quick Wins e cerca de 7,5 depois das duas sprints.

### Quick Wins (1 a 3 dias)
- Desligar o cadastro público e tirar a aba de cadastro.
- MFA nos admins e `MFA_ADMIN_ENFORCED`.
- Conta E2E fora de produção, senha trocada, regra de branch no environment `Production`.
- Triggers de auditoria e remoção da policy `WITH CHECK (true)`.
- Restaurar `run_integrity_cycle`; remover a sobrecarga quebrada e o job vazio da régua.
- Guardas em `relatorio-diario-anomalias`, `whatsapp-ai-analyzer`, `copilot-tributario` e `sso-validate-config`.
- Lock otimista nos diálogos de baixa e CHECK `valor_pago <= valor`.
- Correção do fator de vencimento do boleto.
- Kill-switch `INTEGRACOES_DESATIVADAS=bitrix24`.

### Sprint 1 (1 a 2 semanas)
- Trigger de alçada em `contas_pagar`.
- Reconciliar o ledger e aplicar as migrations pendentes.
- PIX: índice único, reserva atômica, teto e alçada.
- `mcp-query` com HMAC e timestamp, mais rate limit.
- Soft delete e bloqueio de delete de título pago ou de mês fechado.
- OFX com FITID; acordo de parcelamento em uma RPC só.
- CNPJ alfanumérico em validadores, máscaras e funções SQL de NF-e.
- Policies do bucket `comprovantes-financeiro`; REVOKE de `chave_pix` e `cpf_cnpj` nas tabelas base.
- Testes de RLS no CI; aviso de falha de CI.
- Configurar e testar a régua de cobrança.

### Sprint 2 (2 a 4 semanas)
- Camada de dados (repositórios e fábrica de queryKey) e paginação server-side.
- Dinheiro em centavos com um helper único; varredura de fuso horário.
- Ensaio de restore (PITR) e staging real.
- Arquivar os 19 relatórios da raiz; atualizar `ARCHITECTURE.md`, `ESTADO_ATUAL.md` e `EDGE_FUNCTIONS_CATALOG.md`.
- `lint:strict` no CI, regras type-aware, `noUncheckedIndexedAccess`.
- Tirar os E2E da quarentena e baixar o CI para menos de 15 min.
- Desligamento completo do Bitrix24 (ver seção Por stack).
- Reduzir o custo do próprio monitoramento: crons de 10 min e `watch_cron_failures` com média de 2,4 s.

## As 20 dimensões

### 1. Arquitetura — 6/10
**Evidências**
- Pastas por tipo, não por feature: `components/` 1.025 arquivos, `hooks/` 340, `lib/` 459, `pages/` 269.
- Não há camada de serviço: 315 arquivos importam o client Supabase, e 81 componentes ou páginas chamam `.from()` direto (ex.: `src/pages/OrcamentoEvento.tsx:38`).
- 3 ciclos de import. O ciclo real em runtime é `integrations/supabase/client.ts:2` ↔ `lib/telemetry.ts:10`.
- `src/lib/arquitetura/` tem manifesto DDD com testes de conformidade, mas só cobre o domínio tributário.
- 4 ADRs em duas numerações (`docs/adr/0001`, `docs/ADR-001..003`).

**Para chegar a 10**
- Repositórios por domínio e uma fábrica de queryKey (hoje são 742 inline), com lint que proíba Supabase em `components/` e `pages/`.
- Quebrar o ciclo client ↔ telemetry.
- Estender o manifesto ao financeiro.
- Corrigir `docs/ARCHITECTURE.md`, que fala em React 18/Vite 5 e cita `src/services`, que não existe.

### 2. Autenticação — 3/10
**Evidências**
- Ponto forte: o guard central valida o token no servidor (`_shared/auth-guard.ts:119`), rejeita a anon key (`:107`) e compara segredos em tempo constante (`:274-303`).
- 0 fatores MFA; exigência de MFA para admin desligada.
- Cadastro público aberto, com 2 contas desconhecidas.
- O bloqueio por tentativas não funciona: as funções que incrementam o contador não têm EXECUTE para anon/authenticated, e o log de falha (`useAuthValidation.ts:134`) é barrado pela RLS sem aviso.
- Política de senha e checagem HIBP só no navegador, com fail-open (`PasswordStrengthIndicator.tsx:36-52`).
- Sem timeout de inatividade; refresh token de agosto ainda ativo.
- Usuário de E2E é admin de produção.

**Para chegar a 10**
- Cadastro só por convite.
- MFA obrigatório para admin e financeiro, com checagem `aal2` no front e no servidor.
- CAPTCHA no login ou lockout por Auth Hook.
- Política de senha no servidor (12+, leaked password protection) registrada em `config.toml`.
- Time-box de sessão de 12 h e inatividade de 30 min.
- E2E contra staging, com papel mínimo.

### 3. Autorização — 5/10
**Evidências**
- RLS em 271 de 271 tabelas, 596 policies e nenhuma tabela com RLS sem policy; isolamento por `empresa_acessivel()`.
- 172 funções SECURITY DEFINER, todas com `search_path` fixo; só 2 executáveis por anon. As RPCs de admin (`delete_cron_job`, `toggle_cron_job`, `reprocess_dlq`) checam `has_role`.
- Alçada de pagamento não aplicada no banco; a baixa em lote a ignora.
- Edge: 95 funções com service role, das quais 48 checam papel ou empresa, 22 usam segredo, 20 só exigem login e 4 não checam nada.
- Bucket `comprovantes-financeiro` aberto a qualquer logado.
- `chave_pix` e `cpf_cnpj` saem sem máscara via REST; só as views mascaram.
- Policies legadas em `relatorios_tributarios_agendados` checam só `profiles.role`.

**Para chegar a 10**
- Trigger de alçada.
- Guardas nas 24 funções fracas.
- Policies do bucket por empresa e papel.
- REVOKE por coluna.
- `has_role` que considere a empresa (limitação registrada em `auth-guard.ts:356-360`).
- Testes negativos de RLS no CI.

### 4. Banco de dados — 6/10
**Evidências**
- 100% das tabelas com PK; 262 FKs, todas indexadas; 140 com ON DELETE explícito.
- 389 colunas `numeric`; nenhum `timestamp` sem fuso; 17 de 17 views com `security_invoker`.
- Ledger divergente (achado 8).
- Funções vazias em produção: `run_integrity_cycle()` e `processar_regua_cobranca(…, false)`.
- 321 de 758 índices nunca usados. Sem CHECK em `valor_pago`/`valor_recebido`, que são `numeric` sem escala.
- As maiores tabelas são de telemetria (`edge_function_logs`: 81 MB, 289 mil linhas).

**Para chegar a 10**
- Reconciliar o ledger.
- Detector de drift que compare policies e tabelas, não só o `types.ts` (`schema-drift.yml:59-72`).
- CHECKs de valor e `numeric(15,2)`.
- Restaurar as funções vazias.
- Retenção menor para telemetria.

### 5. CI/CD — 6,5/10
**Evidências**
- `ci.yml` roda gitleaks (baseline que só encolhe), `bun audit` bloqueante, lint, type-check, testes, cobertura, build, limite de 600 KB por chunk e checagem do `env.manifest`.
- CodeQL, dependency-review, actionlint e zizmor; actions fixadas por SHA; Dependabot.
- Deploy de funções e migrations só de main, com `Production-Ops` (revisor: o dono).
- Proteção de main: 8 checks obrigatórios e `enforce_admins`, mas sem revisão obrigatória e com `strict=false`.
- O environment `Production` não tem regra de branch nem revisor e guarda `SUPABASE_DB_PASSWORD` e `SUPABASE_ACCESS_TOKEN`; `supabase-linter.yml:50` roda em PR.
- CI de 32 a 40 min; 2.500 runs (o cron "Contexto IA" roda a cada 10 min); 50 alertas CodeQL abertos, quase todos em `scripts/`.

**Para chegar a 10**
- Regra de branch no `Production`.
- Aviso de falha.
- Versionamento (CHANGELOG em 1.0.0 de 15/01/2025, `package.json` em 2.0.0).
- CI abaixo de 15 min e triagem do CodeQL.

### 6. Integridade de dados — 3/10
**Evidências**
- Ponto forte: idempotência de webhooks por RPC atômica (`_shared/webhook-idempotency.ts:46-82`), 5 RPCs transacionais (`20260913140000`) e UNIQUE em `extrato_bancario.hash_transacao`.
- Achados 4, 6 e 10: sem auditoria, PIX sem reserva atômica, baixa sem lock e delete físico.
- OFX ignora o FITID no hash (`useConciliacao.ts:216`).
- Acordo de parcelamento em 4 escritas sem transação (`useAcordosParcelamento.ts:62-122`).
- Hoje: 3 títulos "pagos" sem valor e 2 "recebidos" sem valor.

**Para chegar a 10**
- Auditoria por trigger.
- Baixa e quitação por RPC com `FOR UPDATE`.
- Soft delete com trava de período fechado.
- Idempotência real no PIX e no OFX.
- Invariantes ativas.

### 7. Documentação — 5/10
**Evidências**
- README com setup; `docs/api/openapi.yaml` com 16 paths; `RUNBOOK.md` e mais 5 runbooks; os 8 guias de `docs/agentes/` existem.
- `ARCHITECTURE.md:4-5` fala em "Vite 5" e "Lovable Cloud"; `EDGE_FUNCTIONS_CATALOG.md` diz 87 funções, mas são 114.
- `ESTADO_ATUAL.md` (93 KB) tem como data mais recente 16/08/2026.
- Versão do Node diferente em três documentos.
- 19 relatórios e planos na raiz; 135 .md em `docs/`.

**Para chegar a 10**
- Arquivar os relatórios antigos.
- Gerar o catálogo e o diagrama ER no CI.
- Validar o OpenAPI no CI.
- Unificar os ADRs e reescrever o CONTRIBUTING.

### 8. Infraestrutura / DevOps — 5/10
**Evidências**
- `vercel.json` tem HSTS com preload, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy e CSP aplicada. Conferido no arquivo; a checagem ao vivo foi bloqueada pelo proxy.
- O `script-src` tem `'unsafe-inline' 'unsafe-eval'`, `*.lovable.app` e `cdn.jsdelivr.net`.
- Sem IaC; o `config.toml` só tem `verify_jwt` (112 blocos).
- Log de ensaios de DR vazio (`BACKUP_DR.md:69-71`); PITR não verificado; Storage sem backup externo.
- Staging não comprovado; uptime monitor só como sugestão.

**Para chegar a 10**
- Um ensaio de restore registrado.
- Staging real.
- `[auth]`, `[db]` e `[storage]` no `config.toml`.
- CSP sem `unsafe-eval`.
- Uptime externo na função `health`.

### 9. Logging / Monitoring — 5/10
**Evidências**
- Ponto forte: `withEdgeObservability` nas 114 funções, `x-request-id`, logger JSON e redação de PII.
- Sentry no front com `beforeSend`, mas opcional e "sem tráfego observável" (`prod-readiness.md:638`).
- Achado 5: monitor vazio, 2.286 alertas, botão de resolver quebrado.
- `validation.ts:30` grava `payload_preview` em texto sem redação de dígitos crus, telefone e nome.
- E-mail de alerta com 429.

**Para chegar a 10**
- Alertas deduplicados e com dono.
- `close_stale_integrity_alerts()` agendado.
- Sentry obrigatório em produção.
- Redação no preview do payload.

### 10. Observabilidade — 5/10
**Evidências**
- web-vitals (CLS, INP, LCP) em `frontend_performance_logs`; correlação por request id.
- Só 28 funções repassam a correlação; não há tracing até n8n e Asaas.
- Sem SLO/SLI; sem runbook ligado a cada alerta; 0 feature flags.
- O monitoramento é a maior carga do banco: `watch_cron_failures` com média de 2,4 s; 39 crons e 12.971 execuções por semana.

**Para chegar a 10**
- 2 ou 3 SLOs de negócio.
- Feature flags em tabela.
- Enxugar a telemetria.

### 11. Lógica de negócio — 4/10
**Evidências**
- Regras espalhadas entre `lib/`, hooks e 262 funções SQL; 41 componentes escrevem direto no banco.
- Float no front: 467 `.toFixed`, 68 `parseFloat` e 127 somas `reduce`. O helper em centavos (`lib/currency.ts:215`) é usado em 1 arquivo, e há 29 arredondadores locais.
- A prévia de parcelamento mostra 3 × 33,34 = 100,02 (`useAcordosParcelamento.helpers.ts:12`), mas grava 33,34 + 33,33 + 33,33.
- Fuso: 55 `new Date(...vencimento)`, 42 `toISOString().slice(0,10)` e 160 `CURRENT_DATE` em UTC no SQL.
- `contas_receber` aceita "pago" e "recebido"; `totais_contas_receber` só exclui "pago".
- Boleto sem vencimento (achado 12). CNAB não existe, embora a UI fale em remessas. Juros e multa só no Asaas.

**Para chegar a 10**
- Módulo único de dinheiro em centavos.
- Datas de negócio em `America/Sao_Paulo`.
- Máquina de estado do título no banco.
- Unificar "pago" e "recebido".
- Testes de ciclo do boleto e de parcelamento.

### 12. Manutenibilidade — 6/10
**Evidências**
- Nenhum arquivo de produção acima de 1.000 linhas; 7 acima de 500; `max-lines` de 400; 2 TODOs reais.
- 48 arquivos sem importador (ex.: `charts/RechartsExample.tsx`, `ui/data-grid.tsx`).
- 9 formatadores de moeda e 8 de data.
- Dependências atrasadas: recharts 2, tailwind 3, web-vitals 3, sonner 1; `@hookform/resolvers` 3 com zod 4; `@types/node` 20 com engine pedindo Node 22.

**Para chegar a 10**
- Remover os órfãos e os plugins de eslint sem uso.
- Consolidar os formatadores.
- Subir as majors.
- Quebrar os arquivos acima de 500 linhas.

### 13. Operacionalidade — 5/10
**Evidências**
- `INCIDENTES.md` com S1 a S3 e rollback na Vercel; `HOTFIX.md` com worktree isolado.
- Kill-switch por integração (`_shared/resilience.ts:121-145`), mas circuit breaker em só 2 de 59 funções com fetch externo, com estado em memória.
- 1.091 migrations sem nenhuma reversão; a volta depende de PITR não verificado.
- O runbook cita uma tabela `feature_flags` que não existe.

**Para chegar a 10**
- Circuit breaker em Asaas, Bling, SEFAZ e Open Finance.
- Feature flags.
- Ensaio de PITR.
- Runbooks de "banco lento", "fila cheia" e "API de terceiro fora".

### 14. Performance — 6/10
**Evidências**
- 135 `lazy()` por rota; `manualChunks` com 10 vendors; o CI reprova chunk acima de 600 KB.
- `QueryClient` com staleTime de 2 min.
- `.range()` aparece 14 vezes contra 831 `.from()`; 67 arquivos com `select` sem limite (ex.: `OrcamentoEvento.tsx:38-42` lê as contas inteiras e agrega no cliente).
- Debounce em 7 arquivos e virtualização em 3.
- O banco não tem problema hoje: as queries mais pesadas são do próprio monitoramento.

**Para chegar a 10**
- Paginação ou RPC agregada.
- Debounce padrão.
- Orçamento de LCP e INP no CI.
- Medir o LCP real (não verificado).

### 15. Qualidade de código — 6/10
**Evidências**
- Regra custom `no-floating-supabase-write`; Husky com lint-staged e gitleaks no commit, tsc e vitest no push; PR template.
- O CI roda `lint`, não `lint:strict`; regras importantes são só warning; sem regras type-aware.
- 105 `catch` vazios (`allowEmptyCatch: true`), 75 `eslint-disable`, 51 `console.*` fora de testes.
- Prettier só nos arquivos alterados; sem commitlint.

**Para chegar a 10**
- `lint:strict` com `max-warnings 0` e `recommendedTypeChecked`.
- Tratar os catches.
- Prettier global.
- Hook commit-msg.

### 16. Segurança — 4/10
**Evidências**
- Pontos fortes: CORS por allowlist (`_shared/cors.ts:18-28`), HMAC de webhooks em fail-closed (`_shared/webhook-auth.ts:129-186`), nenhum segredo no código ou no bundle, 0 alertas de Dependabot e de secret scanning.
- Achados 1, 2 e 7: cadastro aberto, sem MFA, senha de admin em jobs de PR, `mcp-query`.
- HMAC sem anti-replay (`webhook-auth.ts:152-172`).
- SSRF em `sso-validate-config:45,79`, `send-push-notification:124` e `sync-profile-to-bitrix:226`.
- 6 funções devolvem `error.message` cru; 11 funções de IA paga sem rate limit; 61 arquivos com `deno.land/x`; `allowlist` padrão de CORS inclui localhost.

**Para chegar a 10**
- Os itens de Autenticação.
- HMAC com timestamp.
- Allowlist de host nos fetch.
- Rate limit nas funções de IA.
- CSP sem `unsafe-eval`.
- Rotação de segredos registrada; pentest.

### 17. Testes — 6/10
**Evidências**
- 346 arquivos de teste em `src/`, 83 em funções (43 das 114 funções), 6 pgTAP e testes de contrato.
- Cobertura mínima de 66% de linhas (o medido foi 71,8%), sem ratchet. CI verde nas 5 últimas runs de main.
- 29 specs E2E (`*.e2e.ts`), 11 bloqueantes e 18 em quarentena (`ci.yml:682-735`).
- `scripts/security/test-tenant-*.sql` fora de qualquer workflow; nenhum teste de carga.

**Para chegar a 10**
- RLS no CI contra staging.
- E2E fora da quarentena.
- Ratchet de cobertura.
- k6 nos fluxos principais.
- Testes para cada achado desta auditoria.

### 18. Tipagem — 7/10
**Evidências**
- `strict: true`; baseline de strictNullChecks zerada; 1 `: any`, 0 `as any`, 0 `@ts-ignore`.
- `types.ts` gerado toda semana (`schema-drift.yml:59-62`); client tipado.
- 156 `as unknown as`; `supabase-dynamic.ts:83` usado em 36 arquivos.
- `tsconfig.app.json` com `strict: false` (resto antigo); testes fora do tsc.
- Zod em 27 arquivos; pouca validação de resposta em runtime.

**Para chegar a 10**
- `noUncheckedIndexedAccess`.
- Testes no tsc.
- Apagar `tsconfig.app.json`.
- Regenerar os tipos para eliminar `supabaseDyn`.
- Zod nas respostas externas.

### 19. Validação — 5/10
**Evidências**
- Gate de Zod no CI (`scripts/security/zod-coverage.sh`): 111 de 114 funções; validadores BR com 61 testes; magic bytes no upload (limite de 10 MB no servidor).
- O gate não pega `req.text()`/`formData` (`sefaz-dfe-puxar:559`).
- Quatro formatos de erro 4xx; front e edge não compartilham schemas (zod 4 contra zod 3.22).
- 13 de 34 formulários com zodResolver; 0 `multipleOf(0.01)`.
- PIX sem validação de valor; DV de campo de boleto não conferido; CNPJ alfanumérico rejeitado; importação de extrato e XML sem limite de tamanho.

**Para chegar a 10**
- Schemas de domínio compartilhados.
- Formato único de 422.
- Valor monetário com `multipleOf(0.01)` e teto.
- Limite de tamanho em todo upload.

### 20. Operações (processos) — 6/10
**Evidências**
- Fluxo Git, hotfix, deploy e definição de pronto em `AGENTS.md` e `docs/agentes/`; Dependabot; inventário semanal do estado real.
- `docs/postmortems/` exigido no runbook, mas inexistente; nenhum post-mortem.
- Nenhum aviso de falha; sem release nem tag.
- Backlog técnico só em relatórios markdown.

**Para chegar a 10**
- Primeiro post-mortem (o monitor vazio é um bom candidato).
- Releases com notas.
- Revisão de segurança trimestral.
- Backlog técnico em issues.

## Por stack

### Supabase
- RLS em 100% das tabelas (conferido em `pg_policies`); `supabase gen types` semanal; funções com tratamento de erro e observabilidade padronizados.
- Pooler: não verificado (a API de gestão respondeu 401).
- Advisor de segurança: `registrar_decisao_elisao` com `search_path` mutável; 2 SECURITY DEFINER para anon e 54 para logados (as sensíveis conferidas têm guarda).

### Bitrix24: desligamento
O Bitrix24 sai do ecossistema (decisão do dono em 2026-11-28). Inventário do que precisa ser desligado:
- **Edge functions:** 6 dedicadas (`bitrix24-sync`, `bitrix24-webhook` público, `enviar-bitrix24-tributario`, `log-sped-bitrix24`, `sincronizar-anomalia-bitrix24`, `sync-profile-to-bitrix`) e outras 4 que citam Bitrix.
- **Tabelas:** 7 (`bitrix24_activities`, `bitrix24_stage_mappings`, `bitrix24_tokens`, `bitrix_field_mappings`, `bitrix_sync_logs`, `bitrix_webhook_events`, `bitrix_oauth_tokens`).
- **Colunas de vínculo:** 15, em `clientes`, `contas_receber`, `boletos`, `anomalias_detectadas`, `alert_configurations` e `elisao_tarefas_acionaveis`.
- **Resto:** 46 arquivos do front e a função SQL órfã `trigger_bitrix24_sync`.
- **Uso em 30 dias:** 6 chamadas a `sync-profile-to-bitrix`; `bitrix_oauth_tokens` vazia.
- **Ordem de desligamento:** kill-switch e undeploy das funções → remoção do código → migration apagando tabelas e colunas, depois de definir quem assume o CRM.

### n8n
- `n8n-callback`: HMAC com fallback para segredo estático e sem idempotência (`index.ts:171-209`), então um replay duplica alertas e `audit_logs`. O comentário do `config.toml` diz o contrário.
- Os workflows dentro do n8n não foram auditados nesta rodada.

## Não auditável nesta rodada
- Headers ao vivo e LCP real: o proxy da sessão bloqueou o domínio de produção. A avaliação usou o `vercel.json`.
- Deploys e erros de runtime na Vercel: a API respondeu 403.
- Configuração do Auth e PITR via API de gestão do Supabase: respondeu 401. O Auth foi avaliado por `auth.*` e pelo código.
- Lint, tsc e testes locais: sem `node_modules`. Usei o CI de main, verde nas 5 últimas runs.
- Workflows do n8n.

## Nota final
**5,0/10.** A engenharia de base é acima da média para o tamanho da operação: banco bem modelado, RLS completa, CI com gates de segurança, tipagem estrita e observabilidade padronizada. O problema são os controles de dinheiro e identidade: MFA, lockout, auditoria, monitor de integridade, alçada no banco e régua foram construídos e não ligados, ou ficaram só na tela. Com uso de piloto, quase tudo é risco latente, e corrigir agora custa dias, não semanas. Os Quick Wins levam a nota para cerca de 6,2, e as duas sprints para perto de 7,5.
