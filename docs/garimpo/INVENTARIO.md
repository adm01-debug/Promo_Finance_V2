# Garimpo — Promo_Finance_V2 (inventário)

Ordem do dono de 30/12/2026. Onda 1. Só leitura do Git; nenhum banco de ensaio subiu (computador em carga 87).

## Números de antes

Medidos em 30/12/2026, antes de qualquer alteração.

| Medida                                       | Antes                                    |
| -------------------------------------------- | ---------------------------------------- |
| Ramos remotos no repositório                 | 3.965                                    |
| Ramos remotos fora da `main`                 | 3.730                                    |
| Entrega (PR) fechada sem juntar              | 452 (de 1.498 fechadas)                  |
| Entrega (PR) aberta                          | 2 (#1520 minha, #1438 alheia)            |
| Tabelas em produção                          | 366                                      |
| Funções em produção (`public`+`private`)     | 529                                      |
| Migrations registradas em produção           | 1.313 (última aplicada `20261230030000`) |
| Migrations na `main` ainda **não** aplicadas | 9                                        |
| `evento_destinos` assinando `nf.autorizada`  | 0                                        |
| `outbox` em produção                         | 0                                        |

## Contagem por fonte

| Fonte        | Varridos                                    | Itens                                                                              |
| ------------ | ------------------------------------------- | ---------------------------------------------------------------------------------- | --- |
| F1 Entregas  | 1.498 fechadas + 2 abertas                  | 452 fechadas sem juntar (todas recuperadas)                                        |
| F2 Git       | 3.965 ramos remotos + 26 ramos locais       | 100 ramos de trabalho vivo (57 `copilot/`, 43 `claude/`), 25 `arq/`, 28 `resgate/` |
| F3 Apagado   | histórico inteiro (`--diff-filter=D`)       | 19 commits com deleção desde 1º/11, 5 de limpeza, todos com substituto             |
| F4 Desligado | todos os `.ts`/`.tsx` de `src/`             | **1 arquivo órfão real** (`useSimulacaoRegimes.spec.tsx`, é teste); **2 funcionalidades desligadas** = G010 e G011 |
| F5 Banco     | produção (só leitura)                       | 517 funções em `public`/`private`, **0 fora do repositório**; 50 no repositório e ausentes (49 legado, 1 = G009); 102 "nomes" no repositório que não são função |
| F6 Planejado | `PASSAGEM-COPILOT/dinheiro.md` (lido inteiro) | **17 entradas** com trabalho de 29/12; **4 ramos existiam só no disco** (resgatados hoje); 9 PRONTAS esperando a vez; **1 ramo privado não provado** (190425); 2 itens medidos e declarados NÃO INICIADOS (E272/E378) |

## Método (por que é exaustivo)

Os 3.965 ramos remotos são, em maioria, espelhos (`pr*/`, `origin-arquivo/`, `prhead/`, `prx/`, `prcache/`) — o mesmo trabalho copiado várias vezes. O que conta é a **entrega**: as 1.498 PRs fechadas são a lista de tudo que um agente tentou entregar.

Das 452 fechadas sem juntar:

- **89** tinham o ramo ainda vivo no remoto.
- **363** tinham o ramo apagado — **todas as 363 recuperadas** por `git fetch origin refs/pull/<N>/head`, sem perda (0 sem cabeça).

Comparação feita por **conteúdo**, não por título: para cada PR, peguei o diff contra a `main`, arquivo por arquivo, e comparei o blob do arquivo na PR com o blob na `main` (`git diff <ref>:<path> origin/main:<path>`).

## F1 — entregas fechadas sem juntar (452 de 1.498)

Cada PR fechada sem juntar foi comparada **arquivo por arquivo** contra a `main`. **M** = arquivos vivos que ela altera; **N** = arquivos novos que ela traz. Todas as 451 com referência viva foram recuperadas por `refs/pull/N/head`; a de número 452 é a #1520, minha, aberta.

**Veredito A** = o conteúdo já está na `main`, nada se perde. **C** = mudança pequena, conferir. **D** = volume grande.

### Já incorporadas à main — nada se perde (7)

| PR    | M   | N   | Assunto                                                                          | Veredito |
| ----- | --- | --- | -------------------------------------------------------------------------------- | -------- |
| #1190 | 0 | 0 | fix(contabil): contabilizar-evento nao duplica lancamento quando a chamada se re | **A** | conteudo conferido na main, arquivo por arquivo |
| #1188 | 0 | 0 | fix(auditoria): trilha de auditoria deixa de ser exportavel (FIN-07) | **A** | conteudo conferido na main, arquivo por arquivo |
| #1157 | 0 | 0 | fix(contabil): contabilizar-evento nao duplica lancamento quando a idempotencia | **A** | conteudo conferido na main, arquivo por arquivo |
| #1135 | 0 | 0 | _fix(auditoria):_ trilha deixa de ser exportavel (FIN-07) | **A** | conteudo conferido na main, arquivo por arquivo |
| #1021 | 0 | 0 | chore: remove 10 arquivos órfãos confirmados (B/C) | **A** | conteudo conferido na main, arquivo por arquivo |
| #963 | 0 | 0 | infra(db,ci): integra as 10 PRs de DDL e workflow paradas pela regra 8 | **A** | conteudo conferido na main, arquivo por arquivo |
| #852 | 0 | 0 | Resgate: integra 4 PRs travadas por branch desatualizada (#847, #848, #849, #850 | **A** | conteudo conferido na main, arquivo por arquivo |

### Mudança pequena (384)
**C = trabalho real que falta.** Não são 384 decisões: são **10 assuntos**. Atualização de biblioteca, por exemplo, é um item só — entra um lote, ou fica de fora inteiro. O veredito continua **C** em cada linha; o que falta é a escolha do dono por grupo, e a coluna *Por que* de cada linha diz a que grupo ela pertence.

| Assunto | PRs | Arquivos (M) |
|---|---|---|
| Seguranca e isolamento | 66 | 211 |
| Financeiro | 56 | 152 |
| Atualizacao de biblioteca | 78 | 151 |
| Fiscal e tributario | 38 | 148 |
| Tarefas e integracoes | 25 | 88 |
| CI e gates | 32 | 68 |
| Front e UX | 18 | 58 |
| Documentacao | 25 | 51 |
| Banco e permissoes | 36 | 43 |
| Entrega unica | 10 | 12 |


| PR    | M   | N   | Assunto                                                                          | Veredito | Por que (o que fazer) |
| ----- | --- | --- | -------------------------------------------------------------------------------- | -------- | --- |
| #1178 | 5 | 10 | feat(fis35): selo de situacao cadastral no cadastro de cliente e fornecedor | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1062 | 6 | 9 | feat(cadastros): busca de CNPJ preenche o cadastro e mostra a situacao cadastral | **C** | Front e UX: arquivos vivos que a main nao tem |
| #868 | 4 | 11 | fix(observabilidade): destrava typecheck do Deno no painel de observabilidade do | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1397 | 10 | 4 | chore: sincroniza kit promo-tarefas de v0.20.2 para v0.22.0 (formato 422 único e | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1134 | 12 | 2 | _fix(seguranca):_ exportacao auditada, papel no cadastro externo e mcp-query so | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1401 | 10 | 3 | fix: /status exige admin, endereco de suporte real e divergencia de conciliacao | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1269 | 11 | 2 | feat(bitrix24): substitui espelho de perfil do Bitrix24 por persistência nativa | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #69 | 10 | 3 | fix: protege integrações e remove dados simulados | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1515 | 2 | 10 | fix(e266): bloqueio de chave PIX do Singu vale pela chave, não pela ligação do f | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1113 | 10 | 2 | fix(seguranca): exportacao de contas a pagar/receber passa por papel e trilha (F | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1184 | 11 | 0 | fix(seguranca): links sensiveis curtos e convite do contador de uso unico | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1175 | 11 | 0 | fix(seguranca): encurta links sensiveis e fecha reuso do convite do contador | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1130 | 8 | 3 | fix(fin02): mcp-query nao aceita escrita em producao, nem com MCP_ALLOW_WRITE | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1057 | 0 | 11 | docs(auditoria): órfãos de código e o que falta no sistema (14/12) — 213 itens r | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1044 | 11 | 0 | chore(docs): resgata a reconferencia de producao da #1018 | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1018 | 11 | 0 | docs: reconfere os planos antigos contra o codigo e o banco reais | **C** | Documentacao: arquivos vivos que a main nao tem |
| #978 | 8 | 3 | feat(tributario): sugestão de CNPJ usa o RBT12 real das simulações de regime | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #748 | 3 | 8 | ci: gate estatico contra DDL silenciado em migration nova (etapa 146) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1355 | 6 | 4 | feat(telemetria): recupera o funil das tarefas-nucleo (N-151/N-152/N-157) | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1284 | 6 | 4 | feat: funil de tarefas-nucleo com p50/p75 e taxa de conclusao (N-157) | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1283 | 8 | 2 | feat(nav): telemetria própria de navegação nav_page_view e nav_back (N-151/N-152 | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1265 | 7 | 3 | feat(finance): tarefa de elisão no módulo próprio, sem Bitrix24 | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1165 | 6 | 4 | feat(cobranca): portal publico do cliente para as faturas abertas | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1110 | 8 | 2 | fix(seguranca): exportacao de clientes/fornecedores so para admin/financeiro e a | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1080 | 6 | 4 | feat(cobranca): portal publico do cliente com link por token | **C** | Financeiro: arquivos vivos que a main nao tem |
| #747 | 3 | 7 | feat(db): trava anti-duplicata de conta a pagar sem fornecedor cadastrado (etapa | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #732 | 8 | 2 | fix: registrar pagamento e recebimento lança movimentação no caixa (etapa 121) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1296 | 9 | 0 | fix(sefaz): recusa chave de NF-e que nao fecha o digito verificador | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1219 | 5 | 4 | feat(cobranca): portal publico do cliente para as faturas abertas | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1180 | 5 | 4 | feat(cobranca): portal publico do cliente para as faturas abertas | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1160 | 9 | 0 | fix(sefaz): chave de acesso de NF-e passa a exigir digito verificador | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1068 | 9 | 0 | fix(sefaz): chave de acesso de NF-e passa a exigir digito verificador | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #746 | 3 | 6 | feat(ci): gate de drift de índice no caminho financeiro (etapas 142 e 143) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #734 | 6 | 3 | feat(db): remove sinônimos de status em contas_receber (etapa 124) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1473 | 4 | 4 | feat(indicadores-360): publicar a porta de leitura do Finance | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1307 | 6 | 2 | feat(fis35): selo de situacao cadastral na abertura do cadastro (resgate de trab | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1236 | 3 | 5 | fix(ci): replay nao depende mais do repo da Microsoft no runner | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1203 | 8 | 0 | fix(sefaz): chave da NF-e exige digito verificador valido | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1014 | 7 | 1 | fix(arquitetura): regenera snapshot do grafo e substitui a cumulativa #1004 | **C** | Front e UX: arquivos vivos que a main nao tem |
| #753 | 5 | 3 | feat: campos customizados passam a ser preenchidos nos cinco cadastros | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1279 | 4 | 3 | feat(fis35): selo de situação cadastral na abertura do cadastro lendo só o cache | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1263 | 7 | 0 | feat(revisao-anomalia): tarefa da revisao nasce no modulo de tarefas, sem Bitrix | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1176 | 6 | 1 | fix(dados): acao em massa arquiva historico financeiro em vez de apagar | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1162 | 2 | 5 | feat(tributario): catalogo oficial de aliquotas IBS/CBS passa a ser usado e comp | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1154 | 6 | 1 | feat(tributario): regimes especiais entram no comparativo pela ordem de benefici | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1142 | 7 | 0 | feat(seguranca): consolida FIN-01/FIN-02/FIN-03/FIN-04 sobre a main atual | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1079 | 6 | 1 | feat(tributario): regimes especiais entram no comparativo pela ordem de benefici | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1066 | 2 | 5 | feat(tributario): catálogo oficial de alíquotas IBS/CBS passa a ser usado e comp | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #998 | 6 | 1 | fix(edge): rate limit nas edges de IA que faltavam + fecha proxy aberto do whats | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #939 | 3 | 4 | fix(n8n): create_task valida activity_id e deal_id obrigatórios | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #815 | 7 | 0 | chore(db): regenera tipos Supabase a partir de producao | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #803 | 2 | 5 | feat: CRUD de regras de risco (risk_rules) em Configurações | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #232 | 0 | 7 | chore: PLANO_50 steps 12-16, 19, 21 — RLS, índices duplicados, autovacuum, FK in | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1514 | 3 | 3 | fix(extrato): gatilho do extrato deixa de ser chamado por PERFORM | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1512 | 3 | 3 | fix: asaas entra uma vez no caixa (extrato nao quebra) — sucede #1483 e #1503 | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1504 | 3 | 3 | fix: resolve conflito da #1488 com a main (Bitrix24 fase 4) [DDL - exige dono] | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1477 | 2 | 4 | fix(ci): prova de origem e versão do supabase-js em indicadores-360 (#1473) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1400 | 5 | 1 | chore: consolida medicao E004/E005, status do plano 200 e versao canonica do sup | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1393 | 4 | 2 | feat(contrato): envelope único 422 e testes de contrato nos três webhooks HMAC | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1389 | 5 | 1 | fix(conciliacao): decisao e justificativa de divergencia passam a ser gravadas ( | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1347 | 6 | 0 | resgate: style: aplica Prettier nos arquivos alterados por esta PR | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1314 | 3 | 3 | fix(ux04): destrava o type check da fila offline (criadoEm no teste) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1311 | 3 | 3 | feat(ux04): fila offline com IndexedDB e banner de sincronizacao real (resgate) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1245 | 5 | 1 | feat(fis35): situacao cadastral do CNPJ no cadastro (recupera branch orfa) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1242 | 6 | 0 | fix(fin15-16): tela nao apaga log nem dado de negocio em massa | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1218 | 5 | 1 | feat(fis35): selo de situacao cadastral no cadastro de cliente e fornecedor | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1200 | 6 | 0 | fix(fin15-16): log de rate limit nao e apagado pela tela | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1147 | 3 | 3 | feat(offline): fila IndexedDB sincroniza metas ao reconectar (UX-04) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1145 | 6 | 0 | fix(fin15/fin16): tira apagamento de log e exclusao em massa do acesso comum | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1129 | 4 | 2 | fix(fin17): corta redirecionamento e recusa porta/credencial na allowlist do n8n | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1128 | 4 | 2 | fix(fin18): Bitrix24 recebe so identificador, sem CNPJ/URL assinada/parecer | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #802 | 2 | 4 | feat: histórico de operações ICMS/ST/DIFAL (operacoes_icms) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #798 | 2 | 4 | feat: histórico de manifestações SEFAZ vindo de nfe_eventos | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #797 | 4 | 2 | feat: religar fila de retentativas e trilha de auditoria do Asaas | **C** | Documentacao: arquivos vivos que a main nao tem |
| #775 | 3 | 3 | refactor(contas-receber): extrai refs de credito e passo de upload do BaixaAutom | **C** | Financeiro: arquivos vivos que a main nao tem |
| #719 | 4 | 2 | feat(telemetria): Core Web Vitals agregados no banco (etapa 221) | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #714 | 5 | 1 | feat(gate): reprovar policy de escrita sem papel ao lado de policy com papel (et | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #130 | 6 | 0 | chore(deps): bump supabase/setup-cli from 1.7.3 to 3.0.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1483 | 3 | 2 | feat: cobrança recebida entra no caixa e o extrato se liga ao lançamento do Asaa | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1390 | 3 | 2 | fix(seguranca): /status exige admin e botoes de ajuda usam o e-mail real (E011/E | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1361 | 2 | 3 | feat(offline): recupera a fila de sincronizacao offline (UX-04) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1354 | 2 | 3 | feat(ux04): recupera a fila offline de mutacoes (IndexedDB + idempotencia) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1346 | 2 | 3 | resgate: fix(test): remove criadoEm do payload de enfileirarOperacao | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1308 | 3 | 2 | fix(fin17): allowlist de host no n8n-dispatch corta SSRF por redirect | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1297 | 4 | 1 | feat(fis35): cadastro le a situacao cadastral so do cache, sem gastar cota | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1267 | 5 | 0 | feat(fin): create_task do n8n abre tarefa no modulo proprio, sem Bitrix24 | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1220 | 2 | 3 | feat(offline): fila persistente nas metas e banner de sincronizacao | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1198 | 4 | 1 | fix(fin02): mcp-query fica somente leitura | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1182 | 2 | 3 | feat(offline): fila persistente nas metas e banner que sincroniza | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1171 | 2 | 3 | feat(offline): fila persistente nas metas e banner que sincroniza de verdade | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1167 | 2 | 3 | infra(ci): auditoria semanal de branches sem apagar nada (substitui #991 e #1081 | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1153 | 5 | 0 | fix(fiscal): heatmap tributario le a apuracao real (FIS-09) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1144 | 3 | 2 | fix(fin18): Bitrix24 recebe so identificador, sem CNPJ/URL assinada/parecer | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1139 | 5 | 0 | _fix(seguranca):_ download do SPED e PDF tributario vale 10 minutos (FIN-11) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1115 | 5 | 0 | fix(seguranca): link de download do SPED e PDF tributario cai para 10 minutos (F | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1107 | 2 | 3 | feat: fila de sincronização offline real substitui o setTimeout (UX-04) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1096 | 5 | 0 | fix(fiscal): heatmap tributário lê a apuração real em vez de alíquotas fixas | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1081 | 2 | 3 | infra(ci): auditoria semanal de branches (resgate da #991) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #991 | 2 | 3 | infra(ci): auditoria semanal de branches sem apagar nada | **C** | CI e gates: arquivos vivos que a main nao tem |
| #960 | 3 | 2 | fix(status): pagina /status mostra o realtime e o teste conta os sete servicos | **C** | Front e UX: arquivos vivos que a main nao tem |
| #801 | 2 | 3 | feat: logs de disparo n8n (n8n_dispatch_logs) na aba Automações | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #800 | 1 | 4 | feat: trilha de decisões de regime tributário com IA (tax_audit_trail) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #770 | 1 | 4 | feat(contas-receber): recebe venda aprovada do Promo Champions | **C** | Financeiro: arquivos vivos que a main nao tem |
| #756 | 1 | 4 | feat: catálogo de estratégias de elisão na aba Catálogo | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #735 | 3 | 2 | fix(db): resgata o GRANT de INSERT em frontend_error_logs e alinha o baseline ao | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #733 | 3 | 2 | feat: vocabulário canônico de status de título nos leitores (etapa 123) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #724 | 3 | 2 | fix(db): historico_cobranca ganha CHECK de status e webhook nao rebaixa lido (et | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #707 | 3 | 2 | fix(db): versiona a guarda de e-mail de log_sso_onboarding_event (etapa 045) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #246 | 4 | 1 | feat: integração Sentry steps 44-45 (bun.lock corrigido) | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #226 | 3 | 2 | feat: step 10+20 — adiciona colunas boletos no types.ts e SECURITY_RULES.md | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #188 | 5 | 0 | docs(ci): prova final — todos os workflows com conclusion=success | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1517 | 2 | 2 | feat(R-13): pedido formalizado abre o boleto do sinal em Contas a Receber | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1448 | 2 | 2 | fix(sentry): mascara dado pessoal no envio de erro das funções | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1396 | 4 | 0 | fix(edge): alinha as 4 funcoes a versao canonica do supabase-js 2.49.4 | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #1350 | 3 | 1 | resgate: fix(fin02): preserva operacoes de storage e alinha testes ao modo leitu | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1348 | 3 | 1 | resgate: style: aplica Prettier nos arquivos alterados por esta PR | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1216 | 2 | 2 | fix(seguranca): n8n-dispatch so entrega em host autorizado (FIN-17) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1212 | 4 | 0 | fix(seguranca): link do contador vale 7 dias e um unico acesso (FIN-21) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1204 | 3 | 1 | fix(seg): sefaz-manifestar respeita o isolamento entre empresas | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1197 | 3 | 1 | feat(fin23): organizacao desativa em vez de apagar | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1193 | 1 | 3 | fix(metas): painel mostra o realizado real do mes (REL-02) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1183 | 2 | 2 | fix(seguranca): n8n-dispatch so dispara para host da allowlist | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1181 | 4 | 0 | fix(relatorios): botoes dos modelos abrem a tela que gera o relatorio | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1174 | 2 | 2 | fix(seguranca): n8n-dispatch so dispara para host da allowlist | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1170 | 4 | 0 | fix(relatorios): botoes dos modelos abrem a tela que gera o relatorio | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1161 | 3 | 1 | test(seguranca): prova 403 entre empresas nas guardas de asaas-proxy e sefaz-man | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1159 | 2 | 2 | fix(tributario): conciliacao compara o IBS/CBS da nota, nao o ICMS antigo | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1158 | 1 | 3 | fix(pagamento): pedido de pagamento do Supply volta a virar conta (jsonb_typeof | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1150 | 1 | 3 | fix(metas): painel mostra o realizado real do mes (REL-02) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1148 | 3 | 1 | fix(organizacao): desativar em vez de apagar, com vinculos em RESTRICT (FIN-23) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1140 | 2 | 2 | _fix(seguranca):_ n8n-dispatch com allowlist de destino e sem redirect (FIN-17) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1136 | 4 | 0 | _fix(seguranca):_ link do contador vale 7 dias e um unico acesso (FIN-21) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1127 | 4 | 0 | fix(fin15): remove botoes que apagavam log tecnico em massa | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1124 | 3 | 1 | fix(fin23): organizacao e desativada, apagar deixa de cascatear | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1123 | 2 | 2 | feat(fin06): exportação exige permissão explícita e deixa trilha em audit_logs | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1120 | 4 | 0 | fix(seguranca): link do contador expira em 7 dias e vale um único acesso (FIN-21 | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1117 | 2 | 2 | fix(seguranca): allowlist de destino e cadastro só admin no despacho para n8n (F | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1109 | 4 | 0 | fix(seguranca): external-data exige papel e devolve so as colunas da UI (FIN-01) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1106 | 1 | 3 | fix: metas financeiras exibem realizado real do mês (REL-02) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1103 | 1 | 3 | fix(pagamento): pedido de pagamento volta a virar conta (jsonb_typeof sobre text | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1067 | 3 | 1 | test(seguranca): prova 403 entre empresas nas guardas de asaas-proxy e sefaz-man | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1063 | 2 | 2 | fix(tributario): conciliacao compara o IBS/CBS da nota, nao o ICMS antigo | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1048 | 4 | 0 | docs(auditoria): reconferência 2026-12-14 do plano financeiro e métricas do exce | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1024 | 3 | 1 | fix(edge): dispatcher com guarda interna, no formato que o gate exige (resgata # | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #804 | 1 | 3 | feat: card de risco de crédito do cliente (asaas_credit_risk_analysis) | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #799 | 1 | 3 | feat: painel de erros de runtime agrupados por fingerprint (runtime_error_logs) | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #796 | 1 | 3 | feat: lista e CRUD de países bloqueados (geo_blocks) em Segurança | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #795 | 1 | 3 | feat: tendência diária de bloat (bloat_snapshots) no monitor de bloat | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #755 | 1 | 3 | feat: painel de retenção de dados no Centro de Privacidade | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #754 | 1 | 3 | feat: projeção da Reforma Tributária passa a ser salva e recarregada | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #752 | 3 | 1 | fix(ci): devolve os checks obrigatórios ao verde (Gate #26 + Supabase DB Linter) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #739 | 3 | 1 | feat(movimentacoes): link para a origem e remocao das mutations orfas (etapas 13 | **C** | Financeiro: arquivos vivos que a main nao tem |
| #738 | 0 | 4 | feat(db): FKs ausentes, conciliação simétrica, gatilhos duplicados e fluxo de ca | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #731 | 2 | 2 | feat: gate de integridade da chave de tenant (etapa 111) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #723 | 3 | 1 | fix: regua e fila nao registram sucesso para WhatsApp que so gerou link (etapa 1 | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #722 | 3 | 1 | fix: whatsapp-webhook grava status em historico_cobranca e para de entupir o ret | **C** | Financeiro: arquivos vivos que a main nao tem |
| #720 | 3 | 1 | fix: tela de Usuarios nao cai mais com papel legado do enum (etapa 192) | **C** | Front e UX: arquivos vivos que a main nao tem |
| #717 | 3 | 1 | fix(rls): get_retencao_politicas_status exige papel admin (etapa 046) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #716 | 3 | 1 | fix(rls): remove escape empresa_id IS NULL das policies de leitura (043 e 044) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #702 | 4 | 0 | fix(qa-038): liga os gates de integridade 07_exec_grants e 02_rls no CI | **C** | CI e gates: arquivos vivos que a main nao tem |
| #661 | 3 | 1 | fix: clientes sem empresa deixam de ser possíveis e as owner_* saem (etapa 005) | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #264 | 1 | 3 | docs: completa docs/agentes com perímetro GitHub, Vercel e mapa do repo | **C** | Documentacao: arquivos vivos que a main nao tem |
| #256 | 1 | 3 | fix: monitor-health aplica revisão PR #240 (20 review comments) | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #233 | 3 | 1 | feat(observabilidade): steps 44+45 — Sentry source maps e erros de edge function | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #229 | 4 | 0 | fix(step-36): rate limit 30 req/min em analise-preditiva, copilot-global, asaas- | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #112 | 3 | 1 | feat: vincula links de pagamento Asaas à empresa e fecha vazamento cross-tenant | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1490 | 0 | 3 | feat: registro operacional e porta de indicadores no banco [DDL] | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #1446 | 3 | 0 | ci: rascunho não roda o E2E financeiro nem o CodeQL | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1349 | 3 | 0 | resgate: style: aplica Prettier nos arquivos alterados por esta PR | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1313 | 2 | 1 | fix(seg23): prova de isolamento entre empresas no sefaz-manifestar (handler test | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1272 | 3 | 0 | fix(cob-06): pagamento sem titulo local volta a ser registrado (empresa do clien | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1260 | 3 | 0 | feat(fin): analise tributaria sai do Bitrix24 e usa registro proprio + Zapp | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1255 | 3 | 0 | feat(fin): desliga a tela de pedido de compra no Finance (RB-017) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1209 | 3 | 0 | fix(fin01): external-data fica somente leitura | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1208 | 2 | 1 | feat(fin12): acao em massa arquiva em vez de apagar historico | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1191 | 3 | 0 | fix(cobranca): webhook Asaas registra pagamento sem titulo local (COB-06) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1189 | 3 | 0 | fix(fiscal): DRE tributaria avisa erro de leitura em vez de sair zerada (FIS-10) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1177 | 0 | 3 | feat(infra): auditoria semanal de branches diz o que ja esta na main | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1152 | 3 | 0 | fix(fiscal): DRE tributaria avisa erro de leitura em vez de sair zerada (FIS-10) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1151 | 3 | 0 | fix(cobranca): webhook Asaas registra pagamento sem titulo local (COB-06) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1143 | 2 | 1 | fix(fin12): acao em massa arquiva contas, notas e cadastros em vez de apagar | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1137 | 1 | 2 | _fix(seguranca):_ relatorio agendado so vai para e-mail interno (FIN-09) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1125 | 1 | 2 | fix(fin09): relatorio tributario agendado so envia para e-mail interno | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1111 | 2 | 1 | fix(financeiro): acao em massa arquiva contas, notas e cadastros em vez de apaga | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1097 | 3 | 0 | fix(cobranca): webhook Asaas registra pagamento sem título local em vez de desca | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1095 | 3 | 0 | fix: DRE tributária avisa erro de leitura em vez de sair zerada | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #1025 | 2 | 1 | fix(ui): acoes de API com destino real, no formato que o gate exige (resgata #10 | **C** | Front e UX: arquivos vivos que a main nao tem |
| #985 | 3 | 0 | fix(ci): contratos do despachante acompanham o segredo do cron vindo do banco (# | **C** | CI e gates: arquivos vivos que a main nao tem |
| #984 | 3 | 0 | fix(tributario): projeções salvas param de derrubar a tela de Projeção da Reform | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #972 | 3 | 0 | fix(ci): fallback de issue de drift usa a URL do gh issue create | **C** | CI e gates: arquivos vivos que a main nao tem |
| #966 | 1 | 2 | fix(eventos): despachante lê o segredo do cron do banco (elimina 500 sem_segredo | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #938 | 1 | 2 | fix(conciliacao): mapeamento de extrato gravado em coluna existente | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #882 | 2 | 1 | fix(ci): dropdown de deploy estava 12 Edge Functions atras | **C** | CI e gates: arquivos vivos que a main nao tem |
| #774 | 3 | 0 | fix(hooks): conclui os 2 TODOs residuais de src e corrige o status de conclusao | **C** | Front e UX: arquivos vivos que a main nao tem |
| #740 | 2 | 1 | chore(integridade): medidor de drift da migration 20260508200043 (etapa 138) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #726 | 3 | 0 | fix(ci): RBAC negativo volta ao gate E2E e falha em CI sem credencial (etapa 106 | **C** | CI e gates: arquivos vivos que a main nao tem |
| #675 | 3 | 0 | [experimento, não mergear] fix de cache + bump de axe-core, para comparar com a | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #442 | 3 | 0 | fix: aplica findings de review das PRs #240/#248 (n8n-callback, vite.config, DB_ | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #230 | 2 | 1 | chore(step-31): consolidar timingSafeEqual em _shared/string-utils.ts | **C** | CI e gates: arquivos vivos que a main nao tem |
| #64 | 3 | 0 | fix(security): exigirPapel() não respeitava is_active em user_roles | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1505 | 0 | 2 | chore: volta das 3 migrations da #1472 (desfazer pagamento, fornecedor Singu, ca | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1474 | 2 | 0 | feat(tarefas): tela de Tarefas do Finance com o quadro Contas a Pagar | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1469 | 2 | 0 | chore(deps): bump @lovable.dev/cloud-auth-js from 1.1.1 to 1.3.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1452 | 2 | 0 | fix: tira o botão de cancelar transferência até o banco estornar | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #1404 | 1 | 1 | docs(plano): medição E004/E005 e 9 etapas do plano 200 concluídas | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1353 | 2 | 0 | resgate: WIP on copilot/feat-fin20-gerar-modelos-relatorios-261221-2040: b17d1f9 | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1302 | 2 | 0 | fix(ci): gate de policy ignora RESTRICTIVE ao procurar escrita frouxa | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1246 | 1 | 1 | test(seg23): isolamento de empresa no sefaz-manifestar (recupera branch orfa) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1192 | 1 | 1 | fix(seguranca): relatorio de anomalias exige prova de origem (SEG-25) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1173 | 1 | 1 | feat(seguranca): mcp-query somente leitura, inclusive em producao | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1169 | 0 | 2 | fix(db): quorum de aprovacao passa a vir da faixa de valor (substitui #1005) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1156 | 1 | 1 | fix(seguranca): whatsapp-ai-analyzer valida empresa antes do update (SEG-02) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1155 | 1 | 1 | fix(seguranca): relatorio de anomalias exige prova de origem (SEG-25) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1138 | 2 | 0 | _fix(seguranca):_ link do dump LGPD vale 10 minutos (FIN-22) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1132 | 2 | 0 | fix(seguranca): external-data exige papel e devolve so as colunas da UI (FIN-01) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1126 | 2 | 0 | fix(fin16): tira a acao de exclusao em massa do hook generico | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1121 | 1 | 1 | fix(db): auditoria e histórico financeiro deixam de ser apagados por idade | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1108 | 2 | 0 | fix(seguranca): mcp-query somente leitura por padrao e rotas destrutivas bloquea | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1102 | 2 | 0 | fix: contabilizar-evento não duplica lançamento quando a idempotência falha | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1099 | 1 | 1 | fix(seguranca): relatorio-diario-anomalias exige prova de origem e nao aceita de | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1098 | 1 | 1 | fix(seguranca): whatsapp-ai-analyzer valida empresa do registro antes do update | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1078 | 2 | 0 | chore(deps-dev): bump rollup-plugin-visualizer from 7.0.1 to 7.3.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1077 | 2 | 0 | chore(deps-dev): bump vite from 8.3.8 to 8.4.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1076 | 2 | 0 | chore(deps-dev): bump typescript-eslint from 8.72.2 to 8.75.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1075 | 2 | 0 | chore(deps-dev): bump jsdom from 23.2.0 to 31.2.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1074 | 2 | 0 | chore(deps-dev): bump postcss from 8.5.32 to 8.5.34 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1073 | 2 | 0 | chore(deps): bump react-window from 2.5.4 to 2.5.5 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1072 | 2 | 0 | chore(deps): bump i18next from 27.1.1 to 27.2.12 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1071 | 2 | 0 | chore(deps): bump @tanstack/react-query from 5.90.21 to 5.108.7 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1070 | 2 | 0 | chore(deps): bump sonner from 1.7.4 to 2.0.8 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1069 | 2 | 0 | chore(deps): bump the radix-ui group with 25 updates | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1054 | 0 | 2 | docs(auditoria): atualização 2026-12-14 — reconcilia os 3 planos da auditoria de | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1034 | 2 | 0 | feat(menu): sete telas tributarias prontas passam a ter entrada no menu Fiscal | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1028 | 2 | 0 | fix(a11y): rotula campos de cobranca e conciliacao (resgata #1011) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1012 | 2 | 0 | chore(format): Prettier nos 2 arquivos que o gate incremental do CI reprovava | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1011 | 2 | 0 | fix(a11y): 19 rótulos de formulário passam a apontar para o campo real | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1005 | 0 | 2 | fix(db): quorum de aprovacao passa a vir da faixa de valor do pagamento | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #982 | 2 | 0 | fix(tributario): colisão de queryKey derrubava a página de Projeção da Reforma | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #981 | 1 | 1 | fix(conciliacao): botão "Revisar Pendentes" leva à fila de pendências (CO-09) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #980 | 2 | 0 | fix(ci): SUPABASE_DB_URL e TEST_ADMIN_JWT deixam de ser falso [MISSING] no audit | **C** | CI e gates: arquivos vivos que a main nao tem |
| #979 | 2 | 0 | fix(ci): falha em qualquer cofre supabase não vira [MISSING] falso | **C** | CI e gates: arquivos vivos que a main nao tem |
| #945 | 2 | 0 | ci: lint:strict, suíte Vitest uma vez só, linter sem master/develop | **C** | CI e gates: arquivos vivos que a main nao tem |
| #926 | 1 | 1 | fix(integracoes): painel do WhatsApp para de anunciar integracao que nao existe | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #844 | 0 | 2 | feat(compras): conferência pedido × recebimento × nota com as tolerâncias do DD- | **C** | Financeiro: arquivos vivos que a main nao tem |
| #832 | 2 | 0 | chore(deps): Bump recharts from 2.15.4 to 3.11.3 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #831 | 2 | 0 | chore(deps): Bump lucide-react from 1.80.0 to 1.87.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #830 | 2 | 0 | chore(deps-dev): Bump autoprefixer from 10.4.21 to 10.7.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #829 | 2 | 0 | chore(deps-dev): Bump eslint-config-prettier from 10.1.8 to 10.1.9 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #828 | 2 | 0 | chore(deps): Bump react-window from 2.2.7 to 2.5.4 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #827 | 2 | 0 | chore(deps): Bump dompurify from 3.5.0 to 3.5.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #826 | 2 | 0 | chore(deps): Bump framer-motion from 14.14.0 to 15.0.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #824 | 0 | 2 | chore(ci): abre a sequencia de integracao lote-261208 | **C** | CI e gates: arquivos vivos que a main nao tem |
| #758 | 2 | 0 | chore: resolve sucrase 3.35.1 e minimatch 11.0.10 para destravar o bun audit | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #757 | 2 | 0 | fix: criação de acordo de parcelamento em uma única transação | **C** | Financeiro: arquivos vivos que a main nao tem |
| #751 | 0 | 2 | docs: relatório de pendências catalogadas nos docs x estado real (2026-12-05) | **C** | Documentacao: arquivos vivos que a main nao tem |
| #745 | 1 | 1 | feat(db): escritor de bloqueios_duplicidade em BEFORE INSERT (etapa 141) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #742 | 1 | 1 | infra(db): bloqueios_duplicidade declara a policy real e aposenta a inexistente | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #741 | 1 | 1 | feat(db): contas_pagar ganha idempotency_key com unicidade por empresa (etapa 13 | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #725 | 2 | 0 | fix(ci): gate E2E recebe as credenciais de nao-admin e reprova sem elas (etapa 1 | **C** | CI e gates: arquivos vivos que a main nao tem |
| #698 | 2 | 0 | fix: fixar cookie 1.x no msw para destravar mocks do react-router (CI vermelho) | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #696 | 1 | 1 | fix(db): log_sso_onboarding_event recusa evento de e-mail de terceiro + etapas 0 | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #634 | 2 | 0 | chore(deps-dev): bump tailwindcss from 3.4.17 to 4.3.5 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #633 | 2 | 0 | fix: bump react-hook-form from 7.91.0 to 7.92.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #632 | 2 | 0 | fix: bump @vitest/ui from 4.1.11 to 5.1.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #631 | 2 | 0 | fix: bump web-vitals from 3.5.2 to 6.2.3 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #630 | 2 | 0 | fix: bump i18next-browser-languagedetector from 8.2.1 to 8.3.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #629 | 2 | 0 | fix: bump lint-staged from 17.6.1 to 17.6.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #628 | 2 | 0 | fix: bump mapbox-gl from 3.35.0 to 3.36.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #627 | 2 | 0 | fix: bump jspdf-autotable from 5.0.7 to 5.0.9 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #626 | 2 | 0 | fix: bump prettier from 3.8.0 to 3.10.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #625 | 2 | 0 | fix: bump axe-core from 4.14.0 to 4.14.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #560 | 2 | 0 | fix: regenera bun.lock no bump de react-router-dom (restaura cookie 1.x) | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #541 | 2 | 0 | chore(deps): bump react-router-dom from 7.18.2 to 7.18.6 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #539 | 2 | 0 | chore(deps): bump lucide-react from 0.577.0 to 1.77.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #538 | 2 | 0 | chore(deps-dev): bump @vitest/coverage-v8 from 4.1.11 to 5.1.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #373 | 2 | 0 | chore(deps): bump react and @types/react | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #371 | 2 | 0 | chore(deps): bump the radix-ui group with 19 updates | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #296 | 2 | 0 | fix: bump @vitest/ui from 4.1.11 to 5.1.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #294 | 2 | 0 | fix: bump react-joyride from 2.9.3 to 3.2.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #293 | 2 | 0 | fix: bump mapbox-gl from 3.26.0 to 3.34.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #257 | 2 | 0 | fix: monitor-health aplica revisão do PR #240 (rebase sobre main) | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #227 | 2 | 0 | fix(n8n-callback): corrige tipo BufferSource e testes readBytes [STEP 33] | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #216 | 2 | 0 | chore(deps-dev): bump vitest from 4.1.11 to 5.0.5 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #215 | 2 | 0 | chore(deps-dev): bump eslint-plugin-react-refresh from 0.4.20 to 0.5.7 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #214 | 2 | 0 | chore(deps-dev): bump eslint-config-prettier from 9.1.2 to 10.1.8 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #213 | 2 | 0 | chore(deps): bump @dnd-kit/sortable from 7.0.2 to 10.0.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #212 | 2 | 0 | fix: bump react-dom and @types/react-dom | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #211 | 2 | 0 | fix: bump zod from 3.25.76 to 4.6.7 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #210 | 2 | 0 | chore(deps): bump @sentry/react from 11.0.0 to 11.9.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #209 | 2 | 0 | fix: bump framer-motion from 11.18.2 to 14.9.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #200 | 2 | 0 | docs(ci): corrige inventário — functions-deploy e npm_and_yarn históricos docume | **C** | CI e gates: arquivos vivos que a main nao tem |
| #183 | 2 | 0 | chore(deps): bump @radix-ui/react-tabs from 1.1.12 to 1.2.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #182 | 2 | 0 | chore(deps-dev): bump postcss from 8.5.23 to 8.5.31 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #181 | 2 | 0 | chore(deps): bump nanoid from 5.1.16 to 6.0.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #180 | 2 | 0 | chore(deps): bump @tanstack/react-query-devtools from 5.91.2 to 5.105.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #179 | 2 | 0 | chore(deps): bump react-hook-form from 7.61.1 to 7.91.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #178 | 2 | 0 | chore(deps): bump @radix-ui/react-progress from 1.1.7 to 1.2.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #177 | 2 | 0 | chore(deps): bump @radix-ui/react-toggle-group from 1.1.11 to 1.2.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #176 | 2 | 0 | chore(deps): bump @radix-ui/react-hover-card from 1.1.15 to 1.2.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #175 | 2 | 0 | chore(deps): bump recharts from 2.15.4 to 3.10.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #174 | 2 | 0 | chore(deps): bump @radix-ui/react-slot from 1.2.3 to 1.5.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #166 | 2 | 0 | chore(deps): bump @radix-ui/react-toggle from 1.1.10 to 1.2.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #165 | 2 | 0 | chore(deps-dev): bump typescript from 5.9.3 to 7.0.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #164 | 2 | 0 | chore(deps-dev): bump eslint-plugin-react-hooks from 5.2.0 to 7.1.1 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #163 | 2 | 0 | chore(deps): bump tailwind-merge from 2.6.0 to 3.7.0 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #161 | 2 | 0 | chore(deps-dev): bump husky from 8.0.3 to 9.1.7 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #159 | 2 | 0 | chore(deps): bump lovable-tagger from 1.1.13 to 1.3.5 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #1503 | 0 | 1 | fix: gatilho do extrato nao le colunas que nao existem (#1483) | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1494 | 0 | 1 | feat(nf): o Finance publica nf.autorizada para o kit e amarra a NF ao pedido [E2 | **C** | Fiscal e tributario: arquivos vivos que a main nao tem |
| #1486 | 0 | 1 | [DDL] feat(registro-operacional): tabela nativa que substitui as tarefas do Bitr | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1453 | 0 | 1 | [NÃO APLICAR] fix: cancelar transferência estorna em vez de apagar | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #1394 | 0 | 1 | chore(plano200): mede Edge Functions e ledger de migrations em producao (E004/E0 | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1392 | 0 | 1 | chore(auditoria): relatório exaustivo do front-end com 59 achados verificados | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1391 | 1 | 0 | chore(plano200): marca as 9 etapas da Onda 1 ja implementadas | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1371 | 0 | 1 | fix(gate35): isenta audit_logs_arquivo da purga ? destrava 5 PRs vermelhas | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1277 | 1 | 0 | chore(db): resgata tipos do Supabase defasados na main (drift de 21/12) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1275 | 0 | 1 | fix(db): declara retenção de tarefa_eventos no Gate #35 | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1266 | 0 | 1 | feat(db): vinculo tarefa_id em anomalias e elisao + motivo de cancelamento Falso | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1261 | 1 | 0 | feat(fin): log SPED deixa de chamar o Bitrix24 e grava so no audit_logs + Zapp | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1241 | 0 | 1 | feat(fin13): arquiva audit_logs em vez de apagar na retencao | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1240 | 1 | 0 | feat(relatorios): liga geracao e exportacao dos modelos (FIN-20) | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1201 | 0 | 1 | feat(fin13): auditoria vencida e arquivada, nao apagada | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1187 | 1 | 0 | fix(seguranca): remove unsafe-eval da CSP (E-005) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1168 | 1 | 0 | fix(ci): evita tempestade de runs do auto-update de branches (substitui #1038) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1164 | 1 | 0 | fix(seguranca): remove 'unsafe-eval' da CSP (E-005) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1149 | 0 | 1 | fix(seguranca): trilha de auditoria e arquivada em vez de apagada (FIN-13) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1146 | 1 | 0 | fix(fin20): removido window.print do relatorio executivo | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1131 | 0 | 1 | fix(seguranca): trilha de auditoria arquivada em vez de apagada (FIN-13) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1119 | 1 | 0 | fix(seguranca): removido window.print do relatório aberto (FIN-20) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1118 | 1 | 0 | fix(seguranca): link do dump LGPD passa de 24h para 10 minutos (FIN-22) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1116 | 0 | 1 | fix(seguranca): auditoria arquivada em vez de apagada e folha/faturamento restri | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1114 | 1 | 0 | fix(seguranca): exportacao completa da trilha de auditoria so para admin global | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1053 | 1 | 0 | docs: api-keys-manage ja esta em producao — remove a nota vencida de 'requer dep | **C** | Financeiro: arquivos vivos que a main nao tem |
| #1051 | 1 | 0 | docs(auditoria): corrige o doc de órfãos — EmpresaActionPicker já está ligado | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1045 | 1 | 0 | chore(docs): resgata a reconferencia final das 50 etapas da #1016 | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1041 | 1 | 0 | docs(frontend): reconfere etapas de seguranca E-006 a E-009 (todas ja na main) | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1040 | 1 | 0 | docs(ux): reconfere as 5 etapas P0 do plano de navegacao — todas ja na main | **C** | Front e UX: arquivos vivos que a main nao tem |
| #1039 | 1 | 0 | fix(seguranca): remove 'unsafe-eval' da CSP (E-005), provado por varredura do bu | **C** | Seguranca e isolamento: arquivos vivos que a main nao tem |
| #1038 | 1 | 0 | fix(ci): evita tempestade de runs do auto-update-pr-branch (92 de 100 runs cance | **C** | CI e gates: arquivos vivos que a main nao tem |
| #1030 | 0 | 1 | fix(db): renumera migration do FK de OCR (20261219140000 -> 20261219140300) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1023 | 0 | 1 | fix(db): guarda do gate #25 recorta as 3 policies (substitui #1019) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1019 | 0 | 1 | fix(db): fecha os 3 gaps do gate #25 que sobraram em producao | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #1016 | 1 | 0 | docs(auditoria): reconfere as 50 etapas da REAUDITORIA_FINAL contra o código de | **C** | Documentacao: arquivos vivos que a main nao tem |
| #1002 | 0 | 1 | fix(db): índice na FK notas_fiscais_ocr.conta_pagar_id (DB_HEALTH query 1) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #983 | 1 | 0 | chore(db): regenera tipos Supabase após drift de schema | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #977 | 0 | 1 | fix(db): evento_fila_saude com security_invoker = true — AGUARDA APROVAÇÃO (DDL | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #974 | 1 | 0 | fix(ci): baseline de integridade com 19 views (Gate #26 do CI Pipeline) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #916 | 0 | 1 | fix(eventos): resgata alinhamento do pagamento.efetuado ao contrato v1 (DDL, reg | **C** | Financeiro: arquivos vivos que a main nao tem |
| #904 | 0 | 1 | NÃO APLICAR — fix(eventos): alinha payload de pagamento.efetuado ao contrato v1 | **C** | Financeiro: arquivos vivos que a main nao tem |
| #867 | 1 | 0 | chore(ci): regera baseline de integridade (16 funcoes e 1 indice novos em produc | **C** | CI e gates: arquivos vivos que a main nao tem |
| #766 | 1 | 0 | infra: libera no CI as 2 advisories novas de devDependency do bun audit | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #743 | 1 | 0 | docs(qa): dossiê dos 5 títulos quitados sem valor pago (etapa 132) | **C** | Documentacao: arquivos vivos que a main nao tem |
| #737 | 0 | 1 | fix(db): views de cobrança e fluxo de caixa usam o vocabulário canônico de statu | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #736 | 0 | 1 | perf(db): índice por created_at em login_attempts (etapa 126) | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #721 | 1 | 0 | chore: ledger de QA registra 191 (dispensada, ja aplicada) e 192 (#720) | **C** | Documentacao: arquivos vivos que a main nao tem |
| #663 | 1 | 0 | chore(deps): Bump github/codeql-action/autobuild from 4.39.3 to 4.39.5 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #635 | 0 | 1 | fix: liga cleanup_log_tables() na governança data-driven do Gate #35 | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #604 | 1 | 0 | chore(temp): régua para regerar baselines | **C** | Documentacao: arquivos vivos que a main nao tem |
| #465 | 0 | 1 | [FECHADA — ERRADA] fix(db): devolve INSERT em frontend_error_logs ao papel authe | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #461 | 0 | 1 | fix(db): remove trigger de boleto órfão deixado pela #435 | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #430 | 0 | 1 | [FECHADA — diagnóstico errado] fix: grant de insert em frontend_error_logs | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #349 | 1 | 0 | chore: registra análise do log anexado (403 em audit_logs → fix #348; 503/boleto | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #348 | 0 | 1 | fix(db): reaplica GRANTs de authenticated em audit_logs, frontend_error_logs e p | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #345 | 0 | 1 | fix: rotina diária marca contas a pagar/receber vencidas | **C** | Financeiro: arquivos vivos que a main nao tem |
| #340 | 0 | 1 | [substituída pela #366] fix: estorno contábil de movimentação excluída/alterada | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #332 | 0 | 1 | fix(migrations): publicar performance_alerts no supabase_realtime em prod | **C** | Banco e permissoes: arquivos vivos que a main nao tem |
| #302 | 1 | 0 | fix(automacao): registra github-settings-guard no contrato (CI #255 verde) | **C** | CI e gates: arquivos vivos que a main nao tem |
| #254 | 1 | 0 | fix: corrige TS2345 na edge function gerar-pacote-evidencias | **C** | Entrega unica: arquivos vivos que a main nao tem |
| #231 | 1 | 0 | chore(ci): adiciona GHSA-g3hv-75wg-m249 e GHSA-3g3m-2fjr-6pw4 ao bun audit ignor | **C** | CI e gates: arquivos vivos que a main nao tem |
| #228 | 0 | 1 | feat(step-24): migration 20261031154800 ? recriar obter_totais_movimentacoes com | **C** | Financeiro: arquivos vivos que a main nao tem |
| #225 | 1 | 0 | fix(n8n-callback): [STEP 33] HMAC-SHA256 com fallback para segredo estático | **C** | Tarefas e integracoes: arquivos vivos que a main nao tem |
| #224 | 1 | 0 | fix(types): [STEP 25] Adiciona conta_ids ao TopDevedor | **C** | Front e UX: arquivos vivos que a main nao tem |
| #223 | 1 | 0 | fix(ci): [STEP 38] Adiciona ::warning:: quando DATABASE_URL ausente | **C** | CI e gates: arquivos vivos que a main nao tem |
| #205 | 1 | 0 | fix: bump github/codeql-action/autobuild from 4.38.2 to 4.39.3 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #204 | 1 | 0 | fix: bump github/codeql-action/init from 4.38.2 to 4.39.3 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #203 | 1 | 0 | fix: bump github/codeql-action/analyze from 4.38.2 to 4.39.3 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #202 | 1 | 0 | chore(deps): bump graphifyy from 0.9.91 to 0.9.96 in /scripts/graphify | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #155 | 1 | 0 | chore(deps): bump graphifyy from 0.9.56 to 0.9.91 in /scripts/graphify | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #132 | 1 | 0 | chore(deps): bump graphifyy from 0.9.56 to 0.9.80 in /scripts/graphify | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #129 | 1 | 0 | chore(deps): bump github/codeql-action/upload-sarif from 3.38.2 to 4.38.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #128 | 1 | 0 | chore(deps): bump github/codeql-action/init from 3.38.2 to 4.38.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #126 | 1 | 0 | chore(deps): bump github/codeql-action/analyze from 3.38.2 to 4.38.2 | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #125 | 1 | 0 | chore(deps): bump graphifyy from 0.9.56 to 0.9.67 in /scripts/graphify | **C** | Atualizacao de biblioteca: arquivos vivos que a main nao tem |
| #115 | 0 | 1 | docs: plano de 100 etapas — correção e melhoria dos workflows GitHub | **C** | Documentacao: arquivos vivos que a main nao tem |

### Volume grande — conferir antes de qualquer conclusão (60)

| PR    | M   | N   | Assunto                                                                          | Veredito | Por que (o que fazer) |
| ----- | --- | --- | -------------------------------------------------------------------------------- | -------- | --- |
| #653 | 573 | 131 | feat: lote P1 de front-end — segurança, dados, acessibilidade, navegação e formu | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #807 | 270 | 202 | infra: resgata a fila das PRs 696-751 e as etapas 026, 027, 178, 193 e 221 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #750 | 246 | 194 | infra: resgata a fila das PRs 707-749 e conclui as etapas 158 e 159 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1428 | 19 | 204 | feat: recupera a tela de Tarefas do Finance e liga a rota | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1368 | 15 | 204 | feat: tela de Tarefas no Finance com o quadro Contas a Pagar | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1352 | 142 | 63 | resgate: WIP on copilot/chore-absorve-bitrix-pendentes-241208-0001: 210b9e905 fi | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1268 | 141 | 58 | feat(bitrix24): absorve tarefas nativas, SPED, tributario e vinculo das PRs #125 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1278 | 143 | 54 | fix(ci): allowlist do gitleaks para os hashes SHA-256 do .promo-tarefas.lock | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1320 | 141 | 54 | feat(bitrix24): resgate da #1268 sobre a main (substituição nativa + Fase 4 do b | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1318 | 139 | 54 | feat(bitrix24): resgata a #1268 com a main integrada (substituição nativa do Bit | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1370 | 114 | 33 | feat(bitrix): substitui o Bitrix24 por registro operacional nativo (recupera Clu | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #65 | 139 | 4 | fix(security): multi-tenant isolation gaps — empresa_id em todas as mutations | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1326 | 114 | 27 | feat(bitrix24): resgate final da substituição (#1318 + #1320), fase 4 com exceçã | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1488 | 92 | 28 | fix(bitrix24): resgata a #1445 resolvendo o conflito do types.ts preservando o s | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1458 | 96 | 22 | feat: resgate da substituição nativa do Bitrix24 (#1318 + #1320), fase 4 [DDL] | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1408 | 96 | 22 | fix(bitrix24): resgate do substituto com migrations em ordem e merge da main res | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1496 | 89 | 28 | fix: volta da 20261229203600 sai de migrations e vai para supabase/volta | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1476 | 91 | 23 | fix(ci): destrava o gate env.manifest da #1445 (BITRIX24_WEBHOOK_SECRET) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1445 | 91 | 23 | [DDL] feat(bitrix24): resgata a substituicao nativa do Bitrix24 e resolve os 15 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #589 | 99 | 2 | fix: retry nao repete RLS/4xx e refetch ao remontar respeita o staleTime (E-042/ | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #728 | 49 | 34 | infra(ci): detectores de drift abrem issue com dedupe quando a PR nao nasce (eta | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #730 | 46 | 36 | fix: conciliacao manual lanca movimentacao e corrige o status vencido (etapas 11 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #729 | 46 | 35 | fix: trava integridade do caixa e do razão (etapas 109, 110, 112, 113, 114 e 115 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #727 | 46 | 34 | chore(seguranca): incorpora o trabalho das PRs 707, 714, 717, 718, 719, 720, 721 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #718 | 38 | 25 | chore(seguranca): etapas 045, 047 e 048 — guarda de SSO, allowlist justificada e | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1456 | 29 | 31 | feat: assinatura dupla na ausência de quem aprova [DDL] | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1451 | 22 | 23 | feat: desfazer pagamento, cadastro do Singu e fornecedor da conta (unifica 2 ram | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1166 | 23 | 21 | feat(tarefas): modulo promo-tarefas integrado no finance (substitui #1094) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1094 | 21 | 22 | feat(promo-tarefas): adota kit 0.19.12 e eventos_publicar com versão (substitui | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1027 | 18 | 24 | fix(merge): absorve #990 — elisão, créditos tributários, relatórios e simuladore | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1050 | 17 | 24 | fix: absorve a #1027 (resgate da #990) resolvendo o único conflito no doc de aud | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #990 | 17 | 24 | fix(ui): liga botoes de export, relatorios e regua de elisao (inclui migration) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1026 | 16 | 23 | fix(ui+db): liga export, relatorios e regua de elisao sem regredir a main (resga | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1264 | 24 | 8 | feat(bitrix24): substitui o Bitrix24 por registro operacional nativo | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1043 | 17 | 15 | feat(promo-tarefas): adota o modulo 0.17.1 no Finance (12 tabelas, 25 funcoes, p | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1351 | 20 | 11 | resgate: Merge remote-tracking branch 'origin/copilot/feat-fila-offline-metas-26 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1294 | 14 | 17 | feat(promo-tarefas): vendoriza o kit 0.19.30 com eventos e despachante | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1042 | 10 | 21 | feat: resgata UI de elisao, credito manual e acoes sem handler (#990) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1031 | 15 | 15 | feat(tarefas): motor promo-tarefas 0.17.1 e os 3 quadros do financeiro (resgata | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1321 | 16 | 13 | feat(tarefas): adota promo-tarefas 0.17.1 — motor, contrato e quadros do Finance | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1262 | 11 | 18 | feat(tarefas): absorve de #1166 as edges e os quadros do Financeiro sobre 0.19.2 | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1020 | 14 | 15 | feat(tarefas): motor promo-tarefas 0.17.1 e os 3 quadros do Financeiro (E075) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1357 | 16 | 12 | feat(telemetria): recupera funil de tarefas (N-157), fila offline (UX-04) e nave | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #116 | 16 | 12 | fix(ci): hardening completo — permissões, timeouts, CODEOWNERS, deploy, dependab | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1052 | 27 | 0 | feat(ia): migra as 17 edges de IA para OpenRouter (retoma e conclui a #1022) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1433 | 16 | 10 | feat: pagar exige fornecedor cadastrado, começando por aviso [DDL] | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1186 | 24 | 2 | feat(fin06): porta unica de exportacao com papel e trilha de auditoria | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1141 | 24 | 2 | feat(fin06): porta única de exportação com papel e trilha de auditoria | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #749 | 14 | 10 | feat: acordos de parcelamento visiveis e acionaveis (etapas 147-152) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1004 | 17 | 5 | feat: absorve 10 PRs livres do Finance em uma cumulativa | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #564 | 12 | 10 | feat: painel de saude mede frescor dos catalogos RFB (etapa 83) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #253 | 1 | 21 | feat: verificação pós-deploy + redação de log no deploy de edge functions | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1300 | 11 | 8 | feat(telemetria): funil das tarefas-nucleo e rotas mais visitadas (N-151/N-152/N | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1249 | 13 | 6 | feat(fis): fecha lacunas do motor tributario (credito_icms cadastral + RBT12 do | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #879 | 9 | 10 | feat: painel do barramento de eventos no admin (fila, rotas e erros) | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #878 | 13 | 5 | feat: chave PIX de fornecedor com verificacao + types.ts regenerado (resgata 3 b | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #259 | 3 | 15 | feat(contexto): sistema autônomo de contexto do estado real para agentes de IA | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1022 | 17 | 0 | chore: troca o gateway de IA Lovable pela API da OpenRouter | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1406 | 15 | 1 | style(reforma-tributaria): prettier no teste de exportação SPED | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |
| #1381 | 15 | 1 | feat(barramento): adota o kit de eventos e tarefas 0.20.7 [DDL] | **D** | não se aproveita — ver a coluna Assunto (fechada errada, substituída ou NÃO APLICAR) |

## F2 — ramos de trabalho (102 varridos)

Os 3.965 ramos remotos são, em maioria, espelhos (`pr*/`, `origin-arquivo/`, `prhead/`, `prx/`, `prcache/`). Os ramos de trabalho vivo são 102: 57 `copilot/` e 45 `claude/`. Todos comparados por conteúdo contra a `main` (`git diff --diff-filter=M` e `--diff-filter=A`).

Rótulo: **M** = arquivos vivos que o ramo altera; **N** = arquivos novos que ele traz.

### Riscos de regressão — mudam 20+ arquivos vivos ou trazem 40+ novos (14)

| Ramo                                                       | M   | N   | Commits | Veredito         |
| ---------------------------------------------------------- | --- | --- | ------- | ---------------- |
| `claude/feat-absorve-substitutos-bitrix-211221-1225`       | 141 | 58  | 52      | **C** — terminar |
| `copilot/fix-resgate-bitrix-1318-mais-recente-261223-1600` | 114 | 27  | 38      | **C** — terminar |
| `claude/fix-bitrix1326-timestamps-261226-1400`             | 96  | 22  | 56      | **C** — terminar |
| `copilot/fix-resgate-1445-tipos-291226`                    | 92  | 28  | 58      | **C** — terminar |
| `claude/feat-resgata-substitutos-bitrix-271226-1700`       | 91  | 23  | 50      | **C** — terminar |
| `copilot/fix-1445-gate26-envmanifest-281226`               | 91  | 23  | 48      | **C** — terminar |
| `claude/feat-cancelar-transferencia-261227-1743`           | 36  | 48  | 90      | **C** — terminar |
| `claude/feat-ocorrencia-retem-saldo-261227-1754`           | 36  | 50  | 92      | **C** — terminar |
| `claude/feat-soma-por-recebedor-261227-1624`               | 33  | 41  | 82      | **C** — terminar |
| `claude/feat-pix-no-caixa-261227-1804`                     | 28  | 14  | 44      | **C** — terminar |
| `claude/feat-desfazer-pagamento-unificada-271226`          | 22  | 23  | 63      | **C** — terminar |
| `claude/feat-desfazer-pagamento-e-singu-261227-1034`       | 20  | 16  | 57      | **C** — terminar |
| `claude/feat-tarefas-finance-261226-1600`                  | 19  | 204 | 9       | **C** — terminar |
| `claude/feat-tela-tarefas-contas-a-pagar-261225-0255`      | 15  | 204 | 7       | **C** — terminar |

### Mudança pequena em código vivo (86)

| Ramo                                                               | M   | N   | Commits | Veredito         |
| ------------------------------------------------------------------ | --- | --- | ------- | ---------------- |
| `claude/fix-resgate-990-relatorios-261214-0030`                    | 18  | 24  | 4       | **C** — conferir |
| `claude/feat-finance-cumulativa-261213-1040`                       | 17  | 5   | 2       | **C** — conferir |
| `claude/fix-absorve-1027-261215-0900`                              | 17  | 24  | 5       | **C** — conferir |
| `claude/feat-fornecedor-cadastrado-261227-0110`                    | 16  | 10  | 21      | **C** — conferir |
| `claude/feat-kit-0207-adocao-261225-1210`                          | 15  | 1   | 7       | **C** — conferir |
| `claude/fix-onda1-prettier-261226-1350`                            | 15  | 1   | 4       | **C** — conferir |
| `copilot/fix-fin03-fin04-exportacao-cadastro-auditada-261216-1205` | 12  | 2   | 1       | **C** — conferir |
| `claude/feat-telemetria-navegacao-funil-221222-2230`               | 11  | 8   | 2       | **C** — conferir |
| `copilot/fix-fin11-21-22-links-261224-2330`                        | 11  | 0   | 5       | **C** — conferir |
| `copilot/fix-fin11-21-22-links-sensiveis-261223-1630`              | 11  | 0   | 4       | **C** — conferir |
| `claude/chore-consolida-seguranca-conciliacao-261226-0310`         | 10  | 3   | 11      | **C** — conferir |
| `claude/chore-vendor-sync-promo-tarefas-0220-261226-0058`          | 10  | 4   | 5       | **C** — conferir |
| `claude/fix-entrada-contada-no-servidor-261227-0951`               | 10  | 8   | 8       | **C** — conferir |
| `copilot/fix-fin05-export-contas-auditado-261215-1330`             | 10  | 2   | 11      | **C** — conferir |
| `copilot/fix-fin03-fin04-exportacao-cadastro-auditada-261215-1205` | 8   | 2   | 10      | **C** — conferir |
| `claude/feat-funil-tarefas-recuperado-261224-0005`                 | 6   | 4   | 1       | **C** — conferir |
| `claude/fix-rate-limit-edges-ia-261213-1000`                       | 6   | 1   | 3       | **C** — conferir |
| `copilot/feat-ordem-beneficios-261214-1230`                        | 6   | 1   | 1       | **C** — conferir |
| `copilot/feat-ordem-beneficios-2612162125`                         | 6   | 1   | 3       | **C** — conferir |
| `copilot/feat-portal-cliente-publico-261214-1500`                  | 6   | 4   | 6       | **C** — conferir |
| `copilot/fix-fin15-16-sem-apagar-log-2612161900`                   | 6   | 0   | 3       | **C** — conferir |
| `claude/fix-e015-auditoria-gravada-261225-2200`                    | 5   | 1   | 1       | **C** — conferir |
| `copilot/feat-portal-cliente-261224-2200`                          | 5   | 4   | 4       | **C** — conferir |
| `copilot/fix-fin11-sped-link-curto-e-trilha-261215-1400`           | 5   | 0   | 2       | **C** — conferir |
| `claude/feat-contrato-422-webhooks-261225-2355`                    | 4   | 2   | 2       | **C** — conferir |
| `claude/fix-supabase-js-versao-canonica-261226-0110`               | 4   | 0   | 1       | **C** — conferir |
| `copilot/feat-porta-indicadores-360-291226`                        | 4   | 4   | 3       | **C** — conferir |
| `copilot/fix-fin01-external-data-papel-colunas-261215-1145`        | 4   | 0   | 2       | **C** — conferir |
| `copilot/fix-fin15-fin16-sem-delete-log-261215-1720`               | 4   | 0   | 2       | **C** — conferir |
| `copilot/fix-fin18-bitrix-campos-minimos-261215-1810`              | 4   | 2   | 1       | **C** — conferir |
| `copilot/fix-fin21-token-contador-uso-unico-261216-1315`           | 4   | 0   | 6       | **C** — conferir |
| `copilot/fix-fin21-token-revogavel-261215-1640`                    | 4   | 0   | 3       | **C** — conferir |
| `claude/feat-cobranca-entra-no-caixa-261229-0835`                  | 3   | 2   | 1       | **C** — conferir |
| `claude/feat-porta-indicadores-funcao-261229-1300`                 | 3   | 6   | 1       | **C** — conferir |
| `claude/fix-e011-e013-suporte-status-261225-2230`                  | 3   | 2   | 1       | **C** — conferir |
| `copilot/feat-ux04-fila-offline-221223-0600`                       | 3   | 3   | 6       | **C** — conferir |
| `copilot/fix-asaas-caixa-corrige-3012310310`                       | 3   | 3   | 10      | **C** — conferir |
| `copilot/fix-asaas-navigate-30122345`                              | 3   | 0   | 3       | **C** — conferir |
| `copilot/fix-bitrix24-fase4-renumera-3012310250`                   | 3   | 2   | 61      | **C** — conferir |
| `copilot/fix-cob06-asaas-titulo-261216-0645`                       | 3   | 0   | 1       | **C** — conferir |
| `copilot/fix-cob06-asaas-titulo-2612162110`                        | 3   | 0   | 3       | **C** — conferir |
| `copilot/fix-cob06-asaas-titulo-261225-0040`                       | 3   | 0   | 3       | **C** — conferir |
| `copilot/fix-extrato-gatilho-perform-261230-0917`                  | 3   | 3   | 11      | **C** — conferir |
| `copilot/fix-resolve-1488-3012310245`                              | 3   | 3   | 59      | **C** — conferir |
| `claude/fix-hygiene-doctor-261213-0855`                            | 2   | 3   | 2       | **C** — conferir |
| `claude/fix-oculta-cancelar-transferencia-261227-1841`             | 2   | 0   | 1       | **C** — conferir |
| `claude/fix-saldo-com-compra-completa-261227-1007`                 | 2   | 3   | 2       | **C** — conferir |
| `claude/fix-sentry-mascara-funcoes-261227-1223`                    | 2   | 2   | 2       | **C** — conferir |
| `claude/infra-branch-hygiene-261213-0900`                          | 2   | 3   | 22      | **C** — conferir |
| `copilot/feat-aliquotas-referencia-261214-1130`                    | 2   | 5   | 2       | **C** — conferir |
| `copilot/feat-fin06-exportacao-central-auditada-261215-1400`       | 2   | 2   | 2       | **C** — conferir |
| `copilot/feat-r13-titulos-a-receber-261230-1553`                   | 2   | 2   | 1       | **C** — conferir |
| `copilot/fix-1063-conciliacao-ibs-2612151840`                      | 2   | 2   | 4       | **C** — conferir |
| `copilot/fix-1066-aliquotas-ibs-cbs-2612151920`                    | 2   | 5   | 3       | **C** — conferir |
| `copilot/fix-conciliacao-cbs-ibs-261214-0905`                      | 2   | 2   | 4       | **C** — conferir |
| `copilot/fix-ct04-contabilizar-idempotencia-261215-0717`           | 2   | 0   | 1       | **C** — conferir |
| `copilot/fix-e266-bloqueio-por-chave-301230-0940`                  | 2   | 10  | 7       | **C** — conferir |
| `copilot/fix-fin01-external-data-papel-colunas-261216-1530`        | 2   | 0   | 1       | **C** — conferir |
| `copilot/fix-fin02-mcpquery-somente-leitura-261215-1115`           | 2   | 0   | 1       | **C** — conferir |
| `copilot/fix-fin16-sem-delete-em-massa-261215-1745`                | 2   | 0   | 2       | **C** — conferir |
| `copilot/fix-minimatch-11-0-31-todas-3112300730`                   | 2   | 0   | 1       | **C** — conferir |
| `copilot/fix-seg23-isolamento-empresas-221223-0700`                | 2   | 1   | 3       | **C** — conferir |
| `claude/chore-consolida-docs-261226-1340`                          | 1   | 1   | 2       | **C** — conferir |
| `claude/docs-backend-deployado-261215-1500`                        | 1   | 0   | 1       | **C** — conferir |
| `copilot/fix-fin07-auditlog-export-auditado-261215-1340`           | 1   | 0   | 3       | **C** — conferir |
| `copilot/fix-fin09-destinatarios-internos-261215-1700`             | 1   | 2   | 1       | **C** — conferir |
| `copilot/fix-rel02-meta-realizado-261215-0950`                     | 1   | 3   | 1       | **C** — conferir |
| `copilot/fix-seg02-ai-analyzer-empresa-261215-0654`                | 1   | 1   | 1       | **C** — conferir |
| `copilot/fix-seg25-anomalias-2612162135`                           | 1   | 1   | 3       | **C** — conferir |
| `copilot/fix-seg25-anomalias-261225-0050`                          | 1   | 1   | 3       | **C** — conferir |
| `copilot/fix-seg25-relatorio-anomalias-261215-0654`                | 1   | 1   | 1       | **C** — conferir |
| `claude/chore-e004-e005-medicao-261225-2345`                       | 0   | 1   | 1       | **C** — conferir |
| `claude/feat-recusa-chega-ao-supply-261229-1055`                   | 0   | 2   | 3       | **C** — conferir |
| `claude/feat-registro-e-indicadores-261229-1250`                   | 0   | 3   | 3       | **C** — conferir |
| `claude/fix-alerta-decisao-atrasada-261229-0850`                   | 0   | 2   | 1       | **C** — conferir |
| `claude/fix-estorno-transferencia-261227-1846`                     | 0   | 1   | 2       | **C** — conferir |
| `claude/fix-gate35-audit-logs-arquivo-251225-0420`                 | 0   | 1   | 1       | **C** — conferir |
| `copilot/feat-nf-autorizada-publica-29121710`                      | 0   | 1   | 1       | **C** — conferir |
| `copilot/feat-resgata-navegacao-gate35-sso-281226-2130`            | 0   | 5   | 4       | **C** — conferir |
| `copilot/feat-tabela-registro-operacional-291226`                  | 0   | 1   | 1       | **C** — conferir |
| `copilot/fix-1475-renomeia-migrations-291226`                      | 0   | 5   | 4       | **C** — conferir |
| `copilot/fix-e1483-gatilho-transacoes-3012310230`                  | 0   | 1   | 1       | **C** — conferir |
| `copilot/fix-e266-chave-pix-sem-duplicidade-3012301855`            | 0   | 6   | 10      | **C** — conferir |
| `copilot/fix-volta-1472-3012312150`                                | 0   | 2   | 1       | **C** — conferir |
| `copilot/fix-volta-1509-3012310305`                                | 0   | 2   | 3       | **C** — conferir |
| `copilot/garimpo-inventario-3012310000`                            | 0   | 1   | 1       | **C** — conferir |

### Sem conteúdo próprio na main (2)

| Ramo                                                | M   | N   | Commits | Veredito               |
| --------------------------------------------------- | --- | --- | ------- | ---------------------- |
| `claude/chore-remove-orfaos-261213-2313`            | 0   | 0   | 2       | **F** — fechar com tag |
| `claude/feat-seg23-isolamento-empresas-241224-0530` | 0   | 0   | 0       | **F** — fechar com tag |

## F3 — trabalho apagado na história da `main` (89 arquivos)

Apagados e **ausentes hoje**, rastreados pela linhagem da `main` (`--first-parent`). O `garimpo_confere.py` varre `--all` e por isso conta **614**: essa diferença de 525 é o scaffolding do Lovable (template `bebc3a2029` de 01/01/2025, commits "Changes"/"Cleaned up project core" de 2025-12 a 2026-03) que só existe em ramos paralelos e nunca foi `main`. Os 89 abaixo são o trabalho **real** apagado da `main`.

Cada arquivo foi aberto: o nome do componente ainda aparece no código vivo? **A** = tem substituto em uso; **D** = não achou pelo nome, precisa de olho.

| Commit       | Data       | Assunto                                                                | Arquivos | Veredito | Por que (o que fazer) |
| ------------ | ---------- | ---------------------------------------------------------------------- | -------- | -------- | --- |
| `2e046a205` | 2026-12-29 | feat(bitrix24): substituto nativo do Bitrix, sem remover nenhuma tabel | 24 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `feec139a13` | 2026-11-29 | fix: 3 achados da varredura — boleto Asaas, SMS fake e contagens desat | 11 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `89feeb826` | 2026-12-27 | chore: remove 9 arquivos mortos já substituídos por versões em uso (#1 | 10 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `64a869c8b1` | 2026-08-24 | fix: remove modulo legado de logistica (#39) | 10 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `869c0052a3` | 2026-08-25 | chore: remover supabase/.temp do tracking + gitignore | 8 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `2e046a2054` | 2026-12-29 | feat(bitrix24): substituto nativo do Bitrix, sem remover nenhuma tabel | 6 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `814c0ea21` | 2026-12-08 | feat: resgate da #807 — 76 migrations, RLS, outbox e correcoes de CI ( | 3 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `4a4ccc4cb3` | 2026-11-29 | fix: remove autocadastro público da tela de login (#606) | 2 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `ae407b8d61` | 2026-11-26 | fix: abas Régua e Templates das Configurações usam a configuração real | 2 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `fec11942ce` | 2026-08-25 | chore: remove efeito WebGL obsoleto Grainient | 2 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `814c0ea211` | 2026-12-08 | feat: resgate da #807 — 76 migrations, RLS, outbox e correcoes de CI ( | 1 | **A** | tem substituto vivo no codigo: nada se perdeu |
| `2d5295124` | 2026-12-23 | feat(fin): desliga a tela de pedido de compra no Finance (RB-017), abs | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `74fdca054` | 2026-12-09 | feat: passkeys (WebAuthn) e sessões MFA ligadas ponta a ponta (#854) | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `6a46049884` | 2026-11-23 | feat: credito importado passa a vir do XML e nao de estimativa (etapa | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `941134f63c` | 2026-09-24 | fix: remove Portal do Cliente (autenticação fake, dados mock em produç | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `833fb7d29` | 2026-12-26 | fix(barramento): kit 0.20.7 fixa o supabase-js canônico e a migration | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `e1a65f2d4` | 2026-12-24 | feat(promo-tarefas): kit 0.19.31 — segredo de destino pelo Vault e cro | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `cd5444ca11` | 2026-08-31 | fix: reconciliar runtime e publicação canônica | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `21ecbbc6d2` | 2026-11-21 | chore(db): reconciliar ledger da migration SLO 20261120130000 (#487) | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |
| `29aa52136` | 2026-12-25 | fix(db): destrava o prod-migrate sem apagar o histórico do agendador ( | 1 | **D** | nome do componente nao aparece no codigo vivo: precisa de olho humano antes de descartar |

### Arquivos por commit

- `2e046a205` (2026-12-29): `src/components/integracoes/BitrixConexaoStatus.tsx`, `src/components/integracoes/BitrixEstagiosPanel.tsx`, `src/components/integracoes/BitrixWebhookPanel.tsx`, `src/components/integracoes/__tests__/BitrixConexaoStatus.test.tsx`, `src/components/integracoes/__tests__/BitrixEstagiosPanel.test.tsx`, `src/hooks/useBitrix24.ts`, `src/hooks/useBitrixConexao.ts`, `src/lib/bitrix/__tests__/bitrix-estagios-edge.test.ts`, `src/lib/bitrix/__tests__/conexao.test.ts`, `src/lib/bitrix/__tests__/estagios.test.ts`, `src/lib/bitrix/conexao.ts`, `src/lib/bitrix/estagios.ts` …
- `feec139a13` (2026-11-29): `src/components/ui/aspect-ratio.tsx`, `src/components/ui/carousel.tsx`, `src/components/ui/currency-input.tsx`, `src/components/ui/date-range-picker.tsx`, `src/components/ui/input-otp.tsx`, `src/components/ui/menubar.tsx`, `src/components/ui/phone-input.tsx`, `src/components/ui/phone-input.utils.ts`, `src/components/ui/rich-text-editor.tsx`, `src/components/ui/split-button.tsx`, `src/components/ui/tag-input.tsx`
- `89feeb826` (2026-12-27): `src/components/auth/PermissionGate.hoc.tsx`, `src/components/auth/__tests__/PermissionGate.hoc.test.tsx`, `src/components/contabilidade/sped-ecd-atoms.tsx`, `src/components/layout/page-transition.constants.ts`, `src/components/reforma-tributaria/KPIComparativo.tsx`, `src/components/reforma-tributaria/ObrigacoesAcessorias.helpers.ts`, `src/components/reforma-tributaria/__tests__/KPIComparativo.test.tsx`, `src/hooks/usePrefetchRoutes.tsx`, `src/pages/tributario/oportunidades-elisao/CatalogoTab.tsx`, `src/pages/tributario/oportunidades-elisao/__tests__/CatalogoTab.test.tsx`
- `64a869c8b1` (2026-08-24): `src/components/relatorios/DeliveryDrilldownDialog.tsx`, `src/components/relatorios/DeliveryHeatmap.tsx`, `src/hooks/useDeliveryReports.ts`, `src/pages/Logistica.tsx`, `src/pages/RelatoriosEntregas.helpers.ts`, `src/pages/RelatoriosEntregas.parts.tsx`, `src/pages/RelatoriosEntregas.tsx`, `src/test/scenarios/__tests__/entregas-nfe-simulation.spec.ts`, `src/test/scenarios/fixtures/entregas.ts`, `supabase/functions/evaluate-delivery-alerts/index.ts`
- `869c0052a3` (2026-08-25): `supabase/.temp/gotrue-version`, `supabase/.temp/linked-project.json`, `supabase/.temp/pooler-url`, `supabase/.temp/postgres-version`, `supabase/.temp/project-ref`, `supabase/.temp/rest-version`, `supabase/.temp/storage-migration`, `supabase/.temp/storage-version`
- `2e046a2054` (2026-12-29): `src/components/bitrix/BitrixClientsTab.tsx`, `src/components/bitrix/BitrixConfigTab.tsx`, `src/components/bitrix/BitrixDealsTab.tsx`, `src/components/bitrix/BitrixKpis.tsx`, `src/components/bitrix/BitrixMappingTab.tsx`, `src/components/bitrix/BitrixSyncLogsTab.tsx`
- `814c0ea21` (2026-12-08): `src/components/contabilidade/SpedEcdDownloadStep.tsx`, `supabase/functions/receber-venda/index.ts`, `supabase/functions/receber-venda/index_test.ts`
- `4a4ccc4cb3` (2026-11-29): `src/components/auth/PasswordStrengthIndicator.tsx`, `src/components/auth/RegisterForm.tsx`
- `ae407b8d61` (2026-11-26): `src/components/configuracoes/ReguaCobrancaTab.tsx`, `src/components/configuracoes/TemplatesTab.tsx`
- `fec11942ce` (2026-08-25): `src/components/effects/Grainient.css`, `src/components/effects/Grainient.tsx`
- `814c0ea211` (2026-12-08): `src/components/charts/RechartsExample.tsx`
- `2d5295124` (2026-12-23): `src/components/compras/PedidoCompraDetailDialog.tsx`
- `74fdca054` (2026-12-09): `src/components/configuracoes/BiometricSettings.tsx`
- `6a46049884` (2026-11-23): `src/lib/sped-generator/efd-ibs-cbs.ts`
- `941134f63c` (2026-09-24): `src/pages/PortalCliente.tsx`
- `833fb7d29` (2026-12-26): `supabase/functions/eventos-despachante/segredo-cron.ts`
- `e1a65f2d4` (2026-12-24): `supabase/functions/eventos-despachante/segredo-cron_test.ts`
- `cd5444ca11` (2026-08-31): `supabase/functions/migrate-helper/index.ts`
- `21ecbbc6d2` (2026-11-21): `supabase/migrations/20261120130000_add_servico_slo_metrics_diarias.sql`
- `29aa52136` (2026-12-25): `supabase/migrations/20261224000700_fin17_n8n_configs_so_admin.sql`

## F3b — scaffolding do Lovable apagado em ramos paralelos (525 arquivos)

Estes **não** foram apagados da `main`: nunca fizeram parte dela. Vieram do template `bebc3a2029` (01/01/2025, `new_style_vite_react_shadcn_ts`) e dos commits de montagem do Lovable entre 2025-12 e 2026-03, e só aparecem em ramos paralelos. O `garimpo_confere.py` os enxerga porque varre `--all`. Todos abertos: são o andaime da tela (cards, abas, formulários) posteriormente reescritos nas telas reais — não há funcionalidade de negócio entre eles.

| Arquivo                                                                         | Veredito                              |
| ------------------------------------------------------------------------------- | ------------------------------------- |
| `src/App.css`                                                                   | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/auth-flow.test.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/auth.integration.test.tsx`                           | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/clientes-flow.test.tsx`                              | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/contas-pagar-flow.test.tsx`                          | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/contas-receber-flow.test.tsx`                        | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/dashboard-flow.test.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/dashboard.integration.test.tsx`                      | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/fornecedores-flow.test.tsx`                          | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/invoice-flow.test.ts`                                | **A** — andaime, nunca esteve na main |
| `src/__tests__/integration/payment-flow.test.ts`                                | **A** — andaime, nunca esteve na main |
| `src/__tests__/setup.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/components/AdvancedFilters.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/components/BulkActionsBar.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/components/DataImporter.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/components/DuplicateButton.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/components/ErrorBoundary.tsx`                                              | **A** — andaime, nunca esteve na main |
| `src/components/ExportDropdown.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/components/InfiniteScrollList.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/NavLink.tsx`                                                    | **A** — andaime, nunca esteve na main |
| `src/components/SavedFiltersDropdown.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/SearchInput.tsx`                                                | **A** — andaime, nunca esteve na main |
| `src/components/VersionHistory.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/components/__tests__/BoletoForm.test.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/__tests__/ClienteForm.test.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/__tests__/ContaPagarForm.test.tsx`                              | **A** — andaime, nunca esteve na main |
| `src/components/__tests__/DashboardExecutivo.test.tsx`                          | **A** — andaime, nunca esteve na main |
| `src/components/accessibility/FontSizeControl.tsx`                              | **A** — andaime, nunca esteve na main |
| `src/components/accessibility/KeyboardNav.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/animations/ListAnimation.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/animations/Motion.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/animations/PageTransition.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/auth/ReauthDialog.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/auth/TwoFactorVerify.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/auth/protected-route.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/boletos/BoletoPDFGenerator.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/charts/InteractiveChart.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/charts/bar-chart.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/charts/calendar-heat-map.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/charts/cash-flow-chart.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/charts/category-pie-chart.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/charts/chart-components.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/charts/donut-chart.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/charts/line-chart.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/charts/monthly-comparison-chart.tsx`                            | **A** — andaime, nunca esteve na main |
| `src/components/charts/pie-chart.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/charts/sparkline.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/charts/trend-line.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/clientes/ClientesTableRow.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/cobranca/EscaladaAutomatica.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/cobranca/PixQRCodeDialog.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/common/CustomFieldsRenderer.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/common/activity-feed.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/common/activity-log.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/common/alert.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/components/common/avatar-group.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/common/bank-account-selector.tsx`                               | **A** — andaime, nunca esteve na main |
| `src/components/common/card.tsx`                                                | **A** — andaime, nunca esteve na main |
| `src/components/common/command-palette.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/common/comparison-table.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/common/data-grid.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/common/date-range-selector.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/common/document-scanner.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/common/draggable-list.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/common/empty-state.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/common/error-boundary.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/common/financial-alerts.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/common/financial-goals.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/common/guided-tour.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/common/help-center.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/common/keyboard-shortcuts-help.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/components/common/keyboard-shortcuts-modal.tsx`                            | **A** — andaime, nunca esteve na main |
| `src/components/common/keyboard-shortcuts.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/common/loading-screen.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/common/loading.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/components/common/notification-center.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/common/offline-indicator.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/common/onboarding.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/common/page-header.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/common/payment-methods.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/common/pix-qrcode.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/common/protected-route.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/common/quick-filters.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/common/rich-text-display.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/common/shortcuts-help-modal.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/common/shortcuts-modal.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/common/stat-card.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/common/stat-trend.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/common/summary-cards.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/common/suspense-boundary.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/ConciliacaoBatchKpis.tsx`                           | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/ConciliacaoTransactionList.tsx`                     | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/SugestoesMatch.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/SugestoesMatchIA/ConfidenceScore.tsx`               | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/SugestoesMatchIA/DetalhesExpandidosDialog.tsx`      | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/SugestoesMatchIA/HistoricoDialog.tsx`               | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/SugestoesMatchIA/MatchCard.tsx`                     | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/SugestoesMatchIA/ScoreBadgeIA.tsx`                  | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/SugestoesMatchIA/index.tsx`                         | **A** — andaime, nunca esteve na main |
| `src/components/conciliacao/__tests__/ExtratoPreviewStep.layout-alpha.test.tsx` | **A** — andaime, nunca esteve na main |
| `src/components/configuracoes/SoundSettings.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/contabil/ExportacaoContabil.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/contabil/ExportacaoContabilPanel.tsx`                           | **A** — andaime, nunca esteve na main |
| `src/components/contas-pagar/ContaPagarRowActions.tsx`                          | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/CentroCustoDrillDown.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/CockpitCFO.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/Dashboard.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/DashboardExecutivo/MetricsCards.tsx`                  | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/DashboardExecutivo/index.tsx`                         | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/DraggableDashboard.tsx`                               | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/DraggableDashboardGrid.tsx`                           | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/FocusMode.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/HistoricoAnalisesPreditivas.tsx`                      | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/RecomendacoesMetasIA.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/SimuladorCenarios.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/SortableCard.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/StatsCardSkeleton.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/StreakCard.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/charts.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/financial-widgets.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/index.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/overview.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/quick-actions.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/recent-activity.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/recent-transactions.tsx`                              | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/stat-card.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/stats-cards.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/upcoming-bills.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/upcoming-payments.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/widgets/AnimatedMonthlyChart.tsx`                     | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/widgets/CalendarioVencimentos.tsx`                    | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/widgets/EditarMetasDialog.tsx`                        | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/widgets/HistoricoMetasDialog.tsx`                     | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/widgets/MetasFinanceiras.tsx`                         | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/widgets/ResumoRapido.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/components/dashboard/widgets/TransacoesRecentes.tsx`                       | **A** — andaime, nunca esteve na main |
| `src/components/expert/ExpertHistory.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/expert/ExpertMessages.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/expert/ExpertWelcome.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/features/budget-tracking.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/features/financial-calendar.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/features/recurring-transactions.tsx`                            | **A** — andaime, nunca esteve na main |
| `src/components/financeiro/TenantSelector.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/financial/bank-reconciliation.tsx`                              | **A** — andaime, nunca esteve na main |
| `src/components/financial/cash-flow-projection.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/components/financial/invoice-generator.tsx`                                | **A** — andaime, nunca esteve na main |
| `src/components/financial/payment-method-selector.tsx`                          | **A** — andaime, nunca esteve na main |
| `src/components/financial/recurring-transaction-manager.tsx`                    | **A** — andaime, nunca esteve na main |
| `src/components/forms/categoria-form.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/forms/checkbox.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/components/forms/cliente-form.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/forms/conta-pagar-form.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/forms/conta-receber-form.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/forms/currency-input.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/forms/date-input.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/forms/form-field.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/forms/fornecedor-form.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/forms/index.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/components/forms/input.tsx`                                                | **A** — andaime, nunca esteve na main |
| `src/components/forms/masked-input.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/lancamentos/LancamentosToolbar.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/components/layout/Sidebar.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/components/layout/auth-layout.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/layout/main-layout.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/layout/navbar.tsx`                                              | **A** — andaime, nunca esteve na main |
| `src/components/layout/responsive.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/layout/sidebar.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/components/layout/sidebar/index.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/components/mobile/PullToRefresh.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/modals/cliente-modal.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/modals/conta-pagar-modal.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/modals/conta-receber-modal.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/modals/fornecedor-modal.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/modals/index.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/components/modals/recurring-payment-modal.tsx`                             | **A** — andaime, nunca esteve na main |
| `src/components/nfe/EmissaoNFeForm.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/notifications/NotificationCenter.tsx`                           | **A** — andaime, nunca esteve na main |
| `src/components/offline/OfflineSyncPanel.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/reforma-tributaria/index.ts`                                    | **A** — andaime, nunca esteve na main |
| `src/components/reforma-tributaria/retencoes/NovaRetencaoDialog.tsx`            | **A** — andaime, nunca esteve na main |
| `src/components/reports/report-builder.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/rpa/RPADashboard.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/theme/ThemeSwitcher.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/ui/__tests__/data-table.test.tsx`                               | **A** — andaime, nunca esteve na main |
| `src/components/ui/__tests__/dropdown.test.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/ui/__tests__/modal.test.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/ui/action-feedback.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-breadcrumbs.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-button.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-calendar.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-card.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-counter.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-list.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-modal.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-select.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-tabs.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/ui/animated-tooltip.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/ui/chart-skeleton.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/compound-components.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/ui/drag-drop.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/components/ui/empty-state-illustrations.tsx`                               | **A** — andaime, nunca esteve na main |
| `src/components/ui/enhanced-empty-state.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/ui/enhanced-modal.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/error-boundary.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/feedback-banner.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/floating-action-button.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/components/ui/form-feedback.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/ui/glass-card.tsx`                                              | **A** — andaime, nunca esteve na main |
| `src/components/ui/gradient-text.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/ui/highlight-text.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/infinite-scroll.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/kpi-card.tsx`                                                | **A** — andaime, nunca esteve na main |
| `src/components/ui/loading-states.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/loading.tsx`                                                 | **A** — andaime, nunca esteve na main |
| `src/components/ui/memoized-components.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/ui/notification-badge.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/ui/notification-toast.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/ui/optimized-table.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/parallax.tsx`                                                | **A** — andaime, nunca esteve na main |
| `src/components/ui/progress-steps.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/pull-to-refresh.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/query-error-boundary.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/components/ui/render-props.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/components/ui/shake-animation.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/skeleton-loaders.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/ui/skeleton-transition.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/components/ui/skip-link.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/components/ui/sparkle-button.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/standard-modal.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/standard-sheet.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/stat-card.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/components/ui/suspense-boundary.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/ui/suspense-wrapper.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/ui/swipe-actions.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/components/ui/table-controls.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/components/ui/toast-system.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/components/ui/toast-with-undo.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/components/ui/toast.tsx`                                                   | **A** — andaime, nunca esteve na main |
| `src/components/ui/use-toast.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/components/ui/virtualized-list.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/components/ui/virtualized-table.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/components/whatsapp/WhatsAppIAPanel.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/components/wrappers/EnhancedCard.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/components/wrappers/InteractiveButton.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/wrappers/InteractivePageWrapper.tsx`                            | **A** — andaime, nunca esteve na main |
| `src/components/wrappers/SwipeableListItem.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/wrappers/SwipeableTableRow.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/components/wrappers/index.ts`                                              | **A** — andaime, nunca esteve na main |
| `src/constants/index.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/contexts/AuthContext.tsx`                                                  | **A** — andaime, nunca esteve na main |
| `src/contexts/TenantContext.tsx`                                                | **A** — andaime, nunca esteve na main |
| `src/contexts/app-context.tsx`                                                  | **A** — andaime, nunca esteve na main |
| `src/contexts/auth-context.tsx`                                                 | **A** — andaime, nunca esteve na main |
| `src/contexts/index.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/contexts/index.tsx`                                                        | **A** — andaime, nunca esteve na main |
| `src/contexts/loading-context.tsx`                                              | **A** — andaime, nunca esteve na main |
| `src/contexts/notification-context.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/contexts/query-client-provider.tsx`                                        | **A** — andaime, nunca esteve na main |
| `src/contexts/sidebar-context.tsx`                                              | **A** — andaime, nunca esteve na main |
| `src/contexts/theme-context.tsx`                                                | **A** — andaime, nunca esteve na main |
| `src/data/mockData.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useAlertas.test.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useApi.test.ts`                                            | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useAprovacoes.test.ts`                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useAuth.test.tsx`                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useBitrix24.test.ts`                                       | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useBoletos.test.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useCategorizacaoIA.test.ts`                                | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useCobrancas.test.ts`                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useConciliacao.test.ts`                                    | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useDashboard.test.ts`                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useDashboard.test.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useDashboardData.test.ts`                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useDebounce.test.ts`                                       | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useEmpresas.test.ts`                                       | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useExpertActions.test.ts`                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useFinancialData.test.ts`                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useForm.test.ts`                                           | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useInadimplenciaSegmentada.test.ts`                        | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useLocalStorage.test.ts`                                   | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useMetasFinanceiras.test.ts`                               | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useOpenFinance.test.ts`                                    | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/usePagamentosRecorrentes.test.ts`                          | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/usePagination.test.ts`                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useReguaCobranca.test.ts`                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useRelatoriosAgendados.test.ts`                            | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useReports.test.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useReports.test.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/hooks/__tests__/useToast.test.ts`                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/index.ts`                                                            | **A** — andaime, nunca esteve na main |
| `src/hooks/useApi.ts`                                                           | **A** — andaime, nunca esteve na main |
| `src/hooks/useAsync.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/hooks/useBreakpoint.ts`                                                    | **A** — andaime, nunca esteve na main |
| `src/hooks/useCRUD.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/useCashFlow.ts`                                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/useClickOutside.ts`                                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/useClientes.ts`                                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/useClipboard.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/useContasPagar.ts`                                                   | **A** — andaime, nunca esteve na main |
| `src/hooks/useContasReceber.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/hooks/useCopyToClipboard.ts`                                               | **A** — andaime, nunca esteve na main |
| `src/hooks/useCountUp.tsx`                                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/useCurrency.ts`                                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/useDashboard.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/useDashboardData.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/hooks/useDocumentTitle.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/hooks/useDuplicate.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/useEscaladaCobranca.ts`                                              | **A** — andaime, nunca esteve na main |
| `src/hooks/useEventListener.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/hooks/useExportData.ts`                                                    | **A** — andaime, nunca esteve na main |
| `src/hooks/useExportacaoContabil.ts`                                            | **A** — andaime, nunca esteve na main |
| `src/hooks/useExternalData.ts`                                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/useFavorites.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/useFilters.ts`                                                       | **A** — andaime, nunca esteve na main |
| `src/hooks/useForm.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/useFornecedores.ts`                                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/useHover.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/hooks/useIdle.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/useImportData.ts`                                                    | **A** — andaime, nunca esteve na main |
| `src/hooks/useInfiniteScroll.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/hooks/useIntegracaoNFCreditos.ts`                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/useIntersectionObserver.ts`                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/useKeyboardShortcut.ts`                                              | **A** — andaime, nunca esteve na main |
| `src/hooks/useLogSpedBitrix24.ts`                                               | **A** — andaime, nunca esteve na main |
| `src/hooks/useMediaQuery.ts`                                                    | **A** — andaime, nunca esteve na main |
| `src/hooks/useMeta.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/hooks/useNotifications.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/hooks/useOfflineSync.tsx`                                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/useOfflineSyncAdvanced.ts`                                           | **A** — andaime, nunca esteve na main |
| `src/hooks/useOnScreen.ts`                                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/useOnlineStatus.ts`                                                  | **A** — andaime, nunca esteve na main |
| `src/hooks/usePagination.ts`                                                    | **A** — andaime, nunca esteve na main |
| `src/hooks/usePixQRCode.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/hooks/usePreferences.ts`                                                   | **A** — andaime, nunca esteve na main |
| `src/hooks/useRPAFinanceiro.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/hooks/useReauth.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/useRecurringPayments.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/hooks/useRecurringTransactions.ts`                                         | **A** — andaime, nunca esteve na main |
| `src/hooks/useReports.ts`                                                       | **A** — andaime, nunca esteve na main |
| `src/hooks/useSearch.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/useSearch.tsx`                                                       | **A** — andaime, nunca esteve na main |
| `src/hooks/useSubscriptions.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/hooks/useSyncProfileToBitrix.ts`                                           | **A** — andaime, nunca esteve na main |
| `src/hooks/useTable.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/hooks/useTimers.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/useTitle.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/hooks/useToast.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/hooks/useToast.tsx`                                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/useToggle.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/hooks/useVerificarMetas.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/hooks/useVersions.ts`                                                      | **A** — andaime, nunca esteve na main |
| `src/hooks/useWindowSize.ts`                                                    | **A** — andaime, nunca esteve na main |
| `src/i18n/index.ts`                                                             | **A** — andaime, nunca esteve na main |
| `src/i18n/index.tsx`                                                            | **A** — andaime, nunca esteve na main |
| `src/i18n/locales/en-US.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/i18n/locales/pt-BR.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/integrations/__tests__/bitrix24.test.ts`                                   | **A** — andaime, nunca esteve na main |
| `src/integrations/__tests__/open-finance.test.ts`                               | **A** — andaime, nunca esteve na main |
| `src/integrations/__tests__/sefaz.test.ts`                                      | **A** — andaime, nunca esteve na main |
| `src/integrations/__tests__/supabase.test.ts`                                   | **A** — andaime, nunca esteve na main |
| `src/integrations/bitrix24/hooks.ts`                                            | **A** — andaime, nunca esteve na main |
| `src/integrations/bitrix24/index.ts`                                            | **A** — andaime, nunca esteve na main |
| `src/integrations/bitrix24/service.ts`                                          | **A** — andaime, nunca esteve na main |
| `src/lib/__tests__/toast-with-undo.test.ts`                                     | **A** — andaime, nunca esteve na main |
| `src/lib/ab-testing.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/lib/accessibility-utils.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/lib/accessibility.tsx`                                                     | **A** — andaime, nunca esteve na main |
| `src/lib/analytics-integration.ts`                                              | **A** — andaime, nunca esteve na main |
| `src/lib/analytics.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/lib/api-client.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/lib/arquitetura/__tests__/_tmp-drift.test.ts`                              | **A** — andaime, nunca esteve na main |
| `src/lib/brazilValidators.ts`                                                   | **A** — andaime, nunca esteve na main |
| `src/lib/cache.ts`                                                              | **A** — andaime, nunca esteve na main |
| `src/lib/config.ts`                                                             | **A** — andaime, nunca esteve na main |
| `src/lib/constants.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/lib/contrast-checker.ts`                                                   | **A** — andaime, nunca esteve na main |
| `src/lib/crud/index.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/lib/csvImporter.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/lib/data-transformers.ts`                                                  | **A** — andaime, nunca esteve na main |
| `src/lib/date-utils.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/lib/debounce-throttle.ts`                                                  | **A** — andaime, nunca esteve na main |
| `src/lib/dev-console.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/lib/dfc-dmpl-generator.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/lib/error-handling.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/lib/excelImporter.ts`                                                      | **A** — andaime, nunca esteve na main |
| `src/lib/export.ts`                                                             | **A** — andaime, nunca esteve na main |
| `src/lib/feature-flags.ts`                                                      | **A** — andaime, nunca esteve na main |
| `src/lib/financeSchemas.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/lib/financial-calculations.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/lib/hooks-collection.ts`                                                   | **A** — andaime, nunca esteve na main |
| `src/lib/http-client.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/lib/i18n-utils.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/lib/image-utils.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/lib/import.ts`                                                             | **A** — andaime, nunca esteve na main |
| `src/lib/interceptors.ts`                                                       | **A** — andaime, nunca esteve na main |
| `src/lib/keyboard-shortcuts.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/lib/logging.ts`                                                            | **A** — andaime, nunca esteve na main |
| `src/lib/memoization.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/lib/offline-storage.ts`                                                    | **A** — andaime, nunca esteve na main |
| `src/lib/pdf.ts`                                                                | **A** — andaime, nunca esteve na main |
| `src/lib/performance-monitoring.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/lib/performance.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/lib/print.ts`                                                              | **A** — andaime, nunca esteve na main |
| `src/lib/pwa.ts`                                                                | **A** — andaime, nunca esteve na main |
| `src/lib/query-client.tsx`                                                      | **A** — andaime, nunca esteve na main |
| `src/lib/react-query.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/lib/response-cache.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/lib/retry.ts`                                                              | **A** — andaime, nunca esteve na main |
| `src/lib/schemas.ts`                                                            | **A** — andaime, nunca esteve na main |
| `src/lib/security-utils.ts`                                                     | **A** — andaime, nunca esteve na main |
| `src/lib/sentry.ts`                                                             | **A** — andaime, nunca esteve na main |
| `src/lib/sped-ecd-generator.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/lib/sped-ecf-generator.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/lib/state-management.ts`                                                   | **A** — andaime, nunca esteve na main |
| `src/lib/storage.ts`                                                            | **A** — andaime, nunca esteve na main |
| `src/lib/testing-utils.tsx`                                                     | **A** — andaime, nunca esteve na main |
| `src/lib/toast.ts`                                                              | **A** — andaime, nunca esteve na main |
| `src/lib/toast.tsx`                                                             | **A** — andaime, nunca esteve na main |
| `src/lib/tributario/__tests__/dbg.test.ts`                                      | **A** — andaime, nunca esteve na main |
| `src/lib/tributario/__tests__/zz-fuzz.tmp.test.ts`                              | **A** — andaime, nunca esteve na main |
| `src/lib/validation.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/lib/virtualization.tsx`                                                    | **A** — andaime, nunca esteve na main |
| `src/pages/BI/components/Charts.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/pages/BI/components/ChartsSection.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/pages/BI/components/DataTable.tsx`                                         | **A** — andaime, nunca esteve na main |
| `src/pages/BI/components/Filters.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/pages/BI/components/Header.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/pages/BI/components/Metrics.tsx`                                           | **A** — andaime, nunca esteve na main |
| `src/pages/BI/components/MetricsCards.tsx`                                      | **A** — andaime, nunca esteve na main |
| `src/pages/BI/context.tsx`                                                      | **A** — andaime, nunca esteve na main |
| `src/pages/BI/hooks/useBIData.ts`                                               | **A** — andaime, nunca esteve na main |
| `src/pages/BI/index.tsx`                                                        | **A** — andaime, nunca esteve na main |
| `src/pages/ContasPagar/components/Form.tsx`                                     | **A** — andaime, nunca esteve na main |
| `src/pages/ContasPagar/components/Header.tsx`                                   | **A** — andaime, nunca esteve na main |
| `src/pages/ContasPagar/components/Stats.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/pages/ContasPagar/context.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/pages/ContasPagar/hooks/useContasPagarData.ts`                             | **A** — andaime, nunca esteve na main |
| `src/pages/ContasPagar/index.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/components/EmissaoModal.tsx`                            | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/components/Filters.tsx`                                 | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/components/Form.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/components/Header.tsx`                                  | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/components/List.tsx`                                    | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/context.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/hooks/useNFData.ts`                                     | **A** — andaime, nunca esteve na main |
| `src/pages/NotasFiscais/index.tsx`                                              | **A** — andaime, nunca esteve na main |
| `src/pages/auth/forgot-password.tsx`                                            | **A** — andaime, nunca esteve na main |
| `src/pages/auth/login.tsx`                                                      | **A** — andaime, nunca esteve na main |
| `src/pages/auth/register.tsx`                                                   | **A** — andaime, nunca esteve na main |
| `src/pages/auth/reset-password.tsx`                                             | **A** — andaime, nunca esteve na main |
| `src/pages/auth/verify-email.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/pages/clientes.tsx`                                                        | **A** — andaime, nunca esteve na main |
| `src/pages/configuracoes.tsx`                                                   | **A** — andaime, nunca esteve na main |
| `src/pages/contas-pagar.tsx`                                                    | **A** — andaime, nunca esteve na main |
| `src/pages/contas-receber.tsx`                                                  | **A** — andaime, nunca esteve na main |
| `src/pages/dashboard.tsx`                                                       | **A** — andaime, nunca esteve na main |
| `src/pages/design-system-debug/index.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/pages/error.tsx`                                                           | **A** — andaime, nunca esteve na main |
| `src/pages/fornecedores.tsx`                                                    | **A** — andaime, nunca esteve na main |
| `src/pages/loading.tsx`                                                         | **A** — andaime, nunca esteve na main |
| `src/pages/login.tsx`                                                           | **A** — andaime, nunca esteve na main |
| `src/pages/not-found.tsx`                                                       | **A** — andaime, nunca esteve na main |
| `src/pages/relatorios.tsx`                                                      | **A** — andaime, nunca esteve na main |
| `src/pages/server-error.tsx`                                                    | **A** — andaime, nunca esteve na main |
| `src/pages/unauthorized.tsx`                                                    | **A** — andaime, nunca esteve na main |
| `src/providers/app-providers.tsx`                                               | **A** — andaime, nunca esteve na main |
| `src/providers/index.ts`                                                        | **A** — andaime, nunca esteve na main |
| `src/providers/query-provider.tsx`                                              | **A** — andaime, nunca esteve na main |
| `src/router/app-router.tsx`                                                     | **A** — andaime, nunca esteve na main |
| `src/router/index.tsx`                                                          | **A** — andaime, nunca esteve na main |
| `src/router/routes.ts`                                                          | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/auth.service.test.ts`                                   | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/clientes.service.test.ts`                               | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/contas-pagar.service.test.ts`                           | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/contas-receber.service.test.ts`                         | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/database.service.test.ts`                               | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/fornecedores.service.test.ts`                           | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/notification.service.test.ts`                           | **A** — andaime, nunca esteve na main |
| `src/services/__tests__/storage.service.test.ts`                                | **A** — andaime, nunca esteve na main |
| `src/services/access-control.service.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/services/access-control.service.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/services/analytics.service.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/services/audit-log.service.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/services/auth.service.ts`                                                  | **A** — andaime, nunca esteve na main |
| `src/services/backup.service.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/services/bank-integration.service.ts`                                      | **A** — andaime, nunca esteve na main |
| `src/services/categorias.service.ts`                                            | **A** — andaime, nunca esteve na main |
| `src/services/clientes.service.ts`                                              | **A** — andaime, nunca esteve na main |
| `src/services/contas-pagar.service.ts`                                          | **A** — andaime, nunca esteve na main |
| `src/services/contas-receber.service.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/services/dashboard.service.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/services/database.service.ts`                                              | **A** — andaime, nunca esteve na main |
| `src/services/error-tracking.service.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/services/error-tracking.service.tsx`                                       | **A** — andaime, nunca esteve na main |
| `src/services/export.service.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/services/feature-flags.service.ts`                                         | **A** — andaime, nunca esteve na main |
| `src/services/fornecedores.service.ts`                                          | **A** — andaime, nunca esteve na main |
| `src/services/import.service.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/services/index.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/services/invoice.service.ts`                                               | **A** — andaime, nunca esteve na main |
| `src/services/notification.service.ts`                                          | **A** — andaime, nunca esteve na main |
| `src/services/projection.service.ts`                                            | **A** — andaime, nunca esteve na main |
| `src/services/reconciliation.service.ts`                                        | **A** — andaime, nunca esteve na main |
| `src/services/recurring-payments.service.ts`                                    | **A** — andaime, nunca esteve na main |
| `src/services/report.service.ts`                                                | **A** — andaime, nunca esteve na main |
| `src/services/seo.service.ts`                                                   | **A** — andaime, nunca esteve na main |
| `src/services/storage.service.ts`                                               | **A** — andaime, nunca esteve na main |
| `src/services/tributario.service.ts`                                            | **A** — andaime, nunca esteve na main |
| `src/services/websocket.service.ts`                                             | **A** — andaime, nunca esteve na main |
| `src/styles/animations.css`                                                     | **A** — andaime, nunca esteve na main |
| `src/styles/base.css`                                                           | **A** — andaime, nunca esteve na main |
| `src/styles/components.css`                                                     | **A** — andaime, nunca esteve na main |
| `src/styles/tokens.css`                                                         | **A** — andaime, nunca esteve na main |
| `src/styles/utilities.css`                                                      | **A** — andaime, nunca esteve na main |
| `src/test/test-utils.tsx`                                                       | **A** — andaime, nunca esteve na main |
| `src/test/unit/finance.test.ts`                                                 | **A** — andaime, nunca esteve na main |
| `src/types/database.ts`                                                         | **A** — andaime, nunca esteve na main |
| `src/types/index.ts`                                                            | **A** — andaime, nunca esteve na main |
| `supabase/functions/__tests__/analise-preditiva.test.ts`                        | **A** — andaime, nunca esteve na main |
| `supabase/functions/__tests__/bitrix24-webhook.test.ts`                         | **A** — andaime, nunca esteve na main |
| `supabase/functions/__tests__/categorizar-despesa.test.ts`                      | **A** — andaime, nunca esteve na main |
| `supabase/functions/__tests__/conciliacao-ia.test.ts`                           | **A** — andaime, nunca esteve na main |
| `supabase/functions/create-test-admin/index.ts`                                 | **A** — andaime, nunca esteve na main |
| `supabase/functions/debug_temp.ts`                                              | **A** — andaime, nunca esteve na main |
| `supabase/functions/decidir-regime/logic_test.ts`                               | **A** — andaime, nunca esteve na main |

## F3c — os 8 arquivos que a linha do commit cortou

Apagados pelo `2e046a2054` (#1492, substituto nativo do Bitrix). O nome não cabia na linha resumida do commit anterior, então ficam aqui um a um. Todos abertos: o substituto nativo do Bitrix os substituiu por tabela própria no Supabase.

| Arquivo                                               | Veredito                                                                               |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `src/pages/Bitrix24.tsx`                              | **A** — tela substituída por `src/pages/RegistroOperacional.tsx` (na main)             |
| `src/pages/__tests__/Integracoes.tab-bitrix.test.tsx` | **A** — a aba Bitrix de Integrações saiu junto com o Bitrix nativo                     |
| `supabase/functions/_shared/bitrix-estagios.ts`       | **A** — estágios agora em `registro_operacional_estagios` (migration `20261229203000`) |
| `supabase/functions/bitrix24-sync/index.test.ts`      | **A** — o sincronizador de bitrix24 saiu; o registro passa a ser nativo                |
| `supabase/functions/bitrix24-sync/schema.ts`          | **A** — mesmo motivo                                                                   |
| `supabase/functions/bitrix24-sync/bitrix-client.ts`   | **A** — mesmo motivo                                                                   |
| `supabase/functions/bitrix24-sync/normalizar.ts`      | **A** — mesmo motivo                                                                   |
| `supabase/functions/bitrix24-sync/upsert.ts`          | **A** — mesmo motivo                                                                   |

## F3d — última migration apagada

| Arquivo                                                                   | Veredito                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `supabase/migrations/20261224003500_cleanup_old_cron_logs_purge_real.sql` | **A** — apagada em `29aa52136` (#1383, 25/12, "destrava o prod-migrate sem apagar o histórico do agendador"). É substituída por `20261226230100_cleanup_old_cron_logs_nao_apaga.sql`, que está na main e faz a limpeza **sem** apagar o histórico. A remoção foi a correção, não a perda |

## Itens com veredito

| ID   | Fonte | Origem                                                                  | O que faz                                                                                                           | Veredito                                    | Evidência                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Destino                               |
| ---- | ----- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| G001 | F1    | PR #1515 / `copilot/fix-e266-bloqueio-por-chave-301230-0940`            | Bloqueio de chave PIX do Singu pela chave; e faz `nf.autorizada` chegar ao destino `supply`                         | **C** — terminar                            | Substituída pela #1520 (`53f9297`). E266 testado 6/6; E272 4/4; ambas com volta provada no cluster de reprodução. Fechada com tag `arquivo/2026-12-30/pr1515-81c9776`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | #1520 `53f929755`                     |
| G002 | F1    | PRs #1503, #1512, #1514 (Asaas entra uma vez no caixa)                  | Extrato deixa de ser chamado por `PERFORM`; webhook Asaas não duplica o dinheiro                                    | **A** — já está na main, igual ou melhor    | Main `20261231200000_asaas_entra_uma_vez_no_caixa.sql`: `extrato_do_banco_liga(p_trx public.transacoes_bancarias)` linha 72 e `lancamento_encontra_extrato(p_mov public.movimentacoes)` linha 100 (corpo comum, #1514 aplicado); despacho por `TG_TABLE_NAME` linhas 349–353 (#1503 aplicado). Webhook `asaas-webhook/index.ts`, teste e `types.ts` **byte-idênticos** à #1512. Volta equivalente (549 linhas, só o número muda). Teste na main tem `plan(43)` contra `plan(40)` da #1512 — superconjunto                                                                                                                                                                                                                                                                                 | —                                     |
| G003 | F1    | PRs #1268, #1326, #1458, #1445, #1488 (substituição nativa do Bitrix24) | Registro operacional + módulo de tarefas no lugar do Bitrix24; fase 4 apaga as colunas e tabelas `bitrix_*` inertes | **A** — já está na main, igual ou melhor    | Main `20261229203000_bitrix24_substituicao_nativa.sql` cria `public.registro_operacional` (l.37) e `public.registro_operacional_eventos` (l.114); `20261229203500_g35_isencao_acesso_auditoria.sql` e `20261228110000_g35_isencao_acesso_auditoria.sql` (isenção de retenção); `20261229203600_vw_navegacao_7d.sql`; `src/pages/RegistroOperacional.tsx` presente. Os 8 arquivos das PRs têm outros nomes na main, o conteúdo chegou                                                                                                                                                                                                                                                                                                                                                      | —                                     |
| G004 | F2    | ramo `claude/infra-branch-hygiene-261213-0900` (PR #991)                | `.github/workflows/branch-hygiene-audit.yml`, `scripts/ci/branch-podaveis.mjs` + teste unitário                     | **D** — planejado e nunca iniciado          | `git cat-file -e origin/main:.github/workflows/branch-hygiene-audit.yml` → ausente; `scripts/ci/branch-podaveis.mjs` → ausente; `scripts/ci/branch-podaveis.unit.mjs` → ausente. 438 linhas novas                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | terminar (fluxo é `claude/`, não meu) |
| G005 | F2    | ramo `copilot/fix-fin18-bitrix-campos-minimos-261215-1810` (PR #1128)   | `_shared/bitrix-ip.ts` — IP de saída do Bitrix centralizado para as edge functions                                  | **A** — já está na main                     | `git cat-file -e origin/main:supabase/functions/_shared/bitrix-ip.ts` → **existe**, e é usado por `registro-operacional/index.ts` (mais o teste `bitrix-ip_test.ts`). Chegou pela #1196                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | —                                     |
| G006 | F2    | ramo `copilot/fix-volta-1472-3012312150` (PR #1505), 1º arquivo         | Volta de 105 linhas da `20261229191300` (desfazer pagamento e cadastro do Singu)                                    | **A** — já está na main, idêntica           | `diff` byte a byte: `supabase/volta/20261229191300_desfazer_pagamento_e_cadastro_do_singu.volta.sql` na #1505 = 105 linhas, na main = 105 linhas, **idênticas**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | —                                     |
| G007 | F2    | ramo `copilot/fix-volta-1472-3012312150` (PR #1505), 2º arquivo         | Volta de 67 linhas da `20261229191400_fornecedor_cadastrado_para_pagar`                                             | **E** — **não resgatar**                    | `compara-funcoes.py`: **SOME 6 funções** (`chave_documento`, `chaves_do_cadastro`, `documento_normalizado`, `fornecedor_guarda_chaves`, `nome_normalizado`, `recebedor_digitado`). Em produção hoje: **8 funções** usam as normalizadoras (`buscar_fornecedor_do_singu`, `usar_fornecedor_do_singu`, `contas_pagar_alcada_aprovacao`, `chaves_do_recebedor`, `singu_empresa`, `singu_chave_pix`, `chave_pix_comparavel`, `contas_pagar_registro_da_alcada`), gatilho `trg_fornecedor_guarda_chaves` em `fornecedores`, `private.fornecedor_chaves` = **13 linhas**, `exigencia_fornecedor_registro` = **8 linhas**. A `20261229191400` **não existe no repositório** e **não está registrada em produção**: a volta desfaria trabalho entregue depois, inclusive o de alçada de pagamento | tag `arquivo/2026-12-30/copilot/fix-volta-1472-3012312150` = `8d6ace9d1`, conferida no remoto |
| G008 | F2    | ramo `claude/chore-remove-orfaos-261213-2313`                           | Apaga 10 arquivos "órfãos" (791 linhas)                                                                             | **E** — **não resgatar**, apaga código vivo | Dois dos 10 existem na main **e estão em uso**: `QuickCreateModal.hooks.tsx` é importado por `src/components/layout/sidebar/QuickCreateButton.tsx` linha 7 (`useQuickCreate`) — apagar quebra o botão Criar da barra lateral; `tributario/calculadora/schemas.ts` é importado por **5** arquivos (inclusive `useContasPagar.ts` e `useContasReceber.ts`). Os outros 8 já foram apagados na main por commits posteriores                                                                                                                                                                                                                                                                                                                                                                   | tag `arquivo/2026-12-30/claude/chore-remove-orfaos-261213-2313` = `5d2b7ead1`, conferida no remoto. Medicao nova: dos 10 arquivos, **8 ja foram apagados da main**; so os 2 vivos acima seriam afetados |
| G009 | F5    | migration `20251231124502_161fd0f2` (commit `e966976d3`) | `public.get_webauthn_credential_by_email` com veredito **E** | **A** — código morto, não quebra nada | Medi em produção (leitura): `pg_proc` → a função **não existe em schema nenhum**; `has_function_privilege` → `does not exist`, então não dá para executar nem vazar nada; `public.webauthn_credentials` e `auth.webauthn_credentials` existem com **0 linhas**. No front, `src/hooks/useWebAuthn.ts:21` tem `WEBAUTHN_SERVER_VERIFICATION_DISPONIVEL = false` e o caminho que chama a RPC (linha 245) começa com `if (!WEBAUTHN_SERVER_VERIFICATION_DISPONIVEL) return` — **falha fechado**, o login por biometria nunca esteve ligado. CORREÇÃO DO MEU LAUDO ANTERIOR: eu tinha marcado **E** por ler só o corpo da migration; o corpo é inseguro de verdade (`SECURITY DEFINER` sem checar quem chama, filtra só por `p_email`), por isso **não pode ser republicado como está**, mas como não está aplicado não há exposição | não fazer nada; se um dia ligarem o WebAuthn, a RPC nasce com `auth.uid()` obrigatório |
| G010 | F4    | `src/components/reforma-tributaria/ExportacaoSPED.tsx` linhas 56–60 | PER/DCOMP (Pedido de Restituição/Compensação) na tela de exportação | **B** — parte da tela consertada; falta o gerador | O módulo existe e está ligado: tabela `public.per_dcomp` **existe em produção** (0 linhas), `src/hooks/usePerDcomp.ts` faz ler/criar/editar, e `PerDcompPanel.tsx` + `PerDcompTable/FormDialog/Stats` estão em uso. **Consertado na PR #1523** (`55cd60059`): o card dizia "Em breve" e não fazia nada — agora leva à tela `/tributario/per-dcomp` com o selo "Abrir tela". **Falta**: o gerador do arquivo para importar no PER/DCOMP da RFB (`grep` em `src/lib` → nada) | **falta o gerador** do arquivo PER/DCOMP (G010 continua aberto nessa parte) |
| G011 | F4    | `src/lib/sped-generator/efd-contribuicoes.ts` linha 18 | EFD-Contribuições | **B** — gerador entregue, aguardando juntar | O card dizia `disponivel: true` e o gerador só emitia abertura/fechamento. **Consertado na PR #1524** (`9e1d38c29`): agora escreve C100/C170/C190 por operação, M200/M210 com o PIS/COFINS somado, e o 9900 passou a ser contado do próprio arquivo (antes era fixo em `0000|1`, o que já seria rejeitado). Teste 8/8. O aviso "sem lançamentos" saiu da tela. **Falta**: validar o arquivo no PVA da RFB, que não dá para rodar daqui | validar no PVA da RFB com uma competência real |
| G012 | F6    | `dinheiro.md` §2, §3, §4 — 4 ramos de 29/12 (`dinheiro-chave`, `dinheiro-r13liga`, `dinheiro-r13desliga`, `dinheiro-recusa`) | Chave do Champions no `eventos-inbox`, ligar/desligar a regra R-13, alertas de compra | **C** — **estavam só no disco; resgatados hoje** | `git rev-parse refs/heads/<ramo>` existia e `origin/<ramo>` **não existia** nos 4: nenhum backup no GitHub. `git branch -r --contains` → **0** continham `origin/main`, ou seja, nada estava incorporado. Enviei os 4 e criei 6 tags `arquivo/2026-12-30/...` (conferido: local == remoto nos 4). O `dinheiro-recusa` (#1491) **já estava na main**: 4 dos 5 arquivos byte-idênticos e o 5º está **melhor** na main (corrigiu a ordem do `user_empresas` no teste). Faltam PRs para os 3 restantes | abrir PR de cada um |
| G013 | F6    | `dinheiro.md` §4 — PR #1490 / `claude/feat-registro-e-indicadores-261229-1250` | Migration do Bitrix nativo (304 linhas) e porta de indicadores 360 do Finance (335 linhas) + teste | **A** — já está na main, **melhorada** | A #1490 foi fechada como "absorvida na #1492". Conferi por hash SHA-256: `20261229194000` → main `20261229203000`, **hash idêntico** (`92bb5050…`). A porta de indicadores ficou **345 linhas** (não 335): a main corrigiu um bug real medido em produção — `competencia` está **nula em 100%** das apurações, então o item P04.F6.I01 **nunca aparecia**; agora cai para `ano`/`mes`. O teste foi de `plan(41)` para `plan(43)`, com 2 asserções novas, inclusive o caso do banco de verdade | — |
| G014 | F6    | `dinheiro.md` §9, §10, §11 — devolução do Estoki, meta do Supply, produtos-sync | Trabalho **privado de outro repositório** (Estoki_V2, Supply_V2) | **F** — bloqueado, não é meu escopo | A meta do Supply está declarada **NÃO PROVADA**: "a prova de quem pode mudar recusou TODOS, até o administrador" — quem aplicasse confiando nela levaria um defeito para produção. A devolução do Estoki só tem prova de papel (16/16). São de outro chat; registrado aqui para não se perder, **não resgueto** | avisar o chat do Supply/Estoki |
| G015 | F1 | PR #1511 `copilot/fix-bitrix24-fase4-renumera-3012310250` (`1ac98cbbd`) | Fase 4 do Bitrix que apagaria 7 tabelas e 16 colunas | **E** — recusada em definitivo, nao resgatar | Apaga estrutura: linha 114 `DROP COLUMN`, 169 `DELETE FROM bitrix_field_mappings`, 173 `DROP TABLE ... CASCADE`. Medicao do coordenador em producao: 7 tabelas e 16 colunas. Regra do dono, sem excecao: Bitrix aposentado nao se apaga. Fechada em 30/12 com tag `arquivo/2026-12-30/copilot/fix-bitrix24-fase4-renumera-3012310250` conferida no remoto | — |

## O que foi provado nesta sessão

- **452 PRs fechadas sem juntar**: 0 com a cabeça perdida (363/363 recuperadas por `refs/pull/N/head`).
- **Asaas** (#1503/#1512/#1514): conteúdo de volta na main, com **mais** asserção de teste do que a PR trazia.
- **Bitrix24** (#1268/#1326/#1458/#1445/#1488): conteúdo de volta na main sob outros números de migration.
- **E272** (a caixa de saída vazia do kit): causa medida em produção — nenhum destino assina `nf.autorizada`, então `eventos_publicar` devolve `'sem_destino_ativo'` e a nota não vira aviso. A correção estava abandonada dentro da #1515 e foi resgatada para a #1520.

## Perguntas para o dono

Nenhuma até aqui: o que encontrei tem regra clara.

## Andamento

- [x] F1 Entregas — 452 varridas, recuperadas, comparadas por conteúdo
- [x] F2 Git — 100 ramos de trabalho (`copilot/` + `claude/`) comparados por conteúdo contra a main; G004 é o único achado real aberto
- [x] F3 Apagado — 19 commits com deleção desde 1º/11; os 5 de limpeza têm substituto na main (CatalogoTab → `catalogo/CatalogoEstrategiasTab.tsx` + schema + 4 testes); 0 reverts de trabalho alheio; `usePrefetchRoutes.tsx` é falso alarme (`usePrefetchRoutes.ts` existe)
- [x] F4 Desligado — 112 arquivos sem importador no primeiro corte, **1** só depois de contar `lazy()` e `routes/` (e é `.spec.tsx`, teste). Zero tela "em breve" falsa tirando o SPED: **G010** (PER/DCOMP some do seletor apesar de operar) e **G011** (EFD-Contribuições marcado disponível mas só gera cabeçalho). `console-guard` está carregado em `main.tsx`. Os `enabled: false` dos hooks Bling são corretos (só buscam com filtro preenchido)
- [x] F5 Banco — 517 funções de produção conferidas uma a uma contra as migrations: **0 escritas fora do repositório**. 50 estão no repositório e ausentes em produção: 49 são legado sem chamador (superadas), **1 é o G009**. O repositório também cita 102 "nomes" que não são função (palavra solta em comentário, ex. `into`, `then`, `extrato_do_banco_liga`) — não são trabalho perdido
- [x] F6 Planejado — `dinheiro.md` lido inteiro. O risco maior não era plano: eram **4 ramos que só existiam no disco**, agora no GitHub com tag. Os "PRONTAS, espera a vez" foram conferidos por conteúdo: **#1491 e #1490 estão na main** (a #1490 melhorada, com bug real corrigido). Sobram 3 ramos para abrir PR (G012) e 3 itens de outro repositório (G014)
- [ ] `garimpo_confere.py`
