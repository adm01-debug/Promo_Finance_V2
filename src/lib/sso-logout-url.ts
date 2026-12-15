/**
 * E-010 — a URL de logout devolvida pela edge `sso-logout` só é seguida se for
 * `https:`; com `idp_host` na resposta, o host também tem de ser o do IdP
 * cadastrado. Qualquer outra coisa (`javascript:`, `http:`, `data:`, host
 * diferente do `idp_host`) cai no `/auth` local.
 *
 * Sem `idp_host` vale só o filtro de esquema: o deploy de Edge Function é
 * manual (`functions-deploy.yml`), e a `sso-logout` publicada antes do E-010
 * não devolve o campo. Exigi-lo deixaria todo logout SSO só local até alguém
 * publicar a função. A checagem de host vem na mesma resposta da URL, então a
 * defesa real é o esquema aqui e o filtro de host feito na própria edge.
 */
export function urlLogoutSsoSegura(logoutUrl: unknown, idpHost: unknown): string | null {
  if (typeof logoutUrl !== 'string') return null;
  let url: URL;
  try {
    url = new URL(logoutUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (typeof idpHost === 'string' && idpHost && url.host.toLowerCase() !== idpHost.toLowerCase()) {
    return null;
  }
  return url.toString();
}
