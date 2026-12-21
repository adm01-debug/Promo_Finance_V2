# Substituição do Bitrix24 — registro operacional nativo

O Bitrix24 era um hub **planejado** neste sistema (deals para o PDF tributário, tarefa para
anomalia, tarefa para elisão, timeline para SPED, aviso para boleto). Esta entrega mede o que
existe de verdade, cria o substituto dentro do próprio Finance e troca as cinco telas que
prometiam registrar algo lá por um registro interno único — sem remover nada antes de o
substituto estar funcionando.

## 1. O que foi medido em produção (2026-12-21)

Projeto `bwwbeyolnnzppeuhgkcd` (leitura via `POST /v1/projects/<ref>/database/query`):

| Medição                                                                                                                                                                                                                                                                | Resultado                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Linhas nas 7 tabelas `bitrix%*`                                                                                                                                                                                                                                        | **0** em todas                                                                    |
| Valores preenchidos nas colunas de negócio `bitrix_*` (`clientes.bitrix_contact_id`, `contas_receber.bitrix_deal_id`, `boletos.bitrix_id`, `anomalias_detectadas.bitrix_task_id`, `elisao_tarefas_acionaveis.bitrix_task_id`, `sped_contabil_arquivos.bitrix_deal_id`) | **0**                                                                             |
| `alert_configurations.notify_bitrix24_task`                                                                                                                                                                                                                            | `false` nas 3 linhas                                                              |
| `bitrix24_user_ids` preenchido                                                                                                                                                                                                                                         | 0 linhas                                                                          |
| `elisao_tarefas_acionaveis`                                                                                                                                                                                                                                            | 5 linhas (2 pendentes, 2 em andamento, 1 concluída), nenhuma com `bitrix_task_id` |

Leitura: **nada de negócio mora no Bitrix24 neste sistema** — o hub nunca foi conectado. O que
existia era promessa de produto: as telas ofereciam "Enviar para o Bitrix"/"Criar tarefa" e, ao
falhar, deixavam o usuário sem registro nenhum.

## 2. O substituto

### Banco (migration `20261221120000_bitrix24_substituicao_nativa.sql`)

- `registro_operacional` — cada linha é um **fato da operação** (análise tributária, geração de
  SPED, anomalia revisada, boleto, tarefa de elisão). Campos: `empresa_id` (obrigatório, FK
  `empresas`), `tipo`, `titulo`, `resumo`, `status` (`aberto`/`em_andamento`/`concluido`/
  `cancelado`), `prioridade` (`baixa`/`media`/`alta`/`urgente`), `origem_tabela` + `origem_id`
  (o objeto de negócio que originou o fato), `valor`, `dados jsonb`, `responsavel_id`,
  `criado_por`, `chave_unica`, `concluido_em`, `criado_em`, `atualizado_em` (trigger `touch`).
- Índice único **por empresa** `(empresa_id, chave_unica)` — dois tenants podem registrar o
  mesmo documento (mesmo CNPJ, mesma competência) sem colidir. `chave_unica` nula é permitida e
  não deduplica.
- `registro_operacional_eventos` — trilha do fato (substitui o comentário de timeline do deal):
  `tipo` (`criado`, `atualizado`, `barramento_falhou`, ...), `mensagem`, `dados`, `autor_id`.
- `registro_operacional_publicar(...)` — `SECURITY DEFINER`, `search_path=''`, chama
  `eventos_publicar` (barramento RB-004 já existente) para a malha receber o fato; `EXECUTE` só
  para `service_role`. Sem o barramento no ambiente (ex.: banco de teste) devolve `NULL` em vez
  de derrubar o registro.
- GRANT + RLS + policies na mesma migration: `authenticated` vê e mexe apenas no que
  `public.empresa_acessivel(empresa_id)` permitir; eventos herdam o acesso do registro pai.
- Backfill: as 5 tarefas de `elisao_tarefas_acionaveis` viram registros
  `tipo='elisao.tarefa'` com `chave_unica = 'elisao.tarefa:<empresa_id>:<id>'` (a mesma chave que
  a edge gera por padrão), preservando `dados` (`tipo_oportunidade`, `checklist`, `prazo`,
  `data_vencimento`, `status_origem`, `tipo_origem`) e `responsavel_id`.

