# Auditoria de pendências catalogadas nos docs — 2026-12-05

> Base: main `1a48b2d`. 18 grupos de docs (~190 arquivos) confrontados com código, UI, banco de produção (somente leitura) e edge functions; itens verificados adversarialmente. Contagem exata da base (`AUDITORIA_PENDENCIAS_DOCS_2026-12-05.itens.json.gz`): 1.343 confirmados faltando (913 pendentes, 342 parciais, 88 implementados errado), 150 incertos, 41 já concluídos, 55 obsoletos. Os números "≈" abaixo vêm da mescla final de duplicatas entre áreas (estimativa da síntese, não recontada item a item).

**Faltam ≈760 correções e melhorias** (valor estimado: as duplicatas entre planos foram mescladas, ≈1.250 entradas viraram ≈1.000 itens únicos). Quebra:
- **Nunca iniciadas:** ≈300
- **Iniciadas e abandonadas:** ≈12
- **Paralisadas ou bloqueadas:** ≈130
- **Parciais:** ≈245
- **Implementadas errado:** 73

Outros ≈140 itens ficaram **incertos**. ≈100 foram **refutados** (≈45 já estavam feitos e ≈55 ficaram obsoletos por decisão, por exemplo o ADR-004), o que mostra que os documentos estão atrasados em relação ao código.

## Resumo por área × severidade (só o que falta; valores aproximados)

| Área | Alta | Média | Baixa | Total |
|---|---|---|---|---|
| Financeiro / regra de negócio | 45 | 55 | 35 | 135 |
| Fiscal / Receita Federal | 14 | 31 | 40 | 85 |
| Banco / RLS / segurança | 30 | 50 | 35 | 115 |
| Edge Functions / integrações | 20 | 50 | 45 | 115 |
| Front-end / UX | 7 | 33 | 80 | 120 |
| CI / infraestrutura / deploy | 10 | 28 | 22 | 60 |
| Dados / migrações | 8 | 15 | 22 | 45 |
| Testes / qualidade | 6 | 22 | 22 | 50 |
| Outros (documentação e governança) | 0 | 5 | 30 | 35 |
| **Total** | **≈140** | **≈289** | **≈331** | **≈760** |

## Implementadas errado (todas as 73)

| # | Item | Evidência | Fonte |
|---|---|---|---|
| 1 | A-018 / P-06 / D1-CB-02: o botão "Processar fila" de cobrança chama uma RPC que não existe | processar-fila-cobrancas/index.ts:32; pg_proc=0, embora a migration 20260317001356 conste como aplicada | AUDITORIA.md:288, PLANO_100:134 |
| 2 | 096 / ACH-RN-01: a régua em modo produção devolve `total_enfileirados 0` fixo | processar_regua_cobranca, ramo ELSE | qa/03-ACHADOS:3320 (diz "não é mais stub") |
| 3 | CO-03: a conciliação manual força status "pago" e apaga o pagamento parcial | confirmar_conciliacao_manual grava `valor_pago = valor + ajuste` | AUDITORIA_PxI_11-20:2807 |
| 4 | CR-02 / D1-CR-02: o usuário pede N parcelas e o sistema grava 1 título | ContaReceberForm.tsx:194, um único insert | AUD_PxI:2753 |
| 5 | DB-03: a contabilização ignora `movimentacoes.categoria_id` | contabilizar_movimentacao_registro | AUD_PxI:955 |
| 6 | D1-CP-03: a liberação legada depende de `aprovado_em`, coluna que não existe | RegistrarPagamentoDialog.tsx:118 | AUD_PxE_10-12:303 |
| 7 | D1-DB-02 / 135: a view `vw_fluxo_caixa_diario` devolve 2500/1200/1300 fixos | pg_get_viewdef | AUD_PxE:558 |
| 8 | Inventário #1 / INV-1a: a tela promete bloqueio de duplicidade, versionamento e idempotência que nenhum motor aplica | RegrasDuplicidadeTab.tsx:103,235,257; 0 funções leem a configuração | INVENTARIO_11-17:42 |
| 9 | AUD20-QW-BOLETO48: boleto de concessionária (48 dígitos) é lido no layout bancário | barcode-parser.ts:229-266 | AUDITORIA_20_DIM:65 |
| 10 | E-040: o papel contador vira "financeiro" na tela | AuthProvider.tsx:32 | PLANO_FRONT_190:302 |
| 11 | REAUD-23/25/27: benchmark e simulador usam queryKey sem empresa e misturam empresas | BenchmarkingSetorial.tsx:39, SimuladorAntecipacao.tsx:44 | REAUDITORIA_FINAL:38 |
| 12 | GUIA-ANALISE-PREDITIVA: o guia promete Random Forest com 87%, mas é um LLM | analise-preditiva/index.ts:274 | guides/analise-preditiva.md:10 |
| 13 | GUIA-CONCILIACAO: o guia cita Levenshtein, mas é um prompt de LLM | conciliacao-ia/index.ts:59-92 | guides/conciliacao-bancaria.md:15 |
| 14 | INV-7: o painel de obrigações da Reforma marca "atrasada" pelo calendário e tem botões mortos | ObrigacoesAcessorias.tsx:66,322 | INVENTARIO:338 |
| 15 | P-07: o fechamento tributário consulta a tabela `relatorios_tributarios`, que não existe | executar-fechamento-tributario:135 | AUD_PxI:227 |
| 16 | §10: o job diário de seeds fiscais é um no-op que devolve "ok" | recarregar_seeds_fiscais | AUD_PxI:303 |
| 17 | CONF-22: ICMS, ISS, PIS e COFINS residuais calculados como 100% da base | calcular-tributos.ts:82-86 | PLANO_CONFORMIDADE:53 (✅) |
| 18 | RTC-48 / ARCH-GRAPH: a DRE tributária usa percentuais fixos e soma CBS/IBS de 2026 | gerar-dre-tributaria:108-125 | PLANO_RTC:95 |
| 19 | CONF-92: o simulador usa CBS 2027 de 11,2% e a configuração usa 11,3% | SimuladorCenarios:25 | PLANO_CONFORMIDADE:162 |
| 20 | PLANO50-19: a "previsão por IA" usa números inventados | prever-carga-tributaria:69-125 | PLANO_50_arch:163 |
| 21 | R2-TOP5: o bloqueio de conta por tentativas de login nunca dispara | Auth.hooks.ts:213; policies recusam o insert | R2_LIVE:207 |
| 22 | CONF-86: `produto_cclasstrib_padrao` não tem `empresa_id` | pg_policies | PLANO_CONFORMIDADE:151 |
| 23 | 21 policies "Empresa-based access" FOR ALL, sem papel e com bypass de admin | pg_policies | RLS_MATRIZ_NEGATIVA:84 |
| 24 | O papel anon executa 3 funções SECURITY DEFINER (o documento diz 1), incluindo `is_user_locked` | has_function_privilege | SECURITY_DEFINER_ATTESTATION:10 |
| 25 | `has_role` aceita admin inativo ou expirado como chamador | pg_get_functiondef | ADR-003:11 |
| 26 | 5 policies usam `super_admin`, fora do modelo de papéis | pg_policies | SECURITY_RULES:28 |
| 27 | Índices sem uso: a meta é menos de 10 e há 313 | pg_stat_user_indexes | DB_HEALTH:225 |
| 28 | A7 / §5.6 / NF-13 / D1-NF-13: edges gravam em colunas inexistentes (OCR, health score, preditiva, WhatsApp IA) | processar-nf-ocr:98,148 etc.; information_schema | AUD_PxI:251, 2907 |
| 29 | TS-12: o mapeamento de extrato é gravado em coluna inexistente | ContaBancariaCard.tsx:73 | AUD_PxI:2794 |
| 30 | S-06 / P-12 / 103: o WhatsApp de cobrança só gera link wa.me e marca como enviado | whatsapp-ia-proativo:498,695 | AUD_PxI:102 |
| 31 | N-12: o split de Pix é enviado pela tela e descartado pelo proxy | NovaCobrancaDialog:206; asaas-proxy grep=0 | AUD_PxI:45 |
| 32 | CHANGELOG-health / D4b: o health público usa service_role e informa "realtime ok" sem testar | health/index.ts:31,73,136 | CHANGELOG.md:14 |
| 33 | S-12: Web Push sem criptografia (POST cru) | send-push-notification:123 | AUD_PxI:108 |
| 34 | GAPS "15 tools" do Expert: é texto, não tool-calling | expert-agent grep tools=0 | GAPS:295 |
| 35 | 071: o bitrix24-sync filtra o status "pago", que não existe, e não filtra empresa | bitrix24-sync:637-641 | qa/03:2337 |
| 36 | 210: o create_task do n8n manda `deal_id` nulo para coluna NOT NULL | n8n-callback:189 | qa/05:228 |
| 37 | BKL-WHATSAPP-COLUNA: o webhook filtra por `provider_message_id`, coluna inexistente | whatsapp-webhook:101 | qa/04:2808 |
| 38 | Etapa 057: cancelar boleto só muda o status local; ele continua pagável no banco/Asaas | useBoletos.ts:329 | PLANO_AUD_FIN:99 |
| 39 | FS-11: a IA falha em produção por falta da LOVABLE_API_KEY | edge_function_logs | FUNCIONALIDADES:234 (✅) |
| 40 | GAPS-ops / S-11 / Etapa 196: a página de status mostra uptime 99,98% e incidentes fixos | StatusPage.tsx:36-38,128 | GAPS:199 |
| 41 | N-09 / FS-10 / D1-OU-02: a assinatura digital é um setTimeout com toast de sucesso | AssinaturaDigital.tsx:52 | FUNCIONALIDADES:224 (✅) |
| 42 | AD-02 / RTE-mock: regras de roteamento com CNPJs e contas fictícios, nada é salvo | RegrasRoteamentoTab:38-49 | ESTADO_ATUAL:528 |
| 43 | AD-03: o hub de integrações mostra KPIs e status "ativo" fixos | Integracoes.tsx:53-82 | AUD_PxI:2947 |
| 44 | C6-022/023/024: backup automático e alertas sem efeito; Bitrix aparece "Conectado" fixo | usePreferenciasSistema; SistemaTab:270 | AUD_PxI:3357 |
| 45 | C8-006: a tela do WhatsApp Business descarta o token digitado | WhatsAppConfigPanel:11-35 | AUD_PxI:3422 |
| 46 | S-09 / HANDOFF: o benchmark setorial do dashboard usa mercado inventado | BenchmarkingSetorial.tsx:22 | AUD_PxI:105 |
| 47 | CO-08: o botão "Salvar Layout" do extrato não tem ação | ExtratoPreviewStep:159 | AUD_PxI:2811 |
| 48 | TS-11: o código do banco é gravado como "000" | NovaContaDialog:58 | AUD_PxI:2793 |
| 49 | D1-AP-04: os níveis de aprovação configurados não são lidos pela aprovação real | aprovar_solicitacao_pagamento | AUD_PxE:378 |
| 50 | D1-TS-13: "Importar extrato" em /contas-bancarias só mostra toast, nada é gravado | ContasBancarias.tsx:303 | AUD_PxE:409 |
| 51 | 061: a reabertura de anomalias em lote não é auditada (ids concatenados) | useAnomaliasDetectadas:329 | qa/05:79 |
| 52 | 095: os botões "Simular 24h" e "Rodar Régua" dão erro sempre (sem empresa) | FilaCobrancasPanel:79,89 | qa/05:113 |
| 53 | CONF-18: a tela ainda mostra CBS "~8,8%" | CronogramaTransicao:71 | PLANO_CONFORMIDADE:36 |
| 54 | FE-01: os tamanhos Pequeno e Médio do dashboard são iguais | DashboardExecutivo:37-38 | prod-readiness:828 |
| 55 | FS-3: o botão "Conciliação" do PixHub não tem ação | PixHub.tsx:31 | FUNCIONALIDADES:88 |
| 56 | VELA-CRIT-14: o login ignora a opção de reduzir movimento | BlurText.tsx | EXECAO_VELA:127 |
| 57 | Background sync do service worker é um stub | sw.js:256 | PERFORMANCE:304 |
| 58 | CI-MAIN-VERMELHO: CI vermelho na HEAD; os docs dizem "0 falhas" e "MISSÃO CONCLUÍDA" | run 47341379589 | PENDENCIAS:8, RELATORIO_CI:5 |
| 59 | P50-37 / E-006: 4 migrations em produção sem arquivo no repositório e sem gate na PR | schema_migrations | PLANO_50:347 |
| 60 | REV-076: `lint:strict` declarado feito, mas o CI roda `lint` | ci.yml:312 | PLANO_WORKFLOWS et.46 |
| 61 | WF-25: a suíte Vitest roda 2 vezes no CI | ci.yml:543,555 | PLANO_WORKFLOWS et.25 |
| 62 | WF-53: `--no-check` continua no integration-tests | deno-tests.yml:181 | idem et.53 |
| 63 | WF-94: o linter ainda dispara em master/develop | supabase-linter.yml:16 | idem et.94 |
| 64 | Secrets de produção (DB, service_role) no nível do repositório, não do environment | list_actions_secrets | SECURITY.md:36 |
| 65 | LEDGER-DRIFT: migrations "aplicadas" sem os objetos, e versões aplicadas que não estão no repositório | schema_migrations × pg_proc | AUDITORIA.md:132 |
| 66 | Matriz contract-conformance: regex cega e contagem desatualizada (106 × 114) | gerar-matriz…:21 | AUD_PxI:315 |
| 67 | TESTING.md: suíte de integração e pasta tests/ não existem | package.json | TESTING.md:14 |
| 68 | OpenAPI e N8N_WORKFLOWS: o callback documenta x-n8n-secret, mas a função usa HMAC | n8n-callback:135 | openapi.yaml:320 |
| 69 | N8N-1: a documentação do dispatch omite o header obrigatório | n8n-dispatch:99 | N8N_WORKFLOWS:5 |
| 70 | N8N-5: o exemplo do create_task usa `driver_id` | n8n-callback:184 | N8N_WORKFLOWS:28 |
| 71 | ADR-0001: diz que o projeto de origem define o schema, o contrário da prática atual | adr/0001:19 | — |
| 72 | O runbook de HOTFIX manda criar o worktree em `~/hermes-workspaces`, pasta proibida pelo AGENTS.md | HOTFIX.md:17 | — |
| 73 | FS-EDGES: FUNCIONALIDADES marca ✅ edges que não existem (importar-xml-nfe, exportar-sped, assinatura-digital) | ls supabase/functions | FUNCIONALIDADES:168 |

