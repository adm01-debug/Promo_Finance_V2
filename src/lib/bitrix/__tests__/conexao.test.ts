import { describe, expect, it } from 'vitest';
import { classificarConexaoBitrix, type MetaConexaoBitrix } from '../conexao';

const AGORA = new Date('2026-12-09T12:00:00Z');

const base: MetaConexaoBitrix = {
  existe: true,
  tem_access_token: true,
  tem_refresh_token: true,
  expires_at: '2026-12-09T13:00:00Z',
  invalidado_em: null,
  invalidado_motivo: null,
  domain: 'promo.bitrix24.com.br',
  scope: 'crm',
  atualizado_em: '2026-12-09T11:00:00Z',
};

describe('classificarConexaoBitrix', () => {
  it('sem registro: não conectado (nunca "Conectado" por padrão)', () => {
    expect(classificarConexaoBitrix(null, AGORA).estado).toBe('nao_conectado');
    expect(classificarConexaoBitrix(undefined, AGORA).operacional).toBe(false);
    expect(classificarConexaoBitrix({ ...base, existe: false }, AGORA).estado).toBe(
      'nao_conectado'
    );
  });

  it('token válido: conectado e operacional', () => {
    const s = classificarConexaoBitrix(base, AGORA);
    expect(s.estado).toBe('conectado');
    expect(s.variante).toBe('success');
    expect(s.operacional).toBe(true);
    expect(s.descricao).toContain('promo.bitrix24.com.br');
    expect(s.expiraEm?.toISOString()).toBe('2026-12-09T13:00:00.000Z');
  });

  it('dentro da janela de 5 min já conta como renovação pendente (igual à edge)', () => {
    const s = classificarConexaoBitrix({ ...base, expires_at: '2026-12-09T12:04:00Z' }, AGORA);
    expect(s.estado).toBe('renovar');
    expect(s.operacional).toBe(true);
  });

  it('access vencido com refresh: renova sozinho', () => {
    const s = classificarConexaoBitrix({ ...base, expires_at: '2026-12-09T08:00:00Z' }, AGORA);
    expect(s.estado).toBe('renovar');
    expect(s.variante).toBe('warning');
  });

  it('access vencido sem refresh: expirado, exige reconexão', () => {
    const s = classificarConexaoBitrix(
      { ...base, expires_at: '2026-12-09T08:00:00Z', tem_refresh_token: false },
      AGORA
    );
    expect(s.estado).toBe('expirado');
    expect(s.operacional).toBe(false);
  });

  it('sem data de validade usa o refresh, como a edge (data nula = vencido)', () => {
    expect(classificarConexaoBitrix({ ...base, expires_at: null }, AGORA).estado).toBe('renovar');
    expect(
      classificarConexaoBitrix({ ...base, expires_at: 'lixo', tem_refresh_token: false }, AGORA)
        .estado
    ).toBe('expirado');
  });

  it('invalidado vence qualquer validade e explica o motivo', () => {
    const s = classificarConexaoBitrix(
      { ...base, invalidado_em: '2026-12-09T10:00:00Z', invalidado_motivo: 'invalid_grant' },
      AGORA
    );
    expect(s.estado).toBe('invalidado');
    expect(s.operacional).toBe(false);
    expect(s.descricao).toMatch(/recusou a renovação/);
  });

  it('registro sem nenhum token: incompleto', () => {
    const s = classificarConexaoBitrix(
      { ...base, tem_access_token: false, tem_refresh_token: false },
      AGORA
    );
    expect(s.estado).toBe('incompleto');
    expect(s.operacional).toBe(false);
  });
});