### Edge `registro-operacional` (`verify_jwt = true`)

| Ação                 | O que faz                                                                                                                                                                                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `registrar` (padrão) | Autoriza o usuário (JWT válido + `user_empresas` ativa), faz upsert idempotente por `(empresa_id, chave_unica)`, grava evento `criado`/`atualizado`, manda recado ao time pelo **Zapp Web V2** quando o fato aceita texto (tributário, SPED, boleto) e publica no barramento |
| `consultar`          | Devolve o fato + timeline de eventos, sempre filtrando pela empresa informada e pelo vínculo do usuário com ela                                                                                                                                                              |

Resposta: `{ success, canal: 'registro_interno', registroId, registroUrl:
'/registro-operacional?registro=<id>', criado, eventoId, recado, dealId, dealUrl }` — os campos
`dealId`/`dealUrl` ficam (nulos) só para não quebrar quem ainda lê os nomes antigos.

O recado ao time continua sendo **por Zapp** (decisão do dono de 14/12/2026); o Bitrix24 nunca foi
canal de aviso real.

### Tela `/registro-operacional`

Nova página "Registro Operacional" (menu **Cadastros**): seletor de empresa, filtros por tipo,
status e texto, lista dos fatos com valor e data, painel de detalhe com dados do fato, link para
a origem (`drillUrl` interno ou anexo `https`) e linha do tempo de eventos. Abre por link direto
(`?registro=<id>`), como fazem os toasts "Ver registro".

## 3. O que mudou nos consumidores (nomes antigos mantidos)

| Antes (Bitrix24)                                             | Agora                                                                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `useEnviarBitrix24Tributario` → deal + comentário            | invoca `registro-operacional` `tipo='tributario.analise'`, chave `periodo:<período>`, valor = economia anual                          |
| `useSpedContabil.postBitrixLog` → timeline do deal           | `tipo='sped.gerado'`, chave `sped:<tipo>:<ano>`, status derivado (bloqueado→aberto, gerado→em_andamento, transmitido→concluido)       |
| `useSincronizarAnomaliaBitrix` → tarefa no Bitrix            | `tipo='anomalia.revisada'`, status pelo parecer, prioridade `critica`→`urgente`                                                       |
| `syncBitrixBoleto` → aviso ao time                           | `tipo='boleto.enviado'` + recado Zapp (mesmo texto de antes)                                                                          |
| `sincronizarBitrix` (elisão) → tarefa "[RECUPERAÇÃO FISCAL]" | `tipo='elisao.tarefa'`, aba "Ações" mostra **Registrado / Não registrado** pelo `registro_operacional`, não mais por `bitrix_task_id` |

Os nomes de hook/flag no código foram mantidos de propósito para não quebrar chamadores;
`vite-env.d.ts` documenta o canal como `'zapp' | 'registro_interno'`.

## 4. O que fica dormente (não removido nesta entrega)

Telas e utilitários de administração do Bitrix continuam no repositório, sem uso pelas telas
operacionais: `useBitrixConexao`, `BitrixConexaoStatus`, `BitrixEstagiosPanel`,
`BitrixWebhookPanel`, `pages/Integracoes.tsx`, `pages/Bitrix24.tsx`, `SistemaTab`,
`regraAlertaModel` (`notify_bitrix24_task`, `bitrix24_user_ids`), `hooks/useBitrix24.ts`,
`lib/bitrix/*`, `components/bitrix/*`, `components/integracoes/*`.

Colunas `bitrix_*` e tabelas `bitrix%*` **não** foram apagadas: estão vazias (medido acima) e
remover coluna é irreversível. Ficam inertes até a Fase 4.

## 5. Verificação executada

