# Mapa exaustivo das dependências do Bitrix24

Levantamento feito sobre `origin/main` (commit `69e0b5ae0`) em 2026-12-23, como
insumo obrigatório da regra do dono: _"só remova ou desligue uma integração com o
Bitrix24 depois que o substituto estiver implementado, testado e funcionando, e
depois que os dados necessários tiverem sido migrados e conferidos. Nenhuma
funcionalidade nova deve ser construída dependendo do Bitrix24."_

Este documento **não** substitui o registro de execução da substituição (que
acompanha as migrations e a PR que a implementa). Ele responde a uma pergunta
única: **onde o Bitrix24 ainda aparece hoje, o que é código vivo e o que é
histórico inerte** — para que nenhuma remoção se apoie em suposição.

## 1. Números do levantamento

Busca case-insensitive por `bitrix` em `src/`, `supabase/`, `scripts/` e
`.github/` da `main`:

| Área                                      | Arquivos que citam Bitrix |
| ----------------------------------------- | ------------------------- |
| `supabase/migrations/`                    | 64                        |
| `src/` (componentes, páginas, hooks, lib) | 69                        |
| `supabase/functions/`                     | 44                        |
| `scripts/`                                | 17                        |
| `.github/`                                | 2                         |
| **Total**                                 | **198**                   |

Esses 198 **não** são 198 dependências: a maioria são migrations históricas
(imutáveis por contrato do ledger) e comentários. O que decide a substituição é
a seção 2.

## 2. Código vivo — o que realmente fala com o Bitrix24

> **Estado após a #1445 (medido na branch `claude/feat-resgata-substitutos-bitrix-271226-1700`).**
> A tabela abaixo é histórica: descreve a `main` antes da substituição. **Hoje não há
> nenhuma chamada HTTP ao Bitrix em código de produção** — `grep -rlE
> "bitrix24\.com\.br|BITRIX24_DOMAIN|/rest/[0-9]+/" supabase/functions/` não devolve
> nada fora de testes e fixtures.

Busca por chamada HTTP real (`bitrix24.com`, `oauth/bitrix`, `/rest/<n>/`,
`fetch(`, `BITRIX24_DOMAIN`) separando código de produção de testes e fixtures:

- **Testes/fixtures** (não executam em produção): `bitrix24-webhook/__contracts__/valid/*.json`,
  `bitrix24-sync/index.test.ts`, `src/lib/bitrix/__tests__/conexao.test.ts`,
  `src/components/integracoes/__tests__/BitrixConexaoStatus.test.tsx`.
