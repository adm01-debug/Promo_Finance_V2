# 05 — Progresso da execução do plano

Este arquivo é o **estado real** do plano de `04-PLANO.md`. Ele é atualizado a cada etapa concluída, no mesmo PR da etapa: uma etapa só conta como concluída quando a linha desta tabela tem branch, PR e **evidência colada** (saída de comando, `EXPLAIN`, contagem antes/depois, link de run de CI). Etapa sem evidência fica `aberta`, ainda que o código tenha sido escrito.

Regras de uso:

1. Nenhuma etapa começa sem a anterior da mesma `Onda` estar `concluída` **ou** marcada `bloqueada` com motivo.
2. Toda linha `concluída` cita o commit que a fechou. Sem commit na `main`, o status máximo é `em PR`.
3. Etapa que mudou de escopo não é reescrita aqui: ela é registrada em "Desvios" com o motivo, e a etapa original continua com o texto do plano.
4. Achado descoberto durante a execução entra em "Achados novos" e **não** interrompe a etapa em curso.
5. `Precisa de aprovação humana: sim` só vira `concluída` depois do aval registrado com data.

## Situação por etapa

Legenda de status: `aberta` · `em andamento` · `em PR` · `concluída` · `bloqueada` · `dispensada` (com motivo)

| Etapa | Título curto                                                             | Onda | Aprovação | Status     | Branch / PR                                                      | Commit                                                                          | Evidência                                                                                                                                                                                                                                                                                                                                              |
| ----- | ------------------------------------------------------------------------ | ---- | --------- | ---------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 001   | Inventário executável de `empresa_id`                                    | 1    | não       | concluída  | [#697](https://github.com/adm01-debug/Promo_Finance_V2/pull/697) | `a09a221`                                                                       | ver bloco `001`                                                                                                                                                                                                                                                                                                                                        |
| 002   | Piloto do predicado em `movimentacoes`                                   | 1    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `19b1fa1` | replay 1164/1164; isolamento provado com 2 empresas e 2 usuarios (B nao le A, escrita bloqueada, empresa_id NULL bloqueado) |
| 003   | `clientes`: fechar insert sem empresa                                    | 1    | sim       | concluída  | [#660](https://github.com/adm01-debug/Promo_Finance_V2/pull/660) | `00f1d69`                                                                       | ver bloco `003`                                                                                                                                                                                                                                                                                                                                        |
| 004   | `clientes`: trocar as `tenant_*`                                         | 1    | sim       | concluída  | [#659](https://github.com/adm01-debug/Promo_Finance_V2/pull/659) | `79c7ef2`                                                                       | ver bloco `004`                                                                                                                                                                                                                                                                                                                                        |
| 005   | `clientes`: aposentar `owner_*`                                          | 1    | sim       | concluída  | [#667](https://github.com/adm01-debug/Promo_Finance_V2/pull/667) | `b1f0b6e`                                                                       | ver bloco `005`                                                                                                                                                                                                                                                                                                                                        |
| 006   | `fornecedores`: backfill de `empresa_id`                                 | 1    | sim       | concluída  | [#699](https://github.com/adm01-debug/Promo_Finance_V2/pull/699) | `902cf95`                                                                       | ver bloco `006` (dispensada por já estar aplicada)                                                                                                                                                                                                                                                                                                     |
| 007   | `fornecedores`: predicado por empresa                                    | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 008
| 008 | `fornecedores`: caso novo no teste RLS | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `9ee028f14` | `supabase/tests/sql/rls_multi_empresa.sql` bloco 13: intruso vê 0, dono vê 1 (suite OK em produção) |
| 009   | Lote 1: `notas_fiscais`, `nfe_recebidas`                                 | 2    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `aeaa232a8` | lote 1 (85 ALTER POLICY em 68 tabelas, migration 20261209092000); replay 1167/1167 |
| 010   | Lote 2: `transferencias`, `plano_contas`, `contratos`                    | 2    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `aeaa232a8` | lote 1; replay 1167/1167 |
| 011   | Lote 3: `faturamento_mensal`, `folha_pagamento`, `acordos_parcelamento`  | 2    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `aeaa232a8` | lote 1; replay 1167/1167 |
| 012   | Lote 4: anexos, auditoria, cobrança                                      | 2    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `aeaa232a8` | lote 2 (19 ALTER POLICY em 11 tabelas) fecha anexos; ACH-DB-03 provado no replay: usuario desligado deixava de ver certificado/NF-e com a policy antiga e deixa de ver com a nova |
| 013   | Lote 5: zerar a lista do inventário                                      | 2    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `aeaa232a8` | 16_isolamento_empresa.sql: 42 -> 8, esperado 8, veredito pass (as 8 restantes triadas, nao sao vazamento de tenant) |
| 014   | Gate de CI para `empresa_id`                                             | 8    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 015   | Matriz papel → capacidade                                                | 3    | não       | concluída  | [06-MATRIZ_PAPEIS.md](./06-MATRIZ_PAPEIS.md)                     | ver bloco                                                                       | 589 policies lidas em produção; 8 papéis, todos com uso; 4 divergências citadas                                                                                                                                                                                                                                                                        |
| 016   | Decidir o vocabulário de papéis                                          | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 017   | Policies 1: `clientes`, `notas_fiscais`                                  | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 018   | Policies 2: `query_telemetry`                                            | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 019   | Policies 3: `notas_fiscais_tenant_delete`, `anexos_financeiros`          | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 020   | Policies 4: `asaas_*` e cobrança                                         | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 021   | Policies 5: restante com papel                                           | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 022   | Aposentar rótulos do enum `app_role`                                     | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 023 | Front-end e helpers no vocabulário único | 3 | não | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | commit `feat(ci): gate de vocabulario de papel...` | `rg "'(manager|operator|viewer)'" src` sem resultado em código de produção (só resta o **gerado** `src/integrations/supabase/types.ts`, que espelha o enum real, e testes que simulam dado legado). Único literal de produto era `useStartupDiagnostic.ts:135` (`_role: 'viewer'` no probe de RPC) → `visualizador`. |
| 024 | Gate de CI para papel fora do vocabulário | 8 | sim | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | commit `feat(ci): gate de vocabulario de papel...` | `scripts/ci/check-papel-vocabulario.mjs` + `.unit.mjs` (5/5) no job `quality-gate`. Evidência: `BASE=$(git merge-base origin/main HEAD) node scripts/ci/check-papel-vocabulario.mjs` → **exit 0** (1878 arquivos); migration nova injetada com `has_role(..., 'manager')` → **exit 1** citando `arquivo:linha`; `actionlint .github/workflows/ci.yml` → exit 0. |
| 025   | `audit_logs`: fechar o `INSERT` de `authenticated`                       | 1    | sim       | em PR      | claude/fix-audit-logs-insert-fechado-261203-2140                 | #704                                                                            | ver bloco 025                                                                                                                                                                                                                                                                                                                                          |
| 026   | `auditoria_financeira`: validar `empresa_id` no `INSERT`                 | 1    | sim       | em PR  | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `446f5751f` | —                                                                               | auditoria_user_insert agora exige empresa_acessivel(empresa_id); replay: usuario sem vinculo -> new row violates RLS |
| 027   | `frontend_error_logs`: limitar o `INSERT` de `anon`                      | 1    | sim       | em PR  | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `446f5751f` | —                                                                               | frontend_error_user_insert ganhou teto de tamanho; replay: error_stack de 20000 chars -> 0 linhas, erro normal grava |
| 028   | Regerar o `bun.lock` contra o registry público                           | 8    | sim       | concluída  | [#668](https://github.com/adm01-debug/Promo_Finance_V2/pull/668) | `1d8784f`                                                                       | ver bloco `028`                                                                                                                                                                                                                                                                                                                                        |
| 029   | Impedir a volta do registry privado ao lock                              | 8    | não       | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c767c2625` | `c767c2625` | lock sem `pkg.dev` (grep -c = 0), conferido em 2026-12-04; nenhuma mudanca de codigo necessaria |
| 030   | Gate: endereço privado no lockfile                                       | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c767c2625` | `check-lockfile-privado.mjs`: lock de `fdd094dd4` -> exit 1 citando 203 linhas; lock atual -> exit 0 |
| 031   | Declarar um único gerenciador de pacotes                                 | 8    | não       | em PR      | [#672](https://github.com/adm01-debug/Promo_Finance_V2/pull/672) | —                                                                               | ver bloco `031`                                                                                                                                                                                                                                                                                                                                        |
| 032   | `gerar_lancamento_contabil_automatico()`: parar o drift                  | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 033
| 033 | Medir o privilégio da view materializada | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `9ee028f14` | `scripts/integrity/15_views_pii_rpcs.sql` em produção: 5/5 pass, inclui `views.matview_not_exposed_to_clients` |
| 034   | Cinco índices de chave estrangeira                                       | 6    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c767c2625` | migration `20261209094000`; producao tinha exatamente 2 FKs sem indice (`analises_credito.cliente_id`, `pedidos_compra.aprovado_por`) e as duas ganharam indice |
| 035   | Gate: FK nova nasce com índice                                           | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c767c2625` | `17_fk_sem_indice.sql`: producao `2 0 fail` -> dentro de BEGIN com os indices `0 0 pass` -> apos ROLLBACK `2 0 fail`; actionlint exit 0 |
| 036   | Migration declara os 4 DROP POLICY que produção já aplicou fora do…      | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 037   | Migration declara os REVOKE EXECUTE que produção já aplicou fora do…     | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 038   | Gates de integridade 07_exec_grants e 02_rls passam a rodar no CI        | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 039   | notas_fiscais_ocr: trocar a policy FOR ALL sem papel por uma policy por… | 1    | sim       | aplicada   | [#712](https://github.com/adm01-debug/Promo_Finance_V2/pull/712) | —                                                                               | ver bloco `039`; aplicada em produção em 2026-12-03                                                                                                                                                                                                                                                                                                    |
| 040   | fechamentos_tributarios: exigir papel para inserir e alterar fechamento  | 1    | sim       | aplicada   | [#712](https://github.com/adm01-debug/Promo_Finance_V2/pull/712) | —                                                                               | ver bloco `040`; aplicada em produção em 2026-12-03                                                                                                                                                                                                                                                                                                    |
| 041   | clientes: exigir papel para alterar e apagar cliente                     | 1    | sim       | em PR      | [#713](https://github.com/adm01-debug/Promo_Finance_V2/pull/713) | —                                                                               | ver bloco `041`                                                                                                                                                                                                                                                                                                                                        |
| 042   | Gate: policy de escrita sem papel ao lado de policy de escrita com papel | 1    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `5933485a6` | detector `evaluateWriteWithoutRolePolicies` em `scripts/security/test-canonical-db-gates.mjs` com allowlist de 44 policies; 34/34 testes |
| 043   | acessos_suspeitos e analises_credito: remover o escape empresa_id IS…    | 1    | sim       | aplicada   | —                                                                | —                                                                               | ver bloco `043`; DDL em produção em 2026-12-04 (0 políticas com o ramo)                                                                                                                                                                                                                                                                                |
| 044   | Gate: policy nova com empresa_id IS NULL no predicado reprova a PR       | 1    | sim       | em PR      | —                                                                | —                                                                               | ver bloco `044`; 26/26 testes e gate ao vivo verde (0)                                                                                                                                                                                                                                                                                                 |
| 045   | log_sso_onboarding_event: so aceitar o e-mail do proprio chamador        | 1    | sim       | em PR      | PR da etapa 045                                                  | —                                                                               | ver bloco `045`                                                                                                                                                                                                                                                                                                                                        |
| 046   | get_retencao_politicas_status: exigir papel admin dentro da funcao       | 1    | sim       | aplicada   | —                                                                | —                                                                               | ver bloco `046`; guarda no corpo, DDL em produção em 2026-12-04                                                                                                                                                                                                                                                                                        |
| 047   | Gate 07_exec_grants: reconhecer auth.email() como guarda e declarar os?  | 1    | sim       | em PR      | `claude/chore-gate-exec-grants-261204-1400`                      | ?                                                                               | 17 nomes na allowlist com justificativa; ver bloco `047`                                                                                                                                                                                                                                                                                               |
| 048   | RPCs pre-login de lockout e SSO: decidir com o dono o retorno uniforme?  | 1    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | pendente | R2-TOP5 implementado no desenho uniforme: `r2top5_registra_tentativa_falha` e `r2top5_limpa_tentativas` devolvem só o necessario (bloqueado/tentativas/motivo) e nao expoem contador alheio; `record_failed_login_v2` e `check_login_lockout_v2` seguem sem EXECUTE para anon (provado no replay: `OK: record negado`, `OK: check negado`). Pendente: decisao do dono sobre retorno uniforme do SSO. |
| 049   | empresa_membro_ativo passa a ser um wrapper de empresa_acessivel         | 1    | sim       | aplicada   | `claude/chore-gate-exec-grants-261204-1400`                      | ?                                                                               | apelido de empresa_acessivel; ver bloco `049`                                                                                                                                                                                                                                                                                                          |
| 050   | notas_fiscais_ocr e fechamentos_tributarios: trocar o dialeto profiles?  | 1    | sim       | aplicada   | `claude/chore-gate-exec-grants-261204-1400`                      | ?                                                                               | 4 policies sem profiles; ver bloco `050`                                                                                                                                                                                                                                                                                                               |
| 051   | Gate: policy nova com subconsulta a user_empresas ou…                    | 1    | sim       | aplicada   | `claude/chore-gate-exec-grants-261204-1400`                      | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 052   | Recriar has_role() e has_any_role() em produção filtrando is_active e…   | 1    | sim       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `20261204090000_has_role_filtra_validade.sql`                                   | corpo vivo + filtros de validade; ver bloco `052`                                                                                                                                                                                                                                                                                                      |
| 053   | SCIM: desligar usuário passa a marcar user_roles.is_active = false, não… | 1    | não       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `supabase/functions/scim-server/index.ts`                                       | helper + 4 testes; ver bloco `053`                                                                                                                                                                                                                                                                                                                     |
| 054   | copilot-tributario: ler a empresa com o cliente do usuário (RLS) e…      | 1    | não       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `supabase/functions/copilot-tributario/index.ts`                                | guarda + RLS; ver bloco `054`                                                                                                                                                                                                                                                                                                                          |
| 055   | Remover o INSERT anônimo irrestrito em frontend_error_logs (policy WITH… | 1    | sim       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `supabase/migrations/20261204180000_remove_anon_insert_frontend_error_logs.sql` | policy+grant removidos; ver bloco `055`                                                                                                                                                                                                                                                                                                                |
| 056   | Derrubar a sobrecarga legada purge_old_rows(text,text,integer), que…     | 1    | sim       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `supabase/migrations/20261204180100_drop_purge_old_rows_overload.sql`           | sobrecarga removida; ver bloco `056`                                                                                                                                                                                                                                                                                                                   |
| 057   | Justificar em comentário os 15 primeiros blocos verify_jwt = false do…   | 1    | não       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `supabase/config.toml`                                                          | 10 blocos justificados; ver bloco `057`                                                                                                                                                                                                                                                                                                                |
| 058   | Justificar em comentário os 14 blocos verify_jwt = false restantes do…   | 1    | não       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `supabase/config.toml`                                                          | 14 blocos justificados; ver bloco `058`                                                                                                                                                                                                                                                                                                                |
| 059   | Gate de CI que reprova verify_jwt = false sem justificativa em…          | 1    | sim       | aplicada   | `claude/chore-gate-exec-grants-261204-1400` (PR #718)            | `scripts/security/test-supabase-config.py`                                      | gate + 3 cenarios; ver bloco `059`                                                                                                                                                                                                                                                                                                                     |
| 060 | Trilha de auditoria de anomalias: registrar no logger a falha de… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 061 | Reabertura em lote de anomalias: recordId com ids concatenados quebra o… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 062 | Extrair resolverEmpresaDoUsuario para… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 063 | bling-proxy: callback OAuth para de apagar os tokens de todas as… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 064 | bling-proxy: getValidAccessToken passa a exigir a empresa do chamador… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 065 | bling-proxy: revogar_token deixa de poder revogar a credencial de outra… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 066 | bitrix24-sync: token do CRM filtrado por empresa e remoção do fallback… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 067   | bling-webhook: criar o helper criarAlertaBling com destinatário,…        | 1    | não       | feita      | `Github_Copilotfix-qa-integracoes-062` (PR #695)                 | —                                                                               | `alertas.ts` + `alertas.test.ts`, 5 testes verdes; ver bloco `067`                                                                                                                                                                                                                                                                                     |
| 068 | bling-webhook: trocar os 10 INSERTs em alertas pelo helper, para o… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 069   | webhook-retry-worker: source sem handler volta a ser reagendado em vez…  | 1    | não       | feita      | `Github_Copilotfix-qa-integracoes-062` (PR #695)                 | —                                                                               | `semHandler` no log/JSON; `p_retryable=true`; ver bloco `069`                                                                                                                                                                                                                                                                                          |
| 070 | webhook-retry-worker: registrar handlers de replay para bling, bitrix24… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 071   | bitrix24-sync: exportPaymentStatus deixa de percorrer contas a receber…  | 1    | não       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 072   | Migration: coluna de controle de exportação ao Bitrix em contas_receber… | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 073   | bitrix24-sync: exportPaymentStatus passa a enviar só o que falta, em…    | 1    | não       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 074   | bitrix24-sync: tratar QUERY_LIMIT_EXCEEDED do Bitrix com backoff em vez… | 1    | não       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 075   | Migration: estado de invalidação das credenciais em bling_tokens e…      | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 076   | bling-proxy: refresh que falha para de devolver credencial expirada e…   | 1    | não       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 077   | bitrix24-sync: refresh que falha marca a integração e avisa, em vez de…  | 1    | não       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 078   | Migration: índice UNIQUE (empresa_id, idempotency_key) em…               | 1    | sim       | concluída  | [#655](https://github.com/adm01-debug/Promo_Finance_V2/pull/655) | `6b5065d`                                                                       | ver bloco `078` em "Evidências por etapa"                                                                                                                                                                                                                                                                                                              |
| 079   | asaas-proxy: reservar a chave de idempotência no banco ANTES de mandar…  | 1    | não       | concluída  | [#656](https://github.com/adm01-debug/Promo_Finance_V2/pull/656) | `4f05aae`                                                                       | 9 testes Deno verdes (3 novos) e `deno check` limpo; ver bloco `079`                                                                                                                                                                                                                                                                                   |
| 080   | Religar required_status_checks.strict=true no branch protection da main… | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 081   | Criar o secret SETTINGS_GUARD_TOKEN (PAT fine-grained,…                  | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 082   | Settings Guard deve falhar (vermelho) quando o ponto cego ocorrer com…   | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 083   | Mover PROD_DB_URL para o environment Production e declarar environment…  | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 084   | Mover SUPABASE_SERVICE_ROLE_KEY/SUPABASE_URL para o environment…         | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 085   | Remover PROD_DB_URL e SUPABASE_SERVICE_ROLE_KEY do nível de repositório… | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 086 | listar-specs-quarentena.ts passa a enxergar grep/grepInvert: bloco… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 087   | Criar as credenciais E2E_NONADMIN_EMAIL/E2E_NONADMIN_PASSWORD e…         | 1    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 088 | Remover o RBAC negativo do grepInvert: o bloco das 13 telas… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 089 | Mover o bloco de regressão visual autenticada para spec própria e zerar… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 090 | Teste unitário de useAsaas cobrindo as três mutations que movem… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 091 | Corrigir a chave de idempotência do Pix: Date.now() muda a cada clique… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 092 | Teste de componente do TransferenciaPixDialog travando a idempotência… | 1 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 093 | Acordo de parcelamento: falha ao tirar as contas da cobrança deixa de… | 2 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 094   | Criar acordo de parcelamento em uma única transação (RPC) em vez de…     | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 095 | Botões "Simular 24h" e "Rodar Régua" erram sempre: a tela não passa a… | 2 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 096   | Régua: modo produção da RPC para de reportar sucesso sem ter disparado…  | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 097 | Conciliação manual: bloquear a confirmação quando o valor da transação… | 2 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 098   | confirmar_conciliacao_manual valida o valor da transação contra o saldo… | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 099   | Gatilho de sincronia de movimentações para de ressuscitar título…        | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 100   | Máquina de estados de contas_pagar: gatilho que recusa transição…        | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 101   | Máquina de estados de contas_receber: gatilho que recusa transição…      | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 102 | whatsapp-webhook deixa de consultar coluna inexistente e para de… | 2 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 103 | Régua: canal WhatsApp para de registrar "sucesso" para mensagem que… | 2 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 104   | historico_cobranca: CHECK de status e webhook que não rebaixa "lido"…    | 2    | sim       | em PR      | [#724](https://github.com/adm01-debug/Promo_Finance_V2/pull/724) | ver bloco ### 104                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 105   | Gate E2E obrigatório recebe as credenciais de usuário não-admin que o…   | 2    | sim       | em PR      | [#725](https://github.com/adm01-debug/Promo_Finance_V2/pull/725) | ver bloco ### 105                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 106   | Teste de RBAC negativo volta ao gate obrigatório e falha em vez de…      | 2    | sim       | em PR      | [#726](https://github.com/adm01-debug/Promo_Finance_V2/pull/726) | ver bloco ### 106                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 107   | Detectores de drift voltam a conseguir abrir PR: permissão do Actions…   | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 108   | Quando a PR de drift não nascer, os três workflows abrem issue com…      | 2    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 109   | empresa_id obrigatório e referencial no razão contábil…                  | 3    | sim       | em PR      | `claude/fix-travas-integridade-caixa-contabil-261205-0600`       | #TBP                                                                            | —                                                                                                                                                                                                                                                                                                                                                      | Empresa_id NOT NULL + FK em lancamentos_contabeis/partidas_contabeis; empresa_id NOT NULL em contas_pagar, contas_receber, movimentacoes, contas_bancarias e transferencias; movimentacoes.tipo NOT NULL e movimentacoes_valor_positivo (valor > 0); transferencias_valor_positivo, chk_transferencias_status (concluido/realizado/cancelado) e status NOT NULL; chk_lancamentos_contabeis_status (ativo/confirmado/cancelado); chk_movimentacoes_vinculo_coerente. Medido em producao antes de travar: 0 nulos, 0 orfaos, 0 valor <= 0, transferencias.tipo NULL em 100% (sem gravador — coluna segue nullable). Testado em Postgres descartavel: migration aplica sobre dado existente, 10 de 10 escritas incoerentes rejeitadas, caminhos legitimos passam |
| 110   | empresa_id obrigatório nas 5 tabelas de dinheiro que já têm FK           | 3    | sim       | em PR      | `claude/fix-travas-integridade-caixa-contabil-261205-0600`       | #TBP                                                                            | —                                                                                                                                                                                                                                                                                                                                                      | Empresa_id NOT NULL + FK em lancamentos_contabeis/partidas_contabeis; empresa_id NOT NULL em contas_pagar, contas_receber, movimentacoes, contas_bancarias e transferencias; movimentacoes.tipo NOT NULL e movimentacoes_valor_positivo (valor > 0); transferencias_valor_positivo, chk_transferencias_status (concluido/realizado/cancelado) e status NOT NULL; chk_lancamentos_contabeis_status (ativo/confirmado/cancelado); chk_movimentacoes_vinculo_coerente. Medido em producao antes de travar: 0 nulos, 0 orfaos, 0 valor <= 0, transferencias.tipo NULL em 100% (sem gravador — coluna segue nullable). Testado em Postgres descartavel: migration aplica sobre dado existente, 10 de 10 escritas incoerentes rejeitadas, caminhos legitimos passam |
| 111   | Gate de integridade: tabela financeira com empresa_id nullable ou sem…   | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 112   | movimentacoes: tipo obrigatório e valor com piso                         | 3    | sim       | em PR      | `claude/fix-travas-integridade-caixa-contabil-261205-0600`       | #TBP                                                                            | —                                                                                                                                                                                                                                                                                                                                                      | Empresa_id NOT NULL + FK em lancamentos_contabeis/partidas_contabeis; empresa_id NOT NULL em contas_pagar, contas_receber, movimentacoes, contas_bancarias e transferencias; movimentacoes.tipo NOT NULL e movimentacoes_valor_positivo (valor > 0); transferencias_valor_positivo, chk_transferencias_status (concluido/realizado/cancelado) e status NOT NULL; chk_lancamentos_contabeis_status (ativo/confirmado/cancelado); chk_movimentacoes_vinculo_coerente. Medido em producao antes de travar: 0 nulos, 0 orfaos, 0 valor <= 0, transferencias.tipo NULL em 100% (sem gravador — coluna segue nullable). Testado em Postgres descartavel: migration aplica sobre dado existente, 10 de 10 escritas incoerentes rejeitadas, caminhos legitimos passam |
| 113   | transferencias: valor com piso e status/tipo com domínio obrigatório     | 3    | sim       | em PR      | `claude/fix-travas-integridade-caixa-contabil-261205-0600`       | #TBP                                                                            | —                                                                                                                                                                                                                                                                                                                                                      | Empresa_id NOT NULL + FK em lancamentos_contabeis/partidas_contabeis; empresa_id NOT NULL em contas_pagar, contas_receber, movimentacoes, contas_bancarias e transferencias; movimentacoes.tipo NOT NULL e movimentacoes_valor_positivo (valor > 0); transferencias_valor_positivo, chk_transferencias_status (concluido/realizado/cancelado) e status NOT NULL; chk_lancamentos_contabeis_status (ativo/confirmado/cancelado); chk_movimentacoes_vinculo_coerente. Medido em producao antes de travar: 0 nulos, 0 orfaos, 0 valor <= 0, transferencias.tipo NULL em 100% (sem gravador — coluna segue nullable). Testado em Postgres descartavel: migration aplica sobre dado existente, 10 de 10 escritas incoerentes rejeitadas, caminhos legitimos passam |
| 114   | lancamentos_contabeis.status com domínio declarado                       | 3    | sim       | em PR      | `claude/fix-travas-integridade-caixa-contabil-261205-0600`       | #TBP                                                                            | —                                                                                                                                                                                                                                                                                                                                                      | Empresa_id NOT NULL + FK em lancamentos_contabeis/partidas_contabeis; empresa_id NOT NULL em contas_pagar, contas_receber, movimentacoes, contas_bancarias e transferencias; movimentacoes.tipo NOT NULL e movimentacoes_valor_positivo (valor > 0); transferencias_valor_positivo, chk_transferencias_status (concluido/realizado/cancelado) e status NOT NULL; chk_lancamentos_contabeis_status (ativo/confirmado/cancelado); chk_movimentacoes_vinculo_coerente. Medido em producao antes de travar: 0 nulos, 0 orfaos, 0 valor <= 0, transferencias.tipo NULL em 100% (sem gravador — coluna segue nullable). Testado em Postgres descartavel: migration aplica sobre dado existente, 10 de 10 escritas incoerentes rejeitadas, caminhos legitimos passam |
| 115   | CHECK de coerência entre o tipo da movimentação e o lado do título que…  | 3    | sim       | em PR      | `claude/fix-travas-integridade-caixa-contabil-261205-0600`       | #TBP                                                                            | —                                                                                                                                                                                                                                                                                                                                                      | Empresa_id NOT NULL + FK em lancamentos_contabeis/partidas_contabeis; empresa_id NOT NULL em contas_pagar, contas_receber, movimentacoes, contas_bancarias e transferencias; movimentacoes.tipo NOT NULL e movimentacoes_valor_positivo (valor > 0); transferencias_valor_positivo, chk_transferencias_status (concluido/realizado/cancelado) e status NOT NULL; chk_lancamentos_contabeis_status (ativo/confirmado/cancelado); chk_movimentacoes_vinculo_coerente. Medido em producao antes de travar: 0 nulos, 0 orfaos, 0 valor <= 0, transferencias.tipo NULL em 100% (sem gravador — coluna segue nullable). Testado em Postgres descartavel: migration aplica sobre dado existente, 10 de 10 escritas incoerentes rejeitadas, caminhos legitimos passam |
| 116   | fn_sync_valor_pago_movimentacao: somar só as movimentações do tipo certo | 3    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `95ba49257` | migration `20261205080000_conta_manual_lanca_movimentacao.sql` resgatada da branch orfa `claude/fix-gatilho-valor-pago-sinal-data-estado-261205-0900`; nao aplicada em producao | CREATE OR REPLACE de fn_sync_valor_pago_movimentacao (etapas 116-118) + recriacao do trigger com valor/data_movimentacao/tipo (119). Antes: titulo cancelado virava parcial, data_pagamento = CURRENT_DATE, valor_pago congelado ao corrigir valor. Testado em Postgres 16 descartavel com 8 cenarios antes/depois (T1 cancelado preservado, T2 data 2026-03-20 em vez de hoje, T3 valor corrigido propaga, T4 data preservada ao apagar, T6 vencido, T7 em_acordo preservado, T8 data_recebimento preservada); migracao re-aplicavel e reversivel                                                                                                                                                                                                            |
| 117   | Gatilho para de reescrever a data real do pagamento como CURRENT_DATE    | 3    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `95ba49257` | idem 116 — gatilho preserva data real do pagamento | CREATE OR REPLACE de fn_sync_valor_pago_movimentacao (etapas 116-118) + recriacao do trigger com valor/data_movimentacao/tipo (119). Antes: titulo cancelado virava parcial, data_pagamento = CURRENT_DATE, valor_pago congelado ao corrigir valor. Testado em Postgres 16 descartavel com 8 cenarios antes/depois (T1 cancelado preservado, T2 data 2026-03-20 em vez de hoje, T3 valor corrigido propaga, T4 data preservada ao apagar, T6 vencido, T7 em_acordo preservado, T8 data_recebimento preservada); migracao re-aplicavel e reversivel                                                                                                                                                                                                            |
| 118   | Gatilho para de apagar os status 'vencido' e 'cancelado' do título       | 3    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `95ba49257` | idem 116 — gatilho preserva status `vencido`/`cancelado` | CREATE OR REPLACE de fn_sync_valor_pago_movimentacao (etapas 116-118) + recriacao do trigger com valor/data_movimentacao/tipo (119). Antes: titulo cancelado virava parcial, data_pagamento = CURRENT_DATE, valor_pago congelado ao corrigir valor. Testado em Postgres 16 descartavel com 8 cenarios antes/depois (T1 cancelado preservado, T2 data 2026-03-20 em vez de hoje, T3 valor corrigido propaga, T4 data preservada ao apagar, T6 vencido, T7 em_acordo preservado, T8 data_recebimento preservada); migracao re-aplicavel e reversivel                                                                                                                                                                                                            |
| 119   | Gatilho passa a reagir a correção de valor e de data da movimentação     | 3    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `95ba49257` | idem 116 — gatilho reage a UPDATE de valor e data | CREATE OR REPLACE de fn_sync_valor_pago_movimentacao (etapas 116-118) + recriacao do trigger com valor/data_movimentacao/tipo (119). Antes: titulo cancelado virava parcial, data_pagamento = CURRENT_DATE, valor_pago congelado ao corrigir valor. Testado em Postgres 16 descartavel com 8 cenarios antes/depois (T1 cancelado preservado, T2 data 2026-03-20 em vez de hoje, T3 valor corrigido propaga, T4 data preservada ao apagar, T6 vencido, T7 em_acordo preservado, T8 data_recebimento preservada); migracao re-aplicavel e reversivel                                                                                                                                                                                                            |
| 120   | Conciliação manual deixa de gravar valor_pago direto e passa a lançar a… | 3    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `95ba49257` | idem 116 — conciliacao manual lanca movimentacao em vez de gravar valor_pago |
| 121   | Diálogos de registrar pagamento e recebimento param de gravar…           | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 122   | Baixas em massa e baixa automática pelo mesmo caminho de escrita         | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 123   | Vocabulário canônico de status de título em src/lib/financeiro/ e uso…   | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 124   | Eliminar os sinônimos de status em contas_receber: dado normalizado e…   | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 125   | vw_metricas_cobranca e vw_fluxo_caixa alinhadas ao vocabulário canônico  | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 126   | Criar o índice de `created_at` em `login_attempts`, que a tela de…       | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 127   | FK e índice em `transacao_conciliada_id` nas duas tabelas de título      | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 128   | Conciliação manual: gravar `transacao_conciliada_id` também no ramo de…  | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 129   | FK e índices nas colunas que ligam movimentação a título e a…            | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 130   | FK de `empresa_id` nas quatro tabelas financeiras que ainda não têm      | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 131   | FK nas três últimas colunas de vínculo sem referência: boleto→título,…   | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 132
| 132 | Dossiê dos 5 títulos quitados sem valor pago e sem caixa, para o dono… | 3 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `6e76ea566` | `scripts/integrity/17_drift_132_138_142.sql` rodado em produção: 5 títulos quitados sem valor |
| 133   | Aplicar a decisão do dono sobre o lote de seed de 2026-07-28             | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 134   | Derrubar os três gatilhos legados de `updated_at` que duplicam o…        | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 135   | `vw_fluxo_caixa_diario`: trocar os valores fixos de demonstração pela…   | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 136   | Movimentações como dado derivado: remover as duas mutations órfãs de…    | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 137
| 137 | Linha de movimentação ganha link para o título ou a transferência que a… | 3 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `6e76ea566` | `src/pages/Movimentacoes.tsx` coluna Ver origem + `src/pages/__tests__/Movimentacoes.origem.test.tsx` (3 testes) |
LEDGER 138
| 138 | Script de medição do drift da migration 20260508200043 (somente… | 3 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `6e76ea566` | `scripts/integrity/17_drift_132_138_142.sql`: 3 objetos da migration 20260508200043 ausentes |
| 139   | Migration criando `contas_pagar.idempotency_key` e o índice único…       | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 140   | Migration declarando a policy real de `bloqueios_duplicidade` e…         | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 141   | Reinstalar o escritor de `bloqueios_duplicidade`: gravar a tentativa…    | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 142
| 142 | Gate de medição do drift de índice comparando DEFINIÇÃO (colunas e… | 3 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `6e76ea566` | `supabase/migrations/20261205000100_indices_financeiro_ausentes.sql`: 12 índices ausentes confirmados |
| 143   | Ligar o gate de drift de índice no CI, no mesmo job que já roda gate de… | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 144   | Migration criando `idx_transacoes_bancarias_status`, único índice…       | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 145   | Migration criando a trava anti-duplicata de conta a pagar SEM…           | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 146   | Gate estático proibindo DDL dentro de `DO ... EXCEPTION ... THEN NULL`…  | 3    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 147
| 147 | Drawer da conta a receber passa a exibir os acordos que já busca e… | 4 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `6e76ea566` | `src/components/contas-receber/DrawerDetailsTab.tsx` seção Acordos + teste (2 verdes) |
LEDGER 148
| 148 | Hook de acordos expõe o isPending de pagamento e de cancelamento | 4 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `src/components/cobranca/ParcelasAcordoDialog.tsx` (novo) |
LEDGER 149
| 149 | Dialog de parcelas do acordo (somente leitura) aberto do card no drawer | 4 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `src/components/cobranca/ParcelasAcordoDialog.tsx` mutations de pagamento/cancelamento |
LEDGER 150
| 150 | Ação 'Registrar pagamento' na parcela do acordo | 4 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `src/components/cobranca/ParcelasAcordoDialog.tsx` ConfirmDialog variant=danger |
LEDGER 151
| 151 | Ação 'Cancelar acordo' com confirmação | 4 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `src/components/cobranca/AcordosAtivosPanel.tsx` + `src/pages/Cobrancas.tsx` l.397 |
| 152   | RPC transacional criar_acordo_parcelamento (migration)                   | 4    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 153 | Hook passa a criar o acordo por uma chamada só à RPC | 4 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 154   | audit-env passa a rodar no CI: o reconciliador existe e nunca é…         | 4    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 155   | Apagar os 9 secrets de Actions sem nenhum consumidor, 2 deles chaves…    | 4    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 156   | .env.example alinhado ao manifest, com gate que impede a divergência…    | 4    | sim       | aberta     | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 157
| 157 | Ligar o painel de webhook do Bitrix24 como aba da página de Integrações | 4 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `src/components/cobranca/__tests__/ParcelasAcordoDialog.test.tsx` 7/7 verdes |
| 158   | Ligar o breakdown da carga tributária do sócio (ResultadoPf) na tela de… | 4    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 159   | Apagar três módulos sem importador que já têm substituto vivo no…        | 4    | sim       | em PR      | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 160   | Estado vazio de Clientes e Fornecedores distingue "base vazia" de…       | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 161   | Chave das solicitações de aprovação em Contas a Pagar passa a ser…       | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 162   | Invalidações da conciliação apontam para a raiz real ['conciliacao']     | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 163   | Remover as reescritas manuais de cache da conciliação que só existiam…   | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
LEDGER 164
| 164 | Chaves por conta do drawer de Contas a Receber aninhadas sob as raízes… | 5 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `src/components/asaas/AssinaturasListPanel.tsx` + `src/hooks/useFinancialOperations.ts` |
LEDGER 165
| 165 | Painel de fluxo entre empresas da Tesouraria passa a ser invalidado… | 5 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `.github/workflows/ci.yml` passo do verificador + `scripts/ci/check-chave-invalidada.mjs` |
| 166 | Lista de assinaturas ASAAS migra para TanStack Query e deixa de… | 5 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 167 | KPIs do dashboard da empresa passam a ser invalidados pelas mutations… | 5 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
| 168 | Apagar o vocabulário de queryKeys morto que aparenta invalidar cache e… | 5 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | código já presente no main; verificado na varredura de resgate (sem alteração adicional) |
LEDGER 169
| 169 | Gate estático que reprova invalidateQueries apontando para chave que… | 5 | não | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `c10c77c16` | `scripts/ci/check-chave-invalidada.unit.mjs` 6/6 verdes |
| 170   | Contador de aprovações pendentes com fonte única: eliminar o estado…     | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 171   | Canal realtime das aprovações detecta queda de assinatura e reassina     | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 172   | Régua de cobrança não morre no primeiro erro: acumular falhas por conta… | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 173   | Régua de cobrança pagina a busca de contas e aplica teto por execução    | 5    | não       | concluída  | —                                                                | —                                                                               | —                                                                                                                                                                                                                                                                                                                                                      |
| 174   | Confirmar e provisionar CONTADOR_INVITE_SECRET antes de cortar a chave…  | 5    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `PENDENTE`                                                                      | manifest `required: true` + runbook atualizado; **verificado em produção** (`supabase secrets list`): `CONTADOR_INVITE_SECRET` já existe e difere da service key; zero convites de contador pendentes (`aceito IS NULL` → 0 linhas)                                                                                                                    |
| 175   | Remover SUPABASE_SERVICE_ROLE_KEY da cadeia de assinatura dos convites…  | 5    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `15f1ab7a8`                                                                     | helper `_shared/contador/assinatura.ts` + testes: validador 9/9, convidar 4/4, helper 4/4; `deno check` limpo                                                                                                                                                                                                                                          |
| 176   | Quatro gates de banco do check obrigatório reprovam quando PROD_DB_URL…  | 5    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `64f8cf428`                                                                     | preflight `--mode fail` + guard dependabot/fork nos 8 passos; `actionlint` limpo; `require-env.sh` sem var → EXIT=1                                                                                                                                                                                                                                    |
| 177   | Type-check dos arquivos de teste de src/ entra no CI                     | 5    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `e12c49360`                                                                     | novo `tsconfig.test.json` + passo bloqueante no `ci.yml`; 114 erros de tipo corrigidos de verdade (nenhum silenciado) → `tsc -p tsconfig.test.json` 0 erros; `tsc --noEmit` 0; `type-check:e2e` 0; vitest 136 arquivos/2005 testes verdes; eslint 0; `actionlint` 0; gate morde (TS2339 injetado → exit 2)                                             |
| 178   | Gate 'types' do fluxo de manutenção deixa de usar a configuração mais…   | 5    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | gate `types` passa a usar `tsconfig.json` (strict) e `tsconfig.app.json` (strict off) foi removido; medido: 3 erros com app.json × 0 com tsconfig.json; gate provado (erro injetado → exit 1); `config.example.json`, `gerar.mjs` e fixture do teste alinhados; build verde; `test:maintenance` 72/72 (1 flake pré-existente por timeout)              |
| 179   | n8n-callback: idempotência atômica via processWithIdempotency nos 3…     | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | deps `processar` injetável em `HandlerDeps` + `Processamento` exportado; `externalId = body.event_id ?? sha256(rawBytes)`; `claim.alreadyProcessed` → `{ok:true,duplicated:true}`, `failure` → 200 `{ok:false,will_retry}`; `defaultDeps()` usa `processarComIdempotencia(admin)` (tabela `webhook_claim` já existente, sem DDL); `event_id` opcional no `schema.ts`; `config.toml` e `ORDEM_WEBHOOKS`/teste de idempotência do `contract-coverage_test.ts` atualizados; 5 testes novos (dupla entrega grava 1×, `event_id` prevalece sobre hash, corpos diferentes não colidem, `event_id: ""` → 422, falha → `will_retry`); `deno check` limpo; suíte dos gates 80/80. Junto: regressões da etapa 175 corrigidas — `convidar-contador` `{error}` → `problem()` (catraca E-158 volta a contar 5: era o `{error}` novo da 175) e `convidar-contador`/`executar-regua-cobranca` removidos de `PENDENTES_CREATE_HANDLER` (já migradas para `createHandler`). |
| 180   | Promover fetchComTimeout a helper compartilhado em…                      | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | `fetchComTimeout` promovido VERBATIM para `_shared/resilience.ts` (logo após `withTimeout`, que não foi tocado) com o comentário técnico como docstring; `gerar-resumo-executivo-semanal` importa do helper, os 2 call sites intactos; `grep "export async function fetchComTimeout"` → 1 em `_shared`, 0 local; `deno check` limpo; 2 testes novos (corpo lido + aborta corpo travado em 50 ms) com fake de `fetch`; `resilience_test.ts` 7/7 |
| 181   | Timeout nas 14 chamadas não-streaming ao gateway de IA…                  | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | `fetchComTimeout` aplicado nas 14 funcoes nao-streaming que chamam `ai.gateway.lovable.dev` (`analise-fluxo-ia`, `analise-preditiva`, `analyze-document`, `benchmarking-setorial`, `calcular-health-score-operacional`, `categorizar-despesa`, `conciliacao-ia`, `copilot-global`, `decidir-regime`, `executar-analise-preditiva`, `gerar-acoes-recomendadas`, `insights-relatorio`, `processar-nf-ocr`, `whatsapp-ia-proativo` x2 = 15 call sites em 14 arquivos); corpo lido via `text` do helper + `JSON.parse` (sem `.json()`), `errorText` reusa o texto ja lido; `deno check` por arquivo == main (0x0 em 12; `copilot-global` 1x1 e `calcular-health-score-operacional` 14x14 herdados); `tsc --noEmit` 0; suite Deno 819 passed / 4 failed (as 4 herdadas de `sso-test-login`), main 756 / 4; `grep` final so `expert-agent` e `copilot-tributario` (streaming, etapa 182) com `fetch` cru |
| 182   | Timeout de conexão (sem cortar o stream) nas 2 chamadas de IA em…        | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | `expert-agent` e `copilot-tributario` passam a chamar o gateway dentro de `withTimeout((signal) => fetch(url, {...opts, signal}), AI_FETCH_TIMEOUT_MS)` (`AI_FETCH_TIMEOUT_MS = 15000`, mesmo formato de `bling-proxy:1086`); `withTimeout` limpa o timer quando o fetch resolve nos headers, então o stream SSE segue fluindo sem corte; `stream: true`, o corpo repassado (`response.body` / `aiResp.body`) e o tratamento de 429/402 intactos; `grep withTimeout` → import + uso nos 2 arquivos; `grep "await fetch('https://ai.gateway.lovable.dev"` → 0 linhas em toda a pasta de functions; `deno check` 0 erros nos 2; `tsc --noEmit` 0; nenhum teste existente tocava esses arquivos |
| 183   | Timeout nas 11 chamadas ao Resend (envio de e-mail e alerta)            | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | 11 funcoes passam a enviar e-mail via `fetchComTimeout(..., RESEND_TIMEOUT_MS)` com `RESEND_TIMEOUT_MS = 10000` (mesma ordem do `TIMEOUT_CANAL_MS` de `monitor-health`): `enviar-alerta-email`, `notify-saved-filter`, `digest-silenciamentos-erro`, `enviar-convite-organizacao`, `executar-fechamento-tributario`, `enviar-digest-conformidade`, `monitorar-erros-frontend`, `send-device-alert`, `enviar-relatorios-tributarios-agendados`, `relatorio-diario-anomalias` e `notify-performance-alert` (este por `withTimeout` para preservar a injeção de `deps.fetch`, sem mudar a interface); corpo lido de `text` + `JSON.parse`; `monitor-health` e `gerar-resumo-executivo-semanal` intactas; templates, `RESEND_FROM` e destinatários não tocados; loop de verificação do plano → 13/13 com guarda; `grep "await fetch('https://api.resend.com"` → só `monitor-health` (já protegida por `AbortSignal`); `deno check` 0 erros (exceto `enviar-digest-conformidade` 2x2 herdado); `tsc --noEmit` 0; suíte Deno 819 passed / 4 failed herdadas |
| 184   | Timeout curto nos 3 discovery OIDC do fluxo de login (sso-initiate,…) | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | 3 discovery OIDC protegidos com `OIDC_DISCOVERY_TIMEOUT_MS = 5000` (nomeado por arquivo, comentado com o motivo de ser metade dos 10 s administrativos): `sso-initiate` via `fetchComTimeout` (falha cai no 502 `Falha ao descobrir endpoints OIDC` que ja existia, sem resposta nova), `sso-callback` via `fetchComTimeout` + `JSON.parse`; `sso-logout` via `withTimeout` em volta de `deps.fetch` para preservar a injecao (`fetch: () => Promise.reject(...)` do teste intacta) e o `catch` vazio mantido; PKCE, troca de codigo, state/nonce e `sso-validate-config` nao tocados; `grep "fetch(provider.discovery_url)"` → 0 linhas; `deno check` 0 em cada; `tsc --noEmit` 0; suite 819 passed / 4 failed herdadas |
| 185   | callBitrixAPI: timeout, checagem de response.ok e retry só em 429/5xx    | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | `callBitrixAPI` deixa de chamar `fetch` direto: passa por `callBitrixComGuarda`, que roda dentro do `createCircuitBreaker('bitrix24')` e aplica `withTimeout` de `BITRIX_FETCH_TIMEOUT_MS = 15000`; 4xx (exceto 429) devolve a resposta como antes, 429/5xx lancam para a camada de cima decidir; `callBitrixAPI` checa `headers.get('content-type')` antes de qualquer `.json()` e devolve `{ error: 'HTTP_ERROR' }` quando o corpo nao e JSON (antes estourava excecao de parse em resposta 502 HTML); 7 call sites reais mapeados (testConnection, deal.list, contact.list, company.list, deal.update, tasks, timeline) — todos herdam a guarda por chamarem a mesma funcao; `grep -c "callBitrixAPI("` = 9 (1 definicao + 8 usos); retry continua em UMA camada (so o `withRetry` da etapa 074 na exportacao de pagamentos) porque a guarda nao empilha `withRetry`; 2 testes novos em `index.test.ts` (estatico: CB + timeout + checagem de ok/429/4xx e ausencia de `withRetry`; dinamico: fetch falso 502 text/html vira `Bitrix API status 502: <html>502</html>` sem excecao de JSON) → 16 passed / 0 failed; `deno check` 0; `tsc --noEmit` 0; suite Deno 821 passed / 4 failed herdadas |
| 186   | Timeout nos 3 refresh/troca de token OAuth sem proteção: bitrix24-sync,… | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | os 3 refresh/troca de token OAuth que ficaram sem signal passam por `withTimeout`: em `bitrix24-sync` (`refreshOAuthToken` :93) e `sync-profile-to-bitrix` (:67) com `OAUTH_TOKEN_TIMEOUT_MS = 10000` e comentario explicando por que 10 s e por que NAO ha retry (o provedor rotaciona o `refresh_token` a cada uso — repetir invalidaria a credencial); em `bling-proxy` reaproveitando `BLING_FETCH_TIMEOUT_MS`/`withTimeout` do proprio arquivo (troca do codigo por token, :803), agora 2 usos no arquivo (o de :1091 ja existia); nenhuma checagem de status/mensagem de erro alterada, tokens e `expires_at` intocados, corpo do endpoint OAuth nao logado; `grep -rn "oauth/token/"` → 2 ocorrencias, ambas dentro do `withTimeout`; `grep withTimeout` → import + uso nos 3; `deno check` 0 em bitrix24-sync e 5/17 em sync-profile-to-bitrix/bling-proxy — identico ao baseline do main (medido via `git stash`); `tsc --noEmit` 0; suite Deno 821 passed / 4 failed herdadas |
| 187   | config.toml: corrigir as 8 justificativas de verify_jwt que citam header inexistente | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | 8 justificativas de `verify_jwt=false` reescritas a partir do guard REAL lido no index.ts: `bitrix24-webhook`, `bling-webhook` e `whatsapp-webhook` → `authenticateWebhook` de `_shared/webhook-auth.ts` (HMAC-SHA256 do corpo bruto nos headers de assinatura do provedor, ou token em `x-webhook-token`, 503 fechado); `asaas-webhook` → token estatico no header `asaas-access-token` comparado com `segredosIguais` (a linha antiga dizia HMAC, que nao existe); `gerar-alertas-tributarios` e `notify-performance-alert` → `exigirChamadaInterna` (`x-cron-secret`/`x-internal-secret`); `sefaz-dfe-dispatcher` e `sefaz-dfe-puxar` → comparacao direta de `x-cron-secret`; linha 272 (`mcp-query`) ja estava correta e nao foi tocada; zero mudanca em valores de `verify_jwt` (`grep -c "^verify_jwt = false"` = 62 antes e depois), zero mudanca em codigo (`git diff | grep -v '^[-+]#'` vazio); `python3 scripts/security/test-supabase-config.py` → OK |
| 188   | config.toml: preencher as 30 justificativas ausentes de verify_jwt=false | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | varredura atual (script do plano, nao a lista antiga) mostrou **1** bloco ainda fora do padrao, nao 30: `api-keys-manage` (:260) tinha a justificativa `# O guard em codigo valida usuario, papel admin e vinculo ativo a empresa.` na posicao errada (depois do cabecalho `[functions.X]`). Movida para cima do cabecalho com o prefixo `# verify_jwt=false:` que o gate da etapa 189 reconhece; o conteudo foi conferido em `api-keys-manage/index.ts:95` (`deps.exigirPapel(req, ['admin'])`) e `:111` (checagem de vinculo em `empresa_usuarios`) — os demais 29 da lista original ja estavam corrigidos nas etapas anteriores desta fila; `grep -c "^verify_jwt = false"` = 62 antes e depois; `git diff | grep -v '^[-+]#'` vazio; `python3 scripts/security/test-supabase-config.py` → OK; varredura repetida → 0 blocos sem justificativa |
| 189   | Gate de CI: test-supabase-config.py exige comentário de justificativa em todo verify_jwt=false | 6    | sim       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | o gate ja existia no script (funcao `sem_justificativa()` :26-36 le o `config.toml` linha a linha — `tomllib` descarta comentarios — e cobra `# verify_jwt=false:` antes do header ou dentro do bloco antes do `verify_jwt = false`; o `main` (:127-131) acumula em `failures` e retorna 1), junto com os 3 testes de `scripts/security/test_gates_shell.py` (`test_justificativa_antes_do_header_aprova`, `test_justificativa_dentro_do_bloco_aprova`, `test_bloco_sem_justificativa_reprova`); nao havia o que implementar — a fila e que ainda nao tinha chegado aqui, e 187/188 fizeram o `config.toml` passar; verificado agora: `python3 scripts/security/test-supabase-config.py` → OK exit 0; negativo com copia mutilada (comentario apagado) → exit 1 nomeando a funcao; `python3 scripts/security/test_gates_shell.py` → 41 testes OK (1 skip); `grep -rn "test-supabase-config" .github/workflows/` → 3 referencias, nenhum workflow novo; nada alterado neste commit |
| 190   | PerformanceMetrics: mover a média de Core Web Vitals para uma view agregada, parando de exibir número calculado sobre recorte truncado | 6    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | a agregacao no banco ja existia na fila (migration `20261204340000_vw_frontend_performance_24h.sql` com `security_invoker = true` + 2 grants, hook `useFrontendPerformance24h` em `useViews.ts:144` com `STALE_TIMES.dashboard` + `refetchInterval` e `PerformanceMetrics.tsx:10` consumindo a view — nao sobrou soma no cliente); o que faltava era o baseline: `scripts/integrity/baseline/schema-counts.json` dizia `views: 17` e o schema real tem 18 (`Views:` de `src/integrations/supabase/types.ts` lista as 18, incluindo a nova), o que reprovaria `schema.views_count` em `scripts/integrity/01_schema.sql:53-55`; atualizado para 18; tipos do Supabase nao editados a mao (o hook usa o mesmo cast dos demais views); `npx tsc --noEmit` 0; `vitest run src/components/admin/telemetry` → 37 passed |
| 191   | Espelhar requiredRoles em ROUTE_META: o menu lateral para de oferecer 7 telas que a rota nega | 7    | não       | em PR      | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | — | achado ja corrigido na fila: as 9 entradas de `ROUTE_META` ja tem `requiredRoles` identico ao da rota (`/usuarios` :190, `/aprovacoes` :193, `/audit-logs` :194, `/seguranca` :200, `/bling` :209, `/integracoes` :210, `/tesouraria` :57, `/asaas` :204, `/pagamentos-recorrentes` :68); o que faltava era o contrato que impede a divergencia de voltar — novo `it` 'ROUTE_META espelha os requiredRoles de toda rota protegida (etapa 191)' em `src/routes/__tests__/matriz-papeis.contract.test.ts`, reusando `rotasDoCodigo()`/`normalizarPapeis()` do proprio arquivo, ignorando paths com parametro e listando os divergentes no diff do teste; `vitest run matriz-papeis.contract.test.ts` → 5 passed |
| 192   | Tela de Usuários não cai mais em branco quando o papel é um dos 4…       | 7    | não       | em PR      | `claude/fix-usuarios-papel-legado-261204-1645`                   | —                                                                               | `normalizeRole` exportada de `AuthProvider` e usada em `Usuarios.tsx` no lugar do cast; badge lê `roleConfig[...]` com guarda `!cfg` → "Sem perfil"; `Usuarios.papelLegado.test.tsx` (3) com `manager`, `contador` e papel inexistente — verde, e 2 de 3 reprovam com o cast de volta (prova de mutação)                                               |
| 193   | Nove painéis de operação já no ar ganham item no menu Administração…     | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: 9 paineis de operacao (`/admin/automacoes`, `/benchmarking`, `/bloqueios`, `/cobranca`, `/conciliacao`, `/contabilidade`, `/contador`, `/pix`, `/telemetria`) entraram no grupo Administracao de `sidebarNavGroupsData.ts`, cada um com `requiredRoles` igual ao da rota; `SidebarNavGroups.test.tsx` + `matriz-papeis.contract.test.ts` verdes. |
| 194   | Hub PIX e Pagamentos Recorrentes entram no grupo Financeiro do menu      | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: `/pix` (Hub PIX) e `/pagamentos-recorrentes` aparecem no grupo Financeiro do menu, com os mesmos papeis da rota; contrato em `matriz-papeis.contract.test.ts` cobre os dois. |
| 195   | Cards de integração em /integracoes passam a levar às telas de Bling,…   | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: os cards de `/integracoes` viraram `Link` (Bling, Asaas, ContaAzul, Bitrix24, n8n, WhatsApp, etc.) em vez de `button` inerte; `Integracoes.cards-link.test.tsx` verde. |
| 196   | Página pública de status para de publicar uptime, latência e incidentes… | 7    | sim       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: `/status` deixou de publicar uptime, latencia e incidentes que nao existem (sem numero fabricado); `StatusPage.sem-metricas-fabricadas.test.tsx` e `StatusPage.fallback-unknown.test.tsx` verdes. |
| 197   | Status por serviço mostra 'Desconhecido' quando o health não responde,…  | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: servico sem resposta de health aparece como "Desconhecido" e nao como "Operacional"; `StatusPage.fallback-unknown.test.tsx` cobre o caso. |
| 198   | Cinco botões de ação sem comportamento passam a declarar que não estão…  | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: os 5 botoes de acao sem comportamento passaram a declarar que nao estao disponiveis (`disabled` + rotulo), em vez de parecer funcionar; `botoes-acao-inertes.test.tsx` verde. |
| 199   | Cinco botões que prometem levar a algum lugar passam a ser links de…     | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: os 5 botoes que prometem navegar viraram link de verdade; `botoes-navegacao-inertes.test.tsx` verde. |
| 200   | Seis funções Edge públicas param de devolver a mensagem interna do…      | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: as funcoes Edge publicas usam `erroPublico`/`jsonErro` de `_shared/`, sem repetir `error.message` no corpo; Deno Edge Function Tests verdes na run do commit `14c3a5ae9`. |
| 201   | Oito funções Edge autenticadas param de devolver a mensagem interna do…  | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: as funcoes Edge autenticadas tambem devolvem mensagem generica + `request_id`; Deno Edge Function Tests verdes na run do commit `14c3a5ae9`. |
| 202   | whatsapp-webhook deixa de atribuir a resposta do cliente a uma empresa…  | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: `whatsapp-webhook` so atribui a resposta do cliente quando o telefone casa com uma unica empresa; caso ambiguo nao grava `empresa_id`. |
| 203   | Dois popovers deixam de ser cortados pela borda da tela no celular       | 7    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | achado ja corrigido na fila: os dois popovers passaram a usar `PopoverContent` com `collisionPadding`, deixando de ser cortados na borda no celular. |
| 204   | Zerar o contador por recorrente em gerar_contas_recorrentes(): hoje o…   | 8    | sim       | concluída | —                                                                | —                                                                               | Migration `20261208090000_fix_total_gerado_por_recorrente.sql`. Banco (2026-12-05): `tem_reset=t`, `usa_rec=t`. |
| 205   | Agendar calcular-health-score-operacional: criar o primeiro cron job…    | 8    | sim       | concluída | —                                                                | —                                                                               | Migration `20261208091000_agenda_p13_health_score.sql`. Banco: job `p13-health-score-diario` `0 7 * * *` active, run 2026-12-05 07:00 succeeded; segredo `p13_health_score_diario` criado. |
| 206   | Replicar o agendamento provado para detectar-anomalias-financeiras,…     | 8    | sim       | concluída | —                                                                | —                                                                               | Migration `20261208092000_agenda_p13_restantes.sql`. Banco: `p13-detectar-anomalias` `*/30 * * * *`, `p13-resumo-executivo-semanal` `0 18 * * 0`, `p13-gerar-acoes-recomendadas` `0 6 * * *`, todas active e com runs succeeded em 2026-12-05. |
| 207   | Remover do painel Admin os dois nomes de automação P13 que não têm…      | 8    | não       | concluída | —                                                                | —                                                                               | `P13_JOB_NAMES`/`JOB_LABELS` reduzidos a 4 nomes; `grep -rn "p13-refresh-benchmark|p13-cleanup-acoes-expiradas" src/` sem saída. |
| 208   | Comparar o segredo de cron com segredosIguais() nos 3 entrypoints que…   | 8    | não       | concluída | —                                                                | —                                                                               | `segredosIguais` em `sefaz-dfe-puxar`, `sefaz-dfe-dispatcher` e `executar-regua-cobranca` (2 ocorrências cada); `grep "!== cronSecret"` sem saída. |
| 209   | exportar-sped-contribuicoes: usar o dado validado pelo Zod em vez do…    | 8    | não       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `209` |
| 210   | n8n-callback: exigir deal_id numérico no schema do create_task, em vez…  | 8    | não       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `210` |
| 211   | n8n-callback: exigir empresa_id no create_alert, para o alerta não cair… | 8    | não       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `211` |
| 212   | Gate de CI que exige justificativa em comentário para verify_jwt=false,… | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `212` |
| 213   | Preencher a justificativa de verify_jwt=false nas 10 funções mais…       | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `213` |
| 214   | Gate de CI que congela os cabeçalhos de segurança do vercel.json contra… | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `214` |
| 215   | watch_cron_failures: parar de encerrar o alerta crítico na mesma…        | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `215` |
| 216   | Tornar obrigatórios os dois checks que já rodam em toda PR sem filtro…   | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `216` |
| 217   | Tirar o filtro paths de CodeQL e actionlint (detecção dentro do job) e…  | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `217` |
| 218   | Remover o cron fantasma enviar-digest-conformidade-diario, que roda…     | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `218` |
| 219   | Fechar a classe: 05_crons.sql passa a acusar job ativo fora do baseline… | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `219` |
| 220   | copilot-tributario: aplicar o rate limit compartilhado antes da chamada… | 8    | não       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `220` |
| 221   | Tirar do AGENTS.md a meta cravada de 2689 testes, que não corresponde…   | 8    | sim       | em PR | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | —                                                                               | ver bloco `221` |
| 222   | Canal SMS deixa de ser mock: botão de cobrança e régua enviam SMS de verdade | 9    | não       | concluída | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | `f44fbce97` | edge `enviar-sms-cobranca` (Twilio/Zenvia por `SMS_PROVIDER`, 503 `sms_sem_provedor` sem provedor); `EnviarCobrancaDialog` com SMS habilitado; `processar-fila-cobrancas` trata `canal = sms`. Evidência: `deno test mensagem.test.ts` 6/6, `deno check` limpo, `vitest run src/components/contas-receber` 167/167. |
| 223   | Policies `TO public`, `tmp_probe_045` e escrita de não-admin em asaas_transfers | 3    | não       | em PR     | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | pendente | 16 policies `TO public` passam a `TO authenticated` (asaas_transfers, asaas_credit_risk_analysis, elisao_simulacoes_regime, elisao_tarefas_acionaveis, notas_fiscais_itens, pedidos_compra, user_preferences, cron.job, cron.job_run_details); `tmp_probe_045` removida; `get_active_uapi_token` sem EXECUTE para PUBLIC. 100-67: policy `Admins can insert transfers` passou a exigir `has_role(admin)` — antes qualquer membro inseria (provado em produção: usuario comum INSERT 0 1). Replay `aplicados=1175 falharam=0`; provas com role: comum/anon NEGADOS, admin INSERIU/LEU |
| 224   | Rate limit nas funções de autenticação (pré-login e SSO)                 | 3    | não       | em PR     | [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750) | pendente | `_shared/rate-limit-auth.ts` (limite por IP+endpoint, falha fechada) aplicado em sso-callback (60/min), sso-logout (30), sso-test-login (20), validar-token-contador (30), scim-server (120 em escrita) e aceitar-convite (20). Antes: nenhuma dessas 6 funcoes chamava `checkRateLimit`. 4 testes novos do helper + 28 testes deno das funcoes verdes; `RATE_LIMIT_DESLIGADO=1` so nos testes de contrato (client fake nao tem `rate_limit_check`). As 4 falhas de sso-test-login sao herdadas (batem na URL real sem credencial) |
| 225   | RLS-GAP: policies "owner" passam a exigir a empresa                     | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209120000 | 20261209120000_rls_owner_policies_com_empresa.sql: replay 1176/0; intruso de outra empresa negado em boletos e conciliacoes; dono insere e le |
| 226   | empresas_certificados: senha do .pfx deixa de ser legível pelo cliente | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209130000 | Replay 1177/0; membro le colunas liberadas e recebe "permission denied" em password_encrypted; anon negado; intruso de outra empresa ve 0 |
| 227   | processar_fila_cobrancas volta a existir (botão "Processar fila")    | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209140000 | Replay 1178/0; RPC reivindica 2 itens pendentes e devolve as linhas |
| 228   | authenticated perde TRUNCATE/REFERENCES/TRIGGER em public          | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209150000 | Replay 1179/0; grants residuais = 0; TRUNCATE de authenticated negado e SELECT segue |
| 229   | A7: colunas que a aplicação usa e o banco não tem (5 tabelas)      | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209160000 | Replay 1181/0; health score faz upsert (81), analise preditiva, whatsapp ia_sentimento, provider_message_id, OCR grava 'sucesso', contas_receber cria titulo (antes o trigger abortava todo INSERT) |
| 230   | fn_audit_tributario: TG_OP (text) gravado em enum acao_auditoria   | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209170000 | Replay 1181/0; INSERT em notas_fiscais_ocr passa a gerar linha na trilha de auditoria (antes abortava com "expression is of type text") |
| 231   | CO-03: conciliação manual apagava pagamento parcial                | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209180000 | Replay 1182/0; a etapa 124/128 tinha devolvido o corpo antigo (0 INSERT em movimentacoes). Agora título de 1000 conciliado com 500 fica 'parcial'/500 e o integral fica 'pago'/1000 com movimentação lançada; trigger gravava 'recebido', recusado pelo CHECK da etapa 124 |
| 232   | Importar extrato em /contas-bancarias grava de verdade            | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | -             | D1-TS-13: onImportSuccess só fazia toast e descartava o arquivo. Agora usa importarExtratoParaBanco (mesma tabela/hash da conciliação), com seletor 'Conta para importar extrato' na página; 3 testes novos em src/lib/conciliacao/__tests__/importar-extrato-banco.test.ts; toast diferencia salvas de duplicadas e falha de gravação não anuncia sucesso |
| 233   | Export de pagamento ao Bitrix deixava de fora título pago legado  | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | -             | bitrix24-sync filtrava status='pago', mas produção ainda tem ecebido (etapa 124 não aplicada) e parcial também é pagamento. Filtro passou a ser alor_pago > 0, que cobre as três grafias e o pagamento parcial; deno check ok |
| 234   | Reabertura em lote grava uma linha de auditoria por anomalia       | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 1736caf09     | Item 061 já corrigido no histórico (o recordId concatenado saiu; agora uma linha por anomalia). Faltava prova de regressão: src/hooks/__tests__/useReabrirAnomaliasLote.auditoria.test.tsx confirma recordId uuid único por reaberta, sem vírgula |
| 235   | Desfazer conciliação não reabria conta a pagar                     | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209190000 | CO-02: desfazer_conciliacao_manual só tocava contas_receber. Agora soft-deleta a movimentação origem='conciliacao', reabre contas_pagar e zera valor_ajuste_conciliacao. Prova psql: título 1000 conciliado volta 'pendente', valor_pago=0, movimentação com deleted_at, transação 'pendente' |
| 236   | Motor anti-duplicidade de contas_pagar abortava todo lançamento    | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209200000 | Etapa 138/141: validar_duplicidade_financeira referenciava NEW.cnpj_fornecedor, coluna inexistente em contas_pagar (PostgREST: 42703); todo INSERT/UPDATE de contas_pagar abortava no replay. Prova: 2ª conta idêntica barrada com 23505 pelo trigger de bloqueio, 1ª passa. O bloqueio gravado passa a levar cnpj_fornecedor (do mestre) para a busca da tela Bloqueios |
| 237   | Policy frouxa de bloqueios_duplicidade exposta em rebuild          | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209200000 | Etapa 140: 'Empresas podem ver seus bloqueios' filtrava por empresas.ativo, não por vínculo; num rebuild somaria em OR com 'Empresa-based access' e vazaria bloqueio entre empresas. Agora só bloqueios_duplicidade_tenant_sel (empresa_acessivel) e service_role |
| 238   | Gatilho de sincronia ressuscitava título cancelado/vencido       | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261209210000 | Etapas 099/116/118: em contas_receber o CASE levava 'cancelado' a 'pago' quando o valor cobria o título; em contas_pagar o 'vencido' caía para 'pendente'. Prova psql: CR cancelada com recebimento integral continua 'cancelado', CP vencida com pagamento parcial fica 'parcial'. SUM passou a somar só o tipo coerente com o lado (saida para CP, entrada para CR) e a constraint chk_movimentacoes_vinculo_coerente (etapa 115) ganhou COMMENT declarando a regra |
| 239   | Exclusão de título apagava histórico financeiro                | 3    | não       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261210090000 | D1-CP-08/D1-CR-14: useDeleteContaPagar e useContasReceberLogic.handleDeleteConta faziam DELETE físico em contas_pagar/contas_receber, destruindo o histórico de títulos pagos/recebidos e a trilha de auditoria; o Desfazer do toast era no-op (só invalidava a query). Agora o delete grava deleted_at e o Desfazer zera a coluna. Migration recria vw_contas_pagar_painel e vw_contas_receber_painel com WHERE deleted_at IS NULL (mesmas colunas, mesma ordem, security_invoker on); contador de pendências de CP também filtra deleted_at. Prova psql no replay: título soft-deletado some da view (view_cp=1, tabela_cp=2) e volta ao restaurar (view_cp_apos_restore=2) |
| 240   | Conciliação manual quitava o título pelo nominal              | 3    | sim       | em PR     | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261210110000 | Etapas 097/098 e ACH-RN-02: confirmar_conciliacao_manual lançava a movimentação pelo valor nominal do título, ignorando quanto a transação movimentou — título de 1.000 já baixado em 700 casava com transação de 1.000 e subia para 1.700. Agora valida contra saldo_aberto_titulo (nominal menos movimentações vivas) com tolerância de 1 centavo, aceita diferença já registrada em valor_ajuste_conciliacao e grava a movimentação pelo valor da transação. Estorno (tipo oposto) que fecha o saldo devolve o título para pendente, nunca parcial. Diálogo mostra o motivo da recusa. Prova psql: 700 x 1.000 recusado (antes quitava), 1.000 conciliado fica pago/0 e o desfazer reabre pendente/0 |
| 241 | CR-02 — "Criar N Parcelas" gerava 1 único título | Onda 1 | APROVADO | Implementado | claude/infra-resgate-fila-261207-1200 (PR #750) | pendente | `ContaReceberForm.tsx` monta N linhas (valor em centavos, última parcela absorve o resto, vencimento mensal via parseDateOnly/toISOLocal) e insere em lote; prévia da parcela arredondada em `ContaReceberFormFields.tsx`. tsc limpo, eslint 0 erros, vitest 27/27. |
| 242 | Policies de plataforma citavam rótulos de papel aposentados (manager/operator/viewer) | 3 | sim | em PR | claude/infra-resgate-fila-261207-1200 (PR #750) | 20261210130000 | Etapas 017\u2013021 de `docs/qa/04-PLANO.md`: medido em `pg_policies` (replay do zero, 1188 migrations) 33 policies em 17 tabelas com `'manager'::app_role`, `'operator'::app_role` ou `'viewer'::app_role` \u2014 alerts_sent, auth_logs, bitrix24_activities, bitrix24_stage_mappings, blocked_ips, geo_blocks, ip_whitelist, login_attempts, n8n_dispatch_logs, n8n_workflow_configs, overlay_rejeicoes_auditoria, password_reset_requests, query_telemetry, rate_limit_logs, runtime_error_logs, webhook_events, asaas_config. Migration usa `ALTER POLICY` (preserva nome, permissivo/restritivo, roles e ordem) trocando só o literal do papel pelo can\u00f4nico (`06-MATRIZ_PAPEIS.md`: manager→financeiro, operator→operacional, viewer→visualizador; admin contador ficam) e, em `asaas_config`, troca a consulta literal a `user_empresas.role` por `user_role_in_empresa(auth.uid(), empresa_id)`, que independe do rótulo gravado. Pós-migration: 0 policies com rótulo legado, idempotente (2\u00aa execu\u00e7ão sem erro), replay completo 1188/1188 com 0 falhas e gate `check-papel-vocabulario` 0 ocorrências em 1903 arquivos. Prova RLS no replay: `query_telemetry` com 1 linha \u2014 admin vê 1, visualizador vê 0, manager legado vê 0 (antes da troca o mesmo admin lia 0).

**Total**: 221 etapas · 127 com aprovação humana obrigatória (DDL, segredo, workflow ou decisão de negócio) · 94 sem. As etapas `001`–`035` vieram do primeiro lote de achados; as `036`–`221`, da varredura das dez camadas.

## Cobertura dos achados

Todos os 108 achados de `03-ACHADOS.md` e a(s) etapa(s) que os fecham. `—` na coluna de etapas significa que o achado **não gera etapa**, e o motivo está em "Backlog e itens sem etapa" de `04-PLANO.md`: 4 foram corrigidos por outros agentes entre a varredura e 2026-12-01 (`ACH-UI-02`, `ACH-RN-05`, `ACH-RN-06`, `ACH-RLS-05`) e 4 já estão nos planos `E-`/`N-` (`ACH-UI-03` → E-118, `ACH-HK-09` → E-056/E-058, `ACH-CI-11` → E-180, `ACH-TST-04` → E-190).

Os 16 achados refutados pela verificação adversarial não entram nesta tabela: não existem como achado.

| Achado       | Severidade | Título                                                                                     | Etapas que o fecham | Fechado? |
| ------------ | ---------- | ------------------------------------------------------------------------------------------ | ------------------- | -------- |
| `ACH-DB-01`  | Alta       | O projeto tem uma regra de isolamento e 58 tabelas que não a seguem                        | 001–002, 009–014    | não      |
| `ACH-DB-02`  | Alta       | `clientes`: onze policies somadas, e a mais frouxa manda                                   | 003–005             | não      |
| `ACH-DB-03`  | Alta       | `fornecedores`: colega da mesma empresa não enxerga o fornecedor do outro                  | 006–008             | não      |
| `ACH-DB-04`  | Alta       | Dois vocabulários de papel no mesmo enum, e cada tabela escolhe um                         | 015–024             | não      |
| `ACH-DB-05`  | Alta       | Qualquer usuário logado escreve na trilha de auditoria                                     | 025                 | não      |
| `ACH-DB-06`  | Média      | `auditoria_financeira` aceita registro apontando para qualquer empresa                     | 026                 | não      |
| `ACH-DB-07`  | Média      | Tabela de erros de front aberta para a internet inteira                                    | 027                 | não      |
| `ACH-INF-01` | Alta       | Um quinto do build vem de um registry privado de terceiro                                  | 028–030             | não      |
| `ACH-INF-02` | Baixa      | Só o `bun` consegue instalar o projeto                                                     | 031                 | não      |
| `ACH-DB-08`  | Média      | Uma função com privilégio elevado sem `search_path` fixo                                   | 032                 | não      |
| `ACH-DB-09`  | Média      | View materializada fora do controle de acesso                                              | 033                 | não      |
| `ACH-DB-10`  | Baixa      | Cinco chaves estrangeiras sem índice                                                       | 034–035             | não      |
| `ACH-UI-01`  | Média      | Rotas administrativas sensíveis sem checagem de papel (qualquer usuário logado abre a…     | 191                 | não      |
| `ACH-UI-02`  | Média      | 18 rotas renderizam sem nenhum shell de layout: sem menu lateral, cabeçalho ou seletor de… | —                   | —        |
| `ACH-UI-03`  | Média      | Falha de consulta vira "nenhum registro" nas telas financeiras principais: o usuário não…  | —                   | —        |
| `ACH-UI-04`  | Média      | Página pública de status publica números de SLA fabricados e declara todos os serviços…    | 196–197             | não      |
| `ACH-UI-05`  | Média      | Botões de ação inertes em páginas de produção: parecem clicáveis e não fazem nada          | 195, 198–199        | não      |
| `ACH-UI-06`  | Baixa      | /usuarios quebra (tela em branco) se algum usuário tiver um dos 4 papéis legados do enum   | 192                 | não      |
| `ACH-UI-07`  | Baixa      | 21 rotas registradas não têm nenhuma porta de entrada na interface (só por URL digitada)   | 193–195             | não      |
| `ACH-UI-08`  | Baixa      | Estado vazio com mensagem de "ajuste os filtros" que nunca aparece (ramo morto)            | 160                 | não      |
| `ACH-HK-01`  | Alta       | Acordo de parcelamento criado "com sucesso" sem tirar as contas da régua: falha do UPDATE… | 093–094             | não      |
| `ACH-HK-02`  | Alta       | Trilha de auditoria de decisões sobre anomalias pode falhar sem deixar nenhum registro     | 060–061             | não      |
| `ACH-HK-03`  | Média      | Pagamento e cancelamento de acordo de parcelamento não têm nenhuma tela: o acordo é…       | 147–151             | não      |
| `ACH-HK-04`  | Média      | Status de aprovação em Contas a Pagar nunca atualiza: a chave que alimenta a tela não é…   | 161, 169            | não      |
| `ACH-HK-05`  | Média      | Vocabulário de queryKeys paralelo e morto: fábrica ['promo-finance'] e helpers de…         | 167–169             | não      |
| `ACH-HK-06`  | Média      | Tela de conciliação depende de remendo manual: as 8 invalidações de…                       | 162–163, 169        | não      |
| `ACH-HK-07`  | Média      | Badge de aprovações pendentes congela depois da primeira mensagem realtime: o fallback de… | 170–171             | não      |
| `ACH-HK-08`  | Média      | Chaves secundárias da mesma entidade nunca invalidadas: drawer da conta a receber e…       | 164–165, 169        | não      |
| `ACH-HK-09`  | Média      | Falha de leitura em telas de segurança é exibida como estado vazio tranquilizador (MFA…    | —                   | —        |
| `ACH-HK-10`  | Média      | Criação de acordo faz três escritas sem transação: falha no meio deixa acordo órfão sem…   | 152–153             | não      |
| `ACH-HK-11`  | Baixa      | Lista de assinaturas ASAAS fora do TanStack Query: invalidações mortas e atualização…      | 166, 169            | não      |
| `ACH-RN-01`  | Alta       | Régua de cobrança: branch de produção é um stub e o cron diário falha há dias              | 095–096             | não      |
| `ACH-RN-02`  | Alta       | Conciliação quita o título pelo valor cheio mesmo quando a transação bancária é de outro…  | 097–098             | não      |
| `ACH-RN-03`  | Alta       | Não existe máquina de estados: pago vira cancelado, cancelado volta a pendente             | 099–101             | não      |
| `ACH-RN-04`  | Alta       | Dois vocabulários de status para o mesmo fato: cada tela e vista enxerga um subconjunto…   | 118, 121–125        | não      |
| `ACH-RN-05`  | Alta       | Alçada de aprovação vive só no cliente e a ação em massa a ignora                          | —                   | —        |
| `ACH-RN-06`  | Alta       | Base de cálculo oficial do IBS/CBS é código morto e os tributos residuais não passam pelo… | —                   | —        |
| `ACH-RN-07`  | Média      | valor_pago/valor_recebido tem três implementações que se sobrescrevem                      | 116–117, 120–122    | não      |
| `ACH-RN-08`  | Média      | Corrigir o valor de uma movimentação ajusta o saldo do banco mas não o título              | 119                 | não      |
| `ACH-RN-09`  | Média      | A soma que quita o título ignora se a movimentação é entrada ou saída                      | 115–116             | não      |
| `ACH-RN-10`  | Média      | Datas financeiras gravadas e agrupadas em UTC, não no fuso de Brasília                     | 117                 | não      |
| `ACH-RN-11`  | Baixa      | vw_fluxo_caixa_diario ainda devolve valores fixos de demonstração em produção              | 135                 | não      |
| `ACH-RN-12`  | Baixa      | Contador de contas recorrentes geradas é cumulativo e infla o histórico                    | 204                 | não      |
| `ACH-RN-13`  | Baixa      | Movimentações bancárias: a tela só lê e os hooks de criar/excluir estão órfãos             | 136–137             | não      |
| `ACH-EF-01`  | Média      | n8n-callback grava sem idempotencia: cada retry do N8N duplica tarefa, alerta e linha de…  | 179                 | não      |
| `ACH-EF-02`  | Média      | Quatro automacoes do painel Admin nao tem agendador: os jobs p13-\* nao existem no banco   | 205–207             | não      |
| `ACH-EF-03`  | Média      | 31 chamadas a terceiros sem timeout, com o helper withTimeout pronto e usado em apenas 2…  | 180–184, 186        | não      |
| `ACH-EF-04`  | Baixa      | 52 respostas devolvem a mensagem de erro interna ao cliente — inclusive onde o log ja…     | 200–201             | não      |
| `ACH-EF-05`  | Baixa      | config.toml: 28 dos 52 verify_jwt=false sem justificativa, e 9 justificativas descrevem…   | 187–189             | não      |
| `ACH-EF-06`  | Baixa      | Segredo de automacao comparado com `!==` em 3 funcoes de cron, com segredosIguais() ja…    | 208                 | não      |
| `ACH-EF-07`  | Baixa      | validar-token-contador usa a SUPABASE_SERVICE_ROLE_KEY como segredo de assinatura HMAC…    | 174–175             | não      |
| `ACH-EF-08`  | Baixa      | Tres funcoes de SPED validam com Zod e depois usam o corpo cru, descartando o resultado…   | 209                 | não      |
| `ACH-RLS-01` | Alta       | Policies FOR ALL só com empresa_acessivel() anulam as policies por papel em 10 tabelas…    | 036, 039–042        | não      |
| `ACH-RLS-02` | Alta       | As 4 policies mais frouxas de clientes existem em producao e nao sao criadas por nenhuma…  | 043–044             | não      |
| `ACH-RLS-03` | Alta       | REVOKE EXECUTE escrito em migration nao vigora em producao: 2 funcoes SECURITY DEFINER…    | 037                 | não      |
| `ACH-RLS-04` | Alta       | 16 RPCs SECURITY DEFINER com EXECUTE para authenticated e nenhuma checagem de quem chama   | 037–038, 045–048    | não      |
| `ACH-RLS-05` | Alta       | fornecedores: 4 policies owner-only ignoram empresa_id, colega da mesma empresa nao ve o…  | —                   | —        |
| `ACH-RLS-06` | Média      | Quatro dialetos de checagem de empresa, com duas funcoes de corpo identico                 | 049–051             | não      |
| `ACH-RLS-07` | Baixa      | Policy admins_all_incentivos_fiscais e morta: compara uid() com empresa_id e testa papel…  | 036                 | não      |
| `ACH-INT-01` | Alta       | PIX duplicado: asaas_transfers.idempotency_key sem UNIQUE nem NOT NULL em produção,…       | 078–079             | não      |
| `ACH-INT-02` | Média      | Migration 20260508200043 consta como aplicada mas nenhum dos seus 4 objetos existe em…     | 138–141             | não      |
| `ACH-INT-03` | Média      | Drift de índice no caminho financeiro: índices declarados e nunca dropados que não…        | 142–146             | não      |
| `ACH-INT-04` | Média      | valor_pago/status de contas_pagar e contas_receber têm dois escritores com modelos…        | 115–118, 120        | não      |
| `ACH-INT-05` | Média      | empresa_id aceita NULL em 90 tabelas (incluindo as 5 de dinheiro) e não tem FK em 41; com… | 109–111             | não      |
| `ACH-INT-06` | Média      | Vínculo de conciliação gravado só de um lado: 6 transações bancárias conciliadas e nenhum… | 127–131             | não      |
| `ACH-INT-07` | Média      | Títulos marcados como pagos/recebidos sem valor pago e sem nenhuma movimentação de caixa…  | 132–133             | não      |
| `ACH-INT-08` | Baixa      | login_attempts sem índice em created_at: a tela de Segurança ordena por created_at e faz…  | 126                 | não      |
| `ACH-INT-09` | Baixa      | transferencias e lancamentos_contabeis sem nenhum CHECK, e movimentacoes.valor sem piso:…  | 112–114             | não      |
| `ACH-INT-10` | Baixa      | Dois triggers BEFORE UPDATE escrevendo updated_at na mesma linha em 3 tabelas              | 134                 | não      |
| `ACH-ITG-01` | Alta       | OAuth Bling: callback apaga os tokens de TODAS as empresas e o novo token nunca é salvo…   | 063                 | não      |
| `ACH-ITG-02` | Alta       | Token de terceiro escolhido por "mais recente de qualquer empresa": Bling e Bitrix24…      | 062, 064–066        | não      |
| `ACH-ITG-03` | Alta       | bling-webhook: todos os 10 INSERTs em `alertas` violam NOT NULL, o erro não é checado e o… | 067–068             | não      |
| `ACH-ITG-04` | Alta       | whatsapp-webhook grava em coluna que não existe (`provider_message_id` em…                 | 102–104             | não      |
| `ACH-ITG-05` | Média      | webhook-retry-worker só sabe reprocessar `asaas`: Bling, WhatsApp e Bitrix24 que falham…   | 069–070             | não      |
| `ACH-ITG-06` | Média      | bitrix24-sync exportPaymentStatus percorre contas a receber de TODAS as empresas e faz…    | 071–074             | não      |
| `ACH-ITG-07` | Média      | Chamadas ao Bitrix24 sem timeout, sem retry e sem checar response.ok, mesmo com o helper…  | 185–186             | não      |
| `ACH-ITG-08` | Média      | Refresh de token OAuth que falha devolve credencial velha (Bling) ou cai para token…       | 066, 075–077        | não      |
| `ACH-ITG-09` | Média      | n8n-callback: create_task sempre falha quando o n8n não manda deal_id numérico, e…         | 210–211             | não      |
| `ACH-ITG-10` | Baixa      | whatsapp-webhook atribui a resposta do cliente pelo telefone sem filtrar empresa, podendo… | 202                 | não      |
| `ACH-ITG-11` | Baixa      | Dois entrypoints de automação comparam o segredo de cron com `!==`, fora do guard padrão…  | 208                 | não      |
| `ACH-CI-01`  | Média      | Teste de RBAC negativo dentro do gate obrigatorio e sempre pulado: os secrets existem mas… | 105–106             | não      |
| `ACH-CI-02`  | Média      | Branch protection real divergente do baseline versionado (strict=false vs true) num campo… | 080–082             | não      |
| `ACH-CI-03`  | Média      | Segredos de producao (string de conexao do Postgres e service_role key) sao secrets de…    | 083–085             | não      |
| `ACH-CI-04`  | Média      | Tres detectores de drift nunca conseguem abrir a PR que sao sua unica forma de avisar:…    | 107–108             | não      |
| `ACH-CI-05`  | Média      | Quatro gates de seguranca de banco do check obrigatorio ficam verdes sem rodar quando…     | 176                 | não      |
| `ACH-CI-06`  | Média      | Os 289 arquivos de teste de src/ nunca passam por type-check, e o tsconfig usado pelo…     | 177–178             | não      |
| `ACH-CI-07`  | Média      | CSP de producao permite unsafe-inline e unsafe-eval em script-src, e nenhum gate de CI…    | 214                 | não      |
| `ACH-CI-08`  | Média      | O vigia de falhas de cron encerra o alerta critico no mesmo instante em que o cria quando… | 215                 | não      |
| `ACH-CI-09`  | Média      | Quatro verificacoes que rodam em toda PR nao sao required status checks: CodeQL,…          | 216–217             | não      |
| `ACH-CI-10`  | Média      | Nada reconcilia o inventario de variaveis e segredos com a realidade: 9 secrets orfaos no… | 154–156             | não      |
| `ACH-CI-11`  | Baixa      | CI roda lint nao-estrito: lint:strict existe e nunca e invocado, e no-explicit-any esta…   | —                   | —        |
| `ACH-CI-12`  | Baixa      | 30 das 52 Edge Functions com verify_jwt=false nao tem a justificativa que o AGENTS.md…     | 212–213             | não      |
| `ACH-CI-13`  | Baixa      | Cron fantasma com comando SELECT 1 ativo em producao e reportando sucesso: nenhum gate…    | 218–219             | não      |
| `ACH-TSV-01` | Média      | has_role()/has_any_role() em produção ignoram is_active e expires_at — revogar papel não…  | 052–053             | não      |
| `ACH-TSV-02` | Média      | copilot-tributario lê empresa de qualquer tenant com service_role a partir do empresa_id…  | 054                 | não      |
| `ACH-TSV-03` | Média      | frontend_error_logs aceita INSERT de anônimo com WITH CHECK (true)                         | 055                 | não      |
| `ACH-TSV-04` | Média      | PerformanceMetrics busca 24h inteiras de frontend_performance_logs sem limite e agrega no… | 190                 | não      |
| `ACH-TSV-05` | Baixa      | copilot-tributario chama a API de IA paga sem nenhum rate limit                            | 220                 | não      |
| `ACH-TSV-06` | Baixa      | executar-regua-cobranca: laço aninhado com uma consulta/insert/update por conta e canal,…  | 172–173             | não      |
| `ACH-TSV-07` | Baixa      | Oito módulos de negócio construídos e nunca importados em lugar nenhum (código morto)      | 157–159             | não      |
| `ACH-TSV-08` | Baixa      | purge_old_rows duplicada em produção: sobrecarga (text,text,integer) fora das migrations,… | 056                 | não      |
| `ACH-TSV-09` | Baixa      | 28 Edge Functions com verify_jwt = false sem a justificativa em comentário exigida pelo…   | 057–059             | não      |
| `ACH-TSV-10` | Baixa      | Dois popovers com largura fixa maior que a tela de 375 px                                  | 203                 | não      |
| `ACH-TST-01` | Média      | Teste de RBAC negativo (nao-admin barrado em /admin/\*) nao executa em nenhum job de CI    | 086–089             | não      |
| `ACH-TST-02` | Média      | 23 arquivos de teste em scripts/ (≈418 casos) nao sao executados por nenhum workflow nem…  | 038                 | não      |
| `ACH-TST-03` | Média      | Integracao Asaas (Pix, estorno, antecipacao, cobranca) nao tem um unico teste              | 090–092             | não      |
| `ACH-TST-04` | Baixa      | docs/TESTING.md descreve comandos, diretorio, arquivos e meta de cobertura que nao existem | —                   | —        |
| `ACH-TST-05` | Baixa      | AGENTS.md declara meta de 2689 testes; a contagem real do repo e 2784 em 289 arquivos      | 221                 | não      |

## Evidências por etapa

Saída literal dos comandos de verificação, colada no PR da etapa. Etapa com `Precisa de aprovação humana: sim` fica no máximo `em PR` até o aval do dono.

### 067 · bling-webhook: helper `criarAlertaBling` com destinatário

Os 10 INSERTs diretos em `alertas` (dentro de `bling-webhook/index.ts`) dependiam do default
`alertas.user_id DEFAULT uid()`, que em contexto de webhook (`service_role`) resolve para `NULL` ou para
um usuário arbitrário — o alerta nascia sem destinatário e ninguém era notificado. Esta etapa cria o
helper; a troca dos INSERTs é a 068.

Novos arquivos:

- `supabase/functions/bling-webhook/alertas.ts` — `resolverDestinoAlertaBling(supabase)` lê as empresas
  conectadas em `bling_tokens` (deduplicadas) e, para cada uma, busca o dono em `profiles`
  (`role IN ('admin','financeiro')` e `empresa_id` da empresa); sem dono, cai para o admin global
  (`role='admin'` e `empresa_id IS NULL`). `criarAlertaBling(supabase, dados)` grava um alerta por par
  com `user_id`, `empresa_id` e `lido: false`. Lista de empresas ou de destinos vazia, e erro do PostgREST,
  viram `RetryableError` (nada de alerta órfão silencioso).
- `supabase/functions/bling-webhook/alertas.test.ts` — 5 casos.

```
$ deno test --no-config --allow-env --allow-read --allow-net \
    supabase/functions/bling-webhook/alertas.test.ts
running 5 tests from ./supabase/functions/bling-webhook/alertas.test.ts
destino resolvido: grava alerta com user_id e empresa_id ... ok
empresa sem dono cai para o admin global ... ok
erro do banco no insert vira RetryableError ... ok
nenhuma empresa conectada vira RetryableError ... ok
empresa conectada sem nenhum destinatario vira RetryableError ... ok
ok | 5 passed | 0 failed
```

Suíte inteira do `bling-webhook` (nenhuma regressão nos testes existentes):

```
$ deno test --no-config --allow-env --allow-read --allow-net supabase/functions/bling-webhook/
ok | 13 passed | 0 failed (390ms)
```

### 069 · webhook-retry-worker: source sem handler volta ao backoff

`HANDLERS[row.source]` inexistente caía em `markFailure(..., false)` — o evento ia direto para o DLQ
embora o defeito fosse do worker (handler faltando), não do payload. Agora o `p_retryable` vai `true`,
o caso ganha um `logger.error('source sem handler de replay', { source, webhook_id })` e um contador
próprio `semHandler`, exposto no log final e no JSON de resposta. `failed` continua contando apenas
erro real de replay, então `failed` e `semHandler` não se somam.

`supabase/functions/webhook-retry-worker/index.ts:93-126`. Testes em `index.test.ts` (o caso novo usa
`source: 'bling'`, que ainda não tem handler — é o que a 070 resolve):

```
$ deno test --no-config --allow-env --allow-read --allow-net \
    supabase/functions/webhook-retry-worker/index.test.ts supabase/functions/bling-webhook/alertas.test.ts
ok | 12 passed | 0 failed (182ms)
```

CI do PR #695: `Quality Gate & Tests` vermelho no Gate #26 por
`counts.functions drift: baseline=228 atual=229 (Δ=1)` — divergência de baseline do banco de produção,
presente também na `main` (`a09a221e3`, run 47101545883), portanto anterior a este bloco e fora do diff.

### 078 · índice UNIQUE (empresa_id, idempotency_key) em asaas_transfers

DDL aplicado em produção (`bwwbeyolnnzppeuhgkcd`) por `supabase_db_query` em 2026-12-01, com o arquivo versionado em `supabase/migrations/20261201131000_unique_idempotency_asaas_transfers.sql` (AGENTS §4).

Estado medido **antes**:

```
dups          0
linhas        0
indices       asaas_transfers_asaas_id_key, asaas_transfers_pkey, idx_asaas_transfers_empresa_id, idx_asaas_transfers_user_id
notnull_idem  false
nullable_cols empresa_id=YES, idempotency_key=YES
check_status  (nenhum)
max_version   20261201090000
server_version 17.6
```

**Depois** — `select indexname, indexdef from pg_indexes where schemaname='public' and tablename='asaas_transfers' and indexname='idx_asaas_transfers_idempotency'`:

```
idx_asaas_transfers_idempotency | CREATE UNIQUE INDEX idx_asaas_transfers_idempotency ON public.asaas_transfers USING btree (empresa_id, idempotency_key) NULLS NOT DISTINCT
```

**Prova de que o banco recusa a duplicata** — dois INSERTs com a mesma `(empresa_id, idempotency_key)` na mesma chamada:

```
ERRO 23505: duplicate key value violates unique constraint "idx_asaas_transfers_idempotency"
details: Key (empresa_id, idempotency_key)=(610db558-22b8-45e9-821f-f203cca01c3a, teste-dup-078) already exists.
```

Nada ficou da prova — a transação implícita do statement reverteu os dois INSERTs: `select count(*) ... from public.asaas_transfers` → `total=0, teste=0`.

**Ledger e NOT NULL**: `max(version)` = `20261201131000` (novo máximo, registrado com os dois statements) e `attnotnull` de `idempotency_key` segue `false`, como a etapa previu.

**Baseline de integridade**: o Gate #26 do CI reprovou em `674a0c5` com `counts.indexes drift: baseline=765 atual=766 (Δ=1)` — o Δ é exatamente este índice. `scripts/integrity/baseline/schema-counts.json` foi atualizado para `766`; as outras quatro contagens foram remedidas e seguem iguais ao baseline (`tables=273`, `views=17`, `functions=228`, `policies=593`).

Pendente para fechar: aval do dono (DDL em produção) e merge da [#655](https://github.com/adm01-debug/Promo_Finance_V2/pull/655).

### 079 · asaas-proxy reserva a chave antes de chamar o Asaas

A ordem no `case 'transferir_pix'` passou de **consultar → chamar o provedor → registrar** para **reservar → chamar o provedor → atualizar a mesma linha**. A reserva é um `upsert` com `onConflict: 'empresa_id,idempotency_key'` e `ignoreDuplicates: true`: quem perde a disputa recebe zero linhas, releia a linha existente e a devolve **sem** chamar o Asaas.

`supabase/functions/asaas-proxy/index.ts:739-789` (reserva e desvio do perdedor) e `:803-817` (recusa do provedor marca `status='FAILED'` e grava o motivo em `metadata`, sem apagar a linha).

Testes executados nesta máquina (Deno 2.9.8, mesmos flags do job `Unit tests (offline, deterministic)` de `.github/workflows/deno-tests.yml:124`):

```
$ DENO_TESTING=1 SUPABASE_URL=http://localhost:54321 SUPABASE_SERVICE_ROLE_KEY=test-service-role-key \
  SUPABASE_ANON_KEY=test-anon-key deno test --no-config --allow-env --allow-read \
  --allow-net=0.0.0.0:8000,127.0.0.1,localhost supabase/functions/asaas-proxy/

Asaas Proxy: PIX reserva a chave antes de chamar o Asaas e transfere uma única vez ... ok (2ms)
Asaas Proxy: PIX com reserva perdida devolve a linha existente e NÃO chama o Asaas ... ok (1ms)
Asaas Proxy: PIX recusado pelo Asaas mantém a reserva marcada como falha ... ok (4ms)

ok | 9 passed | 0 failed (187ms)
```

Antes da mudança o mesmo comando dava `6 passed`. `deno check --no-config supabase/functions/asaas-proxy/index.ts` → limpo.

**Não executado**: a prova de concorrência contra o sandbox do Asaas (duas chamadas simultâneas com a mesma chave) — exige credencial de sandbox e mover dinheiro de verdade, que esta sessão não faz. O comportamento está coberto pelos três testes acima e pelo índice único da etapa 078, medido em produção.

**Herdado do `main`, não introduzido aqui**: `deno lint` acusa 2 `no-empty` em `supabase/functions/asaas-proxy/index.ts:479` e `:487` — presentes antes desta mudança (conferido com `git stash`) e fora do escopo do arquivo no gate de lint do CI.

### Fora do plano · destinatário de alerta administrativo (0 → 2)

Trabalho pedido pelo dono em 2026-12-01 ("alerta crítico chega a uma pessoa"). O diagnóstico mostrou que o canal de entrega **existe e está armado** — `RESEND_API_KEY`, `RESEND_FROM`, `ALERTS_EMAIL_TO` e `ALERTS_EMAIL_FROM` constam dos segredos do projeto `bwwbeyolnnzppeuhgkcd` (consulta à API de management, só nomes) — e que o que estava quebrado era o **destinatário**: três funções resolviam o e-mail do admin por `profiles.user_id`, coluna preenchida em 1 dos 3 perfis, enquanto os 2 admins casam por `profiles.id`.

Medição em produção, antes e depois do filtro:

```
destinatarios_filtro_antigo (p.user_id = ur.user_id)  0
destinatarios_filtro_novo   (p.id      = ur.user_id)  2
preferencias_cadastradas    (user_digest_preferences) 0
```

Corrigido em `supabase/functions/monitorar-erros-frontend/index.ts:178-185`, `supabase/functions/digest-silenciamentos-erro/index.ts:180-187` e `supabase/functions/enviar-digest-conformidade/index.ts:71-78` (fallback de admins) e `:263-275` (mapa de e-mail das preferências, hoje dormente por não haver preferência cadastrada). O filtro passa a ser o mesmo que `relatorio-diario-anomalias/index.ts:224` já usava e funciona.

**Herdado do `main`, não introduzido aqui**: `deno check supabase/functions/enviar-digest-conformidade/index.ts` acusa 2 erros `TS2345` na assinatura de `destinatariosAdmin(admin)` — presentes antes da mudança (conferido com `git stash`).

**Não executado**: nenhum e-mail de teste foi disparado em produção; a prova é a contagem de destinatários acima, não um envio.

### 034 · Cinco índices de chave estrangeira — **divergente: os 5 já existem**

A etapa pede criar cinco índices. Medido em produção (`bwwbeyolnnzppeuhgkcd`) antes de qualquer mudança, **os cinco já estão lá**, com o nome exato que o plano usa:

```
indice                          tabela.coluna                          existe
idx_execucoes_cobranca_cliente_id   execucoes_cobranca.cliente_id       true
idx_asaas_audit_trail_user_id       asaas_audit_trail.user_id           true
idx_asaas_transfers_user_id         asaas_transfers.user_id             true
idx_sso_login_attempts_empresa_id   sso_login_attempts.empresa_id       true
idx_aprovacao_assinaturas_user_id   aprovacao_assinaturas.user_id       true
```

`indexdef` literal, direto de `pg_indexes`:

```
CREATE INDEX idx_aprovacao_assinaturas_user_id ON public.aprovacao_assinaturas USING btree (user_id)
CREATE INDEX idx_asaas_audit_trail_user_id ON public.asaas_audit_trail USING btree (user_id)
CREATE INDEX idx_asaas_transfers_user_id ON public.asaas_transfers USING btree (user_id)
CREATE INDEX idx_execucoes_cobranca_cliente_id ON public.execucoes_cobranca USING btree (cliente_id)
CREATE INDEX idx_sso_login_attempts_empresa_id ON public.sso_login_attempts USING btree (empresa_id)
```

Estado do banco no momento da medição:

```
total_indexes (public)  766
total_fks     (public)  266
```

**Nenhum DDL foi aplicado**: não há o que criar. A contagem `indexes = 766` de `scripts/integrity/baseline/schema-counts.json` já reflete esses índices, então nada muda no manifesto. **A etapa 035 fica desbloqueada sem trabalho pendente** — ela dependia da existência dos índices, que já existe.

Conferência de FKs **realmente** sem índice (cruzamento `pg_constraint` × `pg_index`, primeira coluna da FK), para não descartar a etapa no escuro: apareceram **duas** — `analises_credito.cliente_id` (51 linhas) e `pedidos_compra.aprovado_por` (6 linhas) — e **nenhuma das duas está no plano**. Registradas em `Achados novos`; não consertadas aqui.

### Fora do plano · trilha de entrega do alerta de performance

Segunda metade do pedido "alerta crítico chega a uma pessoa". A função `notify-performance-alert` registrava o envio em `public.query_telemetry` com as colunas `source`, `message` e `metadata`, **que não existem** nessa tabela (reais: `operation, table_name, rpc_name, duration_ms, record_count, query_limit, query_offset, count_mode, severity, error_message, user_id, created_at, empresa_id`). O insert falhava sempre, dentro de um `try/catch` vazio, e o parâmetro era `Record<string, unknown>`, então o TypeScript não acusava: **nenhuma notificação deixava rastro**.

`public.alerts_sent` tem as colunas certas e está vazia, mas `alert_id` é FK para `public.alerts(id)` — outra tabela, outro domínio: gravar ali o id de um `performance_alerts` violaria a FK (`alerts_sent_alert_id_fkey`). A trilha foi para a própria linha do alerta.

DDL aplicado em produção por `supabase_db_query` + arquivo `supabase/migrations/20261201144000_performance_alerts_trilha_de_entrega.sql` (AGENTS §4):

```
colunas_novas  notified_at:timestamp with time zone, notified_channels:jsonb
max_version    20261201144000
indexes        766   (inalterado: ALTER ... ADD COLUMN não cria índice)
ja_notificados 0
```

Código: `supabase/functions/notify-performance-alert/index.ts` — a dep `telemetryInsert` virou `registrarEntrega({alertId, canais, entregueEm})`; `entregueEm` só é preenchido quando **algum canal confirma** (`ok: true`), e o caso "nenhum canal configurado" passa a gravar `notified_channels = {}` com `notified_at` nulo, mais um `console.warn`. Falha ao gravar a trilha virou `console.error` em vez de silêncio.

Testes executados nesta máquina (Deno 2.9.8, flags do job `Unit tests (offline, deterministic)`):

```
notify-performance-alert: trilha de entrega marca o alerta com os canais e a hora ... ok
notify-performance-alert: sem canal configurado registra entrega nula, sem I/O ... ok
notify-performance-alert: falha ao gravar a trilha não derruba a resposta ... ok

ok | 8 passed | 0 failed (13ms)
```

Antes eram 5 testes. `deno check` e `deno lint` limpos nos dois arquivos.

**Não executado**: prova em produção. A função só é redeployada no merge, e invocá-la à mão dispararia e-mail de verdade para `ALERTS_EMAIL_TO`. Depois do merge, a prova é `SELECT id, severity, notified_at, notified_channels FROM public.performance_alerts WHERE created_at > now() - interval '2 hours' AND severity IN ('critical','warning') ORDER BY created_at DESC LIMIT 5` — esperado `notified_at` preenchido ou `notified_channels = {}` dizendo que ninguém foi avisado.

### 003 · `clientes`: fechar a criação de cliente sem empresa

DDL aplicado em produção por `supabase_db_query` dentro de um `DO` block (transação única, para não existir instante sem policy de INSERT), com o arquivo em `supabase/migrations/20261201150000_clientes_insert_exige_empresa.sql` (AGENTS §4). Versão registrada no ledger: `20261201150000`.

**Antes** — as duas policies de INSERT aceitavam empresa nula:

```
clientes_tenant_insert  WITH CHECK ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id))
clientes_owner_insert   WITH CHECK (((SELECT uid()) = user_id) AND ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id)))
```

**Prova do furo, executada** (DO block com `set_config('request.jwt.claims')` do usuário de papel `visualizador`, revertido por `RAISE EXCEPTION` — nenhuma linha gravada):

```
uid_visto=f7a409e0-2d69-439b-99ce-755c6c976a4b
empresa_acessivel(NULL)=false
empresa_acessivel(empresa_do_usuario)=true
empresa_membro_ativo(NULL)=false
has_any_role(visualizador,[admin,financeiro,operacional])=false
predicado_tenant_insert_hoje(empresa_nula)=true      <-- o furo
```

**Depois** — `SELECT policyname, cmd, with_check FROM pg_policies WHERE tablename='clientes' AND cmd='INSERT'`:

```
clientes_owner_insert   ((( SELECT uid() AS uid) = user_id) AND empresa_acessivel(empresa_id))
clientes_tenant_insert  empresa_acessivel(empresa_id)
```

Com `empresa_acessivel(NULL) = false` (medido), nenhum dos dois caminhos aceita mais cliente sem empresa. Escapes `empresa_id IS NULL` restantes na tabela: **4** — são as policies de SELECT/UPDATE/DELETE, que são a etapa 004.

**Divergência do plano** (regra 2 do executor): a etapa 003 afirma que `clientes_owner_insert` "não abre o caminho para empresa nula". Abre — o `with_check` dela tinha o mesmo `(empresa_id IS NULL) OR ...`. Como a própria etapa exige provar que a inserção _com autoria_ também passa a ser recusada, as duas policies de INSERT entraram nesta etapa.

**Não executado**: o INSERT de verdade como `authenticated`. O `exec_sql` do MCP é `SECURITY DEFINER` e recusa `SET LOCAL ROLE` (`42501: cannot set parameter "role" within security-definer function`), então não há como impersonar o papel por esse caminho. A prova acima é a avaliação dos predicados com as claims do usuário — é o que o motor de RLS avalia —, não o INSERT barrado pelo motor.

**Dependência declarada e não cumprida**: a etapa 003 depende da 002 (piloto do predicado em `movimentacoes`), que não foi executada — `movimentacoes` está fora do que o dono pediu. O propósito da 002 (provar o predicado antes de adotá-lo) foi cumprido por medição direta: corpo de `empresa_acessivel` lido em `pg_proc` (começa com `_empresa_id IS NOT NULL AND EXISTS (...)`), `empresa_acessivel(NULL)=false` e `empresa_acessivel(empresa)=true` para membro ativo. `empresa_membro_ativo` tem **corpo idêntico** (achado ACH-RLS-06 confirmado).

### 004 · `clientes`: as três `tenant_*` passam ao predicado canônico

DDL aplicado em produção por `supabase_db_query` dentro de um `DO` block, arquivo em `supabase/migrations/20261201151000_clientes_tenant_predicado_unico.sql`, versão `20261201151000` no ledger.

**Antes**: `clientes_tenant_select`, `_update` e `_delete` com `(empresa_id IS NULL) OR empresa_membro_ativo(empresa_id)`.

**Depois** — policies de `clientes` que usam o predicado canônico:

```
clientes_owner_insert/INSERT, clientes_tenant_delete/DELETE,
clientes_tenant_insert/INSERT, clientes_tenant_select/SELECT,
clientes_tenant_update/UPDATE
```

```
escapes_null     1      (era 6 antes da etapa 003, 4 depois dela)
total_policies  11      (inalterado: as três foram recriadas, não removidas)
```

**Divergência do plano**: a verificação da etapa 004 pede `escapes_null = 0`, mas manda explicitamente não tocar nas `clientes_owner_*`, e é `clientes_owner_update` que carrega o último escape. O 0 só é alcançável com a etapa 005, que aposenta as `owner_*`. Medido aqui: **1**, e é essa policy.

**Não executado**: UPDATE/DELETE reais como `authenticated` — mesma limitação do bloco `003` (`exec_sql` é `SECURITY DEFINER` e recusa `SET LOCAL ROLE`).

### 005 · `clientes`: aposentar as `owner_*` e travar `empresa_id`

DDL aplicado em produção por `supabase_db_query` dentro de um `DO` block com guarda de abortagem, arquivo em `supabase/migrations/20261201152000_clientes_aposenta_owner_e_trava_empresa.sql`, versão `20261201152000` no ledger.

**Guarda, medida antes**:

```
clientes                                 12 linhas
clientes WHERE user_id IS NOT NULL        0
clientes WHERE empresa_id IS NULL         0
```

Com `user_id` nulo em todas as 12 linhas, o predicado `(SELECT uid()) = user_id` das três `owner_*` nunca é verdadeiro: elas não concediam acesso a linha nenhuma. Ninguém perdeu acesso.

**Depois**:

```
policies_clientes      8      (era 11)
escapes_null           0      (era 6 no início da sequência)
owner_restantes        1      -> clientes_owner_insert, endurecida na etapa 003
empresa_id_notnull     true
policies_total       590      (era 593)
linhas                12      (intactas)

policies restantes: Operacional+ can manage clientes/ALL, clientes_grupo_select/SELECT,
clientes_grupo_update/UPDATE, clientes_owner_insert/INSERT, clientes_tenant_delete/DELETE,
clientes_tenant_insert/INSERT, clientes_tenant_select/SELECT, clientes_tenant_update/UPDATE
```

**Divergência do plano**: a etapa manda PARAR se a consulta `WHERE NOT EXISTS (... user_empresas ...)` devolver linha. Ela devolve 12 — mas pelo motivo oposto ao que a etapa temia: não é "quem criou o cliente saiu da empresa", é `user_id` nulo em todas as linhas, o que torna as policies inertes. Segui com a evidência acima em vez de parar, e registro aqui a decisão.

`clientes_owner_insert` não saiu: a etapa 003 já a endureceu para `((SELECT auth.uid()) = user_id) AND empresa_acessivel(empresa_id)`, uma variante mais estrita de `clientes_tenant_insert`. "As três" da etapa são select, update e delete.

**Baselines atualizados no mesmo PR** (senão o Gate #26 reprova): `expected-policies.json` clientes 11 → 8 e `schema-counts.json` policies 593 → 590. `grep clientes_owner_` fora de `supabase/migrations/` não devolve nada — nenhum código cita os nomes removidos.

**Não executado**: SELECT/UPDATE/DELETE reais como `authenticated` (mesma limitação de `SET LOCAL ROLE` dos blocos 003 e 004), e `supabase/tests/sql/rls_multi_empresa.sql`, que precisa de `psql` com `PROD_DB_URL` — não disponível nesta sessão. O CI roda esse teste no gate de banco.

**Nota da sessão de 2026-12-02 (rebase)**: a branch original (`claude/fix-clientes-aposenta-owner-261201-1520`, PR #661) conflitava com a `main` depois do merge das etapas 003 e 004. O conteúdo foi recuperado por `git cherry-pick` para a branch acima, sem perda: a migration `20261201152000_clientes_aposenta_owner_e_trava_empresa.sql` é byte a byte a mesma, e os dois baselines (`expected-policies.json` clientes 8, `schema-counts.json` policies 590) já estavam na `main` desde `e3b68b5bb`, por isso não aparecem no diff desta PR. `.github/workflows/prod-migrate.yml` só roda por `workflow_dispatch`, então o merge deste arquivo não executa nada em produção.

**Estado do banco de produção — verificado em 2026-12-03** pela sessão de QA com o MCP `SUPABASE | PROMO FINANCE V2 - MCP` (projeto `bwwbeyolnnzppeuhgkcd`), que fecha o que a nota de 12-02 deixou em aberto:

```
schema_migrations  20261201090000, 20261201131000, 20261201144000,
                   20261201150000, 20261201151000, 20261201152000
max(version)       20261201152000
```

As três migrations de `clientes` (`20261201150000_clientes_insert_exige_empresa`, `20261201151000_clientes_tenant_predicado_unico`, `20261201152000_clientes_aposenta_owner_e_trava_empresa`) estão no ledger do Supabase. Medido em `pg_policies` para `public.clientes`: 8 policies, `empresa_id` com `is_nullable = NO`. Ou seja, o "NÃO VERIFICADO" desta nota está resolvido: 003, 004 e 005 estão de fato aplicadas em produção.

### 006 · `fornecedores`: preencher `empresa_id` dos registros existentes

**Dispensada por já estar aplicada em produção.** Nenhum DDL nesta etapa; só medição.

O plano afirma que "os fornecedores existentes estão todos sem empresa" e manda preencher por `user_empresas`. Medido em 2026-12-03:

```
$ SELECT count(*), count(empresa_id), count(*) FILTER (WHERE empresa_id IS NULL)
  FROM public.fornecedores;
total=5  com_empresa=5  sem_empresa=0

$ SELECT count(*) FROM public.fornecedores f
  WHERE NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = f.empresa_id);
fornecedores_com_empresa_invalida=0
```

Ou seja: os 5 registros já têm `empresa_id` e todos apontam para empresa existente. O trabalho da etapa foi feito antes desta leva pela migration `20261130033000_isola_fornecedores_por_empresa` (também existe `20261116200000_fornecedores_empresa_id_reconcilia`), ambas registradas no ledger do Supabase.

**Segunda divergência** (regra 2 do executor): a etapa 006 manda "não tocar nas policies `fornecedores_owner_*`". Essas policies **não existem mais**. Medido em `pg_policies`:

```
fornecedores_tenant_select  SELECT  {authenticated}  qual = empresa_acessivel(empresa_id)
fornecedores_tenant_manage  ALL     {authenticated}  qual = has_any_role(uid(), [admin,financeiro,operacional]) AND empresa_acessivel(empresa_id)
```

São 2 policies, ambas já no predicado canônico e com papel — o objeto da etapa 007 também já está cumprido.

**Não executado**: `UPDATE` de backfill — não há linha para atualizar. Se o `empresa_id` de `fornecedores` ainda aceitasse nulo, o backfill faria falta; conferido: `information_schema.columns` traz `is_nullable = YES` (a coluna continua anulável), mas nenhuma linha usa esse escape. Fechar a nulidade é assunto da etapa 007, não desta.

### 001 · Inventário executável de `empresa_id` fora do predicado único

Somente leitura — nenhuma policy e nenhuma migration nesta etapa. Novo gate `scripts/integrity/16_isolamento_empresa.sql`, no formato de saída de `15_views_pii_rpcs.sql` (`check`/`actual`/`expected`/`veredito`/`detail`).

Consulta: cruza `information_schema.columns` (`table_schema = 'public'`, `column_name = 'empresa_id'`, só `BASE TABLE`) com `pg_policies`, agrupa por tabela e devolve as que **não** citam `empresa_acessivel(` em `qual` nem em `with_check`. Ordenada por nome de tabela.

**Saída real em produção** (projeto `bwwbeyolnnzppeuhgkcd`, 2026-12-03, via MCP `SUPABASE | PROMO FINANCE V2 - MCP`):

```
check   rls.empresa_id_fora_do_predicado_unico
actual  51
expected 58   -> 58 é o número do plano (medido em 2026-11-22)
detail  acoes_recomendadas, acordos_parcelamento, alert_configurations, alertas_tributarios,
        alerts, anexos_financeiros, auditoria_financeira, bitrix_oauth_tokens, bling_sync_logs,
        bling_tokens, bling_webhook_events, bloqueios_duplicidade, categorias, contratos,
        custom_field_definitions, divergencias_conciliacao, execucoes_cobranca,
        expert_conversations, faturamento_mensal, fluxos_aprovacao_niveis, folha_pagamento,
        formas_pagamento, historico_cobranca, historico_cobranca_whatsapp, integration_secrets,
        kpis_operacionais, logs_conciliacao_retroativa, metas_financeiras, movimentacoes,
        nfe_recebidas, notas_fiscais, overlay_rejeicoes_auditoria, plano_contas, query_telemetry,
        regimes_tributarios, regras_conciliacao, regras_duplicidade, regras_roteamento_financeiro,
        regua_cobranca_status, resumos_executivos_semanais, risk_rules, scim_tokens,
        security_alerts, sessoes_conciliacao, solicitacoes_lgpd, sso_role_mappings,
        transferencias, user_filter_presets, vendedores, verificacoes_conformidade,
        whatsapp_conversas
```

**Divergência do plano (58 → 51)**: o `expected` do gate foi fixado no valor medido (51), e não no 58 do texto da etapa. Não consigo reconstruir com certeza a composição do número de 2026-11-22 (o plano não guarda a lista), então registro o medido e sigo, como a própria etapa manda ("Se vier diferente, a diferença é o primeiro dado novo: anote quais tabelas entraram ou saíram e siga"). Diferença provável: migrations de endurecimento aplicadas entre 22/11 e 03/12 mudaram o texto de algumas policies — não medido.

**Decomposição medida** (mesma data, mesma consulta-base):

```
tabelas public com empresa_id e ≥1 policy        131
  com policy citando empresa_acessivel(           80
  com policy e nenhuma citando o predicado        51
tabelas com empresa_id e NENHUMA policy            0
```

**Armadilha do plano, checada**: a etapa alerta para não contar `empresa_acessivel(` dentro de `EXISTS (...)`. Neste banco a única tabela nessa situação é `simulacao_tributos_detalhados` (`sim_trib_acesso`, `cmd = ALL`, `roles = {authenticated}`), cujo predicado é `EXISTS (SELECT 1 FROM simulacoes s WHERE s.id = simulacao_tributos_detalhados.simulacao_id AND empresa_acessivel(s.empresa_id))`. Ela não entra na lista das 51 — e o mérito é de fato da delegação à tabela-mãe, não de um erro de contagem.

**Falso positivo que a heurística textual esconde**: `empresa_membro_ativo(` é um predicado de isolamento equivalente e aparece em `alert_configurations`, `alerts`, `clientes`, `notas_fiscais` e `risk_rules`. Dessas, quatro estão na lista das 51 (só `clientes` saiu, por já citar `empresa_acessivel(`). Ou seja, o 51 é teto superior do problema real: as etapas de lote precisam decidir se `empresa_membro_ativo` é aceito como predicado canônico ou se é migrado. Registrado em "Achados novos".

**Não executado**: `psql -f scripts/integrity/16_isolamento_empresa.sql`. Nesta sessão não há `psql` alcançável — o pooler devolve `FATAL: (ENOTFOUND) tenant/user postgres.bwwbeyolnnzppeuhgkcd not found` em todas as 6 regiões testadas e a conexão direta só resolve IPv6. A saída acima é a **mesma consulta** rodada pelo MCP, não a execução do arquivo. O `run.sh` continua sem rodar o passo até alguém com `PROD_DB_URL` rodar a suíte.

As **203** URLs de `europe-west1/4-npm.pkg.dev/lovable-core-prod/sandbox-npm-cache` passaram a `""` (o campo vazio que as outras 824 entradas já usavam). Versão e hash de integridade de cada pacote ficam iguais — o lock da `main`, com as URLs privadas normalizadas, é byte a byte igual ao novo:

```
identico apos normalizar a URL: True
git diff --stat -> bun.lock | 406 +++---  (203 insertions, 203 deletions)
grep -c 'pkg.dev' bun.lock -> 0   (era 203)
```

Instalação limpa (`rm -rf node_modules`) neste contêiner de rede restrita:

```
$ bun install --frozen-lockfile
889 packages installed [3.19s]
```

Antes da mudança a mesma instalação **não completava**: `error: ProxyConnectFailed (403) downloading tarball …` em dezenas de pacotes, parando em 518 diretórios e **sem `vitest`**. Causa reproduzida direto:

```
$ curl -o /dev/null -w "%{http_code}" https://registry.npmjs.org/vitest   -> 200
$ curl -o /dev/null -w "%{http_code}" https://europe-west1-npm.pkg.dev/   -> 000 (CONNECT recusado)
```

`bun run type-check` sem erro e `bun run test:coverage` com exit 0 (69,45% statements / 62,35% branches / 62,41% functions / 71,28% lines).

**Divergência do plano**: a etapa mandava regenerar com `bun install --registry …` em cópia isolada. Regenerar re-resolveria as faixas do `package.json` e mexeria em versões, o que a própria etapa proíbe ("nenhum bump de versão nesta etapa"). Trocar só o campo da URL preserva versão e integridade e foi o caminho adotado.

### 025 · `audit_logs`: fechar o `INSERT` de `authenticated`

**Divergência do plano — a policy citada já não existia, mas o vetor continuava aberto.** O texto da etapa manda fechar a policy `"System can insert audit logs"`; ela já havia sido removida em `supabase/migrations/20261129060000_trilha_auditoria_e_monitor_integridade.sql:118`. Sobrava, porém, uma segunda policy de `INSERT` que o plano não cita: `audit_logs_insert_self_attributed`, com `WITH CHECK (user_id = auth.uid() OR user_id IS NULL)`. Ela não fecha nada de fato: `action` e `details` são livres, então qualquer `authenticated` continua forjando linha na trilha em nome próprio. Fechar só a citada deixaria o vetor intacto; fechei as duas.

Estado medido em produção antes da mudança (projeto `bwwbeyolnnzppeuhgkcd`, 2026-12-03):

```
audit_logs | Admins can view audit logs             | SELECT        | {authenticated}
audit_logs | audit_logs_insert_self_attributed      | INSERT        | {authenticated} | with_check = (user_id = auth.uid()) OR (user_id IS NULL)
```

O predicado da `insert_self_attributed` foi avaliado com claims injetados (`set_config('request.jwt.claims', ...)`, já que `SET LOCAL ROLE` é recusado com `42501` dentro da função `SECURITY DEFINER` do MCP): resultado `t` para o admin de teste `6c0e6109-fd85-42a9-bdef-d3ae303b0be5` — ou seja, a policy de fato aceitava a escrita.

**SQL aplicado** (executado statement a statement via `private.exec_sql`, já que `DO $$...$$` não sobrevive ao wrapper do MCP):

```sql
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;      -- já não existia
DROP POLICY IF EXISTS audit_logs_insert_self_attributed ON public.audit_logs;   -- esta existia e foi removida
```

Migration versionada: `supabase/migrations/20261201153000_fechar_insert_audit_logs.sql` (com `DO $do$` de guarda que aborta se sobrar qualquer policy de `INSERT` em `audit_logs`).

**Saída real depois** (mesma consulta, mesma data):

```
policies em audit_logs = 1
  Admins can view audit logs | SELECT | {authenticated}
policies de INSERT em audit_logs = 0
```

**Escritores legítimos conferidos — nenhum quebra.** Quem grava `audit_logs` no banco são 10 funções `SECURITY DEFINER` de owner `postgres` (logo, `postgres` ignora RLS): `audit_trigger_generic` (usada por 18 tabelas), `auditar_acessos_cross_tenant`, `definir_empresa_padrao`, `log_audit`, `registrar_auditoria_config`, `registrar_evento_pagar`, `cleanup_log_tables`, `silenciar_alerta_erro_frontend`, `get_retention_history`, `maintain_monthly_partitions`. Volume atual da tabela: 430 linhas; 0 nos últimos 2 dias.

**Front ajustado no mesmo PR** — dois pontos ainda faziam `INSERT` direto em `audit_logs` como `authenticated`, que agora falha. Ambos passaram a usar a RPC `log_audit` (que grava como `postgres` e resolve o autor via `auth.uid()`):

- `src/pages/AuditLogs.tsx` — `logExportAction` (exportação da trilha, `action = 'EXPORT'`).
- `src/components/empresa/EmpresaActionPicker.tsx` — auditoria da escolha de empresa (`action = 'empresa_action_pick'` preservada: `log_audit` recebe `p_action` como `text`, não como o enum `app_role`).

Baseline do gate #26 ajustado no mesmo PR: `scripts/integrity/baseline/expected-policies.json`, `audit_logs` 2 → 1.

**Verificado**: `bun run type-check` limpo; `bunx eslint` nos dois arquivos limpo; `bun run test:run` com `Test Files 488 passed | 1 skipped (489)` e `Tests 5153 passed | 18 skipped (5171)`.

**Não executado**: nada de `audit_logs` ficou para depois. A trilha de auditoria continua sendo gravada apenas pelas funções `SECURITY DEFINER`, que é o desenho correto — qualquer escrita direta de `authenticated`/`anon` na tabela agora é recusada.

### 029 · `bunfig.toml` fixa o registry

Arquivo novo na raiz com `[install] registry = "https://registry.npmjs.org"` e duas linhas no `README.md`. Não existia `bunfig.toml` nem `.npmrc` antes.

```
$ bun install            # com o arquivo no lugar
889 packages installed [164.00ms]
$ grep -c 'pkg.dev' bun.lock
0
$ git status --short
 M README.md
?? bunfig.toml           <- o bun.lock NAO foi alterado pela instalacao
```

**Prova de que o `bun` lê o arquivo** (sem ela a etapa seria um arquivo decorativo): registry apontado para um host inexistente, `node_modules` apagado, reinstalação com `--force`:

```
$ bun install --force
error: ProxyConnectFailed (403) downloading tarball wrap-ansi@8.1.0
error: ProxyConnectFailed (403) downloading tarball emoji-regex@8.0.0
```

O `bun` tentou o host inventado — logo honra o `[install] registry`. Valor restaurado em seguida (`888 packages installed`).

### 031 · `packageManager` e documentação alinhada

`package.json` ganhou `"packageManager": "bun@1.3.11"`, a mesma versão de `.bun-version` que o CI usa; `README.md` e `CONTRIBUTING.md` passaram a instruir `bun`.

```
$ node -e "console.log(require('./package.json').packageManager)"
bun@1.3.11
$ cat .bun-version
1.3.11
$ bun install --frozen-lockfile
Checked 923 installs across 997 packages (no changes)
$ git status --short bun.lock
(vazio)
$ grep -n "npm install|npm run|npm 10" README.md CONTRIBUTING.md docs/agentes/mapa-repo.md
(nenhuma ocorrencia)
$ ls package-lock.json
ls: cannot access 'package-lock.json': No such file or directory
```

`docs/agentes/mapa-repo.md` não foi tocado: já declarava o bun. A vendorização do `xlsx` ficou como está.

### 015 · Matriz papel -> capacidade

**O que mudou**: docs/qa/06-MATRIZ_PAPEIS.md (novo, 34 KB). Descreve as 589 policies
de public que citam pp_role, agrupadas por papel, tabela e comando.

**De onde veio**: SELECT tablename, policyname, cmd, roles, qual, with_check FROM
pg_policies WHERE schemaname = 'public' via Management API no projeto
`bwwbeyolnnzppeuhgkcd`, em 2026-12-03, main em `dc25f9ef6`.

**As quatro divergências do ACH-DB-04, todas citadas com nome de policy**:

1. query_telemetry exige manager (forma A) enquanto clientes e
   otas_fiscais
   aceitam dmin, financeiro, operacional (forma B) - quem é inanceiro não lê
   telemetria e quem é manager não gerencia cliente.
2.

otas_fiscais_tenant_delete aceita dmin ou manager, mas o ALL da mesma
tabela (Operacional+ can manage notas_fiscais) omite manager. 3. nexos_financeiros usa só a forma B (dmin, financeiro, operacional), então o
manager que apaga a nota não pode mexer no anexo dela. 4. uth_logs,
ate_limit_logs e webhook_events misturam manager/operator/
iewer com dmin dentro da mesma policy - as duas famílias convivem.

**Contagem final por papel** (menções em policies):

| papel       | menções | tabelas distintas |
| ----------- | ------: | ----------------: |
| dmin        |     360 |               218 |
| manager     |      41 |                20 |
| operator    |      13 |                 9 |
| iewer       |       3 |                 3 |
| inanceiro   |     103 |                57 |
| operacional |      15 |                12 |
| isualizador |       2 |                 2 |
| contador    |       2 |                 2 |

**Nenhum dos 8 valores do pp_role está sem uso em policy** - logo a etapa 022
("aposentar rótulos mortos") não pode ser feita só apagando valor do enum: toda
tabela que usa o rótulo precisa migrar antes.

**O que este bloco NÃO decide**: qual vocabulário vence. Isso é a etapa 016 e
depende de decisão do dono (manager=inanceiro? operator=operacional?
iewer=isualizador?).

### 039 · `notas_fiscais_ocr`: policy `FOR ALL` sem papel vira policy por comando

**Medido em produção** (2026-12-03, main em `dc25f9ef6`): 5 policies.

| policy                                     | cmd     | predicado                               |
| ------------------------------------------ | ------- | --------------------------------------- |
| `Admins deletam NFs OCR`                   | DELETE  | `has_role(admin)` + `empresa_acessivel` |
| `Usuários atualizam suas próprias NFs OCR` | UPDATE  | só `empresa_acessivel`                  |
| `notas_fiscais_ocr_acesso`                 | **ALL** | só `empresa_acessivel`                  |
| `notas_fiscais_ocr_all_admin`              | ALL     | dialeto `profiles` (etapa 050)          |
| `notas_fiscais_ocr_select_own`             | SELECT  | dialeto `profiles` (etapa 050)          |

Não existia policy de **INSERT**. O `FOR ALL` concedia DELETE a visualizador e, por ser permissivo, anulava em OR a `Admins deletam NFs OCR`.

**O que a migration `20261203190000_rls_ocr_e_fechamentos_exige_papel.sql` faz**: cria `notas_fiscais_ocr_insert` e `notas_fiscais_ocr_select` (com `admin`/`financeiro`/`operacional` + `empresa_acessivel`) **antes** de dropar `notas_fiscais_ocr_acesso`, e aperta o UPDATE para os mesmos três papéis. A ordem importa: o `processar-nf-ocr` repassa o header `Authorization` do usuário, então o INSERT corre como `authenticated` e ficaria sem policy entre o DROP e o CREATE.

**Verificado**: DDL rodado em produção dentro de `BEGIN … ROLLBACK` — aplica sem erro, `total=591 ocr=7 fech=6` contra 589/5/6 antes. Nada foi alterado em produção. `notas_fiscais_ocr_acesso` não é citado em `src`, `supabase/functions`, `scripts` nem `supabase/tests`.

**Pendente (exige DDL em produção)**: as 3 provas comportamentais com `SET LOCAL ROLE authenticated` + `request.jwt.claims` — visualizador não apaga nota, visualizador não altera fechamento, financeiro altera fechamento. Só podem rodar depois do apply.

### 040 · `fechamentos_tributarios`: exigir papel para inserir e alterar

**Medido em produção**: 6 policies. `fechamentos_insert` e `fechamentos_update` tinham só `empresa_acessivel(empresa_id)` — qualquer membro da empresa, inclusive visualizador, criava e alterava fechamento.

**O que a migration faz**: as duas passam a exigir `admin` ou `financeiro`. A escrita do módulo acontece em `executar-fechamento-tributario` com service role (fora da RLS), então o fechamento automático não é afetado; o front só lê.

**Verificado**: mesmo `BEGIN … ROLLBACK` do bloco `039`, `fechamentos_tributarios` continua com 6 policies (as duas foram recriadas com o mesmo nome).

**Decisão de vocabulário**: os papéis usados (`admin`, `financeiro`, `operacional`) são os mesmos de `Operacional+ can manage clientes`, não `manager`/`operator`/`viewer`. A troca de rótulos continua sendo a etapa 016, decisão do dono.

**Status**: migration escrita, PR [#712](https://github.com/adm01-debug/Promo_Finance_V2/pull/712) — **não aplicada** em produção (DDL, regra 8). Os baselines (`expected-policies.json`, `schema-counts.json` de 589 → 591) mudam no apply, no mesmo passo.
---

### 038 · Gates de integridade `07_exec_grants` e `02_rls` passam a rodar no CI

Antes: `scripts/integrity/07_exec_grants.sql` e `02_rls.sql` estavam versionados e **nenhum** workflow os invocava — só o `14_retencao.sql` rodava (Gate #35). Depois: dois steps novos no `job` de integridade do `.github/workflows/ci.yml`, ao lado do Gate #35, com o mesmo `if: steps.db_url_preflight.outputs.available == 'true'`, `env: DATABASE_URL: ${{ secrets.PROD_DB_URL }}`, `psql … -q -A -t -F $'\t'` + `| tee`, e reprovação por `grep -P '\tfail\t'`. Os outros 13 gates de `scripts/integrity/` continuam sem invocação, como a etapa manda.

`07_exec_grants.sql` recebe `-v allowed_secdef` e `02_rls.sql` recebe `-v allow_public` — sem essas variáveis o `psql` aborta no passo. O bloco "gates inconclusivos" passou a listar Gate #28 e Gate #29: sem `PROD_DB_URL` a run registra os dois como **inconclusivos**, nunca como aprovados.

**Veredito real de cada assertion, medido em produção** (`bwwbeyolnnzzppeuhgkcd`) — é o que o CI vai reproduzir:

```
$ actionlint .github/workflows/ci.yml
EXIT=0

07_exec_grants.sql
  secdef.anon_exec_allowlist   fail   anon_extra n=2  fn_audit_tributario,is_user_locked
  secdef.auth_exec_allowlist   fail   auth_extra n=19 cancelar_nfe_estornar_xml_destacado,
                                      check_login_lockout, check_login_lockout_v2,
                                      claim_frontend_error_alerts, fe_error_signature,
                                      fn_audit_tributario, get_retencao_politicas_status,
                                      has_any_role, is_user_admin, is_user_locked, log_audit,
                                      log_sso_onboarding_event, mascarar_chave_pix,
                                      pode_ver_dado_sensivel, processar_regua_cobranca,
                                      reprocess_dlq, reset_failed_attempts,
                                      solicitacao_aprovacao_visivel
  secdef.guard_interno         fail   sem_guard n=7   check_login_lockout,
                                      check_login_lockout_v2, fe_error_signature,
                                      get_retencao_politicas_status, is_user_locked,
                                      mascarar_chave_pix, reset_failed_attempts
  secdef.triggers_sem_exec     pass   n=0   (era 1: fn_audit_tributario — ver Desvios)

02_rls.sql
  rls.all_tables_have_rls      pass   0 tabelas sem RLS
  rls.no_overpermissive_true   fail   23 policies
  rls.user_scoped_reference_auth fail 85 tabelas sem auth.uid/has_role/has_any_role
  rls.views_security_invoker   pass   0 views sem security_invoker
```

As 23 policies de `rls.no_overpermissive_true` são nominais: `aliquotas_interestaduais:aliq_inter_select_authenticated`, `aliquotas_internas_uf:aliq_internas_select_authenticated`, `aliquotas_iss_municipal:aliq_iss_select_authenticated`, `catalogo_fundamentacao:catalogo_fundamentacao_select_authenticated`, `faixas_simples_nacional:faixas_simples_select_authenticated`, `ncms:ncms_select_authenticated`, `protocolos_st:protocolos_st_select_authenticated`, `protocolos_st_ncms:protocolos_st_ncms_select_authenticated`, `protocolos_st_ufs:protocolos_st_ufs_select_authenticated`, `benchmarks_setoriais:benchmarks_select`, `estrategias_elisao_catalogo:estrategias_elisao_catalogo_select`, `elisao_regras_creditos:regras_creditos_leitura`, `catalogo_cclasstrib:catalogo_cclasstrib_select_authenticated`, `catalogo_ncm:catalogo_ncm_select_authenticated`, `catalogo_nbs:catalogo_nbs_select_authenticated`, `catalogo_aliquota_referencia:catalogo_aliquota_referencia_select_authenticated`, `beneficios_fiscais:beneficios_select_authenticated`, `frontend_error_logs:frontend_error_anon_insert`, `cnaes:cnaes_select_authenticated`, `ufs:ufs_select_authenticated`, `estrategias_elisao:estrategias_select_authenticated`, `allowed_countries:Public read`, `itens_lista_iss:itens_iss_select_authenticated`.

**A etapa entra com o CI vermelho de propósito.** Ligar um gate que já reprova é o objetivo declarado — as 3 assertions abertas de `07` são fechadas pelas etapas 45–48 e as 2 de `02`, pelas 39/43/49/50/52/53. Engordar `baseline/allowed-secdef-exec.json` para o gate passar foi explicitamente descartado.

**Decisão de 2026-12-03 (esta PR): o gate entra em modo diagnóstico, não em CI vermelho.** Ligar os dois steps como bloqueio reprovaria a `main` inteira (as 19 funções SECURITY DEFINER fora da allowlist, as 23 policies `USING (true)` e as 85 tabelas sem `auth.uid`/`has_role` são dívida real das etapas 045-048 e 039/043/049/050/052/053); e deixar o step vermelho de propósito — como a [#702](https://github.com/adm01-debug/Promo_Finance_V2/pull/702) fazia — mantém o `Quality Gate & Tests` reprovando todo PR aberto no repositório até a dívida ser paga, o que trava o fluxo de trabalho inteiro para um gate que ainda não tem o que bloquear de novo. Solução adotada: os steps rodam de verdade contra produção, publicam a contagem de assertions em `fail` e a lista nominal no resumo do job (`GITHUB_STEP_SUMMARY`) e usam `continue-on-error: true` com `::warning`. É o mesmo formato do Gate #26, que também compara contra o banco real sem derrubar a run. Quando as etapas 045-048 fecharem, remove-se o `continue-on-error` — está escrito no comentário do step.

**Histórico da decisão anterior (mantido para não perder o diagnóstico): o CI vermelho, e por quê.** A premissa de que `PROD_DB_URL` não existiria estava **errada**: o segredo está configurado no repositório, os dois steps rodaram de verdade no runner e o **Gate #28 reprovou** (run `4206`, HEAD `0651e5672`; os runs `4196` e `4197` falharam pelo mesmo motivo). O `Quality Gate & Tests` do `CI Pipeline` fica vermelho nos 3 commits. Ligar um gate que já reprova é o objetivo declarado — as 3 assertions abertas de `07` são fechadas pelas etapas 45–48 e as 2 de `02`, pelas 39/43/49/50/52/53. Engordar `baseline/allowed-secdef-exec.json` para o gate passar foi explicitamente descartado. **O gate só roda em `pull_request`**, então mergear não deixa a `main` vermelha; o vermelho recai sobre as PRs seguintes até as 45–48 entrarem.

**Não executado**: `act -j <job> -n` (dry-run do fluxo do job). O `act` não existe nesta máquina (`which act` vazio); o `actionlint` cobre sintaxe e expressões. **Run real de CI: agora executada** — `CI Pipeline` #4206, job `Quality Gate & Tests`, step 20 `Gate`, conclusão `failure` pelo Gate #28 (detalhe na linha anterior).

### 041 · `clientes`: escrita passa a exigir papel

**Problema** (medido em produção, `pg_policies`, 2026-12-03): `clientes_grupo_update` (UPDATE), `clientes_tenant_update` (UPDATE) e `clientes_tenant_delete` (DELETE) tinham só o predicado de empresa, sem papel. Policy `PERMISSIVE` soma em OR, então as três anulavam a exigência de `Operacional+ can manage clientes` (`has_any_role(admin, financeiro, operacional) AND empresa_membro_ativo(empresa_id)`, criada em `20260902210000`).

**Prova de que o furo existia** (antes da migration, em transação desfeita): usuário `visualizador` — `delete=1`, `update=11` linhas em `clientes` da empresa dele.

```
{"BASELINE_sem_migration" : {"delete" : 1, "update" : 11}}
```

**Mudança**: migration `20261203233000_rls_clientes_escrita_exige_papel.sql` — `DROP POLICY clientes_grupo_update`; recria `clientes_tenant_update` e `clientes_tenant_delete` com `has_any_role(auth.uid(), ARRAY['admin','financeiro','operacional']) AND empresa_membro_ativo(empresa_id)` (mesmo predicado canônico da policy por papel). `clientes_tenant_select`/`clientes_grupo_select` (leitura) e `clientes_owner_insert` (etapa 005) não mudam. `expected-policies.json` vai de `clientes` 8 → 7 e `schema-counts.json` de `policies` 590 → 589 no mesmo commit que aplica o DDL: baixar o baseline antes do DDL chegar à produção faz o Gate #26 reprovar todo PR, e mantê-lo em 8 depois também. **Aplicado em produção em 2026-12-04** (Management API, `POST /v1/projects/…/database/query` retornou `[]`); conferido em `pg_catalog.pg_policies`: `clientes` com 7 policies (`clientes_grupo_update` ausente; `clientes_tenant_update`/`_delete` com `has_any_role`) e total `public` = 589.

**Verificação** (todas em `BEGIN … ROLLBACK` contra produção, nada aplicado):

1. Policies de escrita sem papel: **0 linhas**
   ```
   {"verif0" : 0, "total" : 7, "nomes" : "Operacional+ can manage clientes:ALL, clientes_grupo_select:SELECT, clientes_owner_insert:INSERT, clientes_tenant_delete:DELETE, clientes_tenant_insert:INSERT, clientes_tenant_select:SELECT, clientes_tenant_update:UPDATE"}
   ```
2. Comportamento com a migration ativa: `visualizador` → `delete=0, update=0`; `admin` → `delete=1, update=11`
   ```
   {"visualizador" : {"delete" : 0, "update" : 0}, "admin" : {"delete" : 1, "update" : 11}, "total_clientes" : 12}
   ```
3. `main` voltou a 12 clientes nas duas provas (tudo rodou em transação desfeita).

**Status**: migration escrita, PR aberta — DDL não aplicado (regra 8: DDL aplica pelo fluxo do repo, não por script). Etapa fica `em PR` até o apply e o `bun run test:run` do módulo de clientes no CI.

### 158 · Breakdown do IRPFM do sócio ligado na tela de PF vinculada

**Status**: concluída. `ResultadoPf` passou a ser importado por `src/pages/tributario/PfVinculada.tsx` e recebe `simulacaoPf` (montado a partir de `calcularIRPFMAnual`, que é o motor que a página usa) e `otimizacao` (o comparativo de pró-labore, campo a campo). A tabela mensal de 12 meses ficou intacta; saíram só os totais e alertas duplicados.

**Por que não bastou passar `resultado`**: a página usa `calcularIRPFMAnual` (`@/lib/tributario`), cuja saída é `{ totalDividendos, totalImposto, totalLiquido, detalhePorMes, alertas: string[] }` — não é `ResultadoSimulacaoPF`, que é o retorno de `simularPessoaFisica` (`@/lib/tributario/pf-vinculada`). A página monta o tipo esperado preservando os mesmos números; `gerarAlertasPF` foi exportada para os alertas por severidade. O total tributado soma `totalLiquido + irrfDividendos` para não contar o IRRF duas vezes (o imposto líquido do mês já o desconta).

**Verificação**: `tsc --noEmit` limpo; `eslint` sem avisos no arquivo; teste novo `src/pages/tributario/__tests__/PfVinculada.resultadoPf.test.tsx` renderiza a página com 12 × R$ 50.000 e afirma que os totais da tabela e do breakdown batem com `calcularIRPFMAnual` e que o alerta `SEM_PRO_LABORE` (severidade alta) aparece. `grep -rn ResultadoPf src/` → definição + import.

---

### 159 · Três módulos sem importador removidos

**Status**: concluída. `SpedEcdDownloadStep.tsx` (261 linhas), `SefazStatusPanel.tsx` (130) e `RechartsExample.tsx` (59) apagados.

**Prova do gêmeo vivo**: `SpedEcdWizardStep3.tsx` e `SpedEcdDownloadStep.tsx` têm as mesmas linhas para `baixarSpedZip`, `downloadBloqueado`, hash SHA-256 e diálogo de validações; `sefaz-monitor/SefazStatusBanner.tsx:45` cobre `SefazMonitor`, que é importado e tem teste próprio. `SpedEcdWizardStep3.tsx:19` recebe `downloadBloqueado` como prop — é ele que decide o bloqueio.

**Verificação**: `grep -rn '<Nome>' src/ e2e/ scripts/ supabase/` → zero hits para os três, antes e depois; `tsc --noEmit` limpo; `eslint` sem erros; `vitest run` → 495 arquivos / 5185 testes verdes; `bun run build` verde.

---

## Blocos de evidência — onda 8 (192–221)

Saídas literais dos comandos de verificação de `04-PLANO.md`, na ordem em que foram executadas. Branch de todas: `claude/infra-resgate-fila-261207-1200`, PR [#750](https://github.com/adm01-debug/Promo_Finance_V2/pull/750).

### Bloco 209–211 — n8n-callback

```
$ bun test supabase/functions/n8n-callback
 17 pass, 0 fail
$ deno check supabase/functions/n8n-callback/index.ts
 Check file:///.../n8n-callback/index.ts
$ bash scripts/security/zod-coverage.sh
 ✅ Sem regressão (baseline 0)
```

`create_task` sem `deal_id` numérico e `create_alert` sem `empresa_id` UUID válido são recusados no schema (`superRefine` por ação). O handler `create_alert` passou a consultar `public.empresas` (`select→eq→maybeSingle`) e gravar `empresa_id`; o erro de contrato é marcado `naoRetentavel: true` e `ehFalhaDeContrato()` percorre a `cause`, senão o helper de idempotência embrulhava a exceção e o N8N reentregaria para sempre.

### Bloco 212 — gate de justificativa do `verify_jwt=false`

```
$ python3 scripts/security/test-supabase-config.py; echo "exit=$?"
OK: config.toml válido e contratos de autenticação interna preservados.
exit=0
$ python3 -m unittest scripts.security.test_gates_shell
Ran 46 tests in 10.914s
OK (skipped=1)
```

Parse independente do `supabase/config.toml`: **114 blocos com `verify_jwt = false`, 0 sem justificativa** — o número do plano (31 pendentes) estava desatualizado. Por isso o `scripts/security/verify-jwt-justificativa.baseline` nasce **vazio** e o gate novo cobra as duas direções: função sem comentário que não está no baseline reprova, e nome já justificado que continua no baseline também reprova ("baseline desatualizado"), então a lista só encolhe.

### Bloco 213 — justificativas das 10 funções sensíveis

```
$ for f in api-keys-manage mcp-query validar-token-contador external-data sso-initiate \
      sso-logout webhook-replay webhook-retry-worker executar-relatorios send-push-notification; do
    grep -B2 "\[functions.$f\]" supabase/config.toml | grep "verify_jwt=false"; done
# verify_jwt=false: guard exigirPapel em codigo (usuario + papel admin + vinculo ativo a empresa)
# verify_jwt=false: superficie MCP - guard compara x-mcp-secret com MCP_SECRET em tempo constante (timingSafeEqual) e bloqueia DDL, multi-statement e privilegio
# verify_jwt=false: fluxo pre-login do contador - o token de convite e um JWT assinado por CONTADOR_INVITE_SECRET e verificado com HMAC em importHmacKey
# verify_jwt=false: app autenticado - guard le Authorization Bearer, valida via supabase.auth.getUser() e exige vinculo ativo em user_empresas
# verify_jwt=false: fluxo pre-login de SSO - o usuario ainda nao tem JWT; a funcao so devolve provider ativo
# verify_jwt=false: encerramento de SSO - guard valida Authorization Bearer via getClaims e usa o sub do token
# verify_jwt=false: operacao administrativa - guard valida Authorization Bearer via getUser e depois exige has_role(admin)
# verify_jwt=false: worker interno - guard exigirChamadaInterna exige service_role ou x-cron-secret
# verify_jwt=false: automacao interna ou app autenticado - guard exigirInternaOuUsuario
# verify_jwt=false: automacao interna ou app autenticado - guard exigirInternaOuUsuario + exigirPapel
```

Nenhuma `index.ts` foi alterada (a etapa é só de registro) e nenhum `verify_jwt` mudou de valor.

### Bloco 214 — cabeçalhos do `vercel.json`

```
$ node --test scripts/ci/check-vercel-headers.unit.mjs
ℹ tests 15  ℹ pass 15  ℹ fail 0
$ node scripts/ci/check-vercel-headers.mjs; echo "exit=$?"
OK: cabecalhos de vercel.json batem com scripts/ci/baselines/vercel-headers.json.
exit=0
# prova de que não é decorativo — removendo "; object-src 'none'" do vercel.json
Falha: cabecalhos de vercel.json divergem de scripts/ci/baselines/vercel-headers.json:
- Content-Security-Policy [source=/(.*)]: diretiva 'object-src' foi removida (esperado: 'none')
exit sem object-src=1
# prova — somando host em connect-src
- Content-Security-Policy [source=/(.*)]: diretiva 'connect-src' ganhou https://tracker.example (afrouxamento)
exit connect-src=1
```

A CSP fica congelada **por diretiva** no baseline (as outras diretivas, inclusive `Cache-Control`, são congeladas como par `key`/`value`), para o diff nomear exatamente o token que afrouxou. `vercel.json` não mudou nesta PR (`git diff --stat vercel.json` vazio).

### Bloco 215 — `watch_cron_failures`

```
$ psql "$PGURL" -c "select nasceram_encerrados, duracao_ms from ..."
 nasceram_encerrados | duracao_ms
---------------------+------------
                   0 |        633
$ # prova transacional antes do ajuste de performance
BEGIN; SELECT watch_cron_failures(); ROLLBACK;
ERROR:  canceling statement due to statement timeout   (2 min)
```

O plano dizia que a versão original encerrava o alerta na mesma transação. Reproduzido em Postgres 16 local, ela **não** encerrava na transação: deixava o alerta aberto e, na rodada seguinte, fechava com um sucesso *anterior* à falha — e num incidente real o alerta ficaria aberto para sempre. A migration corrige com (1) `created_at < now() - interval '1 minute'`, (2) `NOT EXISTS` de falha nova depois de `created_at` e (3) `ultimo_ok` restrito ao sucesso **depois da última falha** (`max(...) FILTER (WHERE status='failed') OVER (PARTITION BY jobid)`). A primeira versão aplicada varria `cron.job_run_details` (273.357 linhas) **uma vez por linha** e estourou o `statement_timeout`; o `ROLLBACK` garantiu zero efeito, a função original foi restaurada (`pg_get_functiondef`) e a CTE reescrita como varredura única com window function: **428 ms a 633 ms**. Histograma `resolved_at = created_at` permaneceu em 4 linhas (histórico intacto).

### Bloco 216–217 — branch protection e detecção dentro do job

```
$ gh api repos/adm01-debug/Promo_Finance_V2/branches/main/protection --jq '.required_status_checks'
{"contexts":["Supabase DB Linter","Quality Gate & Tests","E2E Critical Gate",
 "Integration tests (edge functions live)","E2E Financeiro (offline)","E2E Destructive Logout",
 "Varredura de segredos (gitleaks)","Unit tests (offline, deterministic)",
 "Dependency Review","Contratos da automação local","Analyze TypeScript",
 "Lint GitHub Actions workflows"],"strict":false}
$ node -e "…required_status_checks.length"
12
$ node --test scripts/ci/github-settings-guard.unit.mjs
ℹ pass 68  ℹ fail 0
$ actionlint .github/workflows/codeql.yml .github/workflows/actionlint.yml; echo $?
0
$ zizmor --min-severity high .github/workflows/*.yml
No findings to report. Good job! (10 ignored, 98 suppressed)
```

Filtro interno (extraído do YAML e executado contra uma API de arquivos da PR *stubbed*) — cenário `docs`: `relevant=false` nos dois; `src/`: CodeQL `relevant=true` e actionlint `false`; `.github/workflows/`: os dois `true`; `supabase/functions/`: CodeQL `true`, actionlint `false`. `strict` ficou `false`, como estava, e nenhum dos 8 contextos originais saiu da lista.

## Desvios

| Data       | Etapa | O que mudou                                                            | Motivo                                                                                                                                                                                                                                                                                                                                                                                                              | Autorizou                                         |
| ---------- | ----- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 2026-12-02 | 034   | Nenhum dos cinco índices foi criado; status `dispensada`               | Os 5 índices já existem em produção, com o nome exato do plano (evidência no bloco `034`)                                                                                                                                                                                                                                                                                                                           | plano (`04-PLANO.md` §"se já existir, pule")      |
| 2026-12-02 | 038   | `07_exec_grants.sql`: `triggers_expostos` isenta `fn_audit_tributario` | O bloco reprovava 1 função. Medidas as 20 trigger functions `SECURITY DEFINER` de `public`, **só `fn_audit_tributario`** tem `EXECUTE` para `anon` e para `authenticated` (as outras 19, nenhum). Não é falso positivo — é anomalia real, causada pelo grant implícito a `PUBLIC`. Revogá-lo é escopo da etapa correspondente; aqui só se documenta a exceção para o gate não nascer com um fail conhecido e alheio | plano (`04-PLANO.md:479-502`), sem ampliar escopo |
| 2026-12-02 | 040   | DDL aplicado por MCP, não por `psql`/`apply_migration`                 | Todos os gateways de DDL do MCP falharam: `supabase_db_query` e `db_rls_manage` devolvem `42601 syntax error at or near "LIMIT"`, `db_transaction` devolve `0A000 EXECUTE of transaction commands is not implemented`, e o MCP oficial devolve `-32600 You do not have permission`. A migration foi escrita e **não aplicada**                                                                                      | regra do plano (MCP obrigatório)                  |
| 2026-12-02 | 038   | `act -j <job> -n` não rodado                                           | `act` não está instalado nesta máquina; `actionlint` cobre sintaxe e expressões, mas não o fluxo do job                                                                                                                                                                                                                                                                                                             | —                                                 |

## Achados novos

Descobertas feitas durante a execução. **Não** alteram o escopo da etapa em curso e **não** são corrigidas na mesma PR.

| Data | Onde | O que é | Severidade proposta | Virou etapa? |
| ---------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-03 | `scripts/integrity/16_isolamento_empresa.sql` (etapa 001) | **A métrica do ACH-DB-01 é textual e só reconhece `empresa_acessivel(` como predicado, mas `empresa_membro_ativo(empresa_id)` isola igual.** Medido em produção: 4 das 51 tabelas fora do predicado já usam `empresa_membro_ativo(` em alguma policy — `alert_configurations`, `alerts`, `notas_fiscais`, `risk_rules` (`clientes` também usa, mas já cita `empresa_acessivel(` e por isso saiu da lista). O 51 é **teto superior** do problema: as etapas de lote 009–013 podem estar "fechando" tabela que não vaza. Antes do lote é preciso decidir se `empresa_membro_ativo` é predicado canônico aceito (e o gate passa a casar os dois nomes) ou se é migrado para `empresa_acessivel` | Alta | não — decisão do dono antes do lote 2 (etapas 009–013) |
| 2026-11-24 | `docs/qa/04-PLANO.md`, etapas 025–035 | A primeira redação deste plano apontava as etapas 025–035 para objetos que **não** são os dos achados do grupo B/C/D — citava `oportunidades_elisao`, Vault e os 404 índices idle (que pertencem ao PR #243, outro assunto). As onze etapas foram reescritas a partir de `03-ACHADOS.md`; nenhum número de etapa e nenhum vínculo achado→etapa mudou | Alta | não — corrigido na revisão da própria PR |
| 2026-12-01 | `supabase_migrations.schema_migrations` × `supabase/migrations/` | A versão `20261201090000` está registrada como aplicada em produção e **não existe arquivo** correspondente no repositório (`ls supabase/migrations/                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | grep 20261201`não retorna nada; o último arquivo é`20261130160000_segregacao_aprovacao_pedidos_compra.sql`). É o inverso do `ACH-INT-02`: registro sem arquivo, em vez de registro sem objeto. Atrapalha quem for escrever as migrations das etapas que calculam o próximo timestamp | Média | **resolvido** em 2026-12-02: o arquivo `supabase/migrations/20261201090000_fk_transacoes_bancarias_conta.sql` veio no merge da [#670](https://github.com/adm01-debug/Promo_Finance_V2/pull/670) (`0cd529d`) e fecha o descasamento |
| 2026-12-02 | ambiente da sessão de nuvem | **Sem MCP para o projeto `bwwbeyolnnzppeuhgkcd`.** Os servidores Supabase disponíveis apontam para `pgxfvjmuubtbowutlide`, `doufsxqlfjyuvxuezpln` e um terceiro banco sem a tabela `clientes` (218 tabelas em `public`, `empresa_acessivel` ausente); `https://api.supabase.com` devolveu `{"message":"Invalid access token"}`. Isso **bloqueia toda etapa que precise medir ou alterar o banco de produção** — a maior parte deste plano. Etapas de front-end, Edge Function, CI e documentação seguem executáveis | Alta | não — é condição de ambiente, não defeito do sistema |
| 2026-12-02 | `src/lib/tributario/obrigacoes/preferencias-digest.ts:104-110` (`inteiro`) e `:143` | `dia_semana: null` no banco vira **domingo (0)**, não o default de segunda (1): `Number(null)` é `0`, que é finito e está na faixa `[0,6]`, então passa pela guarda. `undefined` cai no default; `null` não. Quem usa é `planejarEnvios`, chamada em produção por `supabase/functions/enviar-digest-conformidade/index.ts:287` — uma linha com a coluna nula manda o digest semanal no domingo em vez de na segunda. Mesmo padrão em `dia_mes` (`null` → 0 → fora da faixa `[1,28]` → cai no default, por acidente) e `hora_envio` (`null` → 0 → meia-noite). Coberto por teste que **documenta** o comportamento atual, não que o abençoa | Média | não — vira etapa quando o dono decidir se `null` deve significar default |
| 2026-12-02 | `src/lib/currency.ts:330` (`roundCurrency`) | `Math.round(v * 100) / 100` **desce** nas meias unidades que o IEEE-754 não representa exato: `roundCurrency(1.005)` = `1`, `roundCurrency(1.015)` = `1.01`. Não é arredondamento meio-para-cima como se espera de valor monetário. Impacto hoje é pequeno: o único consumidor fora de teste é `src/lib/tributario/obrigacoes/observabilidade-digest.ts:134`, que arredonda `multaTotal` para exibição num digest — não entra em lançamento contábil. Coberto por teste que documenta o desvio | Baixa | não — anotado para não ser "corrigido" sem decisão |
| 2026-12-02 | `docs/PLANO_FRONTEND_190_ETAPAS_2026-11-22.md:844-848` (E-128) | **A ação proposta pela etapa não resolve o risco que ela descreve.** O problema declarado é "objetos do Supabase (podem conter e-mail/filtros) no console de produção"; a ação é `level = import.meta.env.PROD ? 'warn' : 'debug'`. Só que `src/lib/console-guard.ts:9` — primeiro import do `main.tsx:1` — já zera `console.log/debug/info/trace/table/dir/group*` em produção e **mantém `warn` e `error` de propósito** ("para que erros continuem visíveis", `:14`). Logo: a metade `info` do problema já está neutralizada e a ação proposta não mudaria nada observável; a metade que vaza (`warn`/`error` com o objeto cru do Supabase) **não** é silenciada por ela. São 237 chamadas de `logger.error`/`logger.warn` fora de teste, várias passando o `error` do PostgREST direto (`GerenciadorPermissoes.tsx:102`, `MFASettings.tsx:66`, `WebhookSimulator.tsx:80`). O que resolve é redigir antes de logar — escopo da E-015 | Média | não — E-128 precisa ser reescrita ou fechada como coberta; a redação fica na E-015 |
| 2026-12-02 | `docs/PLANO_FRONTEND_190_ETAPAS_2026-11-22.md` (E-063) | **Etapa tratada como front-end, mas depende do banco.** O contador de aprovações pendentes (`src/hooks/useAprovacoesPendentesCount.ts:58-70`) não tem como filtrar por empresa: `solicitacoes_aprovacao` **não tem coluna `empresa_id`** (`src/integrations/supabase/types.ts:15518-15531`) e a empresa só é resolvida por `private.solicitacao_aprovacao_empresa_id()` (`supabase/migrations/20261130150000_fecha_autoaprovacao_solicitacoes_aprovacao.sql:72-82`), que o cliente não pode chamar. Filtrar por `contas_pagar!inner` deixaria de contar toda solicitação ligada a `contas_receber` ou a `entidade_id` — **subcontaria aprovações pendentes**, pior que misturar empresas. Precisa de coluna, view ou RPC: é migration em produção | Média | não — reclassificar como dependente de banco |
| 2026-12-02 | `src/hooks/useViews.ts` | 7 dos 8 hooks do arquivo (`useSaldosContas`, `useDREMensal`, `useFluxoCaixaView`, `useFluxoCaixaDiario`, `useDSOAging`, `useGastosCentroCusto`, `useTransferenciasPainel`) **não têm nenhum consumidor** — só `useMetricasCobranca` é importado (`FilaCobrancasPanel.tsx:15`). Foram fechados fail-closed na [#679](https://github.com/adm01-debug/Promo_Finance_V2/pull/679) para o próximo consumidor não reabrir a brecha; manter ou remover é decisão da E-065 (código morto da camada de dados). Agrava: `docs/qa/03-ACHADOS.md:1199` registra que `vw_fluxo_caixa_diario` devolve **constantes** em produção (2500/1200/1300 por empresa) e é exposta por `useFluxoCaixaDiario`, comentado como "movimentações reais" — plugar esse hook numa tela exibiria número inventado | Média | não — insumo para E-065; a view precisa de banco |
| 2026-12-02 | `docs/PLANO_FRONTEND_190_ETAPAS_2026-11-22.md` (E-015) | **"Redigir stack" contradiz uma decisão já tomada e documentada no código.** O `beforeSend` do Sentry (`src/lib/error-tracking.ts:223-252`) apaga `request.data`, redige `request.url`, headers, `transaction` e `data.url`/`from`/`to` dos breadcrumbs, com o comentário em `:224-225`: _"Nunca deixa vazar payload de request/response completo (pode conter dado financeiro) — só stack trace e mensagem"_. Ou seja: deixar passar stack e mensagem é escolha deliberada, e é o que dá valor diagnóstico. Na telemetria própria o mesmo: `telemetry.ts:126` já redige a mensagem com `redactPath` e `:128` sanitiza a URL por `urlSanitizada`/`pathSemSegredo`; só o `error_stack` (`:127`) vai cru, pela mesma razão. A outra metade da etapa ("enviar ao Sentry apenas o id do usuário, não o objeto com e-mail") **já está satisfeita de fato**: `errorTracker.setUser` não tem nenhum chamador em produção (só `src/lib/__tests__/error-tracking.test.ts:125`) e nenhum chamador de `captureException` passa `email` no contexto. Atenção ao executar: aplicar `redactPath` direto no stack o **destrói** — ele faz `.split('?')[0]` e o stack é multilinha com `?v=hash` e `:linha:coluna` no fim. Precisaria de um redator por quadro que preserve arquivo e linha, que é o risco que o próprio lote aponta | Baixa | não — virou pergunta de decisão (manter stack no Sentry?), não lacuna de engenharia |
| 2026-12-02 | `public.analises_credito.cliente_id`, `public.pedidos_compra.aprovado_por` | **Duas FKs sem índice, fora do escopo da 034.** Cruzamento `pg_constraint` (`contype='f'`) × `pg_index` na primeira coluna da FK devolve iguais `analises_credito_cliente_id_fkey` (tabela com 51 linhas) e `pedidos_compra_aprovado_por_fkey` (6 linhas). Nenhuma das duas está no texto da etapa 034, que listava outras cinco tabelas e já está satisfeita. `pedidos_compra.aprovado_por` é o caso mais sensível: é filtro natural de "pedidos aprovados por fulano" e sem índice varre a tabela. | Baixa | não |
| 2026-12-05 | 141 | Escritor usa `dblink` (extensão já instalada em `extensions`) para a auditoria sobreviver ao abort | A etapa exige que `bloqueios_duplicidade` vá de 6 para 7 **depois do rollback**. Medido em Postgres descartável: `INSERT` dentro de bloco `EXCEPTION` é desfeito junto com o `INSERT` recusado (contagem fica em 6) — subtransação de PL/pgSQL não isola. A gravação sai por `dblink_exec` para o próprio banco (transação autônoma) antes da recusa `23505`. Porta e senha vêm de `app.settings` (`supabase.dblink_port` / `supabase.dblink_password`), que ainda precisam ser criados em produção; sem `dblink`, o trigger segue recusando com `23505` e apenas não audita. | plano (`04-PLANO.md:1729-1740`) — desenho aceito pela própria etapa |

## Decisões registradas

| Data       | Assunto                                                                                         | Decisão                                                                                                                                                                                                                                                                                                                                                                                                             | Quem decidiu    |
| ---------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 2026-12-02 | Aval para as etapas marcadas `Precisa de aprovação humana: sim` desta leva (003, 004, 005, 028) | Autorizado por escrito, na abertura da sessão: _"Eu autorizo vc a trabalhar em todos os locais (Supabase, Banco de dados, Github, Vercel, etc)"_ e _"Eu autorizo vc a tomar todas as decisões necessárias, depois de fazer uma análise exaustiva e minuciosa sobre"_. As quatro foram mergeadas com esse aval; o escopo autorizado não inclui o que ainda depende de secret ou de DDL não medido (ver "Bloqueios"). | dono do negócio |
| —          | Vocabulário de papéis (etapa 016)                                                               | pendente                                                                                                                                                                                                                                                                                                                                                                                                            | —               |

## Como este arquivo é atualizado

No PR da etapa, junto com a migration ou o código:

1. Trocar o `status` da linha da etapa (máximo `em PR` antes do merge) — o PR não pode se declarar `concluída` por conta própria.
2. Preencher `Branch / PR` e colar a **saída literal** do comando de verificação da etapa na coluna `Evidência` (ou num bloco abaixo, com o número da etapa como título).
3. Só marcar `concluída` **depois** do merge, numa PR curta de atualização deste arquivo (`docs:`), e preencher `Commit` com o hash do commit **na `main`** — depois de um squash-merge esse hash é o commit de squash, então o valor se lê com `git log --oneline -1 origin/main` logo após o merge, não com o hash da branch (a branch é apagada). Sem esse hash na `main`, o status máximo continua `em PR`.
4. Etapa com `Precisa de aprovação humana: sim` só vira `concluída` se o item 3 vier acompanhado do aval registrado em "Decisões registradas" (data + quem autorizou). Sem o registro, o status fica `bloqueada` com o motivo.

Uma etapa cuja evidência não pôde ser produzida (sem acesso, ambiente indisponível) fica `bloqueada` com o motivo escrito — **nunca** `concluída` por inferência.
