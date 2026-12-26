/** Peças comuns das duas edges: resposta JSON e leitura do POST assinado. */
import {
  CABECALHO_ASSINATURA,
  CABECALHO_TIMESTAMP,
  conferirAssinaturaCompativel,
  type ModoAssinatura,
} from './assinatura.ts';
import {
  type ContractFieldError,
  normalizeValidationFields,
  VALIDATION_ERROR_CODE,
} from '../contract-response.ts';

export function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

export type { ContractFieldError };

/** Código do corpo quando o JSON nem chega a ser objeto (sintaxe, não contrato). */
/**
 * Código do corpo por status, igual ao mapa canônico `CODIGOS_ERRO` de
 * `_shared/http-errors.ts` — onde JSON ilegível também é 422, não 400.
 */
const CODIGO_POR_STATUS: Record<number, string> = {
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: VALIDATION_ERROR_CODE,
};

/** Código do corpo quando o JSON nem chega a ser objeto. */
export const CODIGO_JSON_INVALIDO = 'INVALID_JSON';

/**
 * Envelope único de erro do projeto (`_shared/contract-response.ts`):
 * `{ code, message, fields[] }`. Toda recusa por contrato sai em 422 com
 * `code: VALIDATION_ERROR`; a lista `fields` diz QUAL campo caiu e por quê,
 * que era o que o `{ erro: 'x' }` sozinho não contava.
 *
 * `erro` continua no corpo de propósito: os emissores de hoje (Champions,
 * Gifts, Design e Estoki) leem esse campo. Tirá-lo seria quebrar o contrato
 * em nome de unificá-lo — a unificação é aditiva.
 */
export function erroDeValidacao(
  erro: string,
  campos?: ContractFieldError[] | unknown,
  extra?: Record<string, unknown>,
  status = 422,
  code?: string,
): Response {
  const fields = Array.isArray(campos) && campos.every((c) => typeof c === 'object' && c !== null && 'path' in c)
    ? campos as ContractFieldError[]
    : normalizeValidationFields(campos);
  return json(
    {
      code: code ?? CODIGO_POR_STATUS[status] ?? VALIDATION_ERROR_CODE,
      message: erro,
      fields,
      // compatibilidade com os emissores atuais (ver acima)
      erro,
      ...extra,
    },
    status,
  );
}

/** Atalho: recusa de um campo só, no formato de `fields`. */
export function campo(path: string, message: string, code = 'invalid'): ContractFieldError[] {
  return [{ path, message, code }];
}

/** Registrador de erro que o sistema pode injetar nos handlers (`logErro`). */
export type LogErro = (...args: unknown[]) => void;

/**
 * O registrador do sistema quando ele passa um; sem ele, `console.error` (como
 * sempre foi). É o único `console.*` das funções de servidor do kit: quem
 * injeta `logErro` não tem nenhuma chamada a `console` no caminho de erro.
 */
export function registradorDe(logErro?: LogErro): LogErro {
  return logErro ?? console.error;
}

const NOME_DE_ERRO = /^[A-Za-z]{1,40}$/;
const CODIGO_DE_ERRO = /^[A-Z0-9]{3,10}$/;
const MOTIVO_DE_ERRO = /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/;

/**
 * O que do erro pode ir para o log: nome da classe, código (SQLSTATE, PGRST...)
 * e a mensagem só quando ela é um motivo em snake_case (`coluna_cheia`). Texto
 * livre, `details` e `hint` ficam de fora: o Postgres põe ali o valor da linha
 * ("Key (email)=(...)"), que pode ser dado pessoal ou o corpo do evento.
 */
export function motivoDoErro(erro: unknown): string {
  const e = (erro && typeof erro === 'object' ? erro : { message: erro }) as Record<string, unknown>;
  const partes = [
    typeof e.name === 'string' && NOME_DE_ERRO.test(e.name) ? e.name : null,
    typeof e.code === 'string' && CODIGO_DE_ERRO.test(e.code) ? e.code : null,
    typeof e.message === 'string' && e.message.length <= 80 && MOTIVO_DE_ERRO.test(e.message) ? e.message : null,
  ].filter((p): p is string => p !== null);
  return partes.length > 0 ? partes.join(' ') : 'erro_sem_codigo';
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Lê o corpo cru, confere a assinatura e devolve o JSON — ou a Response de recusa.
 * Sem segredo configurado a edge recusa tudo (falha fechada).
 */
export async function lerPostAssinado(
  req: Request,
  segredos: string[],
  agoraMs?: number,
  modo?: ModoAssinatura,
): Promise<{ corpo: Record<string, unknown> } | { resposta: Response }> {
  if (req.method !== 'POST') return { resposta: json({ erro: 'metodo_nao_permitido' }, 405) };
  const texto = await req.text();
  const conferida = await conferirAssinaturaCompativel({
    segredos,
    modo,
    assinatura: req.headers.get(CABECALHO_ASSINATURA),
    timestamp: req.headers.get(CABECALHO_TIMESTAMP),
    corpo: texto,
    agoraMs,
  });
  if (!conferida.ok) {
    // sem segredo é erro de configuração do sistema, não do remetente
    const status = conferida.motivo === 'sem_segredo' ? 500 : 401;
    return { resposta: json({ erro: conferida.motivo }, status) };
  }
  try {
    const corpo = JSON.parse(texto);
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) throw new Error('objeto');
    return { corpo };
  } catch {
    return {
      resposta: erroDeValidacao(
        'json_invalido',
        campo('$', 'corpo nao e um objeto JSON', 'invalid_json'),
        undefined,
        422,
        CODIGO_JSON_INVALIDO,
      ),
    };
  }
}