## Paralisadas ou bloqueadas (≈130)

**Decisão do dono**
- Vocabulário de papéis (016 / MAT-DIV-1..4): trava 017-024 e 42 policies.
- ADR-003 papéis por empresa (S-31): o admin hoje é global.
- Escopo do contador (E-040).
- Régua: dias de disparo e liberar a execução automática (INV-2b).
- Bloqueio de período contábil (N-37).
- Consolidado / intercompany (S-28).
- Repositório público (REV-A10 / SINCRONIA-3).
- Página /status pública (N-004).
- Nomenclatura "Quantum" (RELAT, 16 ocorrências).
- i18n fixo em pt-BR ou multi-idioma (E-129 × GAPS-10.1).
- Destino da NF-e: SEFAZ própria, Bling ou NFE.io (PLANO50-24 / CAD-91 / R4).
- Bitrix24: religar ou desligar (AUD20-S2-BITRIX-REMOCAO).
- Lote de seed de 28/07: 20 contas a pagar + 20 a receber fictícias em produção (E52 / 133).
- 14 faixas do Simples erradas e VALIDATE da constraint (Etapa 025).
- Catálogos ISS e ST incompletos (E51).
- Decisões D1-D12 do índice Cline.
- D10 (TRUNCATE em 283 tabelas) e D11 (orçamento de IA).
- Particionamento de logs.
- Estratégia de squash/baseline das migrations.
- Data de corte do webhook legado (E-168).
- Etapas 132/133 (títulos pagos sem valor).

**Aprovação de DDL/cron em produção (regra 6.6)**
- Etapas 118-131, 135, 139, 140, 215 e 218: triggers de status, FKs, idempotency_key, views.
- UNIQUE em lançamentos contábeis.
- Remoção de 8 policies "owner" (boletos, conciliações, acordos etc.).
- Cron de SLO.

**PRs abertas aguardando merge**
- #729: empresa_id NOT NULL e CHECKs.
- #730/#732: escrita de baixa.
- #739, #743, #746, #748.
- #749: acordo via RPC.
- #750: 036, menus, status page, cache da conciliação.

**Credenciais ou terceiros**
- Certificado A1 (0 em produção): DF-e, manifestação, emissão.
- Asaas: asaas_config=0, nunca ativado.
- Bling: tokens=0.
- Bitrix.
- LOVABLE_API_KEY.
- Provedores de WhatsApp, SMS e Open Finance.
- Banco Inter (mTLS).
- Rotação dos segredos que vazaram no histórico (ROTACAO_SECRETS todo "—").
- SETTINGS_GUARD_TOKEN e E2E_NONADMIN no CI.
- Monitor de uptime externo.

**Infraestrutura**
- Staging inexistente (100-6 / WF-83 / Lote J): bloqueia ensaio de restore, E2E real e canário.
- PITR / backup do Storage não confirmados.

