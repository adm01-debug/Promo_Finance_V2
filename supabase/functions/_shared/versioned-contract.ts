import { z, type ZodSchema, type ZodTypeAny } from './zod.ts';
import { createValidationErrorResponse } from './contract-response.ts';
import { corsHeadersPara } from './cors.ts';
import { createLogger } from './observability.ts';

export const CONTRACT_VERSION_HEADER = 'x-contract-version';
export const SUPPORTED_CONTRACT_VERSIONS = ['v1', 'v2'] as const;
export type ContractVersion = (typeof SUPPORTED_CONTRACT_VERSIONS)[number];

/**
 * Data em que a v2 passou a existir (cdaca4dc, 2026-11-25) — é desde quando a
 * v1 dos contratos `validateVersionedContract` está descontinuada. Vira o
 * `Deprecation: @<epoch>` (RFC 9745) das respostas v1.
 */
export const DEPRECACAO_V1_PADRAO = '2026-11-25T00:00:00Z';

/** Mesma coisa para n8n-callback, receber-venda-aprovada e credito-solicitacao. */
export const DEPRECACAO_V1_CALLBACKS = '2026-12-25T00:00:00Z';

interface VersionedContractOptions<V1, V2> {
  v1: ZodSchema<V1>;
  v2: ZodSchema<V2>;
  functionName: string;
}

export type VersionedContractResult<V1, V2> =
  | { success: true; version: 'v1'; data: V1; deprecated: true; unknownKeys: string[] }
  | { success: true; version: 'v2'; data: V2; deprecated: false; unknownKeys: string[] }
  | { success: false; response: Response };

/**
 * E-173: contrato com N versões. `versions` em ordem (mais antiga → corrente);
 * `upgrade[vN]` converte um payload vN validado para a versão seguinte, então
 * o handler só enxerga a versão corrente. `sunset` (ISO) desliga a versão:
 * depois da data a resposta é 410 `CONTRACT_VERSION_SUNSET`.
 */
export interface ContractSpec<S extends Record<string, ZodTypeAny>, C extends keyof S & string> {
  functionName: string;
  versions: S;
  current: C;
  /** Versão assumida quando o pedido não informa nenhuma (padrão: a mais antiga). */
  defaultVersion?: keyof S & string;
  upgrade: { [K in Exclude<keyof S & string, C>]: (data: z.output<S[K]>) => unknown };
  /** ISO 8601: a partir de quando a versão está descontinuada (header `Deprecation`). */
  deprecatedSince?: Partial<Record<keyof S & string, string>>;
  /** ISO 8601: a partir de quando a versão é recusada com 410 (header `Sunset`). */
  sunset?: Partial<Record<keyof S & string, string>>;
}

export type ContractParseResult<T> =
  | {
      success: true;
      /** Versão pedida pelo chamador (antes do upgrade). */
      version: string;
      /** Payload já convertido para a versão corrente. */
      data: T;
      deprecated: boolean;
      /** Chaves que o chamador mandou e o schema ignorou (observabilidade). */
      unknownKeys: string[];
      /** Headers de versão para devolver em toda resposta desta requisição. */
      headers: Record<string, string>;
    }
  | { success: false; response: Response };

interface Resolucao {
  versao: string;
  corpo: unknown;
}

function requestedVersion(req: Request, payload: unknown, padrao: string): string {
  const fromHeader = req.headers.get(CONTRACT_VERSION_HEADER)?.trim().toLowerCase();
  if (fromHeader) return fromHeader;
  if (typeof payload === 'object' && payload !== null) {
    const fromBody = (payload as { contract_version?: unknown }).contract_version;
    if (typeof fromBody === 'string' && fromBody.trim()) {
      return fromBody.trim().toLowerCase();
    }
  }
  return padrao;
}

/**
 * Corpo a validar. O envelope `{contract_version?, data}` (sem outras chaves) é
 * desembrulhado; num corpo plano, `contract_version` é só o seletor de versão
 * e sai antes do schema — senão a v1 explícita caía no `.strict()`.
 */
function contractPayload(payload: unknown, versao: string, padrao: string): unknown {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return payload;
  const candidato = payload as Record<string, unknown>;
  const chaves = Object.keys(candidato);
  const ehEnvelope =
    versao !== padrao &&
    candidato.data !== undefined &&
    chaves.every((k) => k === 'data' || k === 'contract_version');
  if (ehEnvelope) return candidato.data;
  if (!('contract_version' in candidato)) return payload;
  const { contract_version: _seletor, ...resto } = candidato;
  return resto;
}

