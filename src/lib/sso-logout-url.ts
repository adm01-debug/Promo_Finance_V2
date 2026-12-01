/**
 * E-010 — a URL de logout devolvida pela edge `sso-logout` só é seguida se for
 * `https:` e apontar para o host do IdP cadastrado (`idp_host`, devolvido pela
 * mesma função a partir de `sso_providers`). Qualquer outra coisa (`javascript:`,
 * `http:`, host estranho, resposta sem `idp_host`) cai no `/auth` local.
 */
export function urlLogoutSsoSegura(logoutUrl: unknown, idpHost: unknown): string | null {
  if (typeof logoutUrl !== 'string' || typeof idpHost !== 'string' || !idpHost) return null;
  let url: URL;
  try {
    url = new URL(logoutUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.host.toLowerCase() !== idpHost.toLowerCase()) return null;
  return url.toString();
}