**Normas**
- Alíquota de referência da CBS pelo Senado (prazo 15/12/2026).
- Publicação do MDD/PGDAS-D.
- Leiaute EFD-IBS/CBS.

## Iniciadas e abandonadas (≈12)
- **PLANO-MIGRAÇÃO 100/60:** artefatos ORDEM, RETRO, db-diff, probe e check-migration-name nunca criados.
- **Etapa 192** (tela de Usuários com papel legado): branch criada sem PR.
- **MODULARIZATION fases 2-6:** 73-99 arquivos com mais de 400 linhas.
- **E-148:** atualização de dependências parou (recharts 2, tailwind 3, sonner 1, jsdom 23).
- **R1-TOP9 / A-041:** supabase-js nas edges travado em 2.49.4 (108 ocorrências).
- **R2-SPRINT2-strict:** tsconfig.app.json com strict:false.
- **VALID-G3:** validate-ip-geo ficou só com rate limit.
- **MAPA-INTEGRAÇÃO:** 57 trabalhos em branches nunca integrados (incerto).
- **Graphify:** plano parado em 38/50; graph.json ausente.
- **CONF-59/69, rfb-proxy e o plano RFB arquivado:** abandonados por decisão (ADR-004), contados como obsoletos.

## Lista completa das pendentes

Formato das tabelas: id | título | fontes | evidência curta | efeito no negócio. Os itens de severidade baixa vão agrupados em linha para caber.

### Financeiro / regra de negócio

| id | título | fontes | evidência | efeito |
|---|---|---|---|---|
| A7 / CP-06 / D1-CP-06 / CT-04 | Baixas de pagar/receber, conciliação e Asaas não geram movimentação nem saldo | AUD_PxI:258; AUD_PxE:306 | RegistrarPagamentoDialog:165 só faz UPDATE | Saldo, extrato e DRE não refletem os pagamentos |
| 120 / 121 / 122 | Diálogos, baixa em massa e conciliação gravam `valor_pago` direto | qa/04:1477-1501 | useContasPagarLogic:404 | Caixa e título divergem |
| R2-contabilizar / J2 | Contabilização sem idempotência real | ESTADO:116; prod-readiness:813 | sem UNIQUE em lancamentos_contabeis | Lançamento contábil duplicado |
| D1-CO-02 / CO-02 | Desfazer conciliação não reabre a conta a pagar | AUD_PxE:431 | prosrc sem contas_pagar | Título fica como pago |
| 097 / 098 | Conciliação aceita valor divergente | qa/04:1194 | ConciliacaoManualDialog:103 | Quita pelo valor cheio |
| 099 / 118 | Gatilho de sincronia ressuscita título cancelado e apaga "vencido" | qa/04:1218 | `ELSE 'pendente'` | Cancelado volta à cobrança; inadimplência some |
| 100 / 101 | Sem máquina de estados em pagar e receber | qa/04:1230 | só triggers de audit e alçada | Status pulam sem regra |
| 115 / 116 / 117 / 119 | Gatilho soma qualquer tipo, grava CURRENT_DATE e ignora mudança de valor | qa/04:1417-1465 | fn_sync | Quitação indevida; data errada |
| 125 / 123 / 124 | Vocabulário "pago" × "recebido" divergente | qa/04:1525 | CHECK aceita os dois | KPIs de recebimento errados |
| AUD20-QW-CONCORRÊNCIA / R2-DIM6 | Baixa sem trava de concorrência | AUD20:38 | sem expected_updated_at | Pagamento em dobro |
| CP-08 / CR-14 / D1 | Exclusão física de títulos, inclusive pagos | AUD_PxI:2735 | `.delete()` | Histórico some |
| D1-CR-14 | Cancelar conta a receber não cancela o boleto no Asaas | AUD_PxE:354 | useContasReceberLogic:338 | Cliente cobrado indevidamente |
| CP-07 / D1-CP-07 / Etapa 016 | Sem estorno de pagamento | AUD_PxI:2734 | grep estorn = 0 | Erro só se desfaz por SQL |
| N-37 / D1-CT-05 | Sem fechamento de período contábil | AUD_PxI:70 | grep = 0 | Altera mês já fechado |
| INV-1b / 139 / 141 | Sem anti-duplicidade em contas a pagar | INVENT:42 | sem trigger nem idempotency_key | NF paga duas vezes |
| INV-2b / S-07 | Régua inerte | INVENT:193 | auto=false, dias={}, 0 execuções | Ninguém é cobrado |
| 091 / EN-E119 | Chave de idempotência do Pix usa Date.now() | qa/04:1115 | TransferenciaPixDialog:80 | Pix duplicado |
| 093 / 094 / 153 / P50-20 / S-35 | Acordo de parcelamento gravado sem transação | qa/04:1146 | erro só vai para log | Cliente em acordo segue cobrado |
| Etapa 008 / 013 | Aprovador pode pagar; mudar o valor não reabre a alçada | PLANO_AUD_FIN:35 | trigger sem `valor` | Fraude de valor pós-aprovação |
| 016 | Vocabulário de papéis indefinido | qa/05:34 | enum misto | Permissões inconsistentes |
| BKL-REGUA-MANUAL | Régua manual não enfileira cobrança | qa/04:2793 | `total 0` | — |

Média:
- **E-067:** a lista de contas baixa tudo; fica lenta conforme o volume cresce.
- **INV-3b:** o alerta de vencimento usa 7 dias fixos.
- **AUD20-S1-FITID:** reimportar o extrato duplica transações.
- **AUD20-S2-CENTAVOS:** dinheiro em float, diferenças de centavos.
- **CO-15 / D1-CO-15:** a sugestão de conciliação Asaas é um stub.
- **CO-12:** a conciliação retroativa é só simulada.
- **CR-12:** cobranças enviadas não ficam em histórico.
- **CP-12 / D1-CP-12:** não há parcelamento em contas a pagar.
- **CP-09 / D1-CP-09:** cancelamento sem motivo.
- **N-38 / D1-CM-01 / CM-03:** pedido de compra não gera conta a pagar.
- **D1-CR-08:** o acordo não gera títulos nem boletos por parcela.
- **D1-CR-03:** não há receita recorrente.
- **D1-CP-13:** a recorrência grava user_id nulo.
- **D1-CP-15:** não há CNAB.
- **D1-CR-15:** sem estorno nem nota de crédito.
- **D1-CR-17:** o limite de crédito não é aplicado.
- **D1-CR-07:** desconto sem alçada e sobrescreve observações.
- **D1-AP-09:** desconto e transferência saem sem aprovação.
- **D1-TS-08 / Etapa 042 / 043:** transferência sem validar saldo e sem trava.
- **D1-TS-09 / Etapa 050 / P50-27:** o consolidado usa ids[0] e não elimina intercompany.
- **D1-OR-01:** orçado × realizado só considera contas a pagar.
- **D1-OR-02:** não há rateio por centro de custo.
- **D1-CO-04:** o split de conciliação não baixa o título.
- **D1-CP-02:** sem histórico de baixas parciais.
- **D1-CP-21:** segregação de quem paga.
- **F01:** CSV com valor mil vezes menor.
- **F16:** filtros aplicados só à página carregada.
- **N-17:** alerta de saldo sem disparo.
- **N-145:** acordo criado sem tela de resumo.
- **GAPS-7.4:** sem conciliação de cartões.
- **Etapa 015 / 024:** trilha de baixas e renegociação parciais.
- **Etapa 030:** sem tratamento de chargeback.
- **Etapa 059 / 053:** número de boleto pode colidir.
- **Etapa 064:** a auditoria de conciliação mostra falso sucesso.
- **Etapa 067:** 30 supressões de escrita não verificada.
- **R2.1:** a conciliação carrega no máximo 500 linhas.
- **REAUD-17.**
- **DB-14:** partidas contábeis gravadas sem empresa.
- **CAD-65 / 66 / 76 / 83:** risco de fornecedor e correção monetária.
- **128:** falta `transacao_conciliada_id` em contas a pagar.

Baixa:
- GAPS-1.2, 1.3, 2.7, 2.8, 3.2, 3.4, 4.4, 5.4, 6.1, 6.3, 6.5, 7.1, 7.2, 7.3, 7.5, 7.6, 10.4 e o roadmap N-29..36 (enterprise, dependem do dono).
- N-02 / FS-9 observadores (documentado como feito).
- N-14 desconto progressivo e N-15 agendamento de pagamento.
- N-133 desfazer aprovação.
- DB-08 total de item estático.
- DB-12 e DB-07.
- D1-TS-06 / 14 / 17.
- D1-CT-06 / 07 / 13.
- D1-CM-04.
- D1-CO-11.
- D1-CP-17.
- D1-AP-08 SLA e delegação.
- P100-064.
- CAD-67 / 77 / 88.
- AN roundCurrency.
- BKL-IS-FRETE.
- regras-manual: o dono precisa ditar as regras de negócio.