| O quê                                 | Como                                                                                                                                                      | Resultado                                                                                                                               |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Migration aplica 2x sem erro          | Postgres descartável, stubs de `empresas`/`auth.users`/`empresa_acessivel`/`eventos_publicar`                                                             | OK                                                                                                                                      |
| Backfill                              | 5 fixtures (1 sem empresa)                                                                                                                                | 4 migradas, valores/status/chaves/dados conferidos, a sem empresa ignorada                                                              |
| Idempotência                          | reaplicar migration após o backfill                                                                                                                       | nenhuma linha duplicada                                                                                                                 |
| Índice único por tenant               | mesma `chave_unica` em duas empresas / duplicada na mesma                                                                                                 | aceita entre tenants, bloqueia dentro do tenant                                                                                         |
| Trigger `touch`                       | `UPDATE`                                                                                                                                                  | `atualizado_em > criado_em`                                                                                                             |
| RLS                                   | `SET ROLE authenticated` com empresa A liberada                                                                                                           | lê só empresa A, `INSERT` em outra empresa e evento de registro alheio bloqueados                                                       |
| Privilégios                           | `has_function_privilege`                                                                                                                                  | `publicar` só `service_role`; `touch` sem `EXECUTE` público                                                                             |
| Degradação sem barramento             | `DROP FUNCTION eventos_publicar` e chamar `publicar`                                                                                                      | devolve `NULL`, sem exceção                                                                                                             |
| Edge                                  | `deno check` + `deno test registro-operacional/`                                                                                                          | 15/15 verdes                                                                                                                            |
| Edge — governança                     | regras E-162/E-163 e `edge-functions.security.test.ts`                                                                                                    | 16/16 e 6/6                                                                                                                             |
| Suíte Deno completa                   | `deno test supabase/functions/`                                                                                                                           | 1059 passaram; 4 falhas são do teste JIT de SSO, que exige rede (também falhavam antes)                                                 |
| Frontend                              | `tsc --noEmit`                                                                                                                                            | 0 erros (o pacote `xlsx` vendorizado estava como symlink quebrado no `node_modules`; extraído conforme `BALANCO_AGENTES_2026-12-17.md`) |
| Frontend — lint                       | `eslint` nos 15 arquivos tocados                                                                                                                          | 0 erros (1 aviso `max-lines` na página nova)                                                                                            |
| Frontend — testes                     | `vitest run` em `src/hooks`, `src/pages/tributario`, `src/lib/tributario`, `anomalias-review-queue`, `sped-ecf-wizard` + contratos de rota/paleta/sidebar | 2773 + 60 testes verdes                                                                                                                 |
| Replay das migrations do zero         | `bash scripts/db/replay-migrations.sh`                                                                                                                    | 1255 aplicadas, 0 falharam (backfill lê colunas opcionais via `to_jsonb`, tolerante a schema divergente)                                |
| Gate – FK nova nasce com índice       | `scripts/integrity/17_fk_sem_indice.sql` no replay                                                                                                        | `rls.fk_sem_indice 0 0 pass` (3 índices nas FKs novas)                                                                                  |
| Dropdown de deploy das Edge Functions | `node scripts/security/test-functions-deploy-opcoes.mjs`                                                                                                  | OK, 124 funções em ordem, `registro-operacional` incluída                                                                               |
| Formatação                            | `prettier --check` nos arquivos alterados                                                                                                                 | limpo                                                                                                                                   |

## 6. O que NÃO foi verificado

- **Banco de produção:** a migration não foi aplicada (regra 8 — DDL vai por PR, aplicada pelo
  caminho do repo). Até lá, `/registro-operacional` mostra lista vazia e "não encontrado".
- **Deploy:** o ambiente Vercel estava com limite de rate (`retry in 24h`) durante a entrega, então
  o preview desta branch não foi observado em navegador.
- **Recado no Zapp em produção:** coberto por teste com `fetchImpl` falso; envio real não foi
  disparado nesta entrega.

## 7. Fase 3 — webhooks do Bitrix24 aposentados (2026-12-21)

Medido em produção antes do corte: **0 linhas** em `bitrix_oauth_tokens` e nenhum consumidor lendo
os eventos recebidos. O único efeito do `bitrix24-webhook` era gravar em `public.webhooks_log`
(auditoria/replay) — não havia lógica de negócio a substituir.