- **Código de produção, SIM (antes da #1445)** — 5 edge functions faziam `fetch()`
  para o REST do Bitrix e estão registradas no `.github/workflows/functions-deploy.yml`
  (deploy automático). Contagem medida em `origin/main` por função:

| Função                       | `fetch(` | `BITRIX24_DOMAIN` |
| ------------------------------- | -------- | ----------------- |
| `enviar-bitrix24-tributario`    | 1        | 2                 |
| `log-sped-bitrix24`             | 1        | 2                 |
| `sincronizar-anomalia-bitrix24` | 1        | 1                 |
| `sync-profile-to-bitrix`        | 3        | 1                 |
| `bitrix24-sync`                 | 2        | 1                 |

Total: **8 chamadas HTTP reais** em 5 funções deployadas. Consumidores na UI:
`src/hooks/usePdfTributario.ts` (já tem `canal: 'zapp' | 'bitrix24'`),
`src/hooks/useSincronizarAnomaliaBitrix.ts`, `src/hooks/useSpedContabil.ts`,
`src/pages/MeuPerfil.tsx`.

**Correção de uma versão anterior deste mapa**, que afirmava "o hub nunca foi
ligado em produção": era verdade para o **hub de UI**, não para estas 5 funções.
A tela prometia "Enviar para o Bitrix" e o encanamento **não era dormente** —
estava ativo e disparado por 4 pontos da interface.

### 2.1 Edge functions

| Função (antes)                  | Papel antes                                                         | Situação após a #1445                                                                    |
| ------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `bitrix24-sync`                 | sincronização com a API do Bitrix                                   | **removida** (substituto: `registro-operacional`)                                        |
| `enviar-bitrix24-tributario`    | envia análise tributária como deal                                  | **removida** (vira registro interno)                                                     |
| `log-sped-bitrix24`             | registra geração de SPED na timeline                                | **removida** (vira registro interno)                                                     |
| `sincronizar-anomalia-bitrix24` | abre tarefa de anomalia                                             | **substituída e renomeada** para `anomalia-registrar` (nunca precisou do Bitrix)          |
| `sync-profile-to-bitrix`        | espelha perfil                                                      | **substituída e renomeada** para `perfil-sincronizar` (grava em `profiles` + `audit_logs`) |
| `bitrix24-webhook`              | recebe eventos do Bitrix                                            | **mantido como shim**: autentica, grava em `webhooks_log` e responde 200 sem processar   |

#### Por que o `bitrix24-webhook` continua publicado

É a única função que ainda pode ser chamada pelo Bitrix. Ela não processa nada:
registra o evento em `webhooks_log` com idempotência e devolve `200`, para que o
Bitrix pare de reenviar. Apagá-la agora faria o Bitrix acumular entregas com erro
em vez de descartá-las. Só sai depois que o webhook for **removido no painel do
Bitrix** — passo 5 da seção 3.

Ela lê o segredo do **Vault** (`resolveSecret(supabase, 'bitrix24')`), não de
variável de ambiente.

#### Variáveis de ambiente

As cinco `BITRIX24_*` (`ACCESS_TOKEN`, `DOMAIN`, `CLIENT_ID`, `CLIENT_SECRET`,
`WEBHOOK_SECRET`) **não são lidas por nenhuma função** após a #1445 — foram
removidas do `env.manifest.json`. Removê-las do Vault é o passo 5 da seção 3.

### 2.2 Frontend

- Página `/bitrix24` (`src/pages/Bitrix24.tsx`) com `BitrixClientsTab`,
  `BitrixConfigTab`, `BitrixDealsTab`, `BitrixKpis`, `BitrixMappingTab`,
  `BitrixSyncLogsTab`.
- `src/components/integracoes/`: `BitrixConexaoStatus`, `BitrixEstagiosPanel`,
  `BitrixWebhookPanel` (+ aba e chip em `Integracoes.tsx` e `SistemaTab`).
- Hooks: `useBitrix24`, `useBitrixConexao`, `useSincronizarAnomaliaBitrix`.
- Libs: `src/lib/bitrix/conexao.ts`, `src/lib/bitrix/estagios.ts`.
- 22 arquivos em `src/` têm "Bitrix" no próprio nome; 69 citam a palavra em
  algum lugar (os 22 mais tipos, testes e comentários).

### 2.3 Banco

- 6 tabelas de integração: `bitrix24_activities`, `bitrix24_tokens`,
  `bitrix_oauth_tokens`, `bitrix_field_mappings`, `bitrix_sync_logs`,
  `bitrix_webhook_events`.
- 26 colunas `bitrix_*` em tabelas de negócio (`clientes`, `contas_receber`,
  `contas_pagar`, `boletos`, `anomalias_detectadas`,
  `elisao_tarefas_acionaveis`, `sped_contabil_arquivos`, `notas_fiscais`,
  `movimentacoes`, `transferencias`, `centros_custo`, `fornecedores`,
  `contatos_financeiros`, `alert_configurations`, `asaas_config`).
- `alert_configurations.notify_bitrix24_task` e `bitrix24_user_ids`.
- Função de gatilho `trigger_bitrix24_sync`.
- **`bitrix24_stage_mappings` NÃO é descartável**: desde `20261214100600` guarda
  o status interno do título (`status_interno` ↔ `lalamove_status`) e tem
  gatilho próprio (`fn_bitrix_stage_mappings_sync_status`). Continua.

### 2.4 Configuração e CI

- `env.manifest.json` / `.env.example`: `BITRIX24_ACCESS_TOKEN`,
  `BITRIX24_CLIENT_ID`, `BITRIX24_CLIENT_SECRET`, `BITRIX24_DOMAIN`
  (`BITRIX24_WEBHOOK_SECRET` só interessa ao webhook aposentado).
- `supabase/config.toml`: entrada de cada função `bitrix*`.
- `.github/workflows/functions-deploy.yml`: lista de deploy das mesmas funções.
- `scripts/healthcheck/fixtures/bitrix-deal.json`,
  `scripts/healthcheck/baseline/expected-webhooks.json`,
  `scripts/integrity/baseline/expected-policies.json`,
  `scripts/ci/baselines/vercel-headers.json` (citaram Bitrix por valores de
  baseline).

## 3. Regra de ordem para remover (não inverter)

1. Substituto funcionando em produção (`registro_operacional` + tela + edges
   `registro-operacional` / `tarefas-*`).
2. Dados migrados e conferidos (backfill idempotente + contagem conferida contra
   a origem).
3. Telas e edges dormentes **removidas** (apagar arquivo, não esconder com flag).
4. Só então **colunas e tabelas** `bitrix_*`, com guarda que aborta se encontrar
   qualquer linha ou valor preenchido.
5. Por último, variáveis de ambiente e entradas de CI.

Cada passo é uma PR própria. DDL em produção segue a regra 8 (PR aberta,
aplicação via `prod-migrate` com aprovação, `dry_run` primeiro).

## 4. O que este mapa constata sobre o estado atual

- Não há construção nova apoiada no Bitrix na `main`: as 198 menções são
  histórico, fixtures ou superfície a aposentar.
- O caminho de remoção está desobstruído no que depende de dado (as tabelas de
  integração estão vazias em produção, medido em 2026-12-21) e bloqueado no que
  depende de decisão (regra 8 para as migrations de limpeza).