### Fiscal / Receita Federal

| id | título | fontes | evidência | efeito |
|---|---|---|---|---|
| R4 / FS-8 / PLANO50-24 / BLING-5 | NF-e sem emissão real | ESTADO:166 | NovaNFeForm:219 "indisponível" | Notas emitidas fora do sistema |
| SEFAZ-CERT | DF-e e manifestação inertes | ESTADO:182 | empresas_certificados = 0 | Notas de fornecedores não chegam |
| AUD20-S1-CNPJ-ALFA / CAD-12 / 15 | Edges e cache removem letras do CNPJ | AUD20:66 | `replace(/\D/)` em SPED e cnpja | SPED inválido com CNPJ novo (jul/2026) |
| CONF-19 | CBS/IBS de teste somados em 2026 | PLANO_CONF:50 | calcular-tributos:88 | Carga de 2026 inflada |
| Etapa 025 | 14 de 30 faixas do Simples erradas | INDICE et.025 | constraint NOT VALID | Simulação do Simples errada |
| E51 | Catálogos ISS e ST incompletos (28/80/10) | PLANO-60 E51 | contagens em produção | Cálculo fiscal errado |
| CAD-92 | Assinatura da manifestação sem C14N correto | CADASTRO:154 | manifestacao.ts:110 | Rejeição na SEFAZ |
| CONF-51 | Payload do Bling sem cst/cClassTrib | PLANO_CONF:97 | useBlingNFe grep = 0 | Rejeição da NF |

Média:
- **N-08 / S-34:** sem SPED Fiscal ICMS/IPI.
- **N-39 / PR-6:** DCTF e PER/DCOMP aparecem como "Em breve".
- **TR-03..06:** stubs determinísticos.
- **TR-13 / INV-8b:** relatório agendado avança a data mesmo quando falha.
- **S-18:** a DRE ignora erro do banco.
- **§4-9:** a constraint segue NOT VALID.
- **NP07-09:** cache e fixture oficial.
- **CONF-23:** base de cálculo oficial não usada.
- **CONF-81:** o motor não usa o catálogo sincronizado.
- **RISCO-SENADO-CBS:** atualizar a CBS até 15/12.
- **R2-SPRINT2:** motor duplicado entre front e edge.
- **CAD-55 / 58:** sem validação do DV da chave de acesso.
- **RTC-74 / 36:** regime IBS/CBS no Simples.
- **NF-12:** NF-e não vira conta a pagar.
- **F27:** botão Transmitir que sempre falha.
- **PLANO50-17 / 18:** XML sem assinatura nem destinatário; SPED sem homologação.
- **§12.6 aplicarOrdemBeneficios:** função sem uso.
- **CEN-TST-04:** snapshot do motor da Reforma desligado.

Baixa:
- S-02 e S-03 (simulador SEFAZ com Math.random).
- N-18.
- TR-10/11/12/14.
- GAPS-3.5, 4.1, 4.2, 4.3, 10.3.
- §12.6 natureza-operação.
- 209 / Etapa 209.
- CONF-27.
- RTC-6, 7, 27, 29, 30, 31, 32, 34, 39, 46, 49.
- CAD-84 / 87 / 90.
- Etapa 158 e 061 / HANDOFF-061.
- BKL-TOTALIZAR.
- FONTES-1 (Acórdão citado errado).
- PLANO50-16.
- QA-VAL sefaz-xml.
- AN digest-null.

### Banco / RLS / segurança

| id | título | fontes | evidência | efeito |
|---|---|---|---|---|
| RLS-GAP: boletos, conciliações, acordos, execuções, hap_insert | Policies "owner" ignoram empresa (bypass por OR) | RLS_MATRIZ:31-45 | `uid()=user_id` | Usuário grava dados em outra empresa |
| 100-67 | asaas_transfers aceita escrita de qualquer membro | PLANO-100 et.67 | policies sem papel | Transferência por não-admin |
| P100-029 / Etapa 029 | TRUNCATE para authenticated em 283 tabelas | AUD_PxI:1899 | role_table_grants | Apagar tabela inteira |
| S-31 / ADR-003 (b) | Admin global em 9 edges fiscais | ADR-003:3 | DESVIO_HAS_ROLE | Admin vê todas as empresas |
| DB_HEALTH / RLS_MATRIZ | 16 tabelas com empresa_id sem escopo de empresa | AUD_PxI:1785 | pg_policies | Vazamento entre empresas |
| E-005 / EN-E005 | CSP com unsafe-eval e domínios lovable | PLANO_FRONT:88 | vercel.json:40 | XSS rouba sessão |
| E-033 | Login Google via broker da Lovable | PLANO_FRONT:260 | LoginForm:61 | Token passa por terceiro |
| SG-18 / SEC-gitleaks | Rotação dos segredos vazados não registrada | AUD_PxI:1023 | ROTACAO "—" | Acesso a produção |
| REV-A10 | Repositório público | REVISAO:148 | visibility public | Código e histórico expostos |
| A7-executar-relatorios | Relatório sem empresa agrega todas | AUD_PxI:250 | `if (empresaId)` opcional | Vazamento entre empresas |
| Etapa 202 | WhatsApp atribui resposta só pelo telefone | qa/04:2489 | whatsapp-webhook:107 | Cai na empresa errada |
| 016 / MAT-DIV-4 | Dois vocabulários de papel | qa/06:75 | enum de 8 valores | Permissões incoerentes |
| Etapa 006 / 007 / 037 / 043 | Invariantes, isolamento e atomicidade não homologados | PLANO_AUD_FIN:33 | 1 empresa em produção | Isolamento não provado |

Média:
- **EXC-#9 / #15:** atestado DEFINER desatualizado; realtime com 10 tabelas.
- **E-014:** log de exportação engolido.
- **E-063 / 085:** realtime sem filtro de empresa.
- **SG-01 / R2.3 / ADR-003 2ª rodada:** 6 tabelas com has_role sem empresa.
- **BP-05:** saldo Asaas visível a qualquer empresa.
- **BACKEND:** sem rate limit em auth.
- **OU-01:** LGPD anonimiza só profiles.
- **P50-34:** sem teste com 2 empresas.
- **D1-OR-04:** auditoria_financeira sem escritor.
- **REV-F100-065:** anti-replay incompleto.
- **002, 009-013:** predicado de isolamento.
- **017-021:** 42 policies com papel legado.
- **026:** auditoria aceita empresa alheia.
- **005:** cliente cadastrado por quem só lê.
- **043:** 120 análises de crédito órfãs.
- **048 / SECDEF-anon:** enumeração de e-mail.
- **052:** has_role não versionado.
- **Etapas 124, 127, 129, 130, 139, 140, 215:** FKs, idempotência, cron-watch.
- **BKL-ACORDOS / COPILOT:** duas policies em OR; RBAC do copilot ignora papel inativo.
- **RLS-GAP alertas / sessões / concil_parciais / certificados:** password_encrypted legível.
- **MAT-DIV-1 / 2, CEN-UI-03.**
- **SEC-04:** FK de categoria aceita outra empresa.
- **E53:** 3 usuários de teste em produção.
- **R2-MFA:** 0 fatores MFA para admin.
- **FS-2-WEBAUTHN.**
- **CAD-15.**
- **SECDEF:** 104 funções sem revisão.
- **ROTACAO-90d.**
- **Etapa 028:** matriz CRUD de policies.
- **D10 / D11.**
- **HANDOFF-033:** 9 famílias de funções sobrecarregadas.
- **ADR-003 (a):** papéis por empresa.
- **HANDOFF-028.**
- **MATRIZ_AUTH_EDGE:** desatualizada.
- **webhook-simulator em produção.**

Baixa:
- WEBAUTHN (desligado).
- A-036.
- PEND-3 (zod v3).
- GAPS-9.3, 9.4, 9.7, 12.6.
- E-015, E-041, E-128.
- N-004.
- §4-10.
- S-46.
- SG-20.
- D4b sso-initiate.
- D1-CT-10.
- F21.
- Etapa 012 / 034.
- 018, 022, 037, 045, 046, 055.
- AN-métrica.
- Etapas 126, 131, 134.
- BKL-ASAAS-NOTNULL, BKL-ANOMALIAS, BKL-LOGIN-RETENÇÃO, BKL-FK-AUTH.
- RLS-GAP logs_retro.
- 100-9 tmp_probe_045, 100-13 exec_sql, 100-76 vault, SEC-02.
- INV-BUCKETS, CAD-63, CAD-5.
- RTC-87 / 88.
- RLS admin_global, DB_HEALTH FK / webhook_nonce.
- Etapas 036, 037/038, 026.
- GRAPHIFY advisors.
- HANDOFF-030 / 031.
- Graphify 047.
- MAT-DIV-3.
- SECDEF-comment.

