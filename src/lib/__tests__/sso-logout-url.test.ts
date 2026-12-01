import { describe, expect, it } from 'vitest';
import { urlLogoutSsoSegura } from '../sso-logout-url';

describe('urlLogoutSsoSegura (E-010)', () => {
  const idp = 'login.idp.example.com';

  it('aceita https do host do IdP', () => {
    const url = 'https://login.idp.example.com/logout?post_logout_redirect_uri=x';
    expect(urlLogoutSsoSegura(url, idp)).toBe(url);
  });

  it.each([
    ['javascript:', 'javascript:alert(document.cookie)'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['http: no host do IdP', 'http://login.idp.example.com/logout'],
    ['host estranho', 'https://evil.example.net/logout'],
    ['subdomínio parecido', 'https://login.idp.example.com.evil.net/logout'],
    ['URL inválida', 'não é url'],
  ])('recusa %s', (_rotulo, url) => {
    expect(urlLogoutSsoSegura(url, idp)).toBeNull();
  });

  it('recusa quando a função não devolve logout_url (fallback /auth)', () => {
    expect(urlLogoutSsoSegura(undefined, idp)).toBeNull();
    expect(urlLogoutSsoSegura(null, idp)).toBeNull();
  });

  // sso-logout publicada antes do E-010 (deploy de edge é manual): sem idp_host
  // o logout no IdP continua funcionando, e só https passa.
  it('sem idp_host (edge antiga) aceita https', () => {
    const url = 'https://login.idp.example.com/logout';
    expect(urlLogoutSsoSegura(url, undefined)).toBe(url);
    expect(urlLogoutSsoSegura(url, null)).toBe(url);
  });

  it.each([
    ['javascript:', 'javascript:alert(document.cookie)'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['http:', 'http://login.idp.example.com/logout'],
    ['URL inválida', 'não é url'],
  ])('sem idp_host (edge antiga) ainda recusa %s', (_rotulo, url) => {
    expect(urlLogoutSsoSegura(url, undefined)).toBeNull();
  });
});
