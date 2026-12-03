import { getRouteMeta } from '@/lib/navigation';

/**
 * Mensagem `{ type: 'nav', url }` que o service worker (public/sw.js e
 * public/sw-push.js) envia ao clicar numa notificação com a aba já aberta.
 * Devolve o destino in-app (path + search + hash) ou `null` se a mensagem
 * não for de navegação, apontar para outra origem ou para uma rota que não
 * existe no app (N-187).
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
  // N-187: o destino vem de fora (payload da notificação, que o servidor monta
  // e o SW repassa). Mesma origem não basta: sem conferir contra as rotas
  // reais, um caminho inventado levava a pessoa para a tela de 404 — e um
  // payload malicioso escolheria qualquer caminho do app. `getRouteMeta` cobre
  // rota exata e rota com parâmetro; as 6 rotas sem entrada são /auth,
  // /auth/corporate, /reset-password e as 3 de debug só-DEV, nenhuma delas
  // destino legítimo de notificação.
  if (!getRouteMeta(target.pathname)) return null;
  return `${target.pathname}${target.search}${target.hash}`;
}
