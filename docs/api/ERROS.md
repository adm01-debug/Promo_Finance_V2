# Erros das Edge Functions — envelope e semântica de status

Fonte única: `supabase/functions/_shared/http-errors.ts` (`problem()` e `erros.*`).
O contrato ainda **não é uniforme**: 41 funções respondem erro com a chave
`error` fora do envelope (lista em [Dívida restante](#dívida-restante)). O teste
`supabase/functions/_shared/contract-coverage_test.ts` reprova
`JSON.stringify({ error ... })` como primeira chave e o status 400 literal
(E-157/E-158), e trava a dívida de corpo `{ error }` em qualquer forma —
helper local (`json({ error }, 401)`, `jsonComCors`, `res`) e
`{ ok|success: false, error }` — para não crescer.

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
| `fields`     | sempre em 422      | erro por campo; `path` com ponto (`itens.0.valor`), `$` = corpo |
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

## Versões de contrato (v1/v2) nos webhooks

`defineContract` (`_shared/versioned-contract.ts`). O chamador escolhe pelo header
`x-contract-version` ou pelo campo `contract_version`; sem nenhum dos dois vale a
**v1**. A resposta devolve `x-contract-version`, e a v1 traz `Deprecation`.

| Webhook                  | O que a v2 exige a mais                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| `n8n-callback`           | `event_id` (na v1 a chave é o hash do corpo)                           |
| `receber-venda-aprovada` | `payload.os_id`; `valor_total`, `valor_liquido` e `total` só em número |
| `credito-solicitacao`    | `payload.valor_total` em número ou `null`                              |

`asaas-webhook`, `bitrix24-webhook`, `bling-webhook` e `whatsapp-webhook` já tinham
v1/v2. Versão desconhecida é 422 `UNSUPPORTED_CONTRACT_VERSION`; versão encerrada é
410 `CONTRACT_VERSION_SUNSET`. Os três da tabela não têm data de fim da v1: ela só
entra (`sunset`) depois que os chamadores migrarem.

Garantia de compatibilidade: `<fn>/compat_test.ts` roda as fixtures congeladas de
`__contracts__/v1/` e exige o mesmo efeito no banco que a v2.

## Exceções conhecidas

- Status explícito fora do mapa, mantido por contrato: 402 (créditos do gateway
  de IA esgotados, `code: UPSTREAM_ERROR`), 413/415 (`upload-anexo`: tamanho e
  tipo de arquivo) e o repasse do status do provedor em `cnpja-lookup`.
- `scim-server` segue a RFC 7644 (400 com `scimType`), exigida pelos IdPs.
- Webhooks de provedor (`bling-webhook`, `asaas-webhook`, `bitrix24-webhook`,
  `whatsapp-webhook`) usam o mesmo envelope; o status é o que o provedor
  interpreta (ex.: 503 + `Retry-After` para pedir reenvio).

## Dívida restante

O teste barra o `status: 400` literal. Falha de validação de entrada já é 422 em
todas as funções. Ainda respondem 400 por helper local, por não serem validação
de entrada: `bling-proxy` (troca do código OAuth recusada), `conciliacao-proxy` e
`nfe-vinculo-proxy` (erro de RPC), `sefaz-manifestar`, `sso-callback` (erro do IdP)
e `sso-initiate` (IdP sem `authorization_endpoint`). `mcp-query`, ferramenta
interna, mantém 400 com `{ error }` fixado pelos testes dela.

Textos obrigatórios que hoje aceitam `""` estão em `ACEITA_VAZIO`
(`contract-exaustivo_test.ts`); a lista só encolhe.

### Corpo `{ error }` fora do envelope

202 respostas em 41 funções ainda devolvem `error` em vez de `{ code, message }`.
Contagem por arquivo em `DIVIDA_CORPO_ERROR` (`contract-coverage_test.ts`): o
teste falha se o número de um arquivo subir e também se cair sem a lista ser
atualizada. Quem consome essas funções deve ler `message ?? error`.

- **Helper local com `{ error }`** (`json`, `res`, `jsonComCors`, `jsonResp`,
  `jsonResponse`, `respostaJson`): aceitar-convite 12, api-keys-manage 1,
  bling-proxy 10, ci-security-gate-log 4, comparar-benchmark-setorial 3,
  consulta-tributaria 8, convidar-contador 5, convidar-usuario 1 (405 responde
  `{ error: codigo, message }`), enviar-convite-organizacao 9,
  enviar-digest-conformidade 12, executar-regua-cobranca 4,
  gerar-dre-tributaria 3, gerar-heatmap-tributario 6,
  gerar-snapshots-conformidade 8, mcp-query 29, n8n-callback 6,
  notify-performance-alert 1, overlay-rejeicoes-auditoria 7,
  prever-carga-tributaria 3, sso-callback 6, sso-generate-metadata 1,
  sso-initiate 5, sso-logout 4, sync-catalogo-cclasstrib 4 (inclui
  `{ ok: false, error }`), sync-profile-to-bitrix 6, validar-token-contador 8,
  whatsapp-ia-proativo 12.

- **`{ ok|success: false, error }` por helper**: digest-silenciamentos-erro 2,
  monitorar-erros-frontend 2, sync-aliquota-referencia 2,
  sync-catalogo-ncm-nbs 2, sync-fundamentacao-legal 2.
- **`{ ok|success: false, error }` direto no `Response`** (7): executar-relatorios,
  gerar-alertas, gerar-alertas-tributarios, monitor-health,
  open-finance (503 sem provedor), reprocessar-creditos-ibscbs,
  sefaz-dfe-dispatcher.
- **Contrato lido pelo app, manter até migrar o consumidor**: external-data
  (`error: 'EXTERNAL_DB_NOT_CONFIGURED'`, lido por
  `src/hooks/financial/externalData.ts`) e o evento SSE de erro de
  gerar-pacote-evidencias (`send({ error })`, lido por
  `src/hooks/useGerarEvidenciasStream.ts`).
