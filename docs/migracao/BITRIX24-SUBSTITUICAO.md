
## Fase 3 — webhooks do Bitrix24 aposentados (2026-12-21)

Medido em produção antes do corte: **0 linhas** em `bitrix_oauth_tokens` e nenhum consumidor lendo
os eventos recebidos. O único efeito do `bitrix24-webhook` era gravar em `public.webhooks_log`
(auditoria/replay) — não havia lógica de negócio a substituir.

| Peça | Antes | Agora |
|---|---|---|
| `bitrix24-webhook` | validava, autenticava e registrava o evento | **mantém** prova de origem (HMAC `x-bitrix-signature` / `x-webhook-token` / `application_token`), rate limit e o registro em `webhooks_log`; não processa e responde `{success:true, aposentado:true}` |
| `webhook-retry-worker` | reenviava `source=bitrix24` ao endpoint | evento é **fechado como processado** (`replayed`), sem HTTP — reenviar queimaria tentativas sem efeito |
| `webhook-simulator` | cenários `ONCRMDEALADD`/`ONCRMDEALUPDATE` | alvo `bitrix24-webhook` removido |
| `expert-agent` | prompt "Integração com Bitrix24 CRM" | prompt citava CRM do Bitrix — substituído pelo registro operacional interno |
| `sync-profile-to-bitrix` | espelhava perfil como contato do CRM | grava `profiles` (telefone/avatar/nome) + `audit_logs`; sem Bitrix |

Por que o endpoint **não** foi removido do deploy: o caminho ainda é publicado e um `event_handler`
esquecido do lado do Bitrix passaria a receber 404 (o retry do lado deles). Respondendo 200 com o
registro em `webhooks_log`, o evento fica auditado e o remetente para de insistir.

O que **ainda** fala com o Bitrix e depende das PRs abertas (não pode ser desligado por esta fase):

- `bitrix24-sync` (ações `connection_status`, `test_connection`, `sync_deals`, `sync_contacts`,
  `sync_companies`, `export_payment_status`, `sync_elisao_task`, `sync_boleto`) e seus consumidores
  `useBoletos`, `useOportunidadesElisao`, `usePdfTributario`, `useSpedContabil`, `useSincronizarAnomaliaBitrix`
  — trocados nas PRs #1264/#1268/#1260/#1261/#1263/#1265.
- Telas dormentes: `/bitrix24` (`pages/Bitrix24.tsx`, `useBitrix24`, `components/bitrix/*`),
  `BitrixConexaoStatus`, `BitrixEstagiosPanel`, `BitrixWebhookPanel`, `SistemaTab`, `regraAlertaModel`,
  `lib/bitrix/*` — só saem depois que as edges acima apontarem para `registro-operacional` (Fase 4).
- `_shared/validation.ts` (schemas `Bitrix24Webhook*`/`Bitrix24Sync*`), `_shared/webhook-auth.ts`,
  `env.manifest.json` (`BITRIX24_*`) — continuam necessários enquanto as duas peças acima existirem.
