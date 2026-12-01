# Erros das Edge Functions — envelope e semântica de status

Fonte única: `supabase/functions/_shared/http-errors.ts` (`problem()` e `erros.*`).
Nenhuma função monta erro à mão: `JSON.stringify({ error ... })` e o status 400
literal reprovam o teste `supabase/functions/_shared/contract-coverage_test.ts`
(E-157/E-158).

## Envelope

Todo erro responde `Content-Type: application/json`, com CORS, neste formato:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Payload inválido",
  "fields": [{ "path": "email", "message": "Invalid email", "code": "invalid_string" }],
  "request_id": "b6f1c0e2-..."
}
```

| Campo        | Quando vem         | Uso                                                             |
| ------------ | ------------------ | --------------------------------------------------------------- |
| `code`       | sempre             | decisão do cliente (tabela abaixo)                              |
| `message`    | sempre             | texto para a tela (PT-BR)                                       |
| `fields`     | erro de entrada    | erro por campo; `path` com ponto (`itens.0.valor`), `$` = corpo |
| `request_id` | com `x-request-id` | correlaciona a tela com `edge_function_logs`                    |
| extras       | conforme a função  | ex.: `retry_after`, `reason`, `details`, `checklist`            |

No app, `edgeFieldErrors(err)` e `applyEdgeFieldErrors(form, err, mapPath?)`
(`src/lib/edge-function-error.ts`) levam `fields` para o campo do formulário
(react-hook-form `setError`); exemplo em `ConviteUsuarioDialog`.

## Códigos e status

| Situação                                        | `code`               | Status | Helper                               |
| ----------------------------------------------- | -------------------- | ------ | ------------------------------------ |
| Corpo fora do schema (Zod)                      | `VALIDATION_ERROR`   | 422    | `validatePayload().response`         |
| JSON malformado                                 | `INVALID_JSON`       | 422    | `parseJsonBody().response`           |
| Regra de negócio impede a operação              | `UNPROCESSABLE`      | 422    | `problem(req, 'UNPROCESSABLE', ...)` |
| Sem token / token inválido                      | `UNAUTHORIZED`       | 401    | `erros.naoAutorizado`                |
| Autenticado sem permissão (papel, empresa, MFA) | `FORBIDDEN`          | 403    | `erros.proibido`                     |
| Recurso inexistente                             | `NOT_FOUND`          | 404    | `erros.naoEncontrado`                |
| Método HTTP errado                              | `METHOD_NOT_ALLOWED` | 405    | `erros.metodoNaoPermitido`           |
| Conflito de estado (já decidido, duplicado)     | `CONFLICT`           | 409    | `problem(req, 'CONFLICT', ...)`      |
| Limite de requisições                           | `RATE_LIMITED`       | 429    | `erros.rateLimitado`                 |
| Falha inesperada no servidor                    | `INTERNAL`           | 500    | `erros.interno`                      |
| Provedor externo falhou ou respondeu lixo       | `UPSTREAM_ERROR`     | 502    | `erros.upstream`                     |
| Segredo/variável de ambiente não configurado    | `SECRET_MISSING`     | 503    | `erros.segredoAusente`               |

Regras:

1. **Não existe 400.** Entrada inválida — schema, JSON ou campo obrigatório — é
   422 com `fields`. Validação manual depois do Zod é sinal de schema frouxo:
   endureça o schema (`.min(1)`, `.nonempty()`, `.uuid()`).
2. **Auth separa 401 de 403.** 401 só quando a identidade falha; papel, vínculo
   com a empresa e MFA são 403.
3. **Segredo ausente é 503**, não 500 nem 400: o cliente não tem o que corrigir.
4. **500 não vaza detalhe.** `erros.interno` registra a exceção no log e devolve
   texto fixo; mensagem de SQL, tabela ou segredo nunca vai para o corpo.
5. **429 traz `retry_after`** (segundos) quando a função sabe o prazo.

## Exceções conhecidas

- Status explícito fora do mapa, mantido por contrato: 402 (créditos do gateway
  de IA esgotados, `code: UPSTREAM_ERROR`), 413/415 (`upload-anexo`: tamanho e
  tipo de arquivo) e o repasse do status do provedor em `cnpja-lookup`.
- `scim-server` segue a RFC 7644 (400 com `scimType`), exigida pelos IdPs.
- Webhooks de provedor (`bling-webhook`, `asaas-webhook`, `bitrix24-webhook`,
  `whatsapp-webhook`) usam o mesmo envelope; o status é o que o provedor
  interpreta (ex.: 503 + `Retry-After` para pedir reenvio).

## Dívida restante

O teste barra o `status: 400` literal. Ainda passam 400 numérico a helper local
(`json(400, ...)`, `responder(req, 400, ...)`, `res(..., 400)`): bling-proxy,
conciliacao-proxy, consulta-tributaria, credito-analise, credito-solicitacao,
mcp-query, n8n-callback, nfe-vinculo-proxy, notify-performance-alert,
sefaz-manifestar, sso-callback, sso-generate-metadata, sso-initiate, sso-logout,
sso-validate-config, validar-token-contador e whatsapp-ia-proativo. Migrar para
`problem()` função a função, conferindo o consumidor (app ou integração).
