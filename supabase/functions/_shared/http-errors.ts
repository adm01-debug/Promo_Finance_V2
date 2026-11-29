import { corsHeaders, corsHeadersPara } from './cors.ts';
import { normalizeValidationFields, type ContractFieldError } from './contract-response.ts';

/**
 * M?dulo ?nico de erro HTTP das Edge Functions (E-154).
 *
 * Por que existe: o reposit?rio tinha ~8 formatos de erro diferentes
 * (`{code,message,fields}` ? m?o, `{error,details,timestamp}` do
 * `createErrorResponse`, `JSON.stringify({ error })` cru, `{success:false}`,
 * `{ok:false}`...). Quem consome a API ? o app, o n8n, o painel de suporte ?
 * n?o conseguia tratar erro de forma uniforme porque o campo que carrega a
 * mensagem mudava de fun??o para fun??o.
 *
 * Contrato: toda resposta de erro ?
 * `{ code, message, fields?: [{path,message,code}], request_id }`
 * com CORS aplicado, onde `code` ? um dos c?digos de `CodigoErro`. O
 * `request_id` ecoa o `x-request-id` da requisi??o quando presente, para
 * correlacionar o erro na tela com a linha em `edge_function_logs`.
 */

export const CODIGOS_ERRO = {
  VALIDATION_ERROR: 422,
  INVALID_JSON: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  UNPROCESSABLE: 422,
  INTERNAL: 500,
  UPSTREAM_ERROR: 502,
  SECRET_MISSING: 503,
} as const;

export type CodigoErro = keyof typeof CODIGOS_ERRO;

export interface CorpoErro {
  code: CodigoErro;
  message: string;
  fields?: ContractFieldError[];
  request_id?: string;
  [extra: string]: unknown;
}

/**
 * Resposta de erro can?nica.
 *
 * `code` tamb?m define o status HTTP (`CODIGOS_ERRO`) ? o call site n?o
 * repete o n?mero e n?o tem como divergir dele. Se o status vier expl?cito
 * e diferente do mapa, prevalece o do mapa: a sem?ntica ? do c?digo, n?o de
 * quem chama.
 */
export function problem(
  req: Request | undefined,
  code: CodigoErro,
  message: string,
  fields?: unknown,
  extra?: Record<string, unknown>,
  status?: number,
  headersOverride?: Record<string, string>
): Response {
  const headers = headersOverride ?? (req ? corsHeadersPara(req) : corsHeaders);
  const requestId = req?.headers.get('x-request-id') ?? undefined;

  const corpo: CorpoErro = { code, message };
  const fieldsNormalizados = normalizeValidationFields(fields);
  if (fieldsNormalizados.length > 0) corpo.fields = fieldsNormalizados;
  if (requestId) corpo.request_id = requestId;
  if (extra) Object.assign(corpo, extra);

  return new Response(JSON.stringify(corpo), {
    status: status ?? CODIGOS_ERRO[code],
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

/** Detalhe de erro interno só vai para o log, nunca para o corpo da resposta. */
function logErroInterno(detalhe: unknown) {
  try {
    const texto = detalhe instanceof Error ? (detalhe.stack ?? detalhe.message) : String(detalhe);
    console.error('[problema-http]', texto);
  } catch {
    console.error('[problema-http] detalhe não serializável');
  }
}

/** A??car para os casos mais frequentes. */
export const erros = {
  validacao: (req: Request | undefined, fields: unknown, message = 'Payload inv?lido') =>
    problem(req, 'VALIDATION_ERROR', message, fields),
  jsonInvalido: (
    req: Request | undefined,
    headers?: Record<string, string>,
    message = 'JSON malformado'
  ) =>
    problem(
      req,
      'INVALID_JSON',
      message,
      [{ path: '$', message, code: 'invalid_json' }],
      undefined,
      undefined,
      headers
    ),
  naoAutorizado: (req: Request | undefined, message = 'N?o autenticado') =>
    problem(req, 'UNAUTHORIZED', message),
  proibido: (req: Request | undefined, message = 'Acesso negado') =>
    problem(req, 'FORBIDDEN', message),
  naoEncontrado: (req: Request | undefined, message = 'Recurso n?o encontrado') =>
    problem(req, 'NOT_FOUND', message),
  metodoNaoPermitido: (req: Request | undefined, permitidos: string) =>
    problem(req, 'METHOD_NOT_ALLOWED', `M?todo n?o permitido. Use ${permitidos}.`),
  rateLimitado: (req: Request | undefined, retryAfter?: number) =>
    problem(
      req,
      'RATE_LIMITED',
      'Muitas requisi??es. Tente novamente em instantes.',
      undefined,
      retryAfter ? { retry_after: retryAfter } : undefined
    ),
  /**
   * 500 nunca devolve a mensagem recebida: ela costuma vir de `err.message`
   * e expor detalhe interno (SQL, caminho, nome de tabela/segredo) ao
   * cliente. O detalhe vai para o log; o cliente recebe o texto fixo.
   */
  interno: (req: Request | undefined, detalhe?: unknown) => {
    if (detalhe) logErroInterno(detalhe);
    return problem(req, 'INTERNAL', 'Erro interno');
  },
  /** Mesmo motivo do `interno`: o corpo do upstream pode ter dado sensível. */
  upstream: (req: Request | undefined, detalhe?: unknown) => {
    if (detalhe) logErroInterno(detalhe);
    return problem(req, 'UPSTREAM_ERROR', 'Falha no serviço de origem');
  },
  segredoAusente: (req: Request | undefined, nome: string) =>
    problem(req, 'SECRET_MISSING', `Segredo ${nome} n?o configurado`),
} as const;
