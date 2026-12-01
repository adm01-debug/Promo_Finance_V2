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

  it('recusa quando a função não devolve idp_host (fallback /auth)', () => {
    expect(urlLogoutSsoSegura('https://login.idp.example.com/logout', undefined)).toBeNull();
    expect(urlLogoutSsoSegura(undefined, idp)).toBeNull();
  });
});
