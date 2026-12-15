import { describe, expect, it } from 'vitest';
import { ipWhitelistFormSchema } from '../ip-whitelist-schema';

const base = { ip_address: '203.0.113.10', cidr_range: '', description: 'Escritório' };

describe('ipWhitelistFormSchema', () => {
  it('aceita IPv4 e normaliza CIDR vazio para null', () => {
    const r = ipWhitelistFormSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.success && r.data).toEqual({
      ip_address: '203.0.113.10',
      cidr_range: null,
      description: 'Escritório',
    });
  });

  it('aceita IPv6 e CIDR v4/v6, aparando espaços', () => {
    expect(ipWhitelistFormSchema.safeParse({ ...base, ip_address: ' 2001:db8::1 ' }).success).toBe(
      true
    );
    const v4 = ipWhitelistFormSchema.safeParse({ ...base, cidr_range: ' 203.0.113.0/24 ' });
    expect(v4.success && v4.data.cidr_range).toBe('203.0.113.0/24');
    expect(ipWhitelistFormSchema.safeParse({ ...base, cidr_range: '2001:db8::/32' }).success).toBe(
      true
    );
  });

  it.each(['999.1.1.1', 'abc', '203.0.113.10/24', '1.2.3'])('recusa IP inválido %s', (ip) => {
    expect(ipWhitelistFormSchema.safeParse({ ...base, ip_address: ip }).success).toBe(false);
  });

  it.each(['203.0.113.0/33', '203.0.113.0', '2001:db8::/129', 'x/24', '0.0.0.0/0', '::/0'])(
    'recusa CIDR inválido ou /0 %s',
    (cidr) => {
      expect(ipWhitelistFormSchema.safeParse({ ...base, cidr_range: cidr }).success).toBe(false);
    }
  );

  it('exige descrição e limita o tamanho', () => {
    expect(ipWhitelistFormSchema.safeParse({ ...base, description: '   ' }).success).toBe(false);
    expect(ipWhitelistFormSchema.safeParse({ ...base, description: 'x'.repeat(201) }).success).toBe(
      false
    );
  });
});
