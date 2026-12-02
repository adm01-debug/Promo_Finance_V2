/**
 * Abertura de URLs externas com validação de esquema (E-006).
 *
 * Única porta para `window.open` no app (regra ESLint `no-restricted-properties`).
 * URLs vêm muitas vezes do banco/edge functions; sem checagem, um
 * `javascript:`/`data:` gravado ali executaria no nosso domínio — o React 19 só
 * bloqueia `javascript:` em `href`, não em `window.open`.
 *
 * Aceita: `https:`, `blob:`, `mailto:` e URLs da própria origem (rotas internas,
 * inclusive em dev sobre http://localhost). Abre sempre com `noopener,noreferrer`.
 */
import { logger } from '@/lib/logger';

const ESQUEMAS_PERMITIDOS = new Set(['https:', 'blob:', 'mailto:']);

/** URL normalizada se o esquema for permitido; senão `null`. */
export function urlExternaSegura(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  let destino: URL;
  try {
    destino = new URL(url.trim(), window.location.origin);
  } catch {
    return null;
  }
  if (destino.origin === window.location.origin) return destino.href;
  return ESQUEMAS_PERMITIDOS.has(destino.protocol) ? destino.href : null;
}

/**
 * Abre `url` em nova aba (padrão) ou na aba atual (`mesmaAba`, ex.: OAuth).
 * Devolve `false` quando a URL é recusada — nada é aberto.
 */
export function openExternal(url: unknown, opcoes: { mesmaAba?: boolean } = {}): boolean {
  const segura = urlExternaSegura(url);
  if (!segura) {
    logger.warn('[openExternal] URL recusada (esquema não permitido)', { url: String(url) });
    return false;
  }
  if (opcoes.mesmaAba) {
    window.location.assign(segura);
    return true;
  }
  // eslint-disable-next-line no-restricted-properties -- porta única, URL já validada
  window.open(segura, '_blank', 'noopener,noreferrer');
  return true;
}

/**
 * Abre uma aba vazia durante o gesto do usuário (antes de um `await`, senão o
 * navegador bloqueia o popup) com o `opener` já cortado. Sem `noopener` no
 * `window.open` porque com ele a referência volta `null` e não há como navegar
 * a aba depois. Use `navegarAba` para levá-la ao destino validado.
 */
export function abrirAbaVazia(): Window | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line no-restricted-properties -- porta única, aba vazia
  const aba = window.open('', '_blank');
  if (aba) aba.opener = null;
  return aba;
}

/** Leva a aba aberta por `abrirAbaVazia` à URL, se segura; senão fecha a aba. */
export function navegarAba(aba: Window, url: unknown): boolean {
  const segura = urlExternaSegura(url);
  if (!segura) {
    logger.warn('[openExternal] URL recusada (esquema não permitido)', { url: String(url) });
    aba.close();
    return false;
  }
  aba.location.href = segura;
  return true;
}