### Edge Functions / integrações

| id | título | fontes | evidência | efeito |
|---|---|---|---|---|
| INV-4c / Inventário #4 | Webhook Asaas descarta pagamento sem registro local | INVENT:265 | asaas-webhook:107 sem else | Recebimento nunca dá baixa |
| AUD20-S1-IDEMP-ASAAS | criar_cobranca sem idempotência | AUD20:79 | asaas-proxy:363 | Cobrança dupla |
| 063 / 064 / 065 | Bling apaga, usa e revoga token de outra empresa | qa/04:779 | bling-proxy:807,828 | ERP cruzado entre empresas |
| 066 | Token Bitrix sem empresa | qa/04:815 | bitrix24-sync:44 | CRM cruzado |
| 054 | copilot-tributario com IDOR | qa/04:671 | :94 | Expõe CNPJ e regime de outras empresas |
| Etapa 048 | relatorio-diario-anomalias e whatsapp-ai-analyzer sem guard | INDICE et.048 | service_role sem checagem | Anomalias de todas as empresas por e-mail |
| Etapa 005 / 047 | IA sem cota por empresa | INDICE | grep = 0 | Custo de IA explorável |
| CR-11 / D1-CR-11 | Baixa Asaas sem movimentação; data em UTC | AUD_PxI:2760 | asaas-webhook:151 | Caixa não reflete |
| E-168 | Modo legado do anti-replay ligado | PLANO_FRONT:1095 | webhook-auth:18 | Replay de webhook |
| D1-CB-01 / BKL-WHATSAPP | Sem envio real de WhatsApp | AUD_PxE:464 | grep evolution = 0 | Régua não entrega |
| Etapa 084 / 211 | Bling não homologado; alerta do n8n sem empresa | PLANO_AUD_FIN:135 | — | — |

Média:
- **AUTOMACOES-SEM-CRON / FS-14 / C6-019..021:** SLO, preditiva, relatórios e benchmark sem agendamento.
- **205 / 206:** 4 jobs p13 sem nenhuma execução.
- **N-13 / FS-4:** SMS.
- **S-14 / C6-010 / GUIA:** relatórios agendados.
- **S-13 / HANDOFF:** e-mail simulado.
- **GAPS-11.1 / 11.2:** API e webhooks de saída.
- **E-160..165:** contratos.
- **§10-snapshots:** 401.
- **INV-17 / C6-017:** SLO.
- **P50-36 / SG-13 / 220:** sem rate limit na IA.
- **102 / 070 / 068 / 172 / 175 / 179 / 053 / 202 / 208.**
- **181 / 183 / 184 / 185 / 186:** timeouts.
- **188 / 057:** verify_jwt sem justificativa.
- **200.**
- **INTEGRAÇÕES Asaas / Open Finance / Inter.**
- **E19 / E20:** integrações nunca validadas.
- **D1-CO-12 / 13, D1-CR-12.**
- **Etapas 027 / 058 / 086 / 093.**
- **CAD-12 / 25 / 23 / 43 / 79, RTC-45.**
- **HANDOFF-024:** imports de CDN.
- **SECURITY_RULES verify_jwt.**
- **credito-analise fora do deploy.**
- **PENDENCIAS §3:** zod v3.
- **P100-080:** supabase-js.
- **FRONT-08:** anti-replay.
- **BKL-BLING-MULTIEMPRESA.**
- **073 / 076 / 077.**

Baixa:
- S-24, AUD20 Bitrix kill-switch e remoção.
- Bling, WhatsApp e n8n sem tráfego.
- A-041, S-36.
- P-08, TR-07 / 08, D1-§8 funções órfãs.
- E-176, S-05, AUD20-FLAGS, E-059.
- N-19, N-23, REV-045.
- C6-002 / 018 / 006, C8-011, IN-08.
- P100-083, P50-39, CONTR-13, HANDOFF copilot, TEC-.pfx.
- D1-CO-14, D1-CB-07, D1-TR-07 / 13 / 14, D1-IA-03, D1-§5.4.
- REV-F100, P50-9, 074, 187, 201.
- CONF-81-MUN.
- CAD-3, 14, 24, 27, 29, 31, 41, 46, 48, 49, 51, 53, 57, 60, 61, 73, 75, 95.
- RTC-44, 50, 51, 52, 76, 77, 79, 85.
- Etapa 004 / 043, 003 / 042, PR-6 WebPush.
- R2-SPRINT2 resiliência, ERROS envelope, FRONT-01 / 82, R2.2 SSO, VALID-G3, SEC-06.
- PLANO50-14 cron, ADR-002, GUIA-Bitrix, SG-10 / 11.

### Front-end / UX

Alta:
- **D1-CR-02** (já na lista de implementadas errado).
- **Etapa 042:** o TransferenciaDialog da Tesouraria não valida saldo.
- **149-151:** não há tela para quitar ou cancelar acordo.
- **060:** a auditoria de anomalias é engolida.
- **INV-1a.**
- **BLING-5:** a NF-e não tem chamador.

Média:
- **A-029 / N-10 / D1-CB-09:** portal do cliente sem página pública.
- **RTE-mock.**
- **N-011:** sem Voltar no desktop.
- **N-067:** contraste da barra inferior.
- **N-076:** 319 toasts fora do notify.
- **N-131:** retomada de importação de XML.
- **N-138:** onboarding por papel.
- **N-149:** confirmações sem valor e empresa.
- **N-181:** busca de registros.
- **N-194:** página offline.
- **N-198:** central de downloads.
- **E-080 / 084 / 097 / 102 / 108 / 119 / 126 / 132.**
- **AUD20 camada de dados:** só 14 `.range`.
- **TS-04 / 07, D1-TS-04 / 10 / 11, D1-AP-05, D1-AD-02 / 03.**
- **147 / 161 / 162 / 164 / 165 / 170, Etapa 192.**
- **ACH-UI-03 / HK-09:** erro aparece como "vazio".
- **E-063.**
- **CSP-1.**
- **CAD-19:** CNPJ da empresa sem validação de DV.
- **CAD-36 / 37:** buscar CNPJ nos formulários.
- **Etapa 009.**
- **Etapa 196 / 197:** status verde durante queda.
- **HANDOFF benchmark.**

Baixa (≈80):
- RELAT-nomenclatura, menu fiscal, E-021, EXC-#4.
- GAPS-4.5, 8.1-8.3, 10.1, 10.5, 11.4, 11.5.
- E-036..039, 057, 058, 061, 062, 064, 074..079, 082, 083, 086, 087, 089, 099, 103..107, 113, 114, 122..125, 129, 130, 133, 134, 142..146, 149, 150.
- HANDOFF-10, RELATÓRIO-7 / 6.1.
- N-016, 025..027, 029, 031..034, 039..047, 050, 055, 061, 062, 068, 071, 073, 074, 077..081, 084, 085, 092, 100, 101, 103, 105, 108, 109, 111, 114, 115, 117, 135, 139..144, 146, 147, 152, 153, 155..158, 160, 179, 180, 183, 184, 189, 190, 192, 193, 195..197, 199, 16, 01, 05, 27.
- C6-028, OU-04..08, FE-01, S-48, S-33, S-49, S-50, N-57, §5 órfãos, useGlobalFilterSync, A3, CO-10, TS-15 / 16, CM-05, C6-025, P100-060, CONTR-59.
- Frente5, NP01-03, D1-CP-16 / 23, D1-TS-07 / 15 / 16, D1-CO-07 / 08, D1-CM-05, D1-DB-03..08, D1-AD-01 / 04 / 05, D1-IN-12, D1-OU-03..08.
- REV-F100-051, P50-23, N8N-6, Etapa 090, 023, 136, 137, 148, 160, 163, 166..168, 171, 190, 193..195, 198, 199, 203, 207, useViews.
- BKL-PIX-RESERVAS, BKL-TELA.
- CONF-84, CAD-30, 33..35, 38..40, 42, 52, 54, 62, 69..72, 85, 89.
- RTC-57, 59..65, 68, 89.
- PR-6 SMS, PR-6 Dashboard, CSP-2..4, CSP-doc, INTER-5.
- Etapa 052, 060, 081, FRONT-41..60, MODULARIZATION, recharts 2→3.

### CI / infraestrutura / deploy