function chavesDesconhecidas(schema: ZodTypeAny, corpo: unknown): string[] {
  let alvo: ZodTypeAny = schema;
  while (alvo instanceof z.ZodEffects) alvo = alvo.innerType();
  if (!(alvo instanceof z.ZodObject)) return [];
  if (typeof corpo !== 'object' || corpo === null || Array.isArray(corpo)) return [];
  const conhecidas = new Set(Object.keys(alvo.shape));
  return Object.keys(corpo).filter((k) => !conhecidas.has(k));
}

function epoch(iso: string): number {
  return Math.floor(Date.parse(iso) / 1000);
}

/** Headers `X-Contract-Version`, `Deprecation: @epoch` (RFC 9745) e `Sunset` (RFC 8594). */
export function headersDeVersao(
  versao: string,
  opcoes: { deprecated: boolean; deprecatedSince?: string; sunset?: string }
): Record<string, string> {
  const headers: Record<string, string> = { 'X-Contract-Version': versao };
  if (opcoes.deprecated) {
    headers.Deprecation = opcoes.deprecatedSince ? `@${epoch(opcoes.deprecatedSince)}` : 'true';
  }
  if (opcoes.sunset) headers.Sunset = new Date(opcoes.sunset).toUTCString();
  return headers;
}

function respostaJson(
  req: Request,
  status: number,
  corpo: Record<string, unknown>,
  extras: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...corsHeadersPara(req), ...extras, 'Content-Type': 'application/json' },
  });
}

/** Métrica `contract_version_usage{fn,version}` — vai para edge_function_logs. */
function registrarUso(functionName: string, versao: string, deprecated: boolean): void {
  createLogger(functionName).info('contract_version_usage', {
    context: { fn: functionName, version: versao, deprecated },
  });
}

interface Nucleo {
  functionName: string;
  versoes: string[];
  padrao: string;
  corrente: string;
  deprecatedSince: Record<string, string | undefined>;
  sunset: Record<string, string | undefined>;
  now: () => number;
}

/** Passos comuns: versão → sunset → corpo → schema da versão pedida. */
function resolver(
  req: Request,
  payload: unknown,
  n: Nucleo,
  schemaDe: (v: string) => ZodTypeAny
):
  | {
      ok: true;
      r: Resolucao;
      data: unknown;
      headers: Record<string, string>;
      unknownKeys: string[];
    }
  | { ok: false; response: Response } {
  const versao = requestedVersion(req, payload, n.padrao);
  if (!n.versoes.includes(versao)) {
    return {
      ok: false,
      response: respostaJson(req, 422, {
        code: 'UNSUPPORTED_CONTRACT_VERSION',
        message: `Versão de contrato não suportada: ${versao}`,
        fields: [
          {
            path: CONTRACT_VERSION_HEADER,
            message: `Use ${n.versoes.join(' ou ')}`,
            code: 'invalid_enum_value',
          },
        ],
      }),
    };
  }

  const deprecated = versao !== n.corrente;
  const headers = headersDeVersao(versao, {
    deprecated,
    deprecatedSince: n.deprecatedSince[versao],
    sunset: n.sunset[versao],
  });

  const sunset = n.sunset[versao];
  if (sunset && n.now() >= Date.parse(sunset)) {
    return {
      ok: false,
      response: respostaJson(
        req,
        410,
        {
          code: 'CONTRACT_VERSION_SUNSET',
          message: `A versão ${versao} do contrato foi desligada em ${sunset}. Use ${n.corrente}.`,
          fields: [],
        },
        headers
      ),
    };
  }

  const schema = schemaDe(versao);
  const corpo = contractPayload(payload, versao, n.padrao);
  const result = schema.safeParse(corpo);
  if (!result.success) {
    return {
      ok: false,
      response: createValidationErrorResponse(result.error, {
        ...corsHeadersPara(req),
        ...headers,
      }),
    };
  }

  registrarUso(n.functionName, versao, deprecated);
  return {
    ok: true,
    r: { versao, corpo },
    data: result.data,
    headers,
    unknownKeys: chavesDesconhecidas(schema, corpo),
  };
}

