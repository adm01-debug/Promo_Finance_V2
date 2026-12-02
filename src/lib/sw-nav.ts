/**
 * Mensagem `{ type: 'nav', url }` que o service worker (public/sw.js e
 * public/sw-push.js) envia ao clicar numa notificação com a aba já aberta.
 * Devolve o destino in-app (path + search + hash) ou `null` se a mensagem
 * não for de navegação ou apontar para outra origem.
 */
export function resolveSwNavTarget(data: unknown, origin: string): string | null {
  if (!data || typeof data !== 'object') return null;
  const { type, url } = data as { type?: unknown; url?: unknown };
  if (type !== 'nav' || typeof url !== 'string' || url.trim() === '') return null;
  let target: URL;
  try {
    target = new URL(url, origin);
  } catch {
    return null;
  }
  if (target.origin !== origin) return null;
  return `${target.pathname}${target.search}${target.hash}`;
}