Alta:
- **CI-MAIN-VERMELHO.**
- **E-028 / SEC-backup / DR-storage:** backup, PITR e restore nunca confirmados; Storage sem cópia.
- **P50-37 e LEDGER-DRIFT:** migrations em produção sem arquivo.
- **SEC-secrets / 083:** segredos fora do environment protegido.
- **F24:** os gates de banco não bloqueiam.
- **SINCRONIA-3:** repositório público.
- **E-030 RBAC / 088:** o teste de RBAC negativo nunca roda.

Média:
- **E-026 / 176:** gate inconclusivo sem segredo.
- **REV-076 / EN-E180:** lint:strict fora do CI.
- **STAGING / 100-6 / WF-83 / Lote J.**
- **N-49:** sem monitor de uptime nem post-mortem.
- **AUD20 aviso de CI.**
- **N-53 / P50-35 / 080 / 082:** strict=false; guard cego.
- **WF-18..20:** Production sem proteção.
- **107 / 108.**
- **105 / 087.**
- **038:** gates em modo diagnóstico.
- **014, 042, 044, 051, 111, 146, 214, 216, 217, 059, 142, 154.**
- **BKL-GATE-SERVICEROLE.**
- **replay no CI, E46.**
- **WF-37 / 85 / 90.**
- **Etapas 099 / 097.**
- **D1-SG-19.**
- **D1-OB:** frontend_error_logs com 1 linha.
- **HEALTHCHECK staging.**
- **Etapa 049 / 073:** 52 de 116 edges com teste.
- **R1-TOP5 / CSP.**
- **Etapa 078:** E2E com um único usuário.

Baixa:
- AUD20 CI <15 min (hoje 55-88 min).
- DEPS-MORTAS (ogl, next-themes, mapbox, dnd-kit…).
- A-031, GRAPHIFY, E-187, BUNDLE-BUDGET, E-088, E-090, E-189, E-148, E-016, E-177.
- D1-CI-16 / 11, WF-100, N-059, N-175, E-186, db:seed, SELECT 1, custo de monitoramento.
- GAPS-12.5 / 12.3 / 9.6, PEND deploy aguardando desde 02/12.
- 081, 156, 218, 219, 035, 047, 024, 030.
- WF-24 / 29 / 30 / 42 / 51 / 55 / 39 / 14 / 22 / 32, REV-G50.
- CI-README, GHCI agregador, CAD-74 / 82, RTC-81 / 86 / 98, 100-7, E21.
- CI-prod-migrate 44%, Etapa 074 / 076 / 080, R1-TOP9, R2-DIM13 / 9, REAUD-37, PLANO50-41.
- ANALISE-PRS Sentry, HANDOFF-084, Graphify 040 / 044 / 045, AUTOMAÇÃO_LOCAL.

### Dados / migrações

Alta:
- **LEDGER-DRIFT** (lista de implementadas errado).
- **036:** num replay do banco voltam as policies de tabelas fiscais.
- **109 / 110:** empresa_id nulo permitido no dinheiro e no razão.
- **124:** sinônimos de status.
- **132 / E52:** o lote de seed é todo o "financeiro" de produção.
- **NF-13 e §5.6** (lista de implementadas errado).

Média:
- **AUD20 alertas:** 5.277 + 2.659 acumulados.
- **P-09:** crons fora de migration.
- **S-43 drift / Etapa 015:** ≈255 colunas só em produção.
- **PLANO-MIGRAÇÃO.**
- **112 / 113, 127, 129, 139, 072, 075, N-151.**
- **Etapa 002:** sem base de homologação.
- **Etapa 094.**
- **E45 / REMOTE_ONLY.**
- **Etapa 011 / 019:** origem nunca comparada.
- **INTER-2.**
- **Etapa 020 / D1 / D2:** origem Lovable sem decisão.
- **HANDOFF-040:** 7 crons não versionados.
- **QA-VAL-4:** 12,75% de rollback não investigado.
- **152:** 4 migrations só em produção.
- **CONF-55:** fluxo de crédito real nunca exercitado.
- **RTC-13 / 16.**
- **133.**

Baixa:
- 032, P50-17, N-154, N-159, P-10, CT-10, D1-DB-09, extratos_importacoes.
- partições órfãs, 001-003, 134, 104, 114, 126, 131, 138, 140, 144, 145, 037, AN-FKs, Etapa 144.
- CAD-28 / 45 / 68 / 81.
- RTC-8, 9, 11, 14, 17..21, 25, 92.
- PR-6 extratos, particionamento, PR-1.3, E39, DRIFT-grupo3, REPLAY-estratégia, 100-26, E54, EXEC-29-10, Etapa 017.

### Testes / qualidade

Alta:
- **AUD20-S1-TESTES-ISOL:** as sondas de isolamento entre empresas não rodam no CI.
- **P50-41:** sem teste 403 para empresa alheia.
- **088:** RBAC negativo pulado.
- **090 / 092:** useAsaas e Pix sem teste.
- **Etapa 039.**

Média:
- **E-060:** 73 `as never`.
- **E-179 / 091:** a cobertura não mede arquivos sem teste.
- **E-028:** fuso só nos E2E.
- **E-182:** E2E roda contra servidor de desenvolvimento.
- **E-181:** páginas críticas sem teste.
- **AUD20-CATCH:** QR do Pix e linha digitável engolidos.
- **AUD20-E2E-QUARENTENA:** 19 specs não bloqueiam.
- **N-54 / P50-42:** 12 edges de dinheiro sem teste.
- **D1-CB-10.**
- **Etapa 092:** 29 asserções condicionais.
- **177.**
- **R2-strict.**
- **REV-M100.**
- **008.**
- **BKL-ASAAS-TESTES.**
- **169.**
- **CEN-TST-07:** teste bate em produção.
- **CONF-96.**
- **CC-TESTES-EDGE:** 65 edges sem teste.
- **QA-VAL export-contábil.**
- **REAUD-42.**
- **HANDOFF-078.**
- **Etapa 001 / 089 / 100.**

Baixa:
- RELAT next-themes, E-030 TODOs, P50-28, EXC-#1 / #5, AUD20-CARGA, E-185, E-065, E-109, N-118, N-048, N-148, N-169.
- E-137, E-151, AUD20-LINT, P100-068, AUD20-TESTES-TYPECHECK, P100-049, F100, rfb-watch, 99 arquivos >400 linhas, P50-49 grafo.
- REV-100, sondas cenários / navegação / consolidar, Etapa 096, 086, 089, 178, 221, ACH-TST-04, 138, 219.
- CONF-42, CAD-96 / 97, RTC-90 / 94, PR-10, RLS-MATRIZ-E2E, Etapa 001 / 018, QA-VAL drilldown, PLANO50-29 / 30, FRONT-74, TESTING cobertura, Lighthouse, HANDOFF-065, REAUD-39..44.

### Outros (documentação e governança)

Média:
- **ESTADO-§8-2:** FUNCIONALIDADES diz que emite NF-e.
- **N-48:** regras de negócio nunca escritas.
- **execucao-cline:** decisões D1-D12.
- **Etapa 083 / 085:** SLO nunca calculado.
- **HANDOFF-010.**

Baixa:
- README / AI_RULES (React 18, @ts-nocheck), P50-48, GAPS-3.1 / 3.3 / 3.6 / 4.6 / 5.1-5.5 / 6.2 / 9.5 / 11.3 / 11.6 / 12.1, E-116, E-152, E-190, VELA-EXEC-MOVE, N-150, N-172..174.
- AUD20-S2-DOCS (Node 18/20/22 divergente), AUD20-OPS, N-06, N-07, N-20 / 21, S-30, N-51 (Dockerfile, Workbox, seed), N-52.
- §5-deps, P50-50 (AGENTS.md meta 2689 / graph.json), HANDOFF §14, P100-089, CONTR-73 ("Freight Quest"), SECURITY PGP "[link]", graphify-out rastreado, D1-TESTING, 159, AN-E128 / E015, 221, CAD-1 / 2 / 6 / 32 / 93 / 98 / 100, RTC-1 / 3 / 10 / 80 / 96 / 97.
- E48 runbook de migração, SEC-contato, INCIDENTES postmortems, Etapa 086 contagens, Etapa 008 / 069, docs de arquitetura, PLANO50-50, Graphify 022-025 / 035 / 048 / 050.

## Incertos (≈140)

Faltou acesso para verificar (credencial, painel ou staging):
- **Secrets das edges:** P-02, LOVABLE e C7-027..034, CONTADOR_INVITE_SECRET (174), E17.
- **Configurações externas:** HIBP, AUD20-AUTH / SEG (relatório privado do dono), domínio Vercel, rotação de segredos (SEC-gitleaks, compare-schemas), uptime externo, inventário de segredos, Lovable (E60 / 100-29), backup E01, worker MCP E22, preview branches, cota do Copilot, P50-06, 100-5, MCP "Visão V2".