| Peça                     | Antes                                       | Agora                                                                                                                                                                                                  |
| ------------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bitrix24-webhook`       | validava, autenticava e registrava o evento | **mantém** prova de origem (HMAC `x-bitrix-signature` / `x-webhook-token` / `application_token`), rate limit e o registro em `webhooks_log`; não processa e responde `{success:true, aposentado:true}` |
| `webhook-retry-worker`   | reenviava `source=bitrix24` ao endpoint     | evento é **fechado como processado** (`replayed`), sem HTTP — reenviar queimaria tentativas sem efeito                                                                                                 |
| `webhook-simulator`      | cenários `ONCRMDEALADD`/`ONCRMDEALUPDATE`   | alvo `bitrix24-webhook` removido                                                                                                                                                                       |
| `expert-agent`           | prompt "Integração com Bitrix24 CRM"        | prompt citava CRM do Bitrix — substituído pelo registro operacional interno                                                                                                                            |
| `sync-profile-to-bitrix` | espelhava perfil como contato do CRM        | grava `profiles` (telefone/avatar/nome) + `audit_logs`; sem Bitrix                                                                                                                                     |

Por que o endpoint **não** foi removido do deploy: o caminho ainda é publicado e um `event_handler`
esquecido do lado do Bitrix passaria a receber 404 (o retry do lado deles). Respondendo 200 com o
registro em `webhooks_log`, o evento fica auditado e o remetente para de insistir.

Estado em 2026-12-21 (PR #1268): a Fase 4 de código foi executada.

- `supabase/functions/bitrix24-sync/` (1164 linhas) e `_shared/bitrix-estagios.ts` foram removidos —
  nenhum consumidor no front chamava a edge (as 8 ações já tinham equivalente em `registro-operacional`).
  Saíram também de `supabase/config.toml`, `contracts.registry.ts`, `functions-deploy.yml` e do
  `create-handler-gate_test.ts`.
- Telas e utilitários dormentes removidos: `/bitrix24` (`pages/Bitrix24.tsx`, `useBitrix24`,
  `components/bitrix/*`, `lib/bitrix/*`), `BitrixConexaoStatus`, `BitrixEstagiosPanel`,
  `BitrixWebhookPanel`, `useBitrixConexao`, chip/card do Bitrix em `Integracoes.tsx` e `SistemaTab`,
  `bitrix_trigger_stage` e o canal/flag `bitrix24` das regras de alerta.
- Colunas `bitrix_*` lidas pela UI de boletos deixaram de ser exibidas/gravadas (`BoletoPreviewPanel`,
  `useBoletos`, tipos de boletos e `financial.ts`), e `Bitrix24Deal`/`Bitrix24SyncStatus` saíram.
- `_shared/validation.ts`: `Bitrix24SyncSchema` removido (os schemas do webhook ficam, ele segue publicado).
- `env.manifest.json` e `.env.example`: `BITRIX24_CLIENT_ID`, `BITRIX24_CLIENT_SECRET` e `BITRIX24_DOMAIN`
  removidas (só a `bitrix24-sync` as consumia). `BITRIX24_WEBHOOK_SECRET` fica, pelo webhook aposentado.
- `bitrix24-webhook` continua publicado e dormente de propósito (seção 7 acima).

Fica para a Fase 4 de banco (regra 8 — migration em PR própria, depois do deploy): apagar as colunas
`bitrix_*` e as tabelas `bitrix%*`.

## 8. Fase 4 — aposentar (quando e como)

Depois de a migration estar em produção e o Registro Operacional em uso:

1. **Backfill pós-deploy**: reaplicar o bloco 3 da migration (é idempotente por `NOT EXISTS`) para
   pegar tarefas de elisão criadas entre o deploy e o cutover das telas.
2. **Conferir**: `SELECT count(*) FROM registro_operacional WHERE tipo='elisao.tarefa'` igual ao
   número de tarefas com `empresa_id` e o mesmo `origem_id` de cada uma.
3. **Remover telas dormentes** listadas na seção 4 (apagar arquivo, não desligar por feature flag).
4. **Só então** remover colunas `bitrix_*` (uma migration por coluna, com `DROP COLUMN`) e as
   tabelas `bitrix%*` — nessa ordem, confirmando 0 linhas e 0 referências antes de cada passo.
