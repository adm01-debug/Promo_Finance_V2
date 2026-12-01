# 03 — Achados

> Auditoria de QA somente leitura — 2026-11-22, `main` em `2c2486f`.
> Agrupados por causa raiz. Um problema com dez ocorrências é **um** achado com dez locais.

## Como ler

- **Severidade** — Crítica: perda ou vazamento de dado, falha de segurança, fluxo principal quebrado · Alta: função importante falha ou dá resultado errado · Média: funciona com defeito ou fragilidade · Baixa: acabamento e higiene.
- **Confiança** — `confirmado` (evidência direta, lida ou executada) · `hipótese` (não foi possível fechar; o que falta está dito).
- **Modo** — `EXECUTADO` (comando/consulta rodada, saída observada) · `RASTREADO` (caminho seguido pelo código, sem executar).
- **Calibragem de severidade**: há **1 empresa e 3 usuários** em produção hoje (medido). Furo de isolamento entre empresas é, portanto, **risco latente** — vira dano no dia em que entrar a segunda empresa. Onde isso muda a nota, está dito no achado.

---

## Grupo A — Isolamento multi-empresa: cada tabela inventou o seu próprio jeito

### ACH-DB-01 · O projeto tem uma regra de isolamento e 58 tabelas que não a seguem

- **Camada**: banco de dados · **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: consulta cruzando `information_schema.columns` com `pg_policies` no projeto `bwwbeyolnnzppeuhgkcd` retorna **58 tabelas que têm coluna `empresa_id` e nenhuma policy mencionando `empresa_acessivel()`**. Entre elas, tabelas de dinheiro: `movimentacoes`, `transferencias`, `notas_fiscais`, `nfe_recebidas`, `faturamento_mensal`, `folha_pagamento`, `plano_contas`, `contratos`, `acordos_parcelamento`, `anexos_financeiros`, `auditoria_financeira`, `execucoes_cobranca`, `historico_cobranca`, `divergencias_conciliacao`, `pedidos_compra`, `fornecedores`, `clientes`.
- **Regra violada**: `AGENTS.md` seção 4 — "Isolamento por `empresa_id` (policies: `empresa_acessivel(empresa_id)`)".
- **O que existe no lugar**: quatro padrões diferentes, todos escritos à mão, tabela a tabela:
  1. `empresa_membro_ativo(empresa_id)` — ex.: `clientes`, `notas_fiscais`
  2. `empresa_id IN (SELECT empresa_id FROM user_empresas WHERE user_id = uid() AND ativo)` — ex.: `movimentacoes`, `transferencias`, `plano_contas`, `contratos`, `faturamento_mensal`, `folha_pagamento`
  3. `EXISTS (SELECT 1 FROM user_empresas ue WHERE ue.user_id = uid() AND ue.empresa_id = <tabela>.empresa_id)` — ex.: `anexos_financeiros`, `nfe_recebidas`
  4. `uid() = user_id`, **ignorando `empresa_id`** — ex.: `fornecedores`
- **Causa raiz**: não há um predicado único e obrigatório de isolamento. Cada migration resolveu o problema do seu jeito, e nada no CI recusa um padrão novo. `empresa_acessivel()` existe como regra escrita, mas não como regra aplicada.
- **Impacto no negócio**: não dá para afirmar, olhando o banco, que o dado de uma empresa não aparece para outra — seria preciso reler 621 policies uma a uma. Quando a segunda empresa entrar, o risco de uma ver os números da outra é real e difícil de detectar.
- **Caminho de correção**: ver etapas 001–014 em `04-PLANO.md` (padronizar o predicado, uma tabela por etapa, começando pelas de dinheiro, e só depois plantar o gate no CI).

### ACH-DB-02 · `clientes`: onze policies somadas, e a mais frouxa manda

- **Camada**: banco de dados · **Severidade**: Alta (seria Crítica com mais de uma empresa) · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência** (`SELECT ... FROM pg_policies WHERE tablename='clientes'`, 11 policies para `{authenticated}`):
  - `clientes_tenant_select`, `clientes_tenant_insert`, `clientes_tenant_update`, `clientes_tenant_delete` → `((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id))`
  - `clientes_owner_select` / `_update` / `_delete` → `(uid() = user_id)`
  - `clientes_grupo_select` → exige `empresa_id IS NOT NULL` e pertencimento
  - `Operacional+ can manage clientes` → `has_any_role(...) AND empresa_membro_ativo(empresa_id)`
- **Causa raiz**: em Postgres, **policies permissivas são somadas com OR** — basta uma passar. As quatro policies `tenant_*` aceitam `empresa_id IS NULL`, então **qualquer usuário logado pode ler, alterar e apagar cliente sem empresa**, e as `owner_*` permitem alcançar o cliente só por ter sido quem o criou, mesmo depois de sair da empresa. A policy rigorosa (`clientes_grupo_select`) não protege nada, porque as frouxas já liberaram.
- **Explorável hoje?** Parcialmente: `SELECT count(*) FROM clientes WHERE empresa_id IS NULL` → **0**. Não há cliente órfão agora. Mas `clientes_tenant_insert` **permite criar um** com `empresa_id` nulo, e a partir daí ele fica visível e apagável por todos. O caminho de exploração está aberto; só não foi usado.
- **Impacto no negócio**: um cadastro de cliente criado sem empresa fica à vista de todo mundo que tem login — e pode ser apagado por qualquer um deles, sem deixar dono.
- **Caminho de correção**: etapas 003–005.

### ACH-DB-03 · `fornecedores`: colega da mesma empresa não enxerga o fornecedor do outro

- **Camada**: banco de dados / regra de negócio · **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: as 4 policies (`fornecedores_owner_select`/`_insert`/`_update`/`_delete`) usam **apenas** `(uid() = user_id)`. A tabela **tem** coluna `empresa_id`, e `SELECT count(*) FROM fornecedores WHERE empresa_id IS NOT NULL` → **0**: nenhum dos 5 fornecedores cadastrados tem empresa preenchida.
- **Causa raiz**: a tabela nasceu no modelo "cada usuário tem seus dados" e nunca foi migrada para o modelo multi-empresa que o resto do sistema usa. A coluna `empresa_id` foi adicionada e ficou sem uso.
- **Impacto no negócio**: **este é um defeito de hoje, não de amanhã.** Com 3 usuários na mesma empresa, o fornecedor que um cadastra é invisível para os outros dois — cada um precisa recadastrar. Duplica fornecedor, duplica pagamento e trava a conciliação.
- **Caminho de correção**: etapas 006–008 (preencher `empresa_id` dos 5 registros, trocar o predicado, manter compatibilidade de leitura durante a transição).

### ACH-DB-04 · Dois vocabulários de papel no mesmo enum, e cada tabela escolhe um

- **Camada**: banco de dados / autorização · **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: `app_role` tem 8 valores — `admin, manager, operator, viewer, financeiro, operacional, visualizador, contador` — onde `manager`≈`financeiro`, `operator`≈`operacional`, `viewer`≈`visualizador`. As policies não concordam sobre qual usar:
  - `query_telemetry`: `SELECT` exige `has_role(uid(), 'manager')`; `INSERT` aceita `admin`, `manager` ou `operator`
  - `clientes` e `notas_fiscais`: `has_any_role(uid(), ARRAY['admin','financeiro','operacional'])`
  - `notas_fiscais_tenant_delete`: `has_role(uid(),'admin') OR has_role(uid(),'manager')`
  - `anexos_financeiros`: `ue.role = ANY (ARRAY['admin','financeiro','operacional'])`
- **Causa raiz**: o enum foi estendido com os rótulos em português sem aposentar os em inglês, e as policies novas passaram a usar os novos sem reescrever as antigas.
- **Impacto no negócio**: a permissão de uma pessoa muda conforme a tela. Quem é `financeiro` consegue gerenciar clientes e notas, mas **não** consegue ver telemetria (que pede `manager`); quem é `manager` apaga nota fiscal mas não gerencia cliente. Ninguém consegue responder "o que o papel X pode fazer" sem abrir as 621 policies.
- **Caminho de correção**: etapas 015–024 (mapear papel a papel, consolidar em um vocabulário, migrar as policies em lotes por domínio e só então remover os rótulos mortos do enum).

---

## Grupo B — Trilhas de auditoria e registros que o próprio usuário pode forjar

### ACH-DB-05 · Qualquer usuário logado escreve na trilha de auditoria

- **Camada**: banco de dados / segurança · **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: policy `System can insert audit logs` em `audit_logs` — `cmd = INSERT`, `roles = {authenticated}`, `with_check = true`. A tabela tem **432 registros**.
- **Causa raiz**: a policy foi escrita para o código do servidor ("System can insert"), mas concedida ao papel `authenticated`, que é o do navegador do usuário. Sem `with_check` nenhum, não há sequer a exigência de que o `user_id` da linha seja o de quem escreve.
- **Impacto no negócio**: a trilha que deveria provar quem fez o quê pode receber linha inventada por qualquer pessoa com login — inclusive em nome de outra. Uma auditoria apoiada nessa tabela não se sustenta.
- **Caminho de correção**: etapa 025.

### ACH-DB-06 · `auditoria_financeira` aceita registro apontando para qualquer empresa

- **Camada**: banco de dados / integridade · **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: policy `auditoria_user_insert` — `cmd = INSERT`, `with_check = (uid() = user_id)`. Valida só a autoria; **não valida `empresa_id`**, embora a policy de leitura (`auditoria_financeira_empresa_select`) filtre justamente por `empresa_id`.
- **Causa raiz**: a regra de escrita e a de leitura foram escritas em momentos diferentes, com critérios diferentes.
- **Impacto no negócio**: um usuário pode gravar registro de auditoria financeira carimbado com a empresa de outro — e esse registro aparecerá no relatório da empresa errada.
- **Caminho de correção**: etapa 026.

### ACH-DB-07 · Tabela de erros de front aberta para a internet inteira

- **Camada**: banco de dados / abuso · **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: policy `frontend_error_anon_insert` em `frontend_error_logs` — `cmd = INSERT`, `roles = {anon}`, `with_check = true`. A tabela tem 1 registro. Existe um cron `monitorar-erros-frontend` a cada 30 min lendo essa tabela.
- **Causa raiz**: para registrar erro de usuário deslogado, abriu-se `INSERT` para `anon` sem limite de volume, tamanho ou formato.
- **Impacto no negócio**: qualquer pessoa com a URL pública do projeto pode encher a tabela — custo de armazenamento, alerta afogado em ruído e erro real escondido no meio.
- **Caminho de correção**: etapa 027.

---

## Grupo C — Fornecimento de dependências e build

### ACH-INF-01 · Um quinto do build vem de um registry privado de terceiro

- **Camada**: infraestrutura / cadeia de suprimentos · **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: `grep -cE 'https://europe-west[0-9]+-npm\.pkg\.dev' bun.lock` → **209**, de **1.072** entradas no lock (19,5%). Os endereços apontam para `europe-west4-npm.pkg.dev/lovable-core-prod/sandbox-npm-cache` e `europe-west1-npm.pkg.dev` — Artifact Registry do Lovable, não o npm público. Prova de que é o lock que fixa isso, e não a rede: `curl` ao mesmo pacote em `registry.npmjs.org` devolve **HTTP 200**, enquanto ao host do Lovable devolve **403 no CONNECT**; e a instalação **completa com 661 pacotes** quando feita sem as URLs do lock (`bun install --registry https://registry.npmjs.org`, em cópia isolada).
- **Causa raiz**: o `bun.lock` foi gerado dentro do ambiente da Lovable, que serve um cache próprio de pacotes, e esses endereços ficaram gravados no arquivo versionado.
- **Impacto no negócio**: a montagem do sistema depende de um servidor de outra empresa. Se esse cache sair do ar, mudar de permissão ou for desligado, o projeto deixa de compilar em qualquer máquina nova e em qualquer CI — e 209 pacotes passam a vir de uma fonte que o dono não controla nem audita.
- **Precisa de aprovação humana**: sim (mexe em lockfile e no build).
- **Caminho de correção**: etapas 028–030.

### ACH-INF-02 · Só o `bun` consegue instalar o projeto

- **Camada**: infraestrutura · **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: `npm install` aborta com `TypeError: Cannot read properties of null (reading 'edgesOut')` — medido no contêiner da auditoria, em 2026-11-23 —; o log mostra a resolução parando em `xlsx@file:vendor/xlsx-0.20.3.tgz`. Não existe `package-lock.json`. O tarball está versionado: `vendor/xlsx-0.20.3.tgz`, 2,4 MB.
- **Causa raiz**: dependência vendorizada por caminho de arquivo (provavelmente para fugir das versões vulneráveis de `xlsx` no npm) combinada com um bug de resolução do npm.
- **Divergência na documentação**: o gerenciador está declarado em três lugares, de dois jeitos — `docs/agentes/mapa-repo.md:40` afirma "Bun é o gerenciador (`bun.lock`; sem `package-lock.json`)", enquanto `README.md:24` instrui `npm install # ou: bun install` e `CONTRIBUTING.md:70-78` lista "npm 10+" como requisito e manda rodar `npm install` (e `npm run dev` nos scripts úteis). `package.json` não tem campo `packageManager`, então nada no repositório impõe a escolha.
- **Impacto no negócio**: qualquer ambiente, pessoa ou ferramenta que siga o `README` e use `npm` não consegue montar o projeto. Prende o time a um único gerenciador, sem isso estar escrito em um só lugar.
- **Caminho de correção**: etapa 031 — alinhar `README.md`, `docs/agentes/mapa-repo.md` e `CONTRIBUTING.md` (requisitos, instalação e scripts úteis) na mesma instrução e travar o gerenciador com `packageManager`; **não** trocar a vendorização. A conclusão sobre `npm` vale para o ambiente testado (contêiner da auditoria), não para qualquer máquina.

---

## Grupo D — Funções e views do banco

### ACH-DB-08 · Uma função com privilégio elevado sem `search_path` fixo

- **Camada**: banco de dados / segurança · **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Evidência**: entre as **170** funções `SECURITY DEFINER` de `public`, exatamente uma tem `proconfig IS NULL`: `gerar_lancamento_contabil_automatico()`. As outras 169 fixam `search_path`.
- **Divergência com a cadeia de migrations (registrada)**: a função **não existe** numa base recriada do zero a partir de `supabase/migrations`. `20261027120000_transferencias_movimentacao_bilateral.sql:375` ainda a recria, mas `20261112023354_contabilizacao_automatica_movimentacoes.sql:148-149` dropa o gatilho `trigger_gerar_contabilidade` e depois a própria função (`DROP FUNCTION IF EXISTS public.gerar_lancamento_contabil_automatico()`). Ou seja: produção tem um objeto que a cadeia versionada remove — é drift, não uma função esquecida no lote de `search_path`.
- **Causa raiz**: as duas coisas somadas — a função ficou fora do lote em que o `search_path` foi padronizado e o `DROP` da migração de contabilização não foi aplicado em produção.
- **Impacto no negócio**: função que roda com privilégio de dono e resolve nomes de tabela pelo caminho de busca de quem chama — abre espaço para desviar a contabilização automática para outro objeto. Se o gatilho antigo ainda existir em produção, ele continua disparando esse código.
- **Precisa de aprovação humana**: sim (DDL em produção).
- **Caminho de correção**: etapa 032 — antes de qualquer `DROP` em produção, conferir `pg_trigger` (se `trigger_gerar_contabilidade` ainda existe e aponta para a função) e só então decidir entre dropar os dois ou fixar `search_path` na função enquanto ela existir.

### ACH-DB-09 · View materializada fora do controle de acesso

- **Camada**: banco de dados / segurança · **Severidade**: Média · **Confiança**: hipótese (o `GRANT` efetivo em produção não foi medido) · **Modo**: EXECUTADO
- **Evidência**: `mv_performance_alerts_weekly` é a única relação de `public` do tipo view sem `security_invoker` ("NÃO DEFINIDO"); as outras 17 views têm `security_invoker` `on`/`true`. É atualizada pelo cron `refresh-performance-alerts-weekly` (domingos, 1h).
- **O que já está versionado**: o acesso direto foi revogado duas vezes — na criação (`20260712194623_...:48-49`) e no hardening (`20260827101000_hardening_views_pii_rpcs.sql:51-58`), que faz `REVOKE ALL ... FROM PUBLIC, anon, authenticated` e `GRANT SELECT ... TO service_role`. Nenhuma migration posterior devolve `SELECT` para `anon`/`authenticated` (conferido varrendo as migrations que citam a view).
- **Causa raiz**: view materializada não aceita `security_invoker` no Postgres — por isso consulta a tabela base com o privilégio do dono, **ignorando a RLS**. A proteção, aqui, só pode vir do `GRANT`.
- **O que falta medir**: os privilégios **efetivos** em produção. `information_schema.role_table_grants` **não lista** views materializadas e `pg_class.relacl` sozinho não resolve privilégio herdado de dono/PUBLIC, então a medição certa é a checagem já versionada `scripts/integrity/15_views_pii_rpcs.sql:80-97`: ela usa `has_table_privilege('anon'|'authenticated', 'public.mv_performance_alerts_weekly', 'SELECT')`, que vale para view materializada e responde o efetivo, devolvendo `fail` quando qualquer uma das duas roles clientes puder ler. O inventário leu o catálogo de produção para views e colunas, mas não mediu este privilégio; por isso o achado fica como "a confirmar" em vez de "confirmado".
- **Impacto no negócio**: se o papel do navegador tiver permissão de leitura nessa view, ela entrega dados agregados sem passar pelo filtro de empresa.
- **Caminho de correção**: etapa 033 — rodar `scripts/integrity/15_views_pii_rpcs.sql` (checagem `views.matview_not_exposed_to_clients`, linhas 80-97) em produção e exigir `actual = false` — as duas roles clientes sem `SELECT`. Atenção: a checagem também devolve `pass` quando `actual = ausente`; isso só significa que a view não existe, **não** é mitigação por privilégio e não fecha o achado. Com `actual = false`, fechar como "mitigado por privilégio", sem DDL.

### ACH-DB-10 · Cinco chaves estrangeiras sem índice

- **Camada**: banco de dados / performance · **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Locais**: `execucoes_cobranca.cliente_id` · `asaas_audit_trail.user_id` · `asaas_transfers.user_id` · `sso_login_attempts.empresa_id` · `aprovacao_assinaturas.user_id`
- **Evidência**: consulta cruzando `pg_constraint` (contype='f') com `pg_index`; nenhuma dessas colunas aparece como primeira coluna de índice algum.
- **Causa raiz**: índice de FK não é criado automaticamente pelo Postgres.
- **Impacto no negócio**: hoje, nada — as tabelas têm 10 linhas ou menos. Vira lentidão em exclusão e junção quando a base crescer.
- **Precisa de aprovação humana**: sim (DDL em produção).
- **Caminho de correção**: etapas 034–035 (`CREATE INDEX` **sem** `CONCURRENTLY`, que o gateway do Supabase recusa).

---


---

## Reverificação dos achados A (grupos A a D) contra a `main` de 2026-12-01

Os doze achados acima foram levantados em 2026-11-22 sobre `2c2486f`. A `main` andou desde então e **outros agentes corrigiram parte deles**. Antes de planejar qualquer etapa, cada um foi remedido no banco de produção e no código de hoje. Resultado, com a consulta que o comprova:

| Achado | Estado em 2026-12-01 | Medição |
|---|---|---|
| `ACH-DB-01` tabelas com `empresa_id` fora do predicado único | **ainda vale**, melhorou | 58 → **52** tabelas |
| `ACH-DB-02` `clientes` com policies frouxas somadas em OR | **ainda vale** | 11 policies, **6** ainda aceitam `empresa_id IS NULL` |
| `ACH-DB-03` `fornecedores` isolado só por usuário | **CORRIGIDO** | 0 policies só-`user_id`; os 5 fornecedores têm `empresa_id` preenchido |
| `ACH-DB-04` dois vocabulários em `app_role` | **ainda vale** | enum segue com os 8 valores |
| `ACH-DB-05` `audit_logs` aceita `INSERT` de qualquer logado | **CORRIGIDO** | 0 policies de `INSERT` com `WITH CHECK (true)` |
| `ACH-DB-06` `auditoria_financeira` sem validar `empresa_id` | **ainda vale** | `with_check` segue `(uid() = user_id)` |
| `ACH-DB-07` `frontend_error_logs` aberta a `anon` | **ainda vale** | 1 policy de `INSERT` para `anon` |
| `ACH-DB-08` `SECURITY DEFINER` sem `search_path` | **CORRIGIDO** | **0** das 170 funções sem `search_path` |
| `ACH-DB-09` view materializada fora da RLS | **MITIGADO por privilégio** | `has_table_privilege` de `anon` e `authenticated` = **false** nas duas — era exatamente o que a etapa 033 mandava medir |
| `ACH-DB-10` chaves estrangeiras sem índice | **mudou de alvo** | as 5 antigas foram indexadas; hoje são **2**: `pedidos_compra.aprovado_por` e `analises_credito.cliente_id` |
| `ACH-INF-01` registry privado de terceiro no `bun.lock` | **ainda vale** | 209 de 1.072 entradas |
| `ACH-INF-02` projeto só instala com `bun` | **ainda vale** | `vendor/xlsx-0.20.3.tgz` segue como dependência por caminho |

**Também corrigido desde a varredura, e por isso removido da lista de riscos**: a régua de cobrança das 9h. A migration `20261130031500_remove_cron_processar_regua_cobranca_duplicado.sql` removeu o cron duplicado; hoje `cron.job` tem **um único** job de régua (`executar-regua-cobranca-diaria`, 12h, 12 execuções com sucesso, última em 30/11 12:00) e a função `processar_regua_cobranca` **não é mais um stub**. As 12 falhas que ainda aparecem no histórico de 14 dias pertencem ao job já apagado.

**O que a reverificação encontrou de novo e grave** (medido agora, não em 22/11):

- `public.user_roles` **tem** as colunas `is_active` e `expires_at`, e `has_role()`/`has_any_role()` **não leem nenhuma das duas** — o corpo testa apenas `user_id` e `role`. Hoje isso não causa dano: `SELECT count(*) FROM user_roles` → 3 papéis, **0 inativos e 0 expirados**. É um gatilho armado: no dia em que alguém desativar ou expirar um papel em vez de apagar a linha, o acesso continua valendo. Tratado em `ACH-TSV-01`.
- `asaas_transfers.idempotency_key` segue **anulável e sem índice `UNIQUE`** em produção (`is_nullable = YES`, nenhum índice citando a coluna), embora o projeto declare a proteção. Tratado em `ACH-INT-01`.

---

# Achados por camada (varredura de 10 camadas)

> **Prefixo**: os achados de infraestrutura desta varredura usam `ACH-CI-NN`. O prefixo `ACH-INF-` pertence ao primeiro lote (`ACH-INF-01` registry privado, `ACH-INF-02` instalação só por `bun`), citado pelas etapas 028–031 do plano; os dois conjuntos são diferentes e não se confundem.

> Levantados sobre `main` em `2c2486f` (2026-11-22) por dez auditores, um por camada, e submetidos a **refutação adversarial**: um verificador cético por achado grave, com a instrução de derrubá-lo lendo o código. Os refutados estão listados no fim e **não** entraram na contagem.

## Índice e contagem

| Severidade | Quantidade |
|---|---|
| Crítica | **0** |
| Alta | **18** |
| Média | **49** |
| Baixa | **29** |
| **Total** | **96** |

| ID | Severidade | Título |
|---|---|---|
| `ACH-HK-01` | Alta | Acordo de parcelamento criado "com sucesso" sem tirar as contas da régua: falha do UPDATE é engolida e o… |
| `ACH-HK-02` | Alta | Trilha de auditoria de decisões sobre anomalias pode falhar sem deixar nenhum registro |
| `ACH-INT-01` | Alta | PIX duplicado: asaas_transfers.idempotency_key sem UNIQUE nem NOT NULL em produção, embora o schema declare… |
| `ACH-ITG-01` | Alta | OAuth Bling: callback apaga os tokens de TODAS as empresas e o novo token nunca é salvo (empresa_id é NOT… |
| `ACH-ITG-02` | Alta | Token de terceiro escolhido por "mais recente de qualquer empresa": Bling e Bitrix24 cruzam dados entre… |
| `ACH-ITG-03` | Alta | bling-webhook: todos os 10 INSERTs em `alertas` violam NOT NULL, o erro não é checado e o evento é marcado… |
| `ACH-ITG-04` | Alta | whatsapp-webhook grava em coluna que não existe (`provider_message_id` em execucoes_cobranca): status de… |
| `ACH-RLS-01` | Alta | Policies FOR ALL só com empresa_acessivel() anulam as policies por papel em 10 tabelas fiscais |
| `ACH-RLS-02` | Alta | As 4 policies mais frouxas de clientes existem em producao e nao sao criadas por nenhuma migration do repo |
| `ACH-RLS-03` | Alta | REVOKE EXECUTE escrito em migration nao vigora em producao: 2 funcoes SECURITY DEFINER seguem abertas |
| `ACH-RLS-04` | Alta | 16 RPCs SECURITY DEFINER com EXECUTE para authenticated e nenhuma checagem de quem chama |
| `ACH-RLS-05` | Alta | fornecedores: 4 policies owner-only ignoram empresa_id, colega da mesma empresa nao ve o fornecedor |
| `ACH-RN-01` | Alta | Régua de cobrança: branch de produção é um stub e o cron diário falha há dias |
| `ACH-RN-02` | Alta | Conciliação quita o título pelo valor cheio mesmo quando a transação bancária é de outro valor |
| `ACH-RN-03` | Alta | Não existe máquina de estados: pago vira cancelado, cancelado volta a pendente |
| `ACH-RN-04` | Alta | Dois vocabulários de status para o mesmo fato: cada tela e vista enxerga um subconjunto diferente |
| `ACH-RN-05` | Alta | Alçada de aprovação vive só no cliente e a ação em massa a ignora |
| `ACH-RN-06` | Alta | Base de cálculo oficial do IBS/CBS é código morto e os tributos residuais não passam pelo arredondamento… |
| `ACH-EF-01` | Média | n8n-callback grava sem idempotencia: cada retry do N8N duplica tarefa, alerta e linha de auditoria |
| `ACH-EF-02` | Média | Quatro automacoes do painel Admin nao tem agendador: os jobs p13-* nao existem no banco |
| `ACH-EF-03` | Média | 31 chamadas a terceiros sem timeout, com o helper withTimeout pronto e usado em apenas 2 funcoes |
| `ACH-HK-03` | Média | Pagamento e cancelamento de acordo de parcelamento não têm nenhuma tela: o acordo é criado e nunca pode ser… |
| `ACH-HK-04` | Média | Status de aprovação em Contas a Pagar nunca atualiza: a chave que alimenta a tela não é invalidada por… |
| `ACH-HK-05` | Média | Vocabulário de queryKeys paralelo e morto: fábrica ['promo-finance'] e helpers de invalidação não casam com… |
| `ACH-HK-06` | Média | Tela de conciliação depende de remendo manual: as 8 invalidações de ['transacoes-bancarias'] não atingem… |
| `ACH-HK-07` | Média | Badge de aprovações pendentes congela depois da primeira mensagem realtime: o fallback de 30s fica… |
| `ACH-HK-08` | Média | Chaves secundárias da mesma entidade nunca invalidadas: drawer da conta a receber e painel de tesouraria… |
| `ACH-HK-09` | Média | Falha de leitura em telas de segurança é exibida como estado vazio tranquilizador (MFA aparece desativado,… |
| `ACH-HK-10` | Média | Criação de acordo faz três escritas sem transação: falha no meio deixa acordo órfão sem parcelas |
| `ACH-CI-01` | Média | Teste de RBAC negativo dentro do gate obrigatorio e sempre pulado: os secrets existem mas nenhum workflow os… |
| `ACH-CI-02` | Média | Branch protection real divergente do baseline versionado (strict=false vs true) num campo que o… |
| `ACH-CI-03` | Média | Segredos de producao (string de conexao do Postgres e service_role key) sao secrets de repositorio, nao do… |
| `ACH-CI-04` | Média | Tres detectores de drift nunca conseguem abrir a PR que sao sua unica forma de avisar: Actions esta sem… |
| `ACH-CI-05` | Média | Quatro gates de seguranca de banco do check obrigatorio ficam verdes sem rodar quando PROD_DB_URL falta — por… |
| `ACH-CI-06` | Média | Os 289 arquivos de teste de src/ nunca passam por type-check, e o tsconfig usado pelo gate 'types' do… |
| `ACH-CI-07` | Média | CSP de producao permite unsafe-inline e unsafe-eval em script-src, e nenhum gate de CI valida vercel.json |
| `ACH-CI-08` | Média | O vigia de falhas de cron encerra o alerta critico no mesmo instante em que o cria quando o job tem qualquer… |
| `ACH-CI-09` | Média | Quatro verificacoes que rodam em toda PR nao sao required status checks: CodeQL, Dependency Review,… |
| `ACH-CI-10` | Média | Nada reconcilia o inventario de variaveis e segredos com a realidade: 9 secrets orfaos no repositorio (2… |
| `ACH-INT-02` | Média | Migration 20260508200043 consta como aplicada mas nenhum dos seus 4 objetos existe em produção (coluna,… |
| `ACH-INT-03` | Média | Drift de índice no caminho financeiro: índices declarados e nunca dropados que não existem em produção —… |
| `ACH-INT-04` | Média | valor_pago/status de contas_pagar e contas_receber têm dois escritores com modelos incompatíveis; o trigger… |
| `ACH-INT-05` | Média | empresa_id aceita NULL em 90 tabelas (incluindo as 5 de dinheiro) e não tem FK em 41; com… |
| `ACH-INT-06` | Média | Vínculo de conciliação gravado só de um lado: 6 transações bancárias conciliadas e nenhum título com… |
| `ACH-INT-07` | Média | Títulos marcados como pagos/recebidos sem valor pago e sem nenhuma movimentação de caixa vinculada (5… |
| `ACH-ITG-05` | Média | webhook-retry-worker só sabe reprocessar `asaas`: Bling, WhatsApp e Bitrix24 que falham são mortos no… |
| `ACH-ITG-06` | Média | bitrix24-sync exportPaymentStatus percorre contas a receber de TODAS as empresas e faz uma chamada ao Bitrix… |
| `ACH-ITG-07` | Média | Chamadas ao Bitrix24 sem timeout, sem retry e sem checar response.ok, mesmo com o helper withTimeout… |
| `ACH-ITG-08` | Média | Refresh de token OAuth que falha devolve credencial velha (Bling) ou cai para token estático de env… |
| `ACH-ITG-09` | Média | n8n-callback: create_task sempre falha quando o n8n não manda deal_id numérico, e create_alert grava alerta… |
| `ACH-RLS-06` | Média | Quatro dialetos de checagem de empresa, com duas funcoes de corpo identico |
| `ACH-RN-07` | Média | valor_pago/valor_recebido tem três implementações que se sobrescrevem |
| `ACH-RN-08` | Média | Corrigir o valor de uma movimentação ajusta o saldo do banco mas não o título |
| `ACH-RN-09` | Média | A soma que quita o título ignora se a movimentação é entrada ou saída |
| `ACH-RN-10` | Média | Datas financeiras gravadas e agrupadas em UTC, não no fuso de Brasília |
| `ACH-TST-01` | Média | Teste de RBAC negativo (nao-admin barrado em /admin/*) nao executa em nenhum job de CI |
| `ACH-TST-02` | Média | 23 arquivos de teste em scripts/ (≈418 casos) nao sao executados por nenhum workflow nem pelo vitest |
| `ACH-TST-03` | Média | Integracao Asaas (Pix, estorno, antecipacao, cobranca) nao tem um unico teste |
| `ACH-TSV-01` | Média | has_role()/has_any_role() em produção ignoram is_active e expires_at — revogar papel não revoga acesso |
| `ACH-TSV-02` | Média | copilot-tributario lê empresa de qualquer tenant com service_role a partir do empresa_id do corpo (IDOR) |
| `ACH-TSV-03` | Média | frontend_error_logs aceita INSERT de anônimo com WITH CHECK (true) |
| `ACH-TSV-04` | Média | PerformanceMetrics busca 24h inteiras de frontend_performance_logs sem limite e agrega no navegador, a cada… |
| `ACH-UI-01` | Média | Rotas administrativas sensíveis sem checagem de papel (qualquer usuário logado abre a gestão de usuários) |
| `ACH-UI-02` | Média | 18 rotas renderizam sem nenhum shell de layout: sem menu lateral, cabeçalho ou seletor de empresa |
| `ACH-UI-03` | Média | Falha de consulta vira "nenhum registro" nas telas financeiras principais: o usuário não sabe que o dado não… |
| `ACH-UI-04` | Média | Página pública de status publica números de SLA fabricados e declara todos os serviços "operacionais" por… |
| `ACH-UI-05` | Média | Botões de ação inertes em páginas de produção: parecem clicáveis e não fazem nada |
| `ACH-EF-04` | Baixa | 52 respostas devolvem a mensagem de erro interna ao cliente — inclusive onde o log ja redige |
| `ACH-EF-05` | Baixa | config.toml: 28 dos 52 verify_jwt=false sem justificativa, e 9 justificativas descrevem guard que nao existe… |
| `ACH-EF-06` | Baixa | Segredo de automacao comparado com `!==` em 3 funcoes de cron, com segredosIguais() ja pronto para isso |
| `ACH-EF-07` | Baixa | validar-token-contador usa a SUPABASE_SERVICE_ROLE_KEY como segredo de assinatura HMAC dos convites de… |
| `ACH-EF-08` | Baixa | Tres funcoes de SPED validam com Zod e depois usam o corpo cru, descartando o resultado validado |
| `ACH-HK-11` | Baixa | Lista de assinaturas ASAAS fora do TanStack Query: invalidações mortas e atualização dependendo de remontagem… |
| `ACH-CI-11` | Baixa | CI roda lint nao-estrito: lint:strict existe e nunca e invocado, e no-explicit-any esta como warning |
| `ACH-CI-12` | Baixa | 30 das 52 Edge Functions com verify_jwt=false nao tem a justificativa que o AGENTS.md exige, e o gate de… |
| `ACH-CI-13` | Baixa | Cron fantasma com comando SELECT 1 ativo em producao e reportando sucesso: nenhum gate compara cron.job com… |
| `ACH-INT-08` | Baixa | login_attempts sem índice em created_at: a tela de Segurança ordena por created_at e faz seq scan da tabela… |
| `ACH-INT-09` | Baixa | transferencias e lancamentos_contabeis sem nenhum CHECK, e movimentacoes.valor sem piso: valor negativo e… |
| `ACH-INT-10` | Baixa | Dois triggers BEFORE UPDATE escrevendo updated_at na mesma linha em 3 tabelas |
| `ACH-ITG-10` | Baixa | whatsapp-webhook atribui a resposta do cliente pelo telefone sem filtrar empresa, podendo gravar no tenant… |
| `ACH-ITG-11` | Baixa | Dois entrypoints de automação comparam o segredo de cron com `!==`, fora do guard padrão do repo |
| `ACH-RLS-07` | Baixa | Policy admins_all_incentivos_fiscais e morta: compara uid() com empresa_id e testa papel 'anon' numa policy… |
| `ACH-RN-11` | Baixa | vw_fluxo_caixa_diario ainda devolve valores fixos de demonstração em produção |
| `ACH-RN-12` | Baixa | Contador de contas recorrentes geradas é cumulativo e infla o histórico |
| `ACH-RN-13` | Baixa | Movimentações bancárias: a tela só lê e os hooks de criar/excluir estão órfãos |
| `ACH-TST-04` | Baixa | docs/TESTING.md descreve comandos, diretorio, arquivos e meta de cobertura que nao existem |
| `ACH-TST-05` | Baixa | AGENTS.md declara meta de 2689 testes; a contagem real do repo e 2784 em 289 arquivos |
| `ACH-TSV-05` | Baixa | copilot-tributario chama a API de IA paga sem nenhum rate limit |
| `ACH-TSV-06` | Baixa | executar-regua-cobranca: laço aninhado com uma consulta/insert/update por conta e canal, sem teto, e throw… |
| `ACH-TSV-07` | Baixa | Oito módulos de negócio construídos e nunca importados em lugar nenhum (código morto) |
| `ACH-TSV-08` | Baixa | purge_old_rows duplicada em produção: sobrecarga (text,text,integer) fora das migrations, sem SECURITY… |
| `ACH-TSV-09` | Baixa | 28 Edge Functions com verify_jwt = false sem a justificativa em comentário exigida pelo AGENTS.md |
| `ACH-TSV-10` | Baixa | Dois popovers com largura fixa maior que a tela de 375 px |
| `ACH-UI-06` | Baixa | /usuarios quebra (tela em branco) se algum usuário tiver um dos 4 papéis legados do enum |
| `ACH-UI-07` | Baixa | 21 rotas registradas não têm nenhuma porta de entrada na interface (só por URL digitada) |
| `ACH-UI-08` | Baixa | Estado vazio com mensagem de "ajuste os filtros" que nunca aparece (ramo morto) |
---

## Interface — rotas, páginas, navegação e proteção de acesso

8 achados confirmados · 1 refutados pela verificação adversarial.

### ACH-UI-01 · Rotas administrativas sensíveis sem checagem de papel (qualquer usuário logado abre a gestão de usuários)

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/routes/adminRoutes.tsx:48`
- **Outros locais da mesma causa** (9): `src/routes/adminRoutes.tsx:48 (/usuarios)` · `src/routes/adminRoutes.tsx:56 (/audit-logs)` · `src/routes/adminRoutes.tsx:64 (/seguranca)` · `src/routes/adminRoutes.tsx:74 (/integracoes)` · `src/routes/geralRoutes.tsx:58 (/organizacoes)` · `src/routes/geralRoutes.tsx:38 (/empresas)` · `src/pages/Usuarios.tsx:80` · `src/pages/Usuarios.tsx:320` · `src/pages/Usuarios.tsx:137`
- **Evidência no código**:

```
<Route
        path="/usuarios"
        element={
          <ProtectedRoute>
            <Usuarios />
```

- **Saída observada**:

```
pg_policies em user_roles: "Admins can manage all roles" ALL authenticated USING has_role((SELECT uid()),'admin'); "Users can view own roles" SELECT USING ((SELECT uid())=user_id OR has_role(...,'admin'))
```

- **Causa raiz**: ProtectedRoute só exige papel quando recebe `requiredRoles`. Em adminRoutes.tsx 18 rotas /admin/* passam requiredRoles={['admin']} (linhas 85,93,101,111,121,129,137,145,153,161,169,193,241,249,257), mas as rotas administrativas nomeadas sem o prefixo /admin ficaram apenas com <ProtectedRoute> (só exige estar logado). A página de destino também não tem gate interno: src/pages/Usuarios.tsx:80 lê apenas `const { user } = useAuth()` — nunca isAdmin/hasRole — e renderiza o Select de troca de papel incondicionalmente (linhas 320-339). O banco é o único freio: as policies de user_roles exigem has_role(uid,'admin') para ALL/INSERT/UPDATE/DELETE, por isso não há vazamento nem escrita indevida, mas a tela abre, lista o que o RLS deixa ver e oferece uma ação que vai falhar.
- **Impacto no negócio**: Qualquer pessoa com login (inclusive um visualizador) chega na tela de Usuários, Logs de Auditoria, Segurança e Integrações pelo menu lateral; vê uma tela administrativa quase vazia e, ao tentar trocar o perfil de alguém, recebe só "Erro ao atualizar perfil" — parece defeito do sistema, não falta de permissão.
- **O que a verificação adversarial achou**: O núcleo se sustenta, mas a evidência tem erros e a severidade está inflada.

CONFIRMADO (lido por mim):
1) src/components/auth/ProtectedRoute.tsx:48 — `if (requiredRoles && requiredRoles.length > 0 && !hasRole(requiredRoles)) {`. Sem `requiredRoles`, o único gate é `if (!user) return <Navigate to="/auth" replace />` (linha 43). O fallback final é `return <EmpresaGuard>{children}</EmpresaGuard>` (linha 121), e EmpresaGuard.tsx:37 só bloqueia `if (vinculos.length === 0)` — não olha papel.
2) src/routes/adminRoutes.tsx — linhas 48/56/74 abrem `<Route>` com `<ProtectedRoute>` sem `requiredRoles` para /usuarios, /audit-logs, /integracoes; os 18 /admin/* usam `requiredRoles={['admin']}` (grep confirma linhas 85,93,101,111,121,129,137,145,153,161,169,177,185,193,201,241,249).
3) Não existe camada acima: src/App.tsx:63-90 tem `<Routes>` plano, `{adminRoutes()}` na linha 83 e `{geralRoutes()}` na 79, sem Route pai com guard. Nenhuma rota duplicada (`grep -rn 'path="/usuarios'` → só adminRoutes.tsx:49).
4) src/pages/Usuarios.tsx:80 — `const { user } = useAuth();` e nada mais; `grep -n 'isAdmin|hasRole'` no arquivo retorna zero ocorrências. Sem gate interno.
5) O link é visível para todos: src/components/layout/sidebar/SidebarNavGroups.tsx:165 `{ label: 'Usuários', icon: UserCog, href: '/usuarios' }` dentro do grupo 'Administração', e `grep -rn 'requiredRole|roles:|isAdmin|hasRole' src/components/layout/sidebar/*.tsx*` não retorna nada — o sidebar não filtra por papel.

ONDE O AUDITOR ERROU:
a) src/routes/adminRoutes.tsx:64 (/seguranca) — REFUTADO como local. A rota é ungated de…
- **Correção na evidência original**: Citações de linha estão corretas (apontam a linha de abertura do `<Route`); o trecho citado existe em src/routes/adminRoutes.tsx:48-52 exatamente como transcrito. Correções: (1) remover src/routes/adminRoutes.tsx:64 (/seguranca) e src/routes/geralRoutes.tsx:58 (/organizacoes) da lista de locais — ambos são ungated por desenho, com gate interno/RLS próprio; (2) remover a afirmação sobre o Select "oferecer ação que vai falhar" — src/pages/Usuarios.tsx:328 `disabled={userItem.id === user?.id}` já o desabilita na única linha visível a um não-admin; a ação clicável que falha é o botão de convite (src/pages/Usuarios.tsx:164), barrado em supabase/functions/convidar-usuario/index.ts:116; (3) a cadeia de guard a citar é src/components/auth/ProtectedRoute.tsx:43 e :48 mais src/components/auth/EmpresaGuard.tsx:37, não só o uso em rota; (4) acrescentar…
- **Caminho de correção**: 1) Em src/routes/adminRoutes.tsx acrescentar requiredRoles={['admin']} nas rotas /usuarios, /audit-logs, /seguranca e /integracoes, exatamente como já está em /admin/telemetria (linha 93) — mesmo padrão, mesma indentação. 2) Espelhar os mesmos papéis em src/lib/navigation.ts (as chaves '/usuarios', '/audit-logs', '/seguranca', '/integracoes' hoje não têm requiredRoles), porque o comentário das linhas 11-16 define esse arquivo como espelho obrigatório do guard. 3) Em src/pages/Usuarios.tsx:137, trocar o toast genérico por mensagem que distinga erro de permissão (código 42501/PGRST301) de erro real. Atalho tentador a evitar: esconder o Select com `isAdmin &&` e deixar a rota aberta — isso só maquia a tela; o gate tem de ficar na rota, como nas 18 irmãs.
- **Etapas estimadas**: 2

### ACH-UI-02 · 18 rotas renderizam sem nenhum shell de layout: sem menu lateral, cabeçalho ou seletor de empresa

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/pages/tributario/CalculadoraTributaria.tsx:168`
- **Outros locais da mesma causa** (9): `src/routes/tributarioRoutes.tsx — /tributario/calculadora, /tributario/simulacao-regimes,…` · `src/routes/reformaTributariaRoutes.tsx — /tributario/projecao-reforma` · `src/routes/adminRoutes.tsx:126 (/admin/bloat-monitor)` · `src/routes/adminRoutes.tsx:134 (/admin/sso)` · `src/routes/adminRoutes.tsx:150 (/admin/scim-audit)` · `src/routes/adminRoutes.tsx:166 (/admin/sso-events)` · `src/routes/adminRoutes.tsx:198 (/admin/auditoria-ia)` · `src/routes/adminRoutes.tsx:222 (/configuracoes/notificacoes/historico)` · `src/routes/adminRoutes.tsx:230 (/configuracoes/notificacoes/sino)`
- **Evidência no código**:

```
return (
    <div className="container mx-auto p-6 space-y-6">
      <header className="flex items-center justify-between">
```

- **Saída observada**:

```
Varredura das 121 rotas dos arquivos src/routes/*Routes.tsx cruzando "MainLayout no bloco da rota" com "MainLayout no arquivo da página": 111 rotas sem MainLayout na rota, destas 19 cuja página também não usa MainLayout (18 internas + /convite/:token, que é público por desenho e trata auth em AceitarConvite.tsx:27).
```

- **Causa raiz**: O app tem duas convenções: ou a rota embrulha a página em <MainLayout> (10 rotas, ex.: adminRoutes.tsx:102), ou a própria página importa MainLayout (ex.: src/pages/ContasPagar.tsx). Em 18 rotas nenhuma das duas acontece: a rota não embrulha e a página devolve um <div> solto. Quem abre o link direto fica sem sidebar, sem cabeçalho e sem o EmpresaSwitcher — ou seja, sem saber (nem escolher) de qual empresa o número na tela é.
- **Impacto no negócio**: Páginas como a Calculadora Tributária, NF-e Recebidas e os painéis de SSO abrem como se fossem outro sistema: o usuário não tem menu para sair nem consegue trocar de empresa, e não vê de qual CNPJ são os valores.
- **O que a verificação adversarial achou**: Procurei o shell nas três camadas acima e não existe em nenhuma. (1) App.tsx:63-90: as rotas entram diretas em <Routes>, sem MainLayout global — e o comentário de App.tsx:60-61 admite a divergência ("vale para todas as páginas, com ou sem MainLayout"). (2) src/components/auth/ProtectedRoute.tsx termina em `return <EmpresaGuard>{children}</EmpresaGuard>` e EmpresaGuard.tsx só injeta EmpresaScopeProvider (contexto, sem UI). (3) `grep -c MainLayout src/routes/tributarioRoutes.tsx` = 0 e em src/routes/reformaTributariaRoutes.tsx = 0; e as páginas também não importam: MainLayout=0 em CalculadoraTributaria.tsx, SimulacaoRegimes.tsx, OportunidadesElisao.tsx, ArquiteturaModular.tsx, RecomendacaoExecutiva.tsx, PfVinculada.tsx, OnboardingTributario.tsx, NfeRecebidas.tsx, SefazObservabilidade.tsx, HistoricoFinanceiro.tsx, ProjecaoReforma.tsx, AdminBloatMonitor.tsx, SSOAdmin.tsx, ScimAudit.tsx, SsoEvents.tsx, AuditoriaIA.tsx, configuracoes/HistoricoNotificacoes.tsx, configuracoes/SinoNotificacoesFiltros.tsx — 18 páginas, exatamente a conta (10 tributário + 1 reforma + 7 admin/config). Também checadas alternativas de acabamento: nessas páginas grep de 'EmpresaSwitcher|Breadcrumb|useSmartBack|goBack' = 0 e nenhuma usa PageHeader, enquanto ContextualBreadcrumbs só é renderizado dentro de MainLayout.tsx:104. A convenção oposta existe de fato (src/pages/ContasPagar.tsx:9 importa e :124 embrulha). O trecho citado existe em CalculadoraTributaria.tsx:169-170 (`<div className="container mx-auto p-6 space-y-6">` na 169), não na 168.
- **Correção na evidência original**: Trecho está uma linha acima do citado: `return (` em src/pages/tributario/CalculadoraTributaria.tsx:168 e o `<div className="container mx-auto p-6 space-y-6">` em 169. Nas rotas admin os números citados (126/134/150/166/198/222/230) são as linhas `<Route`; o `path=` correspondente está uma linha depois (127/135/151/167/199/223/231). O componente do seletor de empresa no cabeçalho é EmpresaScopeBar (src/components/layout/Header.tsx:34), não EmpresaSwitcher — este último só aparece em src/components/layout/PageHeader.tsx, que nenhuma das 18 páginas usa. O exemplo adminRoutes.tsx:102 como linha de <MainLayout> confere, e as 10 rotas que embrulham também (25 ocorrências de MainLayout em src/routes = 5 imports + 20 tags de abertura/fechamento).
- **Caminho de correção**: Embrulhar essas 18 rotas em <MainLayout> dentro de <ProtectedRoute>, copiando o padrão já usado em src/routes/adminRoutes.tsx:100-106 (/admin/edge-health). É mudança mecânica por arquivo de rota — uma PR por domínio (tributario, admin, configuracoes). Atalho tentador a evitar: importar MainLayout dentro de cada página — mistura as duas convenções no mesmo domínio e arrisca layout duplicado em quem já embrulha na rota.
- **Etapas estimadas**: 3

### ACH-UI-03 · Falha de consulta vira "nenhum registro" nas telas financeiras principais: o usuário não sabe que o dado não carregou

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/pages/Clientes.tsx:90`
- **Outros locais da mesma causa** (12): `src/pages/ContasReceber.tsx:45` · `src/pages/Cobrancas.tsx` · `src/pages/Boletos.tsx` · `src/pages/Fornecedores.tsx` · `src/pages/ContasBancarias.tsx` · `src/pages/FluxoCaixa.tsx` · `src/pages/Financeiro.tsx` · `src/pages/Orcamentos.tsx` · `src/pages/Categorias.tsx` · `src/pages/Vendedores.tsx` _(+2 outros)_
- **Evidência no código**:

```
const { data: paginatedResult, isLoading } = useClientesPaginated({
```

- **Saída observada**:

```
grep -c isError por página routeada: ContasReceber 0, Cobrancas 0, Boletos 0, Fornecedores 0, ContasBancarias 0, Orcamentos 0, Categorias 0, Vendedores 0, Empresas 0, FluxoCaixa 0, Financeiro 0 (todas com EmptyState/'Nenhum...' como único caminho de lista vazia)
```

- **Causa raiz**: As páginas desestruturam só `data` e `isLoading` do TanStack Query, nunca `isError`. O queryClient (src/lib/queryClient.ts:3-48) não tem QueryCache com onError global, e `placeholderData: (previousData) => previousData` (linha 27) ainda mantém o último valor bom na tela. Quando a query falha, `data` fica undefined, a lista cai para [] e a página renderiza o EmptyState de "nada cadastrado". Em Clientes.tsx:320 o estado vazio é decidido só por `clientes.length === 0`, sem distinguir erro de lista vazia.
- **Impacto no negócio**: Se o banco recusa ou a rede cai, a tela de Clientes, Contas a Receber, Cobranças, Boletos, Fluxo de Caixa e Fornecedores diz "Nenhum cliente cadastrado" em vez de avisar da falha — o usuário acredita que o cadastro está vazio e pode recadastrar ou decidir em cima de um número que não existe.
- **O que a verificação adversarial achou**: Confirmei cada elo. src/pages/Clientes.tsx:90 é exatamente `const { data: paginatedResult, isLoading } = useClientesPaginated({` — sem isError; `grep -c isError` nas páginas citadas: Clientes 0, ContasReceber 0, Cobrancas 0, Boletos 0, Fornecedores 0, ContasBancarias 0, FluxoCaixa 0, Financeiro 0, Orcamentos 0, Categorias 0, Vendedores 0, Empresas 0 (só ContasPagar.tsx tem 1 — é a exceção, não a regra). Procurei o tratamento em camada acima e não existe: src/lib/queryClient.ts constrói `new QueryClient({ defaultOptions: ... })` sem QueryCache/MutationCache (grep 'QueryCache|MutationCache' = 0 resultados no arquivo) e o único onError do arquivo é o rollback otimista de createOptimisticUpdate (linha 167), que não exibe nada. O hook também não trata: src/hooks/financial/useClientesFornecedores.ts:86-118 é useQuery puro, sem onError nem toast. E o estado vazio em src/pages/Clientes.tsx:320 é decidido por `{clientes.length === 0 ? (` com título 'Nenhum cliente cadastrado' — mesmo texto para erro e para lista vazia. Severidade Media está adequada (não inflada): o `placeholderData` mantém o último dado bom, então o falso "nada cadastrado" aparece sobretudo na primeira carga, e o retry com backoff (queryClient.ts:11-18) absorve falha transitória.
- **Correção na evidência original**: `placeholderData: (previousData: unknown) => previousData` está em src/lib/queryClient.ts:27, como citado. ContasReceber.tsx:45 é `isLoading,` dentro do desestruturamento do hook da página — localização válida, mas o trecho transcrito pelo auditor é o de Clientes.tsx:90.
- **Caminho de correção**: Duas frentes, na ordem: 1) rede de segurança — registrar um QueryCache({ onError }) em src/lib/queryClient.ts:3 que dispare toast de erro (o Toaster já está montado em src/App.tsx:52), cobrindo as 11 páginas de uma vez; 2) nas telas de lista, desestruturar `isError` e trocar o EmptyState por um estado de erro com botão de recarregar quando isError for true, começando por Clientes.tsx:320 e ContasReceber.tsx:264, que já recebem isLoading como prop. Atalho tentador a evitar: só mudar o texto do EmptyState para algo ambíguo ("nada para mostrar") — continua escondendo a falha.
- **Etapas estimadas**: 2

### ACH-UI-04 · Página pública de status publica números de SLA fabricados e declara todos os serviços "operacionais" por fallback

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/pages/StatusPage.tsx:36`
- **Outros locais da mesma causa** (8): `src/pages/StatusPage.tsx:32` · `src/pages/StatusPage.tsx:127` · `src/pages/StatusPage.tsx:128` · `src/pages/StatusPage.tsx:136` · `src/pages/StatusPage.tsx:147` · `src/pages/StatusPage.tsx:48` · `src/pages/StatusPage.tsx:53` · `src/pages/StatusPage.tsx:58`
- **Evidência no código**:

```
uptime90d: 99.98,
        latencyMs: healthData?.services?.database?.status === 'operational' ? 120 : 500,
        incidents24h: 0,
```

- **Causa raiz**: A query 'public-status-metrics' (StatusPage.tsx:32-42) não consulta nada: devolve constantes. Esses valores são renderizados como métricas reais nas linhas 127 (uptime), 136 (latência) e 147 (incidentes) — com um segundo 99.98 cravado direto no Progress da linha 128 — logo acima do texto que promete SLA de 99,5% com crédito automático (linhas 200-202). Além disso, supabase/functions/health/index.ts só devolve `services.*` para usuário autenticado (comentário nas linhas 9-12; verify_jwt=false em supabase/config.toml:221 serve ao monitor externo); para o visitante anônimo `healthData.services` é undefined e os fallbacks das linhas 48, 53 e 58 fixam 'operational' em todos os serviços.
- **Impacto no negócio**: A página pública de status afirma 99,98% de disponibilidade, 0 incidentes e todos os serviços no ar mesmo durante uma queda — ao lado de um compromisso contratual de SLA com crédito. É informação ao cliente que o sistema não tem como sustentar.
- **O que a verificação adversarial achou**: A primeira metade se sustenta e eu li: src/pages/StatusPage.tsx:31-41, query 'public-status-metrics' (linha 33) com queryFn que não consulta nada e devolve `uptime90d: 99.98` (36), `latencyMs: ... ? 120 : 500` (37) e `incidents24h: 0` (38); renderizados como métricas reais em 127, 136 e 147, com um segundo 99.98 cravado no `<Progress value={99.98} .../>` da linha 128, acima da promessa de "uptime de 99.5% mensal ... créditos de serviço são aplicados automaticamente" (199-202). A rota é pública de fato (src/App.tsx:68, fora de ProtectedRoute). A segunda metade da causa-raiz está ERRADA e eu a derrubo lendo a função (ver correcao_evidencia). O fallback `|| 'operational'` das linhas 48/53/58/63 só entra quando o invoke falha por completo (healthData undefined) — aí a página pinta os 6 serviços de verde justamente no cenário de indisponibilidade, o que mantém o achado em pé, só por outro caminho; e as linhas 65-66 (auth e storage) são 'operational' fixo, sem qualquer origem, o que o auditor não notou.
- **Correção na evidência original**: REFUTADA a parte do backend: supabase/functions/health/index.ts NÃO omite `services` para anônimo. O ramo anônimo (após `if (!usuario.ok)`, linhas 26 em diante) roda os checks e devolve, nas linhas 62-76, `services: { edge_runtime, database: { status: dbErr ? 'outage' : 'operational' }, realtime, external_apis: { asaas, bling } }` com status reais, documentado no comentário das linhas 58-61 ("O esqueleto de services ... mantém a StatusPage funcionando para visitantes anônimos da rota pública /status"), e responde 503 quando dbErr. Logo o visitante anônimo recebe status reais de banco/asaas/bling, e os fallbacks de 48/53/58 não são acionados por falta de JWT. verify_jwt = false está em supabase/config.toml:221 (bloco [functions.health] na 218) com justificativa em comentário nas linhas 219-220, como manda a regra do projeto. Caminho real do fallback verde: falha do próprio invoke…
- **Caminho de correção**: Decisão de negócio antes do código: ou a página passa a ler uptime/latência/incidentes de uma fonte real (a função health já expõe o status agregado; faltaria histórico) ou essas três métricas saem da tela. Enquanto não houver fonte, remover os blocos das linhas 120-150 e trocar os fallbacks 'operational' das linhas 48/53/58 por 'unknown', que o próprio health já usa (index.ts:86-90) quando não sabe. Atalho tentador a evitar: deixar os números e só acrescentar um "estimado" miúdo — a página é pública e está ao lado da cláusula de SLA.
- **Etapas estimadas**: 1

### ACH-UI-05 · Botões de ação inertes em páginas de produção: parecem clicáveis e não fazem nada

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/pages/Integracoes.tsx:223`
- **Outros locais da mesma causa** (10): `src/pages/Integracoes.tsx:108 (Nova Integração)` · `src/pages/Integracoes.tsx:223 (Rotacionar Chaves Master)` · `src/pages/PixHub.tsx:33 (Conciliação)` · `src/pages/Compras.tsx:206 (Filtros Avançados)` · `src/pages/Compras.tsx:288 (ação da linha do pedido; o <tr> da linha 262 também não tem…` · `src/pages/BIFuturistaConteudo.tsx:261 (Exportar BI)` · `src/pages/BloqueiosDuplicidade.tsx:143 (Configurar Canais)` · `src/pages/BloqueiosDuplicidade.tsx:162 (Ver Status do Motor)` · `src/pages/StatusPage.tsx:204 (Ler Termos de Serviço)` · `src/pages/benchmarking/BenchmarkingConcorrentes.tsx:225 e :228`
- **Evidência no código**:

```
<Button variant="outline" className="mt-4 gap-2">
                      <RefreshCw className="h-4 w-4" /> Rotacionar Chaves Master
                    </Button>
```

- **Saída observada**:

```
Varredura de todos os <Button> de src/pages (excluídos testes e as vitrines StyleGuide/ThemeDiagnostics/Especimes/design-system-debug), descartando os que têm onClick/asChild/type=submit ou wrapper Trigger/Link: 16 candidatos, dos quais 10 confirmados lendo o contexto (ContabilidadeHome.tsx:57 saiu — o Card da linha 35 tem onClick; NotasFiscaisAbas.tsx:130 e ApiManagement.tsx:108/214 saíram — são `disabled` com `title`).
```

- **Causa raiz**: São <Button> habilitados, sem onClick, sem `asChild`, sem type="submit" e sem wrapper clicável (não estão dentro de DialogTrigger/DropdownMenuTrigger/Link nem de um Card com onClick). Diferente dos botões de src/pages/admin/ApiManagement.tsx:108 e :214, que são `disabled` com `title` explicando o porquê — ali a limitação está comunicada; nestes, não.
- **Impacto no negócio**: O usuário clica em "Rotacionar Chaves Master", "Nova Integração", "Exportar BI", "Filtros Avançados" ou "Configurar Canais" e não acontece nada nem aparece aviso — ele repete o clique e conclui que o sistema travou. O pior deles é uma ação de segurança (rotação de chaves) que o usuário pode acreditar ter executado.
- **O que a verificação adversarial achou**: Li todos os 10 locais com `cat -n` e os 10 existem exatamente nas linhas citadas, todos como <Button> habilitado sem onClick/asChild/type=submit. Integracoes.tsx:108 `<Button className="gap-2">` (Nova Integração) e :223 `<Button variant="outline" className="mt-4 gap-2">` (Rotacionar Chaves Master) — `grep -n 'onClick|asChild|Trigger|<Link|type="submit"|<form' src/pages/Integracoes.tsx` retorna APENAS TabsTrigger (177-191) e o ícone Link2 (101): nenhum onClick no arquivo inteiro, logo não há guard/wrapper acima. PixHub.tsx:33 confirmado: o Button irmão em :39-40 tem `onClick={() => setReceiveDialogOpen(true)}` e o de Conciliação não — prova que o padrão existe no mesmo bloco e falta só nele. Compras.tsx:206 (Filtros Avançados) e :288 (ícone da linha); o único onClick do arquivo é :145 (setFormOpen) — o <tr> de :262 tem só className, sem onClick, confirmado. BIFuturistaConteudo.tsx:261 (Exportar BI): no arquivo só há SelectTrigger/PopoverTrigger, nenhum onClick. BloqueiosDuplicidade.tsx:143 e :162: o Card pai de :134 tem só className (sem onClick) e o arquivo TEM os padrões certos em :85, :93 (onClick de export) e :100-102 (`asChild` + `<Link to="/configuracoes">`) — ou seja, o wrapper clicável existe no arquivo, mas não nesses dois botões. StatusPage.tsx:204 confirmado; o único <Link> é :224. BenchmarkingConcorrentes.tsx:225 e :228 confirmados; o arquivo tem `onClick={handleExport}` em :111, mesmo contraste. Contraste com ApiManagement.tsx conferido e verdadeiro: :108-112 e :214-218 têm `disabled` + `title="A documentação pública da API ainda não foi publicada."` /…
- **Correção na evidência original**: Nenhuma correção: as 10 referências arquivo:linha estão corretas. Única precisão: em PixHub.tsx, Compras.tsx e BIFuturistaConteudo.tsx a linha citada é a tag de abertura do <Button>; o texto do rótulo fica 2-4 linhas abaixo (PixHub:37, Compras:210, BIFuturista:266). Severidade subida de Baixa para Media: não é acabamento — são 10 controles de ação mortos em páginas de produção, incluindo o CTA primário do header do Hub de Integrações (:108) e exportações que o usuário espera (Exportar BI, Conciliação); o próprio projeto já estabeleceu o padrão correto de comunicar indisponibilidade (disabled + title) em src/pages/admin/ApiManagement.tsx:111-112, então o silêncio aqui é defeito, não pendência sinalizada.
- **Caminho de correção**: Por botão, escolher uma das três saídas e aplicar: ligar ao handler que já existe (/bloqueios tem destino natural em /configuracoes/notificacoes/sino; a linha de Compras pede navigate para o detalhe do pedido), virar <Button asChild> com <Link> quando for navegação (StatusPage "Ler Termos"), ou marcar `disabled` com `title` explicando, como em src/pages/admin/ApiManagement.tsx:111-112. Atalho tentador a evitar: pendurar um onClick com toast "em breve" — vira dívida silenciosa e some do radar.
- **Etapas estimadas**: 2

### ACH-UI-06 · /usuarios quebra (tela em branco) se algum usuário tiver um dos 4 papéis legados do enum

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/pages/Usuarios.tsx:303`
- **Outros locais da mesma causa** (2): `src/pages/Usuarios.tsx:101` · `src/pages/Usuarios.tsx:56`
- **Evidência no código**:

```
className={`${roleConfig[userItem.role].color} gap-1`}
                                >
                                  {roleConfig[userItem.role].icon}
                                  {roleConfig[userItem.role].label}
```

- **Saída observada**:

```
SELECT enumlabel FROM pg_enum ... app_role -> 8 valores; SELECT role,count(*) FROM user_roles -> admin:2, visualizador:1 (nenhum legado hoje)
```

- **Causa raiz**: Usuarios.tsx:101 faz `rolesMap.get(profile.id)` a partir de `r.role as AppRole` — o valor cru de user_roles com um cast, sem passar por normalizeRole (que existe em AuthProvider.tsx:37). roleConfig (Usuarios.tsx:56) só tem as 4 chaves canônicas; para 'manager', 'operator', 'viewer' ou 'contador' o lookup devolve undefined e `.color` na linha 303 lança TypeError, derrubando a página inteira no ErrorBoundary raiz (App.tsx:100). Hoje user_roles só tem admin e visualizador, então o defeito está latente — mas o enum aceita os 4 valores e o próprio AuthProvider os mapeia, provando que são esperados.
- **Impacto no negócio**: Basta um usuário ser cadastrado com um dos papéis antigos para a tela de Usuários parar de abrir para todo mundo — e o cadastro desse papel é possível pelo banco.
- **O que a verificação adversarial achou**: Confirmei o mecanismo lendo o código: src/pages/Usuarios.tsx:56 declara `const roleConfig: Record<AppRole, ...>` com AppRole = 'admin'|'financeiro'|'operacional'|'visualizador' (linha 45); src/pages/Usuarios.tsx:101 é literalmente `const rolesMap = new Map(roles?.map((r) => [r.user_id, r.role as AppRole]));` — cast cru, sem normalizeRole; e 303/305/306 fazem `roleConfig[userItem.role].color/.icon/.label` sem optional chaining. Não existe ErrorBoundary de rota (grep 'ErrorBoundary|Suspense' em src/routes/*.tsx: 0 resultados), então o único boundary é o raiz em App.tsx:100 — a página inteira cai. DOIS pontos que o auditor não levantou e que AGRAVAM o alcance: /usuarios está em src/routes/adminRoutes.tsx:49-55 com `<ProtectedRoute>` SEM requiredRoles, logo qualquer usuário autenticado com vínculo abre a tela; e a normalização existe e funciona em src/hooks/AuthProvider.tsx:26-35 (ROLE_ALIASES mapeia manager→financeiro, contador→financeiro, operator→operacional, viewer→visualizador), provando que os 4 legados são valores esperados. O que REBAIXA: nenhum caminho de escrita grava legado hoje — supabase/functions/convidar-usuario/index.ts:21 `const PapelSchema = z.enum(['admin','financeiro','operacional','visualizador'])`, supabase/functions/scim-server/index.ts:11 `const APP_ROLES = ['admin','financeiro','operacional','visualizador']` filtrando antes do upsert da linha 120, e o Select da própria tela só oferece os 4 canônicos. O 'viewer' em src/hooks/useStartupDiagnostic.ts:135 é só parâmetro de leitura do RPC has_role, não insere nada.
- **Correção na evidência original**: Evidência do auditor está correta nas três linhas (56, 101, 303). Acrescento: a rota NÃO exige papel admin (src/routes/adminRoutes.tsx:49-55, `<ProtectedRoute>` sem requiredRoles). Confirmei por SELECT que o gatilho não existe em produção: `SELECT role::text, count(*) FROM public.user_roles GROUP BY 1` → admin=2, visualizador=1 (0 linhas legadas). Como nenhum caminho de escrita do repositório aceita legado, o crash só ocorre com escrita manual no banco ou novo valor de enum — fragilidade sem gatilho alcançável, por isso Baixa e não Media.
- **Caminho de correção**: Exportar normalizeRole de src/hooks/AuthProvider.tsx e usá-la em Usuarios.tsx:101 no lugar do cast `as AppRole`, e blindar o acesso na linha 303 com fallback (`const cfg = roleConfig[userItem.role]; if (!cfg) ...`). Atalho tentador a evitar: encadear `?.` nas três linhas (303/305/306) — some o crash mas o papel fica invisível na listagem, que é justamente o que a tela existe para mostrar.
- **Etapas estimadas**: 1

### ACH-UI-07 · 21 rotas registradas não têm nenhuma porta de entrada na interface (só por URL digitada)

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/routes/adminRoutes.tsx:118`
- **Outros locais da mesma causa** (21): `/admin/sre` · `/admin/system-health` · `/admin/sso` · `/admin/sso-events` · `/admin/scim-audit` · `/admin/bloat-monitor` · `/admin/compliance` · `/admin/filtros-compartilhados` · `/audit-sso-profile-sync` · `/pix-hub` _(+11 outros)_
- **Evidência no código**:

```
<Route
        path="/admin/sre"
        element={
          <ProtectedRoute requiredRoles={['admin']}>
            <SRECommandCenter />
```

- **Saída observada**:

```
Cruzamento dos 130 `path=` de src/routes/*.tsx + src/App.tsx contra todos os destinos de href=/to=/navigate()/href: do src (122 destinos distintos), ignorando src/routes/, src/lib/navigation.ts e testes: 21 rotas sem nenhuma referência.
```

- **Causa raiz**: As portas de entrada são três: o menu lateral (src/components/layout/sidebar/SidebarNavGroups.tsx + sidebarFiscalNavGroup.ts, 88 destinos), a paleta de comandos (src/components/command-palette/commandPaletteNavigation.ts + commandPaletteManagement.ts, 40 destinos) e os <Link>/navigate() espalhados. Essas rotas não aparecem em nenhuma das três. Em vários casos existe só a entrada em src/lib/navigation.ts, que é metadado de breadcrumb (label/parent) e não gera link nenhum — por isso parece registrado e não é.
- **Impacto no negócio**: Funcionalidades inteiras que já estão prontas e no ar (Centro SRE, painéis de SSO/SCIM, Saúde do Sistema, Compliance, Hub PIX, Pagamentos Recorrentes, Bling, Bitrix24, Glossário e Onboarding tributário) são invisíveis: ninguém chega nelas sem saber o endereço de cor.
- **O que a verificação adversarial achou**: O trecho confere: src/routes/adminRoutes.tsx:118-122 traz `<Route` / `path="/admin/sre"` / `<ProtectedRoute requiredRoles={['admin']}>` / `<SRECommandCenter />`. Rodei `grep -rn` de cada um dos 21 caminhos em todo o src excluindo src/routes/ e a camada de porta de entrada realmente não existe para a maioria: /admin/sre, /admin/system-health, /admin/sso, /admin/sso-events, /admin/scim-audit, /admin/bloat-monitor, /admin/compliance, /admin/filtros-compartilhados, /audit-sso-profile-sync, /pix-hub, /tributario/glossario, /tributario/onboarding, /tributario/pf-vinculada, /tributario/auditoria-overlay e /bitrix24 só aparecem em src/lib/navigation.ts (e em __tests__). Confirmei também a premissa do auditor sobre navigation.ts: os únicos consumidores são NavigationTracker.tsx:11, ContextualBreadcrumbs.tsx:34, UnsavedGuardProvider.tsx:13, ModalHistoryManager.tsx:3, MobileHeader.tsx:3 e useSmartBack.ts:9 — breadcrumb, rótulo e pilha de voltar; nenhum renderiza menu, então o registro ali não gera link. MAS a lista está inflada: pelo menos 4 itens não sustentam a tese (ver correcao_evidencia), e nenhum dos casos quebra função ou mostra dado errado — é lacuna de descoberta/acabamento, não defeito de comportamento, por isso rebaixo de Media para Baixa.
- **Correção na evidência original**: Derrubo 4 dos 21 itens: (a) /design-system-debug TEM porta de entrada na interface — src/components/ui/ux-validator/ReportModal.tsx:198 `onClick={() => (window.location.href = '/design-system-debug')}`; (b) /__especimes é DEV-only e declaradamente assim (src/App.tsx:70 `{import.meta.env.DEV && <Route path="/__especimes" .../>}` e o comentário em src/pages/dev/Especimes.tsx:3), não faz sentido exigir link de menu; (c) /status é página pública fora do app autenticado (src/App.tsx:68, sem ProtectedRoute) — acesso por URL é o desenho; (d) /theme-diagnostics (src/App.tsx:71) é tela de diagnóstico na mesma condição. Também não contam como porta de entrada, ao contrário do que o nome sugere: src/components/navigation/ContextualBreadcrumbs.tsx:57 ('/pagamentos-recorrentes': Repeat) é só mapa de ícone, e src/pages/Bling.tsx:44 (`window.history.replaceState({}, '', '/bling')`) é a própria página…
- **Caminho de correção**: Decidir rota a rota: as de operação (SRE, Saúde do Sistema, SSO, SCIM, Compliance, Monitor de Bundle, Filtros Compartilhados, Auditoria SSO) ganham itens no grupo de Configurações de src/components/layout/sidebar/SidebarNavGroups.tsx, seguindo o formato `{ label, icon, href }` já usado na linha 157 (/admin/sso-jit-events); as de produto (/pix-hub, /pagamentos-recorrentes, /bling, /bitrix24, glossário e onboarding tributário) entram no grupo do seu domínio ou como link na página-pai (/integracoes para bling/bitrix24, /contas-pagar para recorrentes). /theme-diagnostics e /design-system-debug deveriam ficar atrás de `import.meta.env.DEV`, como /__especimes em App.tsx:70. Atalho tentador a evitar: despejar tudo no menu — o grupo de Configurações já é longo, e itens que o papel do usuário não pode abrir só rendem a tela de "Acesso restrito" (o menu não filtra por papel).
- **Etapas estimadas**: 3

### ACH-UI-08 · Estado vazio com mensagem de "ajuste os filtros" que nunca aparece (ramo morto)

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/pages/Clientes.tsx:320`
- **Outros locais da mesma causa** (5): `src/pages/Clientes.tsx:326` · `src/pages/Clientes.tsx:331` · `src/pages/Fornecedores.tsx:281` · `src/pages/Fornecedores.tsx:287` · `src/pages/Fornecedores.tsx:292`
- **Evidência no código**:

```
{clientes.length === 0 ? (
...
                                clientes.length === 0
                                  ? 'Nenhum cliente cadastrado'
                                  : 'Nenhum cliente encontrado'
```

- **Saída observada**:

```
Varredura do padrão `X.length === 0 ? (` com nova ocorrência da mesma variável X dentro do bloco: 2 ocorrências — src/pages/Clientes.tsx:320 (2 internas) e src/pages/Fornecedores.tsx:281 (2 internas). ContasReceberConteudoConteudo.tsx:184 não entra: compara variáveis diferentes.
```

- **Causa raiz**: O ternário interno testa a mesma variável do guard externo, então o ramo `else` é inalcançável. O padrão correto está em src/pages/ContasReceberConteudoConteudo.tsx:184-193, onde o guard externo usa a lista filtrada (sortedContas) e o interno a lista completa (contas). Em Clientes.tsx a busca é feita no servidor (debouncedSearch vai para useClientesPaginated na linha 93) e `clientes` vem de paginatedResult?.data (linha 102), de modo que não há lista não-filtrada para comparar.
- **Impacto no negócio**: Quando a busca ou os filtros não retornam nada, a tela diz "Nenhum cliente cadastrado — comece adicionando seu primeiro cliente" em vez de "ajuste os filtros": o usuário acha que a base está vazia e pode recadastrar alguém que já existe.
- **O que a verificação adversarial achou**: Conferido linha a linha com `cat -n`. src/pages/Clientes.tsx:320 `{clientes.length === 0 ? (`, :326 `clientes.length === 0` (ternário do title) e :331 `clientes.length === 0` (ternário do description) — mesma variável no guard externo e nos dois internos, logo 'Nenhum cliente encontrado' e 'Tente ajustar os filtros de busca' (:328 e :334) são inalcançáveis. Idem em src/pages/Fornecedores.tsx:281 `{fornecedores.length === 0 ? (`, :287 e :292, com os ramos mortos em :289 e :294. Procurei o que derrubaria: (a) o wrapper StandardTableCard (Clientes.tsx:286-301) só recebe isLoading/pageSize/pagination, não substitui o empty state; (b) não há segundo empty state nesses arquivos; (c) o padrão correto citado existe e confere — src/pages/ContasReceberConteudoConteudo.tsx:184 guarda em `sortedContas.length === 0` e :189/:191 testam `contas.length === 0`. Efeito real em Clientes: a busca é server-side (debouncedSearch -> useClientesPaginated em :90-93), então busca sem resultado cai no mesmo ramo e mostra 'Nenhum cliente cadastrado / Comece adicionando seu primeiro cliente', mensagem enganosa — o ramo morto não é só código inerte, é texto errado na tela.
- **Correção na evidência original**: As 6 linhas citadas estão corretas. A causa_raiz do auditor contém um erro factual: ele afirma que 'não há lista não-filtrada para comparar' em Clientes.tsx — existe. Clientes.tsx:99 `const { data: allClientes = [] } = useClientes();`, usada nos KPIs em :168-170. O mesmo em Fornecedores.tsx:96 `const { data: allFornecedores = [] } = useFornecedores();`. Ou seja, a lista completa está disponível e o ternário interno deveria apontar para ela (allClientes/allFornecedores), não há impedimento técnico. Em Fornecedores há ainda um filtro client-side `filteredFornecedores` (Fornecedores.tsx:108, consumido em :195, :228, :250) que seria a lista certa para o guard externo. Severidade Baixa mantida: é mensagem/copy, sem dado errado nem fluxo bloqueado.
- **Caminho de correção**: Trocar a condição interna por um sinal de "há filtro ativo" — em Clientes.tsx já existem debouncedSearch, statusFilter, estadoFilter e scoreFilter no escopo; o mesmo vale para Fornecedores.tsx. Seguir a forma de ContasReceberConteudoConteudo.tsx:184-193. Atalho tentador a evitar: apagar o ramo `else` e ficar só com "Nenhum cliente cadastrado" — é a mensagem errada justamente no caso mais comum, que é filtro sem resultado.
- **Etapas estimadas**: 1


---

## Hooks e estado — cache, invalidação, concorrência

11 achados confirmados.

### ACH-HK-01 · Acordo de parcelamento criado "com sucesso" sem tirar as contas da régua: falha do UPDATE é engolida e o cliente continua sendo cobrado

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/hooks/useAcordosParcelamento.ts:119`
- **Outros locais da mesma causa** (1): `supabase/functions/executar-regua-cobranca/index.ts:66`
- **Evidência no código**:

```
.update({ status: 'em_acordo', observacoes: `Em acordo: ${numeroData}` })
          .in('id', data.contas_receber_ids);

        if (updateError) logger.error('Erro ao atualizar contas:', updateError);
```

- **Causa raiz**: O terceiro passo do criarAcordoMutation (mover as contas_receber originais para status 'em_acordo') tem o erro apenas logado, sem throw e sem toast. A mutation segue para o return e dispara onSuccess (linha 124-127) com toast.success('Acordo de parcelamento criado com sucesso!'). A régua automática filtra exatamente pelos status antigos — supabase/functions/executar-regua-cobranca/index.ts:66 usa .in('status', ['pendente','vencido','parcial','atrasado']) — então a conta que não foi marcada continua elegível a cobrança.
- **Impacto no negócio**: Cliente que acabou de negociar um acordo continua recebendo cobrança automática (e-mail/WhatsApp) da dívida renegociada, enquanto o operador vê 'acordo criado com sucesso'. Risco de reclamação, de quebra do acordo e de dano de relacionamento.
- **O que a verificação adversarial achou**: Trecho confere exatamente onde citado. /home/user/Promo_Finance_V2/src/hooks/useAcordosParcelamento.ts:114-119 — `const { error: updateError } = await supabase.from('contas_receber').update({ status: 'em_acordo', observacoes: ... }).in('id', data.contas_receber_ids); if (updateError) logger.error('Erro ao atualizar contas:', updateError);` — sem throw. A mutationFn segue para `return acordo` (linha 121) e onSuccess (124-128) dispara `toast.success('Acordo de parcelamento criado com sucesso!')` incondicionalmente. Tentei derrubar por quatro caminhos e nenhum salva o achado: (1) WRAPPER COMPARTILHADO — o próprio arquivo importa `mustSucceed` na linha 6 e o usa no caminho de pagamento (ex. linhas ~160, 171 com `exigirLinhas: true`); `mustSucceed` (/home/user/Promo_Finance_V2/src/lib/supabase-write.ts:180-197) lança SupabaseWriteError em `resposta.error`. Ou seja, o wrapper que resolveria existe, está importado, e este UPDATE é justamente o único que NÃO passa por ele. (2) GUARD SERVIDOR — `grep -c acordo supabase/functions/executar-regua-cobranca/index.ts` = 0: a função não consulta `acordos_parcelamento` nem `contas_receber_ids`; o único filtro é `.in('status', ['pendente','vencido','parcial','atrasado'])` em /home/user/Promo_Finance_V2/supabase/functions/executar-regua-cobranca/index.ts:66. O status é a ÚNICA barreira. (3) TRIGGER/DDL — `grep -rn contas_receber_ids supabase/migrations/*.sql` devolve só 3 linhas (criação da coluna em 20251224131348 e 20260519121027, e um COMMENT em 20260924193300); nenhum trigger ou função sincroniza o status das contas a partir do acordo. O…
- **Correção na evidência original**: Evidência do auditor está correta. Precisão: o trecho começa em src/hooks/useAcordosParcelamento.ts:114 (`const { error: updateError }`) e a linha 119 citada é exatamente o `if (updateError) logger.error(...)`. O toast de sucesso está em src/hooks/useAcordosParcelamento.ts:127 (onSuccess 124-128), não 124-127. Filtro da régua confirmado em supabase/functions/executar-regua-cobranca/index.ts:66.
- **O que falta para fechar**: Não foi possível executar a régua nem reproduzir a falha do UPDATE em produção (modo somente leitura); a cadeia foi conferida lendo o hook e a Edge Function.
- **Caminho de correção**: 1) Em src/hooks/useAcordosParcelamento.ts:119, trocar o log por `if (updateError) throw updateError;` para o onError (linha 384) assumir, como já é feito nos dois passos anteriores (acordoError linha 81, parcelasError linha 108) — o padrão de propagação já existe no mesmo arquivo. 2) Como o throw depois das escritas deixaria acordo+parcelas gravados, mover os três passos para uma função RPC transacional no banco (ver achado de atomicidade) ou, no mínimo, exibir toast de alerta explícito ('acordo criado, mas as contas não saíram da cobrança — verifique'). Atalho tentador a evitar: manter o log e 'resolver' escondendo o toast de sucesso; o dano é a cobrança indevida, não a mensagem.
- **Etapas estimadas**: 2

### ACH-HK-02 · Trilha de auditoria de decisões sobre anomalias pode falhar sem deixar nenhum registro

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/hooks/useAnomaliasDetectadas.ts:222`
- **Outros locais da mesma causa** (3): `src/hooks/useAnomaliasDetectadas.ts:273` · `src/hooks/useAnomaliasDetectadas.ts:332` · `src/hooks/useSincronizarAnomaliaBitrix.ts:52`
- **Evidência no código**:

```
await audit
        .mutateAsync({
          action: input.status === 'confirmada' ? 'APPROVE' : 'REJECT',
          ...
        })
        .catch(() => undefined);
```

- **Saída observada**:

```
$ grep -rn "\.catch(() =>" src/hooks src/contexts | grep -v test
src/hooks/useAnomaliasDetectadas.ts:222
src/hooks/useAnomaliasDetectadas.ts:273
src/hooks/useAnomaliasDetectadas.ts:332
src/hooks/useSincronizarAnomaliaBitrix.ts:52
```

- **Causa raiz**: O log de auditoria é propositalmente não bloqueante (a decisão de negócio não deve falhar por causa do log), mas o catch descarta o erro inteiro — sem logger.warn, sem toast, sem métrica. Se a escrita em audit_logs falhar (RLS, timeout, rate limit), a revisão da anomalia (APPROVE/REJECT), a reabertura individual e a reabertura em lote acontecem sem rastro e ninguém fica sabendo.
- **Impacto no negócio**: Em auditoria externa, decisões sobre anomalias financeiras podem aparecer sem autor nem justificativa registrados, e a falha é invisível para a operação — não há como saber que o rastro se perdeu.
- **O que a verificação adversarial achou**: Se sustenta, e é pior do que o auditor afirmou. Procurei o wrapper que trataria o erro: src/hooks/useAuditLog.ts:14-36 é um `useMutation` cru, sem `onError`, sem logger — o `mutationFn` lança no erro do RPC (linha 32) e o `.catch(() => undefined)` do chamador (useAnomaliasDetectadas.ts:222, 273, 332 e useSincronizarAnomaliaBitrix.ts:52) engole tudo; nada observa o estado de erro da mutation. Procurei também um guard no banco: `pg_trigger` em anomalias_detectadas tem UM trigger apenas, `set_updated_at_f7bd4a317caf2651584f` → `update_updated_at_column` — não existe trigger de auditoria cobrindo a decisão. ACHADO NOVO que reforça: `log_audit` tem assinatura única `(p_table_name text, p_record_id uuid, p_action text, ...)` com `prosecdef=true`, mas a reabertura em lote passa `recordId: reabertas.map((r) => r.id).join(',')` (useAnomaliasDetectadas.ts:328). Verifiquei o cast: `SELECT pg_input_is_valid('1111...-1111,2222...-2222','uuid')` → false (com um único id → true). Ou seja, a auditoria da reabertura em lote de 2+ anomalias falha SEMPRE, por erro 22P02, e é silenciada pelo catch. Atenuante que o auditor ignorou: na revisão (APPROVE/REJECT) a própria linha guarda status/observacoes/resolvida_por/resolvida_em (linhas 240-243), então há rastro parcial; já nas reaberturas o update zera `resolvida_por`/`resolvida_em` (linhas 253-254 e 316-317), deixando a reabertura sem autor registrado em lugar algum.
- **Correção na evidência original**: Evidência adicional, não correção: src/hooks/useAnomaliasDetectadas.ts:328 `recordId: reabertas.map((r) => r.id).join(',')` contra a assinatura `log_audit(..., p_record_id uuid, ...)` — falha garantida (não apenas possível) na reabertura em lote com mais de um id.
- **Caminho de correção**: Trocar os quatro `.catch(() => undefined)` por `.catch((e) => logger.error('[auditoria] falha ao registrar <ação>', e))`, mantendo o não bloqueio — logger já é importado nesses arquivos e é o padrão do repo (ex.: src/hooks/useAcordosParcelamento.ts:119). Atalho tentador a evitar: transformar em throw, o que faria a revisão da anomalia falhar por causa do log.
- **Etapas estimadas**: 1

### ACH-HK-03 · Pagamento e cancelamento de acordo de parcelamento não têm nenhuma tela: o acordo é criado e nunca pode ser quitado

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/hooks/useAcordosParcelamento.ts:456`
- **Outros locais da mesma causa** (4): `src/hooks/useAcordosParcelamento.ts:135` · `src/hooks/useAcordosParcelamento.ts:390` · `src/components/cobranca/AcordoParcelamentoDialog.tsx:59` · `src/components/contas-receber/ContaReceberDetailDrawer.tsx:152`
- **Evidência no código**:

```
criarAcordo: criarAcordoMutation.mutate,
    registrarPagamento: registrarPagamentoMutation.mutate,
    cancelarAcordo: cancelarAcordoMutation.mutate,
    isCriando: criarAcordoMutation.isPending,
```

- **Saída observada**:

```
$ grep -rn "useAcordosParcelamento" src/ --include=*.tsx --include=*.ts | grep -v "__tests__|\.test\."
src/components/cobranca/AcordoParcelamentoDialog.tsx:43:import { useAcordosParcelamento } ...
src/components/cobranca/AcordoParcelamentoDialog.tsx:59:  const { criarAcordo, isCriando } = useAcordosParcelamento();
$ grep -rn "registrarPagamento|cancelarAcordo" src/components src/pages --include=*.tsx  -> (vazio)
$ grep -rn "parcelas_acordo" src/components src/pages --include=*.tsx -> (vazio)
```

- **Causa raiz**: O único consumidor do hook (AcordoParcelamentoDialog.tsx:59) desestrutura apenas criarAcordo/isCriando. As mutations registrarPagamentoMutation (rateio entre contas, linhas 135-388) e cancelarAcordoMutation (390-435) não são chamadas em nenhum componente ou página, e nenhuma tela lê a tabela parcelas_acordo — o ContaReceberDetailDrawer.tsx:152 só lista acordos_parcelamento em modo leitura. Além disso o hook não expõe isPending dessas duas mutations, então mesmo ao ligar a tela não há como desabilitar o botão (risco de duplo clique gravando o pagamento duas vezes).
- **Impacto no negócio**: Negociação de dívida fica pela metade: o financeiro consegue criar o acordo e marcar as contas como 'em acordo', mas não há onde registrar as parcelas pagas nem cancelar o acordo. As contas originais ficam presas em 'em_acordo' (fora da régua e fora do vencido) sem nunca virar recebimento, distorcendo inadimplência e fluxo de caixa.
- **O que a verificação adversarial achou**: Núcleo do achado confirmado por mim. (1) Trecho existe em src/hooks/useAcordosParcelamento.ts:456 exatamente como citado (arquivo tem 460 linhas; o return expõe registrarPagamento/cancelarAcordo e só `isCriando`). As mutations existem em 135 (`const registrarPagamentoMutation = useMutation({`) e 390 (`const cancelarAcordoMutation = useMutation({`). (2) EXECUTADO — `grep -rn "useAcordosParcelamento|registrarPagamento|cancelarAcordo|parcelas_acordo" src/`: fora do próprio hook e de src/hooks/__tests__/useAcordosParcelamento.pagamento*.test.tsx, o ÚNICO consumidor é src/components/cobranca/AcordoParcelamentoDialog.tsx:59 `const { criarAcordo, isCriando } = useAcordosParcelamento();`. Nenhum componente/página chama registrarPagamento ou cancelarAcordo; `buscarParcelas` não aparece em lugar nenhum fora do hook. (3) Procurei guard/caminho alternativo em camada acima e não existe: `grep -rn "parcelas_acordo|acordos_parcelamento" supabase/functions/` não retorna nada (0 Edge Functions tocam as tabelas), e o único trigger não-interno nessas tabelas é `set_updated_at_d9c737e24ed42de7266f` → `update_updated_at_column` (consulta pg_trigger), ou seja nada no banco quita acordo automaticamente. (4) O agravante é real: criarAcordo grava `contas_receber.status='em_acordo'` (useAcordosParcelamento.ts:116) e `em_acordo` só aparece dentro deste mesmo arquivo em todo src/ não-teste — quem tira a conta de em_acordo é exclusivamente o caminho de quitação em registrarPagamento (linhas 187-360), que nenhuma tela chama. A lente não salva o achado: não há wrapper, invalidação global, onSettled nem…
- **Correção na evidência original**: Dois ajustes nos locais: (a) em src/components/contas-receber/ContaReceberDetailDrawer.tsx a linha 152 é `queryKey: ['acordos-conta-receber', conta?.id],`; o `.from('acordos_parcelamento')` está na linha 156. (b) a descrição "só lista acordos_parcelamento em modo leitura" é otimista demais: o drawer passa `acordos={acordos}` para DrawerDetailsTab (ContaReceberDetailDrawer.tsx:309), e DrawerDetailsTab declara a prop (src/components/contas-receber/DrawerDetailsTab.tsx:15 `acordos: Tables<'acordos_parcelamento'>[];`) mas a assinatura do componente é `export function DrawerDetailsTab({ conta, overdueDays }: Props) {` (DrawerDetailsTab.tsx:18) — a prop nunca é desestruturada nem renderizada, então não há nem listagem read-only; a query roda e o resultado é descartado. Mitigação que o auditor não citou: existe saída manual para o dinheiro — src/hooks/useContasReceberLogic.ts:277-293…
- **Caminho de correção**: 1) Criar a tela de parcelas do acordo (lista de parcelas_acordo + ação 'registrar pagamento' + 'cancelar acordo'), reaproveitando buscarParcelas (useAcordosParcelamento.ts:30) e os componentes shadcn já usados em AcordoParcelamentoDialog.tsx como referência de padrão. 2) Expor isPendingPagamento/isPendingCancelamento no return do hook (mesmo padrão de isCriando, linha 458) e usar em disabled do botão, para não haver duplo clique em cima do rateio. Atalho tentador a evitar: apagar as mutations 'não usadas' — elas têm testes (src/hooks/__tests__/useAcordosParcelamento.pagamento-rateio.test.tsx) e são a regra de negócio do rateio; o que falta é a tela.
- **Etapas estimadas**: 2

### ACH-HK-04 · Status de aprovação em Contas a Pagar nunca atualiza: a chave que alimenta a tela não é invalidada por nenhuma mutation

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/hooks/useContasPagarLogic.ts:118`
- **Outros locais da mesma causa** (5): `src/hooks/useAprovacoes.ts:422` · `src/hooks/useAprovacoes.ts:463` · `src/hooks/useAprovacoes.ts:504` · `src/pages/ContasPagar.tsx:188` · `src/components/contas-pagar/ContasPagarFilters.tsx:119`
- **Evidência no código**:

```
const { data: solicitacoesAprovacao = [] } = useQuery({
    queryKey: ['solicitacoes-aprovacao-detalhes'],
```

- **Saída observada**:

```
$ grep -rn "solicitacoes-aprovacao-detalhes" src/
src/hooks/useContasPagarLogic.ts:118:    queryKey: ['solicitacoes-aprovacao-detalhes'],
(uma única ocorrência em todo o src/ — nenhum invalidateQueries)
```

- **Causa raiz**: As mutations do fluxo de aprovação invalidam ['solicitacoes-aprovacao'], ['solicitacoes-pendentes'] e ['contas-pagar'] (src/hooks/useAprovacoes.ts:422-424, 463-466, 504-506), mas a tela de Contas a Pagar monta aprovacaoStatusMap, historicoAprovacaoPorConta e o KPI countPendentesAprovacao a partir de outra chave, ['solicitacoes-aprovacao-detalhes'], que ninguém invalida. Como src/lib/queryClient.ts:19-23 define refetchOnWindowFocus:false e refetchOnMount:false, uma query stale não refaz o fetch ao remontar: o dado só muda com invalidateQueries, reconnect, troca de empresa ou reload.
- **Impacto no negócio**: O operador clica em 'Solicitar aprovação' e o badge 'Pendente (N)' e o histórico da conta continuam como antes; quem aprova no painel de aprovações volta para Contas a Pagar e ainda vê a conta como pendente. Gera solicitação e aprovação duplicadas no fluxo de pagamento.
- **O que a verificação adversarial achou**: Sustenta-se, com a evidência que eu li. (1) A chave existe exatamente onde foi citada e é ÚNICA no repo: `grep -rn "solicitacoes-aprovacao-detalhes" --include=*.ts --include=*.tsx .` retorna uma só linha, src/hooks/useContasPagarLogic.ts:118 (`queryKey: ['solicitacoes-aprovacao-detalhes'],`). Nenhum arquivo, nem teste, a invalida. (2) Tentei derrubar por cinco caminhos e todos falharam: (a) invalidação por prefixo — `grep -n "invalidateQueries" src/hooks/useAprovacoes.ts` dá apenas 423/424 ['solicitacoes-aprovacao'] e ['solicitacoes-pendentes'], 464/465/466 (+['contas-pagar']) e 505/506; o matching de prefixo do TanStack compara ELEMENTOS do array, e 'solicitacoes-aprovacao' !== 'solicitacoes-aprovacao-detalhes', logo não casa; (b) wrapper/invalidação local no próprio hook — `grep -n "queryClient|invalidate|refetch" src/hooks/useContasPagarLogic.ts` só mostra ['contas-pagar'] nas linhas 190 e 234 e `paginatedQuery.refetch` na 421, nada do detalhes; (c) onSettled/refetch no handler — src/hooks/useContasPagarLogic.ts:245-263 (`handleConfirmarSolicitacao`) faz `await criarSolicitacaoMutation.mutateAsync(...)`, toast e fecha o dialog, sem refetch; (d) realtime — src/hooks/useAprovacoesPendentesCount.ts:18-41 assina postgres_changes em solicitacoes_aprovacao, mas invalida só ['aprovacoes-pendentes-count'] e ['solicitacoes-pendentes'] (linhas 38-39); (e) predicate global — `grep -rn "predicate:"` em src/ (fora de testes) retorna UMA ocorrência, src/hooks/useSelectiveEmpresaInvalidation.ts:92, que só roda no evento 'current-empresa-changed'. (3) O caso mais forte é na MESMA tela…
- **Correção na evidência original**: Todas as linhas citadas conferem (useContasPagarLogic.ts:118; useAprovacoes.ts:422/463/504 são os `onSuccess: () => {`, com as invalidações em 423-424, 464-466, 505-506; ContasPagar.tsx:188; ContasPagarFilters.tsx:119) — nada a corrigir na evidência. Corrijo o TÍTULO e a severidade: "nunca atualiza" é falso. Além de reload, reconnect (`refetchOnReconnect: true`, queryClient.ts:24) e troca de empresa (useSelectiveEmpresaInvalidation.ts:49-84 é fail-closed, e 'solicitacoes-aprovacao-detalhes' NÃO está na allowlist, então é resetada), existe um recurso que o auditor não considerou: `gcTime: 10 * 60 * 1000` (queryClient.ts:9). Ao sair de Contas a Pagar a query perde observers, é coletada em 10 min e o próximo mount busca dados frescos. A defasagem é portanto limitada, não permanente. Rebaixo de Alta para Media: a gravação no servidor tem êxito (nada de perda ou vazamento de dado), o erro é…
- **Caminho de correção**: Padronizar a chave: fazer a query de useContasPagarLogic.ts:118 usar a raiz já invalidada ['solicitacoes-aprovacao', 'detalhes'] (prefixo casa com os invalidateQueries existentes de useAprovacoes.ts), seguindo o padrão documentado em src/hooks/financial/useTotaisFinanceiros.ts:33-42, onde os totais foram aninhados sob a raiz ['contas-pagar'] justamente para herdar as invalidações. Atalho tentador a evitar: acrescentar um invalidateQueries(['solicitacoes-aprovacao-detalhes']) em cada uma das 3 mutations — multiplica o vocabulário de chaves e o próximo fluxo volta a esquecer uma.
- **Etapas estimadas**: 1

### ACH-HK-05 · Vocabulário de queryKeys paralelo e morto: fábrica ['promo-finance'] e helpers de invalidação não casam com nenhuma query real

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/lib/queryClient.ts:276`
- **Outros locais da mesma causa** (7): `src/lib/queryClient.ts:180` · `src/hooks/useFinancialOperations.ts:126` · `src/hooks/useFinancialOperations.ts:215` · `src/hooks/useOptimizedQueries.ts:131` · `src/hooks/useOptimizedQueries.ts:160` · `src/hooks/financial/useDashboardKPIs.ts:7` · `src/hooks/useBoletos.ts:228`
- **Evidência no código**:

```
contasPagar: () => queryClient.invalidateQueries({ queryKey: queryKeys.contasPagar.all() }),
  contasReceber: () => queryClient.invalidateQueries({ queryKey: queryKeys.contasReceber.all() }),
  dashboard: () => queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all() }),
```

- **Saída observada**:

```
$ grep -rn "queryKey: queryKeys\." src/ | grep -v test
src/lib/queryClient.ts:276-284  (só os próprios helpers de invalidação)
$ grep -rn "'promo-finance'" src/ | grep -v test
src/lib/queryClient.ts:181:  all: ['promo-finance'] as const,
src/hooks/useFinancialOperations.ts:126 / :215  (invalidateQueries ['promo-finance','dashboard'])
$ grep -rn "invalidateFinancialData|useInvalidateRelatedQueries" src/ (fora de useOptimizedQueries.ts) -> (vazio)
$ grep -rn "'dashboard-kpis'" src/ | grep -v test
src/hooks/financial/useDashboardKPIs.ts:7 (query) ; src/hooks/useOptimizedQueries.ts:136 (invalidate) ; :267
```

- **Causa raiz**: Existem dois vocabulários de chave: as queries reais usam literais planas (['contas-pagar'], ['boletos'], ['fluxo-caixa-kpis']) e há uma fábrica queryKeys prefixada com 'promo-finance' (src/lib/queryClient.ts:180-235) usada só pelos próprios helpers de invalidação (276-284) e por useFinancialOperations.ts:126,215. Como o matching do TanStack Query é por elemento do array, ['promo-finance',...] nunca casa com ['contas-pagar',...]: toda invalidação construída a partir da fábrica é no-op. Pelo mesmo motivo, useInvalidateRelatedQueries (useOptimizedQueries.ts:131-170) invalida ['fluxo-caixa'], ['saldos-por-banco'], ['evolucao-mensal'], ['status-contas'] e ['conciliacao'], raízes que nenhuma query usa (as reais são ['fluxo-caixa-kpis'], ['views','saldos-contas'], ...), e esse hook não tem nenhum consumidor. Consequência viva hoje: ['dashboard-kpis'] (useDashboardKPIs, renderizado em src/pages/DashboardEmpresa.tsx:59) só é invalidado por esse helper morto — emitir ou cancelar boleto (useBoletos.ts:228,353) não atualiza o contador do dashboard.
- **Impacto no negócio**: Contadores do dashboard da empresa (boletos abertos, divergências pendentes) ficam defasados durante a sessão depois de emitir/cancelar boleto. Pior: qualquer fluxo novo que use esses helpers 'oficiais' vai achar que invalidou cache e não invalidou nada — defeito silencioso embutido no utilitário.
- **O que a verificação adversarial achou**: Núcleo confirmado por mim. `grep -rn "from '@/lib/queryClient'" src` retorna 11 arquivos e NENHUM importa `queryKeys` ou `invalidateQueries` — só `STALE_TIMES`, `GC_TIMES`, `queryConfig` e `queryClient` (src/lib/queryClient.ts:181 define `all: ['promo-finance']`). Logo a fábrica (180-277) e o objeto `invalidateQueries` (279-293) são código morto, não chamados por ninguém. A consequência viva também confere: `grep -rn dashboard-kpis src` dá exatamente 3 ocorrências — a query (src/hooks/financial/useDashboardKPIs.ts:7 `queryKey: ['dashboard-kpis', empresaId]`), a invalidação em src/hooks/useOptimizedQueries.ts:136 dentro de `useInvalidateRelatedQueries`, e o gerador src/hooks/useOptimizedQueries.ts:267; `grep -rn useInvalidateRelatedQueries src` só acha a própria definição (useOptimizedQueries.ts:132), ou seja zero consumidores. E useBoletos.ts:228 e :353 invalidam apenas `['boletos']`. O KPI é consumido em src/pages/DashboardEmpresa.tsx:59 (`useDashboardKPIs(selectedEmpresa || ...)`). Não há invalidação global em lugar nenhum: `grep -rn "invalidateQueries()" src` não retorna nada.
- **Correção na evidência original**: O trecho citado não está na linha 276 (que é `},`). `export const invalidateQueries = {` está em src/lib/queryClient.ts:279, `contasPagar` em 280, `contasReceber` em 281 e `dashboard` em 284 — não são três linhas consecutivas (fornecedores/clientes ficam entre elas). Duas afirmações da causa_raiz estão erradas: (a) "toda invalidação construída a partir da fábrica é no-op" é falso — só os ramos contasPagar/contasReceber/fornecedores/clientes/dashboard levam o prefixo; views (queryClient.ts:235 `['views']`), movimentacoes, transferencias, categorias, formasPagamento e planoContas são chaves planas e casariam com as queries reais; (b) useFinancialOperations.ts:126 e :215 não usam a fábrica, usam o literal `queryClient.invalidateQueries({ queryKey: ['promo-finance', 'dashboard'] })` — que é no-op porque nenhuma query usa essa raiz.
- **Caminho de correção**: 1) Decidir um vocabulário só. O mais barato é remover o prefixo 'promo-finance' da fábrica (src/lib/queryClient.ts:181) e corrigir as raízes de useOptimizedQueries.ts:135-161 para as chaves realmente usadas, mantendo o padrão de aninhamento já documentado em src/hooks/financial/useTotaisFinanceiros.ts:33-42. 2) Acrescentar invalidateQueries(['dashboard-kpis']) nas mutations de boleto (useBoletos.ts:228,299,353), ou aninhar a query do dashboard sob ['boletos']. 3) Apagar o que ficar sem consumidor (useInvalidateRelatedQueries) em vez de deixar helper morto que parece funcionar. Atalho tentador a evitar: migrar as 300+ queries para a fábrica de uma vez — é churn enorme; corrija o prefixo e as raízes erradas.
- **Etapas estimadas**: 3

### ACH-HK-06 · Tela de conciliação depende de remendo manual: as 8 invalidações de ['transacoes-bancarias'] não atingem nenhuma query

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/hooks/useConciliacao.ts:128`
- **Outros locais da mesma causa** (6): `src/hooks/useConciliacao.ts:158` · `src/hooks/useConciliacao.ts:186` · `src/hooks/useConciliacao.ts:259` · `src/hooks/useConciliacao.ts:299` · `src/components/conciliacao/ConciliacaoSplitDialog.tsx:150` · `src/hooks/useConciliacaoPageState.ts:78`
- **Evidência no código**:

```
onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transacoes-bancarias'] });
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
```

- **Saída observada**:

```
$ grep -rn "transacoes-bancarias" src/ | grep -v test
src/components/conciliacao/ConciliacaoSplitDialog.tsx:150 (invalidate)
src/hooks/useOptimizedQueries.ts:160 (invalidate) ; :270 (factory)
src/hooks/useConciliacao.ts:128,158,186,259,299 (invalidate)
-> nenhuma linha com "queryKey: ['transacoes-bancarias'...]" dentro de useQuery
$ grep -rn "\['conciliacao'" src/ | grep -v test
src/hooks/useConciliacaoPageState.ts:78:  const queryKey = ['conciliacao', 'transacoes-banco', selectedBanco] as const;
```

- **Causa raiz**: A lista de transações da tela mora em ['conciliacao','transacoes-banco', selectedBanco] (useConciliacaoPageState.ts:78). Todas as mutations de conciliação (confirmar, inserir, importar, desfazer) invalidam ['transacoes-bancarias'], chave que nenhum useQuery usa. A tela só continua correta porque cada handler reaplica o estado à mão via setTransacoes/setQueryData (useConciliacaoPage.ts:249-258, 290-296, 318-320, 339-341): o cache nunca é relido do banco.
- **Impacto no negócio**: Qualquer efeito da conciliação que o remendo manual não copie (valores após split/ajuste de centavos, campos preenchidos por trigger no banco, conciliação feita por outro usuário) fica invisível até recarregar a página; e o ConciliacaoSplitDialog confia numa invalidação que não faz nada. Conciliação bancária é a base da baixa de contas — divergência aqui vira erro de caixa.
- **O que a verificação adversarial achou**: Confere. `grep -rn transacoes-bancarias src` dá 8 ocorrências e NENHUMA é `queryKey` de `useQuery`: 5 invalidações em src/hooks/useConciliacao.ts (128, 158, 186, 259, 299), 1 em src/components/conciliacao/ConciliacaoSplitDialog.tsx:150, 1 em src/hooks/useOptimizedQueries.ts:160 (dentro do hook morto `useInvalidateRelatedQueries`) e o gerador useOptimizedQueries.ts:270. A única query da tela é src/hooks/useConciliacaoPageState.ts:78 `const queryKey = ['conciliacao', 'transacoes-banco', selectedBanco] as const` — raiz diferente, e matching do TanStack é por elemento, então as invalidações não a alcançam. O remendo manual também confere e é intencional/documentado: useConciliacaoPageState.ts:99-108 define `setTransacoes` via `queryClient.setQueryData(queryKey, ...)`, usado em src/hooks/useConciliacaoPage.ts:189, 250, 284, 318, 339. Não achei nenhum guard acima: nada invalida `['conciliacao']` fora do hook morto, e o `refetch` exposto (useConciliacaoPageState.ts:118) não é chamado por nenhuma mutation. As invalidações de `['contas-pagar']`/`['contas-receber']` nas mesmas mutations sim funcionam.
- **Caminho de correção**: Trocar as 6 invalidações de useConciliacao.ts (128,158,186,259,299) e a de ConciliacaoSplitDialog.tsx:150 para a raiz real ['conciliacao'] — que casa por prefixo com ['conciliacao','transacoes-banco', banco] — e então remover os setTransacoes que só existem para compensar a invalidação morta, mantendo apenas os que dão feedback otimista intencional (documentados em useConciliacaoPage.ts:244-248). Atalho tentador a evitar: inverter e mudar a chave da query para ['transacoes-bancarias', banco]; o comentário de useConciliacaoPageState.ts:64-76 explica por que a chave é por banco, e ['conciliacao'] já é a raiz usada pelo resto do módulo.
- **Etapas estimadas**: 2

### ACH-HK-07 · Badge de aprovações pendentes congela depois da primeira mensagem realtime: o fallback de 30s fica inalcançável

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/hooks/useAprovacoesPendentesCount.ts:89`
- **Outros locais da mesma causa** (2): `src/hooks/useAprovacoesPendentesCount.ts:43` · `src/hooks/useAprovacoesPendentesCount.ts:69`
- **Evidência no código**:

```
refetchInterval: 30000, // fallback
...
    count: realtimeCount ?? query.data ?? 0,
```

- **Causa raiz**: realtimeCount só é escrito pelo listener do channel compartilhado (linha 74) e nunca volta a null. A partir do primeiro evento postgres_changes, `realtimeCount ?? query.data` ignora para sempre o resultado da query — inclusive o refetchInterval de 30s declarado como fallback e as invalidações disparadas no próprio handler (linhas 38-39). O channel é assinado sem callback de status (linha 43: `channel.subscribe()` sem tratar SUBSCRIBED/CHANNEL_ERROR/TIMED_OUT), então uma queda de WebSocket não é detectada nem recuperada.
- **Impacto no negócio**: Depois de uma oscilação de conexão, o contador de aprovações pendentes na sidebar/menu mobile fica parado no último valor recebido. Aprovador não vê que há pagamento esperando liberação — pagamento atrasa sem ninguém perceber.
- **O que a verificação adversarial achou**: O mecanismo descrito no título está errado, mas o defeito existe. Li o arquivo inteiro: `realtimeCount` só é escrito em src/hooks/useAprovacoesPendentesCount.ts:74 (`const listener = (count: number) => setRealtimeCount(count)`) e nunca volta a `null` — confirmado, não há nenhum `setRealtimeCount(null)`. Linha 89 `count: realtimeCount ?? query.data ?? 0` e linha 69 `refetchInterval: 30000, // fallback` existem como citado, e a linha 43 é `sharedChannel = channel.subscribe();`, sem callback de status. Então sim: a partir do primeiro evento, `query.data` e o fallback de 30s ficam permanentemente ignorados, e uma queda de WebSocket não é detectada. O que derruba o TÍTULO: o handler do channel (linhas 24-33) refaz a contagem `head: true` a cada evento `postgres_changes` e notifica os listeners, então o badge NÃO congela no primeiro valor — ele se mantém fresco enquanto o realtime funciona. O congelamento só ocorre com o canal morto, e o supabase-js reconecta sozinho sem reproduzir eventos perdidos, então o badge volta a acertar só na próxima mudança. É fragilidade de resiliência, não quebra de fluxo.
- **Correção na evidência original**: Título/causa_raiz: não congela "depois da primeira mensagem realtime" — o handler (useAprovacoesPendentesCount.ts:24-33) recalcula a contagem em todo evento. O correto é: com `realtimeCount` nunca reposto a null, o fallback de 30s e as invalidações das linhas 38-39 ficam inalcançáveis, e sem callback de status em `channel.subscribe()` (linha 43) um canal morto deixa o badge parado no último valor realtime.
- **Caminho de correção**: 1) Eliminar o estado paralelo: no listener, em vez de setRealtimeCount, chamar queryClient.invalidateQueries(['aprovacoes-pendentes-count']) (já feito na linha 38) e devolver `query.data ?? 0` — a query passa a ser a única fonte, com o refetchInterval voltando a funcionar como fallback real. 2) Tratar o status em subscribe((status) => ...) e refazer a assinatura em CHANNEL_ERROR/TIMED_OUT; o padrão de cleanup com removeChannel já está correto nos outros hooks realtime (src/hooks/useBankAccounts.ts:220-224 tem o comentário de referência). Atalho tentador a evitar: zerar realtimeCount num useEffect de timer — mantém dois estados concorrentes para o mesmo número.
- **Etapas estimadas**: 2

### ACH-HK-08 · Chaves secundárias da mesma entidade nunca invalidadas: drawer da conta a receber e painel de tesouraria mostram dados antigos

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/components/contas-receber/ContaReceberDetailDrawer.tsx:167`
- **Outros locais da mesma causa** (6): `src/components/contas-receber/ContaReceberDetailDrawer.tsx:136` · `src/components/contas-receber/ContaReceberDetailDrawer.tsx:152` · `src/components/tesouraria/FluxoInterEmpresas.tsx:18` · `src/hooks/useBoletos.ts:228` · `src/hooks/useAcordosParcelamento.ts:125` · `src/hooks/useFinancialOperations.ts:212`
- **Evidência no código**:

```
queryKey: ['boletos-conta-receber', conta?.id],
...
    queryKey: ['acordos-conta-receber', conta?.id],
...
    queryKey: ['cobrancas-conta-receber', conta?.id],
```

- **Saída observada**:

```
Varredura cruzando queryKey de useQuery x invalidateQueries em todo o src/ (script Python, modo leitura):
chaves lidas e NUNCA invalidadas, com escrita existente na mesma tabela:
  boletos-conta-receber, acordos-conta-receber, cobrancas-conta-receber (ContaReceberDetailDrawer.tsx:167,152,136)
  transferencias-intercompany (src/components/tesouraria/FluxoInterEmpresas.tsx:18)
escritores: useBoletos.ts:228 (['boletos']), useAcordosParcelamento.ts:125 (['acordos-parcelamento']), useFinancialOperations.ts:212 (['transferencias'])
```

- **Causa raiz**: Cada fluxo de escrita invalida só a raiz da sua lista principal. As queries por entidade (chave com o id da conta) e o painel de tesouraria usam raízes próprias que nenhum onSuccess alcança. Combinado com refetchOnMount:false e gcTime de 10 min (src/lib/queryClient.ts:9,23), o dado permanece do cache ao reabrir a mesma tela na mesma sessão. Em ['transferencias-intercompany'] (FluxoInterEmpresas.tsx:18) o problema é duplo: é a única leitura viva da tabela transferencias, enquanto useCreateTransferencia/useCancelTransferencia invalidam ['transferencias'] — raiz que a query useTransferencias (useFinancialOperations.ts:170) expõe mas nenhuma tela consome.
- **Impacto no negócio**: Operador emite boleto ou cria acordo para uma conta, reabre o detalhe da conta e não vê o que acabou de criar — tende a emitir de novo (boleto duplicado para o cliente). Em Tesouraria, o fluxo entre empresas não mostra a transferência recém-feita, e as sugestões de redistribuição de saldo são calculadas sobre dado velho.
- **O que a verificação adversarial achou**: As chaves confirmam, mas a consequência está inflada. Confirmei que `grep -rn "boletos-conta-receber|acordos-conta-receber|cobrancas-conta-receber" src` retorna APENAS as três declarações de query em src/components/contas-receber/ContaReceberDetailDrawer.tsx:136, :152 e :167 — zero invalidações em qualquer arquivo. Idem `transferencias-intercompany`: só src/components/tesouraria/FluxoInterEmpresas.tsx:18, e `useTransferencias` (useFinancialOperations.ts:168) não tem consumidor nenhum, enquanto useCreateTransferencia invalida `['transferencias']` (useFinancialOperations.ts:212). O que o auditor deixou passar: o drawer é renderizado sem condicional (src/pages/ContasReceberConteudoConteudo3.tsx:29) e cada query tem `enabled: !!conta?.id && open`; em node_modules/@tanstack/query-core/build/modern/queryObserver.js:458, `shouldFetchOptionally` retorna true quando `resolveEnabled(prevOptions.enabled, query) === false && isStale(...)` — logo fechar e reabrir o drawer FORÇA refetch assim que passa o staleTime, apesar do `refetchOnMount: false`. A janela de dado velho é o staleTime de 2 min (queryClient.ts:7), não o gcTime de 10 min. Sobra como defeito real: escrita feita com o drawer aberto não reflete nas três abas, e o painel de tesouraria (que desmonta na navegação e remonta com cache + refetchOnMount:false) mostra transferências velhas por até 10 min.
- **Correção na evidência original**: Causa_raiz: "Combinado com refetchOnMount:false e gcTime de 10 min, o dado permanece do cache ao reabrir a mesma tela na mesma sessão" é falso para o drawer — o toggle de `enabled` (false→true ao reabrir) dispara refetch quando o dado está stale, por `shouldFetchOptionally` (node_modules/@tanstack/query-core/build/modern/queryObserver.js:458). Vale só dentro dos 2 min de staleTime. A parte de `['transferencias-intercompany']` se sustenta integralmente.
- **Caminho de correção**: Aninhar as chaves secundárias sob a raiz que já é invalidada, exatamente como src/hooks/financial/useTotaisFinanceiros.ts:33-42 documenta: ['boletos','por-conta-receber', contaId], ['acordos-parcelamento','por-conta-receber', contaId], ['transferencias','intercompany']. Nenhum onSuccess precisa mudar — o prefixo passa a casar. Atalho tentador a evitar: espalhar invalidateQueries novo em cada mutation (useBoletos tem 4 mutations, useAcordosParcelamento 3) ou forçar refetchOnMount:true só nessas queries, o que mascara o problema e derruba o ganho de navegação descrito em src/lib/queryClient.ts:20-23.
- **Etapas estimadas**: 2

### ACH-HK-09 · Falha de leitura em telas de segurança é exibida como estado vazio tranquilizador (MFA aparece desativado, zero alertas, zero sessões)

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/hooks/useMFA.ts:44`
- **Outros locais da mesma causa** (6): `src/hooks/useMFA.ts:36` · `src/hooks/useSecurityAlerts.ts:83` · `src/hooks/useSecurityAlerts.ts:91` · `src/hooks/useSessions.ts:81` · `src/hooks/useSessions.ts:87` · `src/components/auth/MFASettings.tsx:43`
- **Evidência no código**:

```
if (error) {
        logger.error('[useMFA] Erro ao buscar fatores MFA:', error);
        return;
      }
      ...
    } catch {
      // Silently fail - MFA state will remain default
```

- **Causa raiz**: Os três hooks de segurança buscam dados com useState+useEffect (fora do TanStack Query, contra a regra do projeto) e, no erro, só logam e retornam, deixando o finally zerar isLoading. Não há estado de erro para a UI: isEnabled fica false (useMFA.ts:19), alerts/sessions ficam [] (useSecurityAlerts.ts:87, useSessions.ts:84). O consumidor MFASettings.tsx:43 só recebe isEnabled/isLoading, então renderiza 'MFA desativado' quando na verdade a consulta falhou.
- **Impacto no negócio**: Usuário com MFA ativo vê a tela dizendo que não tem MFA e pode tentar cadastrar de novo; o administrador vê 'nenhum alerta de segurança' e 'nenhuma sessão ativa' quando a consulta falhou. Falha de leitura virando sinal verde é o pior resultado possível numa tela de segurança.
- **O que a verificação adversarial achou**: Sustenta-se. Li os três hooks inteiros e não há camada acima que trate o erro. src/hooks/useMFA.ts:36-39 `if (error) { logger.error(...); return; }` sai antes de setFactors/setIsEnabled, e o `} catch {` de :44-45 (`// Silently fail - MFA state will remain default`) engole qualquer exceção; o `finally` de :46-48 zera isLoading do mesmo jeito. O objeto retornado em :171-182 (factors, isEnabled, isLoading, enrollmentData, startEnrollment, verifyEnrollment, unenroll, verifyCode, cancelEnrollment, refresh) não tem nenhum campo de erro — logo nenhum consumidor consegue distinguir 'sem MFA' de 'consulta falhou'. Mesmo padrão em src/hooks/useSecurityAlerts.ts:83-86 e :90-92 e em src/hooks/useSessions.ts:80-83 e :87-89 (`// Silently fail - sessions will remain empty`). Varri os consumidores: `grep -rn 'useMFA|useSecurityAlerts|useSessions' src` devolve apenas src/components/auth/MFASettings.tsx:43-44 e src/components/security/RateLimitDashboard.tsx:52 — nenhum dos dois recebe estado de erro (RateLimitDashboard:52 pega só alerts/unresolvedCount/resolveAlert, nem o isLoading), e MFASettings.tsx:76-82 só renderiza spinner enquanto isLoading, caindo direto na UI de 'desativado' depois. Não existe wrapper de leitura no projeto: src/lib/supabase-write.ts (mustSucceed/bestEffort) cobre só escritas, e a regra ESLint citada ali é `no-floating-supabase-write`. Nenhum ErrorBoundary pode ajudar porque nada é lançado. Confirmei também que isEnabled não gatilha nenhum controle de acesso — useMFA tem um único consumidor — então o efeito é desinformação de tela, não bypass de MFA.
- **Correção na evidência original**: O campo `arquivo` aponta useMFA.ts:44, que é o `} catch {`; o trecho citado é um composto de duas regiões (36-39 e 44-45), com `...` no meio — existe, mas não contíguo em :44. Dois ponteiros da causa_raiz estão deslocados em 1-2 linhas: os setters ficam em useSecurityAlerts.ts:88-89 (não :87, que é linha vazia) e useSessions.ts:86 (não :84). E MFASettings.tsx:43 desestrutura `{ factors, isEnabled, isLoading, unenroll }`, não apenas isEnabled/isLoading — irrelevante para a conclusão, pois nenhum desses campos carrega erro.
- **Caminho de correção**: Migrar os três para useQuery (padrão do projeto; src/hooks/useAsaas.ts:13-26 é um exemplo curto de referência) e usar isError na tela para mostrar 'não foi possível verificar' em vez de vazio. Se a migração não couber na tarefa, o mínimo é expor um `error` no retorno de cada hook e tratá-lo no componente. Atalho tentador a evitar: inicializar isEnabled como true ou inventar valor padrão — o certo é distinguir 'desconhecido' de 'desativado'.
- **Etapas estimadas**: 2

### ACH-HK-10 · Criação de acordo faz três escritas sem transação: falha no meio deixa acordo órfão sem parcelas

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/hooks/useAcordosParcelamento.ts:106`
- **Outros locais da mesma causa** (2): `src/hooks/useAcordosParcelamento.ts:58` · `src/hooks/useAcordosParcelamento.ts:114`
- **Evidência no código**:

```
const { error: parcelasError } = await supabase.from('parcelas_acordo').insert(parcelas);

      if (parcelasError) throw parcelasError;
```

- **Causa raiz**: criarAcordoMutation executa três escritas sequenciais do cliente (acordos_parcelamento linha 58, parcelas_acordo linha 106, contas_receber linha 114) sem transação nem compensação. Se o insert das parcelas falhar, o acordo já gravado permanece no banco com zero parcelas, o onError mostra 'Erro ao criar acordo' e o usuário repete a operação — gerando um segundo acordo (novo numero_acordo) para a mesma dívida.
- **Impacto no negócio**: Acordos fantasma, sem parcelas, aparecem na lista de acordos, nas estatísticas e no detalhe da conta a receber; dívida renegociada passa a ter dois acordos, confundindo a cobrança e o valor em negociação.
- **O que a verificação adversarial achou**: Sustenta-se, com impacto hoje teórico. Trecho confere literalmente em src/hooks/useAcordosParcelamento.ts:106-108. A sequência é toda client-side dentro de um único mutationFn, sem transação: rpc('gerar_numero_acordo') :54, insert em acordos_parcelamento :58-82 com `.select().single()`, insert em parcelas_acordo :106-108, update em contas_receber :114-117. Procurei compensação no servidor e não existe: `SELECT ... FROM pg_trigger JOIN pg_class ... WHERE relname IN ('acordos_parcelamento','parcelas_acordo')` devolve um único trigger, `set_updated_at_d9c737e24ed42de7266f` → update_updated_at_column em acordos_parcelamento — nenhum trigger gera parcelas nem faz rollback. Não há Edge Function nem RPC que encapsule a criação (`grep -rln 'criar_acordo|acordos_parcelamento' supabase/functions/` não retorna nada). O onError :129-132 só loga e dá toast, sem desfazer o insert de :58. Confirmei o caminho de retomada: src/components/cobranca/AcordoParcelamentoDialog.tsx:107-134 fecha o diálogo e faz form.reset() apenas no callback onSuccess (:124-132) — em erro o formulário permanece preenchido e um novo submit chama gerar_numero_acordo outra vez, produzindo um segundo acordo para a mesma dívida. Ressalva de impacto medida no banco: `SELECT a.id, a.numero_acordo, ... FROM acordos_parcelamento a` devolve 0 linhas (count:0) — a funcionalidade nunca foi usada em produção, então não há dado corrompido hoje.
- **Correção na evidência original**: Evidência do auditor confere linha por linha (58, 106, 114 e o trecho de 106-108). Acrescento o que faltava: zero registros em acordos_parcelamento em produção, portanto é defeito latente e não incidente em curso — o que mantém a severidade em Media e não a eleva.
- **Caminho de correção**: Mover as três escritas para uma função no banco (RPC) que faça acordo + parcelas + update das contas numa transação e devolva o acordo, chamando-a por uma única mutation — é o mesmo caminho já adotado no projeto para operações compostas. Como é DDL/migration em produção, abrir a PR e chamar o dono (AGENTS.md §6.6). Atalho tentador a evitar: 'rollback manual' deletando o acordo no catch — o delete também pode falhar e o estado fica pior.
- **Etapas estimadas**: 2

### ACH-HK-11 · Lista de assinaturas ASAAS fora do TanStack Query: invalidações mortas e atualização dependendo de remontagem forçada

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/hooks/useAsaas.ts:135`
- **Outros locais da mesma causa** (4): `src/hooks/useAsaas.ts:144` · `src/components/asaas/AssinaturasListPanel.tsx:64` · `src/components/asaas/AssinaturasListPanel.tsx:80` · `src/pages/Asaas.tsx:277`
- **Evidência no código**:

```
const criarAssinatura = useMutation({
    mutationFn: (payload) => invokeAsaas('criar_assinatura', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asaas-subscriptions'] });
```

- **Saída observada**:

```
$ grep -rn "asaas-subscriptions" src/ | grep -v test
src/hooks/useAsaas.ts:135
src/hooks/useAsaas.ts:144
(nenhum useQuery com essa chave)
$ sed -n '64,82p' src/components/asaas/AssinaturasListPanel.tsx -> fetchSubscriptions() com useState/setLoading + supabase.functions.invoke, useEffect deps [empresaId]
```

- **Causa raiz**: A lista de assinaturas é buscada com useState + useEffect + supabase.functions.invoke (AssinaturasListPanel.tsx:64-82), contrariando a regra do projeto de consultar via TanStack Query. Por isso as duas invalidações de ['asaas-subscriptions'] em useAsaas.ts (135, 144) não atingem nada. A tela só se atualiza porque src/pages/Asaas.tsx:277 remonta o painel com key={`subs-${refreshKey}`} quando o diálogo fecha (linha 315) — um contorno, não a invalidação de cache. O cancelamento é remendado à mão (AssinaturasListPanel.tsx:88) e o useEffect da linha 80 omite fetchSubscriptions das dependências.
- **Impacto no negócio**: Cobrança recorrente de clientes depende de um truque de remontagem para aparecer na tela: qualquer mudança nesse diálogo (criar assinatura sem fechar o modal, criar de outra tela) deixa a lista desatualizada e o operador pode cadastrar a assinatura duas vezes, cobrando o cliente em dobro.
- **O que a verificação adversarial achou**: Sustenta-se, e a parte central é verificável por comando. `grep -rn 'asaas-subscriptions' src/` devolve exatamente duas linhas, src/hooks/useAsaas.ts:135 e :144, ambas invalidateQueries — não existe nenhum useQuery com essa queryKey em todo o src, logo as duas invalidações não atingem cache algum. A lista é de fato buscada fora do TanStack Query: src/components/asaas/AssinaturasListPanel.tsx:57-58 (useState para subscriptions/loading) e :64-79, que chama supabase.functions.invoke('asaas-proxy', { body: { action: 'listar_assinaturas' ... } }) direto. A atualização após criar depende da remontagem: src/pages/Asaas.tsx:277 `<AssinaturasListPanel key={`subs-${refreshKey}`} empresaId={empresaId} />` e :313-316 `onOpenChange={(v) => { setAssinaturaOpen(v); if (!v) setRefreshKey((k) => k + 1); }}` — a nova key desmonta e remonta o painel, cujo useEffect refaz o fetch. O cancelamento é remendado em memória em :88-89 (`await cancelarAssinatura.mutateAsync(...)` seguido de `setSubscriptions((prev) => prev.filter(...))`). Não encontrei camada acima que corrija nada disso. Mantenho Baixa: existe botão de refresh manual em :106-112 e o contorno de remontagem funciona de fato, então o efeito é fragilidade de manutenção (invalidação morta que dá falsa impressão de cobertura), não quebra de fluxo.
- **Correção na evidência original**: Dois ponteiros deslocados: o useEffect com dependências incompletas está em AssinaturasListPanel.tsx:81-83 (`}, [empresaId]);` na linha 83), não em :80, que é linha vazia; e o remendo manual do cancelamento é a linha :89 (setSubscriptions), sendo :88 o mutateAsync. O trecho transcrito omite a anotação de tipo real de useAsaas.ts:133 (`mutationFn: (payload: Record<string, unknown>) => invokeAsaas('criar_assinatura', payload),`) — paráfrase, não invenção; as linhas 135 e 144 conferem exatamente.
- **Caminho de correção**: Trocar fetchSubscriptions por um useQuery com queryKey ['asaas-subscriptions', empresaId] dentro do próprio useAsaas, ao lado das outras queries do hook (useAsaas.ts:13 e :55 são a referência de padrão, incluindo enabled: !!empresaId); as invalidações existentes passam a funcionar e o key={`subs-${refreshKey}`} de Asaas.tsx:277 pode sair. Atalho tentador a evitar: só remover as invalidações 'inúteis' — isso consolida o fetch manual e mantém a tela dependente da remontagem.
- **Etapas estimadas**: 2


---

## Regras de negócio e cálculo financeiro/tributário

13 achados confirmados.

### ACH-RN-01 · Régua de cobrança: branch de produção é um stub e o cron diário falha há dias

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20261117010000_marcar_contas_vencidas.sql:123`
- **Outros locais da mesma causa** (4): `supabase/migrations/20261117010000_marcar_contas_vencidas.sql:123-127` · `src/hooks/useReguaCobranca.ts:125` · `src/hooks/useReguaCobranca.ts:144` · `banco: cron.job jobid=24 e public.processar_regua_cobranca(uuid,boolean)`
- **Evidência no código**:

```
ELSE
        result := jsonb_build_object(
            'total_enfileirados', 0,
            'message', 'Lógica de produção: disparos agendados.'
        );
```

- **Saída observada**:

```
cron.job (jobid 24): schedule '0 9 * * *', command 'select public.processar_regua_cobranca(null, false);'
cron.job_run_details jobid=24 (6 execuções mais recentes, 17/11 a 22/11): todas status=failed
return_message: "ERROR:  Sem permissão para esta empresa | CONTEXT: PL/pgSQL function processar_regua_cobranca(uuid,boolean) line 6 at RAISE"
(jobid 2, 'SELECT public.invocar_regua_cobranca(false)' às 12:00 UTC: succeeded)
```

- **Causa raiz**: A RPC processar_regua_cobranca nunca foi implementada: no modo produção devolve total_enfileirados fixo em 0 e não grava nada em fila de cobrança. Além disso o cron 24 a chama com p_empresa_id NULL, condição que a própria função rejeita na linha 6 — o job falha em 100% das execuções. A régua que realmente funciona é outra (Edge executar-regua-cobranca, cron 2), e a tela continua apontando para a RPC morta.
- **Impacto no negócio**: O botão "Processar régua" avisa que a cobrança foi disparada quando nada foi enviado, e uma rotina diária aparece quebrada todos os dias. O dono acredita estar cobrando inadimplentes que nunca recebem nada por esse caminho.
- **O que a verificação adversarial achou**: CONFIRMADO, com duas correções de fato e rebaixamento de severidade.

1) O trecho existe exatamente onde foi citado. `grep -n` em supabase/migrations/20261117010000_marcar_contas_vencidas.sql devolve linha 123 = `    ELSE`, 124-127 = o `jsonb_build_object` com `'total_enfileirados', 0`. Migration aplicada em produção (version 20261117010000, name marcar_contas_vencidas, em supabase_migrations.schema_migrations).

2) O corpo que ROTA em produção é o stub. `pg_get_functiondef` de public.processar_regua_cobranca(uuid,boolean) no banco bwwbeyolnnzppeuhgkcd devolve o mesmo corpo do arquivo: o ramo ELSE retorna literal `'total_enfileirados', 0` e não escreve em nenhuma tabela. Nenhum INSERT/UPDATE no corpo.

3) Cron 24 existe e falha. `SELECT jobid,jobname,schedule,command,active FROM cron.job` → jobid=24, jobname='processar-regua-cobranca-diario', schedule='0 9 * * *', active=true, command='select public.processar_regua_cobranca(null, false);'. Em cron.job_run_details: jobid 24 tem 9 execuções `failed` com return_message 'ERROR:  Sem permissão para esta empresa / CONTEXT:  PL/pgSQL function processar_regua_cobranca(uuid,boolean) line 6 at RAISE', de 2026-11-14 09:00 a 2026-11-22 09:00 — 9 dias consecutivos, todas as execuções desde 14/11.

4) A régua que funciona é outra, como o auditor disse. jobid=2 'executar-regua-cobranca-diaria', '0 12 * * *', chama public.invocar_regua_cobranca(false) (supabase/migrations/20260822115000_agendar_regua_cobranca.sql:24-32 faz net.http_post para functions/v1/executar-regua-cobranca) e tem 92 execuções `succeeded`, 0 failed, última…
- **Correção na evidência original**: Duas correções: (a) 'o job falha em 100% das execuções' é falso historicamente — jobid 24 teve 80 execuções `succeeded` entre 2026-08-26 e 2026-11-13 e só passou a falhar em 100% a partir de 2026-11-14 (9/9 failed). A guarda `p_empresa_id IS NULL OR NOT empresa_acessivel(...)` não veio de 20261117010000 (essa migration só muda o filtro de status da contagem de simulação, conforme seu próprio comentário nas linhas 95-99); ela é cobrada por supabase/migrations/20260902170000_fix_rpcs_security_definer_sem_escopo.sql e referida em supabase/migrations/20261102000000_registrar_grupo_b_rls_cross_tenant.sql:62-64. A quebra do cron 24 é posterior e coincide com 2026-11-14, não com a migration citada. (b) 'a tela continua apontando para a RPC morta' subestima: a tela não recebe 0 silencioso, recebe erro 42501 em ambos os botões, porque FilaCobrancasPanel.tsx:75 e :85 não passam empresaId. O…
- **Caminho de correção**: 1) Apontar useProcessarRegua para a régua que funciona: trocar supabase.rpc('processar_regua_cobranca') por supabase.functions.invoke, no mesmo padrão já usado em useProcessarFila (src/hooks/useReguaCobranca.ts:155-160), e usar o campo 'processed' devolvido pela Edge no toast. 2) Remover o cron 24 (ou corrigi-lo para iterar as empresas ativas), deixando só o cron 2, que tem histórico 'succeeded'. 3) Dropar a RPC stub ou deixá-la apenas no modo simulate. Atalho a evitar: fazer o cron 24 passar um empresa_id fixo — esconde a falha e deixa as demais empresas sem régua.
- **Etapas estimadas**: 2

### ACH-RN-02 · Conciliação quita o título pelo valor cheio mesmo quando a transação bancária é de outro valor

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/components/conciliacao/ConciliacaoManualDialog.tsx:103`
- **Outros locais da mesma causa** (4): `src/components/conciliacao/ConciliacaoManualDialog.tsx:103-110` · `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql:1008-1014` · `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql:1018-1026` · `supabase/functions/conciliacao-proxy/index.ts:83-100`
- **Evidência no código**:

```
const valorDiff = Math.abs(transacao.valor) - lancamento.valor;
      const isWithinPennyTolerance = Math.abs(valorDiff) <= 0.5; // TOLERANCIA_CENTAVOS

      await confirmarConciliacao.mutateAsync({
        ajusteCentavos: isWithinPennyTolerance ? valorDiff : 0,
```

- **Causa raiz**: A tolerância de centavos é calculada mas não é usada como guarda: fora da tolerância o código apenas zera o ajuste e confirma assim mesmo. A RPC confirmar_conciliacao_manual grava status 'pago'/'recebido' e valor_pago/valor_recebido = valor + ajuste, isto é, o valor NOMINAL do título, sem olhar o valor da transação nem o saldo em aberto. Não existe caminho de baixa parcial nem validação de valor no banco.
- **Impacto no negócio**: Conciliar um depósito de R$ 300 contra um título de R$ 1.000 fecha o título como totalmente recebido: somem R$ 700 das contas a receber e da inadimplência, sem rastro.
- **O que a verificação adversarial achou**: Tentei derrubar em quatro camadas e nenhuma segura.

1) O trecho existe exatamente onde foi citado. `grep -n` em src/components/conciliacao/ConciliacaoManualDialog.tsx devolve: linha 103 `const valorDiff = Math.abs(transacao.valor) - lancamento.valor;`, linha 104 `const isWithinPennyTolerance = Math.abs(valorDiff) <= 0.5; // TOLERANCIA_CENTAVOS`, linha 110 `ajusteCentavos: isWithinPennyTolerance ? valorDiff : 0,`. `isWithinPennyTolerance` não aparece em mais nenhuma linha do arquivo — não é guarda, só escolhe entre gravar o ajuste e gravar zero.

2) Não há guarda na camada acima. O botão em src/components/conciliacao/ConciliacaoManualDialog.tsx:308 é `disabled={!selectedLancamento || isLoading}` — nenhuma condição de valor. A lista (linhas 218-220) calcula `isExactMatch`/`isCloseMatch` e os usa SOMENTE para pintar Badge; todo lançamento do tipo compatível continua selecionável. E a lista não é filtrada por valor na origem: src/hooks/useConciliacaoPage.ts:60-90 monta `lancamentosSistema` com TODOS os contas_pagar/contas_receber, sem recorte por valor da transação, e src/pages/Conciliacao.tsx:313-318 passa esse array inteiro ao diálogo.

3) Não há validação no servidor. supabase/functions/_shared/validation.ts:375 declara `ajusteCentavos: z.number().optional().nullable()` — sem `.min`/`.max`. supabase/functions/conciliacao-proxy/index.ts:83 só faz `Number.isFinite(...) ? Number(...) : 0` e repassa em :98 `p_ajuste_centavos: ajuste`. O proxy nunca lê o valor da transação nem o do título, logo não pode comparar.

4) EXECUTADO — não existe constraint nem trigger no banco que…
- **Correção na evidência original**: Linhas e trechos citados estão corretos (ConciliacaoManualDialog.tsx:103-110; 20260831153000_corrigir_12_erros_lint_funcoes.sql:1008-1014 e 1018-1026, com os UPDATEs em 1008/1013 e 1020/1025; conciliacao-proxy/index.ts:83-100). Uma incompletude nos `locais`: o ponto de entrada em produção não é o overload de 5 args citado, e sim o de 6 args definido em supabase/migrations/20260913140000_rpcs_atomicas_fluxos_multi_passo.sql:41-96 (`confirmar_conciliacao_manual(uuid,uuid,uuid,uuid,numeric,jsonb)`), que o proxy chama e que faz `PERFORM` do de 5 args — este sim é o que grava valor_pago/valor_recebido, e seu corpo em produção é byte a byte o da migration citada. Severidade: corrijo Critica para Alta. O fluxo principal (valor exato, ou dentro de R$0,50) funciona e não há vazamento entre empresas — a RPC valida `user_empresas` e `empresa_id` dos títulos antes de escrever. O defeito é função…
- **Caminho de correção**: 1) No banco, validar dentro da RPC: comparar o valor da transação com o saldo em aberto do título e, fora da tolerância, gravar status 'parcial' com valor proporcional (status já previsto em chk_contas_pagar_status) ou levantar exceção. 2) No cliente, bloquear a confirmação fora da tolerância em vez de zerar o ajuste — o aceite automático em src/lib/conciliacao-page-helpers.ts:239-243 já faz o certo (só confirma dentro da tolerância) e serve de referência. Atalho a evitar: corrigir só a tela — quem chamar a Edge/RPC direto continua quitando títulos inteiros.
- **Etapas estimadas**: 2

### ACH-RN-03 · Não existe máquina de estados: pago vira cancelado, cancelado volta a pendente

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/hooks/useContasPagarLogic.ts:352`
- **Outros locais da mesma causa** (5): `src/hooks/useContasPagarLogic.ts:334-349` · `src/hooks/useContasPagarLogic.ts:352-364` · `src/hooks/useContasReceberLogic.ts:277-293` · `src/hooks/useContasReceberLogic.ts:297-302` · `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:549-553`
- **Evidência no código**:

```
const handleBulkCancel = () => {
        await updateMutation.mutateAsync({
          id,
          expected_updated_at: selecionadas.get(id)?.updated_at ?? null,
          status: 'cancelado',
```

- **Saída observada**:

```
pg_constraint (contype='c'):
contas_pagar: chk_contas_pagar_status CHECK (status = ANY (ARRAY['pendente','pago','vencido','cancelado','parcial']))
contas_receber: contas_receber_status_check CHECK (status = ANY (ARRAY['pendente','recebido','pago','vencido','cancelado','parcial','atrasado','em_acordo']))
pg_trigger em contas_pagar/contas_receber: apenas set_updated_at_* e trg_anexos_sync_empresa (AFTER UPDATE OF empresa_id) — nenhum guarda de transição
```

- **Causa raiz**: As constraints validam só o conjunto de valores, nunca o par (origem, destino), e não há gatilho de transição. As ações em massa gravam status por UPDATE direto sem checar o estado atual, e o gatilho de sincronia ainda regrava 'pendente' no ELSE do CASE quando a soma das movimentações cai a zero, ressuscitando títulos cancelados.
- **Impacto no negócio**: Um título já pago pode ser cancelado sem estorno (a despesa some do resultado mas o dinheiro saiu), e um título cancelado pode voltar para a fila de cobrança. O histórico deixa de servir para auditoria.
- **O que a verificação adversarial achou**: Tentei derrubar o achado por constraint, trigger, RLS e guard de UI — nenhum caminho o refuta.

(1) Ancoras conferidas lendo os arquivos. src/hooks/useContasPagarLogic.ts:352 = `const handleBulkCancel = () => {`; :360 = `status: 'cancelado',`; :334 = `handleBulkMarkAsPaid`; :343 = `status: 'pago',`. src/hooks/useContasReceberLogic.ts:295 = `const handleBulkCancel = useCallback(() => {`; :300 = `.update({ status: 'cancelado' })`. Na migration 20261027120000, `WHEN v_total > 0 THEN 'parcial'` esta na linha 552 e `ELSE 'pendente'` na 553 — dentro do range 549-553 citado.

(2) Constraints validam SO o conjunto de valores, confirmado no banco ao vivo (pg_constraint): contas_pagar/chk_contas_pagar_status = CHECK (status = ANY (ARRAY['pendente','pago','vencido','cancelado','parcial'])); contas_receber/contas_receber_status_check = lista analoga com 8 valores. Nenhuma referencia ao par (origem, destino).

(3) Nao existe gatilho de transicao. pg_trigger nas duas tabelas retorna apenas 4 triggers de usuario: set_updated_at_* (update_updated_at_column) e trg_anexos_sync_empresa (sincroniza_empresa_dos_anexos). Nenhum valida status.

(4) RLS nao cobre. As unicas policies UPDATE/ALL sao contas_pagar_tenant_rw e contas_receber_tenant_rw, ambas com qual/with_check = has_role(admin|financeiro) AND empresa_acessivel(empresa_id). Gate de papel e tenant, sem nenhum predicado de status.

(5) Nao ha guard em camada acima. O caminho de contas_pagar passa por useUpdateContaPagar -> updateComLockOtimista('contas_pagar', id, expected_updated_at, data) em src/hooks/financial/useContasPagar.ts:184,…
- **Correção na evidência original**: O campo "trecho" do auditor e uma citacao emendada: junta a linha 352 diretamente nas 356-360, pulando 353-355. Conteudo e ancoras corretos, mas o bloco nao e texto contiguo. Trecho contiguo real de src/hooks/useContasPagarLogic.ts:352-361:

  const handleBulkCancel = () => {
    const selecionadas = snapshotOuToast();
    if (!selecionadas) return;
    bulkActionsHook.executeBulkAction(
      async (id) => {
        await updateMutation.mutateAsync({
          id,
          expected_updated_at: selecionadas.get(id)?.updated_at ?? null,
          status: 'cancelado',
        });

Severidade mantida em Alta (nao inflada, nao Critica): nao ha vazamento entre empresas nem perda de dado, e o fluxo feliz funciona; mas titulo pago virado 'cancelado' mantem valor_pago fora do conjunto de pagos, e titulo cancelado que volta a 'pendente' reentra na fila de pagamento — funcao de registro…
- **Caminho de correção**: Criar gatilho BEFORE UPDATE OF status em contas_pagar e contas_receber com a matriz de transições permitidas (pendente/parcial/vencido -> pago|cancelado; pago -> só estorno explícito; cancelado -> nenhum), levantando exceção fora dela; e no fn_sync_valor_pago_movimentacao preservar 'cancelado' em vez de cair no ELSE 'pendente'. Mexe em dado de produção: PR fica aberta para o dono (AGENTS.md 6.6). Atalho a evitar: validar a transição só nos hooks — as duas tabelas são graváveis direto via PostgREST por admin/financeiro.
- **Etapas estimadas**: 2

### ACH-RN-04 · Dois vocabulários de status para o mesmo fato: cada tela e vista enxerga um subconjunto diferente

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/pages/Financeiro.tsx:92`
- **Outros locais da mesma causa** (11): `src/pages/Financeiro.tsx:86` · `src/hooks/useCobrancas.ts:125` · `src/hooks/useFluxoCaixa.ts:55` · `src/hooks/useFluxoCaixa.ts:72` · `src/hooks/useFluxoCaixa.ts:126` · `src/hooks/useFluxoCaixa.ts:138` · `src/hooks/useContasReceberLogic.ts:284` · `src/components/contas-receber/BaixaAutomaticaDialog.tsx:167` · `src/hooks/useAcordosParcelamento.ts:323` · `banco: view vw_fluxo_caixa (status IN pendente,parcial)` _(+1 outros)_
- **Evidência no código**:

```
const receivedThisMonth = (contasReceber ?? [])
      .filter(
        (c) =>
          c.status === 'recebido' &&
          c.data_recebimento?.startsWith(new Date().toISOString().slice(0, 7))
```

- **Saída observada**:

```
contas_receber_status_check aceita 'recebido' E 'pago' (e 'vencido' E 'atrasado').
SELECT status, count(*) FROM contas_receber GROUP BY 1 => cancelado 14, vencido 4, recebido 2.
Escritores de 'recebido': confirmar_conciliacao_manual, useAcordosParcelamento.ts:323. Escritores de 'pago': useContasReceberLogic.ts:284, BaixaAutomaticaDialog.tsx:167, fn_sync_valor_pago_movimentacao.
Leitores: vw_metricas_cobranca conta só 'recebido'; useCobrancas.ts:125 filtra só 'pago'; vw_fluxo_caixa usa ['pendente','parcial']; useFluxoCaixa.ts usa ['pendente','vencido','parcial'].
```

- **Causa raiz**: Não há inventário único de status por tabela: a constraint aceita sinônimos ('pago' e 'recebido', 'vencido' e 'atrasado') e cada tela, hook, view e função escolhe o seu subconjunto. Quitação, recuperação de inadimplência e projeção de caixa passam a depender de qual caminho gravou o título.
- **Impacto no negócio**: O mesmo título aparece recebido numa tela, pendente noutra e sumido numa terceira. Recebido no mês, taxa de recebimento, inadimplência recuperada e fluxo de caixa dão números diferentes para a mesma realidade.
- **O que a verificação adversarial achou**: Tentei derrubar por três vias e todas falharam.

(1) Evidência existe exatamente onde citado. `src/pages/Financeiro.tsx:92` → `c.status === 'recebido' &&` (grep -n confirma :89 receivedThisMonth, :92 o literal). `src/hooks/useCobrancas.ts:125` → `.eq('status', 'pago')` (bloco "contas recuperadas", :121-125). `src/hooks/useFluxoCaixa.ts:55,72,126,138` → `.in('status', ['pendente', 'vencido', 'parcial'])` nas quatro. `src/hooks/useContasReceberLogic.ts:284` → `status: 'pago'` (handleBulkMarkAsReceived). `src/components/contas-receber/BaixaAutomaticaDialog.tsx:167` → `status: 'pago'`. `src/hooks/useAcordosParcelamento.ts:323` → `status: 'recebido'`.

(2) Não existe constraint nem trigger que impeça. EXECUTADO, pg_constraint em contas_receber: `contas_receber_status_check` = `CHECK (status = ANY (ARRAY['pendente','recebido','pago','vencido','cancelado','parcial','atrasado','em_acordo']))` — a constraint ACEITA explicitamente os dois sinônimos de quitação ('recebido' E 'pago') e os dois de atraso ('vencido' E 'atrasado'). Triggers em contas_receber (EXECUTADO, pg_trigger): só `set_updated_at_...` (update_updated_at_column) e `trg_anexos_sync_empresa` — nenhum normaliza status. Portanto nada no banco converge os vocabulários.

(3) Divergência numérica real, com dados de produção. EXECUTADO: `SELECT status, count(*) FROM contas_receber GROUP BY status` → cancelado 14, vencido 4, recebido 2. Os dois 'recebido' são id 0168bf7e (valor 1800, data_recebimento 2026-08-04) e c5f8072d (valor 2100, 2026-08-11), ambos empresa 610db558, valor_recebido NULL. Rodando as três regras sobre a…
- **Correção na evidência original**: Evidência do auditor está correta; acrescento o que ele deixou passar e que fecha o caso: `src/hooks/useContasReceberLogic.calculos.ts:42` já trata os dois como sinônimos para o MESMO conceito — `if ((c.status !== 'pago' && c.status !== 'recebido') || !c.data_recebimento) return false;` em totalRecebidoMes. Isso prova que Financeiro.tsx:92 é o outlier (e não divergência de opinião): a tela de Contas a Receber e a tela Financeiro calculam "recebido no mês" sobre a mesma tabela com regras diferentes. Também ausente da lista: `supabase/functions/asaas-proxy/index.ts:1399` (webhook grava 'pago') e `src/hooks/useBulkActions.ts:268` (grava 'pago').
- **Caminho de correção**: 1) Escolher um vocabulário canônico por tabela (sugestão: 'pago' nas duas, que é o que o gatilho grava) e migrar as 2 linhas 'recebido' existentes. 2) Centralizar as listas em constantes compartilhadas (ex.: STATUS_EM_ABERTO / STATUS_QUITADO) e trocar os literais soltos de hooks, páginas e views por elas. 3) Reapertar a constraint para o conjunto canônico, em PR separada e aberta para o dono por ser dado de produção. Atalho a evitar: ir acrescentando 'pago' aos filtros um a um — foi o que produziu a divergência atual.
- **Etapas estimadas**: 3

### ACH-RN-05 · Alçada de aprovação vive só no cliente e a ação em massa a ignora

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/hooks/useContasPagarLogic.ts:334`
- **Outros locais da mesma causa** (3): `src/hooks/useContasPagarLogic.ts:334-349` · `src/hooks/useContasPagarLogic.ts:153-156` · `src/components/contas-pagar/RegistrarPagamentoDialog.tsx:72-115`
- **Evidência no código**:

```
const handleBulkMarkAsPaid = () => {
        await updateMutation.mutateAsync({
          id,
          status: 'pago',
          data_pagamento: todayISOLocal(),
```

- **Causa raiz**: requerAprovacao() é avaliado em React (useContasPagarLogic.ts:153 e RegistrarPagamentoDialog.tsx:72-115) e só desabilita um botão. Não há constraint, gatilho nem policy ligando status='pago' à existência de aprovação, e a própria ação em massa grava 'pago' sem consultar a alçada — o bloqueio existe apenas no diálogo individual.
- **Impacto no negócio**: Pagamento acima do limite configurado é liquidado sem aprovação: pela seleção em massa na própria tela, ou por qualquer chamada direta à API. O controle de alçada vira decorativo.
- **O que a verificação adversarial achou**: Confirmado em três camadas, nenhuma delas com guard acima.

1) Banco não impede nada (EXECUTADO, pg_catalog em bwwbeyolnnzppeuhgkcd). Triggers em public.contas_pagar: só `set_updated_at_891eba3b06036ba9ea7e` (update_updated_at_column) e `trg_anexos_sync_empresa` (sincroniza_empresa_dos_anexos em UPDATE OF empresa_id). Zero trigger de aprovação. Check constraints: só `chk_contas_pagar_status` (status IN pendente/pago/vencido/cancelado/parcial) e `contas_pagar_valor_check` (valor >= 0) — nada liga status='pago' a aprovado_por/aprovado_em. Policies (pg_policy): `contas_pagar_empresa_select` (USING empresa_id IN user_empresas) e `contas_pagar_tenant_rw` com USING e WITH CHECK = (has_role(uid,'admin') OR has_role(uid,'financeiro')) AND empresa_acessivel(empresa_id). Nenhuma menciona aprovação. Logo o UPDATE status='pago' passa pelo servidor sem qualquer verificação de alçada.

2) O limiar existe só no cliente (EXECUTADO, grep de valor_minimo_aprovacao em src/ e supabase/): 20 ocorrências, todas em .ts/.tsx (ConfiguracaoAprovacaoCard.tsx, RegistrarPagamentoDialog.tsx:74, useAprovacoes.ts, useContasPagarLogic.ts:155). Nenhuma em supabase/migrations/*.sql nem em supabase/functions/ — não há RPC nem Edge Function que recalcule a alçada no servidor.

3) A ação em massa não consulta a alçada (RASTREADO). src/hooks/useContasPagarLogic.ts:334-349 é handleBulkMarkAsPaid: chama snapshotOuToast() (que só valida lock otimista de versão, não aprovação) e para cada id manda updateMutation.mutateAsync com status:'pago'. O corpo inteiro não referencia requerAprovacao, aprovacaoStatusMap nem…
- **Correção na evidência original**: O "trecho" do auditor é uma colagem com linhas elididas e omite um campo que está no código. O real, src/hooks/useContasPagarLogic.ts:334-345: `const handleBulkMarkAsPaid = () => {` / `    const selecionadas = snapshotOuToast();` / `    if (!selecionadas) return;` / `    bulkActionsHook.executeBulkAction(` / `      async (id) => {` / `        const conta = selecionadas.get(id);` / `        await updateMutation.mutateAsync({` / `          id,` / `          expected_updated_at: conta?.updated_at ?? null,` / `          status: 'pago',` / `          data_pagamento: todayISOLocal(),` / `          valor_pago: conta?.valor || 0,`. Ou seja: há lock otimista (expected_updated_at), que o auditor apagou da transcrição — mas lock de versão não é alçada, e a conclusão não muda. Os outros dois locais estão corretos: useContasPagarLogic.ts:153-156 é exatamente a definição de requerAprovacao, e…
- **Caminho de correção**: 1) Mover a regra para o banco: gatilho BEFORE UPDATE em contas_pagar que, quando status passa a 'pago' e valor >= valor_minimo_aprovacao (com a configuração ativa), exige solicitação aprovada ou aprovado_por preenchido. 2) Fazer handleBulkMarkAsPaid filtrar as contas que requerAprovacao e ainda não estão aprovadas, reusando getApprovalStatus (useContasPagarLogic.ts:365+), que já consolida essa precedência. Mexe em dado de produção: PR aberta para o dono. Atalho a evitar: só filtrar a ação em massa — a API continua aberta.
- **Etapas estimadas**: 2

### ACH-RN-06 · Base de cálculo oficial do IBS/CBS é código morto e os tributos residuais não passam pelo arredondamento oficial

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `src/lib/reforma-tributaria/calcular-tributos.ts:51`
- **Outros locais da mesma causa** (3): `src/lib/reforma-tributaria/calcular-tributos.ts:82-86` · `src/lib/reforma-tributaria/base-calculo.ts:36` · `src/hooks/useReformaTributaria.ts:79`
- **Evidência no código**:

```
const valorBase = dados.valorOperacao;
  detalhamento.push(`Base de cálculo: R$ ${valorBase.toFixed(2)}`);
```

- **Causa raiz**: calcularBaseCalculo (base-calculo.ts:36), que implementa a baseRG da NT 2025.002 (abate ICMS, FCP e, em 2026, PIS/COFINS, art. 348 LC 214/2025), não é importada por ninguém fora do próprio arquivo e dos testes — a calculadora usa dados.valorOperacao bruto como base. No mesmo arquivo, CBS/IBS/IS passam por calcularComArredondamento (banker's rounding ABNT, linhas 71-79) mas ICMS/ISS/PIS/COFINS residuais são multiplicados direto em float (linhas 82-86), e totalTributosAntigos, cargaTributariaPercentual e valorLiquido herdam esse resíduo. No banco não há cálculo equivalente: verificar_totais_ibscbs_* só confere se o total da nota bate com a soma dos itens, não a base nem a alíquota.
- **Impacto no negócio**: Imposto da reforma calculado sobre base maior que a legal: numa operação de R$ 1.000 com ICMS de R$ 180 e PIS/COFINS destacados, a base devida em 2026 é R$ 727,50 e o sistema calcula sobre R$ 1.000 — CBS de R$ 9,00 em vez de R$ 6,55. Simulações e provisões saem acima do devido.
- **O que a verificação adversarial achou**: Trecho confere na linha exata. `grep -n` em src/lib/reforma-tributaria/calcular-tributos.ts dá 51: `const valorBase = dados.valorOperacao;` e 52: `detalhamento.push("Base de cálculo: R$ ...")`. Dead code confirmado por EXECUTADO: `grep -rn "calcularBaseCalculo|base-calculo" --include=*.ts --include=*.tsx src/ supabase/ scripts/` retorna UMA linha só — a própria declaração (src/lib/reforma-tributaria/base-calculo.ts:36). Zero importadores. O tipo de entrada também não alimentaria a função: DadosOperacao (src/lib/reforma-tributaria/types.ts:10-43) carrega só `valorOperacao` e ALÍQUOTAS (aliquotaICMS, aliquotaPIS...), nenhum campo em reais (vICMS, vFCP, vFrete, vDesc) que calcularBaseCalculo exige — ou seja, não é "só plugar", a cadeia inteira não coleta os campos da NT 2025.002. O caminho é vivo e é o default da tela: rota /reforma-tributaria (src/routes/reformaTributariaRoutes.tsx:15) → DashboardReformaTributaria.tsx:206 → CalculadoraTributos.tsx:84 `calcularTributos(dados)` → useReformaTributaria.ts:79 → calcularTributosReforma; ano default = new Date().getFullYear() (useReformaTributaria.ts:50-56) = 2026. Banco não cobre: os três `verificar_totais_ibscbs_*` só comparam o total da nota com a soma dos itens (prosrc de verificar_totais_ibscbs_nota: `if coalesce(new.v_bc_ibscbs,0) <> v_soma.v_bc_ibscbs ... raise exception 'rejeicao_1091'`), e `operacoes_tributaveis` tem apenas PK + FK empresa_id, zero CHECK e zero trigger (consultei pg_constraint/pg_trigger). Nenhuma função no banco calcula baseRG. Divergência com números (EXECUTADO, réplica fiel de arredondamento.ts + linhas…
- **Correção na evidência original**: Duas correções. (1) "não é importada por ninguém fora do próprio arquivo e dos testes": não há teste algum — src/lib/reforma-tributaria/__tests__/ contém só cronograma-oficial.test.ts e regras-tipos.test.ts, e grep por `baseRG`/`CamposBaseCalculo` em todo src/ só bate dentro de base-calculo.ts. A função nunca foi exercitada. (2) A causa nas linhas 82-86 está mal diagnosticada: o problema NÃO é resíduo de float (isso é centavo de centavo). É semântico — cronograma-oficial.ts:13 documenta `icmsResidual` como "% ainda devida de ICMS (fração do tributo antigo, não residual absoluto)" e vale 100 em 2026 (linhas 64-67), mas calcular-tributos.ts:82-85 multiplica `valorBase * (icmsResidual / 100)`, tratando fração-do-tributo como alíquota-sobre-a-base. Saída EXECUTADA para valorOperacao = 100.000: ano 2026 → icmsRes=100.000, issRes=100.000, pisRes=100.000, cofinsRes=100.000,…
- **Caminho de correção**: 1) Ligar calcularBaseCalculo ao fluxo: DadosOperacao passa a carregar os campos da NF (vProd, vFrete, vSeg, vOutro, vDesc, vICMS, vFCP, vPIS, vCOFINS, vIS) e calcular-tributos.ts usa o baseRG devolvido no lugar de dados.valorOperacao, propagando os avisos já previstos em ResultadoBaseCalculo. 2) Aplicar calcularComArredondamento também aos residuais das linhas 82-86, igual às linhas 71-79. Os testes em src/lib/reforma-tributaria/__tests__/ cobrem as duas funções e servem de rede quando a suíte voltar a instalar. Atalho a evitar: subtrair o ICMS só na tela do simulador — o cálculo é consumido por useReformaTributaria.ts:79 em mais de um lugar.
- **Etapas estimadas**: 2

### ACH-RN-07 · valor_pago/valor_recebido tem três implementações que se sobrescrevem

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543`
- **Outros locais da mesma causa** (7): `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543-555` · `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:570-582` · `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql:1013` · `supabase/migrations/20260831153000_corrigir_12_erros_lint_funcoes.sql:1025` · `src/hooks/useContasReceberLogic.ts:284-286` · `src/components/contas-receber/BaixaAutomaticaDialog.tsx:167-169` · `src/hooks/useContasPagarLogic.ts:343-345`
- **Evidência no código**:

```
SELECT COALESCE(SUM(valor), 0) INTO v_total
    FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL;
    UPDATE contas_pagar SET
      valor_pago = v_total,
      status = CASE WHEN v_total >= v_valor_conta THEN 'pago'
```

- **Saída observada**:

```
pg_get_functiondef(fn_sync_valor_pago_movimentacao): valor_pago = v_total (soma das movimentações)
pg_get_functiondef(confirmar_conciliacao_manual): valor_pago = valor + p_ajuste_centavos (valor nominal do título)
front: valor_recebido = conta?.valor (useContasReceberLogic.ts:286) e valor_recebido = m.valor (BaixaAutomaticaDialog.tsx:169)
```

- **Causa raiz**: O mesmo número é derivado por três fórmulas, sem fonte única: soma das movimentações (gatilho), valor nominal + ajuste (RPC de conciliação) e valor digitado na tela (UPDATE direto). Como o gatilho recalcula a partir das movimentações, qualquer movimentação posterior ligada ao mesmo título apaga o que a conciliação ou a tela gravaram — e, sem movimentação alguma, zera valor_pago e devolve o título para 'pendente'.
- **Impacto no negócio**: O valor já pago/recebido de um título muda sozinho conforme a ordem das operações: um título conciliado volta a aparecer em aberto, ou aparece pago a mais do que entrou no banco. É o número que alimenta inadimplência, fluxo de caixa e DRE.
- **O que a verificação adversarial achou**: Os três gravadores existem e os dois do banco estão VIVOS em produção (modo EXECUTADO, via supabase_db_query no projeto bwwbeyolnnzppeuhgkcd).

1) Gatilho — `pg_get_functiondef('public.fn_sync_valor_pago_movimentacao')` devolve corpo idêntico ao da migration, e o gatilho está ativo: `CREATE TRIGGER trg_sync_valor_pago AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id ON public.movimentacoes FOR EACH ROW`. Fórmula: `valor_pago = SUM(movimentacoes.valor)` recalculado do zero (20261027120000:543-555 e 570-582, conferidos com sed).

2) RPC de conciliação — `confirmar_conciliacao_manual(uuid,uuid,uuid,uuid,numeric)` grava `valor_pago = valor + p_ajuste_centavos` e FORÇA `status='pago'`/`'recebido'` (migration :1013 e :1025, linhas exatas). Confirmei que é o caminho de produção: a Edge Function `supabase/functions/conciliacao-proxy/index.ts:92-98` chama a sobrecarga de 6 argumentos, e `pg_get_functiondef` dessa sobrecarga faz `PERFORM public.confirmar_conciliacao_manual(...5 args...)` — ou seja, delega exatamente para a versão que escreve a coluna. Query de varredura confirma que só existem DOIS gravadores no banco (`fn_sync_valor_pago_movimentacao` e o overload de 5 args).

3) Tela — `src/hooks/useContasReceberLogic.ts:284-286` (`valor_recebido: conta?.valor || 0`), `src/components/contas-receber/BaixaAutomaticaDialog.tsx:166-167` (`valor_recebido: m.valor`) e `src/hooks/useContasPagarLogic.ts:344-345` (`valor_pago: conta?.valor || 0`). Nenhum desses caminhos cria movimentação, e a lista de gatilhos de `contas_pagar`/`contas_receber` tem só…
- **Correção na evidência original**: Duas imprecisões na evidência original, nenhuma fatal:

(a) A causa_raiz afirma: "e, sem movimentação alguma, zera valor_pago e devolve o título para 'pendente'". Isso é FALSO. `trg_sync_valor_pago` é FOR EACH ROW sobre `movimentacoes`: sem nenhuma linha de movimentação não existe evento disparador e `valor_pago` nunca é tocado. A zeragem só ocorre ao apagar (ou soft-delete via `deleted_at`) a última movimentação existente — comportamento defensável, não defeito. Metade da consequência alegada não existe.

(b) O campo "trecho" é apresentado como contíguo mas não é: entre `FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL;` (linha 544) e `UPDATE contas_pagar SET` (linha 548) foram omitidas as linhas 545-547, que contêm `SELECT valor INTO v_valor_conta FROM contas_pagar WHERE id = v_id;`. As linhas citadas (543, 549-551) estão corretas.

(c) Rebaixei Alta → Media…
- **Caminho de correção**: Eleger as movimentações como fonte única do valor liquidado (é o que o gatilho já faz e o que casa com o saldo bancário): 1) a RPC de conciliação passa a inserir a movimentação correspondente em vez de escrever valor_pago/status direto, deixando o gatilho derivar valor e status; 2) as telas de baixa param de gravar valor_recebido/status e passam a registrar a movimentação (o padrão de vínculo já existe em useCreateMovimentacao, src/hooks/useFinancialOperations.ts:98-122). Atalho a evitar: ajustar as fórmulas para "baterem" mantendo os três escritores — a divergência volta na primeira mudança de ordem.
- **Etapas estimadas**: 3

### ACH-RN-08 · Corrigir o valor de uma movimentação ajusta o saldo do banco mas não o título

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:590`
- **Outros locais da mesma causa** (2): `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:590-593` · `banco: trigger trg_sync_valor_pago em public.movimentacoes`
- **Evidência no código**:

```
CREATE TRIGGER trg_sync_valor_pago
  AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id
  ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION fn_sync_valor_pago_movimentacao();
```

- **Saída observada**:

```
pg_get_triggerdef:
trg_sync_valor_pago: AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id
trg_saldo_movimentacao: AFTER INSERT OR DELETE OR UPDATE (todas as colunas)
```

- **Causa raiz**: A lista de colunas do gatilho de sincronia não inclui valor (nem data_movimentacao), enquanto o gatilho de saldo bancário reage a qualquer UPDATE. Uma correção de valor move o saldo da conta bancária mas deixa valor_pago/status do título congelados no número antigo. A policy de movimentacoes é cmd=ALL para quem tem acesso à empresa, então o UPDATE é alcançável direto pelo PostgREST.
- **Impacto no negócio**: Depois de corrigir o valor de um lançamento, o extrato bancário fica certo e o título continua marcado como quitado pelo valor errado — a diferença só aparece na conciliação do mês seguinte.
- **O que a verificação adversarial achou**: O mecanismo se confirma nos dois lados, lido por mim no banco de produção (não na migration).

1) Lista de colunas do gatilho, direto do catálogo (EXECUTADO, pg_get_triggerdef em bwwbeyolnnzppeuhgkcd): `CREATE TRIGGER trg_sync_valor_pago AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id ON public.movimentacoes` — `valor` e `data_movimentacao` de fato não estão na lista, então um UPDATE só de valor não dispara fn_sync_valor_pago_movimentacao().

2) O gatilho de saldo reage a QUALQUER update (EXECUTADO): `CREATE TRIGGER trg_saldo_movimentacao AFTER INSERT OR DELETE OR UPDATE ON public.movimentacoes`, e pg_get_functiondef(fn_saldo_movimentacao) mostra o ramo TG_OP='UPDATE' estornando `- OLD.valor` e reaplicando `+ NEW.valor` em contas_bancarias.saldo_atual. Divergência com número: conta_pagar de R$ 1.000 quitada por uma movimentação de saída de R$ 1.000 (valor_pago=1000, status='pago'). UPDATE movimentacoes SET valor=600 → saldo_atual recebe +1000 -600 = +400 (o banco passa a refletir pagamento de 600), enquanto contas_pagar segue com valor_pago=1000, status='pago' e data_pagamento preenchida. Título dado como quitado por R$ 400 que não saíram.

3) Procurei guarda acima e não existe: a única policy de movimentacoes é `Access by empresa_id` com polcmd='*' e sem WITH CHECK (EXECUTADO, pg_policy) — UPDATE alcançável pelo PostgREST; as constraints da tabela são só 5 FKs + PK + CHECK(tipo IN ('entrada','saida')) (EXECUTADO, pg_constraint), nenhuma impede alterar valor nem sequer há FK em conta_pagar_id/conta_receber_id; e…
- **Correção na evidência original**: A linha 590 do arquivo é `DROP TRIGGER IF EXISTS trg_sync_valor_pago ON public.movimentacoes;`. O trecho transcrito (CREATE TRIGGER ... EXECUTE FUNCTION) está em supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:591-594, não 590-593 — conferido com `grep -n '' arquivo | sed -n '588,596p'`. Erro de uma linha, o trecho existe e é literal.
- **Caminho de correção**: Incluir valor (e data_movimentacao, usada em data_pagamento) na cláusula UPDATE OF do trg_sync_valor_pago, espelhando a abrangência do trg_saldo_movimentacao, em migration nova com timestamp crescente (DDL via supabase_db_query + arquivo em supabase/migrations/, seção 4 do AGENTS.md). Atalho a evitar: trocar por AFTER UPDATE sem lista de colunas — o gatilho é SECURITY DEFINER e passaria a recalcular em toda escrita de metadado, inclusive updated_at.
- **Etapas estimadas**: 1

### ACH-RN-09 · A soma que quita o título ignora se a movimentação é entrada ou saída

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543`
- **Outros locais da mesma causa** (2): `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543-544` · `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:570-571`
- **Evidência no código**:

```
SELECT COALESCE(SUM(valor), 0) INTO v_total
    FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL;
```

- **Saída observada**:

```
fn_sync_valor_pago_movimentacao: nenhum predicado sobre a coluna tipo nos dois SELECTs (conta_pagar_id e conta_receber_id).
No mesmo arquivo, linha 758, o padrão correto já existe noutra agregação: COALESCE(SUM(valor) FILTER (WHERE tipo = 'entrada'), 0) AS total_entradas
fn_movimentacao_origem_guard: valida só origem/transferencia_id, não a coerência tipo x vínculo.
```

- **Causa raiz**: O gatilho soma todas as movimentações vinculadas ao título, de qualquer tipo. Uma 'entrada' (recebimento) vinculada a título a pagar conta como pagamento, e uma 'saida' vinculada a título a receber conta como recebimento. Nenhum CHECK ou gatilho exige que o tipo combine com o lado do vínculo.
- **Impacto no negócio**: Um lançamento no lado errado quita um título que ninguém pagou, tirando a despesa da fila de pagamento e inflando o que aparece como liquidado.
- **O que a verificação adversarial achou**: Trecho confere exatamente nas linhas citadas (EXECUTADO). `sed -n '540,545p'` e `grep -n "COALESCE(SUM"` em /home/user/Promo_Finance_V2/supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql dão hits em 543 e 570, com o texto literal "SELECT COALESCE(SUM(valor), 0) INTO v_total / FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL;" (e o par com conta_receber_id em 570-571). Confirmei que é o código QUE RODA: pg_get_functiondef de public.fn_sync_valor_pago_movimentacao no banco bwwbeyolnnzppeuhgkcd é byte-a-byte o mesmo corpo, sem nenhum FILTER por tipo; as duas migrations posteriores que mencionam a função (20261112024215_contas_pagar_status_parcial.sql, só num comentário na linha 2; 20261116170000_estorno_contabil_movimentacao_origem.sql, linha 100, também comentário) não a redefinem.

Procurei a guarda que o auditor poderia ter deixado passar e ela NÃO existe em nenhuma camada: (a) pg_constraint de public.movimentacoes tem só 1 CHECK — movimentacoes_tipo_check = CHECK ((tipo = ANY (ARRAY['entrada','saida']))) — e nem FK em conta_pagar_id/conta_receber_id; nada amarra tipo ao lado do vínculo; (b) os 5 triggers de movimentacoes (trg_anexos_sync_empresa, trg_contabilizar_movimentacao, trg_movimentacao_origem_guard, trg_saldo_movimentacao, trg_sync_valor_pago) não validam essa combinação — li fn_movimentacao_origem_guard inteira: ela só protege origem/transferencia_id; (c) a policy de movimentacoes ("Access by empresa_id", polcmd='*') só filtra empresa_id, logo o par tipo/vínculo não é checado nem na RLS; (d) no front,…
- **Correção na evidência original**: Evidência do auditor está correta quanto a arquivo:linha e trecho (543-544 e 570-571 conferem). Correções de fato: (1) o CHECK existente em movimentacoes é movimentacoes_tipo_check (tipo IN entrada/saida) — não há FK alguma em conta_pagar_id/conta_receber_id, o que é ainda mais frouxo do que o achado diz; (2) o alcance alegado não se sustenta: 0 de 42 movimentações ativas têm vínculo, fn_transferencia_movimentacao (única inserter no banco) não preenche esses campos, confirmar_conciliacao_manual e RegistrarPagamentoDialog atualizam contas_pagar/contas_receber sem criar movimentação, e useCreateMovimentacao (src/hooks/useFinancialOperations.ts:98) só tem chamador em src/hooks/__tests__/colunasReligadas.test.tsx:73. Daí Alta -> Media.
- **Caminho de correção**: 1) Filtrar por tipo nos dois SELECTs do gatilho (FILTER (WHERE tipo='saida') para conta_pagar_id e tipo='entrada' para conta_receber_id), usando como referência a agregação da linha 758 do mesmo arquivo. 2) Acrescentar CHECK (ou guarda no fn_movimentacao_origem_guard, que já é BEFORE INSERT/UPDATE) proibindo tipo='entrada' com conta_pagar_id e tipo='saida' com conta_receber_id. Atalho a evitar: só filtrar no gatilho — os vínculos incoerentes continuam entrando e aparecem em outros relatórios.
- **Etapas estimadas**: 2

### ACH-RN-10 · Datas financeiras gravadas e agrupadas em UTC, não no fuso de Brasília

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:555`
- **Outros locais da mesma causa** (5): `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:582` · `src/pages/Financeiro.tsx:81` · `src/pages/Financeiro.tsx:93` · `supabase/functions/executar-regua-cobranca/domain.ts:28-32` · `banco: view vw_dso_aging (CURRENT_DATE - data_vencimento)`
- **Evidência no código**:

```
data_pagamento = CASE WHEN v_total >= v_valor_conta THEN CURRENT_DATE ELSE NULL END
```

- **Saída observada**:

```
SELECT current_setting('TimeZone'), now(), CURRENT_DATE, (now() AT TIME ZONE 'America/Sao_Paulo')::date
=> tz=UTC | now=2026-11-23T00:05:45Z | CURRENT_DATE=2026-11-23 | date_br=2026-11-22
Referência correta já no repo: supabase/migrations/20261117010000_marcar_contas_vencidas.sql usa v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date
```

- **Causa raiz**: O servidor roda em UTC e vários cálculos de data financeira usam CURRENT_DATE/now() cru ou toISOString() do navegador em vez do fuso local: entre 21h e 00h BRT isso já é o dia seguinte. Atinge a data de pagamento/recebimento gravada pelo gatilho, o mês de competência dos KPIs do painel, a data-alvo da régua e o aging de recebíveis.
- **Impacto no negócio**: Pagamento feito à noite entra na competência do dia (e às vezes do mês) seguinte; na virada do mês, valor recebido e pago trocam de mês no painel, e a cobrança automática mira o vencimento de um dia errado.
- **O que a verificação adversarial achou**: Sustenta-se, com números. EXECUTADO no banco de produção: SELECT current_setting('TimeZone'), now(), CURRENT_DATE, (now() AT TIME ZONE 'America/Sao_Paulo')::date → tz=UTC, now=2026-11-23T01:21:21Z, CURRENT_DATE=2026-11-23, BRT=2026-11-22. Entrada concreta: movimentação que completa a quitação às 22:21 BRT de 22/11 → o gatilho grava data_pagamento=2026-11-23 (um dia à frente do dia civil do pagamento). O trecho citado existe em supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:555 (e o par data_recebimento em :582) e, mais importante, está IGUAL na função que roda hoje: pg_get_functiondef de public.fn_sync_valor_pago_movimentacao() contém "data_pagamento = CASE WHEN v_total >= v_valor_conta THEN CURRENT_DATE ELSE NULL END". Nenhum guard acima: os únicos gatilhos não internos de contas_pagar são set_updated_at_891eba3b06036ba9ea7e (update_updated_at_column) e trg_anexos_sync_empresa — nada normaliza data_pagamento para BRT, e não há check constraint sobre ela. vw_dso_aging também confirmada na definição viva: "CURRENT_DATE - cr.data_vencimento AS dias_vencido". E existe convenção oposta explícita no próprio projeto, o que afasta a hipótese de escolha deliberada: supabase/migrations/20261117010000_marcar_contas_vencidas.sql:47 usa "v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date" e src/lib/formatters.ts:283 expõe todayISOLocal com a doc "Usar SEMPRE para gerar datas de hoje/períodos (substitui toISOString().split('T')[0])" — exatamente o que Financeiro.tsx:81 e :93 não fazem ("new Date().toISOString().slice(0, 7)", conferido com grep…
- **Correção na evidência original**: Um dos locais não se sustenta: supabase/functions/executar-regua-cobranca/domain.ts:28-32 (dataAlvoUtc) não produz data errada na prática. O disparo é por cron e EXECUTADO em cron.job mostra jobid=2 "executar-regua-cobranca-diaria" schedule "0 12 * * *" (12:00 UTC = 09:00 BRT) e jobid=24 "processar-regua-cobranca-diario" "0 9 * * *" — horários em que a data civil UTC e a BRT sempre coincidem; a função é nomeada e testada como UTC de propósito (supabase/functions/executar-regua-cobranca/domain.test.ts:18-20). Locais que se sustentam: o gatilho (migration :555 e :582, confirmado na função viva), src/pages/Financeiro.tsx:81 e :93 (janela estreita: só vira o mês nas últimas ~3h do último dia do mês) e vw_dso_aging. Impacto real diário é o do gatilho: ~3h de cada dia (21h-00h BRT) gravam data de pagamento/recebimento no dia seguinte.
- **Caminho de correção**: Padronizar pelo fuso America/Sao_Paulo: no banco trocar CURRENT_DATE por (now() AT TIME ZONE 'America/Sao_Paulo')::date, copiando o padrão de marcar_contas_vencidas; no cliente trocar new Date().toISOString().slice(0,7) pelo helper local já existente (todayISOLocal, usado em useContasPagarLogic.ts:344); em dataAlvoUtc derivar o dia a partir do fuso local antes de montar a data. Atalho a evitar: mudar o TimeZone do banco — afeta todo histórico e relatório existente.
- **Etapas estimadas**: 3

### ACH-RN-11 · vw_fluxo_caixa_diario ainda devolve valores fixos de demonstração em produção

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260519160631_c31c5db9-fca5-4a62-92e6-1d780fa9fb44.sql:46`
- **Outros locais da mesma causa** (3): `supabase/migrations/20260519160631_c31c5db9-fca5-4a62-92e6-1d780fa9fb44.sql:42-50` · `src/hooks/useViews.ts:50-57` · `banco: view public.vw_fluxo_caixa_diario`
- **Evidência no código**:

```
now()::date as dia,
  2500.00 as entradas_reais,
  1200.00 as saidas_reais,
  1300.00 as saldo_final
FROM public.empresas;
```

- **Saída observada**:

```
pg_views.definition de vw_fluxo_caixa_diario (produção, hoje): SELECT gen_random_uuid() AS id, id AS empresa_id, (now())::date AS dia, 2500.00 AS entradas_reais, 1200.00 AS saidas_reais, 1300.00 AS saldo_final FROM empresas;
As irmãs da mesma migration já foram substituídas por consultas reais (vw_dso_aging, vw_metricas_cobranca, vw_gastos_centro_custo).
grep -rn 'fluxo_caixa_diario' src/ => só src/hooks/useViews.ts:50-57 e src/integrations/supabase/types.ts (gerado); nenhuma tela consome.
```

- **Causa raiz**: View de scaffolding nunca reescrita. Diferente das outras views da mesma migration, continua com literais e é exposta por um hook pronto (useFluxoCaixaDiario) comentado como "movimentações reais" — pronta para ser plugada numa tela e exibir número inventado.
- **Impacto no negócio**: Hoje não aparece para o dono (nenhuma tela usa), mas é uma armadilha: qualquer tela de caixa diário que use o hook existente mostra R$ 2.500 de entrada e R$ 1.300 de saldo para todas as empresas como se fosse dado real.
- **O que a verificação adversarial achou**: O trecho existe em supabase/migrations/20260519160631_c31c5db9-fca5-4a62-92e6-1d780fa9fb44.sql:42-50 (conferido com sed -n '30,60p') e, decisivo, continua assim no banco que roda. EXECUTADO: SELECT pg_get_viewdef('public.vw_fluxo_caixa_diario'::regclass, true) → "SELECT gen_random_uuid() AS id, id AS empresa_id, now()::date AS dia, 2500.00 AS entradas_reais, 1200.00 AS saidas_reais, 1300.00 AS saldo_final FROM empresas;". Nenhuma das 14 migrations que mencionam a view a reescreveu — a mais recente (20261117224000_vw_fluxo_caixa_por_empresa.sql:27) apenas declara que "o realizado continua em vw_fluxo_caixa_diario" e refaz a irmã vw_fluxo_caixa com dados reais, deixando a diária literal. Está exposta: SELECT concedido a authenticated (information_schema.role_table_grants). Mitigantes que não anulam o achado: reloptions=[security_invoker=true] e empresas tem 3 policies, então o usuário só vê linhas das suas empresas — mas os valores seguem inventados.
- **Correção na evidência original**: Severidade inflada: nenhum número falso chega a um usuário hoje. grep -rn "useFluxoCaixaDiario" src/ devolve só a própria definição (src/hooks/useViews.ts:51) — zero telas consomem o hook, e a causa_raiz do próprio auditor admite isso ("pronta para ser plugada numa tela"). Risco latente de acabamento, não defeito em fluxo ativo.
- **Caminho de correção**: Reescrever a view agregando movimentacoes por dia (SUM(valor) FILTER (WHERE tipo='entrada') / FILTER (WHERE tipo='saida'), com deleted_at IS NULL e empresa_id) e com security_invoker = true como exige a seção 4 do AGENTS.md — o padrão está na agregação da linha 758 de 20261027120000_transferencias_movimentacao_bilateral.sql. Se o caixa diário não for usado, dropar view e hook. Atalho a evitar: remover só o hook e deixar a view — o próximo relatório volta a ler o número falso.
- **Etapas estimadas**: 1

### ACH-RN-12 · Contador de contas recorrentes geradas é cumulativo e infla o histórico

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `supabase/migrations/20260728160705_c2620892-ba61-4e63-8808-56f785c86ec2.sql:71`
- **Outros locais da mesma causa** (2): `supabase/migrations/20260728160705_c2620892-ba61-4e63-8808-56f785c86ec2.sql:62` · `banco: public.gerar_contas_recorrentes() e cron.job jobid=23`
- **Evidência no código**:

```
UPDATE public.pagamentos_recorrentes
       SET ultima_geracao = CURRENT_DATE,
           proxima_geracao = v_ref,
           total_gerado    = total_gerado + v_criadas
     WHERE id = v_rec.id;
```

- **Causa raiz**: v_criadas é declarado fora do laço externo e nunca zerado por recorrente: quando o UPDATE roda para o segundo pagamento recorrente, v_criadas ainda carrega as contas criadas para o primeiro. O total_gerado de cada recorrente recebe a soma acumulada de toda a execução, não a sua própria.
- **Impacto no negócio**: O histórico de "quantas contas este recorrente já gerou" cresce mais rápido que a realidade, e com ele qualquer conferência de recorrência (duplicidade, fim de contrato) feita por esse número.
- **O que a verificação adversarial achou**: Confirmado na função que roda, não só na migration. EXECUTADO: pg_get_functiondef de public.gerar_contas_recorrentes() mostra "v_criadas INTEGER := 0;" no bloco DECLARE, uma única inicialização, e o UPDATE no fim do laço externo com "total_gerado = total_gerado + v_criadas" — v_criadas nunca é zerado entre iterações de v_rec. Números concretos: recorrente A gera 2 contas e recorrente B gera 1 na mesma execução → A.total_gerado += 2 (certo), B.total_gerado += 3 (deveria ser 1); a função também RETURNs 3, que é o total da execução e portanto correto. Nenhuma constraint ou gatilho impede: total_gerado é contador livre. O trecho citado existe em supabase/migrations/20260728160705_c2620892-ba61-4e63-8808-56f785c86ec2.sql — conferido com sed -n '40,90p': "v_criadas := v_criadas + 1;" na linha 62 e o UPDATE com total_gerado nas linhas 68-72. O agendamento existe: cron.job jobid=23 "gerar-contas-recorrentes-diario" schedule "35 3 * * *".
- **Correção na evidência original**: A linha 71 citada é a linha do "total_gerado = total_gerado + v_criadas" dentro do UPDATE que começa na 68 — o trecho de 5 linhas transcrito confere. Acrescento o que o auditor não mediu e que mantém a severidade no piso: EXECUTADO SELECT count(*) FILTER (WHERE ativo) AS ativos, count(*) AS total FROM public.pagamentos_recorrentes → total=0, ativos=0. A tabela está vazia em produção, então zero registros estão inflados hoje; é defeito latente, e só aparece a partir do segundo recorrente ativo.
- **Caminho de correção**: Zerar o contador no início de cada iteração do laço externo (v_criadas := 0 logo após o FOR v_rec IN ... LOOP) e, se o retorno da função deve seguir somando o total da execução, acumular num segundo contador. Correção em migration nova com timestamp crescente. Atalho a evitar: recalcular total_gerado com UPDATE em massa sobre o histórico — é dado de produção e exige o dono.
- **Etapas estimadas**: 1

### ACH-RN-13 · Movimentações bancárias: a tela só lê e os hooks de criar/excluir estão órfãos

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/pages/Movimentacoes.tsx:131`
- **Outros locais da mesma causa** (2): `src/hooks/useFinancialOperations.ts:98-133` · `src/hooks/useFinancialOperations.ts:135-155`
- **Evidência no código**:

```
const { data: movimentacoesResult, isLoading } = useMovimentacoes(undefined, {
```

- **Saída observada**:

```
grep -rln 'useCreateMovimentacao|useDeleteMovimentacao' src/ => src/hooks/useFinancialOperations.ts, src/hooks/__tests__/colunasReligadas.test.tsx (nenhuma página)
grep por useUpdateMovimentacao => nenhum resultado (hook de edição não existe)
src/pages/Movimentacoes.tsx: única leitura de dados é useMovimentacoes (linha 131)
```

- **Causa raiz**: O fluxo ficou pela metade: existe consulta e existem mutations de criação e exclusão lógica, mas nenhuma tela as liga, e a edição nunca foi implementada. O comentário do topo do arquivo assume isso ("movimentacoes are primarily created by triggers"), mas as mutations seguem exportadas como se a tela existisse.
- **Impacto no negócio**: Uma movimentação importada com valor errado não pode ser corrigida nem removida pela interface — a correção acontece por fora do sistema, e é esse caminho que hoje deixa o título dessincronizado (achado do trg_sync_valor_pago).
- **O que a verificação adversarial achou**: Os fatos conferem. src/pages/Movimentacoes.tsx:131 é exatamente "  const { data: movimentacoesResult, isLoading } = useMovimentacoes(undefined, {" (sed -n '120,140p'), e a tela é só leitura: grep -n "Nova|Button|Dialog|onClick" em src/pages/Movimentacoes.tsx não devolve nenhuma linha — não há nem import de Button. As mutations existem onde o auditor disse: useCreateMovimentacao em src/hooks/useFinancialOperations.ts:98 e useDeleteMovimentacao em :135, as duas com insert/update direto em from('movimentacoes') e invalidateQueries. grep -rn por elas em src/ só acha a definição e um teste — nenhuma tela ou componente as chama.
- **Correção na evidência original**: Três correções que desinflam o achado de Media para Baixa. (1) O comentário atribuído ao "topo do arquivo" NÃO está em src/pages/Movimentacoes.tsx (cujos comentários de topo, linhas 49-56, falam de virtualização): ele está em src/hooks/useFinancialOperations.ts:5-6 e, lido inteiro, documenta a ausência de tela como projeto, não como fluxo pela metade — "// NOTE: movimentacoes are primarily created by triggers (transferências, pagamentos). // Direct inserts should only be used for manual adjustments by admins.". (2) "Órfãos" é parcialmente falso: useCreateMovimentacao é exercitado por src/hooks/__tests__/colunasReligadas.test.tsx:34 e :73; só useDeleteMovimentacao tem zero referências. (3) O caminho de escrita que a UI realmente usa está ligado ponta a ponta: src/components/contas-bancarias/TransferenciaDialog.tsx:24 e :35 consomem useCreateTransferencia, e o gatilho…
- **Caminho de correção**: Fechar o fluxo com uma decisão: ou ligar os hooks existentes a ações de ajuste manual na tela (com o escopo de papel já usado em contas a pagar) e criar o update correspondente — só depois de o gatilho de sincronia passar a reagir a UPDATE de valor —, ou remover as mutations órfãs e assumir movimentações como derivadas, deixando a correção na origem (título/transferência). Atalho a evitar: publicar a edição antes de corrigir o gatilho — cada correção de valor passaria a deixar título e saldo divergentes.
- **Etapas estimadas**: 2


---

## Edge Functions — autenticação, validação, idempotência

8 achados confirmados · 4 refutados pela verificação adversarial.

### ACH-EF-01 · n8n-callback grava sem idempotencia: cada retry do N8N duplica tarefa, alerta e linha de auditoria

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `supabase/functions/n8n-callback/index.ts:209`
- **Outros locais da mesma causa** (4): `supabase/functions/n8n-callback/index.ts:171` · `supabase/functions/n8n-callback/index.ts:184` · `supabase/functions/n8n-callback/index.ts:195` · `supabase/config.toml:83`
- **Evidência no código**:

```
const { data, error } = await admin.from(table).insert(row).select().single();
```

- **Causa raiz**: Os tres caminhos de acao (create_task, create_alert, log) fazem INSERT direto via service_role, sem chave de idempotencia e sem passar por processWithIdempotency — o helper que asaas-webhook, bling-webhook, bitrix24-webhook e whatsapp-webhook usam (_shared/webhook-idempotency.ts). O schema aceito (linhas 18-23) nem sequer exige um id de evento. Como o N8N reentrega em timeout ou erro 5xx, a mesma entrega vira N linhas. O comentario de justificativa no config.toml:83 afirma o contrario ('guard valida x-n8n-secret e idempotencia antes de processar').
- **Impacto no negócio**: Automacoes do N8N geram tarefas e alertas repetidos para a equipe sempre que ha lentidao ou falha momentanea, e inflam audit_logs — o time deixa de confiar nos alertas e passa a ignora-los.
- **O que a verificação adversarial achou**: Evidencia confirmada por leitura propria, mas severidade inflada.

1) Linhas conferidas (cat -n supabase/functions/n8n-callback/index.ts). O trecho citado existe EXATAMENTE em :209 — `const { data, error } = await admin.from(table).insert(row).select().single();`. Os tres call sites tambem batem: :171 `return await insertSingle(admin, 'bitrix24_activities', {`, :184 `return await insertSingle(admin, 'alerts', {`, :195 `return await insertSingle(admin, 'audit_logs', {`. Nenhum numero inventado.

2) Schema sem id de evento confirmado (:18-23): `z.object({ action: z.enum(['create_task','create_alert','log']), payload: z.record(z.unknown()) }).passthrough()` — nada de external_id/event_id.

3) Procurei guard acima e nao existe: li o handler inteiro (:48-103). A unica barreira antes de executeAction e autenticacao (:63-70 -> authorizeHmacOrSharedSecret, :114-164) + validatePayload (:86). Nada de claim/dedupe. `grep -rn "processWithIdempotency|webhook-idempotency" supabase/functions/`: so asaas-webhook:94, bling-webhook:92, bitrix24-webhook:161, whatsapp-webhook:107 e webhook-retry-worker. n8n-callback NAO aparece. O helper aceitaria o caso (`externalId: string | null` em _shared/webhook-idempotency.ts:114).

4) Procurei dedupe em outra camada e nao existe. Banco (EXECUTADO, supabase_db_query): as tres tabelas tem apenas PK sintetica, zero unique de negocio. Triggers: so `trg_alerts_set_empresa BEFORE INSERT ... set_empresa_id_default()` em alerts — preenche empresa_id, nao deduplica. Testes: supabase/functions/n8n-callback/index.test.ts tem 5 Deno.test, nenhum sobre duplicacao;…
- **Correção na evidência original**: Evidencia original correta — arquivo:linha e trecho conferem em :171, :184, :195, :209 e config.toml:83. Unica correcao: o comentario de config.toml:83 nao 'afirma o contrario' por inteiro; a clausula de autenticacao (x-n8n-secret) e verdadeira e ha ainda HMAC-SHA256 nao mencionado pelo auditor (index.ts:126-151). So a clausula 'e idempotencia' e falsa.
- **Caminho de correção**: Seguir exatamente o padrao de supabase/functions/bling-webhook/index.ts:90-95: (1) acrescentar ao schema um campo de id de evento (`event_id`/`eventId`) e derivar um `externalId` deterministico quando ele faltar — por exemplo SHA-256 do corpo bruto, como whatsapp-webhook/index.ts:106 ja faz; (2) envolver executeAction em `processWithIdempotency(supabase, { source: 'n8n', externalId, eventType: body.action, payload: body }, async () => {...})`; (3) corrigir o comentario do config.toml:83 depois que a idempotencia existir de fato. Atalho a evitar: um SELECT-antes-do-INSERT, que nao fecha a janela de corrida entre duas entregas simultaneas — processWithIdempotency usa claim atomico.
- **Etapas estimadas**: 1

### ACH-EF-02 · Quatro automacoes do painel Admin nao tem agendador: os jobs p13-* nao existem no banco

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `src/components/admin/AutomacoesTab.tsx:33`
- **Outros locais da mesma causa** (7): `src/components/admin/AutomacoesTab.tsx:33-40` · `src/components/admin/AutomacoesTab.tsx:75` · `src/components/admin/AutomacoesTab.tsx:101-112` · `supabase/functions/calcular-health-score-operacional/index.ts` · `supabase/functions/detectar-anomalias-financeiras/index.ts` · `supabase/functions/gerar-resumo-executivo-semanal/index.ts` · `supabase/functions/gerar-acoes-recomendadas/index.ts`
- **Evidência no código**:

```
const P13_JOB_NAMES = [
  'p13-health-score-diario',
  'p13-detectar-anomalias',
  'p13-resumo-executivo-semanal',
  'p13-refresh-benchmark',
```

- **Saída observada**:

```
SELECT jobname FROM cron.job WHERE jobname LIKE 'p13%' OR jobname IN ('p13-health-score-diario','p13-detectar-anomalias','p13-resumo-executivo-semanal','p13-refresh-benchmark','p13-gerar-acoes-recomendadas','p13-cleanup-acoes-expiradas');
-> {"rows":[],"count":0}

SELECT jobname FROM cron.job ORDER BY jobname; -> 33 jobs, nenhum p13-*

SELECT DISTINCT m[1] FROM (SELECT regexp_matches(prosrc,'functions/v1/([a-zA-Z0-9_-]+)','g') AS m FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public') s;
-> digest-silenciamentos-erro, enviar-digest-conformidade, executar-regua-cobranca, notify-performance-alert, send-push-notification, whatsapp-ai-analyzer
```

- **Causa raiz**: O painel lista e monitora cron jobs filtrando por P13_JOB_NAMES, mas nenhum job com esse prefixo existe em cron.job (consulta executada: 0 linhas; os 33 jobs ativos tem outros nomes). As Edge Functions correspondentes — calcular-health-score-operacional, detectar-anomalias-financeiras, gerar-resumo-executivo-semanal, gerar-acoes-recomendadas — tambem nao sao chamadas por nenhuma funcao do banco (varredura de pg_proc.prosrc retornou so 6 funcoes, nenhuma delas) nem por workflow agendado do GitHub Actions. Elas so rodam no clique manual do botao (AutomacoesTab.tsx:112).
- **Impacto no negócio**: Health score operacional, deteccao de anomalias financeiras, resumo executivo semanal e acoes recomendadas nunca sao gerados sozinhos: so existem se alguem lembrar de clicar. A tela de Automacoes aparece vazia e nao avisa que o agendamento esta faltando — a empresa acredita ter monitoramento automatico que nao existe.
- **O que a verificação adversarial achou**: O nucleo do achado se confirma com evidencia que eu mesmo levantei, mas a narrativa do auditor esta errada em dois pontos e a severidade esta inflada.

CONFIRMADO (nenhum guard/agendador em camada acima):
1) src/components/admin/AutomacoesTab.tsx:33-40 define P13_JOB_NAMES com SEIS nomes (nao quatro) e :75 filtra a RPC por eles: `return jobsArray.filter((j) => P13_JOB_NAMES.includes(j.jobname));`.
2) EXECUTADO `SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname` -> 33 jobs, ZERO com prefixo p13-. EXECUTADO filtro por conteudo do comando (`command ILIKE '%health-score%' OR '%anomalias%' OR '%resumo-executivo%' OR '%acoes-recomendadas%' OR '%benchmark%' OR '%health_score%'`) -> 0 linhas. EXECUTADO `SELECT ... FROM pg_proc WHERE prosrc ILIKE` nos 4 nomes de Edge Function -> 0 linhas. Dos 5 jobs que chamam `functions/v1`, nenhum e dos quatro (sao gerar-snapshots-conformidade, monitor-health, monitorar-erros-frontend, sefaz-dfe-dispatcher, webhook-retry-worker).
3) Nenhum workflow agendado cobre: `grep -n "schedule:" .github/workflows/*.yml` lista 8 workflows (auto-update-pr-branch, codeql, contexto, estado-real, inventario-estado, rfb-upstream-watch, schema-drift, settings-guard) — nenhum invoca essas funcoes; functions-deploy.yml so faz deploy.
4) Procurei wrapper intermediario: supabase/functions/gerar-alertas-dispatcher/index.ts:24 mapeia `'health-score': 'calcular-health-score-operacional'`, mas esse dispatcher so repassa um request HTTP recebido e tambem nao tem cron job (ausente dos 33).
5) Efeito real medido: `SELECT count(*), max(created_at)` ->…
- **Correção na evidência original**: Titulo deveria dizer SEIS automacoes (P13_JOB_NAMES tem 6 entradas, AutomacoesTab.tsx:33-40, incluindo p13-refresh-benchmark e p13-cleanup-acoes-expiradas:39), nao quatro. Evidencia de execucao manual esta no lugar errado: o botao em AutomacoesTab.tsx:207-218 nunca renderiza (lista vazia -> estado vazio em :224-228); a execucao sob demanda que de fato existe esta em src/hooks/useHealthScoreOperacional.ts:40, src/hooks/useAnomaliasDetectadas.ts:80, src/hooks/useAnomaliaDetectionRun.ts:99, src/hooks/useResumosExecutivos.ts:40 e src/hooks/useAcoesRecomendadas.ts:42. Severidade baixada de Alta para Media: nenhum fluxo financeiro principal quebra e o painel nao mente (mostra estado vazio, nao status verde falso); e feature analitica dormente, nao resultado errado.
- **Caminho de correção**: Criar os cron jobs seguindo o modelo que ja funciona no proprio banco — o job `gerar-snapshots-conformidade-mensal` usa net.http_post com `x-cron-secret` lido de public.integration_secrets, e o `monitor-health-check` faz o mesmo. Como e DDL/agendamento em producao, isso cai na regra 6.6 do AGENTS.md: a migration vai em supabase/migrations/ com timestamp estritamente crescente e a PR fica aberta para o dono. Antes disso, decidir com o dono se as 4 funcoes devem mesmo rodar sozinhas (elas tem verify_jwt=true, entao o job precisa mandar o bearer da service key, nao o x-cron-secret — ou o guard precisa migrar para exigirInternaOuUsuario, como executar-relatorios/index.ts:28). Atalho a evitar: apagar P13_JOB_NAMES do front para 'arrumar' a tela vazia — isso esconde a automacao faltante em vez de criar.
- **Etapas estimadas**: 2

### ACH-EF-03 · 31 chamadas a terceiros sem timeout, com o helper withTimeout pronto e usado em apenas 2 funcoes

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/functions/expert-agent/index.ts:177`
- **Outros locais da mesma causa** (33): `supabase/functions/copilot-global/index.ts:227` · `supabase/functions/copilot-tributario/index.ts:116` · `supabase/functions/analise-preditiva/index.ts:266` · `supabase/functions/analise-fluxo-ia/index.ts:100` · `supabase/functions/analyze-document/index.ts:156` · `supabase/functions/categorizar-despesa/index.ts:116` · `supabase/functions/conciliacao-ia/index.ts:185` · `supabase/functions/decidir-regime/index.ts:308` · `supabase/functions/insights-relatorio/index.ts:77` · `supabase/functions/benchmarking-setorial/index.ts:106` _(+23 outros)_
- **Evidência no código**:

```
const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
```

- **Saída observada**:

```
$ grep -rn "await fetch(\|= fetch(" supabase/functions --include=index.ts | grep -v "_shared" | grep -vi "signal\|withTimeout" | grep -E "https://" | wc -l
31

$ grep -rn "withTimeout" supabase/functions --include=*.ts | grep -v "_shared/resilience"
supabase/functions/bling-proxy/index.ts:14
supabase/functions/bling-proxy/index.ts:975
supabase/functions/asaas-proxy/index.ts:17
supabase/functions/asaas-proxy/index.ts:41
```

- **Causa raiz**: _shared/resilience.ts:161 exporta `withTimeout(fn, timeoutMs)` com AbortController, mas so asaas-proxy (index.ts:41) e bling-proxy (index.ts:975) o usam. As demais 31 chamadas a gateways de IA (ai.gateway.lovable.dev), Resend, OpenAI, CNPJA, Bitrix24 e aos endpoints de discovery OIDC fazem `await fetch(...)` sem signal. Sem abort, a requisicao so termina quando a propria Edge Function estoura, consumindo o slot inteiro.
- **Impacto no negócio**: Uma lentidao no provedor de IA ou de e-mail trava as telas que dependem dele ate o limite da plataforma e, em horario de pico, consome a cota de execucao — relatorios, copilotos e envio de alerta ficam indisponiveis por causa de um fornecedor, nao por causa do sistema.
- **O que a verificação adversarial achou**: O nucleo do achado se sustenta, mas a lista e a causa_raiz tem erros que eu confirmei lendo o codigo.

CONFIRMADO (EXECUTADO). supabase/functions/expert-agent/index.ts:177 contem exatamente o trecho citado — `const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {` — e o bloco de opcoes (177-188: method, headers, body) nao tem `signal`. Varri as 22 linhas seguintes a cada local citado procurando `signal` e 27 dos 29 locais de IA/Resend tem zero ocorrencias. Os 5 locais de OAuth/OIDC confirmei um a um lendo o arquivo: sso-initiate/index.ts:88 `const r = await fetch(provider.discovery_url);` (fetch de um argumento so, sem init); sso-logout/index.ts:51 `const meta = await (await fetch(provider.discovery_url)).json();`; sso-callback/index.ts:982 identico; bitrix24-sync/index.ts:78 e sync-profile-to-bitrix/index.ts:65 (`https://${BITRIX_DOMAIN}/oauth/token/`, init com method/headers/body e sem signal). Total real de chamadas sem abort entre os locais citados: 32.

A LENTE DESTA VERIFICACAO NAO SALVA O ACHADO. Nao existe guard em camada acima: `grep -rn "withTimeout" supabase/functions/` devolve so 5 linhas (a definicao em _shared/resilience.ts:161 e os 2 usos em bling-proxy/index.ts:975 e asaas-proxy/index.ts:41), nao ha wrapper global de fetch e nenhum dos 32 locais importa helper de timeout. O `withTimeout` de _shared/resilience.ts:161-180 e um AbortController real (`setTimeout(() => controller.abort(), timeoutMs)`, default 10000ms), logo e de fato aplicavel e de fato nao aplicado.

DOIS LOCAIS CITADOS ESTAO ERRADOS — a chamada citada E protegida…
- **Correção na evidência original**: REMOVER 2 locais da lista — a chamada citada JA tem abort:
1) supabase/functions/cnpja-lookup/index.ts:48 — o fetch citado e protegido. Linhas 45-55: `const controller = new AbortController();` / `const timeout = setTimeout(() => controller.abort(), 10_000);` / `const res = await fetch(...)` com `signal: controller.signal,` na linha 54 e `clearTimeout(timeout);` na 55.
2) supabase/functions/monitor-health/index.ts:163 — o fetch de api.resend.com citado e protegido: `signal: AbortSignal.timeout(TIMEOUT_CANAL_MS),` na linha 175 (TIMEOUT_CANAL_MS = 5000, linha 126). O arquivo tem comentario nas linhas 122-125 descrevendo exatamente o risco que o auditor imputa a ele: "sem isso um canal que aceita a conexao e nao responde deixa o fetch pendurado". O outro fetch da mesma funcao (slackUrl, linha 142) tambem esta protegido, na linha 146.

CORRIGIR A CONTAGEM: o titulo diz 31, a lista traz 34…
- **Caminho de correção**: Envolver cada chamada em `withTimeout` de _shared/resilience.ts:161, copiando o call site que ja existe em supabase/functions/asaas-proxy/index.ts:41 (passa o `signal` recebido para o fetch). Fazer por grupo de fornecedor, nao os 31 de uma vez: (1) gateway de IA, que e o maior bloco e o mais lento; (2) Resend; (3) discovery OIDC em sso-initiate/sso-logout/sso-callback, onde o timeout precisa ser curto porque bloqueia login; (4) Bitrix24/CNPJA. Timeouts: usar o default de 10s do helper, menos nos fluxos de login. Atalho a evitar: `AbortSignal.timeout()` solto em cada arquivo — duplica o padrao e perde a mensagem de erro normalizada do helper, alem de contrariar a regra de diff minimo/zero churn.
- **Etapas estimadas**: 4

### ACH-EF-04 · 52 respostas devolvem a mensagem de erro interna ao cliente — inclusive onde o log ja redige

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/functions/external-data/index.ts:384`
- **Outros locais da mesma causa** (33): `supabase/functions/verificar-conformidade-fiscal/index.ts:316` · `supabase/functions/n8n-callback/index.ts:101` · `supabase/functions/webhook-replay/index.ts:73` · `supabase/functions/webhook-replay/index.ts:109` · `supabase/functions/webhook-retry-worker/index.ts:61` · `supabase/functions/webhook-retry-worker/index.ts:103` · `supabase/functions/asaas-webhook/index.ts:230` · `supabase/functions/asaas-proxy/index.ts:179` · `supabase/functions/sso-initiate/index.ts:156` · `supabase/functions/sso-logout/index.ts:88` _(+23 outros)_
- **Evidência no código**:

```
log.error('[external-data] Unexpected error:', {
          error_message: mensagemErro(error),
...
        return new Response(JSON.stringify({ error: (error as Error).message }), {
```

- **Saída observada**:

```
$ grep -rnE "(error|message|details)\s*:\s*((\(\w+ as Error\)\.message)|(\w+ instanceof Error \? \w+\.message)|(\w+\.message)|(msg)|(errorMessage))" supabase/functions --include=index.ts | grep -vE "log\.|logger\.|console\.|captureException|//" | grep -E "JSON.stringify|createErrorResponse|res\(|json\(|erro\(" | wc -l
52
```

- **Causa raiz**: O catch final de 52 handlers monta o corpo da resposta com a mensagem crua da excecao — que no supabase-js carrega texto de erro do Postgres (nome de tabela/coluna, constraint, detalhe da policy). external-data e a prova mais clara da causa raiz: na mesma funcao o log passa por `mensagemErro()` (helper de redacao de _shared/erros.ts) na linha 371 e a resposta ao cliente, 13 linhas abaixo, nao passa. Junto vem a inconsistencia de formato: convivem `{error}`, `{error, request_id}`, `{success:false, error}`, `{error, message}` e `{code, message, fields}` como corpo de erro.
- **Impacto no negócio**: O site entrega ao usuario (e a qualquer um que chame a funcao) pedacos da estrutura interna do banco, que e o mapa que um atacante usa para planejar o proximo passo; e cada tela precisa tratar um formato diferente de erro, o que produz mensagens cruas de banco na interface.
- **O que a verificação adversarial achou**: O fato central se sustenta, mas o argumento-chave do auditor e falso. Confirmei o vazamento em supabase/functions/external-data/index.ts:384 (`return new Response(JSON.stringify({ error: (error as Error).message }), {`), asaas-webhook/index.ts:230, webhook-replay/index.ts:109 (`createErrorResponse((e as Error).message, 500, ...)`), gerar-alertas-dispatcher/index.ts:82, webhook-simulator/index.ts:232 e conciliacao-proxy/index.ts:121. PORÉM: `mensagemErro()` NAO e helper de redacao. Li supabase/functions/_shared/erros.ts:10-11: `export function mensagemErro(e: unknown): string { if (e instanceof Error) return e.message;` — ele normaliza `unknown` para string (o proprio docstring das linhas 3-9 diz isso: trata string/objeto Postgrest/AggregateError), nao censura nada. Logo em external-data o log (linha 371) e a resposta (linha 384) carregam EXATAMENTE o mesmo texto: nao existe redacao sendo contornada, e a premissa do titulo ("inclusive onde o log ja redige") cai. O contraste de 13 linhas que o auditor apresenta como prova da causa raiz nao prova nada.
- **Correção na evidência original**: supabase/functions/asaas-proxy/index.ts:179 e local falso: nao e catch nem excecao crua, e o construtor generico `const err = (msg: string, status = 400) => new Response(JSON.stringify({ error: msg }), {` (linhas 178-182), que recebe mensagem escolhida pelo chamador. O numero 52 nao foi verificavel por mim; confirmei 6 dos 34 locais citados. O trecho citado no campo "trecho" existe, mas atribui a `mensagemErro()` papel de redacao que o codigo em _shared/erros.ts:10-23 nao tem.
- **Caminho de correção**: Padronizar pelo que upload-anexo/index.ts:210-215 ja faz: logar o detalhe e responder codigo+mensagem generica (`{error:'erro_interno', message:'Erro interno.'}`). Comecar pelas funcoes publicas (verify_jwt=false) e pelas que tocam dinheiro: external-data, sso-initiate, sso-logout, webhook-replay, webhook-retry-worker, asaas-webhook, asaas-proxy, n8n-callback, gerar-alertas-dispatcher. Nas demais, trocar o corpo cru por `createErrorResponse(<codigo>, 500, undefined, req)` de _shared/validation.ts, que ja e o formato dominante. Atalho a evitar: aplicar `mensagemErro()` na resposta — ele reduz o vazamento mas ainda devolve texto de origem interna; a resposta ao cliente deve ser um codigo estavel, com o detalhe so no log correlacionado por request_id.
- **Etapas estimadas**: 3

### ACH-EF-05 · config.toml: 28 dos 52 verify_jwt=false sem justificativa, e 9 justificativas descrevem guard que nao existe no codigo

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/config.toml:76`
- **Outros locais da mesma causa** (36): `supabase/config.toml:15` · `supabase/config.toml:68` · `supabase/config.toml:83` · `supabase/config.toml:96` · `supabase/config.toml:134` · `supabase/config.toml:138` · `supabase/config.toml:142` · `supabase/config.toml:312` · `supabase/config.toml:7` · `supabase/config.toml:10` _(+26 outros)_
- **Evidência no código**:

```
# verify_jwt=false: Webhook público Bling — recebe notificações de eventos ERP sem JWT; guard valida x-bling-secret antes de processar.
[functions.bling-webhook]
verify_jwt = false
```

- **Saída observada**:

```
$ python3 (ver cobertura): para cada 'verify_jwt = false', checa comentario na linha acima ou acima do cabecalho [functions.x]
52 blocos com verify_jwt=false; 28 sem comentario de justificativa:
executar-relatorios executar-regua-cobranca gerar-alertas send-push-notification executar-analise-preditiva analyze-document enviar-alerta-email ci-security-gate-log send-device-alert get-vapid-key whatsapp-ia-proativo external-data compare-schemas insights-relatorio benchmarking-setorial enviar-bitrix24-tributario cnpja-lookup validar-token-contador sso-initiate sso-logout validate-ip-geo digest-silenciamentos-erro gerar-alertas-dispatcher gerar-dre-tributaria gerar-heatmap-tributario mcp-query webhook-replay webhook-retry-worker

$ grep -n "x-bling-secret|x-bitrix-secret|x-evolution-secret|x-service-secret|x-mcp-secret ou service key|HMAC da assinatura Asaas|x-n8n-secret e idempot"…
```

- **Causa raiz**: O AGENTS.md exige justificativa em comentario para desligar verify_jwt. Metade dos blocos nao tem nenhuma (28 de 52) e, entre os que tem, 9 citam um mecanismo que o codigo nao usa: `x-bling-secret`, `x-bitrix-secret` e `x-evolution-secret` nao existem — _shared/webhook-auth.ts:22-28 aceita x-bling-signature-256/x-bitrix-signature/x-hub-signature-256 (HMAC) ou x-webhook-token; asaas-webhook nao valida HMAC, compara o token estatico `asaas-access-token` (index.ts:40-44); `x-service-secret` (sefaz-dfe-dispatcher, sefaz-dfe-puxar, gerar-alertas-tributarios) e `x-mcp-secret` (notify-performance-alert) nao aparecem nessas funcoes — elas usam x-cron-secret/service_role. Resultado: o comentario nao e evidencia auditavel do guard, exatamente como o briefing desta auditoria antecipou.
- **Impacto no negócio**: Em um incidente ou numa rotacao de segredo, quem for conferir 'esta funcao esta protegida por que?' le o arquivo de configuracao e recebe a resposta errada — rotaciona o segredo errado ou acredita que ha protecao (idempotencia, HMAC) que nao existe. Tambem derruba o valor do gate de revisao: metade das portas abertas nao tem motivo registrado.
- **O que a verificação adversarial achou**: A lacuna documental existe, mas a lente desta verificacao a esvazia: TODO bloco que checei tem guard efetivo acima — so o NOME do header no comentario esta errado. Verifiquei: bling-webhook/index.ts:13, bitrix24-webhook/index.ts:13 e whatsapp-webhook/index.ts:12 importam `authenticateWebhook` de _shared/webhook-auth.ts, cujo docstring (linhas 9-17) diz que aceita HMAC-SHA256 do corpo bruto ou token em x-webhook-token e "FALHA FECHADA (503) — nunca aceita trafego anonimo"; asaas-webhook/index.ts:34-43 exige ASAAS_WEBHOOK_TOKEN (503 se ausente) e compara `asaas-access-token` com `segredosIguais` (timing-safe, 403 no erro); gerar-alertas-tributarios/index.ts:72 usa `exigirChamadaInterna(req, 'gerar_alertas_tributarios')`; notify-performance-alert/index.ts:169 tambem (`guardInternal: (req, secretKey) => exigirChamadaInterna(req, secretKey)`). Nenhum verify_jwt=false dos citados esta descoberto. Portanto "guard que nao existe" e falso; o defeito real e so comentario desatualizado = acabamento.
- **Correção na evidência original**: Dois erros de contagem/fato. (1) `grep -c '^verify_jwt = false'` = 52 e `grep -c '# verify_jwt=false:'` = 20, logo 32 sem justificativa, nao 28. (2) Dois dos headers que o auditor declarou inexistentes EXISTEM: `x-n8n-secret` em n8n-dispatch/index.ts:99 e n8n-callback/index.ts:68 (e na allowlist CORS, _shared/cors.ts:54), e `x-mcp-secret` em mcp-query/index.ts:437 (`if (!timingSafeEqual(req.headers.get('x-mcp-secret'), secret))`). Inexistentes de fato (grep em todo supabase/functions/ = 0 ocorrencias) sao apenas x-service-secret, x-bling-secret, x-bitrix-secret e x-evolution-secret — 4, nao 9.
- **Caminho de correção**: Duas mudancas separadas. (1) Corrigir as 9 justificativas divergentes para citar o guard real, lendo cada index.ts — e so edicao de comentario, risco zero, e devolve ao arquivo a funcao de mapa confiavel. (2) Preencher as 28 ausentes no mesmo formato ja usado em api-keys-manage (config.toml:215-216) e health (220-221): uma linha dizendo o que o guard em codigo checa. Nos dois casos a fonte da verdade e o index.ts, nunca o comentario vizinho. Depois disso, vale propor um gate de CI que compare o comentario com os headers/guards realmente referenciados no index.ts — o repo ja tem gates desse tipo em scripts/security/, o que torna a regra executavel em vez de combinada. Atalho a evitar: escrever a justificativa a partir do nome da funcao ou do comentario antigo; foi assim que os 9 descompassos surgiram.
- **Etapas estimadas**: 2

### ACH-EF-06 · Segredo de automacao comparado com `!==` em 3 funcoes de cron, com segredosIguais() ja pronto para isso

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `supabase/functions/sefaz-dfe-puxar/index.ts:542`
- **Outros locais da mesma causa** (2): `supabase/functions/sefaz-dfe-dispatcher/index.ts:59` · `supabase/functions/executar-regua-cobranca/index.ts:34`
- **Evidência no código**:

```
const cronSecret = Deno.env.get('SEFAZ_CRON_SECRET');
    const provided = req.headers.get('x-cron-secret');
    if (!cronSecret || provided !== cronSecret) {
```

- **Causa raiz**: _shared/auth-guard.ts:72 exporta `segredosIguais()` (comparacao em tempo constante) e o comentario logo acima, na linha 70, diz textualmente que ele foi exportado 'para reuso por webhooks/funcoes que hoje comparam segredos com `!==` (short-circuit, vazamento de timing) — ver E-020'. Tres funcoes continuam com o `!==`: sefaz-dfe-puxar:542, sefaz-dfe-dispatcher:59 e executar-regua-cobranca:34. O defeito ja esta catalogado no proprio repo; o que faltou foi aplicar a correcao nesses tres call sites.
- **Impacto no negócio**: Sao os endpoints que puxam documentos fiscais na SEFAZ e disparam a regua de cobranca. A comparacao atual vaza, pela diferenca de tempo de resposta, informacao sobre o segredo de automacao — e quem descobrir o segredo passa a conseguir disparar cobranca e puxada fiscal em nome da empresa.
- **O que a verificação adversarial achou**: Unico achado do lote que confirmei inteiro, por leitura propria, sem correcao. `export function segredosIguais(` esta em supabase/functions/_shared/auth-guard.ts:72, com o comentario das linhas 69-70 pedindo reuso "por webhooks/funcoes que hoje comparam segredos com `!==`". Os tres call sites continuam com short-circuit: sefaz-dfe-puxar/index.ts:542 `if (!cronSecret || provided !== cronSecret) {`; sefaz-dfe-dispatcher/index.ts:59 `if (req.headers.get('x-cron-secret') !== cronSecret) {`; executar-regua-cobranca/index.ts:34 `if (req.headers.get('x-cron-secret') !== cronSecret)`. Nao achei guard acima nem wrapper que normalize a comparacao nessas tres. Severidade e que esta inflada: os tres falham FECHADO (401, e 500/401 se o segredo nao estiver configurado), o segredo nao vaza, e o proprio docstring de segredosIguais (auth-guard.ts:64-66) admite que ele "Nao protege contra oracle de tamanho" — ou seja, nem a correcao recomendada fecha o canal por completo. Canal lateral de timing sobre HTTP publico, com jitter de rede, e padronizacao de acabamento, nao defeito funcional.
- **Caminho de correção**: Trocar `provided !== cronSecret` por `!segredosIguais(provided, cronSecret)`, importando de '../_shared/auth-guard.ts' — e o que o comentario E-020 pede e o que asaas-webhook/index.ts:41 ja faz. Manter o fail-closed que ja existe (`!cronSecret` -> 401/500). Sao 3 arquivos, uma linha cada, mesma causa raiz: cabe em uma PR. Atalho a evitar: migrar essas funcoes para `exigirChamadaInterna()` nesta mesma mudanca — o guard canonico le o segredo de integration_secrets com a chave 'internal_jobs', enquanto estas usam SEFAZ_CRON_SECRET/REGUA_CRON_SECRET vindos do ambiente e referenciados pelos jobs de cron existentes; trocar a fonte do segredo junto quebraria os jobs em producao.
- **Etapas estimadas**: 1

### ACH-EF-07 · validar-token-contador usa a SUPABASE_SERVICE_ROLE_KEY como segredo de assinatura HMAC dos convites de contador

- **Severidade**: Baixa · **Confiança**: hipótese · **Modo**: RASTREADO
- **Onde**: `supabase/functions/validar-token-contador/index.ts:64`
- **Outros locais da mesma causa** (6): `supabase/functions/validar-token-contador/index.ts:54` · `supabase/functions/validar-token-contador/index.ts:60-66` · `supabase/functions/validar-token-contador/index.ts:71` · `supabase/functions/convidar-contador/index.ts:58` · `supabase/functions/convidar-contador/index.ts:64` · `supabase/functions/convidar-contador/index.ts:128`
- **Evidência no código**:

```
: [Deno.env.get('SUPABASE_JWT_SECRET'), SERVICE].filter(
              (v): v is string => typeof v === 'string' && v.length > 0
            );
```

- **Causa raiz**: Quando CONTADOR_INVITE_SECRET nao esta provisionado, tanto o emissor (convidar-contador/index.ts:64,128) quanto o validador caem numa lista de candidatas que termina na SUPABASE_SERVICE_ROLE_KEY, usada como material de chave HMAC-SHA256. Uma credencial de acesso ao banco passa a ser tambem um segredo de assinatura: os dois papeis tem ciclos de vida e perimetros diferentes (a service key circula por CI, N8N, worker MCP e runbooks de rotacao).
- **Impacto no negócio**: Qualquer sistema que ja detenha a chave de servico pode emitir um convite de contador valido para qualquer empresa do grupo — e o portal do contador da acesso de leitura aos dados fiscais dessa empresa. Na direcao oposta, rotacionar a chave de servico (procedimento de resposta a incidente) invalida em silencio todos os convites de contador pendentes.
- **O que a verificação adversarial achou**: Trecho confere. `supabase/functions/validar-token-contador/index.ts:60-66` monta `chaves = dedicada ? [dedicada] : [SUPABASE_JWT_SECRET, SERVICE].filter(...)` com `SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')` (linha 54) e usa cada candidata como material HMAC em `importHmacKey(segredo)` (linha 71, via `crypto.subtle.importKey('raw', ...{name:'HMAC',hash:'SHA-256'})`, linhas 24-32). No emissor, `convidar-contador/index.ts:63-66` termina em `?? SERVICE`, logo a service key é o default duro de assinatura, consumido em `importHmacKey(JWT_SECRET)` na linha 128. O caminho não é morto: `env.manifest.json` registra CONTADOR_INVITE_SECRET como `"required": false` e `docs/runbooks/ROTACAO_SECRETS.md:19-22` documenta a cadeia `CONTADOR_INVITE_SECRET → SUPABASE_JWT_SECRET → SUPABASE_SERVICE_ROLE_KEY` como viva nas duas fns. Procurei guard acima que tornasse isso inócuo e não existe: nenhuma validação de secret separada antes do verify. O `verify_jwt = false` de `supabase/config.toml:114-115` está compensado — a fn exige JWT HS256 válido (linha 71) + role `contador_readonly` (82) + linha em `convites_contador` com `token_hash = sha256(payload.sub)` não revogada e não expirada (90-101) —, então isto não é falha de autenticação, é reuso de chave. O que reduz muito o impacto: quem detém a service key já tem acesso total ao banco pelo `createClient(SUPABASE_URL, SERVICE)` da linha 91, então forjar convite não escala privilégio nenhum; e forjar sozinho não abre acesso, porque o rawToken precisa casar com um hash já gravado (99). Resta o acoplamento operacional: rotacionar a service…
- **Correção na evidência original**: Evidência do auditor está certa nas linhas; só acrescento o default duro em convidar-contador/index.ts:66 (`?? SERVICE`), que é o que realmente garante a service key como chave de assinatura, e o config.toml:114-115 (verify_jwt=false na fn pública).
- **O que falta para fechar**: Nao tenho leitura dos secrets de Edge Functions do projeto, entao nao pude confirmar se CONTADOR_INVITE_SECRET esta provisionado em producao. Se estiver, o fallback nao e usado hoje e o achado vira divida latente (a lista de candidatas continua no codigo). Confirmavel no painel Supabase > Edge Functions > Manage Secrets, ou tentando emitir um convite e observar qual chave assinou.
- **Caminho de correção**: (1) Confirmar/provisionar CONTADOR_INVITE_SECRET nos secrets de Edge Functions — ele ja consta de docs/runbooks/ROTACAO_SECRETS.md como segredo gerenciavel. (2) Remover SERVICE do array de candidatas nos dois arquivos, deixando no maximo o SUPABASE_JWT_SECRET como legado de transicao, com data de remocao no comentario; o proprio comentario em validar-token-contador/index.ts:56-59 ja explica por que manter candidatas legadas e ruim. (3) Como a mudanca pode invalidar convites emitidos sob a chave antiga, e mudanca com efeito em dado de producao: PR aberta para o dono (AGENTS.md 6.6). Atalho a evitar: so trocar a ordem do array — enquanto a service key estiver na lista, ela continua aceita.
- **Etapas estimadas**: 2

### ACH-EF-08 · Tres funcoes de SPED validam com Zod e depois usam o corpo cru, descartando o resultado validado

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: RASTREADO
- **Onde**: `supabase/functions/gerar-sped-ecd/index.ts:79`
- **Outros locais da mesma causa** (3): `supabase/functions/gerar-sped-ecd/index.ts:79-93` · `supabase/functions/gerar-sped-ecf/index.ts:72-86` · `supabase/functions/exportar-sped-contribuicoes/index.ts:62-70`
- **Evidência no código**:

```
const __contract = validatePayload(
        z.object({ empresa_id: z.string().uuid(), ano_calendario: z.number()... }),
...
      const empresa_id: string = body.empresa_id;
      const ano_calendario: number = body.ano_calendario;
```

- **Causa raiz**: O padrao do projeto e usar o dado que saiu do parse (`parsed.data`/`_v.data`), como processar-nf-ocr/index.ts:95 e analise-preditiva/index.ts:44 fazem. Nestas tres funcoes o retorno de validatePayload so serve de porteiro: o valor usado adiante vem de `body`, o JSON cru, com anotacoes de tipo (`: string`, `: number`) e casts (`as string`) que afirmam algo que o parse nao garantiu naquela variavel. Hoje nao ha divergencia de valor porque os schemas nao tem default/coerce/transform — a correcao funciona por acidente, nao por construcao.
- **Impacto no negócio**: Risco adiado, nao perda atual: na primeira vez que alguem acrescentar um valor padrao ou uma conversao ao schema (por exemplo `mode` com default), a declaracao fiscal passara a ser gerada com o dado cru, sem o padrao — e um erro que so aparece no arquivo entregue ao fisco.
- **O que a verificação adversarial achou**: Confirmei nas três, lendo os arquivos. `gerar-sped-ecd/index.ts:79` abre `const __contract = validatePayload(` e as linhas 91-92 são `const empresa_id: string = body.empresa_id;` / `const ano_calendario: number = body.ano_calendario;` — `__contract.data` nunca é lido, só `__contract.success`/`.error`/`.details` (88-89). Mesmo desenho em `gerar-sped-ecf/index.ts:72` e `84`, e em `exportar-sped-contribuicoes/index.ts:62` com `body.empresa_id as string | undefined` / `body.periodo as string | undefined` (69-70). `_shared/validation.ts:19-27` devolve `{ success: true; data: T }`, então o dado parseado existe e está sendo jogado fora — não é limitação do helper. Agrava um pouco: em ecd/ecf `body` vem de `parseJsonBody`, cujo contrato é `data: unknown` (`validation.ts:59`), e `supabase/functions` está fora do `include: ["src"]` do `tsconfig.json:40`, logo as anotações `: string`/`: number` sobre um `unknown` não são checadas por ninguém. O gate em si funciona (corpo não-objeto vira `{}` antes do safeParse e cai em 422), e os schemas não têm coerce/default/transform, então hoje não há divergência de valor: é fragilidade de construção, não resultado errado.
- **Correção na evidência original**: Linhas do auditor conferem (79-93, 72-86, 62-70). Preciso: as leituras cruas estão em ecd:91-92, ecf:84-85 e exportar:69-70.
- **Caminho de correção**: Passar a usar o dado validado: `const { empresa_id, ano_calendario, mode } = __contract.data;` no lugar das leituras de `body`, removendo junto os casts `as string` que deixam de ser necessarios. Modelo no proprio repo: supabase/functions/processar-nf-ocr/index.ts:95. Sao 3 arquivos, mesma causa raiz, poucas linhas — uma PR. Atalho a evitar: reescrever o preambulo inteiro dessas funcoes (guard, parseJsonBody, rate limit) de passagem; a regra de diff minimo pede so a troca da origem do valor.
- **Etapas estimadas**: 1


---

## Banco de dados — RLS, isolamento multi-empresa e privilégios

7 achados confirmados · 2 refutados pela verificação adversarial.

### ACH-RLS-01 · Policies FOR ALL só com empresa_acessivel() anulam as policies por papel em 10 tabelas fiscais

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:6312`
- **Outros locais da mesma causa** (13): `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:6312…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:6037…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:6226…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:6515…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:6209…` · `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:9030…` · `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:8818…` · `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:8990…` · `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:9190…` · `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:8978…` _(+3 outros)_
- **Evidência no código**:

```
CREATE POLICY per_dcomp_acesso ON public.per_dcomp TO authenticated USING (public.empresa_acessivel(empresa_id)) WITH CHECK (public.empresa_acessivel(empresa_id));
```

- **Saída observada**:

```
SELECT das tabelas com policy de escrita exigindo papel E policy de escrita sem papel (ambas PERMISSIVE, logo OR'd) -> 10 tabelas:
 tablename                        | frouxas                                                              | rigidas
 clientes                        | clientes_grupo_update[UPDATE] | clientes_tenant_update[UPDATE] | clientes_tenant_delete[DELETE] | clientes_tenant_insert[INSERT] | Operacional+ can manage clientes[ALL]
 elisao_creditos_auditoria        | creditos_auditoria_insert[INSERT]                                    | creditos_auditoria_delete_admin[DELETE]
 fechamentos_tributarios          | fechamentos_insert[INSERT] | fechamentos_update[UPDATE]              | Apenas admin pode deletar fechamentos[DELETE]
 incentivos_fiscais               | incentivos_fiscais_acesso[ALL]                                       | Financeiro+ podem inserir/atualizar +…
```

- **Causa raiz**: As duas migrations de reconciliacao de schema (20260825100000 e 20260825110000) recriaram as policies *_acesso / *_all com `CREATE POLICY x ON t TO authenticated USING (empresa_acessivel(empresa_id))` SEM clausula FOR — o que no Postgres significa FOR ALL. Como policies PERMISSIVE sao combinadas com OR, essa policy ampla passa a conceder INSERT/UPDATE/DELETE a qualquer membro ativo da empresa, e as policies granulares por papel criadas depois ("Admin pode deletar X", "Financeiro+ podem atualizar X") deixam de restringir qualquer coisa: elas apenas somam permissao, nunca subtraem. A migration 20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:70 criou a policy estrita de clientes exatamente para fechar um vazamento, mas a policy ampla sobreviveu e a anula.
- **Impacto no negócio**: O unico usuario de perfil "visualizador" (so-leitura) que existe hoje em producao pode apagar e alterar incentivo fiscal, oportunidade de elisao, fechamento tributario, relatorio tributario agendado e nota fiscal OCR da empresa, embora o sistema exiba e o banco declare que apenas admin pode apagar esses registros.
- **O que a verificação adversarial achou**: O mecanismo se sustenta, e eu o confirmei no banco que roda, não só no arquivo.

1) Os trechos citados existem onde o auditor disse. supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:6312 — `CREATE POLICY per_dcomp_acesso ON public.per_dcomp TO authenticated USING (public.empresa_acessivel(empresa_id)) WITH CHECK (public.empresa_acessivel(empresa_id));` (sem cláusula FOR = FOR ALL). Idem 6037 incentivos_fiscais_acesso, 6209 notas_fiscais_ocr_acesso, 6226 oportunidades_elisao_acesso, 6515 rel_trib_agend_all; e em 20260825100000_reconciliar_schema_completo.sql:9030 / 8818 / 8978 / 8990 / 9190 as mesmas 5 dentro de blocos `DO $$ ... EXCEPTION WHEN duplicate_object THEN NULL`.

2) Estão vivas em produção, com as policies por papel ao lado (SELECT em pg_policies, EXECUTADO): per_dcomp tem `per_dcomp_acesso` cmd=ALL PERMISSIVE qual=`empresa_acessivel(empresa_id)` with_check=`empresa_acessivel(empresa_id)` roles={authenticated} CONVIVENDO com "Financeiro+ podem ver/inserir/atualizar per_dcomp" e "Admin pode deletar per_dcomp". Mesmo padrão em incentivos_fiscais, notas_fiscais_ocr, oportunidades_elisao, relatorios_tributarios_agendados. Nenhuma migration posterior a 20260825110000 derruba essas 5.

3) A lente não fecha o furo: nas 10 tabelas, `relrowsecurity=true`, `relforcerowsecurity=false`, ZERO policies restritivas (`SELECT count(*) FROM pg_policy WHERE NOT polpermissive` = 0 em todas) e `has_table_privilege('authenticated', ..., 'INSERT'/'UPDATE'/'DELETE')` = true em todas as 10. Não há REVOKE nem AS RESTRICTIVE que compense o OR.

4) `empresa_acessivel()`…
- **Correção na evidência original**: Quatro correções ao achado:

(a) "10 tabelas fiscais" é volume inflado: só 6 locais sustentam a causa raiz. As 5 confirmadas (per_dcomp, incentivos_fiscais, oportunidades_elisao, relatorios_tributarios_agendados, notas_fiscais_ocr) + elisao_creditos_auditoria, esta PIOR do que o auditor descreveu: a policy `Users can manage company audit logs` é cmd=ALL, PERMISSIVE, roles={public} (não {authenticated}), USING `empresa_acessivel(empresa_id)` e with_check NULL — num FOR ALL o USING vira WITH CHECK, então anula `creditos_auditoria_delete_admin`.

(b) 20260825110000_…:5533 está mal caracterizada: a linha existe, mas é `CREATE POLICY clientes_grupo_update ON public.clientes FOR UPDATE TO authenticated USING (public.empresa_membro_ativo(empresa_id)) WITH CHECK (public.empresa_membro_ativo(empresa_id));` — FOR UPDATE explícito, não FOR ALL, e usa empresa_membro_ativo, não empresa_acessivel. Em…
- **Caminho de correção**: 1) Para cada uma das 10 tabelas, trocar a policy ampla por policies explicitas por operacao: manter apenas a de SELECT com empresa_acessivel() + papel de leitura, e deletar a variante FOR ALL. Padrao de referencia a seguir: supabase/migrations/20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql, que ja escreve `FOR ALL`/`FOR SELECT` explicito combinando has_any_role() AND empresa_acessivel(). 2) DDL via supabase_db_query + arquivo em supabase/migrations/ com timestamp estritamente crescente (conferir SELECT max(version)), nunca supabase_apply_migration (AGENTS.md secao 4). 3) Como e DDL em producao, abrir a PR e deixar para o dono (AGENTS.md 6.6). 4) Adicionar gate em scripts/security/test-canonical-db-gates.mjs que falhe quando uma tabela tiver policy PERMISSIVE de escrita sem has_role/has_any_role convivendo com policy de escrita que exige papel. ATALHO TENTADOR A EVITAR: so adicionar `AND has_any_role(...)` dentro da policy ampla — ela e FOR ALL e continuaria concedendo DELETE a quem a policy de DELETE queria barrar; a correcao exige separar por operacao.
- **Etapas estimadas**: 4

### ACH-RLS-02 · As 4 policies mais frouxas de clientes existem em producao e nao sao criadas por nenhuma migration do repo

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:70`
- **Outros locais da mesma causa** (6): `supabase/migrations/20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:70 (unica…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:5528…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:5533…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:5542…` · `producao sem origem no repo: clientes_tenant_select, clientes_tenant_insert,…` · `docs/qa/03-ACHADOS.md:35 (achado ACH-DB-02 ja registrado e ainda aberto)`
- **Evidência no código**:

```
clientes_tenant_select  SELECT  ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id))
clientes_tenant_delete  DELETE  ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id))
clientes_tenant_insert  INSERT  WITH CHECK ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id))
```

- **Saída observada**:

```
grep -rc "clientes_tenant" supabase/migrations/ -> nenhum arquivo com contagem > 0 (as 4 policies nao sao criadas por migration nenhuma).
grep -rn "clientes_tenant" supabase/ scripts/ docs/ -> apenas:
  scripts/security/test_gates_sql.py:301 (fixture de teste, nome diferente: "clientes_tenant")
  docs/qa/03-ACHADOS.md:35 (registro do achado)

SELECT ... FROM pg_policies WHERE tablename='clientes' -> 11 policies; as 4 clientes_tenant_* usam o escape `empresa_id IS NULL OR ...`.
SELECT count(*), count(*) FILTER (WHERE empresa_id IS NULL), count(DISTINCT user_id) FROM clientes -> total=12, sem_empresa=0, users=0 (todos user_id NULL, logo as 3 policies clientes_owner_* nunca casam e nao protegem nada).
```

- **Causa raiz**: As policies foram aplicadas direto no banco de producao, fora do fluxo de migration. Consequencia dupla: (a) quem revisa o repo nao ve a seguranca real — reconstruir o banco pelas 1067 migrations produziria uma postura DIFERENTE (e mais restritiva) da que esta no ar; (b) o escape `empresa_id IS NULL` nessas 4 policies cria um pool global: qualquer usuario autenticado, chamando a REST API direto com seu JWT (o formulario src/components/clientes/ClienteForm.tsx:142 sempre preenche empresa_id, mas RLS e a ultima linha de defesa e nao exige), insere um cliente com empresa_id NULL que passa a ser legivel, alteravel e apagavel por TODOS os usuarios de TODAS as empresas.
- **Impacto no negócio**: Carteira de clientes: um usuario pode criar registros de cliente que ficam visiveis e apagaveis por qualquer pessoa de qualquer empresa do sistema. E o repositorio nao mostra essa brecha — uma auditoria que olhe so o codigo conclui, errado, que clientes esta isolado por empresa.
- **O que a verificação adversarial achou**: Tentei derrubar por quatro vias e todas fecharam a favor do achado.

1) As 4 policies existem mesmo, e sao permissivas. Minha consulta a pg_policy (EXECUTADO): clientes tem 11 policies, TODAS com polpermissive=true e role {authenticated}. As quatro tenant_* trazem exatamente: clientes_tenant_select polcmd='r' USING ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id)); clientes_tenant_insert polcmd='a' WITH CHECK ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id)); clientes_tenant_update polcmd='w' com USING e WITH CHECK identicos; clientes_tenant_delete polcmd='d' com o mesmo USING. Como permissivas sao OR'd, a rigorosa clientes_grupo_select (que exige empresa_id IS NOT NULL) nao protege nada.

2) Nao ha nada restritivo nem revoke que feche o furo (esta era a lente principal). SELECT em pg_class/pg_policy: restritivas=0, relrowsecurity=true, relforcerowsecurity=false. Zero policies AS RESTRICTIVE em public.clientes.

3) A hipotese de que faltariam GRANTs esta refutada: information_schema.role_table_grants mostra authenticated com SELECT, INSERT, UPDATE e DELETE em public.clientes. A camada de GRANT esta aberta, nao barra nada.

4) Nada no servidor impede empresa_id NULL: information_schema.columns da empresa_id is_nullable=YES, column_default=null; e o unico trigger nao-interno da tabela e set_updated_at_0670acdde4e1e38b5669, BEFORE UPDATE, que so toca updated_at. Nenhum BEFORE INSERT preenche empresa_id.

5) A origem fora do repo se confirma: grep -rIn "clientes_tenant" em todo o repositorio da apenas dois hits, nenhum deles migration —…
- **Correção na evidência original**: O numero de linha principal esta certo, mas o campo "trecho" nao e texto do arquivo citado. supabase/migrations/20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:70 contem de fato 'CREATE POLICY "Operacional+ can manage clientes" ON public.clientes AS PERMISSIVE FOR ALL TO authenticated' (linha 68 e o comentario "-- clientes (1)", 69 o DROP). O trecho transcrito pelo auditor (clientes_tenant_select/delete/insert) e saida de pg_policy em producao, nao conteudo do .sql — como o modo e EXECUTADO isso e aceitavel, mas o par arquivo:linha nao sustenta esse trecho; a evidencia correta para ele e a consulta a pg_policy sobre public.clientes.

Tres correcoes pontuais nos "locais":
(a) A anotacao "unica policy de clientes que o repo declara para escrita" em :70 e FALSA. O repo tambem declara escrita em clientes em: 20260825110000_reconciliar_schema_v3_completo.sql:5533…
- **Caminho de correção**: 1) Primeiro trazer as 4 policies para o repo: gerar a migration que as declara exatamente como estao em producao (pg_policies e a fonte), para que repo e banco voltem a bater. 2) Na mesma ou na migration seguinte, remover o ramo `empresa_id IS NULL OR` das 4, deixando so empresa_membro_ativo(empresa_id), e tornar clientes.empresa_id NOT NULL depois de conferir SELECT count(*) FROM clientes WHERE empresa_id IS NULL (hoje 0). 3) Decidir com o dono o que fazer com as 3 policies clientes_owner_* mortas (user_id NULL em 12/12 linhas): removê-las ou passar a preencher user_id no insert. Padrao de referencia: supabase/migrations/20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql. ATALHO TENTADOR A EVITAR: corrigir so o front (ClienteForm.tsx) para sempre mandar empresa_id — ele JA manda (linha 155); o furo e na policy e so se fecha no banco.
- **Etapas estimadas**: 3

### ACH-RLS-03 · REVOKE EXECUTE escrito em migration nao vigora em producao: 2 funcoes SECURITY DEFINER seguem abertas

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260826050000_revoke_execute_authenticated_e09.sql:70`
- **Outros locais da mesma causa** (5): `supabase/migrations/20260826050000_revoke_execute_authenticated_e09.sql:70 (REVOKE de…` · `supabase/migrations/20260728165121_a4f0f57d-5eea-4460-b758-ed38ab8f6331.sql:65 (REVOKE…` · `supabase/migrations/20260711183407_ca80e6c9-fa13-4bce-beca-8d5f2178ae1d.sql:8 (REVOKE de…` · `supabase/migrations/20260711183407_ca80e6c9-fa13-4bce-beca-8d5f2178ae1d.sql:13 (COMMENT…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:896 (recriacao de…`
- **Evidência no código**:

```
-- 20260728165121:65
REVOKE EXECUTE ON FUNCTION public.gerar_alertas_vencimento() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gerar_alertas_vencimento() TO service_role;
-- 20260711183407:8
REVOKE EXECUTE ON FUNCTION public.confirmar_envio_cobranca(uuid, text, text, boolean, text) FROM anon, authenticated, PUBLIC;
```

- **Saída observada**:

```
SELECT proname, proacl FROM pg_proc ... ->
 gerar_alertas_vencimento   {=X/postgres,postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
 confirmar_envio_cobranca   {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
(`=X/postgres` = EXECUTE para PUBLIC, portanto tambem para anon.)

Conferencia do escopo da deriva (101 REVOKE declarados em 20260826050000, 75 funcoes encontradas em producao):
 ainda_authenticated=2, ainda_anon=1, total_encontradas=75
 exemplos_secdef ainda abertos = gerar_alertas_vencimento, reprocess_dlq
(reprocess_dlq tem checagem propria `IF NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION` no corpo, logo o grant largo nao e explorável nela; nas outras duas nao ha checagem alguma.)

Corpo de gerar_alertas_vencimento: SECURITY DEFINER, sem qualquer leitura de auth.uid()/jwt(), faz
  INSERT INTO public.alertas (user_id, tipo,…
```

- **Causa raiz**: Dois REVOKE foram escritos e versionados, mas o privilegio continua em producao. Para confirmar_envio_cobranca a cadeia e visivel: DROP em 20260619145925:8, stub em 20260619150007:52, REVOKE em 20260711183407:8 e recriacao em 20260825110000:896 — ou a migration de reconciliacao reaplicou o grant largo, ou o REVOKE nunca chegou a rodar no banco canonico. Em ambos os casos o repo afirma uma restricao que o banco nao tem, e as migrations de reconciliacao desfazem silenciosamente correcoes de seguranca anteriores. gerar_alertas_vencimento ainda esta com EXECUTE para PUBLIC, o que inclui anon (chave publishable, sem login).
- **Impacto no negócio**: Cobranca: qualquer usuario logado pode marcar como "enviada" uma cobranca de QUALQUER empresa e gravar um historico de envio falso — o registro de que o cliente foi cobrado deixa de ser confiavel, e a cobranca real nunca sai. Alertas: qualquer pessoa na internet, sem login, pode disparar a geracao de alertas de vencimento de todas as empresas e, pelo numero retornado, inferir quantos titulos estao vencendo no grupo inteiro.
- **O que a verificação adversarial achou**: Sustenta-se, e e pior do que o auditor provou. (1) Trechos conferidos verbatim: supabase/migrations/20260826050000_revoke_execute_authenticated_e09.sql:70 = 'REVOKE EXECUTE ON FUNCTION public.gerar_alertas_vencimento() FROM authenticated;'; 20260728165121_a4f0f57d-5eea-4460-b758-ed38ab8f6331.sql:65-66 = REVOKE ... FROM PUBLIC, anon, authenticated + GRANT ... TO service_role; 20260711183407_ca80e6c9-fa13-4bce-beca-8d5f2178ae1d.sql:8 e :13 exatamente como citados. (2) ACL real em producao (SELECT em pg_proc, EXECUTADO): confirmar_envio_cobranca(uuid,text,text,boolean,text) -> acl {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}, auth_exec=true, anon_exec=false; gerar_alertas_vencimento() -> acl {=X/postgres,postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}, auth_exec=true, anon_exec=true (o '=X' e PUBLIC, logo anon com chave publishable). Ambas prosecdef=true. (3) Tentei derrubar por quatro caminhos e nenhum fecha o furo: NAO existe guard interno — li pg_get_functiondef das duas e nenhuma tem has_role, empresa_acessivel ou auth.uid(); confirmar_envio_cobranca faz UPDATE em fila_cobrancas WHERE id = p_fila_id sem qualquer filtro de empresa, e gerar_alertas_vencimento faz INSERT em alertas para user_id de TODAS as empresas via JOIN user_empresas. NAO existe FORCE RLS que salvasse: alertas, fila_cobrancas e historico_cobranca tem relforcerowsecurity=false e relowner=postgres, ou seja o SECURITY DEFINER ignora as 621 policies por completo. NAO existe policy RESTRICTIVE relevante, porque RLS nao e nem avaliada nesse caminho. NAO existe…
- **Correção na evidência original**: As linhas e trechos citados estao todos corretos — nada a corrigir na evidencia. O que esta errado e a causa_raiz: o auditor ofereceu duas hipoteses ('ou a migration de reconciliacao reaplicou o grant largo, ou o REVOKE nunca chegou a rodar no banco canonico') e NENHUMA das duas se sustenta. (a) 'O REVOKE nunca rodou' e falso: SELECT version FROM supabase_migrations.schema_migrations retornou as seis versoes 20260619150007, 20260711145322, 20260711183407, 20260728165121, 20260825110000 e 20260826050000 — todas registradas como aplicadas. (b) 'A reconciliacao reaplicou o grant largo' e falso: grep -c 'GRANT EXECUTE' em supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql retorna 0, e a linha 896 e um CREATE OR REPLACE, que no Postgres PRESERVA a ACL existente em vez de resetar. Confirmei tambem que os unicos GRANT nominais as duas funcoes em todo o historico sao…
- **Caminho de correção**: 1) Reaplicar os dois REVOKE e CONFERIR com SELECT proacl FROM pg_proc depois de aplicar — a licao deste achado e que o REVOKE sem verificacao nao prova nada (AGENTS.md 2.3: branch/commit/PR nao provam, leia o estado real). 2) Em gerar_alertas_vencimento, revogar tambem de PUBLIC, nao so de authenticated: `REVOKE EXECUTE ... FROM PUBLIC` — revogar so de authenticated deixa o grant `=X` intacto e anon continua chamando. 3) Adicionar no corpo das duas a checagem que falta, para blindar qualquer caminho futuro: em confirmar_envio_cobranca exigir empresa_acessivel() sobre a empresa_id da fila, no padrao ja usado em supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql:42. 4) Estender scripts/security/test-canonical-db-gates.mjs para comparar, no banco real, a lista de REVOKE declarada nas migrations contra pg_proc.proacl — foi assim que esta deriva apareceu. ATALHO TENTADOR A EVITAR: confiar que a migration de REVOKE ja resolveu porque esta no main.
- **Etapas estimadas**: 4

### ACH-RLS-04 · 16 RPCs SECURITY DEFINER com EXECUTE para authenticated e nenhuma checagem de quem chama

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260518153054_4ca5dab9-c6b0-451e-994c-78cde2596fb2.sql:111`
- **Outros locais da mesma causa** (12): `supabase/migrations/20260518153054_4ca5dab9-c6b0-451e-994c-78cde2596fb2.sql:111 (GRANT…` · `supabase/migrations/20260518153054_4ca5dab9-c6b0-451e-994c-78cde2596fb2.sql:109 (GRANT…` · `producao: increment_failed_attempts(_email text)` · `producao: log_sso_onboarding_event(_email, _event_type, _provider_id, _context, _success,…` · `producao: cnpja_check_rate_limit(_user_id uuid, _max int, _window_minutes int)` · `producao: claim_silenciamentos_digest(p_horas int, p_min_intervalo_horas int)` · `producao: close_stale_integrity_alerts(p_hour timestamptz, p_domains text[], p_grace…` · `producao: escalate_stale_integrity_alerts(p_age interval)` · `producao: get_retencao_politicas_status()` · `producao: check_login_lockout(p_email), check_login_lockout_v2(p_email, p_ip_address),…` _(+2 outros)_
- **Evidência no código**:

```
-- Granting permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
```

- **Saída observada**:

```
Contagem em producao:
 total_secdef=170 | exec_authenticated=67 | exec_anon=9 | sem_checagem=22

Filtrando so o que e chamavel como RPC (excluindo RETURNS trigger, que o PostgREST nao expoe) e cujo corpo nao menciona has_role/has_any_role/is_admin/empresa_acessivel/empresa_membro_ativo/auth.uid/auth.email/auth.jwt/auth.role/jwt()/current_setting/'permission denied'/42501 -> 16 funcoes:
 gerar_alertas_vencimento() [anon=true], is_user_locked(_email) [anon=true], resolve_sso_providers_for_domain(p_domain) [anon=true],
 check_login_lockout(p_email), check_login_lockout_v2(p_email,p_ip_address), claim_silenciamentos_digest(p_horas,p_min_intervalo_horas),
 close_stale_integrity_alerts(p_hour,p_domains,p_grace), cnpja_check_rate_limit(_user_id,_max,_window_minutes),
 confirmar_envio_cobranca(p_fila_id,...), escalate_stale_integrity_alerts(p_age), fe_error_signature(p_message,p_component),
…
```

- **Causa raiz**: Um GRANT em bloco no inicio do projeto (`GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO authenticated`) abriu de uma vez todas as funcoes entao existentes, e as funcoes criadas depois herdaram privilegio padrao. Nenhuma das 16 le a identidade do chamador, e por serem SECURITY DEFINER rodam com o dono do objeto, ignorando RLS. Duas tem efeito de escrita relevante: increment_failed_attempts grava na tabela de tentativas de login de um e-mail arbitrario, e log_sso_onboarding_event grava na trilha de auditoria de SSO com e-mail e resultado informados pelo chamador. cnpja_check_rate_limit recebe _user_id como parametro em vez de usar auth.uid(), entao consome a cota de outro usuario.
- **Impacto no negócio**: Um usuario logado qualquer pode bloquear a conta de outra pessoa (inclusive de um administrador) por tentativas de login, simplesmente chamando a funcao com o e-mail dela ate estourar o limite; pode gravar registros falsos na trilha de auditoria de login unico; e pode consumir a cota de consulta de CNPJ de um colega. Tambem fica legivel, para qualquer logado, se um dado e-mail existe e esta bloqueado — insumo para ataque dirigido.
- **O que a verificação adversarial achou**: O trecho citado existe (migration 20260518153054, linhas 108-111, 113 linhas no total; migration registrada em producao: SELECT em supabase_migrations.schema_migrations retornou version '20260518153054'). E o furo se sustenta no banco que roda hoje — eu provei por ACL, nao por leitura de SQL:

1) EXECUTE real para authenticated nas 16: SELECT em pg_proc com proacl e has_function_privilege devolveu 16 linhas SECURITY DEFINER, todas com auth_exec=true e proacl explicito `authenticated=X/postgres` (ex.: increment_failed_attempts(_email text) = {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}).

2) Nenhum REVOKE fecha o furo: a migration propria de cnpja_check_rate_limit (supabase/migrations/20261117195500_restaura_cnpja_rate_limit.sql:87-88) faz `REVOKE ALL ... FROM PUBLIC` e concede so a service_role, e mesmo assim o ACL de producao dessa funcao tem authenticated=X. claim_silenciamentos_digest tem `REVOKE ALL ... FROM PUBLIC, anon, authenticated` em 20260728183516:74 e tambem esta com authenticated=X em producao. Ou seja, os REVOKEs existem no repo e nao valem no banco.

3) Policy restritiva/RLS nao e defesa aqui: as 16 sao prosecdef=true, rodam como dono do objeto e ignoram RLS por definicao; nao existe AS RESTRICTIVE que alcance chamada de funcao. Verifiquei tambem que nao ha guard dentro do corpo: SELECT com `prosrc ~* 'auth\.uid|auth\.jwt|has_role|empresa_acessivel|current_setting|is_admin'` deu tem_check_chamador=false nas 16 (0/16).

4) Impacto confirmado lendo os corpos em producao (pg_get_functiondef): increment_failed_attempts(_email) faz…
- **Correção na evidência original**: A causa raiz atribuida a linha 111 esta errada tecnicamente. `GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO authenticated` (20260518153054:111) so afeta funcoes existentes naquele instante — e esse arquivo cria pouquissimos objetos (113 linhas, comentario final 'Skipping the rest of the 200 migrations'). As 16 funcoes foram criadas depois (cnpja_check_rate_limit em 2026-11-17) e recebem EXECUTE por DEFAULT PRIVILEGES, nao por aquele GRANT. Prova: SELECT em pg_default_acl para nspname='public', defaclobjtype='f' retorna `{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}` (grantor postgres) e `{postgres=X,anon=X,authenticated=X,service_role=X}` (grantor supabase_admin). A migration de hardening supabase/migrations/20260825090000_hardening_seguranca_destino.sql:29-30 revogou EXECUTE de PUBLIC e anon (`ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON…
- **Caminho de correção**: 1) Separar as 16 em tres grupos e tratar cada um: (a) funcoes de manutencao/cron (gerar_alertas_vencimento, claim_silenciamentos_digest, close_stale_integrity_alerts, escalate_stale_integrity_alerts, get_retencao_politicas_status) -> REVOKE EXECUTE de authenticated e PUBLIC, deixando so service_role, no padrao de supabase/migrations/20260826050000_revoke_execute_authenticated_e09.sql; (b) funcoes de identidade (increment_failed_attempts, log_sso_onboarding_event, cnpja_check_rate_limit) -> acrescentar no corpo a mesma checagem que reset_failed_attempts ja usa (comparar com auth.email(), ou trocar o parametro _user_id por auth.uid()); (c) funcoes legitimamente pre-login (is_user_locked, check_login_lockout*, resolve_sso_providers_for_domain, get_lockout_details) -> manter acessiveis, mas decidir com o dono se o retorno deve ser uniforme para e-mail inexistente, para nao servir de enumeracao. 2) Confirmar cada REVOKE lendo pg_proc.proacl depois de aplicar. 3) Gate no CI que falhe para funcao SECURITY DEFINER nova com EXECUTE para authenticated/anon e sem referencia a auth.uid()/auth.email()/has_role no corpo. ATALHO TENTADOR A EVITAR: revogar as 16 em bloco — pelo menos 4 sao chamadas na tela de login, antes de existir sessao, e revogar quebraria o login.
- **Etapas estimadas**: 3

### ACH-RLS-05 · fornecedores: 4 policies owner-only ignoram empresa_id, colega da mesma empresa nao ve o fornecedor

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20261116200000_fornecedores_empresa_id_reconcilia.sql:25`
- **Outros locais da mesma causa** (5): `supabase/migrations/20261116200000_fornecedores_empresa_id_reconcilia.sql:25 (decide nao…` · `supabase/migrations/20261116200000_fornecedores_empresa_id_reconcilia.sql:31 (ADD COLUMN…` · `supabase/migrations/20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:127 (policy por…` · `producao: fornecedores_owner_select / _insert / _update / _delete` · `docs/qa/03-ACHADOS.md:44 (achado ACH-DB-03 ja registrado e ainda aberto)`
- **Evidência no código**:

```
-- NENHUMA policy e criada ou alterada aqui: a policy por tenant
-- ("Operacional+ podem ver fornecedores" com empresa_acessivel(empresa_id),
-- 20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:127) tambem nao existe
-- em producao, e criar passaria a mostrar fornecedor de colega — mudanca de
-- quem ve o que, decisao do dono, fora do escopo deste conserto.
```

- **Saída observada**:

```
SELECT policyname, cmd, qual FROM pg_policies WHERE tablename='fornecedores' ->
 fornecedores_owner_select  SELECT  ((SELECT uid()) = user_id)
 fornecedores_owner_insert  INSERT  WITH CHECK ((SELECT uid()) = user_id)
 fornecedores_owner_update  UPDATE  ((SELECT uid()) = user_id)
 fornecedores_owner_delete  DELETE  ((SELECT uid()) = user_id)
(nenhuma menciona empresa_id)

SELECT count(*), count(*) FILTER (WHERE empresa_id IS NULL), count(DISTINCT user_id) FROM fornecedores -> total=5, sem_empresa=5, usuarios=1
SELECT count(*) FILTER (WHERE ativo), count(DISTINCT empresa_id), count(DISTINCT user_id) FROM user_empresas -> 3 membros ativos, 1 empresa, 3 usuarios

Verificacao cruzada do levantamento recebido: das tabelas com coluna empresa_id, 17 nao tem NENHUMA policy que mencione empresa; fornecedores e a unica delas que e cadastro financeiro de uso diario (as outras sao admin-only,…
```

- **Causa raiz**: A coluna empresa_id foi adicionada em 16/11 para destravar o fluxo de NF-e, e a migration registra explicitamente que nao mexeu nas policies porque mudar quem ve o que e decisao do dono. O efeito e que fornecedores continua isolado por USUARIO e nao por empresa: os 3 membros ativos da empresa veem conjuntos disjuntos de fornecedores, e as 5 linhas existentes pertencem a um unico usuario.
- **Impacto no negócio**: Cadastro de fornecedores: cada pessoa da empresa so enxerga os fornecedores que ela mesma cadastrou. Na pratica o cadastro e duplicado por pessoa e nenhum relatorio de fornecedor fecha. E uma decisao de negocio pendente desde 16/11, nao um descuido.
- **O que a verificação adversarial achou**: Sustenta-se. (1) Evidencia no arquivo conferida: supabase/migrations/20261116200000_fornecedores_empresa_id_reconcilia.sql:25 contem exatamente "-- NENHUMA policy e criada ou alterada aqui: a policy por tenant" (grep -n), e :32 tem o ADD COLUMN IF NOT EXISTS empresa_id (o auditor disse :31, off-by-one). A policy por tenant citada existe mesmo em 20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:127-129 ("Operacional+ podem ver fornecedores" ... AND empresa_acessivel(empresa_id)) e nao esta em producao. docs/qa/03-ACHADOS.md:44 e de fato o cabecalho do ACH-DB-03. (2) Apliquei a lente: SELECT em pg_policies para fornecedores retorna 4 linhas, TODAS permissive=PERMISSIVE, roles={authenticated}, e as 4 com predicado unico (( SELECT uid() AS uid) = user_id). Nao existe NENHUMA policy AS RESTRICTIVE, nem policy de admin, nem override por papel — como permissivas sao OR'd, a uniao e exatamente "minhas proprias linhas". (3) Os GRANTs nao fecham o furo: information_schema.role_table_grants mostra SELECT/INSERT/UPDATE/DELETE concedidos a authenticated (nenhum REVOKE), logo a RLS e a unica barreira e ela isola por usuario. (4) Nao ha guard acima que torne o achado inocuo nem caminho de service_role: o front le a tabela pelo cliente authenticated em src/hooks/financial/useClientesFornecedores.ts:27, src/pages/Fornecedores.tsx:160, src/components/fornecedores/FornecedorForm.tsx:147 e src/components/compras/PedidoCompraForm.tsx:68 — RLS aplicada. (5) Dado real medido: total=5 fornecedores, count(DISTINCT user_id)=1, com empresa_id NOT NULL=0, membros ativos em user_empresas=3,…
- **Correção na evidência original**: O ADD COLUMN esta em supabase/migrations/20261116200000_fornecedores_empresa_id_reconcilia.sql:32, nao :31. O resto dos ponteiros confere.
- **Caminho de correção**: 1) Decisao do dono primeiro (AGENTS.md 2: trade-off real de negocio): fornecedor e da empresa ou da pessoa? 2) Se for da empresa — que e o que a coluna empresa_id e o INSERT de nfe_create_conta_pagar_from_nfe ja assumem — criar as 4 policies por tenant no padrao ja escrito em supabase/migrations/20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql:127, fazer um UPDATE unico preenchendo empresa_id das 5 linhas orfas (so ha 1 empresa, entao nao ha ambiguidade) e so entao tornar a coluna NOT NULL. 3) Deixar a PR aberta para o dono: muda quem ve o que (AGENTS.md 6.6). ATALHO TENTADOR A EVITAR: criar a policy por tenant mantendo as 4 owner-only — somadas com OR, o resultado seria ver por empresa E por dono, que e o que se quer, mas o DELETE continuaria liberado por user_id para linhas de empresa_id NULL; remover as owner-only no mesmo passo.
- **Etapas estimadas**: 3

### ACH-RLS-06 · Quatro dialetos de checagem de empresa, com duas funcoes de corpo identico

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:5533`
- **Outros locais da mesma causa** (6): `producao: empresa_acessivel(_empresa_id uuid) — 186 policies` · `producao: empresa_membro_ativo(_empresa_id uuid) — 23 policies (corpo identico ao de…` · `producao: subconsulta inline `empresa_id IN (SELECT empresa_id FROM user_empresas WHERE…` · `producao: `empresa_id IN (SELECT profiles.empresa_id FROM profiles WHERE profiles.id =…` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:5528 (dialeto…` · `docs/qa/03-ACHADOS.md:17 (ACH-DB-01; este achado corrige o enquadramento dele com medicao)`
- **Evidência no código**:

```
CREATE OR REPLACE FUNCTION public.empresa_membro_ativo(_empresa_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$ SELECT _empresa_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.user_empresas ue
  WHERE ue.empresa_id = _empresa_id AND ue.user_id = (SELECT auth.uid()) AND ue.ativo = true); $function$
```

- **Saída observada**:

```
SELECT contagens sobre as 621 policies de public ->
 usa_empresa_acessivel=186 | usa_empresa_membro_ativo=23 | usa_user_empresas_inline=98 | usa_profiles_empresa=3 | total_policies=621

CORRECAO ao levantamento recebido: a afirmacao "58 tabelas tem empresa_id mas NENHUMA policy que mencione empresa_acessivel()" nao se sustenta no banco — empresa_acessivel e o dialeto DOMINANTE, em 186 policies. O problema real nao e ausencia, e multiplicidade: 4 formas conviventes.

SELECT pg_get_functiondef para as duas funcoes -> corpos byte-a-byte equivalentes (mesma consulta a user_empresas com ativo=true e auth.uid()), mesma volatilidade STABLE, mesmo SECURITY DEFINER, mesmo SET search_path TO 'public'. Nao ha diferenca semantica: sao duas implementacoes do mesmo conceito.
AGENTS.md secao 4 manda usar empresa_acessivel(empresa_id); 121 das 310 checagens de tenant (23 + 98) usam outra coisa.
```

- **Causa raiz**: O conceito "o usuario pertence a esta empresa" foi implementado quatro vezes: duas funcoes com corpo identico e dois padroes inline. As variantes inline repetem a consulta dentro do texto de 101 policies, entao qualquer mudanca na regra de pertencimento (ex.: passar a exigir tambem que a empresa esteja ativa) precisa ser aplicada em 101 lugares, e a variante por profiles.empresa_id le uma coluna diferente de user_empresas, podendo divergir dela.
- **Impacto no negócio**: Toda vez que a regra de "quem pertence a qual empresa" mudar, a mudanca precisa ser repetida em mais de cem lugares e vai ficar pela metade em alguns — que e exatamente como nascem os furos de isolamento dos outros achados deste relatorio. Nao e um vazamento hoje, e o motivo de os vazamentos voltarem.
- **O que a verificação adversarial achou**: Sustenta-se, com um numero e um ponteiro corrigidos. (1) Corpo identico confirmado por pg_get_functiondef: empresa_acessivel(_empresa_id uuid) e empresa_membro_ativo(_empresa_id uuid) sao ambas LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' e tem o mesmo predicado (_empresa_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.user_empresas ue WHERE ue.empresa_id=_empresa_id AND ue.user_id=(SELECT auth.uid()) AND ue.ativo=true)) — diferem so em whitespace/CRLF. (2) Contagem que rodei em pg_policies: empresa_acessivel em 186 policies, empresa_membro_ativo em 23, subconsulta inline 'FROM user_empresas' em 97 (o auditor disse 98), 'FROM profiles ... empresa_id' em 3. (3) O dialeto inline em clientes_grupo_select confere no arquivo: supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:5527-5529 traz CREATE POLICY clientes_grupo_select ... USING (((empresa_id IS NOT NULL) AND (empresa_id IN (SELECT user_empresas.empresa_id FROM public.user_empresas WHERE ...ativo = true)))). (4) Nao refutei porque achei prova nova de divergencia REAL, nao so duplicacao estetica: SELECT p.id, p.empresa_id, user_empresas do mesmo usuario retorna o usuario 6c0e6109-fd85-42a9-bdef-d3ae303b0be5 com profiles.empresa_id = NULL enquanto user_empresas o traz como membro ATIVO de 610db558-22b8-45e9-821f-f203cca01c3a. Logo as 3 policies do dialeto profiles.empresa_id (notas_fiscais_ocr_select_own, relatorios_tributarios_agendados_select_own e a 3a) NEGAM hoje um usuario que os outros 306 predicados ACEITAM — divergencia ja materializada em dados, nao hipotetica.
- **Correção na evidência original**: A definicao de empresa_membro_ativo NAO esta em 20260825110000_reconciliar_schema_v3_completo.sql:5533 (essa linha e CREATE POLICY clientes_grupo_update). Esta em 20260825110000_reconciliar_schema_v3_completo.sql:1171, e tambem em 20260728184002_34b30794-9e27-4c8d-a6c8-d53309156a17.sql:23 (com REVOKE/GRANT nas linhas 40-41) e 20260825100000_reconciliar_schema_completo.sql:5268. O dialeto inline de clientes_grupo_select comeca em :5527 (o :5528 citado e a linha 'FROM public.user_empresas' do mesmo statement). Contagem inline correta: 97 policies, nao 98 (total 186+23+97+3 = 309).
- **Caminho de correção**: 1) Eleger empresa_acessivel() como unica fonte (e o que AGENTS.md secao 4 ja manda e o que 186 policies ja usam) e transformar empresa_membro_ativo em um wrapper de uma linha que a chama, em vez de duplicar o corpo — resolve as 23 sem reescrever policy nenhuma. 2) Migrar as 98 policies inline e as 3 de profiles.empresa_id para a funcao, em lotes por modulo, nao de uma vez. 3) Gate em scripts/security/test-canonical-db-gates.mjs que recuse policy nova com subconsulta a user_empresas ou profiles.empresa_id no texto. ATALHO TENTADOR A EVITAR: apagar empresa_membro_ativo — 23 policies a referenciam e o DROP falharia ou, com CASCADE, derrubaria as policies, abrindo as tabelas.
- **Etapas estimadas**: 3

### ACH-RLS-07 · Policy admins_all_incentivos_fiscais e morta: compara uid() com empresa_id e testa papel 'anon' numa policy TO authenticated

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260825230000_initplan_rls_e67.sql:477`
- **Evidência no código**:

```
CREATE POLICY admins_all_incentivos_fiscais ON public.incentivos_fiscais AS PERMISSIVE FOR ALL TO authenticated USING ((((auth.jwt() ->> 'role'::text) = 'service_role'::text) OR ((auth.jwt() ->> 'role'::text) = 'anon'::text) OR (((auth.jwt() ->> 'role'::text) = 'authenticated'::text) AND (((SELECT auth.uid()))::text = (empresa_id)::text))));
```

- **Saída observada**:

```
SELECT tablename, policyname, cmd, roles, qual FROM pg_policies WHERE qual||with_check ILIKE '%''anon''%' -> 1 linha, incentivos_fiscais / admins_all_incentivos_fiscais / ALL / {authenticated}.

Tres defeitos somados, todos verificaveis na propria expressao:
 1. roles = {authenticated}: a policy so e avaliada para o papel authenticated, cujo JWT nunca traz role='service_role' nem role='anon'. Os dois primeiros ramos sao inalcancaveis.
 2. O terceiro ramo compara uid()::text com empresa_id::text — o id do USUARIO com o id da EMPRESA. Sao chaves de tabelas diferentes; nunca coincidem.
 => a policy inteira avalia false sempre, apesar do nome "admins_all".

Confirmado que o ramo 'anon' nao e explorável por outro caminho:
 SELECT relname FROM pg_class WHERE relkind='r' AND has_table_privilege('anon', oid, 'SELECT') -> 0 linhas (nenhuma tabela com SELECT para anon)
 grants de escrita para…
```

- **Causa raiz**: Policy copiada de um template de outro projeto (o padrao `jwt()->>'role'` com ramos para service_role/anon e tipico de schemas sem RLS por tenant) e colada com o nome da coluna trocado. Nao concede nada, mas o nome sugere o contrario, e a leitura rapida da tabela passa a impressao de que existe uma policy de administrador — enquanto o acesso real de escrita vem de incentivos_fiscais_acesso[ALL], tratada no primeiro achado.
- **Impacto no negócio**: Nenhum acesso indevido por si so. O risco e de leitura errada: quem auditar incentivos_fiscais ve uma policy chamada "admins_all" e supoe que ha controle de administrador onde nao ha. O ramo 'anon' escrito a mao tambem e um modelo perigoso de ser copiado para a proxima tabela.
- **O que a verificação adversarial achou**: Sustenta-se integralmente. (1) Evidencia no arquivo confirmada caractere a caractere: supabase/migrations/20260825230000_initplan_rls_e67.sql:477 contem 'DROP POLICY IF EXISTS admins_all_incentivos_fiscais ON public.incentivos_fiscais; CREATE POLICY admins_all_incentivos_fiscais ON public.incentivos_fiscais AS PERMISSIVE FOR ALL TO authenticated USING ((((auth.jwt() ->> 'role') = 'service_role') OR ((auth.jwt() ->> 'role') = 'anon') OR (((auth.jwt() ->> 'role') = 'authenticated') AND (((SELECT auth.uid()))::text = (empresa_id)::text))))'. (2) Esta viva em producao com o mesmo corpo: pg_policies para incentivos_fiscais retorna 6 policies e admins_all_incentivos_fiscais aparece com cmd=ALL, permissive=PERMISSIVE, roles={authenticated} e qual identica. (3) Morta confirmada pela logica da lente: a policy e TO authenticated, entao nunca e avaliada para service_role (que alem disso faz bypass de RLS) nem para anon; para uma requisicao authenticated o claim role vale 'authenticated', sobrando so o 3o ramo, que compara uid()::text com empresa_id::text — nunca verdadeiro, ja que empresa_id referencia empresas(id) e nao auth.users(id). Nao concede nada. (4) Nao ha RESTRICTIVE nem revoke envolvido: todas as 6 policies da tabela sao PERMISSIVE e o acesso efetivo de escrita vem de incentivos_fiscais_acesso (cmd=ALL, USING empresa_acessivel(empresa_id)), exatamente como o achado diz. Severidade Baixa esta correta: e lixo enganoso, nao concessao indevida.
- **Caminho de correção**: 1) Remover a policy (DROP POLICY admins_all_incentivos_fiscais ON public.incentivos_fiscais) na mesma migration que corrigir incentivos_fiscais_acesso no primeiro achado — sao a mesma tabela, um unico passo. 2) Conferir, na mesma migration 20260825230000_initplan_rls_e67.sql, se outras policies reescritas por ela herdaram o mesmo template (grep por `jwt() ->> 'role'`); a consulta ja feita mostra que esta e a unica com ramo 'anon', mas vale conferir as comparacoes uid() vs *_id. ATALHO TENTADOR A EVITAR: "consertar" a comparacao trocando uid()=empresa_id por empresa_acessivel(empresa_id) — isso transformaria uma policy morta numa policy FOR ALL ampla, agravando exatamente o problema do primeiro achado.
- **Etapas estimadas**: 2


---

## Banco de dados — integridade, schema e performance

10 achados confirmados · 1 refutados pela verificação adversarial.

### ACH-INT-01 · PIX duplicado: asaas_transfers.idempotency_key sem UNIQUE nem NOT NULL em produção, embora o schema declare os dois

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260508181512_4b79f7b1-c790-4c0e-b93a-106129f2702d.sql:10`
- **Outros locais da mesma causa** (3): `supabase/functions/asaas-proxy/index.ts:726` · `supabase/functions/asaas-proxy/index.ts:731` · `supabase/functions/asaas-proxy/index.ts:739`
- **Evidência no código**:

```
idempotency_key TEXT UNIQUE NOT NULL,
-- asaas-proxy/index.ts:731-740
        const { data: existing } = await supabase
          .from('asaas_transfers').select('*')
          .eq('idempotency_key', data.idempotency_key)
```

- **Saída observada**:

```
SELECT ic.relname, pg_get_indexdef(...), indisunique FROM pg_index ... WHERE c.relname='asaas_transfers'
  asaas_transfers_asaas_id_key | CREATE UNIQUE INDEX ... (asaas_id)        | true
  asaas_transfers_pkey         | CREATE UNIQUE INDEX ... (id)              | true
  idx_asaas_transfers_empresa_id | CREATE INDEX ... (empresa_id)           | false
-- nenhum índice sobre idempotency_key
SELECT attnotnull FROM pg_attribute WHERE attrelid='public.asaas_transfers'::regclass AND attname='idempotency_key' -> false
```

- **Causa raiz**: A migration que cria asaas_transfers declara 'idempotency_key TEXT UNIQUE NOT NULL', mas o banco não tem nem a constraint UNIQUE nem o NOT NULL (mesma classe de drift do achado 2: a migration consta em schema_migrations sem ter surtido esse efeito). A única barreira contra transferência repetida passa a ser o SELECT ... maybeSingle() que a Edge Function faz antes do INSERT — padrão read-then-write, sem janela atômica: duas requisições concorrentes com o mesmo idempotency_key leem vazio, as duas seguem para a API do Asaas e as duas transferem.
- **Impacto no negócio**: Dinheiro sai duas vezes da conta da empresa no mesmo pedido de PIX (duplo clique, retry de rede, reprocessamento de fila). A chave que existe justamente para impedir isso não é cobrada pelo banco, e o valor duplicado só aparece na conciliação depois de já ter saído.
- **O que a verificação adversarial achou**: O drift é real e eu o confirmei rodando SELECT no banco de produção (bwwbeyolnnzppeuhgkcd). pg_attribute: idempotency_key tem attnotnull=false. pg_constraint em public.asaas_transfers devolve apenas 3 constraints — asaas_transfers_pkey (PRIMARY KEY id), asaas_transfers_asaas_id_key (UNIQUE asaas_id) e asaas_transfers_user_id_fkey — nenhuma UNIQUE em idempotency_key. pg_indexes devolve só 3 índices (asaas_transfers_pkey, asaas_transfers_asaas_id_key, idx_asaas_transfers_empresa_id): o índice não existe com outro nome nem como parte de composto; nem o idx_asaas_transfers_idempotency da própria migration (linha 34) existe. Único trigger em pg_trigger é set_updated_at_750f942dec954ad99332 (update_updated_at_column) — não há guard de idempotência no banco.

A linha citada existe: supabase/migrations/20260508181512_...:10 = "    idempotency_key TEXT UNIQUE NOT NULL,". Achei a causa do drift, que o auditor não nomeou: a migration usa CREATE TABLE IF NOT EXISTS (linha 1) e supabase/migrations/20260518165422_5d19ef90-...:70-79 cria a MESMA tabela, também com IF NOT EXISTS, com "status text DEFAULT 'PENDING', idempotency_key text," e "metadata jsonb". O schema vivo é exatamente o da 20260518 (tem metadata, não tem comprovante_url nem last_error), e as duas versões constam em supabase_migrations.schema_migrations — ou seja, a 20260508 foi registrada mas seu CREATE TABLE foi no-op. Não é "migration que não surtiu efeito" por acaso: são duas definições divergentes da mesma tabela.

O caminho read-then-write também se sustenta e é pior do que o descrito:…
- **Correção na evidência original**: A evidência do banco (ausência de UNIQUE/NOT NULL) está correta e eu a reproduzi. Duas correções no resto: (1) a causa do drift não é "migration em schema_migrations sem ter surtido efeito" genérica — é CREATE TABLE IF NOT EXISTS duplicado, com supabase/migrations/20260518165422_5d19ef90-1069-47a2-9850-897c841223f5.sql:70-79 definindo a mesma tabela com "idempotency_key text" (nullable, sem UNIQUE); o schema vivo é o dessa segunda definição. (2) O trecho transcrito do Edge Function omite o segundo filtro: o SELECT real em supabase/functions/asaas-proxy/index.ts:731-736 é `.eq('idempotency_key', data.idempotency_key).eq('empresa_id', data.empresa_id).maybeSingle()`. Faltou também a evidência que mais importa para o risco: src/components/asaas/TransferenciaPixDialog.tsx:80 — `const idempotencyKey = \`pix_${Date.now()}_${chavePix}_${valor}\`;` — chave nunca repetida, o que torna o dedupe…
- **Caminho de correção**: 1) Medir duplicatas existentes: SELECT idempotency_key, count(*) FROM asaas_transfers GROUP BY 1 HAVING count(*)>1 (tabela tem 0 linhas hoje, então deve voltar vazio). 2) Migration seguindo AGENTS §4 (DDL por supabase_db_query + arquivo em supabase/migrations/ com timestamp estritamente crescente, conferido por SELECT max(version)): CREATE UNIQUE INDEX idx_asaas_transfers_idempotency ON public.asaas_transfers (empresa_id, idempotency_key) — a chave começa em empresa_id e leva NULLS NOT DISTINCT, exatamente o critério já documentado em 20261117232000_indices_anti_duplicata_contas.sql, que é o arquivo de referência para este tipo de índice; sem CONCURRENTLY (falha no gateway transacional). 3) Só depois do índice, trocar o read-then-write por INSERT ... ON CONFLICT DO NOTHING RETURNING * em asaas-proxy/index.ts:731 e tratar 0 linhas como 'já existe' (reservar a chave ANTES de chamar o Asaas). Atalho tentador a evitar: apenas repetir o SELECT ou envolver em transação no cliente — nada disso fecha a janela sem o índice único. Não aplicar NOT NULL na mesma PR: linhas legadas e outros escritores precisam ser medidos primeiro.
- **Etapas estimadas**: 2

### ACH-INT-02 · Migration 20260508200043 consta como aplicada mas nenhum dos seus 4 objetos existe em produção (coluna, índice único, função e trigger anti-duplicidade)

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:22`
- **Outros locais da mesma causa** (5): `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:14` · `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:23` · `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:24` · `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:29` · `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:81`
- **Evidência no código**:

```
IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='contas_pagar' AND column_name='idempotency_key') THEN
        ALTER TABLE public.contas_pagar ADD COLUMN idempotency_key TEXT;
        CREATE UNIQUE INDEX idx_contas_pagar_idempotency ON public.contas_pagar (idempotency_key) WHERE idempotency_key IS NOT NULL;
    END IF;
```

- **Saída observada**:

```
SELECT version FROM supabase_migrations.schema_migrations WHERE version IN ('20260508200043','20260508195923','20260518190420')
 -> 20260508195923, 20260508200043, 20260518190420  (todas registradas)

SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='contas_pagar' AND column_name IN ('idempotency_key','fornecedor_nome','is_frete')
 -> fornecedor_nome        (idempotency_key e is_frete NÃO existem)

SELECT proname FROM pg_proc ... WHERE proname IN ('validar_duplicidade_financeira','gerar_lancamento_contabil_automatico')
 -> gerar_lancamento_contabil_automatico | 0 triggers   (validar_duplicidade_financeira NÃO existe)

SELECT count(*) FROM pg_policies WHERE tablename='bloqueios_duplicidade' AND policyname='Empresas podem ver seus bloqueios' -> 0
SELECT count(*) FROM pg_trigger t JOIN pg_proc p ... WHERE p.proname LIKE '%duplicidade%' AND NOT…
```

- **Causa raiz**: A migration está em schema_migrations, mas nada do que ela declara chegou ao banco: contas_pagar.idempotency_key e is_frete não existem, idx_contas_pagar_idempotency não existe, a função validar_duplicidade_financeira() não existe, o trigger da linha 81 não existe e a policy da linha 14 não existe. O guarda 'IF NOT EXISTS (coluna)' seria verdadeiro (a coluna não existe), logo o ALTER teria rodado — o bloco nunca foi executado contra este projeto, e o registro da versão foi feito por fora (há migrations de 'versiona DDL já aplicado em produção' no diretório). Resultado: a tabela bloqueios_duplicidade existe com 6 linhas de seed, a tela src/pages/BloqueiosDuplicidade.tsx a lê, e nenhum escritor em src/ ou supabase/functions/ insere nela — o recurso está morto, sem nada no código que o indique.
- **Impacto no negócio**: O bloqueio automático de contas a pagar duplicadas não existe: a tela 'Bloqueios de duplicidade' mostra 6 registros antigos e nunca ganha outro, passando a impressão de que a trava está funcionando. Lançamento repetido do mesmo título entra no financeiro sem aviso, e a chave de idempotência que o sistema promete para contas a pagar não existe no banco.
- **O que a verificação adversarial achou**: O drift existe e eu mesmo o medi, mas a moldura do achado ("recurso morto, sem nada no código que o indique", fluxo anti-duplicidade desprotegido) é falsa.

1) Trecho confere. /home/user/Promo_Finance_V2/supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:22-24 é exatamente o DO block citado; :29 é CREATE OR REPLACE FUNCTION public.validar_duplicidade_financeira(); :79-81 é o CREATE TRIGGER trg_validar_duplicidade_pagar.

2) Ausência em produção confirmada (EXECUTADO, supabase_db_query no projeto bwwbeyolnnzppeuhgkcd): {"migration_registrada":1,"col_idempotency_key":0,"idx_by_name":0,"fn_validar":0,"trg_validar":0,"tbl_bloqueios":1,"rows_bloqueios":6,"policies_bloqueios":1}. A policy existente é "Empresa-based access" (cmd ALL, qual por user_empresas + admin), não a "Empresas podem ver seus bloqueios" do arquivo.

3) Tabela write-dead confirmada por caminho que o auditor não usou: SELECT proname FROM pg_proc WHERE prosrc ILIKE '%bloqueios_duplicidade%' no schema public retornou 0 linhas — nenhuma função do banco escreve nela. Em src/ e supabase/functions/ só há leitura (src/pages/bloqueios-duplicidade/useBloqueiosData.ts:10 e src/components/dashboard/DashboardExecutivo.tsx:66). As 6 linhas são seed sintético (created_at todos às 18:00 de jul/2026; motivos como "Fornecedor em lista restritiva interna (Compliance)").

4) O que o auditor deixou passar, e que derruba a severidade Crítica:
   a) A regra de negócio anti-duplicidade ESTÁ viva em produção, por outro nome: CREATE UNIQUE INDEX idx_contas_pagar_prevent_duplicates ON public.contas_pagar USING…
- **Correção na evidência original**: Três correções. (1) A policy não está na linha 14 (linha em branco) e sim em 20260508200043...sql:15-17 ("CREATE POLICY \"Empresas podem ver seus bloqueios\""). (2) contas_pagar.is_frete não é declarado neste arquivo: grep -n "is_frete" no arquivo não retorna nada — o auditor atribuiu ao arquivo um objeto que ele nunca cria; a lista correta é 4 objetos (coluna idempotency_key, idx_contas_pagar_idempotency, validar_duplicidade_financeira(), trg_validar_duplicidade_pagar) + a policy de :15-17. (3) O índice "faltante" não existe com outro nome para idempotency_key (a coluna não existe), mas a proteção que ele deveria apoiar existe como idx_contas_pagar_prevent_duplicates — evidência que o achado omite. A tabela em produção tem 20 colunas (valor_bloqueado, motivo, fornecedor_nome, cnpj_fornecedor, mes_vencimento, nivel_criticidade, status, ip_origem, agente, match_type...), ou seja, foi…
- **Caminho de correção**: 1) Decidir com o dono se o recurso volta ou sai (é a pergunta de negócio: hoje ele aparenta existir e não existe). 2) Se volta: uma migration por objeto, sem DO/IF aninhado — o arquivo de referência é supabase/migrations/20261117232000_indices_anti_duplicata_contas.sql, que mede o estado real antes, documenta a causa e cria o índice em DDL nua, e supabase/migrations/20261113181400_contas_pagar_status_constraint_unica.sql, que corrige constraint declarando o estado anterior; replicar esse formato (DDL direto, comentário com a medição, timestamp conferido por SELECT max(version)). A chave única deve começar em empresa_id (AGENTS §4), não ser global sobre idempotency_key como a linha 24 declara. 3) Se sai: remover a tela e a tabela em PR própria, com os 6 registros de seed preservados ou exportados. Atalho tentador a evitar: reexecutar o arquivo original como está — ele reinstala o mesmo DO/IF que escondeu a falha, declara índice único sem empresa_id e reintroduz um trigger BEFORE que, como 20261117232000 já documentou, aborta a limpeza de duplicatas.
- **Etapas estimadas**: 3

### ACH-INT-03 · Drift de índice no caminho financeiro: índices declarados e nunca dropados que não existem em produção — causa raiz são 407 blocos DO que engolem a falha de DDL

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:68`
- **Outros locais da mesma causa** (6): `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:78` · `supabase/migrations/20260508195923_a4a04123-2b62-4b91-bcb8-2ac636ee6ef1.sql:15` · `supabase/migrations/20260508200043_a00525d1-736f-4bbc-96fd-0d7171d610fe.sql:24` · `supabase/migrations/20251214170739_b7e0e8b0-39a4-42c5-844e-0a57a5e3916d.sql:594` · `supabase/migrations/20251214170739_b7e0e8b0-39a4-42c5-844e-0a57a5e3916d.sql:609` · `supabase/migrations/20261117204500_indices_financeiros_ausentes.sql:1`
- **Evidência no código**:

```
EXCEPTION WHEN undefined_table THEN NULL;
         WHEN undefined_function THEN NULL;
-- 20260508195923:15
        CREATE UNIQUE INDEX IF NOT EXISTS idx_contas_pagar_name_prevent_duplicates
        ON public.contas_pagar (fornecedor_nome, valor, data_vencimento, numero_documento)
```

- **Saída observada**:

```
grep -c 'EXCEPTION WHEN undefined_table THEN NULL' 20260825100000_reconciliar_schema_completo.sql -> 407

Nomes de índice declarados nas migrations: 724 | DROP INDEX declarados: 239 | índices reais em public: 768

Amostra de 16 nomes do caminho financeiro, existência no banco:
  idx_boletos_pendentes_venc                 false  (DROPADO depois - ok)
  idx_contas_receber_bitrix_deal             false  (DROPADO depois - ok)
  idx_contas_pagar_empresa                   false  NUNCA DROPADO
  idx_contas_pagar_frete                     false  NUNCA DROPADO
  idx_contas_pagar_idempotency               false  NUNCA DROPADO
  idx_contas_pagar_name_prevent_duplicates   false  NUNCA DROPADO
  idx_contas_receber_categoria               false  NUNCA DROPADO
  idx_contas_receber_empresa                 false  NUNCA DROPADO
  idx_notas_fiscais_ocr_criado_por           false  NUNCA DROPADO
 …
```

- **Causa raiz**: A migration de reconciliação envolve cada DDL em 'DO $VBLOCK$ ... EXCEPTION WHEN undefined_table THEN NULL; WHEN undefined_function THEN NULL' (407 ocorrências no arquivo), e outras migrations aninham CREATE INDEX dentro de 'IF NOT EXISTS (coluna)' ou 'IF EXISTS (coluna)'. Nos dois formatos a falha não derruba a migration: ela registra sucesso e o índice nunca existe. Por isso o déficit medido pelo próprio projeto em 17/11 (688 índices reais contra 1111 declarados, 430 ausentes em 160 tabelas) não apareceu como erro em nenhum deploy. A migration 20261117204500 recuperou 63 índices de 12 tabelas financeiras e deixou 28 de fora por dependerem de coluna inexistente — mas 8 nomes do caminho financeiro, nunca dropados em nenhuma migration, seguem ausentes, entre eles idx_contas_pagar_name_prevent_duplicates, que é a trava anti-duplicata de conta a pagar sem fornecedor cadastrado.
- **Impacto no negócio**: Duas consequências. (a) Travas de integridade que o repositório promete não existem no banco: duplicata de conta a pagar de fornecedor identificado só por nome passa sem erro (hoje latente — 0 das 20 linhas têm fornecedor_id NULL, mas o formulário permite). (b) Qualquer novo deploy continua podendo falhar em silêncio: o repositório deixa de ser descrição confiável do banco, então toda auditoria futura precisa reconferir objeto por objeto em vez de ler as migrations.
- **O que a verificação adversarial achou**: Tentei derrubar por quatro vias e o núcleo sobreviveu, mas com duas correções.

1) O índice citado está REALMENTE ausente em produção. `SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND tablename IN ('contas_pagar','contas_receber')` devolveu 46 linhas, 24 em contas_pagar, e `idx_contas_pagar_name_prevent_duplicates` não está entre elas. Também não existe com outro nome nem como parte de índice composto: o único UNIQUE anti-duplicata vivo é `CREATE UNIQUE INDEX idx_contas_pagar_prevent_duplicates ON public.contas_pagar USING btree (empresa_id, fornecedor_id, valor, data_vencimento, numero_documento) NULLS NOT DISTINCT WHERE (((status)::text <> 'cancelado'::text) AND (fornecedor_id IS NOT NULL) AND (numero_documento IS NOT NULL))` — o predicado exige `fornecedor_id IS NOT NULL`, exatamente o complemento do caso que o índice ausente cobria (`fornecedor_id IS NULL`). Nenhuma cobertura por sobreposição.

2) Nunca foi dropado: `grep -rn name_prevent_duplicates` em todo o repo retorna 1 linha só, supabase/migrations/20260508195923_a4a04123-2b62-4b91-bcb8-2ac636ee6ef1.sql:15. As duas migrations de recuperação de índice de 17/11 não o incluem: 20261117225000_indices_recuperados_da_445.sql:10-30 lista nominalmente o que ficou de fora e esse nome não aparece; 20261117232000_indices_anti_duplicata_contas.sql:138-152 recria só as duas variantes por fornecedor_id/cliente_id.

3) Procurei guard em camada acima e não existe. (a) Banco: `SELECT t.tgname,t.tgenabled,p.proname FROM pg_trigger t ... WHERE c.relname='contas_pagar' AND NOT t.tgisinternal`…
- **Correção na evidência original**: Duas correções.

(A) O campo "trecho" é uma citação costurada que não existe na linha citada. supabase/migrations/20260825100000_reconciliar_schema_completo.sql:68 é `CREATE INDEX IF NOT EXISTS idx_acessos_suspeitos_created ON public.acessos_suspeitos USING btree (created_at DESC);`, dentro de um `DO $$ BEGIN` aberto em :66, cujos handlers em :69-70 são `EXCEPTION WHEN undefined_table THEN NULL;` / `WHEN undefined_column THEN NULL;` — não `undefined_function`. A linha :78 é o mesmo handler `EXCEPTION WHEN undefined_table THEN NULL;` do bloco seguinte (:76-80), não um CREATE. O par com `WHEN undefined_function THEN NULL;` aparece primeiro em :102 (280 ocorrências no arquivo). O delimitador `$VBLOCK$` do trecho só começa em :10823 (48 ocorrências), não nas linhas 60-80. Contagens reais do arquivo: 764 blocos `DO $...`, 687 com `DO $$ BEGIN`, 407 com `EXCEPTION WHEN undefined_table` — o…
- **Caminho de correção**: 1) Fechar o vazamento antes de recuperar objeto: um gate no CI que compare os nomes declarados (724) com pg_index/pg_class e falhe na diferença, no mesmo lugar onde já existe gate de banco — scripts/security/test-canonical-db-gates.mjs é o arquivo de referência para gate de banco neste repo (AGENTS §4). 2) Recuperar os ausentes seguindo o formato de supabase/migrations/20261117204500_indices_financeiros_ausentes.sql (DDL nua, CREATE INDEX IF NOT EXISTS sem CONCURRENTLY, cabeçalho com a medição), uma PR por grupo; para idx_contas_pagar_name_prevent_duplicates usar a chave com empresa_id e NULLS NOT DISTINCT como 20261117232000 fez, e não a declaração original de 20260508195923:15, que não tem empresa_id. 3) Proibir DDL dentro de DO ... EXCEPTION THEN NULL em migration nova (a regra cabe no mesmo gate). Atalho tentador a evitar: rodar 'supabase db diff' ou um dump e commitar o resultado como migration de reconciliação — é exatamente o que gerou 20260825100000 com 407 blocos que engolem falha; e NÃO usar supabase_apply_migration (AGENTS §4 proíbe).
- **Etapas estimadas**: 3

### ACH-INT-04 · valor_pago/status de contas_pagar e contas_receber têm dois escritores com modelos incompatíveis; o trigger soma movimentações sem filtrar tipo e reescreve data_pagamento como CURRENT_DATE

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543`
- **Outros locais da mesma causa** (4): `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:549` · `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:555` · `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:570` · `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:582`
- **Evidência no código**:

```
SELECT COALESCE(SUM(valor), 0) INTO v_total
    FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL;
    UPDATE contas_pagar SET
      valor_pago = v_total,
      data_pagamento = CASE WHEN v_total >= v_valor_conta THEN CURRENT_DATE ELSE NULL END
```

- **Saída observada**:

```
pg_get_functiondef(fn_sync_valor_pago_movimentacao) confirma no banco:
  valor_pago = v_total,
  status = CASE WHEN v_total >= v_valor_conta THEN 'pago' WHEN v_total > 0 THEN 'parcial' ELSE 'pendente' END,
  data_pagamento = CASE WHEN v_total >= v_valor_conta THEN CURRENT_DATE ELSE NULL END

pg_get_functiondef(confirmar_conciliacao_manual) grava no MESMO campo por outro modelo:
  UPDATE contas_pagar SET status='pago', data_pagamento=coalesce(data_pagamento,(SELECT data FROM transacoes_bancarias ...)), valor_pago = valor + p_ajuste_centavos

SELECT ... FROM pg_trigger: trg_sync_valor_pago em movimentacoes, tgtype=29 = AFTER INSERT OR UPDATE OR DELETE FOR EACH ROW
SELECT ... FROM pg_constraint contype='c' em movimentacoes: só movimentacoes_tipo_check CHECK (tipo = ANY (ARRAY['entrada','saida'])) — nada liga tipo a conta_pagar_id
SELECT count(*) FILTER (WHERE conta_pagar_id IS NOT NULL)…
```

- **Causa raiz**: Três defeitos na mesma função, todos no cálculo de quanto foi pago: (a) a soma não filtra 'tipo', então uma movimentação de entrada vinculada a conta_pagar_id (devolução/estorno) soma em vez de subtrair e o título devolvido continua 'pago' — nenhum CHECK impede essa combinação; (b) data_pagamento é reescrita como CURRENT_DATE a cada toque em qualquer movimentação vinculada, destruindo a data real do pagamento, e volta a NULL quando a soma cai abaixo do valor; (c) o status é recalculado por um CASE que só produz pago/parcial/pendente, apagando 'vencido' e 'cancelado' gravados por outro processo. Agravante: confirmar_conciliacao_manual grava valor_pago = valor + ajuste sem criar movimentação alguma, então o trigger, ao recalcular pela soma das movimentações (hoje 0 para todo título), devolve o título conciliado a 'pendente'.
- **Impacto no negócio**: O valor pago e a data de pagamento de contas a pagar e a receber podem mudar sozinhos depois de registrados: um título conciliado volta a aparecer como pendente, e a data real do pagamento é substituída pela data da última mexida. Isso atinge relatório de fluxo de caixa, aging, conciliação e qualquer fechamento que use data_pagamento.
- **O que a verificação adversarial achou**: O código existe verbatim e está vivo, mas o achado está parcialmente errado e a severidade inflada.

CONFIRMADO POR MIM (lendo e rodando):
1) Linhas exatas. `sed -n '543p;549p;555p;570p;582p' supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql` devolve, na ordem: `SELECT COALESCE(SUM(valor), 0) INTO v_total` / `valor_pago = v_total,` / `data_pagamento = CASE WHEN v_total >= v_valor_conta THEN CURRENT_DATE ELSE NULL END` / `SELECT COALESCE(SUM(valor), 0) INTO v_total` / `data_recebimento = CASE WHEN v_total >= v_valor_conta THEN CURRENT_DATE ELSE NULL END`. A função começa em :498. Os 5 locais citados estão certos.
2) É o que roda. `pg_get_functiondef` de public.fn_sync_valor_pago_movimentacao em bwwbeyolnnzppeuhgkcd é idêntico ao arquivo (sem filtro de tipo, CURRENT_DATE, CASE de 3 valores). Trigger vivo e habilitado: `CREATE TRIGGER trg_sync_valor_pago AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id ON public.movimentacoes FOR EACH ROW EXECUTE FUNCTION fn_sync_valor_pago_movimentacao()`, tgenabled='O'. Nenhuma migration posterior redefine a função (só 20261112024215 e 20261116170000 a mencionam; a primeira só troca constraint, a segunda redefine outras funções).
3) Dois escritores incompatíveis: real. `confirmar_conciliacao_manual` (oid 30748) grava `valor_pago = valor + p_ajuste_centavos`, `status='pago'` e, do lado a receber, `status='recebido'` — valor que o CASE do trigger nem sabe produzir — sem criar movimentação nenhuma.
4) O CASE apaga status reais. Em produção: contas_pagar = 14 cancelado, 3 pago, 3…
- **Correção na evidência original**: Linhas e trecho conferidos e corretos (543/549/555/570/582 de supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql; função em :498), apenas o `trecho` do auditor é condensado — omite :545-547 (SELECT valor INTO v_valor_conta) e :550-554 (o CASE de status) entre as linhas citadas. Correções de fato: (1) o escopo do trigger é `AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id`, não 'qualquer toque' (migration :588-591); (2) o agravante sobre confirmar_conciliacao_manual deve cair — a função realmente grava valor_pago/status sem movimentação (prosrc de oid 30748, com `status='recebido'` no lado a receber, inatingível pelo CASE do trigger), mas o trigger não reverte esse título, porque só recalcula via NEW/OLD.conta_pagar_id; (3) modo correto é RASTREADO, não EXECUTADO: `SELECT count(*), count(conta_pagar_id), count(conta_receber_id)…
- **Caminho de correção**: Uma PR por defeito, sem reescrever a função (ela tem lógica de tenant comentada que deve ficar intacta): (1) trocar a soma por SUM(valor) FILTER (WHERE tipo='saida') - SUM(valor) FILTER (WHERE tipo='entrada') no ramo contas_pagar e o espelho no ramo contas_receber; (2) trocar data_pagamento/data_recebimento por COALESCE(max(data_movimentacao) das movimentações que compõem o total) e nunca por CURRENT_DATE, preservando NULL só quando v_total=0; (3) não sobrescrever status quando o atual é 'cancelado' (e decidir com o dono o caso 'vencido'). Depois, alinhar confirmar_conciliacao_manual: ou ela passa a inserir a movimentação (e o trigger vira a única fonte de valor_pago), ou o trigger passa a ignorar título com transacao_conciliada_id — é escolha de negócio, não técnica, e vale perguntar. Arquivos de referência para o formato: supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql (a própria função, com o padrão de comentário por bloco) e 20261113181400 para o cabeçalho que declara o estado anterior. Atalho tentador a evitar: um UPDATE de 'correção' nos dados atuais — não há dado a corrigir hoje (0 movimentações vinculadas a título) e o defeito é no gatilho.
- **Etapas estimadas**: 3

### ACH-INT-05 · empresa_id aceita NULL em 90 tabelas (incluindo as 5 de dinheiro) e não tem FK em 41; com empresa_acessivel(NULL)=false a linha fica invisível ao app mas continua movendo saldo

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260518164611_8b81b41f-0bbd-4b84-a9f1-ba7ba1e85b0e.sql:50`
- **Outros locais da mesma causa** (1): `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543`
- **Evidência no código**:

```
-- citado por 20261117232000_indices_anti_duplicata_contas.sql:
-- NULLS NOT DISTINCT nos dois indices: `empresa_id` aceita NULL
-- (20260518164611:50-74 adicionou a coluna sem NOT NULL) e UNIQUE trata NULL
-- como distinto, entao sem isso duas contas identicas com empresa_id NULL --
-- escrita de servico ou SQL administrativo, fora das policies -- passariam
```

- **Saída observada**:

```
Tabelas com coluna empresa_id: 130 | sem FK para empresas: 41 | nullable: 90 | sem FK E nullable: 34

As 5 de dinheiro (attnotnull / tem_fk):
  contas_pagar.empresa_id          not_null=false  (tem FK)
  contas_receber.empresa_id        not_null=false  (tem FK)
  movimentacoes.empresa_id         not_null=false  (tem FK)
  transferencias.empresa_id        not_null=false  (tem FK)
  boletos.empresa_id               not_null=false  (tem FK)

Sem FK e com dado: partidas_contabeis(102), lancamentos_contabeis(51), eventos_contabilizacao_log(30), clientes(12), conciliacoes(10), divergencias_conciliacao(10), centros_custo(8), alertas_preditivos(6), pedidos_compra(6), templates_cobranca(6), historico_analises_preditivas(4), integration_secrets(4), regras_conciliacao(4), sessoes_conciliacao(4), profiles(3), regua_cobranca(2)

pg_get_functiondef(empresa_acessivel): SELECT _empresa_id IS NOT NULL…
```

- **Causa raiz**: empresa_id é a chave de isolamento multi-empresa (AGENTS §4) mas o banco não a torna obrigatória: 90 das 130 tabelas que a têm aceitam NULL, e 41 não têm FK para empresas — inclusive partidas_contabeis e lancamentos_contabeis, que são o razão. Como empresa_acessivel(NULL) devolve false, uma linha com empresa_id NULL fica invisível para todo usuário autenticado, mas continua existindo: fn_saldo_movimentacao casa a conta bancária com 'empresa_id IS NOT DISTINCT FROM NEW.empresa_id' e é SECURITY DEFINER, então a linha fantasma move saldo_atual sem nunca aparecer em tela. Nenhuma linha está nesse estado hoje nas tabelas de dinheiro (só 1 profile), e não há órfão em nenhum dos 12 pares que medi — o defeito é a ausência da trava, não dano acumulado.
- **Impacto no negócio**: Uma escrita de serviço, Edge Function ou SQL administrativo que esqueça a empresa cria lançamento que ninguém vê na tela mas que entra no saldo da conta bancária e nos totais — divergência de caixa sem linha visível para explicá-la. E, sem FK, apagar ou trocar o id de uma empresa deixa razão contábil e centros de custo apontando para empresa que não existe mais, sem o banco recusar.
- **O que a verificação adversarial achou**: Metade do achado se sustenta, a metade que dá a severidade NÃO. (1) O fato estrutural é real, medido por mim: `SELECT count(*) ... information_schema.columns WHERE column_name='empresa_id'` devolve {total_tabelas_com_empresa_id:130, nullable:90, not_null:40}, e o cruzamento com pg_constraint contype='f' devolve {sem_fk:41, sem_fk_e_nullable:34}. Nas tabelas de dinheiro: contas_pagar/contas_receber/movimentacoes/contas_bancarias nullable COM FK; lancamentos_contabeis e partidas_contabeis nullable e SEM FK. Nenhum CHECK supre a falta — o único CHECK no banco que menciona empresa_id é `saved_filters_shared_requires_empresa`. (2) O mecanismo de dano — 'a linha fantasma move saldo_atual sem nunca aparecer em tela' — está REFUTADO pela própria função que o auditor cita. O primeiro bloco de fn_saldo_movimentacao (pg_get_functiondef, trigger trg_saldo_movimentacao) é: `IF ... NEW.conta_bancaria_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM contas_bancarias cb WHERE cb.id = NEW.conta_bancaria_id AND cb.empresa_id IS NOT DISTINCT FROM NEW.empresa_id) THEN RAISE EXCEPTION 'conta_bancaria_id deve pertencer à mesma empresa da movimentação'`. Como `SELECT count(*) FROM contas_bancarias WHERE empresa_id IS NULL` = 0 (de 8 contas), QUALQUER movimentação com empresa_id NULL e conta bancária é abortada pelo gatilho; sem conta bancária (conta_bancaria_id NULL) nenhum UPDATE de saldo_atual acontece. Não existe hoje caminho em que uma linha com empresa_id NULL mova o saldo de uma conta visível. (3) 'Invisível ao app' também não se aplica a movimentacoes: a policy única `Access by empresa_id`…
- **Correção na evidência original**: O arquivo citado NÃO EXISTE: `supabase/migrations/20260518164611_8b81b41f-0bbd-4b84-a9f1-ba7ba1e85b0e.sql` (UUID errado). O arquivo real com esse timestamp é `supabase/migrations/20260518164611_cc7f4f95-0a2e-42e8-b1a7-688b7b7c5fd6.sql`, e a adição sem NOT NULL está na linha 51 (contas_pagar), não 50: linhas 50-51 = `ALTER TABLE public.contas_pagar` / `  ADD COLUMN IF NOT EXISTS empresa_id uuid,`; o mesmo padrão em :18 e :69 (contas_receber). O 'trecho' que o auditor transcreveu não está em nenhuma das duas linhas citadas — é comentário de OUTRA migration, `supabase/migrations/20261117232000_indices_anti_duplicata_contas.sql:41-45`. O segundo local, `20261027120000_transferencias_movimentacao_bilateral.sql:543`, não fala de nulabilidade de empresa_id: linhas 538-543 são `SELECT 1 FROM contas_pagar WHERE id = v_id AND empresa_id = v_emp` / `RAISE EXCEPTION 'movimentacao vinculada a…
- **Caminho de correção**: Por lote, nunca em bloco único: (1) para as 16 tabelas sem FK que já têm dado (lista na saída), verificar órfão com SELECT count(*) em LEFT JOIN — todas voltaram 0 — e então ADD CONSTRAINT ... FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) NOT VALID seguido de VALIDATE CONSTRAINT, que é o padrão de 20261113181400_contas_pagar_status_constraint_unica.sql (arquivo de referência para constraint em tabela com dado); criar antes o índice da FK onde faltar, por CREATE INDEX simples sem CONCURRENTLY. (2) SET NOT NULL em empresa_id só nas 5 tabelas de dinheiro, uma PR por tabela, depois de confirmar 0 NULL (já confirmado) — e verificar se algum escritor service_role omite a coluna antes de ligar. (3) profiles tem 1 linha com empresa_id NULL: decidir com o dono o que é esse perfil antes de qualquer NOT NULL ali. Como é DDL em produção numa chave de isolamento, a PR fica aberta para o dono (AGENTS §6.6). Atalho tentador a evitar: ALTER em massa nas 41 tabelas de uma vez — tabela sem dado e tabela do razão têm riscos diferentes, e um VALIDATE que falhe no meio deixa o schema pela metade.
- **Etapas estimadas**: 3

### ACH-INT-06 · Vínculo de conciliação gravado só de um lado: 6 transações bancárias conciliadas e nenhum título com transacao_conciliada_id; a coluna não tem FK nas duas tabelas

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/migrations/20260518190420_53bef609-dce0-4196-ad25-311e3df47320.sql:45`
- **Outros locais da mesma causa** (1): `supabase/migrations/20260518190420_53bef609-dce0-4196-ad25-311e3df47320.sql:51`
- **Evidência no código**:

```
-- pg_get_functiondef(confirmar_conciliacao_manual), ramo contas_receber:
       SET status = 'recebido', ..., transacao_conciliada_id = p_transacao_id,
-- ramo contas_pagar, logo acima, grava status/data_pagamento/valor_pago
-- e NÃO grava transacao_conciliada_id
```

- **Saída observada**:

```
SELECT count(*) FILTER (WHERE transacao_conciliada_id IS NOT NULL), count(*):
  contas_pagar.transacao_conciliada_id preenchidos    -> 0 de 20
  contas_receber.transacao_conciliada_id preenchidos  -> 0 de 20
  transacoes_bancarias conciliada = true              -> 6 de 16

Colunas *_id sem constraint FK (consulta pg_constraint contype='f' vs pg_attribute), tabelas com dado:
  contas_pagar.transacao_conciliada_id    (20 linhas)  sem FK
  contas_receber.transacao_conciliada_id  (20 linhas)  sem FK
  movimentacoes.conta_pagar_id / conta_receber_id / transferencia_id (42)  sem FK
  partidas_contabeis.conta_id (102), lancamentos_contabeis.origem_id (51)  sem FK
  retencoes_fonte.conta_pagar_id / conta_receber_id / nota_fiscal_id (14)  sem FK
Órfãos reais hoje nesses pares: 0 (LEFT JOIN count(*))
```

- **Causa raiz**: O RPC de conciliação manual é assimétrico: no ramo contas_receber grava transacao_conciliada_id = p_transacao_id, no ramo contas_pagar não grava. E a coluna, nas duas tabelas, não tem FK para transacoes_bancarias — ninguém no banco garante que o id apontado existe. O resultado no dado é que 6 transações estão marcadas conciliada=true e nenhum título carrega de volta qual transação o liquidou: a ligação existe só no sentido transação→título, dentro da chamada que já terminou. Mesma classe de problema em outras 11 colunas *_id de tabelas financeiras com dado (lista na saída); sem órfão hoje, porque o volume é pequeno.
- **Impacto no negócio**: Não há como responder, a partir do banco, qual título cada transação bancária conciliada liquidou — a prova da conciliação não fica registrada no título. Em auditoria ou contestação de pagamento, a trilha quebra; e desfazer uma conciliação errada exige reconstituir o vínculo à mão.
- **O que a verificação adversarial achou**: Li pg_get_functiondef das 3 sobrecargas de public.confirmar_conciliacao_manual em produção. Na sobrecarga que faz o trabalho (p_transacao_id, p_user_id, p_conta_pagar_id, p_conta_receber_id, p_ajuste_centavos), o ramo contas_pagar grava SET status='pago', data_pagamento=coalesce(...), valor_pago=valor+p_ajuste_centavos, updated_at=now() e NÃO grava transacao_conciliada_id; o ramo contas_receber grava os equivalentes MAIS transacao_conciliada_id = p_transacao_id. Assimetria confirmada no código que roda. FK: SELECT em pg_constraint contype='f' para contas_pagar, contas_receber e boletos devolve 17 FKs e nenhuma sobre transacao_conciliada_id — mesmo a migration 20260508114336_c960aea0:4,7 tendo declarado 'ADD COLUMN ... UUID REFERENCES public.transacoes_bancarias(id)' para contas_receber e boletos: drift real, a constraint declarada no schema não existe em produção. Dado: contas_pagar 0 de 20 com transacao_conciliada_id, contas_receber 0 de 20, transacoes_bancarias conciliada=true 6 de 16.
- **Correção na evidência original**: Procurei guard acima e não existe: as únicas funções do banco que tocam a coluna são confirmar_conciliacao_manual e desfazer_conciliacao_manual (varredura em pg_proc por pg_get_functiondef LIKE '%transacao_conciliada_id%'), e nenhum código de src/ ou supabase/functions/ escreve a coluna (grep só acha comentários em src/hooks/useConciliacao.ts:69 e src/hooks/useContasPagarLogic.ts:116 e os tipos gerados). Dois ajustes no achado, nos dois sentidos: (a) o impacto é maior do que o relatado — desfazer_conciliacao_manual só reverte contas_receber (UPDATE ... WHERE transacao_conciliada_id = p_transacao_id); como contas_pagar nunca grava o vínculo, desfazer uma conciliação de conta a pagar devolve a transação para 'pendente' e deixa o título preso em status='pago' com valor_pago preenchido, sem caminho de volta; (b) o defeito já está documentado como conhecido em docs/qa/02-CENARIOS.md:133…
- **Caminho de correção**: 1) Simetria no RPC: acrescentar transacao_conciliada_id = p_transacao_id ao ramo contas_pagar de confirmar_conciliacao_manual, pelo padrão de CREATE OR REPLACE FUNCTION em migration que o próprio arquivo já usa (referência de formato: supabase/migrations/20261113181400_contas_pagar_status_constraint_unica.sql, cabeçalho que declara o estado anterior e o efeito). 2) FK nas duas colunas: conferir órfão com SELECT count(*) em LEFT JOIN (hoje 0 porque as colunas estão vazias), criar o índice da coluna e ADD CONSTRAINT ... REFERENCES public.transacoes_bancarias(id) NOT VALID + VALIDATE CONSTRAINT. 3) As outras 11 colunas *_id sem FK em tabelas financeiras com dado entram em PRs próprias, agrupadas por tabela. Por ser DDL em produção, a PR fica aberta para o dono (AGENTS §6.6). Atalho tentador a evitar: inferir e popular retroativamente o vínculo das 6 transações por valor+data — é adivinhação sobre dado financeiro; registre que são anteriores à correção e deixe NULL.
- **Etapas estimadas**: 3

### ACH-INT-07 · Títulos marcados como pagos/recebidos sem valor pago e sem nenhuma movimentação de caixa vinculada (5 títulos; 0 de 42 movimentações ligadas a título)

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/migrations/20261117232000_indices_anti_duplicata_contas.sql:8`
- **Outros locais da mesma causa** (1): `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:549`
- **Evidência no código**:

```
-- Causa dos 12: o script de seed rodou DUAS vezes em 2026-07-28, às
-- 19:09:01.817806+00 e 19:16:39.953047+00, 7m38s de intervalo. As linhas são
-- idênticas (ex.: 'Compra NF-1001', R$ 750,00, DOC-2001).
```

- **Saída observada**:

```
SELECT count(*) FROM contas_pagar WHERE status='pago' AND (valor_pago IS NULL OR valor_pago=0) -> 3

Detalhe (tab | id | status | valor | valor_pago | data | created_at):
  contas_pagar   | d34cb3f4-74e9-4f2d-9ae0-f02746191f9f | pago     | 750  | NULL | 2026-08-02 | 2026-07-28
  contas_pagar   | 9735d472-094f-49fe-859c-0bd32e422e06 | pago     | 1000 | NULL | 2026-08-07 | 2026-07-28
  contas_pagar   | 77af9303-c3ff-40df-960d-260ff195574e | pago     | 1250 | NULL | 2026-08-12 | 2026-07-28
  contas_receber | 0168bf7e-8306-4cba-9ddd-09a1647a9e8b | recebido | 1800 | NULL | 2026-08-04 | 2026-07-28
  contas_receber | c5f8072d-2409-41a2-bdfa-c7cb34005dca | recebido | 2100 | NULL | 2026-08-11 | 2026-07-28

SELECT ... FROM movimentacoes WHERE deleted_at IS NULL:
  movs_total=42  com_cp=0  com_cr=0  com_transf=12  soltas=30
JOIN contas_pagar x movimentacoes ON conta_pagar_id -> 0 linhas
```

- **Causa raiz**: Os 5 títulos têm status pago/recebido e data de pagamento preenchida, mas valor_pago/valor_recebido NULL e nenhuma movimentação de caixa correspondente — todos criados em 2026-07-28, o mesmo lote de seed que 20261117232000:8-12 identifica como executado duas vezes. No conjunto todo, nenhuma das 42 movimentações aponta para título (12 são de transferência, 30 estão soltas), então o trigger que preenche valor_pago nunca teve o que somar e os dois lados do caixa nunca se encontraram. Dado de seed, não de operação — mas é o dado que as telas de aging, fluxo de caixa e conciliação leem hoje em produção.
- **Impacto no negócio**: Relatórios de contas pagas e recebidas somam valor_pago e encontram NULL nesses 5 títulos: eles aparecem como quitados mas não entram em nenhum total de valor pago, e não há movimentação de caixa que os explique. Quem olhar a tela vê título quitado sem contrapartida no extrato.
- **O que a verificação adversarial achou**: Reproduzi os números em produção: contas_pagar status='pago' com valor_pago NULL/0 -> 3; contas_receber status='recebido' com valor_recebido NULL/0 -> 2; movimentacoes total 42 e movimentações com conta_pagar_id OU conta_receber_id não nulo -> 0. Detalhe das 5 linhas (id | status | valor | valor_pago | data | created_at): d34cb3f4-74e9-4f2d-9ae0-f02746191f9f pago 750 NULL 2026-08-02 | 9735d472-094f-49fe-859c-0bd32e422e06 pago 1000 NULL 2026-08-07 | 77af9303-c3ff-40df-960d-260ff195574e pago 1250 NULL 2026-08-12 | 0168bf7e-8306-4cba-9ddd-09a1647a9e8b recebido 1800 NULL 2026-08-04 | c5f8072d-2409-41a2-bdfa-c7cb34005dca recebido 2100 NULL 2026-08-11 — todas com created_at = 2026-07-28 19:09:01.817806+00, exatamente o primeiro dos dois horários de seed que supabase/migrations/20261117232000_indices_anti_duplicata_contas.sql:8-11 registra (o trecho citado existe nessas linhas, conferido com sed). O trigger que preencheria valor_pago existe e está ligado (pg_trigger: trg_sync_valor_pago -> fn_sync_valor_pago_movimentacao em movimentacoes, mais trg_saldo_movimentacao e trg_contabilizar_movimentacao), e supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:548-549 confirma que ele soma a partir de movimentacoes; com 0 movimentações ligadas a título, nunca disparou para esses 5.
- **Correção na evidência original**: Testei a saída mais óbvia — que fossem linhas invisíveis para as telas — e ela não existe: as 5 têm deleted_at NULL e empresa_id = 610db558-22b8-45e9-821f-f203cca01c3a, a única empresa da produção, logo entram no aging, no fluxo de caixa e na conciliação. Nenhuma constraint ou trigger de contas_pagar/contas_receber impede o estado (os triggers dessas duas tabelas são só update_updated_at_column, sincroniza_empresa_dos_anexos, audit_trigger_generic e contas_pagar_alcada_aprovacao — nenhum valida valor_pago contra status). Media mantida: dado errado em tabela financeira lida pelas telas, mas é lote de seed (nenhuma linha operacional no padrão) e o fluxo real preenche valor_pago (confirmar_conciliacao_manual grava valor_pago = valor + ajuste), então não é fluxo principal quebrado.
- **Caminho de correção**: Decisão do dono antes de qualquer escrita, porque é dado financeiro em produção: (1) se são de teste, cancelar ou remover o lote inteiro de 2026-07-28 numa migration que documente a medição, seguindo exatamente o critério de supabase/migrations/20261117232000_indices_anti_duplicata_contas.sql — que, para as 12 duplicatas do mesmo lote, marcou como 'cancelado' em vez de apagar linha de tabela financeira, registrando o motivo em observacoes; esse é o arquivo de referência e o precedente a seguir. (2) Se são reais, preencher valor_pago = valor e criar a movimentação correspondente, um título por vez, com a data real. A PR fica aberta para o dono (AGENTS §6.6: deleção/ajuste de dado em produção). Atalho tentador a evitar: UPDATE em massa 'valor_pago = valor WHERE status = pago' — sem saber se o dinheiro circulou isso inventa histórico de caixa, e DELETE em contas_pagar/contas_receber contraria o precedente já estabelecido no repositório.
- **Etapas estimadas**: 2

### ACH-INT-08 · login_attempts sem índice em created_at: a tela de Segurança ordena por created_at e faz seq scan da tabela inteira (3,1 milhões de tuplas lidas acumuladas)

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `src/components/configuracoes/SecuritySettings.tsx:112`
- **Outros locais da mesma causa** (2): `src/components/configuracoes/SecuritySettings.tsx:114` · `src/components/configuracoes/SecuritySettings.tsx:115`
- **Evidência no código**:

```
.from('login_attempts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
```

- **Saída observada**:

```
SELECT relname, n_live_tup, seq_scan, seq_tup_read, idx_scan FROM pg_stat_user_tables WHERE n_live_tup>500 AND seq_scan>0 ORDER BY seq_tup_read DESC:
  login_attempts            n_live_tup=2844   seq_scan=2700  seq_tup_read=3095167  idx_scan=1362
  performance_alerts        n_live_tup=4460   seq_scan=210   seq_tup_read=919560   idx_scan=13070
  frontend_performance_logs n_live_tup=88606  seq_scan=10    seq_tup_read=419942   idx_scan=95

Índices de login_attempts (pg_stat_user_indexes):
  idx_login_attempts_email        (email)                            idx_scan=1321
  idx_login_attempts_locked_until (locked_until)                     idx_scan=29
  idx_login_attempts_email_last   (lower(email), last_attempt_at DESC) idx_scan=12
  login_attempts_pkey             (id)                               idx_scan=0
-- nenhum índice em created_at
```

- **Causa raiz**: A query da tela de Segurança ordena login_attempts por created_at DESC com LIMIT 20, e não existe índice nessa coluna — os três índices da tabela cobrem email, lower(email)+last_attempt_at e locked_until. Sem índice ordenado por created_at, o Postgres lê as 2.844 linhas e ordena a cada abertura da tela. O acumulado de 2.700 seq scans e 3.095.167 tuplas lidas é o maior seq_tup_read do schema e não se explica pelos outros leitores (check_login_lockout e afins filtram por email, e o idx_scan=1321 em idx_login_attempts_email mostra que esses usam índice).
- **Impacto no negócio**: A tela de Segurança fica progressivamente mais lenta conforme as tentativas de login acumulam, e cada abertura consome leitura de banco proporcional ao histórico inteiro. É a única tabela com volume real onde isso acontece hoje; o mesmo padrão aparecerá nas tabelas financeiras quando saírem das dezenas de linhas.
- **O que a verificação adversarial achou**: O trecho está exatamente onde o achado diz: /home/user/Promo_Finance_V2/src/components/configuracoes/SecuritySettings.tsx:112 .from('login_attempts'), :113 .select('*'), :114 .order('created_at', { ascending: false }), :115 .limit(20). E o índice continua ausente: pg_get_indexdef dos índices de public.login_attempts devolve exatamente 4 — login_attempts_pkey(id), idx_login_attempts_email(email), idx_login_attempts_email_last(lower(email), last_attempt_at DESC), idx_login_attempts_locked_until(locked_until). Nenhum em created_at, nem como primeira coluna de composto. Os contadores até pioraram desde a varredura: pg_stat_user_tables agora dá login_attempts n_live_tup=3469 seq_scan=4535 seq_tup_read=5971551 idx_scan=2312 (o achado media 2844/2700/3095167).
- **Correção na evidência original**: Severidade inflada: a tabela é limitada por retenção automática, então o seq scan nunca cresce. Existe cron ativo (cron.job jobid=6, jobname='cleanup-login-attempts', schedule='30 1 * * *', active=true, command='SELECT public.cleanup_old_login_attempts()') e o corpo da função faz DELETE FROM login_attempts WHERE last_attempt_at < now() - interval '7 days'. Resultado: 3.469 linhas / 4.528 kB hoje, teto de ~7 dias de tentativas. O seq_tup_read de 5,9 milhões é só 4.535 aberturas x ~3 mil linhas, cada uma um top-N sort de alguns milissegundos sobre 4,5 MB — tuning/acabamento, não defeito percebido. Não consegui colar plano de execução: o gateway MCP engole a saída de EXPLAIN (ANALYZE) e devolve rows vazio, então a medição é pelo tamanho/retenção, não pelo plano.
- **Caminho de correção**: Uma migration com CREATE INDEX IF NOT EXISTS idx_login_attempts_created_at ON public.login_attempts (created_at DESC) — índice simples, sem CONCURRENTLY (AGENTS §4), timestamp conferido por SELECT max(version); o arquivo de referência de formato é supabase/migrations/20261117204500_indices_financeiros_ausentes.sql. Depois do deploy, reconferir em pg_stat_user_tables que seq_scan de login_attempts parou de subir. Atalho tentador a evitar: mexer na query do front para filtrar por data ou paginar por offset — a ordenação por created_at é o que a tela precisa e o custo é do índice ausente, não da query; e não reaproveitar idx_login_attempts_email_last, que começa por lower(email) e não serve para ordenação global.
- **Etapas estimadas**: 1

### ACH-INT-09 · transferencias e lancamentos_contabeis sem nenhum CHECK, e movimentacoes.valor sem piso: valor negativo e status livre passam no banco

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543`
- **Evidência no código**:

```
-- pg_constraint contype='c' nas 8 tabelas de dinheiro: nenhuma linha para
-- transferencias nem para lancamentos_contabeis; em movimentacoes só
-- movimentacoes_tipo_check CHECK (tipo = ANY (ARRAY['entrada','saida']))
```

- **Saída observada**:

```
SELECT relname, conname, pg_get_constraintdef(oid) FROM pg_constraint contype='c' nas 8 tabelas de dinheiro -> 9 linhas:
  boletos            chk_boletos_status                 status IN (pendente,enviado,pago,vencido,cancelado)
  contas_pagar       chk_contas_pagar_status            status IN (pendente,pago,vencido,cancelado,parcial)
  contas_pagar       contas_pagar_valor_check           valor >= 0
  contas_receber     contas_receber_status_check        status IN (pendente,recebido,pago,vencido,cancelado,parcial,atrasado,em_acordo)
  contas_receber     contas_receber_valor_check         valor >= 0
  contas_receber     ..._frequencia_recorrencia_check
  movimentacoes      movimentacoes_tipo_check           tipo IN (entrada,saida)
  partidas_contabeis partidas_contabeis_tipo_check      tipo IN (debito,credito)
  partidas_contabeis partidas_contabeis_valor_positivo  valor > 0
--…
```

- **Causa raiz**: As travas de domínio foram aplicadas de forma desigual: contas_pagar, contas_receber e partidas_contabeis ganharam CHECK de valor e de status, mas transferencias e lancamentos_contabeis não têm nenhum, e movimentacoes só tem CHECK de tipo. Então transferencias.valor aceita negativo (e status/tipo aceitam qualquer texto, inclusive NULL), movimentacoes.valor aceita negativo com default 0, e lancamentos_contabeis.status aceita qualquer texto — enquanto fn_saldo_movimentacao e fn_sync_valor_pago_movimentacao comparam status contra 'confirmado'/'cancelado' e somam valor assumindo sinal positivo. Um valor negativo em movimentacoes inverte o efeito no saldo sem mudar o tipo.
- **Impacto no negócio**: Nada no banco impede uma transferência de valor negativo ou uma movimentação negativa, que invertem o sinal no saldo da conta bancária em vez de serem recusadas; e um status escrito errado em lançamento contábil sai silenciosamente dos filtros do razão em vez de dar erro. O front hoje não produz esses valores, então é trava ausente, não erro acumulado.
- **O que a verificação adversarial achou**: Rodei eu mesmo o SELECT em pg_constraint (contype='c') nas 8 tabelas de dinheiro no projeto bwwbeyolnnzppeuhgkcd e vieram exatamente 9 linhas, nenhuma para transferencias nem para lancamentos_contabeis, e em movimentacoes só movimentacoes_tipo_check CHECK (tipo = ANY (ARRAY['entrada','saida'])): boletos/chk_boletos_status, contas_pagar/chk_contas_pagar_status, contas_pagar/contas_pagar_valor_check (valor >= 0), contas_receber/contas_receber_frequencia_recorrencia_check, contas_receber/contas_receber_status_check, contas_receber/contas_receber_valor_check (valor >= 0), movimentacoes/movimentacoes_tipo_check, partidas_contabeis/partidas_contabeis_tipo_check, partidas_contabeis/partidas_contabeis_valor_positivo (valor > 0). Colunas em produção: transferencias.valor numeric(15,2) NOT NULL sem piso; transferencias.status text NULLABLE default 'concluido'; transferencias.tipo text NULLABLE; movimentacoes.valor numeric NOT NULL default 0 sem piso; movimentacoes.tipo text NULLABLE (o CHECK de tipo não barra NULL); lancamentos_contabeis.status text NOT NULL default 'ativo' sem lista. Procurei guard acima e não existe no banco: os 10 gatilhos não internos dessas 3 tabelas não validam valor nem status — li o fonte de fn_transferencia_movimentacao (só checa empresa das contas e empresa_acessivel), de fn_movimentacao_origem_guard (só normaliza origem/transferencia_id) e de lancamento_contabil_before_insert (só preenche created_at). A RLS também não fecha: as policies de transferencias ('Empresa-based access'), movimentacoes ('Access by empresa_id') e lancamentos_contabeis ('Lancamentos…
- **Correção na evidência original**: Local correto: não é supabase/migrations/20261027120000_transferencias_movimentacao_bilateral.sql:543 (lá fica o loop de contas_pagar de fn_sync_valor_pago_movimentacao). A lacuna está no banco em produção (ausência de CHECK em public.transferencias, public.lancamentos_contabeis e de piso em public.movimentacoes.valor) e, no repositório, em supabase/migrations/20260825220000_check_constraints_e46.sql, cuja linha 736 é o único ADD CONSTRAINT dessas tabelas (movimentacoes_tipo_check) — nenhuma migration jamais declarou CHECK de valor/status para as três. Severidade mantida em Baixa, com dado medido: hoje não há nenhuma linha fora do domínio em produção (transferencias 6 linhas, 0 com valor<0 e 0 com status fora de realizado/concluido/cancelado/pendente; movimentacoes 42 linhas, 0 com valor<0 e 0 com tipo NULL; lancamentos_contabeis 51 linhas, 2 valores distintos de status), a tela já…
- **Caminho de correção**: Uma PR por tabela, depois de confirmar que o dado atual passa (SELECT count(*) WHERE valor < 0 e SELECT DISTINCT status em cada tabela): ADD CONSTRAINT ... CHECK (valor > 0) em transferencias, CHECK (valor >= 0) em movimentacoes, e CHECK de status em transferencias e lancamentos_contabeis com a lista que o código realmente grava — para lancamentos_contabeis os valores vistos nas funções são rascunho/confirmado/cancelado/ativo, confirmar com SELECT DISTINCT antes de fixar. Usar NOT VALID + VALIDATE CONSTRAINT e o cabeçalho que declara o estado anterior, exatamente como supabase/migrations/20261113181400_contas_pagar_status_constraint_unica.sql, que é o arquivo de referência para CHECK de status neste repo. Atalho tentador a evitar: copiar a lista de status de um tipo do front sem conferir o que está gravado — foi o que criou as duas CHECK contraditórias em contas_pagar que 20261113181400 teve de desfazer ('vencido' vs 'atrasado'), e um CHECK validado contra dado que não passa derruba escrita em produção.
- **Etapas estimadas**: 3

### ACH-INT-10 · Dois triggers BEFORE UPDATE escrevendo updated_at na mesma linha em 3 tabelas

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO
- **Onde**: `supabase/migrations/20260825100000_reconciliar_schema_completo.sql:68`
- **Evidência no código**:

```
-- pg_trigger agrupado por (tabela, tgtype), tgtype=19 = BEFORE UPDATE ROW:
--   nfe_recebidas             tg_touch_updated_at + update_updated_at_column
--   user_anomalia_preferences handle_updated_at   + update_updated_at_column
--   user_onboarding_progress  handle_updated_at   + update_updated_at_column
```

- **Saída observada**:

```
SELECT relname, tgtype, count(*), string_agg(proname,' + ') FROM pg_trigger ... GROUP BY 1,2 HAVING count(*)>1 AND count(DISTINCT proname)>1:
  lancamentos_contabeis      19  fn_lancamento_estorno_marker + lancamento_contabil_before_update   (funções distintas, ok)
  movimentacoes              29  fn_saldo_movimentacao + fn_sync_valor_pago_movimentacao            (funções distintas, ok)
  partidas_contabeis         23  normalizar_tipo_partida + sincronizar_conta_partida                (funções distintas, ok)
  profiles                   19  prevent_profile_privilege_escalation + update_updated_at_column    (funções distintas, ok)
  nfe_recebidas              19  tg_touch_updated_at + update_updated_at_column                    EFEITO DUPLICADO
  user_anomalia_preferences  19  handle_updated_at + update_updated_at_column                      EFEITO DUPLICADO
  user_onboarding_progress  …
```

- **Causa raiz**: Três tabelas têm dois triggers BEFORE UPDATE FOR EACH ROW cujas funções fazem a mesma coisa — setar NEW.updated_at — sob nomes diferentes (tg_touch_updated_at e handle_updated_at convivendo com update_updated_at_column). Provável consequência das migrations de reconciliação, que recriaram o trigger canônico sem derrubar o legado. Os outros 4 pares de triggers no mesmo evento que a varredura encontrou são funções com papéis distintos e estão corretos.
- **Impacto no negócio**: Nenhum erro de dado: os dois gatilhos escrevem o mesmo valor e o último prevalece. O custo é trabalho dobrado em cada UPDATE dessas três tabelas e ambiguidade para quem for depurar ordem de triggers ali.
- **O que a verificação adversarial achou**: O problema existe no banco agora, confirmado por mim (EXECUTADO), mas a evidencia citada e falsa e o escopo esta subestimado.

1) CONFIRMADO NO BANCO. SELECT em pg_trigger/pg_proc (schema public, tgisinternal=false) nas 3 tabelas retornou exatamente 6 triggers, todos tgtype=19 (BEFORE UPDATE ROW):
  nfe_recebidas: trg_nfe_rec_updated -> tg_touch_updated_at | trg_nfe_recebidas_updated_at -> update_updated_at_column
  user_anomalia_preferences: set_updated_at_7c3e342523c10fdce4a8 -> update_updated_at_column | tr_user_anomalia_preferences_updated_at -> handle_updated_at
  user_onboarding_progress: set_updated_at_843738dbe839129b260e -> update_updated_at_column | tr_user_onboarding_progress_updated_at -> handle_updated_at

2) AS FUNCOES SAO EQUIVALENTES. pg_get_functiondef das tres confirma corpo identico em efeito:
  tg_touch_updated_at: BEGIN NEW.updated_at = now(); RETURN NEW; END
  handle_updated_at: BEGIN NEW.updated_at = now(); RETURN NEW; END
  update_updated_at_column: BEGIN NEW.updated_at = now(); RETURN NEW; END
Nao ha guard nem papel distinto escondido em nenhuma delas. Nao achei camada acima que desative uma das duas.

3) A EVIDENCIA DO AUDITOR E FABRICADA (ver correcao_evidencia). O arquivo:linha citado nao contem o trecho; o "trecho" e nota de analise propria do auditor, nao conteudo de arquivo.

4) O AUDITOR SUBESTIMOU E ERROU A AFIRMACAO SECUNDARIA. Ele afirma "os outros 4 pares... sao funcoes com papeis distintos e estao corretos". Rodei a varredura completa agrupando por (tabela, tgtype) com HAVING count(*)>1: sao 13 pares, nao 7. Seis pares a mais sao…
- **Correção na evidência original**: ARQUIVO E LINHA ERRADOS. supabase/migrations/20260825100000_reconciliar_schema_completo.sql:68 contem, lido com sed -n '68p': "CREATE INDEX IF NOT EXISTS idx_acessos_suspeitos_empresa_id ON public.acessos_suspeitos USING btree (empresa_id);" — nada a ver com triggers. O "trecho" transcrito pelo auditor (comentario "-- pg_trigger agrupado por (tabela, tgtype)...") NAO existe nesse arquivo nem em nenhum outro: grep -rn por "pg_trigger agrupado" em supabase/ nao retorna nada. E texto de analise do proprio auditor apresentado como citacao de codigo.

EVIDENCIA CORRETA, conferida com sed -n, esta em OUTRO arquivo (v3, timestamp 20260825110000, nao 20260825100000) — os pares aparecem em linhas adjacentes:
supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:4870
  CREATE OR REPLACE TRIGGER trg_nfe_rec_updated BEFORE UPDATE ON public.nfe_recebidas FOR EACH ROW EXECUTE FUNCTION…
- **Caminho de correção**: Uma PR só: DROP TRIGGER IF EXISTS do gatilho legado nas três tabelas, mantendo update_updated_at_column, que é o canônico usado no resto do schema (set_updated_at_* em contas_pagar, contas_receber, boletos). Antes de derrubar, ler pg_get_functiondef das duas funções em cada par para confirmar que o legado só toca updated_at e não faz mais nada — se fizer, não é duplicata e sai do escopo. Depois, se tg_touch_updated_at e handle_updated_at ficarem sem nenhum trigger apontando para elas, deixar as funções de pé e listar a remoção em 'Próximos passos' (AGENTS §2.4: diff mínimo, não limpar o que não foi pedido). Atalho tentador a evitar: unificar as três funções numa só reescrevendo as que sobrevivem — é churn sem ganho; basta remover o trigger redundante.
- **Etapas estimadas**: 1


---

## Integrações externas e webhooks

11 achados confirmados · 1 refutados pela verificação adversarial.

### ACH-ITG-01 · OAuth Bling: callback apaga os tokens de TODAS as empresas e o novo token nunca é salvo (empresa_id é NOT NULL)

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/bling-proxy/index.ts:807`
- **Outros locais da mesma causa** (3): `supabase/functions/bling-proxy/index.ts:810` · `supabase/functions/bling-proxy/index.ts:809` · `supabase/functions/bling-proxy/index.ts:756`
- **Evidência no código**:

```
await adminClient.from('bling_tokens').delete().neq('id', '00000000-0000-0000-0000-000000000000');

const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();
const { error: insertError } = await adminClient.from('bling_tokens').insert({
  access_token: tokenData.access_token, refresh_token: tokenData.refresh_token, expires_at: expiresAt, created_by: userId,
```

- **Saída observada**:

```
information_schema.columns -> bling_tokens.empresa_id: is_nullable=NO, column_default=null; triggers em bling_tokens: apenas trg_bling_tokens_updated_at (updated_at); select count(*) from bling_tokens = 0
```

- **Causa raiz**: O handler do callback OAuth foi escrito para um modelo de token único/global: (1) o DELETE usa `.neq('id', uuid-zero)` como "apaga tudo", sem filtro de empresa; (2) o INSERT não envia `empresa_id`, que é NOT NULL sem default e sem trigger de preenchimento, então o INSERT viola 23502 e a função responde 'Erro ao salvar token' — depois de já ter apagado os tokens existentes. A tabela tem empresa_id desde o modelo multiempresa, mas o código não acompanhou.
- **Impacto no negócio**: Conectar o Bling pelo painel desconecta o Bling de todas as empresas e não conecta nenhuma: a integração com o ERP fica permanentemente fora do ar (hoje a tabela está com zero tokens). Pedidos, NF-e e contas do Bling param de entrar.
- **O que a verificação adversarial achou**: Trecho confirmado na main de hoje (f273dee), linhas exatas: supabase/functions/bling-proxy/index.ts:807 `await adminClient.from('bling_tokens').delete().neq('id', '00000000-0000-0000-0000-000000000000');` e :810-815 o insert com apenas access_token/refresh_token/expires_at/created_by. Executei no banco de producao: information_schema.columns -> bling_tokens.empresa_id is_nullable=NO, column_default=null; pg_trigger em bling_tokens tem SO `trg_bling_tokens_updated_at BEFORE UPDATE` (nenhum BEFORE INSERT que preencha empresa_id), logo o INSERT viola 23502 depois do DELETE ja ter rodado. Procurei as saidas de refutacao e nenhuma existe: `grep -n empresa_id supabase/functions/bling-proxy/index.ts` nao retorna NADA (a funcao inteira nunca menciona empresa_id); o unico caller e src/hooks/bling/useOAuth.ts:17 (`blingAction('oauth_callback', ...)`) e a rota esta viva em bling-proxy/index.ts:125-126; nao ha outro gravador de bling_tokens no repo (grep 'bling_tokens' fora de migrations da so bling-proxy 708/756/807/810/834/881, types.ts e scripts de seguranca). Nao ha teste cobrindo este caminho (so supabase/functions/bling-webhook/index.test.ts existe para o modulo Bling). Em producao bling_tokens tem 0 linhas, ou seja o DELETE nao tem o que destruir hoje e a integracao simplesmente nunca consegue conectar.
- **Correção na evidência original**: Linhas conferem exatamente (807 DELETE, 810 INSERT). Severidade rebaixada de Critica para Alta: nao e perda nem vazamento de dado em curso — bling_tokens tem 0 linhas (SELECT count(*) = 0), entao nao existe credencial para o DELETE destruir; o efeito real e que a funcao de conectar o Bling via OAuth esta 100% quebrada (falha sempre com 'Erro ao salvar token'), o que e funcao importante que falha, nao fluxo financeiro principal.
- **Caminho de correção**: 1) Resolver a empresa do usuário autenticado com o mesmo helper já usado no repo — `resolverEmpresaDoUsuario` em supabase/functions/bitrix24-sync/index.ts:194 (user_empresas, ativo=true, is_default primeiro). 2) Trocar o DELETE global por `.eq('empresa_id', empresaId)`. 3) Incluir `empresa_id: empresaId` no INSERT (ou usar upsert com chave única por empresa). 4) Validar `tokenData.expires_in` antes do `new Date(...)` (se o Bling omitir o campo, vira Invalid Date e estoura depois do delete). Atalho tentador a evitar: criar um default ou tornar empresa_id nullable para o INSERT passar — isso só troca a falha visível por vazamento entre empresas.
- **Etapas estimadas**: 2

### ACH-ITG-02 · Token de terceiro escolhido por "mais recente de qualquer empresa": Bling e Bitrix24 cruzam dados entre empresas

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/bling-proxy/index.ts:833`
- **Outros locais da mesma causa** (3): `supabase/functions/bling-proxy/index.ts:708` · `supabase/functions/bitrix24-sync/index.ts:41` · `supabase/functions/bitrix24-sync/index.ts:65`
- **Evidência no código**:

```
const { data: tokens } = await adminClient
  .from('bling_tokens')
  .select('*')
  .order('created_at', { ascending: false })
  .limit(1);
```

- **Saída observada**:

```
information_schema.columns: bling_tokens(id, empresa_id, access_token, refresh_token, ...) com empresa_id NOT NULL; bitrix_oauth_tokens(id, empresa_id, user_id, access_token, ...) com empresa_id nullable. pg_policies: ambas só service_role (USING true) — nenhuma camada de RLS protege essa leitura.
```

- **Causa raiz**: As três leituras de credencial (bling-proxy getValidAccessToken e handleTokenRevocation, bitrix24-sync getValidToken) fazem `order('created_at' desc).limit(1)` sem `.eq('empresa_id', ...)`, rodando com service_role (RLS ignorada). Quem resolve a empresa é outra parte do fluxo (resolverEmpresaDoUsuario), mas o token não passa por ela.
- **Impacto no negócio**: Um usuário da Empresa A consulta e grava dados no ERP/CRM da Empresa B — ou revoga a credencial dela — simplesmente porque a conexão de B foi feita depois. Em um sistema multi-empresa isso é vazamento de dado fiscal e financeiro entre clientes.
- **O que a verificação adversarial achou**: Os tres pontos existem hoje e nenhum tem filtro de empresa: bling-proxy/index.ts:833-837 (getValidAccessToken: `.from('bling_tokens').select('*').order('created_at',{ascending:false}).limit(1)`), bling-proxy/index.ts:708-712 (handleTokenRevocation, identico) e bitrix24-sync/index.ts:41-46 (`.from('bitrix_oauth_tokens')...order('created_at' desc).limit(1).single()`). Confirmei que roda com service_role: bitrix24-sync/index.ts:887-888 cria o client com SUPABASE_SERVICE_ROLE_KEY e bling-proxy monta `adminClient` com service_role nas duas funcoes. Executei pg_policies: bling_tokens e bitrix_oauth_tokens tem UMA policy cada, `*_service_role_only` ALL para {service_role} com USING true/WITH CHECK true — nao ha camada de RLS que filtre empresa nessa leitura. A refutacao que procurei de fato existe mas NAO cobre o token: bitrix24-sync resolve a empresa corretamente em resolverEmpresaDoUsuario (linhas 193-212, por user_empresas) e usa `.eq('empresa_id', empresaId)` nas escritas de deals/clientes (linhas 295, 308, 441, 451, 569, 578) — ou seja outro agente ja endureceu os dados e deixou getValidToken global. O insert de token em bitrix24-sync:99-103 tambem nao envia empresa_id (coluna nullable), entao a linha nasce sem empresa e seria escolhida por qualquer empresa.
- **Correção na evidência original**: Linhas conferem (833, 708, 41); o local '65' do achado e o fallback `Deno.env.get('BITRIX24_ACCESS_TOKEN')`, o insert sem empresa_id esta em bitrix24-sync/index.ts:99-103. Uma imprecisao do auditor: ele diz que 'quem resolve a empresa e resolverEmpresaDoUsuario' de forma geral — isso vale para bitrix24-sync, mas bling-proxy nao resolve empresa em lugar nenhum (nenhuma ocorrencia de empresa_id no arquivo). Severidade rebaixada de Critica para Alta: o cruzamento exige 2+ empresas com integracao conectada e hoje medi 1 empresa, bling_tokens com 0 linhas e bitrix_oauth_tokens com 0 linhas — risco latente, nao vazamento em curso, e o furo e entre empresas (nao vale para qualquer usuario logado da mesma empresa).
- **Caminho de correção**: Passar `empresaId` (de `resolverEmpresaDoUsuario`, bitrix24-sync/index.ts:194) para getValidAccessToken/getValidToken/handleTokenRevocation e filtrar com `.eq('empresa_id', empresaId)`; devolver erro explícito de 'integração não conectada para esta empresa' em vez de pegar o token de outra. Em bitrix24-sync, remover também o fallback para `BITRIX24_ACCESS_TOKEN` (env global), que reintroduz o mesmo cruzamento. Atalho a evitar: filtrar só por `created_by`/`user_id` — o vínculo correto é a empresa, não o usuário que conectou.
- **Etapas estimadas**: 3

### ACH-ITG-03 · bling-webhook: todos os 10 INSERTs em `alertas` violam NOT NULL, o erro não é checado e o evento é marcado como processado

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/bling-webhook/index.ts:217`
- **Outros locais da mesma causa** (9): `supabase/functions/bling-webhook/index.ts:233` · `supabase/functions/bling-webhook/index.ts:245` · `supabase/functions/bling-webhook/index.ts:259` · `supabase/functions/bling-webhook/index.ts:273` · `supabase/functions/bling-webhook/index.ts:299` · `supabase/functions/bling-webhook/index.ts:312` · `supabase/functions/bling-webhook/index.ts:333` · `supabase/functions/bling-webhook/index.ts:345` · `supabase/functions/bling-webhook/index.ts:359`
- **Evidência no código**:

```
await supabase.from('alertas').insert({
  tipo: 'bling_pedido',
  titulo: `Pedido Bling #${pedidoId} → ${nome}`,
  ...
  acao_url: '/notas-fiscais', // Gap #7: fixed from /bling
});
```

- **Saída observada**:

```
select current_user, (select auth.uid()) is null, pg_get_expr(adbin,adrelid), attnotnull -> {current_user: postgres, uid_nulo: true, default_user_id: "uid()", attnotnull: true}; select tipo, count(*) from alertas where tipo like 'bling%' -> 0 linhas (de 1962 alertas no total)
```

- **Causa raiz**: `alertas.user_id` é NOT NULL com default `uid()`. O webhook escreve com service_role, onde `auth.uid()` é NULL, então o default não preenche nada e o INSERT falha com 23502. Nenhum dos 10 INSERTs captura `error` (`await supabase.from('alertas').insert({...})` sem destructuring), então o handler de `processWithIdempotency` termina sem exceção, `webhook_mark_success` roda, e o `webhook_claim` passa a devolver already_processed=true para aquele event_id. Os INSERTs também não enviam `empresa_id`, que a policy de leitura exige (`empresa_acessivel(empresa_id)`).
- **Impacto no negócio**: Nenhum aviso do Bling chega ao dono: pedido cancelado, NF-e cancelada, baixa de conta a pagar/receber e estoque mínimo são recebidos, respondidos com 200 'processed' e descartados. E como o evento fica gravado como sucesso, reenviar o webhook não recupera o aviso perdido.
- **O que a verificação adversarial achou**: Os 10 INSERTs existem (grep "from('alertas').insert" em supabase/functions/bling-webhook/index.ts -> 216, 232, 244, 258, 272, 298, 311, 332, 344, 358) e nenhum faz destructuring de `error` nem envia user_id/empresa_id. Executei no banco: alertas.user_id is_nullable=NO com column_default=`uid()`, e `select (select auth.uid()) is null` pela conexao service_role devolve true — logo o default resolve NULL e o INSERT viola 23502 em user_id. Procurei o guard que salvaria o achado e ele NAO salva: existe `trg_alertas_set_empresa BEFORE INSERT ... EXECUTE FUNCTION set_empresa_id_from_profile()`, mas li o corpo da funcao e ela so preenche empresa_id a partir de `profiles WHERE user_id = NEW.user_id` — com NEW.user_id NULL ela nao preenche nada e nao toca user_id, e o NOT NULL e checado depois dos BEFORE triggers. Confirmei a cadeia de idempotencia: supabase-js resolve (nao lanca) em erro de INSERT, o handler de processWithIdempotency retorna normalmente, _shared/webhook-idempotency.ts:120-122 chama markSuccess, e li prosrc de webhook_claim: com status='success' ela devolve already_processed=true — o evento nunca e reprocessado. O padrao correto existe em outras funcoes e o bling-webhook desvia dele: gerar-alertas/index.ts:268-276 e monitor-health/index.ts:288-289 enviam user_id explicito e checam `error`. Evidencia de producao: 2088 alertas no total, 0 com tipo like 'bling%' e 0 com user_id NULL. Nenhum teste prova o contrario: supabase/functions/bling-webhook/index.test.ts mocka globalThis.fetch devolvendo 200, entao o INSERT falso sempre 'da certo'.
- **Correção na evidência original**: Os numeros de linha do achado estao 1 linha a frente dos reais: 216, 232, 244, 258, 272, 298, 311, 332, 344, 358 (nao 217, 233, 245, ...). O problema existe nos 10 pontos. Severidade rebaixada de Critica para Alta: nao ha perda nem vazamento de dado — o unico efeito e que todo o bling-webhook responde {ok:true, processed:true} sem produzir nenhum alerta (0 de 2088 alertas sao bling) e o evento fica marcado como processado sem retry; e funcao importante totalmente quebrada, nao o fluxo financeiro principal.
- **Caminho de correção**: 1) Resolver a empresa do evento (vínculo explícito Bling↔empresa) e preencher `empresa_id` + `user_id` (ou destinatário admin/financeiro) em cada INSERT — o comentário em supabase/functions/bitrix24-sync/index.ts:185-193 descreve exatamente esse contrato e serve de referência. 2) Checar o `error` de cada INSERT e lançar `RetryableError` (padrão já usado em supabase/functions/asaas-webhook/index.ts:122) para que a falha vá ao backoff/DLQ em vez de virar sucesso. 3) Extrair um único `criarAlertaBling(supabase, {...})` para não repetir a correção 10 vezes. Atalho a evitar: tornar user_id nullable — a policy `alertas_owner_select` depende dele.
- **Etapas estimadas**: 2

### ACH-ITG-04 · whatsapp-webhook grava em coluna que não existe (`provider_message_id` em execucoes_cobranca): status de entrega/leitura nunca é atualizado

- **Severidade**: Alta · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/whatsapp-webhook/index.ts:113`
- **Evidência no código**:

```
const { error: updateError } = await supabase
  .from('execucoes_cobranca')
  .update({ status: ..., metadata: { ...rawPayload, updated_at: ... } })
  .eq('provider_message_id', messageId);
if (updateError) throw new RetryableError(`update execucoes_cobranca: ${updateError.message}`);
```

- **Saída observada**:

```
select count(*) filter (where column_name='provider_message_id') from information_schema.columns where table_name='execucoes_cobranca' -> 0 (metadata=1, destinatario=1). A coluna existe em outra tabela: src/integrations/supabase/types.ts:8568 declara historico_cobranca com provider_message_id (linha 8585), e supabase/migrations/20260518180925_*.sql:16 a adiciona em historico_cobranca.
```

- **Causa raiz**: O id de mensagem do provedor é persistido em `historico_cobranca` (RPC confirmar_envio_cobranca), não em `execucoes_cobranca`. O webhook filtra pela tabela errada, então o PostgREST devolve 42703 (coluna inexistente), o código converte em RetryableError e o evento percorre as 5 tentativas de backoff até o DLQ.
- **Impacto no negócio**: A régua de cobrança nunca sabe se o WhatsApp foi entregue ou lido: toda cobrança fica como 'enviado' para sempre e a equipe cobra de novo quem já leu (ou desiste de quem nunca recebeu). Os eventos acumulam no DLQ sem nenhum efeito útil.
- **O que a verificação adversarial achou**: Trecho existe na main de hoje, só mudou de linha: supabase/functions/whatsapp-webhook/index.ts:95-103 (`.from('execucoes_cobranca')` na 96, `.eq('provider_message_id', messageId)` na 101, `throw new RetryableError` na 103). Executei no banco de produção: `select column_name from information_schema.columns where table_schema='public' and table_name='execucoes_cobranca' order by ordinal_position` devolve 15 colunas (id, user_id, conta_receber_id, etapa, canal, status, mensagem, created_at, empresa_id, cliente_nome, destinatario, provider, cliente_id, erro_mensagem, metadata) — `provider_message_id` NÃO está entre elas. A coluna só existe em `historico_cobranca` (confirmado na mesma consulta, tipo text). Procurei guard acima e saída alternativa e não achei: o filtro vai cru ao PostgREST (42703), `updateError` virou RetryableError, e o evento cai no retry — onde o webhook-retry-worker não tem handler para source='whatsapp' (index.ts:38-58), então morre no DLQ. Atenuante que achei, e que não derruba o achado: a migration supabase/migrations/20260317001356_*.sql:181 ainda insere `provider_message_id` em execucoes_cobranca e a 20260317000817_*.sql:51-64 cria a tabela com 22 colunas incluindo-a — ou seja, o código foi escrito contra um schema que a produção nunca teve (CREATE TABLE IF NOT EXISTS sobre tabela preexistente de 15 colunas). Nenhum commit recente tocou esse ponto (último em whatsapp-webhook/index.ts não altera o filtro).
- **Correção na evidência original**: Linha citada 113 está desatualizada; na main de hoje é supabase/functions/whatsapp-webhook/index.ts:96 (tabela) e :101 (filtro). Latência medida: `integration_secrets` não tem `whatsapp_webhook_secret` (só conformidade_cron, gerar_alertas_tributarios, internal_jobs, monitor_health_cron, relatorios_tributarios_cron, send_push_notification) e `webhooks_log` está vazia (0 linhas, nenhum evento jamais reivindicado), então hoje nenhum evento real chega a esse update — a falha é determinística, mas ainda não houve perda em curso.
- **Caminho de correção**: Decidir qual tabela é a fonte de verdade do id do provedor. O caminho de menor risco é atualizar `historico_cobranca` por `provider_message_id` (coluna que existe) e, se `execucoes_cobranca` também precisar do status, ligar as duas pelo id já gravado em vez de inventar um filtro. Conferir também o `status` gravado ('lido'/'entregue') contra os valores que a UI espera — execucoes_cobranca não tem CHECK de status (consulta a pg_constraint devolveu 0 CHECKs), então um valor novo entra calado. Atalho a evitar: criar a coluna em execucoes_cobranca só para o filtro passar, deixando dois lugares com o mesmo dado.
- **Etapas estimadas**: 2

### ACH-ITG-05 · webhook-retry-worker só sabe reprocessar `asaas`: Bling, WhatsApp e Bitrix24 que falham são mortos no primeiro retry

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/webhook-retry-worker/index.ts:73`
- **Outros locais da mesma causa** (1): `supabase/functions/webhook-retry-worker/index.ts:21`
- **Evidência no código**:

```
const handler = HANDLERS[row.source];
if (!handler) {
  await markFailure(supabase, row.id, `sem handler de replay para source=${row.source}`, false);
  failed++;
  continue;
}
```

- **Saída observada**:

```
pg_get_functiondef(webhook_mark_failure): com p_retryable=false o ramo ELSE roda sempre -> INSERT INTO webhook_dlq ... + UPDATE webhooks_log SET status='dead', next_retry_at=NULL. HANDLERS em webhook-retry-worker/index.ts:21-41 tem exatamente uma chave: 'asaas'.
```

- **Causa raiz**: O mapa `HANDLERS` foi criado com um único source e nunca recebeu os outros. A falta de handler é tratada como falha definitiva (`retryable=false`), e `webhook_dequeue_retries` já mudou o status para 'processing' antes — então o primeiro ciclo do pg_cron que pega um evento 'retrying' de bling/whatsapp/bitrix24 o promove direto ao DLQ, anulando o backoff exponencial (até 5 tentativas) que o banco implementa.
- **Impacto no negócio**: Uma indisponibilidade de 1 minuto do banco ou do ERP transforma eventos recuperáveis (baixa de conta, NF-e autorizada, status de cobrança) em perda definitiva que exige intervenção manual no DLQ, mesmo com toda a infraestrutura de retry pronta e paga.
- **O que a verificação adversarial achou**: Confirmado no código atual: supabase/functions/webhook-retry-worker/index.ts:31-58 — o mapa HANDLERS tem exatamente uma chave, `asaas:` (linha 40); o ramo `if (!handler)` chama `markFailure(supabase, row.id, ..., false)` em index.ts:95-104. Executei `pg_get_functiondef` das duas RPCs: `webhook_dequeue_retries` seleciona `WHERE status IN ('pending','retrying') AND next_retry_at <= now()` sem filtrar source e já faz `SET status='processing'`; `webhook_mark_failure` com p_retryable=false entra sempre no ELSE → `INSERT INTO webhook_dlq` + `UPDATE webhooks_log SET status='dead', next_retry_at=NULL`, descartando o resto do orçamento (attempts < max_attempts) que o próprio banco havia concedido. Verifiquei que os outros sources realmente entram nessa fila: bling-webhook/index.ts:94 (`source: 'bling'`), bitrix24-webhook/index.ts:162 (`source: 'bitrix24'`) e whatsapp-webhook via processWithIdempotency com source 'whatsapp' — todos usando _shared/webhook-idempotency.ts, cujo markFailure retryable=true põe status='retrying' com next_retry_at. E o laço roda de fato: `select * from cron.job` mostra o jobid 33, schedule `* * * * *`, active=true, chamando net.http_post em /functions/v1/webhook-retry-worker. Não existe handler em _shared, nem fallback genérico, nem allowlist que poupe esses sources. O que achei e que muda a gravidade, não o fato: webhook-retry-worker/index.test.ts:88-91 codifica 'source sem handler vai direto ao DLQ' como comportamento esperado, e docs/REVISAO_PLANO_IMPLEMENTACOES_2026-09-12.md:535 já registra o item 078 ('Cobrir todas as origens no retry worker; aceite:…
- **Correção na evidência original**: Rebaixei de Alta para Media: não há perda de dado. `webhook_mark_failure` copia `payload` inteiro para `webhook_dlq` antes de marcar 'dead', e a RPC `webhook_replay` (lida via pg_get_functiondef) devolve a linha a 'pending' e resolve o item do DLQ, então o evento fica recuperável e visível ao admin — o que se perde é o retry automático com backoff, exigindo ação manual. Volume medido hoje: `webhooks_log` com 0 linhas e `webhook_dlq` com 4 linhas, todas de 2026-07-28 (2x asaas/payment_failed 'Timeout exceeded', 2x bling/sync_error 'Invalid signature'), ou seja dados de seed — nenhum tráfego real passando pelo pipeline.
- **Caminho de correção**: Registrar em HANDLERS um reenvio por source espelhando o de 'asaas' (POST para `${SUPABASE_URL}/functions/v1/<fn>` com a credencial que aquele webhook exige — token em x-webhook-token resolvido por `resolveSecret`, supabase/functions/_shared/webhook-auth.ts:89). Enquanto um source não tiver handler, chamar `markFailure(..., true)` para ele continuar reagendado em vez de morrer, e emitir alerta de source sem handler. Atalho a evitar: dar baixa com `markSuccess` no source desconhecido para 'limpar a fila' — isso apaga o evento.
- **Etapas estimadas**: 2

### ACH-ITG-06 · bitrix24-sync exportPaymentStatus percorre contas a receber de TODAS as empresas e faz uma chamada ao Bitrix por conta, sem limite nem marcação de já sincronizado

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/bitrix24-sync/index.ts:661`
- **Outros locais da mesma causa** (2): `supabase/functions/bitrix24-sync/index.ts:667` · `supabase/functions/bitrix24-sync/index.ts:637`
- **Evidência no código**:

```
const { data: contasPagas } = await supabase
  .from('contas_receber')
  .select('*')
  .not('bitrix_deal_id', 'is', null)
  .eq('status', 'pago');

for (const conta of contasPagas || []) {
```

- **Causa raiz**: `exportPaymentStatus(supabase, accessToken, userId)` não recebe `empresaId` e não chama `resolverEmpresaDoUsuario` (que o próprio arquivo usa em syncDeals/syncContacts, linha 194), rodando com service_role que ignora RLS. Além disso o loop não filtra o que já foi exportado (nenhuma coluna de controle é lida ou escrita), não espera entre chamadas e não faz backoff: o erro do Bitrix só é contado em `errors++`.
- **Impacto no negócio**: Uma sincronização pedida por um cliente escreve no CRM de todos os outros (dado financeiro de uma empresa aparece no Bitrix de outra). E como todo recebimento pago é reenviado a cada execução, o volume de chamadas cresce para sempre e bate o limite de 2 req/s do Bitrix24, derrubando a sincronização inteira em silêncio.
- **O que a verificação adversarial achou**: Trecho confere na main de hoje (HEAD 4ba245b). supabase/functions/bitrix24-sync/index.ts:637 declara `exportPaymentStatus(supabase, accessToken, userId)` — assinatura sem empresaId; :661-665 é o `.from('contas_receber').select('*').not('bitrix_deal_id','is',null).eq('status','pago')` sem nenhum `.eq('empresa_id', ...)`; :667 é o `for (const conta of contasPagas || [])`. O cliente vem de :187-188 (`SUPABASE_SERVICE_ROLE_KEY`), logo RLS não filtra. O helper existe e é usado nas outras três ações — `resolverEmpresaDoUsuario` em :194, chamado em :248 (syncDeals), :396 (syncContacts) e :534 (syncCompanies) — e só exportPaymentStatus não o chama. Também confirmei por SQL que não há coluna de controle de exportação: em information_schema.columns, contas_receber só tem `bitrix_deal_id`, `status`, `empresa_id` e `data_recebimento` entre as candidatas — nada tipo `bitrix_exportado_em`/`sync_em`. E o loop não lê nem grava controle algum (:667-690), logo cada clique reempurra STAGE_ID=WON para todos os deals pagos. Caminho exposto ao usuário: src/hooks/useBitrix24.ts:201 -> src/pages/Bitrix24.tsx:247 -> src/components/bitrix/BitrixConfigTab.tsx:94 (botão). Nenhum commit entre 2c2486f e HEAD corrigiu isto (git log 2c2486f..HEAD do arquivo: 0ec48d2, 50ceedc, 60d89bb, dedc3ac — todos de handler/schema/erro, e o código acima está intacto).
- **Correção na evidência original**: Severidade rebaixada de Alta para Media: medi em produção que o cenário não ocorre hoje nem no volume nem no isolamento. SELECT: empresas=1, contas_receber=20, contas_receber com bitrix_deal_id IS NOT NULL = 0, com bitrix_deal_id e status='pago' = 0, empresas distintas nesse filtro = 0, bitrix_sync_logs=0 (a ação nunca rodou), bitrix_oauth_tokens=0 e bitrix24_tokens=0 (OAuth do Bitrix nunca foi conectado). Ou seja: o loop é no-op hoje e o furo entre empresas é latente — só se abre quando entrar a 2a empresa com deals vinculados. O defeito de código (falta de filtro por empresa e de marcação de já exportado) está confirmado e continua valendo, só não é 'função importante dando resultado errado' hoje.
- **O que falta para fechar**: Não confirmei se existe alguma coluna de controle de exportação em contas_receber para reaproveitar; se não houver, o passo 2 exige migration (fora do modo somente leitura).
- **Caminho de correção**: 1) Passar `empresaId` para exportPaymentStatus e filtrar `.eq('empresa_id', empresaId)` (mesmo padrão de bitrix24-sync/index.ts:295 e :441). 2) Restringir o lote ao que falta: filtrar por uma marca de exportação (ex.: coluna/metadata 'bitrix_sync_em') e gravá-la após o sucesso, com `.limit()` por execução. 3) Tratar o erro de limite do Bitrix (QUERY_LIMIT_EXCEEDED) com espera e nova tentativa usando `withRetry` de supabase/functions/_shared/resilience.ts:21, que o arquivo já importa parcialmente. Atalho a evitar: colocar um `sleep` fixo no loop sem resolver o escopo por empresa — o vazamento continua e a sincronização só fica mais lenta.
- **Etapas estimadas**: 3

### ACH-ITG-07 · Chamadas ao Bitrix24 sem timeout, sem retry e sem checar response.ok, mesmo com o helper withTimeout disponível no repo

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/bitrix24-sync/index.ts:139`
- **Outros locais da mesma causa** (4): `supabase/functions/bitrix24-sync/index.ts:77` · `supabase/functions/bling-proxy/index.ts:781` · `supabase/functions/webhook-retry-worker/index.ts:27` · `supabase/functions/webhook-replay/index.ts:93`
- **Evidência no código**:

```
const response = await fetch(url.toString(), {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: body,
});

const data = await response.json();
```

- **Saída observada**:

```
grep AbortSignal|AbortController por função: bitrix24-sync/index.ts -> 0, asaas-proxy/index.ts -> 0 (usa withTimeout do helper), bling-proxy -> 1. callBitrixAPI é chamada em 8 pontos (linhas 158, 251, 399, 537, 670, 765, 771, 843), três deles dentro de loops (271, 420, 549, 667).
```

- **Causa raiz**: `callBitrixAPI` e `refreshOAuthToken` fazem `fetch` cru. O repo já tem `withTimeout`/`withRetry`/`createCircuitBreaker` em supabase/functions/_shared/resilience.ts (usados corretamente em asaas-proxy/index.ts:40-43 e bling-proxy/index.ts:976), mas bitrix24-sync só importa `respostaIntegracaoDesativada` (linha 13). Sem `response.ok`, um HTML de erro ou 502 do Bitrix faz `response.json()` lançar, e o erro vira 'Erro de conexão' genérico.
- **Impacto no negócio**: Com o Bitrix lento, a sincronização fica pendurada até o limite de execução da função e morre no meio do lote, deixando parte dos negócios atualizada e parte não — sem nenhum registro de onde parou.
- **O que a verificação adversarial achou**: O núcleo confere. supabase/functions/bitrix24-sync/index.ts:139 é `const response = await fetch(url.toString(), {...})` dentro de callBitrixAPI, seguido de `const data = await response.json()` em :144 sem nenhum teste de `response.ok` — só `if (data.error)` em :146; e :78 (o achado diz 77, off-by-one) é o `await fetch(https://${BITRIX_DOMAIN}/oauth/token/)` de refreshOAuthToken, esse sim com `if (!response.ok)` em :87. Os imports do arquivo (:1-13) trazem apenas `respostaIntegracaoDesativada` de _shared/resilience.ts, nunca withTimeout/withRetry/createCircuitBreaker — que existem no helper (resilience.ts:21 withRetry, :118 createCircuitBreaker, :161 withTimeout) e são usados de verdade em asaas-proxy/index.ts:45-50 (createCircuitBreaker + withRetry) e bling-proxy/index.ts:975-978 (withTimeout com BLING_FETCH_TIMEOUT_MS). callBitrixAPI é chamada em 8 pontos (:158, :251, :399, :537, :670, :765, :771, :843), três dentro de loops. Não achei teste nenhum cobrindo isso: grep -rln por 'bitrix24-sync|callBitrixAPI' em *.test.ts/*.spec.ts retorna vazio.
- **Correção na evidência original**: Duas das cinco localizações citadas não se sustentam e devem sair do achado. (1) webhook-retry-worker/index.ts:27 é só `const logger = createLogger(...)`; o fetch real está em :44 e ele CHECA o status — :53-56 `if (!resp.ok) { ... throw new Error('asaas replay HTTP ...') }`, e o fetch é injetável via deps (:18, :24), logo testável. (2) webhook-replay/index.ts:93 é um disparo best-effort para a própria função interna, com `catch { /* best-effort */ }` em :98-100, e o comentário em :1-3 do worker diz que pg_cron já o chama de minuto em minuto — se esse fetch falhar nada é perdido. Severidade Media mantida: o defeito real é no bitrix24-sync (fetch sem AbortSignal pode pendurar a função até o teto da plataforma, e um 502 com corpo HTML faz response.json() lançar e virar a mensagem genérica 'Erro de conexão'), mas o Bitrix não está conectado em produção (bitrix_oauth_tokens=0,…
- **Caminho de correção**: Envolver a chamada com o padrão já usado em asaas-proxy/index.ts:40-43: `circuitBreaker.run(() => withRetry(() => withTimeout((signal) => fetch(url, { ...opts, signal }), 15000)))`, checando `response.ok` antes de `json()` e só repetindo em 429/5xx. Aplicar também no refresh (linha 77) e na troca de código OAuth do Bling (bling-proxy/index.ts:781), que estão igualmente sem timeout. Atalho a evitar: empilhar `withRetry` por cima de um laço que já repete por item — o retry precisa ficar em uma única camada para não multiplicar as chamadas.
- **Etapas estimadas**: 2

### ACH-ITG-08 · Refresh de token OAuth que falha devolve credencial velha (Bling) ou cai para token estático de env (Bitrix24), sem sinalizar nada

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/bling-proxy/index.ts:871`
- **Outros locais da mesma causa** (2): `supabase/functions/bling-proxy/index.ts:889` · `supabase/functions/bitrix24-sync/index.ts:65`
- **Evidência no código**:

```
if (!res.ok) {
  log.error('Bling refresh failed:', { error_message: mensagemErro(await res.text()) });
  return token.access_token;
}
```

- **Causa raiz**: Nos dois caminhos de refresh, a falha é só logada: o Bling devolve o access_token expirado (linhas 873 e 891, inclusive no catch de rede) e o Bitrix cai para `BITRIX24_ACCESS_TOKEN` do env (bitrix24-sync/index.ts:65-72). Nenhum dos dois marca a integração como desconectada, nem cria alerta, nem distingue falha transitória (5xx/rede) de refresh_token revogado (invalid_grant), caso em que a credencial nunca mais vai funcionar.
- **Impacto no negócio**: Quando o refresh token do ERP/CRM expira ou é revogado, o sistema continua tentando com uma credencial morta e devolvendo erro genérico ao usuário por tempo indeterminado. Ninguém é avisado de que basta reconectar a integração — e, no Bling, a reconexão hoje também está quebrada (achado 1).
- **O que a verificação adversarial achou**: Confere, com as linhas deslocadas. Em supabase/functions/bling-proxy/index.ts o `if (!res.ok)` do refresh está em :872 e o retorno da credencial velha em :874 (`return token.access_token;`) — a linha 871 citada é branca, e a 889 é o caminho felizphappy (`return data.access_token` depois do update); o segundo retorno de credencial velha é :892, dentro do `catch (e)` de rede (:890-893). Em bitrix24-sync/index.ts o fallback está em :67-73 (achado diz 65-72): `const envToken = Deno.env.get('BITRIX24_ACCESS_TOKEN')` e `return envToken`, alcançado quando refreshOAuthToken devolve null (:61-64). Nenhum dos dois caminhos distingue 5xx/rede de invalid_grant, e nenhum marca a integração: grep por 'desconectad|integracao_status|status_integracao|alerta' nos dois arquivos retorna zero ocorrências. Procurei a camada acima que poderia fechar o furo e ela NÃO existe: o comentário bling-proxy/index.ts:949 promete 'auto-refresh on 401', mas blingFetch (:950-1008) só faz throw-para-retry em 429/5xx (:982) e um 401 cai no `if (!res.ok)` de :994, virando jsonResponse HTTP 400 com os detalhes do Bling (:998-1002) — não há refresh nenhum no 401, o comentário está desatualizado. withRetry também não ajudaria: resilience.ts:27 só retenta [429,500,502,503,504]. supabase/functions/health/index.ts:55 e :129 só pingam api.bling.com.br/Api/v3/ping (liveness da API pública), o que não detecta credencial nossa expirada.
- **Correção na evidência original**: Severidade rebaixada de Alta para Media porque nenhuma das duas integrações OAuth tem credencial em produção hoje: SELECT count(*) deu bling_tokens=0, bitrix_oauth_tokens=0, bitrix24_tokens=0 e bitrix_sync_logs=0 (integration_secrets tem 6 linhas, mas é outro mecanismo, não o store de OAuth que esses dois refreshes leem). Sem token gravado, getValidAccessToken (bling-proxy:828-834) devolve null antes de chegar ao refresh, e getValidToken do Bitrix já cai direto no env. Logo é defeito latente que quebra silenciosamente quando alguém conectar — não função importante falhando hoje. Achado se sustenta; o único reparo é nas linhas: 874/892 (Bling) e 67-73 (Bitrix), não 871/889/65-72.
- **Caminho de correção**: Separar os casos: em erro de rede/5xx, propagar a falha para o chamador tratar como indisponibilidade temporária; em 400/invalid_grant, marcar a integração daquela empresa como desconectada e criar alerta para admin/financeiro (com empresa_id e user_id preenchidos, ver achado 3) em vez de devolver o token velho. Remover o fallback para `BITRIX24_ACCESS_TOKEN` junto com a correção do achado 2. Atalho a evitar: apenas lançar exceção no refresh — sem o alerta e sem a marcação, o dono continua sem saber que precisa reconectar.
- **Etapas estimadas**: 2

### ACH-ITG-09 · n8n-callback: create_task sempre falha quando o n8n não manda deal_id numérico, e create_alert grava alerta invisível

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/n8n-callback/index.ts:171`
- **Outros locais da mesma causa** (2): `supabase/functions/n8n-callback/index.ts:184` · `supabase/functions/n8n-callback/index.ts:18`
- **Evidência no código**:

```
return await insertSingle(admin, 'bitrix24_activities', {
  activity_type: 'task',
  subject: asString(payload.subject) ?? asString(payload.title) ?? 'Task via n8n',
  order_id: asString(payload.order_id),
  deal_id: typeof payload.deal_id === 'number' ? payload.deal_id : null,
});
```

- **Saída observada**:

```
information_schema.columns: bitrix24_activities.deal_id -> is_nullable=NO, column_default=null; bitrix24_activities.order_id -> YES. pg_policies(alerts): alerts_tenant_select USING empresa_membro_ativo(empresa_id); alerts.empresa_id -> is_nullable=YES, default null
```

- **Causa raiz**: O código normaliza `deal_id` ausente para `null`, mas a coluna é NOT NULL — o INSERT estoura 23502, `insertSingle` relança e o callback responde 500 (o n8n vai reentregar indefinidamente o mesmo evento, sem idempotência nesta função). No `create_alert`, o INSERT não envia `empresa_id`, e como toda policy de leitura de `alerts` exige `empresa_membro_ativo(empresa_id)`, a linha com empresa_id nulo não é devolvida para nenhum usuário.
- **Impacto no negócio**: Automações do n8n que deveriam abrir tarefa só devolvem erro, e os alertas que elas criam entram no banco mas não aparecem para ninguém no sistema — trabalho de automação que parece configurado e não produz efeito.
- **O que a verificação adversarial achou**: Metade do achado se sustenta, metade cai. SUSTENTA (create_task): supabase/functions/n8n-callback/index.ts:184-190 segue gravando `deal_id: typeof payload.deal_id === 'number' ? payload.deal_id : null` e o schema (supabase/functions/n8n-callback/schema.ts:9) aceita `payload: z.record(z.unknown())` sem exigir deal_id. Confirmei no banco por information_schema.columns: bitrix24_activities.deal_id is_nullable=NO, column_default=null; e por pg_trigger não existe NENHUM trigger em bitrix24_activities que preencha o campo (a única trigger retornada na consulta foi em alerts). insertSingle (index.ts:214-220) relança o erro e o catch de createHandler responde 500 — não há processWithIdempotency em n8n-callback (grep por 'idempot' no diretório: zero ocorrências, ao contrário de whatsapp-webhook que usa webhook-idempotency.ts), então o n8n reentrega. bitrix24_activities tem 0 linhas em produção, e n8n-callback é o único escritor da tabela entre as Edge Functions. CAI (create_alert 'alerta invisível'): existe uma BEFORE INSERT trigger `trg_alerts_set_empresa` em public.alerts executando `set_empresa_id_default()`, que quando NEW.empresa_id IS NULL busca a empresa do auth.uid() e, se nula (caso do service_role), cai em `SELECT e.id FROM public.empresas ORDER BY e.created_at LIMIT 1`. Com 1 empresa em produção, o alerta recebe empresa_id válido e a policy alerts_tenant_select (USING empresa_membro_ativo(empresa_id)) devolve a linha normalmente. O auditor leu a coluna (is_nullable=YES) mas não olhou os triggers.
- **Correção na evidência original**: Linha citada errada: o insert de create_task não está em index.ts:171, está em supabase/functions/n8n-callback/index.ts:184-190 (deal_id na 189) na main 4ba245b. A segunda metade do achado (create_alert gerando alerta invisível) é falsa: trigger trg_alerts_set_empresa -> set_empresa_id_default() preenche empresa_id com a primeira empresa de public.empresas. O teste supabase/functions/n8n-callback/index.test.ts:127-152 fixa `deal_id: null` no row esperado com insert mockado, então a suíte nunca bate no NOT NULL real.
- **Caminho de correção**: 1) Exigir `deal_id` no schema Zod da ação `create_task` (hoje `payload: z.record(z.unknown())` aceita qualquer coisa) e responder 422 de contrato, em vez de deixar o banco falhar com 500 e provocar reentrega. 2) Receber e exigir `empresa_id` no payload do `create_alert`, validando que ela existe, para a linha ficar visível pelas policies de `alerts`. 3) Considerar envolver as ações em `processWithIdempotency` (_shared/webhook-idempotency.ts:110), como fazem os outros webhooks, para a reentrega do n8n não duplicar tarefas. Atalho a evitar: tornar bitrix24_activities.deal_id nullable — a coluna é a chave do vínculo com o CRM.
- **Etapas estimadas**: 2

### ACH-ITG-10 · whatsapp-webhook atribui a resposta do cliente pelo telefone sem filtrar empresa, podendo gravar no tenant errado

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/whatsapp-webhook/index.ts:126`
- **Outros locais da mesma causa** (1): `supabase/functions/whatsapp-webhook/index.ts:137`
- **Evidência no código**:

```
const { data: exec } = await supabase
  .from('execucoes_cobranca')
  .select('empresa_id, conta_receber_id')
  .eq('destinatario', from)
  .order('created_at', { ascending: false })
  .limit(1)
  .maybeSingle();
```

- **Causa raiz**: A busca usa só o telefone do remetente, com service_role (RLS ignorada), e pega a execução mais recente de qualquer empresa. O `empresa_id` é até selecionado, mas nunca usado para validar ou gravar — o insert seguinte em `asaas_audit_trail` (linha 137) leva apenas `conta_receber_id` dentro de `details`.
- **Impacto no negócio**: O mesmo telefone cadastrado por duas empresas (grupo econômico, contador, matriz/filial) faz a resposta de um cliente ser registrada contra a conta a receber da empresa errada — e o conteúdo da mensagem do cliente de A fica numa trilha de auditoria lida por admins de B.
- **O que a verificação adversarial achou**: O trecho existe, em outras linhas: supabase/functions/whatsapp-webhook/index.ts:107-115 faz `.from('execucoes_cobranca').select('empresa_id, conta_receber_id').eq('destinatario', from).order('created_at',{ascending:false}).limit(1).maybeSingle()` com o client de service_role (deps.supabase(), linha 35) — nenhum filtro de empresa, e `exec.empresa_id` de fato nunca é lido depois (grep por empresa_id no arquivo: só a linha 109, do select). O insert em asaas_audit_trail (linhas 119-123) leva apenas `conta_receber_id` dentro de details. Não achei guard acima: o webhookPipeline (linhas 42-76) só faz auth/rate-limit/parse/validate, e processWithIdempotency só deduplica o evento. Mas o enquadramento 'gravar no tenant errado' é mais fraco do que o auditor sugere, e por isso rebaixo: information_schema.columns mostra que asaas_audit_trail NÃO TEM coluna empresa_id (só action, asaas_payment_id, details, actor) — não há tenant a gravar errado; o que pode vazar é um conta_receber_id de outra empresa dentro do jsonb details, visível apenas a admin via a policy asaas_audit_admin_all (asaas_payment_id IS NULL AND has_role admin). Medi em produção: 1 empresa, 10 execucoes_cobranca todas da mesma empresa (count(DISTINCT empresa_id)=1) e asaas_audit_trail com 0 linhas — o caminho nunca disparou. O efeito é um registro de auditoria mal atribuído, sem mutação de estado financeiro.
- **Correção na evidência original**: Linhas citadas desatualizadas: o select está em supabase/functions/whatsapp-webhook/index.ts:107-115 (não 126) e o insert em 119-123 (não 137). A frase 'o insert leva apenas conta_receber_id' é verdadeira mas não por omissão do código: asaas_audit_trail não possui coluna empresa_id (verificado em information_schema.columns), então o isolamento teria de vir do filtro no select, não do insert.
- **O que falta para fechar**: Não há dados em webhooks_log (tabela vazia) para medir com que frequência o telefone é ambíguo em produção.
- **Caminho de correção**: Resolver a execução pelo id de mensagem do provedor (mesmo vínculo do achado 4, via historico_cobranca) em vez do telefone; se a busca por telefone for necessária como fallback, restringi-la à empresa da execução que originou aquele messageId e usar o `empresa_id` já selecionado para gravar/validar. Atalho a evitar: continuar pelo telefone e só adicionar `.eq('empresa_id', exec.empresa_id)` depois — a empresa viria do próprio registro escolhido ao acaso.
- **Etapas estimadas**: 1

### ACH-ITG-11 · Dois entrypoints de automação comparam o segredo de cron com `!==`, fora do guard padrão do repo

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/executar-regua-cobranca/index.ts:34`
- **Outros locais da mesma causa** (1): `supabase/functions/sefaz-dfe-dispatcher/index.ts:59`
- **Evidência no código**:

```
if (req.headers.get('x-cron-secret') !== cronSecret)
  return res({ error: 'Não autorizado' }, 401);
```

- **Saída observada**:

```
grep por comparação de header com segredo em supabase/functions (excluindo testes): sefaz-dfe-dispatcher/index.ts:59 e executar-regua-cobranca/index.ts:34 — únicos dois casos; todos os demais usam segredosIguais/exigirChamadaInterna
```

- **Causa raiz**: Ambas as funções têm `verify_jwt = false` em supabase/config.toml e validam o segredo com `!==` em vez de `segredosIguais` (_shared/auth-guard.ts:72), que é comparação de tempo constante. Também não aceitam o caminho de segredo rotacionável em `integration_secrets` que `exigirChamadaInterna` (_shared/auth-guard.ts:274) oferece, então rotacionar o segredo exige redeploy.
- **Impacto no negócio**: Endpoints públicos que disparam envio de cobrança ao cliente e consulta ao SEFAZ ficam fora do padrão de autenticação da casa: o segredo só pode ser trocado com redeploy e a comparação vaza tempo, enquanto todas as outras 100+ funções já usam o guard comum.
- **O que a verificação adversarial achou**: Confirmado por leitura direta, e o achado está subdimensionado em contagem: supabase/functions/executar-regua-cobranca/index.ts:43 (`if (req.headers.get('x-cron-secret') !== cronSecret)`) e supabase/functions/sefaz-dfe-dispatcher/index.ts:65 (mesma comparação) existem na main de hoje, ambas com verify_jwt = false (supabase/config.toml:9-10 e 135-136). segredosIguais existe em supabase/functions/_shared/auth-guard.ts:72-80 e é XOR byte a byte, e exigirChamadaInterna (auth-guard.ts:274-290) oferece o caminho rotacionável via integration_secrets em x-cron-secret — nenhuma das duas usa. Não encontrei guard acima (ambas comparam o header direto no handler, antes de qualquer client). O que derrubo é o 'únicos dois casos': existe um TERCEIRO, supabase/functions/sefaz-dfe-puxar/index.ts:549-550 (`const provided = req.headers.get('x-cron-secret'); if (!cronSecret || provided !== cronSecret)`), também com !==. Severidade Baixa está correta e não inflada: é hardening/consistência, não furo explorável — timing por byte em comparação de string sobre HTTP fica abaixo do jitter de rede, e o próprio comentário de auth-guard.ts:64-66 chama segredosIguais de 'tempo constante-ish' e assume tamanho fixo conhecido.
- **Correção na evidência original**: Linhas corrigidas: executar-regua-cobranca/index.ts:43 (não :34) e sefaz-dfe-dispatcher/index.ts:65 (não :59). O achado deve listar 3 locais, não 2: falta supabase/functions/sefaz-dfe-puxar/index.ts:549-550. A parte 'rotacionar o segredo exige redeploy' é imprecisa — os três leem Deno.env.get, e trocar o secret da função não exige novo deploy de código, só reinício do worker; o ganho real de exigirChamadaInterna é rotação sem tocar na configuração da função.
- **Caminho de correção**: Trocar as duas verificações por `await exigirChamadaInterna(req, '<chave>')` (padrão de supabase/functions/enviar-alerta-email/index.ts:28), que já faz comparação de tempo constante, aceita service_role e lê o segredo rotacionável de `integration_secrets`. Atalho a evitar: só trocar `!==` por `segredosIguais` e manter o segredo preso ao env — perde a rotação sem redeploy.
- **Etapas estimadas**: 1


---

## Infraestrutura, deploy, CI e observabilidade

13 achados confirmados · 1 refutados pela verificação adversarial.

### ACH-CI-01 · Teste de RBAC negativo dentro do gate obrigatorio e sempre pulado: os secrets existem mas nenhum workflow os injeta

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `e2e/auth/admin-rbac.e2e.ts:109`
- **Outros locais da mesma causa** (3): `e2e/auth/admin-rbac.e2e.ts:109-116` · `.github/workflows/ci.yml:557-562 (env do job e2e-critical)` · `playwright.critical.config.ts:17`
- **Evidência no código**:

```
if (!process.env.E2E_NONADMIN_EMAIL || !process.env.E2E_NONADMIN_PASSWORD) {
      testInfo.skip(true, 'E2E_NONADMIN_EMAIL/PASSWORD nao definidos');
```

- **Saída observada**:

```
github_list_actions_secrets: E2E_NONADMIN_EMAIL (created 2026-10-15T21:56:01Z), E2E_NONADMIN_PASSWORD (created 2026-10-15T21:56:02Z) existem. grep -rn "E2E_NONADMIN" .github/workflows/ -> nenhum resultado. O env do job "E2E Critical Gate" (ci.yml:557-562) passa apenas E2E_USER_EMAIL, E2E_USER_PASSWORD, SUPABASE_URL, SUPABASE_ANON_KEY, VITE_SUPABASE_PROJECT_ID. playwright.critical.config.ts:17 inclui '**/auth/admin-rbac.e2e.ts'.
```

- **Causa raiz**: O spec foi escrito para degradar com skip quando as credenciais de usuario nao-admin faltam, e as credenciais foram criadas no repositorio, mas o bloco env: do job e2e-critical nunca foi atualizado. O resultado e um skip silencioso: Playwright reporta o teste como pulado, o job fica verde e o check obrigatorio 'E2E Critical Gate' atesta uma cobertura de RBAC que nao foi exercida em nenhuma PR.
- **Impacto no negócio**: O unico teste automatico que verifica se um usuario sem perfil de administrador e barrado nas areas administrativas nunca roda. Uma regressao de permissao chega a producao com o pipeline todo verde.
- **O que a verificação adversarial achou**: O fato se sustenta, mas a linha mudou e o mecanismo apontado nao e o que opera. O guard de skip esta hoje em e2e/auth/admin-rbac.e2e.ts:127-128 e :152-153 (nao :109). Confirmei por gh api/MCP que 'E2E Critical Gate' E um required status check de main (required_status_checks.contexts traz os 8 contextos, incluindo esse) e que E2E_NONADMIN_EMAIL/E2E_NONADMIN_PASSWORD existem como secrets de repositorio (lista de 23 secrets); grep -rn NONADMIN .github/ nao devolve NADA, e o job e2e-critical (.github/workflows/ci.yml:542-579) injeta so E2E_USER_*, SUPABASE_URL, SUPABASE_ANON_KEY e VITE_SUPABASE_PROJECT_ID. O job nao declara bloco environment:, portanto um secret guardado no environment Production tambem nao chegaria ali — nao ha outra fonte da env.
- **Correção na evidência original**: Correcao do mecanismo: no gate obrigatorio o bloco nem chega ao testInfo.skip. playwright.critical.config.ts:20 tem grepInvert: /RBAC › usuario autenticado sem perfil admin|.../ e o step 'E2E critico obrigatorio' (ci.yml:569) roda exatamente -c playwright.critical.config.ts, logo o describe e filtrado antes de executar. Injetar os dois secrets no job, como o achado sugere, NAO faria o caso rodar: e preciso tirar o padrao do grepInvert tambem. Furo extra que o auditor nao viu: scripts/ci/listar-specs-quarentena.ts deriva a quarentena so do testMatch dos configs (grep por 'grepInvert' no arquivo nao devolve nada), entao admin-rbac.e2e.ts e contado como coberto por gate bloqueante enquanto seu unico bloco negativo esta excluido. Atenuantes que rebaixam a severidade de Alta para Media: o comportamento negativo JA e exercido no gate obrigatorio em outra camada —…
- **Caminho de correção**: Adicionar E2E_NONADMIN_EMAIL e E2E_NONADMIN_PASSWORD ao bloco env: do job e2e-critical em ci.yml, no mesmo formato das linhas vizinhas. Em seguida trocar o skip por falha quando CI=true: o padrao do repo para isso e scripts/ci/require-env.sh --mode fail (veja o step 'Preflight do gate Runtime RPC', ci.yml:386-397), que reprova por variavel ausente em vez de pular — chame-o como preflight do job. Atalho tentador a evitar: so adicionar o env e deixar o skip no lugar, porque a proxima rotacao de secret devolve o gate ao estado atual sem ninguem perceber.
- **Etapas estimadas**: 2

### ACH-CI-02 · Branch protection real divergente do baseline versionado (strict=false vs true) num campo que o settings-guard declara como ponto cego

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `scripts/ci/github-settings-baseline.json:11`
- **Outros locais da mesma causa** (3): `scripts/ci/github-settings-baseline.json:10-25 (strict: true)` · `scripts/ci/github-settings-baseline.json:62-71 (nao_verificavel_automaticamente)` · `.github/workflows/settings-guard.yml:54-58 (ADMIN_READ_TOKEN com fallback para…`
- **Evidência no código**:

```
"branch_protection_main": {
    "strict": true,
    "enforce_admins": true,
    "required_approving_review_count": 0,
```

- **Saída observada**:

```
github_get_branch_protection(adm01-debug/Promo_Finance_V2, main) -> "required_status_checks":{"strict":false,"contexts":[...8 contexts...]}. github_list_actions_secrets (22 nomes) nao contem SETTINGS_GUARD_TOKEN.
```

- **Causa raiz**: O baseline foi medido em 2026-11-08 com strict=true e a realidade hoje e false. O guard que deveria pegar essa regressao le branch protection com ADMIN_READ_TOKEN: ${{ secrets.SETTINGS_GUARD_TOKEN || github.token }}; o secret nao existe, entao o guard cai no GITHUB_TOKEN, recebe 403 e classifica branch protection como NAO VERIFICAVEL — exatamente o campo que regrediu. O workflow fica verde emitindo ::warning::, e o arquivo nao_verificavel_automaticamente do baseline documenta o buraco sem fecha-lo.
- **Impacto no negócio**: Com strict desligado, uma PR aprovada contra uma versao antiga da main pode ser mergeada sem revalidar contra a main atual: duas mudancas compativeis isoladamente entram juntas e quebram producao com todos os checks verdes. E o vigia de configuracao esta cego justamente nesse ponto.
- **O que a verificação adversarial achou**: Sustenta-se e esta pior do que descrito. Li o baseline: scripts/ci/github-settings-baseline.json:11 tem "strict": true, medido_em 2026-11-08. Executei github_get_branch_protection(adm01-debug/Promo_Finance_V2, main) e a realidade de hoje e required_status_checks.strict=false (os 8 contextos e enforce_admins=true continuam iguais ao baseline). A politica escrita tambem exige true: docs/agentes/github-ci.md:18 'Branch protection — strict | true | ... nao mexa no strict'. O token que fecharia o ponto cego nao existe: a lista de 23 secrets do repo nao tem SETTINGS_GUARD_TOKEN, logo .github/workflows/settings-guard.yml:58 cai em github.token (meu proprio gh api em /branches/main/protection levou 403 'Resource not accessible by integration', mesma classe de token). O caminho de saida verde esta no codigo: scripts/ci/github-settings-guard.mjs:697 loga '::warning::NAO VERIFICAVEL' e, em 805-806, quando so ha cegos, imprime o aviso e faz `return` — sai 0; o process.exit(1) da linha 808 fica inalcancavel nesse ramo. Os 5 ultimos runs agendados (ate 2026-12-01T07:37) terminaram todos 'success'.
- **Correção na evidência original**: Tres pontos a acrescentar/corrigir. (1) O settings-guard NAO e gate de PR nenhum: settings-guard.yml:17-19 dispara so em schedule '19 7 * * *' e workflow_dispatch — nao ha pull_request, portanto nao ha exit code para propagar em PR; o achado nao deve ser lido como 'gate que nao bloqueia'. (2) Mesmo que a leitura funcionasse, a auto-restauracao de strict nao rodaria: github-settings-guard.mjs:485-498 primeiro le a protection com o MESMO token administrativo (ghAdmin) e depois faz PATCH com o GITHUB_TOKEN, mas o job declara apenas permissions: contents: read / issues: write (settings-guard.yml:40-42), sem administration: write — o PATCH tambem levaria 403. (3) O canal humano que o script promete tambem esta vazio: gh api issues?state=all&per_page=100 filtrando os que nao sao PR devolve ZERO issues no repo, ou seja a issue [settings-guard] que deveria carregar o ponto cego nao existe; o…
- **Caminho de correção**: Duas mudancas independentes. (a) Decidir e alinhar: se strict deve ser true, religar em Settings -> Branches e manter o baseline; se false e intencional, atualizar scripts/ci/github-settings-baseline.json no mesmo PR, como o proprio cabecalho do arquivo manda ("Toda mudanca nestes campos atualiza ESTE arquivo no mesmo PR"). (b) Criar o secret SETTINGS_GUARD_TOKEN (PAT fine-grained, administration:read, so este repo) para o guard parar de reportar ponto cego — o comentario em settings-guard.yml:54-58 ja descreve o escopo exato. Atalho tentador a evitar: editar o baseline para "strict": false sem decidir a politica, o que transforma a regressao em norma. Mudanca em branch protection e secret fica em PR aberta para o dono (AGENTS.md secao 6.6).
- **Etapas estimadas**: 2

### ACH-CI-03 · Segredos de producao (string de conexao do Postgres e service_role key) sao secrets de repositorio, nao do environment Production

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `.github/workflows/ci.yml:779`
- **Outros locais da mesma causa** (4): `.github/workflows/ci.yml:301, 315, 330, 349, 367, 421 (secrets.PROD_DB_URL em job sem…` · `.github/workflows/ci.yml:778-779 (service_role key em curl, job sem environment)` · `.github/workflows/prod-migrate.yml:81 e functions-deploy.yml:138 (environment declarado,…` · `github_list_environment_secrets Production=1, Production-Ops=0`
- **Evidência no código**:

```
curl -fsS -X POST "${{ secrets.SUPABASE_URL }}/functions/v1/webhook-simulator" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}" \
```

- **Saída observada**:

```
github_list_actions_secrets: total_count=22, inclui PROD_DB_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ACCESS_TOKEN, PROMO_GIFTS_SUPABASE_SECRET_KEY, SINGU_SUPABASE_SECRET_KEY. github_list_environment_secrets(Production): total_count=1 (SUPABASE_DB_PASSWORD). github_list_environment_secrets(Production-Ops): total_count=0. grep "environment:" .github/workflows/ci.yml -> nenhum resultado (nenhum job de ci.yml tem environment).
```

- **Causa raiz**: AGENTS.md secao 5 exige que secrets de producao vivam no environment Production. Na pratica so SUPABASE_DB_PASSWORD esta lá; PROD_DB_URL (13 usos) e SUPABASE_SERVICE_ROLE_KEY estao no nivel do repositorio. Secret de repositorio e injetavel por qualquer workflow, em qualquer job, inclusive um workflow novo adicionado numa PR, e os jobs de ci.yml que os consomem nao declaram environment nenhum — logo nao ha gate de aprovacao nem restricao de branch protegendo o acesso. Os workflows que declaram environment: Production-Ops (prod-migrate, functions-deploy, supabase-admin-ops) ganham o gate de aprovacao mas leem os mesmos secrets de repositorio.
- **Impacto no negócio**: A senha de acesso direto ao banco de producao e a chave que ignora todas as regras de isolamento por empresa ficam ao alcance de qualquer automacao do repositorio, sem aprovacao. Uma PR que adicione um workflow aparentemente inocente pode usa-las.
- **O que a verificação adversarial achou**: Fatos confirmados ao vivo por mim. github_list_actions_secrets(adm01-debug/Promo_Finance_V2) = 23 secrets de repositorio, incluindo PROD_DB_URL (updated 2026-11-13) e SUPABASE_SERVICE_ROLE_KEY (2026-09-05). github_list_environment_secrets: Production = 1 (SUPABASE_DB_PASSWORD), Production-Ops = 0. `grep -n "environment:" .github/workflows/ci.yml` retorna exit 1 (nenhum job de ci.yml declara environment) — logo os 7 usos de secrets.PROD_DB_URL (ci.yml:301,315,330,349,367,421 + preflight 298) e o service_role de ci.yml:779 sao lidos sem gate de aprovacao. Os 8 workflows com environment sao migration-ledger:21, prod-migrate:86, supabase-linter:50, contexto:205, inventario-estado:88, functions-deploy:147, supabase-admin-ops:50 — todos leem os mesmos secrets de nivel de repositorio. A regra da AGENTS.md secao 5 esta de fato descumprida.
- **Correção na evidência original**: Severidade rebaixada de Alta para Media por tres coisas que o auditor nao checou. (1) O destino que a AGENTS.md prescreve nao protege nada: github_list_environments mostra Production com "protection_rules":[] e "deployment_branch_policy":null — e o proprio doc do repo admite isso em docs/agentes/github-ci.md:26 ("`Production` e `Preview` sem protecao"). O unico environment com revisor obrigatorio e Production-Ops (protection_rules: required_reviewers=adm01-debug + branch_policy protected_branches=true), e ele tem 0 secrets. Cumprir a regra ao pe da letra moveria os secrets para um environment sem gate algum: ganho real ~zero. (2) O uso do service_role em ci.yml:779 esta dentro do job post-merge-audit, cujo `if` (ci.yml:771) e `github.ref == 'refs/heads/main' && github.event_name == 'push' && vars.ENABLE_PRODUCTION_SIMULATION_AUDIT == 'true'` — esse step nunca roda em pull_request, nem…
- **Caminho de correção**: Mover PROD_DB_URL e SUPABASE_SERVICE_ROLE_KEY para o environment Production (e os de ops para Production-Ops), depois adicionar environment: Production ao job quality-gate e environment: Production-Ops ao post-merge-audit — supabase-linter.yml:50 e o arquivo de referencia de como este repo declara isso. Fazer na ordem inversa derruba o CI: criar o secret no environment antes de remover do repositorio. Atalho tentador a evitar: duplicar o secret nos dois niveis e deixar assim, porque o do repositorio continua valendo para qualquer workflow e a rotacao passa a ter dois lugares para esquecer. Mexer em secret/environment e item de PR aberta para o dono (AGENTS.md secao 6.6).
- **Etapas estimadas**: 2

### ACH-CI-04 · Tres detectores de drift nunca conseguem abrir a PR que sao sua unica forma de avisar: Actions esta sem permissao de criar pull request

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `.github/workflows/schema-drift.yml:132`
- **Outros locais da mesma causa** (3): `.github/workflows/schema-drift.yml:102-147` · `.github/workflows/estado-real.yml:121-160` · `.github/workflows/rfb-upstream-watch.yml:113-129`
- **Evidência no código**:

```
elif grep -q "GitHub Actions is not permitted to create or approve pull requests" "$GH_ERR"; then
            cat "$GH_ERR" >&2
            echo "::warning::Nao foi possivel criar PR automaticamente. Branch '$BRANCH' publicada."
```

- **Saída observada**:

```
github_get_workflow_permissions(adm01-debug/Promo_Finance_V2) -> {"default_workflow_permissions":"read","can_approve_pull_request_reviews":false}
```

- **Causa raiz**: Os tres workflows agendados (schema-drift, estado-real, rfb-upstream-watch) detectam o drift, fazem push da branch e tentam gh pr create. Com 'Allow GitHub Actions to create and approve pull requests' desligado ao vivo, a chamada falha sempre, o codigo cai no ramo de degradacao e grava um ::warning:: mais um bloco no $GITHUB_STEP_SUMMARY de um run agendado. Nao ha issue, nao ha check vermelho, nao ha notificacao: o unico canal de saida e um resumo que ninguem abre. A degradacao foi bem escrita, mas e o caminho de 100% dos runs, nao a excecao.
- **Impacto no negócio**: Tipos TypeScript dessincronizados do banco, documentos de CI desatualizados e divergencia das tabelas da Receita Federal sao detectados semanalmente e o aviso morre dentro do log do GitHub. O sistema parece saudavel enquanto o drift acumula.
- **O que a verificação adversarial achou**: O mecanismo existe e esta ativo hoje, com evidencia que eu levantei. github_get_workflow_permissions: {"default_workflow_permissions":"read","can_approve_pull_request_reviews":false}. Os tres steps usam GITHUB_TOKEN para o `gh pr create` (schema-drift.yml:105 GH_TOKEN=secrets.GITHUB_TOKEN; estado-real.yml:123 idem; rfb-upstream-watch.yml:122 github.token), nunca um PAT — entao a restricao se aplica de fato. Prova viva: github_list_branches mostra automation/estado-real com commit de 2026-12-01T06:29:50Z ("chore(docs): estado real do CI e das edge functions [auto]") e automation/rfb-upstream-watch de 2026-11-30T09:32:57Z, enquanto a listagem de PRs abertas (github_graphql, 11 PRs: 10 dependabot + #653) nao tem nenhuma PR vinda de automation/*. A branch e publicada, a PR nunca nasce, o ramo de degradacao (estado-real.yml:144-158, schema-drift.yml:126-147) e o caminho de 100% das runs.
- **Correção na evidência original**: Duas correcoes que rebaixam o achado de Alta para Media. (1) O titulo esta errado para 1 dos 3: rfb-upstream-watch.yml:80-95 abre ou comenta uma ISSUE rotulada `rfb-upstream` ANTES de tentar a PR, e ela existe aberta — github_graphql issues(OPEN): #534 "RFB upstream mudou — revisar docs/receitafederal/VERSOES_RFB.md", label rfb-upstream, criada 2026-11-23. Para esse workflow a PR e so o commit do state file de baseline; o aviso chega. Sobram 2 detectores sem canal (estado-real e schema-drift), nao 3. (2) A permissao desligada nao e descuido: scripts/ci/github-settings-baseline.json registra `workflow_permissions: {default_workflow_permissions: "read", can_approve_pull_request_reviews: false}` como o perimetro ESPERADO, medido ao vivo em 2026-11-08, e settings-guard.yml roda diariamente (cron '19 7 * * *') comparando a realidade com esse baseline e abrindo issue [settings-guard] em…
- **Caminho de correção**: Escolher um dos dois caminhos e aplicar aos tres workflows de uma vez, porque a causa raiz e unica. (a) Habilitar Settings -> Actions -> General -> Allow GitHub Actions to create and approve pull requests e atualizar can_approve_pull_request_reviews em scripts/ci/github-settings-baseline.json:41-45 no mesmo PR. (b) Se a permissao deve continuar desligada por politica, trocar o ramo de degradacao por abertura/atualizacao de issue com dedupe — o padrao ja existe no repo em .github/workflows/settings-guard.yml (issue [settings-guard]) e em rfb-upstream-watch.yml:89 (gh label create). Atalho tentador a evitar: fazer o job falhar (exit 1) no ramo de degradacao, que transforma um aviso silencioso em run vermelho recorrente sem endereco e treina todos a ignorar.
- **Etapas estimadas**: 2

### ACH-CI-05 · Quatro gates de seguranca de banco do check obrigatorio ficam verdes sem rodar quando PROD_DB_URL falta — por desenho, via --mode summary

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: EXECUTADO
- **Onde**: `.github/workflows/ci.yml:372`
- **Outros locais da mesma causa** (4): `.github/workflows/ci.yml:298-313 (preflight em --mode summary)` · `.github/workflows/ci.yml:308, 325, 341, 364, 419, 426 (if: available == 'true')` · `.github/workflows/ci.yml:372-384 (fallback que nao falha)` · `scripts/ci/require-env.sh:109-124`
- **Evidência no código**:

```
- name: Registrar gates de banco como inconclusivos sem PROD_DB_URL
        if: ${{ steps.db_url_preflight.outputs.available != 'true' }}
        run: |
          {
            echo "### Gates dependentes de PROD_DB_URL"
```

- **Saída observada**:

```
github_list_actions_secrets confirma que PROD_DB_URL existe hoje (created 2026-11-13), portanto os gates rodam neste momento; o buraco e latente, ativado por qualquer rotacao, renomeacao ou remocao do secret.
```

- **Causa raiz**: O preflight usa scripts/ci/require-env.sh --mode summary --output available, que por contrato sai 0 mesmo com variavel ausente (require-env.sh:109-124) e apenas grava available=false. Os quatro gates seguintes carregam if: available == 'true' e o passo de fallback so escreve texto no step summary. Como 'Quality Gate & Tests' e um dos 8 required status checks, perder o secret converte quatro gates de seguranca (drift de schema/policies, pgTAP dos catalogos tributarios, governanca de retencao e privilegios das funcoes SECURITY DEFINER de observabilidade) em aprovacao silenciosa, sem nenhum sinal vermelho.
- **Impacto no negócio**: Basta a credencial do banco expirar para que o pipeline continue dando merge liberado enquanto quatro verificacoes de seguranca e integridade fiscal param de existir. Ninguem e avisado: o texto fica num resumo de execucao.
- **O que a verificação adversarial achou**: Sustenta-se, e eu executei a prova. Rodei `env -u DATABASE_URL bash scripts/ci/require-env.sh --label "Quality Gate — PROD_DB_URL" --mode summary --output available DATABASE_URL`: saida `::warning::... variavel ausente (DATABASE_URL)`, EXIT=0 e GITHUB_OUTPUT com `available=false` — confirmando o contrato de require-env.sh:109-124 (o `if [ "$mode" = "fail" ]` final e falso, o script termina em 0). Os quatro gates carregam `if: steps.db_url_preflight.outputs.available == 'true'` e sao pulados: Observability privileges guard (ci.yml:313), pgTAP dos catalogos tributarios (328), Gate #35 retencao (347), Gate #26 drift de schema/policies (365) — mais o export de privilegios (419) e o artifact (426). O unico substituto, ci.yml:372-384, so escreve texto em $GITHUB_STEP_SUMMARY e nao altera o status. E "Quality Gate & Tests" e required de verdade: github_get_branch_protection(main) lista os 8 contexts com "Quality Gate & Tests" entre eles e `enforce_admins.enabled: true`. Nenhum outro check obrigatorio cobre o furo — o unico que falha fechado por secret ausente e o Supabase DB Linter, e so para SUPABASE_DB_PASSWORD, nao para PROD_DB_URL.
- **Correção na evidência original**: Numeros de linha do auditor derivaram um pouco (os `if` reais estao em ci.yml:313, 328, 347, 365, 419, 426, nao 308/325/341/364; o step de fallback e 372-384, confirmado). Dois pontos que o auditor nao levantou e que eu checo em favor do achado: (a) o idioma de falhar fechado JA existe no repo, em supabase-linter.yml:151-155 ("Fail when linter skipped (missing password)" -> `exit 1`) usando o mesmo `--mode summary --output available` logo acima (linha 140-149), guardado por `github.actor != 'dependabot[bot]' && !github.event.pull_request.head.repo.fork`; ou seja, o remedio correto esta escrito a 100 linhas de distancia e nao foi aplicado em ci.yml; (b) a razao de existir o modo mole e legitima e o auditor nao a nomeou: runs de dependabot e de fork nao recebem secrets (comentario em ci.yml:386-387), entao um fail cru derrubaria as 10 PRs de dependabot abertas no check obrigatorio — a…
- **Caminho de correção**: Trocar o preflight de --mode summary para --mode fail no job quality-gate, exatamente como o step 'Preflight do gate Runtime RPC' (ci.yml:386-397) ja faz para SUPABASE_URL/ANON_KEY/E2E_*: e o padrao do proprio repo e nao precisa de script novo. Se a tolerancia tiver de existir para PR de fork/dependabot, condicione-a ao mesmo guard usado nas linhas 387 e 399 (github.actor != 'dependabot[bot]' && !fork) em vez de a presenca do secret, para que a ausencia inesperada reprove. Atalho tentador a evitar: deixar como esta porque 'o secret existe hoje' — e precisamente o tipo de gate que falha aberto na pior hora, quando a credencial e rotacionada.
- **Etapas estimadas**: 1

### ACH-CI-06 · Os 289 arquivos de teste de src/ nunca passam por type-check, e o tsconfig usado pelo gate 'types' do maintenance tem strict:false e noImplicitAny:false

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `tsconfig.json:29`
- **Outros locais da mesma causa** (5): `tsconfig.json:29-40 (exclude dos testes)` · `tsconfig.e2e.json:19 (include sem src)` · `tsconfig.app.json:16 e :25 (noImplicitAny:false, strict:false)` · `scripts/maintenance/config.json:4 e :10-18 (gate "types" aponta para tsconfig.app.json)` · `.github/workflows/ci.yml:435 e :448 (type-check e type-check:e2e, nenhum cobre testes de…`
- **Evidência no código**:

```
"exclude": [
    "node_modules",
    "dist",
    "e2e",
    "**/__tests__/**",
```

- **Saída observada**:

```
find src -name "*.test.ts" -o -name "*.test.tsx" | wc -l -> 289. node node_modules/typescript/bin/tsc -p tsconfig.json --listFilesOnly -> 3548 linhas; grep -cE "\.(test|spec)\.tsx?$" -> 0; grep -c "/Promo_Finance_V2/src/" -> 1769. tsconfig.e2e.json:19 include = ["e2e", "scripts/**/*.ts", "playwright.config.ts", "playwright.*.config.ts"] — nao cobre src. tsconfig.app.json:16,25 -> "noImplicitAny": false, "strict": false; scripts/maintenance/config.json:4 e :15 usam tsconfig.app.json no gate "types".
```

- **Causa raiz**: tsconfig.json tem include:["src"] e exclude com **/__tests__/**, **/*.test.ts(x), **/*.spec.ts(x) e src/test/**; vitest transpila com esbuild, que apaga tipos sem verificar. O resultado e o mesmo problema que o cabecalho de tsconfig.e2e.json:5-10 descreve e resolve para e2e/ ("um CNPJS.EMITENTE que nao existe vira undefined em silencio e a assercao passa a comparar com nada") — a correcao cobriu e2e/ e scripts/ e deixou os 289 testes de src/ de fora. Em paralelo, tsconfig.app.json, que e o arquivo apontado pelo gate "types" do fluxo maintenance, tem strict:false e noImplicitAny:false: um type-check que aprova praticamente qualquer coisa, inclusive o `any` implicito que o AGENTS.md proibe.
- **Impacto no negócio**: A suite de 2689 testes e a principal evidencia de que o sistema funciona, e os proprios arquivos de teste nao sao verificados: um teste que compara com um campo que nao existe passa e da uma garantia falsa. O comando de manutencao que anuncia checar tipos usa a configuracao mais permissiva do repositorio.
- **O que a verificação adversarial achou**: Sustenta-se, e consegui produzir a prova que o auditor nao tinha: os erros existem de fato. tsconfig.json:29-39 exclui **/__tests__/**, *.test.ts(x), *.spec.ts(x) e src/test/** com include:["src"] (linha 40); rodei `tsc -p /home/user/Promo_Finance_V2/tsconfig.json --listFilesOnly | grep -cE "\.(test|spec)\.tsx?$"` -> 0 arquivos de teste no programa. tsconfig.e2e.json:19 cobre e2e/ e scripts/ e nao src. vitest.config.ts nao tem a opcao typecheck (grep "typecheck" nos dois configs do Vite -> nada), e nenhum passo do ci.yml roda tsc sobre testes de src (ci.yml:435 type-check, :440 type-check:strict, :448 type-check:e2e). Executei o type-check que falta, com o mesmo tsconfig.json e apenas o exclude dos testes removido (copia instalada em scratchpad/proj): 23 erros TS, TODOS em arquivos de teste, 0 em codigo de producao. Entre eles exatamente o sintoma que o cabecalho de tsconfig.e2e.json:5-10 descreve: src/lib/tributario/__tests__/icms-overlay-mva-fuzz.test.ts(232,36) TS2551 'protocoloId' nao existe em ResolucaoMvaSt ("Did you mean 'protocolo'?") — li o trecho em /home/user/Promo_Finance_V2/src/lib/tributario/__tests__/icms-overlay-mva-fuzz.test.ts:231-238: `resolucao.protocoloId` e sempre undefined, entao `entradas` fica [] e a checagem de casamento de UFs signatarias do fuzz test nunca testa o que diz testar. Tambem sefaz-sem-status-fabricado.test.ts(46,5) passa 'checkInterval' inexistente em AutoContingencyConfig, e 3 suites de NFe montam ContingencyState/NotaFiscal sem campos obrigatorios.
- **Correção na evidência original**: Duas correcoes na redacao do auditor. 1) O strict:false/noImplicitAny:false NAO afeta o CI: o passo "Type check" (ci.yml:435) roda `tsc --noEmit`, que usa tsconfig.json, e esse tem strict:true (tsconfig.json:24); tsconfig.app.json:16,25 so e usado pelo gate "types" do fluxo local scripts/maintenance/config.json:10-18. O CI ainda tem um gate extra que o auditor nao citou (ci.yml:440, scripts/ci/typecheck-strict-baseline.sh, ratchet de strictNullChecks sobre tsconfig.json). 2) O numero de testes mudou: hoje a contagem relevante e 23 erros de tipo escondidos; o pior deles e icms-overlay-mva-fuzz.test.ts:232.
- **O que falta para fechar**: Nao pude contar os erros de tipo reais dos testes: o tsc desta sandbox para em "error TS2688: Cannot find type definition file for 'vitest/globals'" porque node_modules esta incompleto (proxy npm 403/429).
- **Caminho de correção**: Duas mudancas independentes. (a) Criar um tsconfig.test.json nos moldes exatos de tsconfig.e2e.json (extends ./tsconfig.json, include dos testes de src, types de vitest) e adicionar o step correspondente em ci.yml logo abaixo da linha 448; se o volume de erros for alto, usar o mesmo ratchet de scripts/ci/typecheck-strict-baseline.sh em vez de bloquear tudo de uma vez. (b) Alinhar tsconfig.app.json com tsconfig.json (strict:true, sem noImplicitAny:false) ou, se ele existir so por heranca do scaffold, apontar scripts/maintenance/config.json para tsconfig.json e tsconfig.e2e.json. Atalho tentador a evitar: simplesmente remover as linhas de exclude de tsconfig.json — isso joga os testes dentro do type-check bloqueante e do programa do baseline de strictNullChecks no mesmo commit, com erro em massa e sem ratchet.
- **Etapas estimadas**: 2

### ACH-CI-07 · CSP de producao permite unsafe-inline e unsafe-eval em script-src, e nenhum gate de CI valida vercel.json

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: RASTREADO
- **Onde**: `vercel.json:40`
- **Outros locais da mesma causa** (3): `vercel.json:38-41 (script-src)` · `vercel.json:40 (style-src 'unsafe-inline' — risco menor, tipico de CSS-in-JS)` · `nenhum arquivo em .github/workflows/ referencia vercel.json`
- **Evidência no código**:

```
"value": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.supabase.co https://*.lovable.app https://*.lovable.dev https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' ...
```

- **Causa raiz**: O cabecalho de CSP esta completo em quase tudo (HSTS com preload, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, object-src 'none', frame-ancestors 'self', base-uri 'self'), mas script-src carrega 'unsafe-inline' e 'unsafe-eval', o que neutraliza a principal protecao da CSP: com os dois presentes, script injetado inline executa normalmente e a politica vira documentacao. O build e Vite com @vitejs/plugin-react-swc e minify oxc, que nao precisa de eval em producao; 'unsafe-eval' tende a ser heranca do modo de desenvolvimento. Nao existe nenhum gate no CI que leia vercel.json, portanto a politica nunca foi reavaliada: nao ha teste, lint ou verificacao de cabecalho em nenhum dos 21 workflows.
- **Impacto no negócio**: Num sistema financeiro multi-empresa, a camada que deveria impedir que um XSS execute script no navegador do usuario esta desativada na pratica. Um unico ponto de injecao em qualquer tela permite ler a sessao e agir como o usuario logado.
- **O que a verificação adversarial achou**: Li vercel.json:39-40 na main de hoje (HEAD 4ba245b): o header Content-Security-Policy traz literalmente "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.supabase.co https://*.lovable.app https://*.lovable.dev" — os dois tokens continuam la, e com os dois presentes script inline injetado executa, o que anula a parte anti-XSS da politica (o resto do header esta solido: object-src 'none', frame-ancestors 'self', base-uri 'self', HSTS com preload). A segunda metade do achado tambem se sustenta: grep de "vercel.json" em .github/workflows/ retorna so contexto.yml:502 e inventario-estado.yml:179, que ESCREVEM um vercel.json proprio para o publish em outra branch (com ignoreCommand) — nenhum workflow le ou valida o vercel.json da raiz; grep de "Content-Security-Policy|script-src" em *.ts/*.tsx/*.mjs/*.js/*.yml (fora node_modules) nao retorna nenhum teste, lint ou assercao, e e2e/ nao verifica cabecalho nenhum. Nao achei guard em camada acima: a CSP vem exclusivamente do vercel.json servido pela Vercel.
- **Correção na evidência original**: Duas correcoes no achado. (1) O trecho citado esta desatualizado: "https://cdn.jsdelivr.net" NAO esta mais em script-src — foi removido no commit 40f4863 ("fix: modo alto contraste nao aplicava nada + remove host CSP nao usado", #641), unico commit recente em vercel.json; os hosts atuais sao supabase.co, lovable.app e lovable.dev. O defeito (unsafe-inline + unsafe-eval) permanece. (2) Os dois tokens nao sao equivalentes para a correcao: 'unsafe-inline' e load-bearing hoje porque index.html:48-60 tem um <script> inline que aplica o tema antes do React montar — tirar o token sem hash/nonce quebra o boot visual; 'unsafe-eval' e que e heranca pura (Vite + plugin-react-swc + minify oxc nao usam eval no bundle de producao). Nao consegui EXECUTAR a verificacao do header servido: curl -I https://app.promo-finance.com foi recusado pelo proxy desta sessao (403, host nao liberado), por isso modo…
- **O que falta para fechar**: Nao confirmei em producao quais scripts inline existem nem se algo depende de eval: mcp__Vercel__list_projects devolveu zero projetos (com e sem slug juca1), entao nao inspecionei o deploy.
- **Caminho de correção**: Remover 'unsafe-eval' primeiro, que e a parte provavelmente desnecessaria: subir uma PR so com isso e verificar o deploy de preview com o console do navegador (o repo tem Playwright e MCP de browser para isso). Depois atacar 'unsafe-inline' com nonce ou hash: index.html e o unico HTML do projeto, entao o inventario de scripts inline e pequeno — leia index.html antes de decidir. Fechar com um gate barato que leia vercel.json e reprove a reintroducao, no padrao dos gates node de scripts/ci/ (ex.: scripts/ci/check-colunas-select.mjs tem a estrutura de script + teste unitario que o CI ja executa). Atalho tentador a evitar: tirar as duas diretivas no mesmo commit e confiar no build local — se algum script inline quebrar, quebra em producao, porque nenhum teste atual exercita a CSP.
- **Etapas estimadas**: 3

### ACH-CI-08 · O vigia de falhas de cron encerra o alerta critico no mesmo instante em que o cria quando o job tem qualquer sucesso posterior: falha intermitente e invisivel

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/migrations/20260905130000_fix_notify_performance_alert_destino.sql:23`
- **Outros locais da mesma causa** (3): `public.watch_cron_failures(integer,integer) — CTE ultimo_ok e CTE fechados` · `cron.job jobid=30 cron-failure-watch ('10 * * * *', SELECT…` · `public.performance_alerts — linhas com created_at = resolved_at`
- **Evidência no código**:

```
WHERE a.source = 'cron'
      AND a.resolved_at IS NULL
      AND a.alert_key IN ('job_failed:' || u.jobname, 'job_stale:' || u.jobname, 'job_never_ran:' || u.jobname)
      AND u.ok_em > a.created_at
```

- **Saída observada**:

```
SELECT em public.performance_alerts WHERE source='cron': alert_key='job_failed:webhook-retry-worker-1min' reason='Automacao "webhook-retry-worker-1min" falhou 5 vez(es) nos ultimos 90 min' created_at=2026-11-16T14:10:00.251358 resolved_at=2026-11-16T14:10:00.251358 — identicos, ou seja, criado e encerrado na mesma transacao. pg_get_functiondef(watch_cron_failures(int,int)): o CTE ultimo_ok usa max(d.end_time) de qualquer execucao 'succeeded' do jobname, sem recortar pela janela de lookback.
```

- **Causa raiz**: watch_cron_failures() faz, numa unica transacao: (1) INSERT do alerta de falha e (3) UPDATE de auto-encerramento. O passo 3 compara a.created_at com o ultimo sucesso de qualquer epoca daquele jobname. Para um job de 1 minuto, o ultimo sucesso e sempre mais recente que o alerta recem-criado, entao o alerta nasce com resolved_at preenchido. Falha intermitente — justamente a classe que precede a queda — some do painel. O alerta da regua de cobranca so permanece aberto porque aquele job nunca teve sucesso nenhum.
- **Impacto no negócio**: O painel de automacoes mostra tudo resolvido mesmo quando um worker falha varias vezes por hora. A degradacao de webhooks, retentativas e despacho fiscal fica fora do radar ate parar de vez.
- **O que a verificação adversarial achou**: Confirmei no banco de producao, com dado mais novo que o do auditor. pg_get_functiondef(public.watch_cron_failures(integer,integer)) mostra o passo 3 com "AND u.ok_em > a.created_at" sobre o CTE ultimo_ok = max(d.end_time) de TODA execucao succeeded, no mesmo transacao que acabou de inserir o alerta (passo 1 e passo 3 sao statements distintos da mesma funcao, logo o UPDATE ve a linha recem-inserida). SELECT em public.performance_alerts WHERE source='cron' devolve a linha alert_key='job_failed:webhook-retry-worker-1min', severity='critical', created_at=2026-11-29T03:10:00.100201+00 e resolved_at=2026-11-29T03:10:00.100201+00 — identicos ao microssegundo, resolved_reason='Automacao "webhook-retry-worker-1min" executou com sucesso em 29/11/2026 03:10'. Ou seja: o alerta critico nasceu encerrado em 29/11, depois da varredura, entao ninguem corrigiu isso na main. Efeito confirmado no front: get_performance_alerts(p_days,p_severity,p_source,p_incluir_resolvidos) filtra "COALESCE(p_incluir_resolvidos,false) OR a.resolved_at IS NULL" e PerformanceAlertsPanel.tsx:79 chama com incluirResolvidos=false por padrao — o alerta nao aparece na lista aberta. ON CONFLICT (source, alert_key, alert_hour) DO NOTHING impede novo alerta na mesma hora, entao o ciclo se repete de hora em hora sem nunca deixar um alerta aberto.
- **Correção na evidência original**: Tres correcoes. (1) O arquivo:linha esta errado: supabase/migrations/20260905130000_fix_notify_performance_alert_destino.sql existe, mas a linha 23 e a atribuicao da anon key dentro de notify_performance_alert_trigger — esse arquivo nao contem watch_cron_failures em nenhuma linha (grep -rln 'watch_cron_failures' supabase/migrations/ nao o lista). A definicao com os CTEs ultimo_ok/fechados esta em supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:4447-4461 (e, mais antiga, em 20260728112139_...sql:120-131); a versao que roda e a do banco. (2) A causa_raiz esta mecanicamente errada: 'o ultimo sucesso e sempre mais recente que o alerta' nao se sustenta, porque created_at tem default now() = inicio da transacao e todo sucesso anterior tem end_time < now(). O que de fato ocorre e uma corrida: o vigia (cron.job 30, '10 * * * *') e os jobs de 1 minuto sao disparados pelo…
- **Caminho de correção**: Restringir o auto-encerramento a sucesso ocorrido depois do fim da janela de falhas, nao depois do created_at do alerta: no CTE ultimo_ok, considerar apenas execucoes 'succeeded' com end_time > a ultima falha daquele jobname (a funcao ja calcula max(d.end_time) das falhas no CTE falhas, entao o dado esta a mao). Alternativa equivalente: separar a execucao em duas transacoes/chamadas, encerrando so na rodada seguinte. Alterar funcao em producao exige DDL e arquivo em supabase/migrations/ com timestamp estritamente crescente conferido por SELECT max(version), nunca supabase_apply_migration (AGENTS.md secao 4), e a PR fica aberta para o dono (secao 6.6). Atalho tentador a evitar: desligar o passo 3 de encerramento — o repo o criou de proposito para o alerta nao virar ruido permanente; o defeito e o critério, nao a existencia do encerramento.
- **Etapas estimadas**: 1

### ACH-CI-09 · Quatro verificacoes que rodam em toda PR nao sao required status checks: CodeQL, Dependency Review, actionlint e Automacao local

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `.github/workflows/dependency-review.yml:34`
- **Outros locais da mesma causa** (5): `.github/workflows/dependency-review.yml:21 e :34` · `.github/workflows/codeql.yml:36` · `.github/workflows/actionlint.yml:33` · `.github/workflows/automation-local.yml:24` · `scripts/ci/github-settings-baseline.json:16-25 (lista de required_status_checks)`
- **Evidência no código**:

```
uses: actions/dependency-review-action@38ecb5b593bf0eb19e335c03f97670f792489a8b # v4
        with:
          # Bloquear qualquer vulnerabilidade (low -> critical)
          fail-on-severity: low
```

- **Saída observada**:

```
github_get_branch_protection contexts = ["Supabase DB Linter","Quality Gate & Tests","E2E Critical Gate","Integration tests (edge functions live)","E2E Financeiro (offline)","E2E Destructive Logout","Varredura de segredos (gitleaks)","Unit tests (offline, deterministic)"] e required_pull_request_reviews ausente (0 aprovacoes). Nomes de job ausentes dessa lista que rodam em pull_request: "Dependency Review" (dependency-review.yml:21, on: pull_request), "Analyze TypeScript" (codeql.yml:36, on: pull_request com paths src/** e supabase/functions/**), "Lint GitHub Actions workflows" (actionlint.yml:33), "Contratos da automacao local" (automation-local.yml:24).
```

- **Causa raiz**: As quatro verificacoes foram escritas para bloquear (fail-on-severity: low no dependency-review; CodeQL com queries security-and-quality) mas nenhuma entrou na lista de contexts obrigatorios da branch protection. Como required_approving_review_count e 0 e o fluxo do projeto autoriza o agente a mergear PR propria com CI verde (AGENTS.md secao 6.5), o criterio de 'CI verde' na pratica e os 8 contexts; um check vermelho fora dessa lista nao impede nada e so e visto por quem abrir a aba de checks.
- **Impacto no negócio**: Uma PR que introduza dependencia com vulnerabilidade conhecida, licenca proibida, ou codigo com falha de injection detectada pelo CodeQL pode ser mergeada direto para producao com o merge considerado liberado.
- **O que a verificação adversarial achou**: Consultei a protection ao vivo hoje (github_get_branch_protection adm01-debug/Promo_Finance_V2 main): required_status_checks.contexts = exatamente os 8 citados (Supabase DB Linter, Quality Gate & Tests, E2E Critical Gate, Integration tests (edge functions live), E2E Financeiro (offline), E2E Destructive Logout, Varredura de segredos (gitleaks), Unit tests (offline, deterministic)), sem required_pull_request_reviews na resposta (0 aprovacoes), enforce_admins enabled. Os quatro jobs existem e estao fora dessa lista, com nome exato: 'Dependency Review' (.github/workflows/dependency-review.yml:21, com fail-on-severity: low na linha 34), 'Analyze TypeScript' (codeql.yml:36), 'Lint GitHub Actions workflows' (actionlint.yml:33) e 'Contratos da automacao local' (automation-local.yml:24). Fechei as saidas de escape que o auditor nao checou: github_list_rulesets devolveu [] — nenhum ruleset adiciona required check por fora da branch protection; e o unico script do fluxo de merge que le checks, scripts/ci/fila-merge.mjs:50-105, consulta so required_status_checks/contexts (com fallback para scripts/ci/github-settings-baseline.json:16-25) e avalia estadoDoCheck apenas por esses nomes, portanto tambem nao compensa um check vermelho fora da lista. Nada bloqueia o merge se um dos quatro falhar.
- **Correção na evidência original**: Duas correcoes de precisao, que nao derrubam o achado mas mudam o conserto. (1) 'rodam em toda PR' e falso para 2 dos 4: codeql.yml:14-20 e actionlint.yml:17-22 tem filtro de paths no gatilho pull_request (codeql: src/**, supabase/functions/**, o proprio workflow; actionlint: .github/workflows/**, .github/actionlint.yaml). Justamente por isso eles NAO podem ser simplesmente adicionados como required context: uma PR que nao toca esses caminhos ficaria travada para sempre esperando um status que nunca chega. O conserto direto vale so para 'Dependency Review' (dependency-review.yml:8-9, pull_request sem filtro de paths) e 'Contratos da automacao local' (automation-local.yml:9-10, pull_request branches [main], sem filtro); para os outros dois o caminho e job de fachada sempre-verde ou merge queue. (2) Os quatro nao sao os unicos checks de pull_request fora da lista: graphify.yml:16…
- **Caminho de correção**: Adicionar "Dependency Review", "Lint GitHub Actions workflows" e "Contratos da automacao local" aos required status checks e atualizar scripts/ci/github-settings-baseline.json:16-25 no mesmo PR, como o cabecalho do baseline exige. Atencao a um detalhe que trava PR: codeql.yml tem filtro paths (src/**, supabase/functions/**) e actionlint.yml tambem; com strict/required, uma PR que nao toque esses caminhos nunca reporta o check. O repo ja resolveu exatamente isso em supabase-linter.yml:31-33 — retirar o filtro paths do trigger e detectar a relevancia dentro do job, completando com sucesso quando nao ha mudanca relevante. Siga esse arquivo como referencia antes de tornar CodeQL obrigatorio. Atalho tentador a evitar: marcar os quatro como obrigatorios sem tratar os filtros paths, o que deixa PRs de documentacao penduradas em 'Expected'. Mudanca em branch protection vai em PR aberta para o dono (AGENTS.md secao 6.6).
- **Etapas estimadas**: 2

### ACH-CI-10 · Nada reconcilia o inventario de variaveis e segredos com a realidade: 9 secrets orfaos no repositorio (2 deles secret keys de outros projetos Supabase) e .env.example divergente do manifest

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `env.manifest.json:3`
- **Outros locais da mesma causa** (5): `github_list_actions_secrets: PROMO_GIFTS_SUPABASE_* (4), SINGU_SUPABASE_* (4),…` · `.env.example:99 e as linhas de OPEN_FINANCE_BASE_URL / OPEN_FINANCE_CLIENT_SECRET` · `src/config/reforma-tributaria.ts:27 (VITE_RT_REF_CBS lido, ausente do .env.example)` · `env.manifest.json (entrada SETTINGS_GUARD_TOKEN, required=true, sem secret correspondente)` · `.github/workflows/ci.yml:511-524 (gate que so compara o manifest consigo mesmo)`
- **Evidência no código**:

```
"description": "Inventario autoritativo de variaveis de ambiente. NAO editar manualmente — execute: node scripts/generate-env-manifest.mjs"
```

- **Saída observada**:

```
github_list_actions_secrets (22) sem referencia alguma no repo (git grep -ln por nome): PROMO_GIFTS_SUPABASE_URL, PROMO_GIFTS_SUPABASE_PUBLISHABLE_KEY, PROMO_GIFTS_SUPABASE_SECRET_KEY, PROMO_GIFTS_SUPABASE_JWKS_URL, SINGU_SUPABASE_URL, SINGU_SUPABASE_PUBLISHABLE_KEY, SINGU_SUPABASE_SECRET_KEY, SINGU_SUPABASE_JWKS_URL (9o: PF_CANONICAL_DST, citado so em docs/PLANO_WORKFLOWS_100_ETAPAS_2026-09-27.md). Comparacao env.manifest.json (86 entradas) x .env.example (47): no .env.example e fora do manifest = OPEN_FINANCE_BASE_URL, OPEN_FINANCE_CLIENT_SECRET (nenhum dos dois aparece em Deno.env.get ou import.meta.env em todo o repo); no manifest e ausentes do .env.example = VITE_RT_REF_CBS, VITE_RT_REF_IBS (o primeiro e lido em src/config/reforma-tributaria.ts:27). env.manifest.json tambem declara SETTINGS_GUARD_TOKEN como required=true, e ele nao existe nos 22 secrets.
```

- **Causa raiz**: O manifest e gerado por scripts/generate-env-manifest.mjs a partir de tres fontes de codigo (src/config/env.ts, supabase/functions/** e ci.yml), e o gate de CI (ci.yml:511-524) so confere que o arquivo gerado esta igual ao commitado. Ou seja: o inventario se fecha com o codigo, mas nada o confronta com .env.example nem com os secrets reais do GitHub. As duas pontas nao verificadas divergiram. O caso mais grave e o inverso do declarado: PROMO_GIFTS_SUPABASE_SECRET_KEY e SINGU_SUPABASE_SECRET_KEY sao chaves de classe secret/service de outros projetos Supabase guardadas no escopo de Actions deste repositorio sem nenhum consumidor.
- **Impacto no negócio**: Duas chaves privilegiadas de outros sistemas ficam acessiveis a qualquer workflow deste repositorio sem motivo, ampliando o estrago de qualquer comprometimento do CI. E quem for configurar um ambiente novo le o .env.example, provisiona um segredo de Open Finance que nada usa e nao provisiona duas variaveis que o codigo le.
- **O que a verificação adversarial achou**: Verifiquei tudo na main de hoje (HEAD 4ba245b), inclusive depois do commit def3456 que regenerou o manifest (env.manifest.json "generated":"2026-12-01", 91 vars). (1) Os 9 secrets orfaos continuam existindo: github_list_actions_secrets agora devolve 23 (apareceu SUPABASE_DB_PASSWORD em 2026-11-29) e `git grep -l` para cada um dos 9 nomes nao retorna NADA no repo, exceto PF_CANONICAL_DST que so aparece em docs/PLANO_WORKFLOWS_100_ETAPAS_2026-09-27.md — PROMO_GIFTS_SUPABASE_{URL,PUBLISHABLE_KEY,SECRET_KEY,JWKS_URL} e SINGU_SUPABASE_{URL,PUBLISHABLE_KEY,SECRET_KEY,JWKS_URL} (criados 2026-11-21T17:29) nao tem um unico consumidor. (2) O gate e tautologico mesmo: scripts/generate-env-manifest.mjs:4 declara as fontes ("env.ts + edge functions + ci.yml") e nao le .env.example em lugar nenhum; ci.yml:511-524 so roda o gerador e faz `git diff --exit-code env.manifest.json`. `grep -rn "env.manifest" scripts/ .github/` nao mostra nenhum script que confronte o manifest com .env.example ou com a lista real de secrets — o unico outro consumidor e scripts/edge-deploy/secrets-scope.mjs:25, que tambem le o manifest como verdade. (3) Divergencias confirmadas: VITE_RT_REF_CBS esta no manifest (env.manifest.json:49) e e lido em src/config/reforma-tributaria.ts:29 via env.RT_REF_CBS, mas `grep -n VITE_RT_REF .env.example` nao retorna nada; OPEN_FINANCE_CLIENT_SECRET e OPEN_FINANCE_BASE_URL estao em .env.example:85 e :83 e o manifest so tem OPEN_FINANCE_CLIENT_ID (:291) e OPEN_FINANCE_REDIRECT_URI (:297). Sobre a lente: o gate BLOQUEIA (roda no job "Quality Gate & Tests", ci.yml:138-139, que e…
- **Correção na evidência original**: Dois ajustes de precisao. (a) O trecho citado como env.manifest.json:3 esta na linha 4 (a 3 e "version": "1.1.0"). (b) O item SETTINGS_GUARD_TOKEN esta mal descrito pelo auditor: nao e um secret obrigatorio faltando — .github/workflows/settings-guard.yml:58 usa `${{ secrets.SETTINGS_GUARD_TOKEN || github.token }}` e scripts/ci/github-settings-guard.mjs:27 o chama de "secret opcional", com fallback explicito tratado em :186-188. O defeito real e o inverso: o gerador classifica como required=true (env.manifest.json:447-451) um secret que o codigo trata como opcional, ou seja mais uma prova de que o manifest nao e reconciliado com a realidade, e nao uma quebra de CI. Subo de Baixa para Media por um motivo so: PROMO_GIFTS_SUPABASE_SECRET_KEY e SINGU_SUPABASE_SECRET_KEY, pela nomenclatura nova do Supabase (publishable vs secret), sao chaves de servidor de OUTROS projetos guardadas no escopo…
- **O que falta para fechar**: Nao comparei com as variaveis configuradas na Vercel (preview x production): mcp__Vercel__list_projects devolveu {"projects":[],"pagination":{"count":0}} com e sem slug juca1, e sem o projeto nao da para chamar filter_project_envs.
- **Caminho de correção**: Tres passos independentes, do mais barato ao mais caro. (a) Confirmar com o dono e apagar os 9 secrets sem consumidor, comecando pelas duas *_SECRET_KEY, e rotaciona-las nos projetos de origem por precaucao — deletar secret e item de confirmacao explicita (AGENTS.md secao 6.6 e secao 7). (b) Acertar .env.example: remover OPEN_FINANCE_BASE_URL e OPEN_FINANCE_CLIENT_SECRET (nenhum e lido) e acrescentar VITE_RT_REF_CBS e VITE_RT_REF_IBS. (c) Fechar o circuito: estender scripts/generate-env-manifest.mjs --check para tambem comparar o manifest com .env.example, que e exatamente o tipo de divergencia que ele existe para impedir; o gerador ja tem modo --check e teste unitario (scripts/generate-env-manifest.unit.mjs), entao siga esse arquivo. Atalho tentador a evitar: editar env.manifest.json a mao para 'resolver' a divergencia — o cabecalho do proprio arquivo proibe e o gate de CI reverte no proximo run.
- **Etapas estimadas**: 3

### ACH-CI-11 · CI roda lint nao-estrito: lint:strict existe e nunca e invocado, e no-explicit-any esta como warning

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `.github/workflows/ci.yml:296`
- **Outros locais da mesma causa** (3): `package.json (scripts lint e lint:strict)` · `eslint.config.js:67-112 (15 regras em warn, incluindo :85 no-explicit-any)` · `scripts/maintenance/config.json:8 (lint:strict so no fluxo local de maintenance)`
- **Evidência no código**:

```
- name: Lint check
        # Etapa 46: bloqueia erros de lint.
        run: bun run lint
```

- **Saída observada**:

```
package.json: lint = "cross-env ESLINT_USE_FLAT_CONFIG=true eslint . --report-unused-disable-directives"; lint:strict = o mesmo mais "--max-warnings 0". grep -rn "lint:strict\|format:check" .github/workflows/ .husky/ -> exit 1 (nenhum resultado). eslint.config.js: 15 regras em nivel "warn", entre elas a linha 85 "@typescript-eslint/no-explicit-any": "warn".
```

- **Causa raiz**: O eslint sai com codigo 0 para qualquer quantidade de warnings, e o CI usa a variante sem --max-warnings 0. Como 15 regras foram deliberadamente rebaixadas para 'warn' para nao deixar o CI vermelho (comentario em eslint.config.js:70-72) e o script estrito nunca passou a ser chamado, essas regras — incluindo a proibicao de any explicito que o AGENTS.md secao 5 trata como regra do projeto, mais react-hooks/exhaustive-deps e no-console — nao tem gate nenhum. O comentario em eslint.config.js:110 inclusive diz "`lint:strict` (npm run) trata warnings como error", apontando para um comando que nenhum workflow executa.
- **Impacto no negócio**: A regra escrita do projeto contra `any` e contra dependencias faltantes de hooks nao e aplicada em nenhum momento: a divida cresce PR a PR sem nunca acender uma luz vermelha.
- **O que a verificação adversarial achou**: Fato confirmado na main de hoje, mas com severidade inflada. .github/workflows/ci.yml:295-296 e o unico passo de lint de todos os 21 workflows (grep "run lint|eslint" em .github/workflows/ -> so essa linha) e roda `bun run lint`; package.json:24 nao tem --max-warnings 0, package.json:25 (lint:strict) tem, e lint:strict so aparece em scripts/maintenance/config.json:8 (fluxo local). eslint.config.js:85 tem no-explicit-any em "warn" no bloco geral. O que o auditor deixou passar: (a) o passo esta dentro do job quality-gate (ci.yml:138-139, name "Quality Gate & Tests"), que E required na branch protection da main (github_get_branch_protection: contexts incluem "Quality Gate & Tests"), e `run` propaga exit code — ou seja ERROS de lint bloqueiam hoje; (b) no-explicit-any nao esta sem gate: eslint.config.js:147-184 redefine a regra como "error" numa allowlist de 25 caminhos (src/lib/tributario/**, src/lib/validators.ts, src/config/env.ts etc.) e eslint.config.js:138-140 a desliga de proposito em testes; (c) o delta real entre lint e lint:strict hoje e de 6 warnings no repo inteiro (executado: eslint . -f json sobre 2124 arquivos -> 0 erros, 6 warnings: 5 max-lines em arquivos legados + 1 no-unused-vars em src/lib/reforma-tributaria/calcular-tributos.ts). Nenhum warning de no-explicit-any, no-console ou exhaustive-deps existe. Ou seja: o gate bloqueia o que importa e a divida que --max-warnings 0 pegaria sao 5 arquivos acima de 400 linhas, acabamento.
- **Correção na evidência original**: Achado se sustenta apenas como "CI nao trata warnings como erro". Correcoes: o passo roda em pull_request (ci.yml:6-8) dentro de check required e bloqueia erros; no-explicit-any tem gate "error" em eslint.config.js:183 para a allowlist de 25 caminhos e esta "off" em testes (eslint.config.js:140); eslint.config.js:16 ignora supabase/functions/** por inteiro, entao a entrada "supabase/functions/_shared/**" da zona strict (eslint.config.js:179) e letra morta — esse e o furo real de cobertura, nao o --max-warnings. Divida medida: 6 warnings em 2124 arquivos.
- **O que falta para fechar**: Nao pude rodar bun run lint:strict para quantificar os warnings — node_modules nao instala completo neste container (proxy devolve 403/429 em parte dos tarballs npm).
- **Caminho de correção**: Primeiro medir: rodar bun run lint:strict e ver o numero de warnings. Se for pequeno, trocar ci.yml:296 para `bun run lint:strict` e corrigir. Se for grande, aplicar o padrao de ratchet que o repo ja usa duas vezes — scripts/ci/typecheck-strict-baseline.sh (baseline so encolhe) e o 'Format check (arquivos alterados)' em ci.yml:280-292 (gate incremental sobre o diff da PR); o gate de formato e a referencia mais simples: rode o lint estrito apenas nos arquivos alterados contra o merge-base. Atalho tentador a evitar: subir as 15 regras de warn para error de uma vez sem medir, que deixa o CI vermelho e empurra todo mundo para --no-verify.
- **Etapas estimadas**: 2

### ACH-CI-12 · 30 das 52 Edge Functions com verify_jwt=false nao tem a justificativa que o AGENTS.md exige, e o gate de config so valida o tipo do booleano

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/config.toml:6`
- **Outros locais da mesma causa** (2): `supabase/config.toml — 30 blocos listados na saida do comando (linhas 6, 9, 19, 29, 32,…` · `scripts/security/test-supabase-config.py:38-45 (unica validacao de verify_jwt)`
- **Evidência no código**:

```
[functions.executar-relatorios]
verify_jwt = false

[functions.executar-regua-cobranca]
verify_jwt = false
```

- **Saída observada**:

```
Parse TOML de supabase/config.toml: total verify_jwt=false = 52; sem comentario na linha anterior ao bloco = 30 (executar-relatorios:6, executar-regua-cobranca:9, gerar-alertas:19, send-push-notification:29, executar-analise-preditiva:32, analyze-document:35, enviar-alerta-email:45, ci-security-gate-log:52, send-device-alert:55, get-vapid-key:58, whatsapp-ia-proativo:61, external-data:80, compare-schemas:87, insights-relatorio:90, benchmarking-setorial:93, enviar-bitrix24-tributario:104, cnpja-lookup:111, validar-token-contador:114, sso-initiate:117, sso-logout:124, validate-ip-geo:131, digest-silenciamentos-erro:160, gerar-alertas-dispatcher:181, gerar-dre-tributaria:184, gerar-heatmap-tributario:187, api-keys-manage:214, health:218, mcp-query:226, webhook-replay:300, webhook-retry-worker:303). Paridade config x disco: 106 funcoes em disco, 106 blocos, 0 sem bloco, 0 orfaos.
```

- **Causa raiz**: AGENTS.md secao 5 manda desligar verify_jwt somente com justificativa em comentario, e 22 blocos seguem a regra com um comentario explicando o guard que substitui o JWT. Os outros 30 nao tem nada. O gate que roda dentro do check obrigatorio 'Supabase DB Linter' (scripts/security/test-supabase-config.py) verifica apenas que verify_jwt e booleano e que tres funcoes especificas estejam em false — nunca verifica a existencia da justificativa. Sem gate, a regra depende de memoria e a proporcao tende a piorar.
- **Impacto no negócio**: Metade das funcoes de backend aceita requisicao sem o token do usuario e nao ha registro de qual protecao foi posta no lugar. Na revisao de uma delas, ninguem sabe se a ausencia de JWT foi uma decisao com guard interno ou um esquecimento — inclusive em funcoes sensiveis como api-keys-manage, mcp-query, validar-token-contador e external-data.
- **O que a verificação adversarial achou**: Os numeros mudaram e a severidade esta inflada, mas o mecanismo e real. Parse do supabase/config.toml de hoje: 114 blocos [functions.*], 62 com verify_jwt=false, 33 sem nenhum comentario antes do bloco (nao 52/30) — executar-relatorios:6, executar-regua-cobranca:9, gerar-alertas:19, ..., sync-aliquota-referencia:369. Li scripts/security/test-supabase-config.py:36-50 e confirmo que ele so verifica (a) que verify_jwt e booleano e (b) que ci-security-gate-log, n8n-callback e notify-performance-alert estejam em false; nada sobre justificativa. O que derruba a severidade: verify_jwt=false aqui nao e porta aberta. Das 33 funcoes sem comentario, 24 tem guard explicito no proprio index.ts (import de _shared/auth-guard.ts, exigirPapel/exigirUsuario/exigirInternaOuUsuario, timingSafeEqual ou auth.getUser) — p.ex. supabase/functions/api-keys-manage/index.ts:1-7 usa exigirPapel + clientDeServico, supabase/functions/mcp-query/index.ts:438 compara x-mcp-secret com timingSafeEqual, supabase/functions/webhook-replay/index.ts:26-39 valida Authorization + auth.getUser, supabase/functions/health/index.ts:3 usa exigirUsuario para o probe profundo. As 9 restantes sao publicas por desenho (get-vapid-key devolve chave publica, validar-token-contador:4 declara "PUBLICA — nao exige Authorization header" e valida HMAC, sso-initiate/sso-logout sao pre-auth, validate-ip-geo, gerar-alertas-dispatcher, cnpja-lookup, enviar-bitrix24-tributario, executar-regua-cobranca). Logo o achado e divida de documentacao e de gate, nao falha de seguranca: nenhum dado em risco hoje.
- **Correção na evidência original**: Numeros corrigidos: 62 funcoes com verify_jwt=false e 33 sem comentario (contagem minha sobre supabase/config.toml atual), nao 52/30. Alem disso o AGENTS.md secao 5 pede "justificativa em comentario" sem dizer onde: parte dessas funcoes documenta o guard no cabecalho do proprio index.ts (ex.: supabase/functions/validar-token-contador/index.ts:4), nao no config.toml. O gate frouxo e real e esta em scripts/security/test-supabase-config.py:36-50.
- **Caminho de correção**: Estender scripts/security/test-supabase-config.py com uma checagem de que todo bloco com verify_jwt=false tem comentario imediatamente antes comecando por '# verify_jwt=false:' — o arquivo ja le o TOML e ja acumula uma lista failures, entao e um laco a mais no mesmo padrao, e ele ja roda no gate obrigatorio. Como o estado atual reprovaria 30 blocos, aplicar o mesmo modelo de ratchet do repo: um arquivo de excecoes versionado que so encolhe, nos moldes de scripts/security/zod-coverage.baseline. Depois, preencher a justificativa das funcoes sensiveis primeiro (api-keys-manage, mcp-query, validar-token-contador, external-data, sso-initiate/sso-logout), lendo o guard real de cada index.ts. Atalho tentador a evitar: colar um comentario genérico do tipo '# webhook publico' sem abrir o index.ts — a justificativa sem o guard conferido e pior que a ausencia dela, porque transmite seguranca falsa.
- **Etapas estimadas**: 3

### ACH-CI-13 · Cron fantasma com comando SELECT 1 ativo em producao e reportando sucesso: nenhum gate compara cron.job com as migrations

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/migrations/20260726180528_stub-cron-digest-conformidade-diario.sql:7`
- **Outros locais da mesma causa** (4): `cron.job jobid=43 (command='SELECT 1', active=true)` · `supabase/migrations/20260726180528_stub-cron-digest-conformidade-diario.sql:4-9` · `supabase/migrations/20260726180529_06dcfab8-b837-491e-b01c-84859005e05b.sql:1-5` · `cron.job jobid=42 enviar-digest-conformidade-horario (o substituto pretendido,…`
- **Evidência no código**:

```
IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'enviar-digest-conformidade-diario') THEN
    PERFORM cron.schedule('enviar-digest-conformidade-diario', '0 8 * * *', 'SELECT 1');
  END IF;
```

- **Saída observada**:

```
SELECT em cron.job: jobid=43 jobname='enviar-digest-conformidade-diario' schedule='0 8 * * *' active=true command='SELECT 1'. cron.job_run_details (7 dias): status=succeeded n=7, ultimo 2026-11-22T08:00:00. A migration seguinte, 20260726180529_...sql:1, e justamente "SELECT cron.unschedule('enviar-digest-conformidade-diario');" e nas linhas 3-5 agenda o substituto 'enviar-digest-conformidade-horario' ('30 * * * *'), que existe em prod como jobid=42 e roda a cada 30 min.
```

- **Causa raiz**: O shim 180528 foi criado apenas para que o unschedule da 180529 nao falhasse com 'could not find valid entry' durante replay. Em producao sobrou o oposto do pretendido: o job diario continua ativo com o corpo placeholder SELECT 1 e o substituto horario tambem existe. Alguma ordem de replay deixou o shim valendo depois do unschedule. O sintoma nao e detectavel por nenhum gate: schema-drift.yml compara tipos TypeScript, migration-ledger.yml compara versoes de migration aplicadas, e nada compara o conteudo de cron.job com o que as migrations descrevem — tambem nao ha baseline de cron em scripts/ci/baselines/.
- **Impacto no negócio**: O inventario de automacoes lista um 'digest diario de conformidade' que roda as 8h e reporta sucesso todos os dias sem fazer nada. Quem auditar a lista de rotinas conclui que existe uma rotina diaria que nao existe, e o monitoramento de cron confirma a conclusao errada.
- **O que a verificação adversarial achou**: Rodei SELECT em producao (bwwbeyolnnzppeuhgkcd) hoje: `SELECT jobid, jobname, schedule, active, left(command,60) FROM cron.job` devolve jobid=43 jobname='enviar-digest-conformidade-diario' schedule='0 8 * * *' active=true command='SELECT 1', convivendo com jobid=42 'enviar-digest-conformidade-horario' schedule='30 * * * *' command='SELECT public.invocar_digest_conformidade();'. E `SELECT jobid,status,count(*),max(end_time) FROM cron.job_run_details WHERE jobid IN (42,43) AND start_time > now()-interval '9 days'` devolve jobid=43 succeeded n=9 ultimo 2026-12-01T08:00:00Z (e jobid=42 succeeded n=216, ultimo 2026-12-01T10:30:00Z) — o fantasma executou hoje de manha e reportou sucesso, exatamente como descrito. Os dois arquivos existem na main de hoje e nas linhas citadas: supabase/migrations/20260726180528_stub-cron-digest-conformidade-diario.sql:4-9 tem o DO $$ com `PERFORM cron.schedule('enviar-digest-conformidade-diario','0 8 * * *','SELECT 1')` dentro do IF NOT EXISTS (o trecho citado esta nas linhas 6-8), e 20260726180529_...sql:1 e `SELECT cron.unschedule('enviar-digest-conformidade-diario');` com o substituto horario agendado em :3-5. Nao achei gate nenhum que feche o furo: `grep -rn "cron.job" .github/workflows/*.yml` nao retorna nada, schema-drift.yml so mexe em tipos TypeScript, e scripts/ci/baselines/ tem apenas strictnullchecks-baseline.txt. O unico lugar que enxerga cron ao vivo e scripts/inventario/banco.sql:116-140 (workflow semanal inventario-estado.yml), que lista o job com 'chama' extraido por regexp de `(public|net|cron|extensions).fn(` — para 'SELECT 1'…
- **Correção na evidência original**: Nenhuma correcao de local: arquivo:linha e estado em producao batem. Mantenho Baixa, e o efeito de negocio e menor do que o titulo sugere: 'SELECT 1' e no-op, nao envia digest duplicado, nao escreve nada e nao consome a edge function; o digest de conformidade que o dono precisa roda no jobid=42 (216 execucoes bem-sucedidas em 9 dias, ultima hoje 10:30Z). O custo real e so ruido de operacao — um job com nome enganoso somando 'succeeded' em cron.job_run_details e inflando o relatorio semanal. Uma observacao que o auditor nao levantou e que reforca a tese de falta de gate: o cron-failure-watch (jobid=30, `SELECT public.watch_cron_failures(90,36)`) tambem nunca vai pegar isso, porque vigia falha, e o fantasma sempre sucede.
- **Caminho de correção**: 1) Remover o job fantasma com cron.unschedule('enviar-digest-conformidade-diario'), via supabase_db_query mais arquivo em supabase/migrations/ com timestamp estritamente crescente conferido por SELECT max(version) — nunca supabase_apply_migration (AGENTS.md secao 4) — e PR aberta para o dono por ser DDL/cron em producao (secao 6.6). 2) Fechar a classe: adicionar ao gate 'Supabase DB Linter' uma conferencia do inventario de cron.job contra um baseline versionado, no mesmo modelo de scripts/ci/check-baseline-drift.sh e de scripts/ci/baselines/ que o repo ja usa para contagens de objetos, policies e RLS — cron e hoje o unico inventario de producao sem baseline. Atalho tentador a evitar: apagar as duas migrations do shim, que nao muda o estado de producao (migration ja aplicada) e quebra o replay em staging.
- **Etapas estimadas**: 2


---

## Riscos transversais de segurança e carga

10 achados confirmados · 2 refutados pela verificação adversarial.

### ACH-TSV-01 · has_role()/has_any_role() em produção ignoram is_active e expires_at — revogar papel não revoga acesso

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/migrations/20260728140000_fix_has_any_role.sql:17`
- **Outros locais da mesma causa** (4): `supabase/migrations/20260728140000_fix_has_any_role.sql:3` · `supabase/migrations/20260825110000_reconciliar_schema_v3_completo.sql:2698` · `supabase/migrations/20260518170823_65a0ae3a-c384-4e61-9712-3680962a1a10.sql:96` · `supabase/functions/scim-server/index.ts:118`
- **Evidência no código**:

```
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;
```

- **Saída observada**:

```
pg_get_functiondef(has_role) em produção = 'SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);' (sem is_active/expires_at). Idem has_any_role.
information_schema.columns user_roles: is_active boolean DEFAULT true, expires_at timestamptz — colunas existem.
pg_policies public: 242 policies citam has_role, 80 citam has_any_role; 46 funções em pg_proc referenciam has_role.
supabase_migrations.schema_migrations contém 20260728140000 E 20260825110000 (a mais nova redefine has_role COM is_active), mas a definição viva é a sem filtro → drift.
```

- **Causa raiz**: A migration 20260728140000_fix_has_any_role.sql reescreveu has_role/has_any_role em LANGUAGE sql e, ao fazê-lo, removeu as cláusulas `COALESCE(is_active,true)=true` e `expires_at IS NULL OR expires_at > now()` que existiam desde 20260518170823:96-97 (e repetidas em 20260531163029:23 e 20260619150639:68). A reconciliação 20260825110000:2698 devolveu o filtro no arquivo, mas a função viva no banco continua sendo a versão sem filtro — o repositório e a produção divergem.
- **Impacto no negócio**: Desligar um usuário (marcar o papel como inativo ou deixar expirar) não tira nenhum acesso: ele continua enxergando e alterando dados financeiros de todas as empresas em que tinha papel, porque 322 regras de segurança do banco perguntam apenas 'tem esse papel?' e nunca 'o papel ainda vale?'.
- **O que a verificação adversarial achou**: Confirmei por consulta própria (SELECT prosrc FROM pg_proc WHERE proname IN ('has_role','has_any_role') no projeto bwwbeyolnnzppeuhgkcd): as 2 funções vivas são LANGUAGE sql e o corpo testa apenas `target_role.user_id = _user_id AND target_role.role = _role` (ou `= ANY(_roles)`) — nenhuma menção a is_active ou expires_at. As colunas existem em public.user_roles (is_active boolean DEFAULT true, expires_at timestamptz, via information_schema.columns). Ou seja: a resposta da lente é que has_role ignora os DOIS campos, não só expires_at. Isso contradiz até o comentário do próprio repo em supabase/functions/_shared/auth-guard.ts:455-456 ("a RPC vigente só filtra is_active"), que superestima a função. O trecho citado pelo auditor, porém, NÃO é mais o que roda: a versão viva é uma terceira, com guarda de escopo de chamador (service_role / próprio usuário / admin) que não existe em migration nenhuma — grep por 'WHEN _user_id IS NULL' e 'target_role' em supabase/migrations/*.sql não retorna nada. Logo a divergência repo↔produção é real, mas em direção diferente da afirmada: nem a versão de 20260728140000_fix_has_any_role.sql:3,17 nem a de 20260825110000_reconciliar_schema_v3_completo.sql:2697-2708 (plpgsql, com is_active) é a que está no banco.
- **Correção na evidência original**: Local real: a função viva no banco (pg_proc.prosrc), não os arquivos citados — nenhuma migration do repo contém o corpo em produção. Severidade rebaixada de Crítica para Média porque nenhum caminho de código produz a linha que o furo exploraria: os únicos writes em user_roles são UPDATE de role (src/pages/Usuarios.tsx:116-119), INSERT com is_active:true (supabase/functions/convidar-usuario/index.ts:184-190), upsert aditivo do SCIM (supabase/functions/scim-server/index.ts:119-122, que nunca desativa) e DELETE; nada escreve is_active=false nem expires_at. Medido em produção: SELECT count(*) ... FROM user_roles → 3 linhas, 0 com is_active IS NOT TRUE, 0 com expires_at preenchido. Além disso os guards de Edge não dependem da RPC: supabase/functions/_shared/auth-guard.ts:191-210, 457-468 e 516-530 consultam user_roles com .eq('is_active', true) e filtram expires_at em JS. Resta a…
- **Caminho de correção**: 1) Nova migration (timestamp > max(version) atual 20261122040000, aplicada por supabase_db_query + arquivo em supabase/migrations/, nunca supabase_apply_migration) recriando has_role e has_any_role com o corpo de supabase/migrations/20260518170823:90-96 como referência: AND COALESCE(is_active, true) = true AND (expires_at IS NULL OR expires_at > now()). 2) Conferir com pg_get_functiondef depois de aplicar, porque o arquivo 20260825110000 já continha o filtro e mesmo assim a produção ficou sem — o atalho tentador é confiar na migration e não reler a função viva. 3) Fechar o laço de desprovisionamento: scim-server/index.ts:118 (syncUserRole) só faz upsert aditivo e o fluxo de 'active: false' (linhas 425/456 e 730/761) mexe apenas em user_empresas.ativo — passar a marcar user_roles.is_active = false no mesmo caminho. Não reescrever as 322 policies: a correção é só nas duas funções.
- **Etapas estimadas**: 2

### ACH-TSV-02 · copilot-tributario lê empresa de qualquer tenant com service_role a partir do empresa_id do corpo (IDOR)

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: RASTREADO
- **Onde**: `supabase/functions/copilot-tributario/index.ts:102`
- **Outros locais da mesma causa** (2): `supabase/functions/copilot-tributario/index.ts:78` · `supabase/functions/copilot-tributario/index.ts:79`
- **Evidência no código**:

```
if (empresaId) {
        const { data: empresa } = await admin
          .from('empresas')
          .select('razao_social, regime_tributario, cnpj')
          .eq('id', empresaId)
          .maybeSingle();
```

- **Causa raiz**: `admin` é o cliente service_role criado na linha 78 (createClient(supaUrl, serviceKey)) — não passa por RLS. O `empresaId` vem direto do corpo validado pelo Zod (linha 20: empresa_id: z.string().uuid().optional()) e nenhuma checagem de vínculo (exigirVinculoEmpresa / user_empresas / empresa_acessivel) é feita antes da consulta. O RBAC das linhas 79-84 só prova que o usuário tem algum papel global (admin/financeiro/visualizador) — não prova vínculo com a empresa pedida. A mesma função ainda consulta user_roles sem filtrar is_active, ao contrário de copilot-global/index.ts:189.
- **Impacto no negócio**: Qualquer usuário logado do sistema — inclusive um 'visualizador' — consegue descobrir razão social, CNPJ e regime tributário de empresas de outros clientes bastando trocar um identificador na chamada; o dado ainda é injetado no prompt e devolvido pela IA na resposta.
- **O que a verificação adversarial achou**: Li o arquivo inteiro na main de hoje (supabase/functions/copilot-tributario/index.ts:1-130) e o furo existe: linha 73 cria `admin = createClient(supaUrl, serviceKey)` (ignora RLS), linhas 74-85 só provam papel GLOBAL (`user_roles` sem filtro de is_active, sem vínculo de empresa), linha 90 lê `empresaId = validation.data.empresa_id` do corpo (schema zod na linha 21: `empresa_id: z.string().uuid().optional()`) e as linhas 95-99 fazem `admin.from('empresas').select('razao_social, regime_tributario, cnpj').eq('id', empresaId)` sem nenhuma checagem de vínculo. Procurei a guarda em camada acima e ela não existe: verify_jwt=true (supabase/config.toml:154-155) só prova que há sessão, não vínculo; o helper exigirVinculoEmpresa está em _shared/auth-guard.ts:390 mas não é importado por esta função. O gate de CI que deveria pegar isso existe e NÃO cobre esta função: supabase/functions/_shared/contract-coverage_test.ts:448-466 só avalia funções cujo fonte casa com AUTENTICA_USUARIO = /exigirUsuario\(|exigirPapel\(|exigirInternaOuUsuario\(/ (linha 425), e copilot-tributario faz auth manual com userClient.auth.getUser() (linhas 55-71), então o teste a ignora — o gate tem buraco, não cobertura.
- **Correção na evidência original**: Linhas corrigidas: admin/service_role em :73 (não :78), RBAC em :74-85 (não :79), consulta vulnerável em :95-99 (não :102) — o arquivo deslocou ~5 linhas. Severidade rebaixada de Alta para Média: executei SELECT em produção e há 1 empresa, 3 vínculos em user_empresas, todos para a mesma empresa — não existe segundo tenant para vazar, e o furo só atravessa fronteira de empresa (dentro da mesma empresa o usuário já vê esses dados). O dado exposto são 3 campos de cadastro (razao_social, cnpj, regime_tributario), não dado financeiro. É risco latente que vira Alta no dia em que a segunda empresa entrar.
- **Caminho de correção**: Padrão do repo a seguir: supabase/functions/copilot-global/index.ts:271-276 já documenta e aplica a regra ('sbUser (RLS ligada ao JWT real do chamador) — nunca sbAdmin aqui'). Em copilot-tributario: (a) trocar `admin` por `userClient` (linha 65) na consulta de empresas da linha 103, deixando o RLS decidir; ou chamar exigirVinculoEmpresa(user.id, empresaId, req) de ../_shared/auth-guard.ts, como faz nfe-upload-certificado/index.ts:122; (b) acrescentar .eq('is_active', true) na consulta de user_roles da linha 79, espelhando copilot-global/index.ts:189. Atalho tentador a evitar: manter o service_role e só adicionar um filtro .eq('empresa_id', ...) escolhido no próprio corpo — isso não valida pertencimento.
- **Etapas estimadas**: 1

### ACH-TSV-03 · frontend_error_logs aceita INSERT de anônimo com WITH CHECK (true)

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `src/lib/telemetry.ts:234`
- **Outros locais da mesma causa** (2): `src/lib/telemetry.ts:197` · `src/pages/admin/AdminErrosFrontend.tsx:130`
- **Evidência no código**:

```
policyname=frontend_error_anon_insert tablename=frontend_error_logs cmd=INSERT roles={anon} with_check=true
```

- **Saída observada**:

```
SELECT tablename, policyname, cmd, roles::text, qual, with_check FROM pg_policies WHERE schemaname='public' AND 'anon' = ANY(roles) → 2 linhas:
  frontend_error_logs | frontend_error_anon_insert | INSERT | {anon} | with_check=true
  integration_secrets | integration_secrets_no_client_access | ALL | {anon,authenticated} | qual=false (essa está correta)
Tamanho atual das tabelas de log (pg_stat_user_tables): edge_function_logs 234.591, frontend_performance_logs 88.606.
```

- **Causa raiz**: A policy foi criada para permitir que erros de tela ocorridos antes do login sejam registrados, mas `WITH CHECK (true)` não impõe nenhuma restrição: a chave anon publicável está no bundle da SPA, então qualquer pessoa na internet pode inserir linhas arbitrárias e ilimitadas. Não há rate limit nesse caminho — diferente dos endpoints de IA, que usam checkRateLimit (supabase/functions/_shared/rate-limit.ts).
- **Impacto no negócio**: Um terceiro pode encher a tabela de erros do sistema com lixo: cresce a conta do banco, polui o painel de erros do admin e esconde as falhas reais entre milhares de registros falsos.
- **O que a verificação adversarial achou**: Confirmado por consulta própria: SELECT policyname, cmd, roles, qual, with_check FROM pg_policies WHERE schemaname='public' AND tablename='frontend_error_logs' retorna hoje 3 policies, entre elas `frontend_error_anon_insert | INSERT | {anon} | with_check=true`. Procurei o que fecharia o furo e o GRANT não fecha: information_schema.column_privileges mostra anon com INSERT em 9 colunas, incluindo id e created_at — ou seja, o REVOKE/GRANT restritivo de supabase/migrations/20260728172710:50-56 (que pretendia deixar id e created_at só para o servidor) não vale mais em produção. Não há rate limit nem trigger de quota: o único trigger é trg_frontend_error_logs_sanitize (BEFORE INSERT), que apenas trunca campos (error_message 2000, error_stack 8000, url 2000, user_agent 500, metadata 16KB) e descarta o canário de CI — ele limita o tamanho de cada linha (~26KB), não a quantidade. Pior que o auditor descreveu: a justificativa "erros antes do login" não se sustenta, porque nenhum caminho do cliente usa a policy — src/lib/telemetry.ts:208-218 descarta a fila quando não há usuário ("RLS exige usuário autenticado... Quando anônimo, descarta a fila") e src/lib/telemetry.ts:171 (flushQueuesKeepalive) retorna cedo em `if (!cachedAccessToken) return`. É superfície de escrita aberta na internet sem consumidor.
- **Correção na evidência original**: Linhas citadas conferem no espírito, mas a evidência real do defeito está no banco (pg_policies) e em src/lib/telemetry.ts:171 e :208-218, não em :197/:234 — :197 é o lote keepalive de performance e :234 é o insert autenticado. Severidade mantida em Média: há mitigação parcial de volume (cron 'daily-log-retention' 0 3 * * * chamando cleanup_log_tables(), com public.frontend_error_logs e ..._default em retencao_politicas a 30 dias, ativo) e o estado atual é benigno (SELECT count(*) → 1 linha, 32 kB), mas qualquer pessoa com a chave publicável do bundle insere linhas arbitrárias ilimitadas, poluindo a tela src/pages/admin/AdminErrosFrontend.tsx e o custo de armazenamento.
- **Caminho de correção**: Nova migration versionada trocando o WITH CHECK da policy frontend_error_anon_insert por uma restrição real — o padrão já existe na tabela irmã: frontend_performance_logs usa `(SELECT uid()) IS NOT NULL` e frontend_error_logs tem a policy frontend_error_user_insert com `uid() = user_id OR user_id IS NULL`. Se o registro pré-login for mesmo necessário, mover esse caso para uma Edge Function com checkRateLimit por IP (mesmo padrão de supabase/functions/copilot-global/index.ts:202) em vez de expor INSERT ao papel anon. Atalho tentador a evitar: só apagar a policy e quebrar o fluxo anônimo sem substituto — src/lib/telemetry.ts:213-219 já descarta a fila quando não há usuário, então confirmar antes se o caminho anon ainda é usado.
- **Etapas estimadas**: 1

### ACH-TSV-04 · PerformanceMetrics busca 24h inteiras de frontend_performance_logs sem limite e agrega no navegador, a cada 60 s

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `src/components/admin/telemetry/PerformanceMetrics.tsx:12`
- **Evidência no código**:

```
const { data, error } = await supabase
        .from('frontend_performance_logs')
        .select('metric_name, value')
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
```

- **Saída observada**:

```
SELECT count(*) WHERE created_at >= now()-interval '24 hours' FROM frontend_performance_logs → total_24h = 3086; total da tabela = 88.606; último registro 2026-11-23T00:10:41Z.
Não há .limit(), .range() nem agregação no servidor entre as linhas 12 e 31; refetchInterval: 60000 na linha 32.
```

- **Causa raiz**: A média por métrica é calculada no cliente (linhas 19-30) a partir de todas as linhas do período. Como o PostgREST aplica um teto de linhas por resposta, o conjunto vem truncado sem erro e a média exibida é de um recorte arbitrário; e, mesmo truncada, a consulta repete a cada 60 s enquanto a aba estiver aberta.
- **Impacto no negócio**: O painel de performance do admin mostra médias calculadas sobre um pedaço dos dados, sem avisar — decisões sobre lentidão do sistema são tomadas em cima de número errado — e a tela fica puxando milhares de linhas por minuto do banco de produção.
- **O que a verificação adversarial achou**: Confirmado linha a linha em src/components/admin/telemetry/PerformanceMetrics.tsx: a query está em :12-15 exatamente como citado (`.select('metric_name, value').gte('created_at', ...24h)`), a média é somada no cliente em :19-30, não há .limit()/.range()/order nem agregação no servidor, e `refetchInterval: 60000` está em :32. O componente está vivo, não é código morto: src/pages/AdminTelemetria.tsx:11 importa e :323 renderiza. O cap de 1.000 linhas do PostgREST é tratado como fato pelo próprio repo (src/hooks/financial/useTotaisFinanceiros.ts:30 e src/hooks/useDashboardMetrics.ts:61 comentam "sem o cap de 1000 linhas"), e medi por SELECT que 24h têm 2.631 linhas — acima do cap, logo a média exibida sai de um recorte arbitrário, sem erro.
- **Correção na evidência original**: Números do auditor estão desatualizados: hoje a tabela tem 30.036 linhas (não 88.606), o último registro é de 2026-12-01T08:58Z (não 2026-11-23) e as 24h dão 2.631 linhas (não 3.086) — há expurgo rodando. A conclusão não muda, 2.631 > 1.000. A RLS não salva nem agrava: `pg_policies` em frontend_performance_logs tem só "Admins can view performance logs" SELECT com `has_role(uid(), 'admin')` e um INSERT para authenticated, então apenas admin vê o painel — o número errado continua errado para quem decide. Mantenho Media: painel de telemetria mostrando média de um recorte é defeito de resultado, não perda de dado nem fluxo principal.
- **Caminho de correção**: Mover a agregação para o banco: criar uma view com security_invoker = true (ou RPC) que devolva metric_name, avg(value), count(*) agrupados nas últimas 24h, e consumir isso no hook — uma linha por métrica em vez de milhares. O repo já tem esse padrão em src/hooks/useViews.ts (vw_dre_mensal, vw_metricas_cobranca). Se a agregação no cliente for mantida por algum motivo, usar o laço paginado com teto + logger.warn de src/hooks/financial/useContasPagar.ts:32-60, que foi escrito exatamente para esse problema. Atalho tentador a evitar: acrescentar um .limit(5000) — continua truncando a média em silêncio, só com outro número.
- **Etapas estimadas**: 1

### ACH-TSV-05 · copilot-tributario chama a API de IA paga sem nenhum rate limit

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/copilot-tributario/index.ts:116`
- **Evidência no código**:

```
const aiResp = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'google/gemini-2.5-flash', stream: true, ... }),
```

- **Saída observada**:

```
Contagem de `checkRateLimit|rate-limit` vs chamada a API paga por função:
cnpja-lookup rate_limit=0 api_paga=10 (tem throttle próprio: rpc cnpja_check_rate_limit, index.ts:179)
copilot-tributario rate_limit=0 api_paga=1  <-- único sem nenhum teto
copilot-global rate_limit=2 | analise-fluxo-ia 2 | categorizar-despesa 2 | conciliacao-ia 2 | expert-agent 2 | analyze-document 2 | insights-relatorio 2 | benchmarking-setorial 2
```

- **Causa raiz**: Oito das nove funções que consomem o gateway de IA pago passam por checkRateLimit de ../_shared/rate-limit.ts; copilot-tributario foi deixada de fora. O corpo aceita até 50 mensagens de 20.000 caracteres (schema das linhas 10-21), então cada requisição é cara, e o único gate é ter um papel global.
- **Impacto no negócio**: Um usuário logado (ou um script com a sessão dele) pode disparar chamadas de IA em laço e consumir os créditos pagos do copiloto tributário até zerar, derrubando o recurso para todos os clientes.
- **O que a verificação adversarial achou**: Li o arquivo inteiro: supabase/functions/copilot-tributario/index.ts:116 tem o fetch para ai.gateway.lovable.dev e `grep -n "rate\|limit" ` no arquivo devolve uma única linha (123, o log.warn do 429 que VEM do upstream) — não existe import nem chamada de checkRateLimit/../_shared/rate-limit.ts. O schema de 50 mensagens x 20.000 chars está em :11-21. Os 7 irmãos citados realmente importam e chamam checkRateLimit (copilot-global:10,218 / analise-fluxo-ia:5,54 / categorizar-despesa:9,57 / conciliacao-ia:5,115 / expert-agent:4,132 / analyze-document:10,35 / insights-relatorio:3,35). O único gate é RBAC em :76-86, que faz SELECT em user_roles sem filtrar is_active nem expires_at (colunas existem: SELECT em information_schema.columns devolveu `id, user_id, role, assigned_by, assigned_at, expires_at, is_active, ...`), ou seja o gate é ainda mais frouxo do que o auditor disse.
- **Correção na evidência original**: Duas correções. (1) A frase "único sem nenhum teto" é falsa: contei checkRateLimit vs ai.gateway.lovable.dev em todas as funções e também NÃO têm rate limit calcular-health-score-operacional, decidir-regime, gerar-acoes-recomendadas, executar-analise-preditiva, gerar-resumo-executivo-semanal e processar-nf-ocr — e decidir-regime é pior, com `verify_jwt = false` (supabase/config.toml:108-109) e gateway pago dentro. (2) Existe teto, só não é local: o próprio gateway devolve 429 (tratado em :121-128) e 402 por créditos esgotados (:129-135), ambos com resposta limpa, e copilot-tributario é verify_jwt = true (config.toml:154-155) + RBAC. Com 3 usuários em produção e papel exigido, é exposição de custo latente, não fluxo quebrado nem furo de segurança — por isso Baixa, não Media.
- **Caminho de correção**: Replicar literalmente o bloco de supabase/functions/copilot-global/index.ts:198-210: importar { checkRateLimit, rateLimitResponse } de ../_shared/rate-limit.ts, extrair o IP de x-forwarded-for e aplicar checkRateLimit(admin, { endpoint: 'copilot-tributario', ip, limit: 60, windowSeconds: 60, failureMode: 'closed' }) logo após o RBAC, antes do fetch da linha 116. Atalho tentador a evitar: limitar por user_id em memória do isolate — Edge Functions escalam em várias instâncias e o contador some; o helper compartilhado persiste em rate_limit_logs.
- **Etapas estimadas**: 1

### ACH-TSV-06 · executar-regua-cobranca: laço aninhado com uma consulta/insert/update por conta e canal, sem teto, e throw que aborta a execução inteira

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/functions/executar-regua-cobranca/index.ts:59`
- **Outros locais da mesma causa** (4): `supabase/functions/executar-regua-cobranca/index.ts:70` · `supabase/functions/executar-regua-cobranca/index.ts:87` · `supabase/functions/executar-regua-cobranca/index.ts:105` · `supabase/functions/executar-regua-cobranca/index.ts:114`
- **Evidência no código**:

```
for (const dia of dias) {
            const { data: contas, error: contasError } = await supabase
              .from('contas_receber')
              .select('id,valor,data_vencimento,clientes(nome,email,telefone)')
              .eq('empresa_id', regra.empresa_id)
              .eq('data_vencimento', dataVencimento)
```

- **Causa raiz**: A rotina percorre regras × dias-gatilho e, para cada conta retornada (sem .limit()/.range()) e cada canal, faz em série um INSERT em execucoes_regua_cobranca (linha 87), o envio da cobrança (linha 107) e um UPDATE (linha 109). O número de idas ao banco cresce linearmente com o volume de contas a receber, tudo dentro do mesmo request. Além disso, qualquer erro não-23505 faz `throw` (linhas 105 e 114) e o laço inteiro morre, descartando o trabalho restante.
- **Impacto no negócio**: À medida que a carteira de recebíveis cresce, a rotina automática de cobrança estoura o tempo da execução e para no meio: parte dos clientes inadimplentes simplesmente não recebe a cobrança do dia, e ninguém é avisado. Um único registro problemático já derruba todos os envios seguintes.
- **O que a verificação adversarial achou**: O código existe, mas em linhas diferentes das citadas. Li supabase/functions/executar-regua-cobranca/index.ts: `for (const dia of dias)` está em :69 (não 59), o SELECT em contas_receber em :72 sem .limit()/.range() (:72-77), `for (const conta of contas ?? [])` em :80, o INSERT em execucoes_regua_cobranca em :99, `if (reservaError) throw reservaError` em :115 e `if (atualizacaoError) throw atualizacaoError` em :136 — mais `if (contasError) throw contasError` em :78, que o auditor não citou e é o pior dos três (mata o laço antes de qualquer envio). O catch de :155-161 devolve 500 e descarta o array `detalhes`, confirmando que o resto da execução morre.
- **Correção na evidência original**: Linhas corrigidas: 69/72/78/80/99/115/136 (o achado citava 59/70/87/105/114). Dois atenuantes que o auditor não mediu, e que medi por SELECT em produção: `SELECT count(*) FROM regua_cobranca WHERE ativo AND auto_executar` = 0 e `count(*) FROM execucoes_regua_cobranca` = 0, ou seja o laço aninhado nunca executa hoje, apesar do cron ativo (cron.job jobid=2, `0 12 * * *`, `SELECT public.invocar_regua_cobranca(false)`); e `contas_receber` tem 20 linhas no total, 4 em status aberto, então mesmo com regras ligadas o N+1 é de dezenas de idas ao banco, não milhares. O throw também não perde trabalho já feito: cada insert/update é commitado e o índice de idempotência (23505 tratado em :114) faz a execução seguinte pular o que já saiu. Fragilidade real para quando o volume crescer, impacto zero hoje: Baixa, não Media.
- **Caminho de correção**: Duas mudanças independentes: (1) resiliência — trocar os `throw` das linhas 105/114 por acumulação de falhas por conta, seguindo o padrão já adotado em supabase/functions/executar-analise-preditiva/index.ts:420-435 ('Uma empresa que falhe não pode derrubar as demais', com array `falhas` no retorno); (2) carga — paginar a busca de contas com .range() em páginas fixas e um teto por execução, como faz src/hooks/financial/useContasPagar.ts:32-60 (laço de páginas + TETO + logger.warn quando o teto é atingido), e trocar o INSERT linha a linha por um insert em lote com onConflict para manter a idempotência do 23505. Atalho tentador a evitar: só aumentar o timeout da função — isso adia o problema e mantém a perda silenciosa de cobranças.
- **Etapas estimadas**: 2

### ACH-TSV-07 · Oito módulos de negócio construídos e nunca importados em lugar nenhum (código morto)

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `src/components/tributario/pf/ResultadoPf.tsx:65`
- **Outros locais da mesma causa** (7): `src/components/integracoes/BitrixWebhookPanel.tsx:44` · `src/components/contabilidade/SpedEcdDownloadStep.tsx:25` · `src/components/nfe/SefazStatusPanel.tsx:22` · `src/components/admin/FiscalHealthBadge.tsx:58` · `src/components/charts/RechartsExample.tsx:39` · `src/lib/reforma-tributaria/base-calculo.ts:36` · `src/lib/reforma-tributaria/totalizar.ts:30`
- **Evidência no código**:

```
export function ResultadoPf({ data, otimizacao, className }: ResultadoPfProps) {
```

- **Saída observada**:

```
grep -rl <nome-exportado> src e2e scripts supabase docs (código, testes e2e, scripts e Edge Functions incluídos):
  BitrixWebhookPanel      → só o próprio arquivo + 2 docs
  SpedEcdDownloadStep     → só o próprio arquivo + 2 docs
  ResultadoPf             → só o próprio arquivo + 1 doc
  SefazStatusPanel        → só o próprio arquivo + 2 docs
  FiscalHealthBadge       → só o próprio arquivo + docs
  RechartsExample         → só o próprio arquivo + 1 doc
  calcularBaseCalculo     → só src/lib/reforma-tributaria/base-calculo.ts
  totalizarTributos       → só src/lib/reforma-tributaria/totalizar.ts
```

- **Causa raiz**: Componentes e funções foram entregues isolados, sem a etapa de ligar na rota/tela que os consumiria. Nenhum deles é referenciado por outro arquivo de código, teste ou e2e — só aparecem em documentos de planejamento/auditoria, o que confirma que foram planejados e nunca conectados.
- **Impacto no negócio**: Cerca de 1.300 linhas de telas e cálculos prontos — painel de webhook do Bitrix, download do SPED ECD, resultado do IRPF da pessoa física vinculada, status da SEFAZ, selo de saúde fiscal e duas rotinas de cálculo da reforma tributária — foram pagas e estão invisíveis para o usuário. Também viram armadilha: quem mexer no tributário pode 'corrigir' um cálculo que ninguém executa.
- **O que a verificação adversarial achou**: O arquivo:linha citado existe na main de hoje (src/components/tributario/pf/ResultadoPf.tsx:65 = 'export function ResultadoPf({ data, otimizacao, className }: ResultadoPfProps) {') e segue sem nenhum importador. Grep de cada nome exportado em src/ e2e/ scripts/ supabase/ (--include=*, portanto strings e import dinamico incluidos) retorna somente o proprio arquivo para 6 dos 8 casos: BitrixWebhookPanel.tsx:44, SpedEcdDownloadStep.tsx:25, ResultadoPf.tsx:65, SefazStatusPanel.tsx:22, RechartsExample.tsx:39, totalizar.ts:30 (totalizarTributos). Nao ha lazy(() => import(...)) para nenhum deles em src/routes/*.ts. MAS 2 dos 8 locais estao errados: (a) src/components/admin/FiscalHealthBadge.tsx e importado em src/components/compliance/ConformidadeFiscalTab.tsx:2 e renderizado na linha 44, e esse tab esta na rota via src/pages/admin/ComplianceAuditoria.tsx:18/91, alem de ter teste proprio em src/components/admin/__tests__/fiscal-health-ibscbs.test.tsx:43; (b) calcularBaseCalculo (src/lib/reforma-tributaria/base-calculo.ts:36) e importado e chamado em src/components/nfe/NovaNFeForm.tsx:20 e :98. Logo o achado se sustenta, mas com 6 modulos, nao 8.
- **Correção na evidência original**: Titulo/contagem errados: sao SEIS modulos mortos, nao oito. Remover da lista: src/components/admin/FiscalHealthBadge.tsx:58 (ligado por src/components/compliance/ConformidadeFiscalTab.tsx:2 -> src/pages/admin/ComplianceAuditoria.tsx:91; a ligacao entrou no commit 6a46049 'feat: credito importado passa a vir do XML e nao de estimativa (etapa 43) (#528)', 2026-11-23, DEPOIS do commit 2c2486f da varredura) e src/lib/reforma-tributaria/base-calculo.ts:36 (ligado por src/components/nfe/NovaNFeForm.tsx:20/:98; commit f7e08e4 'feat: cClassTrib por item no NovaNFeForm com grupo IBS/CBS local (etapa 53) (#550)', 2026-11-24, tambem posterior a varredura). Comprovado com: git log -1 -S'FiscalHealthBadge' -- src/components/compliance/ConformidadeFiscalTab.tsx e git log -1 -S'calcularBaseCalculo' -- src/components/nfe/NovaNFeForm.tsx. Permanecem mortos: BitrixWebhookPanel.tsx:44,…
- **Caminho de correção**: Decidir item a item com o dono, em uma PR por decisão: ligar na tela que falta (ResultadoPf em src/pages/tributario/PfVinculada.tsx, SpedEcdDownloadStep no wizard de src/components/contabilidade/, SefazStatusPanel na tela de NF-e, BitrixWebhookPanel na página de integrações) ou apagar. RechartsExample é claramente demonstração e sai junto com a limpeza. Atalho tentador a evitar: apagar tudo de uma vez — base-calculo.ts/totalizar.ts contêm regra de cálculo da reforma que pode ser a implementação correta esperada pela tela, e AGENTS.md §8 avisa que nó isolado não é lixo por si só.
- **Etapas estimadas**: 4

### ACH-TSV-08 · purge_old_rows duplicada em produção: sobrecarga (text,text,integer) fora das migrations, sem SECURITY DEFINER nem validação de coluna

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/migrations/20260826050000_revoke_execute_authenticated_e09.sql:104`
- **Outros locais da mesma causa** (1): `supabase/migrations/20260728110130_b8a2d224-0794-43a0-a42c-8bcbc86d4d55.sql:2`
- **Evidência no código**:

```
-- fora do versionamento), mas a cadeia so cria purge_old_rows(regclass,...).
  IF to_regprocedure('public.purge_old_rows(text,text,integer)') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.purge_old_rows(text,text,integer) FROM authenticated';
```

- **Saída observada**:

```
pg_proc: existem DUAS public.purge_old_rows.
  (a) p_table regclass, p_column text, p_days integer, p_where text, p_batch integer, p_max_batches integer — SECURITY DEFINER, valida que p_column é coluna temporal, limita p_batch, faz purga em lotes. Está em supabase/migrations/20260728110130_...sql:2.
  (b) p_table text, p_column text DEFAULT 'created_at', p_days integer DEFAULT 90 — SEM SECURITY DEFINER, sem validação, DELETE de uma vez só:
      EXECUTE format('DELETE FROM public.%I WHERE %I < now()-interval ''%s days''',p_table,p_column,p_days);
`grep -rn "purge_old_rows(p_table text" supabase/migrations/` → nenhuma ocorrência: a variante (b) não existe em nenhuma migration.
proacl das duas: {postgres=X/postgres,service_role=X/postgres} — authenticated e anon NÃO executam (confirmado por has_function_privilege).
```

- **Causa raiz**: Uma versão antiga e mais frágil da rotina de purga sobreviveu no banco como sobrecarga, sem migration que a declare. A própria migration 20260826050000:102 reconhece o fato ('fora do versionamento') e só revoga o privilégio, sem remover a função. Como as duas têm o mesmo nome, a resolução de sobrecarga do Postgres decide qual roda conforme os tipos passados pelo chamador.
- **Impacto no negócio**: Existe no banco uma segunda rotina de apagar dados, não revisada e sem as travas da versão oficial (sem limite de lote, sem conferir se a coluna é de data). Uma chamada com os argumentos ligeiramente diferentes apaga em bloco, com risco de travar a tabela em produção. Além disso, o banco tem objeto que não está no repositório — o que o repo mostra deixa de ser a verdade.
- **O que a verificação adversarial achou**: Confirmei por SELECT em pg_proc no projeto bwwbeyolnnzppeuhgkcd: existem as duas funcoes. A legada public.purge_old_rows(p_table text, p_column text, p_days integer) tem prosecdef=false e corpo com EXECUTE format('DELETE FROM public.%I WHERE %I < now()-interval ''%s days''',p_table,p_column,p_days) — sem validar que p_column e coluna temporal e sem lote. A canonica public.purge_old_rows(regclass,text,integer,text,integer,integer) tem prosecdef=true e valida p_days, p_batch e a coluna em pg_attribute. Nenhuma migration cria a assinatura (text,text,integer): grep em supabase/migrations so a encontra no bloco DO da 20260826050000_revoke_execute_authenticated_e09.sql:99-110, que ela mesma documenta como 'drift (criada fora do versionamento)' e apenas revoga o privilegio, sem DROP. src/integrations/supabase/types.ts:19529-19544 lista as duas sobrecargas, o que confirma o drift no schema gerado. O fato (drift + funcao fragil viva) se sustenta; o que nao se sustenta e o risco descrito na causa_raiz.
- **Correção na evidência original**: A parte de risco da causa_raiz esta derrubada por GRANT/REVOKE e pela resolucao de sobrecarga real: (1) proacl das DUAS funcoes e {postgres=X/postgres,service_role=X/postgres} — sem PUBLIC, sem authenticated, sem anon; has_function_privilege('authenticated'|'public'|'anon', ..., 'EXECUTE') retorna false para ambas as assinaturas (consulta executada agora). Ou seja, nenhum usuario logado pode chamar a versao fragil por PostgREST; e ela nao e SECURITY DEFINER, logo nem herda privilegio. (2) O unico chamador no banco e public.cleanup_log_tables() (prosecdef=true), que chama public.purge_old_rows(v_rec.tabela::regclass, v_rec.coluna, v_rec.dias, v_rec.filtro) — cast explicito para regclass e 4 argumentos, que a legada (3 parametros) nao aceita: a resolucao e inequivoca para a versao segura. Nenhum cron.job referencia purge_old_rows diretamente, e nenhum arquivo de src/ ou supabase/functions…
- **Caminho de correção**: Nova migration versionada com DROP FUNCTION IF EXISTS public.purge_old_rows(text, text, integer); antes, confirmar com um SELECT em pg_proc/pg_depend e um grep em supabase/functions que nenhum chamador usa a assinatura de 3 argumentos (hoje os únicos chamadores identificados são cleanup_log_tables e a migration 20260728114852:68, que usam a variante regclass). Atalho tentador a evitar: CREATE OR REPLACE na variante antiga para 'consertá-la' — isso versiona um objeto que não deveria existir e mantém a ambiguidade de sobrecarga.
- **Etapas estimadas**: 1

### ACH-TSV-09 · 28 Edge Functions com verify_jwt = false sem a justificativa em comentário exigida pelo AGENTS.md

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `supabase/config.toml:7`
- **Outros locais da mesma causa** (26): `supabase/config.toml:10` · `supabase/config.toml:20` · `supabase/config.toml:30` · `supabase/config.toml:33` · `supabase/config.toml:36` · `supabase/config.toml:46` · `supabase/config.toml:53` · `supabase/config.toml:56` · `supabase/config.toml:59` · `supabase/config.toml:62` _(+16 outros)_
- **Evidência no código**:

```
[functions.executar-relatorios]
verify_jwt = false

[functions.executar-regua-cobranca]
verify_jwt = false
```

- **Saída observada**:

```
Varredura de config.toml (linha anterior = [functions.X], linha -2 começa com '#'?): 29 ocorrências de `verify_jwt = false` sem comentário imediatamente acima; 1 é falso positivo (linha 227, mcp-query, cujo comentário está 2 linhas acima). Restam 28. Linhas: 7, 10, 20, 30, 33, 36, 46, 53, 56, 59, 62, 81, 88, 91, 94, 105, 112, 115, 118, 125, 132, 161, 182, 185, 188, 301, 304.
Para contraste, no mesmo arquivo existem entradas que seguem a regra, ex.: linha 15 '# verify_jwt=false: Webhook público Bitrix24 — ... guard valida x-bitrix-secret antes de processar o payload.'
Verificação por amostragem do guard em código: gerar-alertas/index.ts:36 e executar-analise-preditiva/index.ts:396 usam exigirChamadaInterna(); executar-regua-cobranca/index.ts:34 compara x-cron-secret; ci-security-gate-log/index.ts:131 devolve 401; get-vapid-key só devolve chave pública. Ou seja, os guards existem — o que…
```

- **Causa raiz**: A regra do AGENTS.md §5 ('verify_jwt ligado; desligar só com justificativa em comentário') foi aplicada em algumas entradas e esquecida em 28 outras, e não há gate de CI que verifique a presença do comentário — diferente do gate de validatePayload com Zod, que existe.
- **Impacto no negócio**: Vinte e oito portas de entrada do sistema estão abertas sem exigir login, e não há registro do porquê de cada uma. Quem revisar depois não consegue distinguir a que foi aberta de propósito (webhook de provedor) da que foi aberta por descuido, e o erro passa despercebido na revisão.
- **O que a verificação adversarial achou**: Reexecutei a varredura sobre supabase/config.toml de hoje (62 ocorrencias de 'verify_jwt = false'; aceitando comentario em -2 ou -3 linhas): 30 entradas sem justificativa em comentario, nao 28. As linhas 7 ([functions.executar-relatorios]) e 10 ([functions.executar-regua-cobranca]) citadas no achado existem exatamente assim. Procurei o gate que poderia derrubar o achado e ele nao existe: scripts/security/test-supabase-config.py so valida que verify_jwt e booleano (linhas 39-42) e que uma funcao especifica deve ser false (47-50) — nenhuma checagem de presenca de comentario; nada em scripts/ci ou .github/workflows cobre isso. O padrao correto existe no proprio arquivo (ex.: linha 14 para bitrix24-webhook, 194-195 para o bloco com exigirUsuarioComEmpresa, 230 para api-keys-manage, 234-236 para health), o que confirma que e esquecimento e nao convencao ausente.
- **Correção na evidência original**: Numeros de linha do achado estao desatualizados: supabase/config.toml mudou em 7 commits depois de 2c2486f (759074c, 683ad98, 254c8f9, 6d2275f, 26cb299, de045cd, 6a46049). Hoje as linhas 182, 185, 188, 301 e 304 citadas NAO sao 'verify_jwt = false': 182-183 = [functions.gerar-acoes-recomendadas] verify_jwt = true; 301-302 = [functions.sso-test-login] verify_jwt = true; 304-305 = [functions.sso-validate-config] verify_jwt = true. A lista correta na main de hoje tem 30 linhas: 7, 10, 20, 30, 33, 36, 46, 53, 56, 59, 62, 81, 88, 91, 94, 105, 112, 115, 118, 125, 132, 161, 186, 189, 192, 231, 243, 317, 320, 370 (as novas sao 317 webhook-replay, 320 webhook-retry-worker e 370 sync-aliquota-referencia; a 231 e api-keys-manage, cujo comentario esta na linha 230, imediatamente acima de verify_jwt, logo pode ser contada como justificada — nesse caso 29). Severidade Baixa mantida: e…
- **Caminho de correção**: Para cada entrada, ler o guard real na função correspondente e escrever uma linha de comentário no mesmo formato já usado em config.toml:15 e :64 ('# verify_jwt=false: <motivo> — <guard que substitui o JWT>'). Depois acrescentar um gate em scripts/security/ (mesmo lugar do test-canonical-db-gates.mjs) que reprove um `verify_jwt = false` sem comentário na linha anterior, para a lista não voltar a crescer. Atalho tentador a evitar: escrever comentários genéricos ('rotina interna') sem abrir a função — o valor está em registrar qual guard cobre o JWT ausente.
- **Etapas estimadas**: 2

### ACH-TSV-10 · Dois popovers com largura fixa maior que a tela de 375 px

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: RASTREADO
- **Onde**: `src/components/demonstrativos/BalancoDesequilibrioIndicator.tsx:115`
- **Outros locais da mesma causa** (1): `src/components/shared/AdvancedSearchPopover.tsx:145`
- **Evidência no código**:

```
<PopoverContent align="end" className="w-[420px] p-0" sideOffset={8}>
```

- **Saída observada**:

```
grep de <PopoverContent|DialogContent|DropdownMenuContent|SheetContent|HoverCardContent> com w-[>=380px] e sem prefixo responsivo (sm:/md:/lg:) nem max-w → 2 ocorrências em todo o src:
  src/components/shared/AdvancedSearchPopover.tsx:145 → className="w-[380px]
  src/components/demonstrativos/BalancoDesequilibrioIndicator.tsx:115 → className="w-[420px]
```

- **Causa raiz**: Largura absoluta em pixel sem variante responsiva nem max-w limitado à viewport. O Radix reposiciona o popover em colisão, mas não reduz a largura declarada, então em 375 px o conteúdo ultrapassa a borda da tela.
- **Impacto no negócio**: No celular, o painel que explica o desequilíbrio do balanço e a busca avançada aparecem cortados na lateral — parte do valor e dos botões fica fora da tela e o usuário não consegue concluir a ação.
- **O que a verificação adversarial achou**: Os dois trechos existem literalmente na main de hoje: src/components/demonstrativos/BalancoDesequilibrioIndicator.tsx:115 = '<PopoverContent align="end" className="w-[420px] p-0" sideOffset={8}>' e src/components/shared/AdvancedSearchPopover.tsx:145 = '<PopoverContent align="start" className="w-[380px] p-0">'. Procurei o guard na camada acima e nao existe: src/components/ui/popover.tsx aplica apenas 'z-50 w-72 rounded-md border ...' via cn(), sem max-w nem uso de --radix-popover-content-available-width, e o className do chamador sobrescreve a largura; nao ha regra para [data-radix-popper-content-wrapper] ou PopoverContent em src/index.css nem src/App.css. Os dois tambem nao sao escondidos no mobile: BalancoDesequilibrioIndicator e renderizado sem condicao de breakpoint em src/components/demonstrativos/BalancoPatrimonial.tsx:84-91, e AdvancedSearchPopover em src/components/admin/AnomaliasFiltersBar.tsx:113-121. A varredura de hoje confirma que sao os unicos dois casos sem prefixo responsivo: todos os outros resultados (>=380px) usam sm:max-w- (CategoriaForm.tsx:114, NovaCobrancaDialog.tsx:247, VisualizarRelatorioDialog.tsx:111 etc.), que nao quebra em 375 px.
- **Correção na evidência original**: Nenhuma correcao necessaria no achado; so registro que nao ha e2e cobrindo essas duas telas em 375 px (test.use({ viewport: { width: 375 ... } }) existe apenas em e2e/contas-pagar.e2e.ts:260, e2e/dashboard.e2e.ts:66 e e2e/relatorios.e2e.ts:288), portanto nao foi possivel EXECUTAR prova visual — a conclusao vem da leitura do CSS/Tailwind e da ausencia de clamp em src/components/ui/popover.tsx.
- **Caminho de correção**: Trocar a largura fixa por uma que respeite a viewport: className="w-[min(420px,calc(100vw-2rem))] p-0" (e o equivalente de 380px no outro arquivo), ou w-[calc(100vw-2rem)] sm:w-[420px]. Mudança de uma linha em cada arquivo, sem tocar no conteúdo. Atalho tentador a evitar: esconder o popover no mobile com hidden sm:block — remove a funcionalidade em vez de adaptá-la.
- **Etapas estimadas**: 1


---

## Testes, qualidade e documentação executável

5 achados confirmados · 4 refutados pela verificação adversarial.

### ACH-TST-01 · Teste de RBAC negativo (nao-admin barrado em /admin/*) nao executa em nenhum job de CI

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: RASTREADO · **Refutação**: EXECUTADO
- **Onde**: `playwright.critical.config.ts:19`
- **Outros locais da mesma causa** (5): `e2e/auth/admin-rbac.e2e.ts:104` · `e2e/auth/admin-rbac.e2e.ts:110` · `e2e/visual-theme.e2e.ts:132` · `scripts/ci/listar-specs-quarentena.ts:143` · `scripts/ci/listar-specs-quarentena.ts:169`
- **Evidência no código**:

```
grepInvert: /RBAC › usuário autenticado sem perfil admin|Regressão visual — Telas autenticadas/,
```

- **Causa raiz**: O gate bloqueante (playwright.critical.config.ts) exclui dois blocos por TITULO via grepInvert, mas a lista da quarentena (scripts/ci/listar-specs-quarentena.ts) deriva a cobertura apenas de testMatch/testIgnore — isto e, por ARQUIVO. Como admin-rbac.e2e.ts e visual-theme.e2e.ts casam o testMatch do config critico, o script os considera 'cobertos' e os retira da quarentena (linha 169). Resultado: os blocos excluidos por grepInvert somem do gate e somem da quarentena ao mesmo tempo — exatamente o modo de falha que o cabecalho do proprio script (linhas 5-12) diz querer impedir. Como agravante, mesmo que o bloco rodasse ele seria pulado: e2e/auth/admin-rbac.e2e.ts:110 exige E2E_NONADMIN_EMAIL/E2E_NONADMIN_PASSWORD e esses nomes nao aparecem em nenhum workflow.
- **Impacto no negócio**: Se alguem quebrar o bloqueio das 13 telas administrativas (telemetria, SSO, auditoria de IA, chaves de API, compliance), nenhum teste reprova o merge: um usuario comum da empresa poderia abrir telas de administrador e o sistema iria para producao assim.
- **O que a verificação adversarial achou**: Sustenta-se, e eu provei por execucao, nao por leitura. playwright.critical.config.ts:19 traz o grepInvert com os dois titulos, e eles casam exatamente os describes reais: e2e/auth/admin-rbac.e2e.ts:122 ('RBAC › usuário autenticado sem perfil admin') e e2e/visual-theme.e2e.ts:132 ('Regressão visual — Telas autenticadas'). Rodei o derivador da quarentena (bun run scripts/ci/listar-specs-quarentena.ts): saida '[gate] playwright.critical.config.ts: 3 spec(s)' e '[quarentena] 18 de 29 spec(s)', e a lista impressa NAO contem e2e/auth/admin-rbac.e2e.ts nem e2e/visual-theme.e2e.ts — ou seja, o script (que casa so testMatch/testIgnore, linhas 138-160, sem jamais ler grepInvert) considera os dois arquivos cobertos e os tira do unico job que os rodaria por arquivo (ci.yml:711-722, continue-on-error). Procurei cobertura alternativa e nao achei: o job critico (ci.yml:569) injeta apenas E2E_USER_EMAIL/PASSWORD e SUPABASE_*; 'grep -rn E2E_NONADMIN .github/' retorna ZERO — logo o segundo bloco negativo, 'RBAC - visualizador barrado...(E-030)' (admin-rbac.e2e.ts:147), que NAO esta no grepInvert e de fato roda no gate, morre no testInfo.skip() de admin-rbac.e2e.ts:152. E o unico candidato na quarentena, e2e/auth/permissions.e2e.ts:20 ('access is denied for restricted roles'), nao assere negacao nenhuma: navega para /configuracoes e checa a propria URL (linhas 23-24). Confirmado: zero execucao do caso negativo em qualquer job.
- **Correção na evidência original**: Severidade inflada. O comportamento em si ESTA testado e esse teste roda: src/components/auth/__tests__/ProtectedRoute.papel.test.tsx:71-79 ('usuário visualizador recebe "Acesso restrito"') assere o card no vitest, que e job obrigatorio. O defeito real e de garantia de CI (gate verde que nao executa o caso que diz cobrir), nao furo de seguranca nem fluxo quebrado em producao — Critica nao se aplica. Correcao factual na causa-raiz do auditor: ela trata o skip por falta de E2E_NONADMIN_* como 'agravante' do bloco grepInvertado, quando na verdade e o que mata o bloco gemeo E-030 (admin-rbac.e2e.ts:147-164), que NAO esta no grepInvert — sao duas falhas independentes, nao uma.
- **Caminho de correção**: 1) Fazer listar-specs-quarentena.ts enxergar grep/grepInvert: ler tambem esses campos dos configs bloqueantes e, quando um config filtra por titulo, falhar (morrer()) ou devolver a spec para a quarentena — o script ja tem o helper morrer() e o padrao de 'cobertura derivada, nunca declarada duas vezes' nas linhas 5-12. 2) Criar os secrets E2E_NONADMIN_EMAIL/E2E_NONADMIN_PASSWORD e inclui-los no preflight require-env.sh do job e2e-critical (.github/workflows/ci.yml:556-566), que ja e o padrao do repo para 'gate que nao abre sozinho quando falta segredo'. 3) Remover o trecho RBAC do grepInvert. Atalho tentador a evitar: apagar o grepInvert sem criar os secrets — o teste voltaria a rodar e seria pulado em silencio, repetindo o gate verde que nao testa nada.
- **Etapas estimadas**: 3

### ACH-TST-02 · 23 arquivos de teste em scripts/ (≈418 casos) nao sao executados por nenhum workflow nem pelo vitest

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `vitest.config.ts:36`
- **Evidência no código**:

```
include: ['src/**/*.{test,spec}.{js,jsx,ts,tsx}'],
    exclude: ['node_modules', 'dist', 'e2e'],
```

- **Saída observada**:

```
SEM CI: scripts/edge-deploy/register-deployment.unit.mjs (12)
SEM CI: scripts/edge-deploy/health-check.unit.mjs (20)
SEM CI: scripts/edge-deploy/smoke-functions.unit.mjs (18)
SEM CI: scripts/edge-deploy/deployment-record.unit.mjs (7)
SEM CI: scripts/edge-deploy/unchanged-from-log.unit.mjs (14)
SEM CI: scripts/edge-deploy/verify-remote.unit.mjs (11)
SEM CI: scripts/edge-deploy/redigir-log.unit.mjs (26)
SEM CI: scripts/edge-deploy/secrets-scope.unit.mjs (14)
SEM CI: scripts/generate-env-manifest.unit.mjs (21)
SEM CI: scripts/ci/check-claude-md-integrity.unit.mjs (11)
SEM CI: scripts/ci/listar-specs-quarentena.unit.mjs (12)
SEM CI: scripts/ci/audit-env.unit.mjs (16)
SEM CI: scripts/ci/gerar-matriz-conformidade-contratos.unit.mjs (11)
SEM CI: scripts/generate-design-audit.unit.mjs (5)
SEM CI: scripts/scripts-ts.unit.mjs (18)
SEM CI: scripts/mcp-phd-suite.unit.mjs (15)
SEM CI:…
```

- **Causa raiz**: Tres runners coexistem sem dono: o vitest so varre src/** (vitest.config.ts:36), os workflows invocam `node --test` com arquivos listados UM A UM (ci.yml:250,260; estado-real.yml:64-67; contexto.yml:103,182; inventario-estado.yml:77; supabase-linter.yml:100) e nao por glob, e scripts/security/test-rpc-runtime.evaluate.test.ts usa `bun:test`, que nenhum script do package.json chama. Quem cria um arquivo .unit.mjs novo nao e avisado de nada. Ha ate script declarado sem uso: package.json:10 define `test:maintenance` e nenhum workflow o executa.
- **Impacto no negócio**: Quase a metade do codigo de automacao do projeto — deploy de Edge Functions, redacao de segredos em log, escopo de secrets, manifesto de ambiente, o proprio script que monta a quarentena de E2E — tem testes escritos que nunca rodam. Quebrar qualquer um deles passa pelo CI verde, e a quebra so aparece na hora do deploy em producao.
- **O que a verificação adversarial achou**: Sustenta-se. vitest.config.ts:36-37 confirmado literal: include ['src/**/*.{test,spec}.{js,jsx,ts,tsx}'] e exclude ['node_modules','dist','e2e'] — nada fora de src/ entra. Cruzei os 33 arquivos de teste em scripts/ contra .github/workflows/, package.json e .husky/ (busca por basename e por caminho) e 23 nao aparecem em lugar nenhum. Confirmei que nenhuma invocacao usa glob: as unicas chamadas sao arquivo a arquivo em ci.yml:250,260, contexto.yml:103,182, estado-real.yml:64-67, inventario-estado.yml:77, supabase-linter.yml:100 e settings-guard.yml / auto-update-pr-branch.yml. package.json:10 define test:maintenance e 'grep -rn test:maintenance .github/' nao retorna nada. O proprio cabecalho de scripts/security/test-rpc-runtime.evaluate.test.ts:4-9 admite por escrito: runner bun:test, 'o Vitest do projeto so inclui src/** ... nenhum outro comando o executa'. Nao ha dono: os 8 .unit.mjs de scripts/edge-deploy/ e o gate novo de env (ci.yml:511-524 chama o gerador, nunca scripts/generate-env-manifest.unit.mjs) ficam de fora.
- **Correção na evidência original**: Duas correcoes. (1) Contagem de casos: medi 345 casos nesses 23 arquivos (grep -cE '^\s*(test|it)\(' somado), nao ≈418 — a contagem de ARQUIVOS (23) esta exata, a de casos esta ~21% inflada. (2) Impacto: executei node --test scripts/edge-deploy/health-check.unit.mjs e deu '# pass 20 / # fail 0', isto e, os testes mortos passam hoje e nao escondem quebra em aberto; o risco e de regressao futura em ferramenta de CI/deploy, nao defeito corrente no produto financeiro. Isso rebaixa Alta para Media: nenhuma funcao importante do sistema falha ou da resultado errado por causa disto.
- **Caminho de correção**: Adicionar ao job quality-gate do .github/workflows/ci.yml um step unico com descoberta por diretorio, no mesmo espirito do que deno-tests.yml:94-129 ja fez para as Edge Functions (o comentario de la explica por que lista cravada diverge em silencio): `node --test 'scripts/**/*.unit.mjs' 'scripts/**/*.test.mjs'`. Rodar antes uma vez para separar os arquivos que ja passam dos que nao passam e, se algum reprovar por divida herdada, isolar com --ignore e registrar em Proximos passos. Para o arquivo bun:test, acrescentar `bun test scripts/security/test-rpc-runtime.evaluate.test.ts` no mesmo step. Atalho tentador a evitar: mover tudo para dentro de src/ so para o vitest pegar — misturaria codigo de build com codigo de aplicacao e quebraria o gate de cobertura.
- **Etapas estimadas**: 2

### ACH-TST-03 · Integracao Asaas (Pix, estorno, antecipacao, cobranca) nao tem um unico teste

- **Severidade**: Média · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `src/hooks/useAsaas.ts:154`
- **Outros locais da mesma causa** (7): `src/hooks/useAsaas.ts:108` · `src/hooks/useAsaas.ts:216` · `src/hooks/useAsaas.ts:82` · `src/components/asaas/TransferenciaPixDialog.tsx:80` · `src/components/asaas/AntecipacaoDialog.tsx:49` · `src/components/asaas/EstornoDialog.tsx` · `src/routes/financeiroRoutes.tsx:132`
- **Evidência no código**:

```
const transferirPix = useMutation({
    mutationFn: (payload: Record<string, unknown>) => invokeAsaas('transferir_pix', payload),
```

- **Saída observada**:

```
grep -rln 'useAsaas' --include='*.test.ts' --include='*.test.tsx' --include='*.spec.ts' --include='*.e2e.ts' --include='*_test.ts' src e2e supabase scripts => (nenhum arquivo)
ls src/hooks/__tests__/ | grep -i asaas => (vazio)
find src/components/asaas -name '__tests__' -o -name '*.test.tsx' => (vazio)
```

- **Causa raiz**: useAsaas.ts (406 linhas) concentra ~20 mutations que movem dinheiro de verdade — transferirPix, estornarCobranca, solicitarAntecipacao, criarCobranca, cancelarAssinatura — e os 19 componentes em src/components/asaas/ consomem essas mutations direto. Nenhum arquivo de teste do repositorio (unitario, e2e ou Deno) menciona useAsaas. A rota esta ligada em producao (src/routes/financeiroRoutes.tsx:132). O caso mais concreto: a chave de idempotencia do Pix e montada dentro do handler com Date.now() (TransferenciaPixDialog.tsx:80), ou seja, muda a cada clique e nao protege retentativa — comportamento que nenhum teste ancora.
- **Impacto no negócio**: Transferencia Pix, estorno de cobranca e antecipacao de recebivel sao operacoes irreversiveis com o dinheiro da empresa, e nao ha nenhuma rede de seguranca automatizada: uma alteracao no formato do payload ou um duplo clique podem transferir duas vezes sem que nada reprove antes de ir ao ar. Atenuante: ESTADO_ATUAL.md:440 registra a integracao como 'nunca configurada' (asaas_payments/asaas_config com 0 linhas), entao hoje o risco e latente, nao corrente.
- **O que a verificação adversarial achou**: Sustenta-se no nucleo. Confirmei os trechos: src/hooks/useAsaas.ts:154-161 (transferirPix), :82-96 (criarCobranca), :108-115 (estornarCobranca); src/components/asaas/TransferenciaPixDialog.tsx:80 monta `pix_${Date.now()}_${chavePix}_${valor}`. Busquei cobertura por acao, nao por nome de hook: 'grep -rln transferir_pix|estornar_cobranca|solicitar_antecipacao|criar_cobranca' em todo o repo (fora de node_modules) retorna apenas PLANO_100.md, AUDITORIA.md, src/hooks/useAsaas.ts e supabase/functions/asaas-proxy/index.ts — nenhum arquivo de teste. 'grep -rln useAsaas' nos testes retorna vazio. src/components/asaas/ (19 componentes) nao tem __tests__ nem *.test.tsx. Portanto as acoes que movem dinheiro nao tem teste em nenhuma camada.
- **Correção na evidência original**: O titulo e largo demais e eu o derrubo parcialmente: a integracao Asaas TEM testes — supabase/functions/asaas-proxy/index.test.ts (3 Deno.test: 401 sem Authorization, 422 em acao desconhecida, consultar_saldo com 200), supabase/functions/asaas-webhook/index.test.ts e compat_test.ts, supabase/functions/_shared/asaas-config_test.ts, src/pages/AsaasQueueHistoryDialog.test.ts. O achado correto e mais estreito: 'as acoes de movimentacao de dinheiro (transferir_pix, estornar_cobranca, antecipacao, criar_cobranca) nao tem teste', nao 'a integracao nao tem um unico teste'. E o 'caso mais concreto' da idempotencia esta exagerado: o servidor exige idempotency_key e deduplica antes de chamar a Asaas (asaas-proxy/index.ts:733-746, SELECT em asaas_transfers por idempotency_key + empresa_id, retornando o registro existente), a chave e calculada UMA vez por clique (TransferenciaPixDialog.tsx:80, fora…
- **Caminho de correção**: Comecar pelo caminho que move dinheiro, nao por cobertura ampla: 1) criar src/hooks/__tests__/useAsaas.test.ts seguindo o padrao ja usado em src/hooks/__tests__/useConciliacaoIA.test.ts (renderHook + QueryClientProvider + mock de @/integrations/supabase/client), cobrindo transferirPix, estornarCobranca e solicitarAntecipacao: payload enviado, invalidacao de queryKey e caminho de erro. 2) criar src/components/asaas/__tests__/TransferenciaPixDialog.test.tsx travando a idempotencia (duas submissoes consecutivas devem reutilizar a mesma chave) — e tratar o Date.now() como bug a corrigir em tarefa propria, nao a congelar em teste. Atalho tentador a evitar: escrever um teste que so verifica que o dialog renderiza; ele subiria a cobertura e nao pegaria nenhuma das falhas acima.
- **Etapas estimadas**: 2

### ACH-TST-04 · docs/TESTING.md descreve comandos, diretorio, arquivos e meta de cobertura que nao existem

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `docs/TESTING.md:17`
- **Outros locais da mesma causa** (6): `docs/TESTING.md:8` · `docs/TESTING.md:18` · `docs/TESTING.md:19` · `docs/TESTING.md:24` · `docs/TESTING.md:29` · `docs/TESTING.md:41`
- **Evidência no código**:

```
Os testes ponta a ponta estão localizados em `tests/` e cobrem fluxos críticos:
- `auth-flow.spec.ts`: Login, Logout, proteção de rotas e navegação.
- `visual-regression.spec.ts`: Testes de regressão visual em diferentes viewports.
```

- **Saída observada**:

```
ls tests => No such file or directory
grep -c 'test:watch\|test:integration' package.json => 0
find . -path ./node_modules -prune -o -name 'auth-flow.spec.ts' -print -o -name 'visual-regression.spec.ts' -print => (vazio)
vitest.config.ts:63-66 => lines: 66, functions: 58, branches: 59, statements: 65
```

- **Causa raiz**: O guia e um esqueleto de template nunca reconciliado com o repo. Linha 8 manda `npm run test:watch` e linha 24 `npm run test:integration` — nenhum dos dois existe no package.json. Linha 17 situa os E2E em `tests/`, que nao existe (o diretorio real e `e2e/`, com 30 specs `*.e2e.ts`). Linhas 18-19 citam dois arquivos inexistentes. Linha 29 fixa 'Unit: 80%' enquanto vitest.config.ts:62-67 trava 66/58/59/65 e documenta que esses pisos foram calibrados a cobertura real. E o exemplo canonico de teste de hook (linha 41) e `expect(result.current).toBeDefined()`, que nao assevera comportamento nenhum — o guia ensina a escrever o tipo de teste que este relatorio procura.
- **Impacto no negócio**: E o unico guia de testes do repositorio e e o que um dev novo ou um agente de IA le antes de escrever teste. Hoje ele faz a pessoa rodar comandos que falham, procurar arquivos que nao existem e copiar um exemplo que nao testa nada — tempo perdido e testes ruins entrando na base.
- **O que a verificação adversarial achou**: Sustenta-se item por item, verificado por execucao no main de hoje (4ba245b). 'ls -d tests' => No such file or directory (doc linha 17). 'find . -name auth-flow.spec.ts -o -name visual-regression.spec.ts' (fora de node_modules) => vazio (linhas 18-19); a suite real tem 29 arquivos *.e2e.ts em e2e/. 'grep -n \"test' package.json' lista test, test:run, test:changed, test:coverage, test:ui, test:e2e, test:e2e:ui, test:e2e:report, test:maintenance — sem test:watch (linha 8) e sem test:integration (linha 24). Linha 29 'Unit: 80%' contra vitest.config.ts:63-66 lines 66 / functions 58 / branches 59 / statements 65, com o comentario :49-56 dizendo que os pisos foram calibrados a cobertura medida. Linha 41 e, literal, expect(result.current).toBeDefined(). O arquivo nao e doc morto: README.md:57 o linka como 'Guia de Testes (Unitarios e E2E)'. 'git log --oneline -- docs/TESTING.md' mostra um unico commit (574c46c) — nunca reconciliado.
- **Correção na evidência original**: Severidade inflada: nada aqui executa em producao nem em CI. O dano maximo e um colaborador rodar dois comandos que falham com 'Missing script' e procurar uma pasta inexistente — acabamento de documentacao, Baixa. Registro tambem que o achado nao e novo nem inedito: docs/auditoria/AUDITORIA_PLANEJADO_X_IMPLEMENTADO_2026-11-20.md:2299-2301 e docs/auditoria-financeira-20260910/STATUS_2026-11-17.md:337-343 (item F25) ja documentam exatamente os mesmos 4 pontos, com a mesma execucao — ou seja, e reincidencia conhecida e aceita, nao descoberta. Um ponto a mais que o auditor nao citou e que reforca o achado: linhas 55-59 afirmam que os testes rodam 'Before deploy', o que nao vale na Vercel (merge publica sem esperar o CI).
- **Caminho de correção**: Reescrever as 4 secoes contra os arquivos reais, sem inventar meta nova: comandos exatamente como estao em package.json:30-37 (`bun run test:run`, `test:coverage`, `test:e2e`); E2E em `e2e/`, explicando os 4 configs (critical/destructive/financeiro bloqueantes e playwright.config.ts para a quarentena) tal como documentado em playwright.financeiro.config.ts:4-27; pisos de cobertura copiados de vitest.config.ts:62-67 em vez de 80%; e trocar o exemplo de hook por um que assevere valor, usando como modelo um teste existente de src/hooks/__tests__/. Atalho tentador a evitar: apagar o arquivo — AGENTS.md secao 2.9 manda ler o doc relevante antes de mudar, entao o guia precisa existir e estar certo.
- **Etapas estimadas**: 1

### ACH-TST-05 · AGENTS.md declara meta de 2689 testes; a contagem real do repo e 2784 em 289 arquivos

- **Severidade**: Baixa · **Confiança**: confirmado · **Modo**: EXECUTADO · **Refutação**: EXECUTADO
- **Onde**: `AGENTS.md:11`
- **Outros locais da mesma causa** (4): `CHANGELOG.md:64` · `docs/AUDITORIA_TECNICA_EXAUSTIVA_2026-09-02_R2_LIVE.md:14` · `docs/RECONCILIACAO_ONLINE_2026-08-31.md:46` · `docs/PLANO_MELHORIAS_50_ETAPAS_2026-09-13.md:728`
- **Evidência no código**:

```
- `bun run test:run` · `type-check` · `lint:strict` · `test:e2e`; meta 2689/2689 testes, 0 erros TS.
```

- **Saída observada**:

```
grep -rhoE '^\s*(it|test)(\.each\([^)]*\))?\s*\(' --include='*.test.ts' --include='*.test.tsx' src | wc -l => 2784
find src -name '*.test.ts' -o -name '*.test.tsx' | wc -l => 289
(34 desses sao it.each/test.each, que geram mais de um caso em execucao)
```

- **Causa raiz**: O numero 2689 vem de uma execucao de 2026-09-02 com 204 arquivos (docs/AUDITORIA_TECNICA_EXAUSTIVA_2026-09-02_R2_LIVE.md:14) e foi copiado para AGENTS.md como meta permanente. Hoje ha 289 arquivos .test.ts(x) em src/ com 2784 chamadas estaticas de it/test (e 34 delas sao .each, que expandem em execucao), enquanto docs/PLANO_MELHORIAS_50_ETAPAS_2026-09-13.md:728 ja registra 2736 — tres numeros diferentes em tres documentos. Nenhum gate de CI verifica a contagem, entao a 'meta' nao tem efeito algum. A divergencia ja esta parcialmente registrada em docs/auditoria/AUDITORIA_PLANEJADO_X_IMPLEMENTADO_2026-11-20.md:208.
- **Impacto no negócio**: O dono le 'meta 2689/2689 testes' como garantia de que a suite esta completa e verde. O numero nao corresponde ao repo nem e conferido por nada — uma decisao tomada com base nele parte de dado errado.
- **O que a verificação adversarial achou**: O texto continua na main de hoje (4ba245b, 2026-12-01), mas em AGENTS.md:23, nao :11 — `sed -n '23p' AGENTS.md` da exatamente "- `bun run test:run` · `type-check` · `lint:strict` · `test:e2e`; meta 2689/2689 testes, 0 erros TS." (ultimo commit do arquivo: 6873898, 2026-11-30). Nenhum agente corrigiu o numero. Rodei a contagem eu mesmo na main de hoje: `find src \( -name '*.test.ts' -o -name '*.test.tsx' \) | wc -l` => 361 arquivos; `grep -rhoE '^\s*(it|test)(\.each\([^)]*\))?\s*\(' --include='*.test.ts' --include='*.test.tsx' src | wc -l` => 3358 (3382 incluindo .skip/.only/.todo/.concurrent; 41 sao .each, que expandem em execucao). Procurei o gate que poderia salvar o achado e nao existe: `grep -rniE '2689|contagem de testes|numTotalTests|test count' .github/workflows scripts` nao retorna nenhuma ocorrencia em workflow nem script (o unico hit e um hash sha256 em scripts/graphify/requirements-linux-py311.lock), ou seja a "meta" nao e verificada por CI nenhum. A divergencia entre documentos tambem se confirma: docs/AUDITORIA_TECNICA_EXAUSTIVA_2026-09-02_R2_LIVE.md:14 (2689/204 arquivos), docs/RECONCILIACAO_ONLINE_2026-08-31.md:46 (2689/204), docs/PLANO_MELHORIAS_50_ETAPAS_2026-09-13.md:728 (2736/2736), docs/auditoria/AUDITORIA_PLANEJADO_X_IMPLEMENTADO_2026-11-20.md:442 ('2689 it/test em 308 arquivos, bate com a meta') e :2601 ('282 arquivos hoje'). Nao ha teste com outro nome cobrindo isso, porque o item nao e codigo: e um numero de documento sem fonte de verdade.
- **Correção na evidência original**: Dois ajustes no achado, sem derrubar a substancia: (1) a linha hoje e AGENTS.md:23, nao AGENTS.md:11 (o arquivo cresceu com a secao de worktree em 6873898); (2) os numeros 2784/289 sao do commit varrido 2c2486f (2026-11-22) e ja estao defasados — a main de hoje tem 3358 chamadas estaticas it(/test( em 361 arquivos .test.ts(x) de src/, logo o desvio contra a meta 2689 passou de ~95 para ~670 casos. A copia instalada em /tmp/.../scratchpad/proj esta no estado antigo (289 arquivos de teste), por isso executar a suite ali nao mediria a main; a evidencia executada e a contagem estatica rodada no proprio /home/user/Promo_Finance_V2.
- **Caminho de correção**: Tirar o numero cravado de AGENTS.md:11 e deixar o criterio verificavel: 'suite verde (bun run test:run), 0 erros TS'. Se o dono quiser o numero no documento, ele precisa ser gerado — o padrao do repo para isso ja existe em scripts/inventario/ e no workflow inventario-estado.yml, que regeneram documento a partir do codigo e falham quando diverge. Atalho tentador a evitar: so atualizar 2689 para 2784; em uma semana estara errado de novo e o repo volta a ter tres numeros conflitantes.
- **Etapas estimadas**: 1

---

## Achados refutados pela verificação adversarial (16)

Estes foram levantados por um auditor e **derrubados** por um verificador que leu o código. Ficam registrados para que ninguém gaste tempo neles de novo.

| Camada | Achado levantado | Por que não se sustenta |
|---|---|---|
| UI | Vocabulário de papéis do front cobre 4 dos 8 valores do enum app_role; 'contador' é colapsado em 'financeiro'… | As linhas citadas existem (AuthProvider.tsx:26-35 ROLE_ALIASES, :346-349 hasRole, useAuth.tsx:5 AppRole de 4 valores, ProtectedRoute.tsx:11, contabilRoutes.tsx:43, adminRoutes.tsx:177/185/201 — todos conferidos com sed -n). Mas as três afirmações que sustentam o achado caem:

(1) A premissa do título é factualmente falsa. ROLE_ALIASES cobre os 8 labels do enum, não 4. SELECT enumlabel FROM pg_enum WHERE… |
| EF | sso-logout aceita a anon key publica como sessao valida (guard sem checagem de `sub`) | A citacao esta certa (o trecho existe em supabase/functions/sso-logout/index.ts:26-29 e verify_jwt=false em supabase/config.toml:124-125), mas o exploit afirmado nao funciona: quem rejeita a anon key e o proprio auth.getClaims, nao o `if` do auditor. Em node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:2737-2748 (mesma logica da versao resolvida no runtime Deno — deno.lock:120 fixa @supabase/auth-js@2.69.1,… |
| EF | 9 Edge Functions deployadas em producao sem nenhum chamador (front, cron ou webhook) | A evidencia declarada e demonstravelmente falsa. O auditor afirma que "a unica mencao e a lista de deploy em .github/workflows/functions-deploy.yml". Rodei grep por cada um dos 9 nomes em todo o repo: TODOS tem bloco proprio em supabase/config.toml (calculo-iva:334, enviar-relatorios-tributarios-agendados:169, gerar-alertas-dispatcher:181, get-mapbox-token:211, n8n-dispatch:233, relatorio-diario-anomalias:264,… |
| EF | gerar-alertas-dispatcher nao autentica nada e descarta o segredo interno no repasse — a rota tipo=financeiro… | As duas afirmacoes do titulo caem na leitura do codigo. (1) "descarta o segredo interno": o repasse PRESERVA o Authorization. gerar-alertas-dispatcher/index.ts:57 `const authHeader = req.headers.get('Authorization') \|\| '';` e linha 64 `Authorization: authHeader,` dentro dos headers do fetch. (2) "tipo=financeiro nunca funciona": o alvo e `gerar-alertas`, que usa `exigirChamadaInterna`, e esse guard aceita o bearer… |
| EF | Allowlist de CORS cai, sem ALLOWED_ORIGINS, num dominio que nao e o host verificado de producao | O trecho existe (`_shared/cors.ts:18-20` tem ORIGENS_PADRAO começando em 'https://app.promo-finance.com') e a mecânica também (`origemCors` em 71-76 retorna `origensPermitidas[0]` na linha 75 quando a origem não está na lista). O que não se sustenta é o defeito. Primeiro, o valor devolvido no caso negado é deliberadamente um valor que o navegador vai rejeitar — o comentário em `cors.ts:60-64` diz isso, e o contrato… |
| RLS | nfe_create_conta_pagar_from_nfe busca fornecedor por CNPJ sem filtro de empresa dentro de SECURITY DEFINER | Os fatos de codigo conferem, mas o DANO descrito e impossivel e o enquadramento como furo de isolamento por empresa_id esta errado.

1) Trecho confirmado, linhas corretas. supabase/migrations/20260902180000_fix_nfe_vinculo_rpcs_sem_escopo.sql:57-59 tem o SELECT sem filtro; :62-63 tem o INSERT com empresa_id. Locais secundarios tambem corretos (20260825110000:3008, 20260723120045:209). Confirmado como versao VIGENTE… |
| RLS | Cinco fontes de autorizacao concorrentes: 57 policies exigem papel que nenhum usuario possui | Derrubado por medicao, em dois pontos. (A) A evidencia aponta para o lugar errado: supabase/migrations/20260825230000_initplan_rls_e67.sql:477 NAO contem o trecho citado — contem a policy admins_all_incentivos_fiscais (e exatamente a evidencia do 4o achado desta mesma lista). O trecho com profiles.role/super_admin esta em :311-313 do mesmo arquivo (entregas_obrigacoes_admin_all). (B) A afirmacao central e falsa.… |
| INT | 20 índices redundantes em 19 pares/trios sobre as mesmas colunas na mesma ordem, metade criada pelas… | Rodei em produção o GROUP BY (tabela, indkey) HAVING count(*)>1 só com índices não-parciais (pg_index + pg_class, nspname='public', indpred IS NULL): retornou 0 linhas ({"rows":[],"count":0}). Conferi também por nome: SELECT em pg_class para idx_contas_pagar_fornecedor, idx_contas_pagar_fornecedor_id_fk, idx_contas_pagar_data_vencimento, idx_cp_status_data_vencimento, idx_fornecedores_empresa_id_fk,… |
| ITG | webhook-replay dispara o worker com um corpo que o schema `.strict()` rejeita, e a falha é engolida | Já corrigido na main de hoje. O schema deixou de estar em webhook-retry-worker/index.ts (hoje a linha 13 é só `import { RetryBodySchema } from './schema.ts'`) e o arquivo supabase/functions/webhook-retry-worker/schema.ts:9-14 agora declara `z.object({ trigger: z.enum(['cron','replay']).optional(), limit: z.number().int().min(1).max(200).optional() }).strict()` — a chave `trigger` é aceita explicitamente, com… |
| INF | Cron da regua de cobranca falha todos os dias ha 9 dias: passa empresa_id NULL para uma funcao que rejeita… | Ja corrigido na main e em producao. supabase/migrations/20261130031500_remove_cron_processar_regua_cobranca_duplicado.sql (commit 05220a8) faz cron.unschedule('processar-regua-cobranca-diario'); a migration consta aplicada (SELECT em supabase_migrations.schema_migrations devolve version=20261130031500 name=remove_cron_processar_regua_cobranca_duplicado). SELECT em cron.job filtrando '%regua%' devolve UMA linha:… |
| TSV | Bucket comprovantes-financeiro: leitura e exclusão liberadas para qualquer usuário autenticado, sem escopo de… | Já corrigido. Rodei SELECT policyname, cmd, roles, qual, with_check FROM pg_policies WHERE schemaname='storage' AND tablename='objects' e as 4 policies do bucket hoje em produção exigem vínculo: cada uma é `bucket_id = 'comprovantes-financeiro' AND EXISTS (SELECT 1 FROM user_empresas ue WHERE ue.user_id = uid() AND ue.ativo = true AND ue.empresa_id::text = split_part(objects.name,'/',1))` — SELECT, INSERT… |
| TSV | eslint-plugin-jsx-a11y instalado mas nunca habilitado: 46 campos de formulário sem rótulo acessível passam no… | O mecanismo do achado é falso, e provei executando. Instalei nada: usei o eslint e o eslint-plugin-jsx-a11y já presentes na cópia do scratchpad, com um flat config próprio fora do repositório, e rodei o plugin sobre os 9 arquivos citados. Com `flatConfigs.recommended`: 0 problemas. Com `flatConfigs.strict` (que é mais severa que o recommended e inclui control-has-associated-label): 1 erro no total em todos os 9… |
| TST | Job post-merge-audit do CI dispara carga sintetica contra producao e nunca pode passar (payload invalido) | O bloco existe em .github/workflows/ci.yml:767-781, mas a linha 771 condiciona o job a `vars.ENABLE_PRODUCTION_SIMULATION_AUDIT == 'true'` e a variavel de repositorio vale "false" (github_list_actions_variables em adm01-debug/Promo_Finance_V2: ENABLE_PRODUCTION_SIMULATION_AUDIT=false, criada 2026-09-27, nunca atualizada). O job e sempre skipado em push na main: nao reprova CI e nao manda nada para producao. `git log… |
| TST | Ancora de regressao dos 3 motores de calculo tributario esta desligada e sem snapshot gravado | O fato literal confere: src/lib/__tests__/rt-snapshot-pre-correcao.test.ts:39 tem `describe.skip(...)` e nao existe src/lib/__tests__/__snapshots__/ (o unico __snapshots__ do repo e supabase/functions/_shared/__snapshots__). Mas o buraco implicado — 3 motores sem ancora de regressao — nao existe: os mesmos 3 motores tem teste ativo com assercao real, e eu executei. `./node_modules/.bin/vitest run` na copia… |
| TST | Teste de integracao do SSO tem titulo que promete o cenario bloqueado e assevera o caminho oposto | O titulo enganoso existe mesmo (supabase/functions/sso-test-login/index.test.ts:209-210) e o corpo assevera o contrario (linhas 227-229: auto_provision_users=true, would_jit_provision=true, provision_blocked_reason=null). Mas a conclusao do auditor — "O cenario 'JIT bloqueado' nao existe na suite" — e falsa. Ele existe, no arquivo vizinho que ele nao abriu: supabase/functions/sso-test-login/pipeline.test.ts:69-88,… |
| TST | Teste de integracao faz fallback para a URL do projeto Supabase de producao | As linhas existem (index.test.ts:18-21), mas nao configuram um desvio acidental para producao: nao ha outro projeto para onde apontar. O .env.example:18 ja distribui VITE_SUPABASE_URL=https://bwwbeyolnnzppeuhgkcd.supabase.co, logo o literal do `??` e identico ao valor documentado, e o CI passa exatamente esse secret de proposito — o job integration-tests existe para bater na funcao publicada… |

---

## Sobreposição entre camadas e achados que já não valem

Dez auditores trabalharam em paralelo, um por camada, sem ver o resultado dos outros. Isso dá cobertura, mas produz o mesmo problema descrito duas vezes por ângulos diferentes. **Antes de executar, leia esta seção**: ela diz onde dois achados são o mesmo trabalho e quais já foram corrigidos depois da varredura.

### Mesmo problema, dois achados

| Achados | O que é, de fato | Como tratar |
|---|---|---|
| `ACH-DB-03` + `ACH-RLS-05` | `fornecedores` isolado só por `user_id` | **Ambos já corrigidos** (ver abaixo). Nenhuma etapa. |
| `ACH-DB-02` + `ACH-RLS-02` | policies frouxas de `clientes` | Um trabalho só, mas `ACH-RLS-02` acrescenta um fato que o outro não tinha: **essas policies existem em produção e nenhuma migration do repositório as cria**. A correção tem de incluir gravar o estado real em migration, senão o próximo `db reset` traz as frouxas de volta. |
| `ACH-DB-01` + `ACH-RLS-07` | isolamento escrito em quatro dialetos | `ACH-DB-01` conta as tabelas; `ACH-RLS-07` nomeia os dialetos e mostra duas funções de corpo idêntico. Mesma frente de trabalho, etapas em lote por tabela. |
| `ACH-DB-04` + `ACH-RLS-06` | dois vocabulários de papel | `ACH-RLS-06` mede a consequência: **57 policies exigem papel que nenhum usuário possui hoje**. Usar esse número como critério de pronto. |
| `ACH-EF-*` + `ACH-CI-*` sobre `verify_jwt` | Edge Functions sem justificativa no `config.toml` | Três camadas apontaram o mesmo arquivo. Uma etapa, não três. |
| `ACH-RN-01` + `ACH-CI-02` sobre a régua | cron duplicado e função stub | **Já corrigido** (ver abaixo). |

### Já corrigidos depois da varredura — não gaste etapa neles

Medido em 2026-12-01, com a consulta ou o arquivo que comprova:

1. **`ACH-RN-01` / régua de cobrança** — migration `20261130031500_remove_cron_processar_regua_cobranca_duplicado.sql` apagou o cron das 9h; sobrou um job de régua, o das 12h, com 12 execuções bem-sucedidas; `processar_regua_cobranca` não é mais stub.
2. **`ACH-DB-03` e `ACH-RLS-05` / `fornecedores`** — nenhuma policy só-`user_id` restou e os 5 fornecedores têm `empresa_id`.
3. **`ACH-DB-05` / `audit_logs`** — nenhuma policy de `INSERT` com `WITH CHECK (true)`.
4. **`ACH-DB-08` / `search_path`** — zero das 170 funções `SECURITY DEFINER` sem `search_path`.
5. **`ACH-DB-09` / view materializada** — `anon` e `authenticated` sem `SELECT`: mitigado por privilégio, sem DDL.
6. **`ACH-TSV-*` / bucket `comprovantes-financeiro`** — as 4 policies de storage hoje exigem vínculo com a empresa pelo primeiro segmento do caminho do arquivo.
7. **20 índices redundantes** (`banco-integridade`) — a consulta de índices duplicados devolve **0** hoje. Mas a limpeza foi feita por DDL **fora** do histórico de migrations, e `20261117204500_indices_financeiros_ausentes.sql:74,88` e `20261117225000_indices_recuperados_da_445.sql:51` ainda recriam os índices redundantes: **num banco novo o problema volta**. Isso virou etapa própria na onda 8.
8. **`ACH-DB-10` / FKs sem índice** — as 5 originais foram indexadas; sobraram **duas** outras (`pedidos_compra.aprovado_por`, `analises_credito.cliente_id`).

### Severidade: por que não há nenhuma Crítica

A varredura levantou 11 achados como Crítica. A verificação adversarial rebaixou ou derrubou todos, e o motivo de cada um está no próprio achado. Os três padrões foram:

- **Risco latente, não dano em curso** — furo de isolamento entre empresas num sistema que tem **uma** empresa; `has_role` que ignora `is_active`/`expires_at` numa base onde **nenhum** papel está inativo ou expirado. Vira dano no dia em que o segundo caso existir, e por isso continua no plano — como Alta, não Crítica.
- **Já corrigido** — régua de cobrança, bucket de comprovantes.
- **Caminho fechado antes do ponto apontado** — por exemplo, o job de CI que pareceria disparar carga contra produção está atrás de uma variável de repositório que vale `false`, e a função de destino recusa `service_role` no guard antes de olhar o payload.

Nenhuma Crítica **não** significa "nada urgente": significa que, com o volume de dado de hoje, nenhum achado está causando perda ou vazamento neste momento. As 18 Altas são as que erram resultado ou quebram função importante.