Não reconferidos item a item:
- Homologações com contador ou dados reais: Etapas 011, 014, 019..023, 025, 028, 038, 040, 041, 066..069, 071, 073..078, 080, 081, 085, 087, D1-SP-03 / 04.
- Planos agregados: NP04-06, REV-matriz-100, REV-M100-nv, C50, D1-§11-GAPS, D1-CI-02..09, WF-60.., F100.
- Itens soltos: D1-CT-08 / 09, D1-IA-05, AUD20-VALID-SERVIDOR, Etapa 063 / 066 / 070, PLANO50-13, PR-9.4, DB-05 / 09 / 13, J5 / J6, 130, BKL-MOV, BKL-DEFICIT, E55, HANDOFF-069 / 001, MAPA-57, Etapa 002 / 051 / 053, E-111 / 122, RTC-2 / 37 / 38 / 66 / 67 / 69 / 70 / 71 / 93 / 99, CAD-16 / 78, S-32, GAPS-8.4 / 8.5 / 8.6, E-173, D1-BP-06, Etapa 054 / 056 / 065 / 010 / 033 / 036, COV-006..010, inventário 17/11, P50-47, AUD20-ORFAOS / IAC, HANDOFF-4.6 / 4.7, MAPA #5, RELAT-TabsContent, RIE menu, FRONT-16 / 60 / 61, HANDOFF-063 / 082, PLANO50-42, VAL-GW, Etapa 077 / 088, REV-017, NP12, SEMUI-resumos.

## Documentos desatualizados

**Declaram pendente algo que já foi feito** (principais casos):
- **05-PROGRESSO.md** marca como abertas ou "em PR" as etapas 007, 025, 027, 031, 033, 041, 046, 049, 050, 062 e 155 (secrets órfãos apagados), já feitas. A 204 está corrigida em produção, mas sem migration.
- **PLANO_FRONTEND_190** e **PLANO_UX_200** dizem "nada aplicado". Na prática ≈94 das 200 etapas N- e ≈100 das 190 etapas E- estão concluídas, por exemplo N-001..024, E-001..004 e E-066.
- **ESTADO_ATUAL.md** (16/08) dá como ausentes 33 tabelas, 15 RPCs, 3 views e pg_net. Todos existem hoje (40-44 crons ativos).
- **AUDITORIA_PxI 20/11 e STATUS 17/11:**
  - P-04 (cron da régua);
  - BP-01 (boleto "gerado", já é "pendente");
  - CT-02 (D/C);
  - F06, F07, F09, F10, F12;
  - E-035 (fornecedores com empresa_acessivel);
  - FITID / D1-CP-19 (timeline já existe);
  - D1-CR-09;
  - REV-A01;
  - 23 de 39 colunas inexistentes (já corrigidas).
- **PLANO_AUD_FIN 100:** nenhuma etapa marcada, embora 004, 005, 018, 026, 029, 032, 035 e 044..051 estejam feitas.
- **QA_VALIDATION:** pede atualizar o jspdf, mas o lock já está em 4.2.1 sem alerta.
- **REAUDITORIA:** REAUD-19 / 28 / 41 já estão cobertos.
- **D1:** `/design-system-debug` e `/theme-diagnostics` (AD-06, DB-10) já só existem em modo DEV.

**Declaram feito algo errado ou inexistente:**
- **FUNCIONALIDADES_SISTEMA.md:**
  - NF-e ✅;
  - assinatura digital ✅;
  - Open Finance ✅;
  - observadores de aprovação ✅;
  - "RLS restrito em 273 tabelas" (há TRUNCATE em 283);
  - edges inexistentes;
  - React 18 / Vite 5.
- **PLANO_CONFORMIDADE:** etapas 18, 22 e 92 marcadas ✅ e implementadas errado.
- **CHANGELOG:** health como "liveness mínimo"; tsconfig.strict, Workbox e Dockerfile inexistentes.
- **PENDENCIAS e RELATORIO_CI:** "CI verde" / "MISSÃO CONCLUÍDA", mas a main está vermelha.
- **03-ACHADOS:3320:** diz que a régua "não é mais stub", mas ainda é.
- **SECURITY_DEFINER_ATTESTATION:** "1 função anon / 72 auditadas"; o real é 3 e 176.
- **PLANO_EXCELÊNCIA:** "zero any / zero TODO", realtime "minimalista" e cobertura de 85%. O real: sobram 1 `any` e 2 TODOs, há 10 tabelas no realtime e o gate de cobertura é 66%.
- **Guias de análise preditiva e conciliação:** prometem ML e Levenshtein que não existem.
- **D1-§6.4:** diz "mapbox, next-themes e ogl removidos", mas seguem no package.json.
- **ADR-0001, HOTFIX.md, openapi.yaml e N8N_WORKFLOWS:** descrevem regras e contratos diferentes do código (ver itens 68-72 da tabela de implementadas errado).
- **AGENTS.md:** meta de 2689 testes, graph.json e auto-sync N8N.
- **COMPONENTS.md e INVENTARIO_FUNCIONALIDADES:** documentam componentes que não existem.

**Origem dos dados:** banco consultado só com SELECT pelo MCP SUPABASE - PROMO FINANCE V2; GitHub só leitura. Nenhum arquivo do repositório foi alterado.

**Para a memória** (a sessão principal decide se salva):
- Produção em 05/12/2026: 1 empresa, 20 contas a pagar e 20 a receber (todas do seed de 28/07/2026), 5 usuários com 0 fatores MFA, bling_tokens = 0, asaas_payments = 0.
- O ledger de migrations tem 4 versões que não estão na main: 20261205180000 e 20261208090000/091000/092000.
- O MCP de produção funciona em modo leitura e recusa query que termina em ";".

Fonte: consultas dos verificadores nesta execução; não vieram de memória salva.
---

## Fechamento de 2026-12-12 — os 73 itens e o resgate das PRs fechadas

Esta seção registra o que foi **corrigido**, o que era **falso positivo** e a prova de que
nenhuma PR fechada sem merge perdeu trabalho. Sem isso, o próximo agente refaz o mesmo
diagnóstico.

### Itens corrigidos por PR (código ou documentação)

| Item | PR | O que mudou |
| --- | --- | --- |
| 12, 13 | #932 | guias de análise preditiva e conciliação alinhados ao código |
| 15 | #935 | checks de DARF/SPED consultam as tabelas reais |
| 16 | #936 | cron de seeds fiscais chama a recarga de verdade |
| 17 | #928 | residuais de ICMS/ISS/PIS/COFINS sobre a alíquota antiga |
| 18 | #934 | DRE usa o tributo apurado e declara o que não calcula |
| 19 | #930 | fonte única `REF_CBS_2027` (11,2% → 11,3%) |
| 20 | #933 | previsão de carga usa histórico real |
| 28 | #937 | score histórico grava em colunas existentes |
| 29 | #938 | mapeamento de extrato em coluna existente |
| 32 | #941 | realtime testado de verdade, probe público sem `service_role` |
| 33 | #940 | Web Push aes128gcm com VAPID válido |
| 34 | #950 | "15 tools" do EXPERT → 15 ações textuais `[ACTION]` |
| 36 | #939 | `create_task` valida `activity_id` e `deal_id` |
| 39 | #943 | `LOVABLE_API_KEY` ausente devolve 503 nomeando o segredo |
| 40 | #942 | página pública sem SLA nem relatório fabricados |
| 43 | #931 | KPIs do hub com fonte real |
| 46 | #929 | fonte dos valores de mercado declarada na tela |
| 54 | #947 | tamanho Médio deixa de ser idêntico ao Pequeno |
| 57 | #948 | inventário real do `sw.js`; Workbox inexistente sai da doc |
| 60, 61, 63 | #945 | `lint:strict`, suíte Vitest uma vez só, linter sem `master`/`develop` |
| 66 | #946 | matriz de conformidade regenerada (118 → 123 funções) |
| 68, 69, 70 | #944 | contrato real do `create_n8n` e dos headers |
| 62 | #949 | job de integração Deno deixa de rodar com `--no-check` |
| 24 | #953 | attestation de `anon` lista as 2 funções reais (era "apenas 1") |
| 47 | #952 | "Salvar layout" do extrato grava em `configuracoes_conciliacao.mapeamento_extrato` |
| 30 | #954 | badge do WhatsApp proativo deixa de dizer "Enviado" (nada é enviado) |
| 44 | #954 | card de Backup declara que não há rotina automática implementada |

### Itens provados falso positivo ou já corrigidos (não refazer)