/**
 * Define um contrato versionado. O handler recebe só a versão corrente: cada
 * versão antiga passa pelo seu `upgrade` em cadeia e o resultado é revalidado
 * contra o schema corrente.
 */
export function defineContract<S extends Record<string, ZodTypeAny>, C extends keyof S & string>(
  spec: ContractSpec<S, C>
) {
  const versoes = Object.keys(spec.versions);
  const nucleo = (now: () => number): Nucleo => ({
    functionName: spec.functionName,
    versoes,
    padrao: spec.defaultVersion ?? versoes[0],
    corrente: spec.current,
    deprecatedSince: { ...(spec.deprecatedSince ?? {}) },
    sunset: { ...(spec.sunset ?? {}) },
    now,
  });

  return {
    functionName: spec.functionName,
    versions: versoes,
    current: spec.current,
    parse(
      req: Request,
      payload: unknown,
      opcoes: { now?: () => number } = {}
    ): ContractParseResult<z.output<S[C]>> {
      const res = resolver(req, payload, nucleo(opcoes.now ?? Date.now), (v) => spec.versions[v]);
      if (!res.ok) return { success: false, response: res.response };

      let data: unknown = res.data;
      const upgrades = spec.upgrade as Record<string, (d: unknown) => unknown>;
      for (let i = versoes.indexOf(res.r.versao); i < versoes.indexOf(spec.current); i++) {
        data = upgrades[versoes[i]](data);
      }
      if (res.r.versao !== spec.current) {
        const final = spec.versions[spec.current].safeParse(data);
        if (!final.success) {
          return {
            success: false,
            response: createValidationErrorResponse(final.error, {
              ...corsHeadersPara(req),
              ...res.headers,
            }),
          };
        }
        data = final.data;
      }

      return {
        success: true,
        version: res.r.versao,
        data: data as z.output<S[C]>,
        deprecated: res.r.versao !== spec.current,
        unknownKeys: res.unknownKeys,
        headers: res.headers,
      };
    },
  };
}

/** Contrato de `defineContract`: o `data` devolvido já está na versão corrente. */
interface ContratoDefinido<T> {
  parse(req: Request, payload: unknown): ContractParseResult<T>;
}

/**
 * Contrato v1/v2 sem upgrade (forma original): v1 é o padrão e está
 * descontinuada desde `DEPRECACAO_V1_PADRAO`; o handler trata as duas formas.
 * Aceita também um contrato pronto de `defineContract`, com upgrade.
 */
export function validateVersionedContract<T>(
  req: Request,
  payload: unknown,
  contrato: ContratoDefinido<T>
): ContractParseResult<T>;
export function validateVersionedContract<V1, V2>(
  req: Request,
  payload: unknown,
  options: VersionedContractOptions<V1, V2> & { sunsetV1?: string; now?: () => number }
): VersionedContractResult<V1, V2>;
export function validateVersionedContract<V1, V2>(
  req: Request,
  payload: unknown,
  options:
    | ContratoDefinido<unknown>
    | (VersionedContractOptions<V1, V2> & { sunsetV1?: string; now?: () => number })
): VersionedContractResult<V1, V2> | ContractParseResult<unknown> {
  if ('parse' in options) return options.parse(req, payload);
  const res = resolver(
    req,
    payload,
    {
      functionName: options.functionName,
      versoes: [...SUPPORTED_CONTRACT_VERSIONS],
      padrao: 'v1',
      corrente: 'v2',
      deprecatedSince: { v1: DEPRECACAO_V1_PADRAO },
      sunset: { v1: options.sunsetV1 },
      now: options.now ?? Date.now,
    },
    (v) => (v === 'v2' ? options.v2 : options.v1) as unknown as ZodTypeAny
  );
  if (!res.ok) return { success: false, response: res.response };

  if (res.r.versao === 'v2') {
    return {
      success: true,
      version: 'v2',
      data: res.data as V2,
      deprecated: false,
      unknownKeys: res.unknownKeys,
    };
  }
  return {
    success: true,
    version: 'v1',
    data: res.data as V1,
    deprecated: true,
    unknownKeys: res.unknownKeys,
  };
}

export function contractVersionHeaders(version: ContractVersion): Record<string, string> {
  return headersDeVersao(version, {
    deprecated: version === 'v1',
    deprecatedSince: DEPRECACAO_V1_PADRAO,
  });
}
