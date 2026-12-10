import { describe, expect, it } from 'vitest';
import { derivarStatusConvite, podeRevogarConvite } from './convites-contador';

const AGORA = new Date('2026-12-07T12:00:00Z');
const FUTURO = '2026-12-20T12:00:00Z';
const PASSADO = '2026-12-01T12:00:00Z';

describe('derivarStatusConvite', () => {
  it('pendente: dentro da validade, sem aceite nem revogação', () => {
    expect(
      derivarStatusConvite({ expires_at: FUTURO, accepted_at: null, revoked_at: null }, AGORA)
    ).toBe('pendente');
  });

  it('aceito: aceito e ainda válido', () => {
    expect(
      derivarStatusConvite({ expires_at: FUTURO, accepted_at: PASSADO, revoked_at: null }, AGORA)
    ).toBe('aceito');
  });

  it('expirado: validade vencida, mesmo que tenha sido aceito', () => {
    expect(
      derivarStatusConvite({ expires_at: PASSADO, accepted_at: null, revoked_at: null }, AGORA)
    ).toBe('expirado');
    expect(
      derivarStatusConvite(
        { expires_at: PASSADO, accepted_at: '2026-11-30T12:00:00Z', revoked_at: null },
        AGORA
      )
    ).toBe('expirado');
  });

  it('revogado tem prioridade sobre todos os outros', () => {
    expect(
      derivarStatusConvite(
        { expires_at: PASSADO, accepted_at: PASSADO, revoked_at: '2026-12-02T12:00:00Z' },
        AGORA
      )
    ).toBe('revogado');
  });
});

describe('podeRevogarConvite', () => {
  it('só pendente e aceito podem ser revogados', () => {
    expect(podeRevogarConvite('pendente')).toBe(true);
    expect(podeRevogarConvite('aceito')).toBe(true);
    expect(podeRevogarConvite('expirado')).toBe(false);
    expect(podeRevogarConvite('revogado')).toBe(false);
  });
});