- **50** `ContasBancarias.tsx:339` já chama `importarExtratoParaBanco` (toast de erro em `:350`).
- **51** `useAnomaliasDetectadas.ts:329` já usa `Promise.allSettled` com uma linha por anomalia.
- **55** `PixHub.tsx:36` é `<Link to="/conciliacao">` e a rota existe em `financeiroRoutes.tsx:55`.
- **56** `BlurText.tsx:52` já usa `usePrefersReducedMotion()`.
- **58** desatualizado: a `main` está verde (run `48933061520`, 6/6 jobs `success`).
- **64** falso positivo: todo uso de `PROD_DB_URL` no `ci.yml` está em job com `environment` protegido.
- **67** falso positivo: `docs/TESTING.md` só descreve Vitest e Playwright em `e2e/`.
- **71** já correto: o ADR-0001 descreve a prática atual (SRC define schema).
- **72** já corrigido: `HOTFIX.md:17` usa `$HOME/projetos/_worktrees/`.
- **73** falso positivo: os edges existem com sufixo (`gerar-sped-ecd` etc.).
- **27, 59, 65** dependem de query no ledger/índices de **produção** — NÃO VERIFICADO daqui.

### Lacuna fechada em 2026-12-15 — os 24 itens que a tabela acima não citava

A primeira versão desta seção citava 49 dos 73 itens. Os 24 restantes
(`1, 7, 8, 9, 10, 14, 21, 22, 23, 24, 25, 26, 30, 35, 37, 38, 41, 42, 44, 45, 47, 48, 49, 53`)
foram triados um a um com leitura do código na `main`. Veredito e evidência:

| Item | Veredito | Evidência |
| --- | --- | --- |
| 1 | Já corrigido | `supabase/functions/processar-fila-cobrancas/index.ts:34` chama `supabase.rpc('processar_fila_cobrancas', …)`; o comentário em `:30` documenta que a RPC reivindica a fila de forma atômica |
| 7 | Já corrigido | `supabase/migrations/20260518190420_53bef609-dce0-4196-ad25-311e3df47320.sql:102` — a view soma contas a pagar/receber reais; os literais 2500/1200/1300 não existem mais |
| 8 | Já corrigido | `supabase/migrations/20261214110100_regras_duplicidade_motor_e_resolucao.sql:49` cria `avaliar_regras_duplicidade_pagar(contas_pagar)`; espelho em `src/lib/duplicidade/regras.ts:180`; UI em `RegrasBloqueioDuplicidadePanel.tsx:42` |
| 9 | Já corrigido | `src/lib/barcode-parser.ts:302` trata 48 dígitos (convênio/concessionária) com módulo 11 próprio (`:91`, `:118`); `:376` valida 44/47/48 |
| 10 | Por desenho, não é bug | `src/hooks/AuthProvider.tsx:32` — `contador` é alias **legado** de `RawAppRole` mapeado para o `AppRole` `financeiro`; o valor original continua em `user_roles.role`, a normalização só decide permissão |
| 14 | Já corrigido; o arquivo citado é órfão | A rota (`src/routes/tributarioPages.ts:53`) usa `src/pages/tributario/ObrigacoesAcessorias.tsx`, que persiste entregas (`useEntregasObrigacoes`), calcula multa (`calcularMultaAtraso`) e tem CSV funcional (`:289 onClick={baixarCsv}`). O `src/components/reforma-tributaria/ObrigacoesAcessorias.tsx` não é importado por ninguém e está superado |
| 21 | Já corrigido | `src/hooks/useAuthValidation.ts:117` `r2top5_limpa_tentativas` e `:127` `r2top5_registra_tentativa_falha` (SECURITY DEFINER, sem insert sujeito a policy); `src/pages/Auth.hooks.ts:212` lê `is_user_locked` |
| 22 | **Regra 8** — DDL pendente | `20261126120000_produto_cclasstrib_padrao.sql:14-20` declara single-tenant por conexão Bling, mas `empresa_id` aparece 1719× no schema — vazamento cross-tenant real. Exige migration em PR |
| 23 | **Regra 8** — DDL pendente | 46+ policies "Empresa-based access" em `20260825110000:5078+` sem garantia de `empresa_id` na tabela alvo |
| 24 | Corrigido por #953 | `docs/SECURITY_DEFINER_ATTESTATION.md` dizia "apenas 1 função"; o estado final tem 2 (`resolve_sso_providers_for_domain` e `is_user_locked`) |
| 25, 26 | **Regra 8** — DDL pendente | policies de `super_admin` a revisar por migration |
| 30 | Corrigido por #954 | `WhatsAppProativoPanel.tsx:239` calcula `isSent` a partir de `sentIds` (estado **local**, `:59`), mas `:268-274` mostrava badge "Enviado". O edge grava `status: 'gerado'` (`whatsapp-ia-proativo/index.ts:696`) e só monta link `wa.me` — nada é enviado |
| 35 | Já corrigido | `supabase/functions/bitrix24-sync/index.ts:787` documenta `'pago'` como grafia legada resolvida por `resolverEstagioParaStatus` |
| 37 | Já corrigido | `whatsapp-webhook` correlaciona por `provider_message_id` |
| 38 | Já corrigido | `src/hooks/useBoletos.ts:349` chama `invokeAsaas('cancelar_cobranca')` |
| 41 | Honesto por desenho | `AssinaturaDigital`: botão `disabled` + aviso de que nenhum documento é enviado (sem provedor integrado) |
| 42 | Já corrigido | `RegrasRoteamentoTab.tsx:75` usa as mutations `criar`/`atualizar` |
| 44 | Corrigido por #954 | O badge "Conectado" fixo já foi resolvido por `BitrixConexaoStatus.tsx` (+3 testes). Mas `SistemaTab.tsx:196-207` ainda prometia "Criar backups automaticamente" e `frequenciaBackup` só existe em preferências locais — nenhum motor lê o valor |
| 45 | Corrigido por #926 | ver tabela principal |
| 47 | Corrigido por #952 | ver tabela principal |
| 48 | Já corrigido | `NovaContaDialog.tsx:54` usa `codigoCompe(banco)` e bloqueia quando o código não existe |
| 49 | Já corrigido | `private.contas_pagar_alcada_aprovacao()` + trigger em `2026…:159-169` |
| 53 | Já corrigido | `CronogramaTransicao.tsx:72` usa a fonte única `REF_CBS_2027` |

Os itens **22, 23, 25, 26** continuam abertos por exigirem DDL em produção (regra 8) e
seguem listados para o dono decidir. **27, 59, 65** seguem NÃO VERIFICADOS: dependem de query
no ledger/índices de produção, inalcançável deste ambiente.

### Resgate das 31 PRs fechadas sem merge — nenhuma perda

Método: `refs/pull/<N>/head` de cada PR, `merge-base` com a `main`, e para cada arquivo
alterado foi verificado se cada linha adicionada pela branch existe na `main`.

| PR | Achado |
| --- | --- |
| #770 `receber-venda` | virou `receber-venda-aprovada` na `main` (276 linhas contra 208): mesmo `origem: 'promo_champions'`, mesma escrita em `contas_receber`, mesma idempotência por `referencia_externa`. A migration `20261207100000_sales_outbox_recebimento.sql` é **idêntica byte a byte** à `20261213121000_sales_outbox_recebimento.sql` da `main` — só renomeada |
| #824 `ciSequencia.ts` | 18 linhas; `ROTULO_SEQUENCIA_CI = 'lote-261208'`, importado **só pelo próprio teste**. O comentário do arquivo declara que o valor existe apenas para a mudança ter conteúdo verificável. Artefato de fila de CI, não funcionalidade — não recriado |
| #750, #807, #727 | migration `20261201160000_log_sso_onboarding_event_guarda_email.sql` — **superseded** pela `20261204150000_log_sso_onboarding_event_exige_email_do_chamador.sql`, que está na `main`; a própria branch documenta a supersessão |
| #727 `grepInvert` | a `main` está **mais rigorosa**: removeu toda exclusão por título no gate crítico (etapa 89). A branch reintroduziria uma exclusão |
| #878, #815, #749, #731, #807 | `mensagemDeErro`, `nfOcr.utils.ts`, `criar_acordo_parcelamento` (types `:20239` + hook `:97` + 4 migrations), `clickable.ts`, `17_tenant_empresa_id.sql` — todos presentes na `main` |
| #867, #750, #807, #727, #749, #748, #747, #802 | baselines (`schema-counts.json`, `allowed-secdef-exec.json`, `env.manifest.json`, `grafo-observado.json`) e `docs/qa/05-PROGRESSO.md` — a `main` tem valores **mais novos**; divergir é esperado |
| #852, #844, #774, #795, #796, #800, #801, #736 | zero linhas divergentes |
| #882, #868, #766 | só `ci.yml`/`functions-deploy.yml` evoluíram depois |

Fontes: `git` sobre `refs/pull/*/head` do repositório e leitura do código na `main`. Nenhuma
branch ou PR foi apagada nesta verificação.
