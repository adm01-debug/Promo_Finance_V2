# Integração n8n — Triagem, Tarefas e Roteamento por Score

## Endpoints

- **Dispatch (backend → n8n)**: `POST /functions/v1/n8n-dispatch`
  Header obrigatório: `x-n8n-secret: <N8N_DISPATCH_SECRET>` (sem ele a função responde 401). O secret é conferido com comparação timing-safe em `n8n-dispatch/index.ts:99` **antes** do kill-switch de integração — requisição sem o header nunca recebe o 503 que revelaria a configuração.

  ```json
  {
    "event_type": "driver_approval",
    "risk_score": 82,
    "entity_id": "uuid",
    "payload": { "driver_id": "..." }
  }
  ```

  Busca todas as configs habilitadas em `n8n_workflow_configs` cujo `event_type` bata e `min/max_risk_score` cubram o score, aplica `filters`, envia POST ao `webhook_url` com retry/timeout e loga em `n8n_dispatch_logs`.

- **Callback (n8n → backend)**: `POST /functions/v1/n8n-callback`
  Autenticação obrigatória (`supabase/functions/n8n-callback/index.ts:2-5`): HMAC-SHA256 do corpo com `N8N_CALLBACK_SECRET`, enviado em `x-n8n-signature: sha256=<hex>`. Fallback transitório: `x-n8n-secret: <N8N_CALLBACK_SECRET>` (desligado com `N8N_CALLBACK_SEGREDO_ESTATICO=off`).
  Ações: `create_task`, `update_driver_approval`, `create_alert`, `log`.

## Cadastro de workflow

```sql
INSERT INTO n8n_workflow_configs (name, event_type, webhook_url, min_risk_score, max_risk_score, filters)
VALUES ('Triagem risco alto', 'driver_approval', 'https://n8n.exemplo/webhook/xyz', 70, 100, '{}');
```

## Templates de workflow (importar no n8n)

### 1. Triagem de eventos

`Webhook` → `Switch` (por `event_type`) → ramifica para Slack/Email/Task.

### 2. Criação de tarefas (risco médio)

`Webhook (min=40,max=69)` → `HTTP Request` → callback `create_task`:

```json
{ "action": "create_task", "payload": { "subject": "Revisar motorista", "deal_id": 1234 } }
```

### 3. Disparo condicional (risco alto ≥ 70)

`Webhook` → `IF risk_score >= 70` → paralelo: Slack urgente + task própria (ação `create_task`, grava em `public.tarefas`) + callback `create_alert`.

> **Sem Bitrix24.** O Bitrix24 foi substituído pelo módulo próprio de tarefas (`public.tarefas`) e pelo Registro Operacional. As ações `create_task` e `create_alert` do `n8n-callback` já operam de forma nativa — o nome das ações foi mantido para não exigir mudança nos workflows. **Nenhum workflow novo deve abrir tarefa, alerta ou sincronização no Bitrix24.**

## Chamada a partir do código

```ts
await supabase.functions.invoke('n8n-dispatch', {
  body: {
    event_type: 'driver_approval',
    risk_score: driver.risk_score,
    entity_id: driver.id,
    payload: driver,
  },
});
```
