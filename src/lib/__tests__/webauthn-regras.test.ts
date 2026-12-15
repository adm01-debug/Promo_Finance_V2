import { describe, expect, it } from 'vitest';
import {
  CHALLENGE_TTL_MS,
  MAX_PASSKEYS_POR_USUARIO,
  MFA_SESSAO_TTL_HORAS,
  MFA_VERIFICACAO_JANELA_MS,
  NOME_PASSKEY_MAX,
  NOME_PASSKEY_PADRAO,
  avaliarVerificacaoMfa,
  base64urlParaBytes,
  bytesParaBase64url,
  expiracaoChallenge,
  expiracaoSessaoMfa,
  extrairChallengeDoClientData,
  extrairIp,
  lerClaimsMfa,
  limiteDePasskeysAtingido,
  normalizarNomePasskey,
  normalizarUserAgent,
  resolverRp,
  validarChallengeConsumido,
  validarContador,
} from '../../../supabase/functions/_shared/webauthn-regras';

const AGORA = new Date('2026-12-09T12:00:00.000Z');
const USER = '11111111-1111-4111-8111-111111111111';

function clientData(obj: unknown): string {
  return bytesParaBase64url(new TextEncoder().encode(JSON.stringify(obj)));
}

describe('challenge WebAuthn: expiração e uso único', () => {
  it('expira em minutos (5) a partir da emissão', () => {
    expect(CHALLENGE_TTL_MS).toBe(5 * 60 * 1000);
    expect(expiracaoChallenge(AGORA).getTime() - AGORA.getTime()).toBe(CHALLENGE_TTL_MS);
  });

  const valido = {
    user_id: USER,
    type: 'registration',
    challenge: 'abc',
    expires_at: expiracaoChallenge(AGORA).toISOString(),
  };

  it('aceita desafio do tipo e do dono corretos dentro da validade', () => {
    expect(
      validarChallengeConsumido(valido, { tipo: 'registration', userId: USER }, AGORA)
    ).toEqual({ ok: true });
  });

  it('recusa desafio vencido (inclusive no instante exato do vencimento)', () => {
    const noLimite = new Date(AGORA.getTime() + CHALLENGE_TTL_MS);
    expect(
      validarChallengeConsumido(valido, { tipo: 'registration', userId: USER }, noLimite)
    ).toEqual({ ok: false, motivo: 'expirado' });
  });

  it('recusa desafio já consumido: o DELETE ... RETURNING não devolve linha no segundo uso', () => {
    expect(validarChallengeConsumido(null, { tipo: 'registration', userId: USER }, AGORA)).toEqual({
      ok: false,
      motivo: 'nao_encontrado',
    });
    expect(
      validarChallengeConsumido(undefined, { tipo: 'registration', userId: USER }, AGORA)
    ).toEqual({ ok: false, motivo: 'nao_encontrado' });
  });

  it('recusa desafio de registro usado como autenticação (e vice-versa)', () => {
    expect(
      validarChallengeConsumido(valido, { tipo: 'authentication', userId: USER }, AGORA)
    ).toEqual({ ok: false, motivo: 'tipo_incorreto' });
  });

  it('recusa desafio emitido para outro usuário ou sem dono', () => {
    expect(
      validarChallengeConsumido(valido, { tipo: 'registration', userId: 'outro' }, AGORA)
    ).toEqual({ ok: false, motivo: 'usuario_incorreto' });
    expect(
      validarChallengeConsumido(
        { ...valido, user_id: null },
        { tipo: 'registration', userId: USER },
        AGORA
      )
    ).toEqual({ ok: false, motivo: 'usuario_incorreto' });
  });

  it('data de validade ilegível conta como expirada (falha fechada)', () => {
    expect(
      validarChallengeConsumido(
        { ...valido, expires_at: 'lixo' },
        { tipo: 'registration', userId: USER },
        AGORA
      )
    ).toEqual({ ok: false, motivo: 'expirado' });
  });
});

describe('contador da passkey nunca regride', () => {
  it('aceita contador maior e devolve o novo valor', () => {
    expect(validarContador(5, 6)).toEqual({ ok: true, novo: 6 });
    expect(validarContador(0, 1)).toEqual({ ok: true, novo: 1 });
  });

  it('autenticador sem contador (0 e 0) é aceito', () => {
    expect(validarContador(0, 0)).toEqual({ ok: true, novo: 0 });
  });

  it('recusa contador igual (resposta reapresentada) ou menor (credencial clonada)', () => {
    expect(validarContador(5, 5)).toEqual({ ok: false, motivo: 'contador_regrediu' });
    expect(validarContador(5, 2)).toEqual({ ok: false, motivo: 'contador_regrediu' });
    expect(validarContador(3, 0)).toEqual({ ok: false, motivo: 'contador_regrediu' });
  });

  it('recusa valores inválidos', () => {
    expect(validarContador(Number.NaN, 1)).toEqual({ ok: false, motivo: 'contador_invalido' });
    expect(validarContador(1, -1)).toEqual({ ok: false, motivo: 'contador_invalido' });
    expect(validarContador(1, Number.POSITIVE_INFINITY)).toEqual({
      ok: false,
      motivo: 'contador_invalido',
    });
  });
});

describe('limite e nome da passkey', () => {
  it('limita a quantidade de passkeys por usuário', () => {
    expect(limiteDePasskeysAtingido(MAX_PASSKEYS_POR_USUARIO - 1)).toBe(false);
    expect(limiteDePasskeysAtingido(MAX_PASSKEYS_POR_USUARIO)).toBe(true);
  });

  it('normaliza espaços, corta no máximo e cai no padrão quando vazio', () => {
    expect(normalizarNomePasskey('  iPhone   15  ')).toBe('iPhone 15');
    expect(normalizarNomePasskey('x'.repeat(200))).toHaveLength(NOME_PASSKEY_MAX);
    expect(normalizarNomePasskey('   ')).toBe(NOME_PASSKEY_PADRAO);
    expect(normalizarNomePasskey(undefined)).toBe(NOME_PASSKEY_PADRAO);
    expect(normalizarNomePasskey(42)).toBe(NOME_PASSKEY_PADRAO);
  });
});

describe('base64url e clientDataJSON', () => {
  it('ida e volta preserva os bytes (inclusive 0xFF/0xFE, que viram - e _)', () => {
    const bytes = new Uint8Array([0, 1, 250, 251, 252, 253, 254, 255]);
    const texto = bytesParaBase64url(bytes);
    expect(texto).not.toMatch(/[+/=]/);
    expect(Array.from(base64urlParaBytes(texto))).toEqual(Array.from(bytes));
  });

  it('extrai o challenge do clientDataJSON', () => {
    const dados = clientData({
      type: 'webauthn.create',
      challenge: 'dGVzdGU_-x',
      origin: 'https://a',
    });
    expect(extrairChallengeDoClientData(dados)).toBe('dGVzdGU_-x');
  });

  it('devolve null para lixo, JSON sem challenge ou challenge absurdo', () => {
    expect(extrairChallengeDoClientData('%%%')).toBeNull();
    expect(extrairChallengeDoClientData(clientData({ type: 'x' }))).toBeNull();
    expect(extrairChallengeDoClientData(clientData({ challenge: 123 }))).toBeNull();
    expect(extrairChallengeDoClientData(clientData({ challenge: '' }))).toBeNull();
    expect(extrairChallengeDoClientData(clientData({ challenge: 'a'.repeat(600) }))).toBeNull();
    expect(extrairChallengeDoClientData(clientData(null))).toBeNull();
  });
});

describe('RP ID e origem', () => {
  const permitida = (o: string) => ['https://app.promo.test', 'http://localhost:5173'].includes(o);

  it('deriva o RP ID do hostname de uma origem permitida', () => {
    expect(resolverRp('https://app.promo.test', permitida)).toEqual({
      rpID: 'app.promo.test',
      origin: 'https://app.promo.test',
    });
    expect(resolverRp('http://localhost:5173', permitida)).toEqual({
      rpID: 'localhost',
      origin: 'http://localhost:5173',
    });
  });

  it('recusa origem ausente, fora da allowlist ou malformada', () => {
    expect(resolverRp(null, permitida)).toBeNull();
    expect(resolverRp('https://evil.test', permitida)).toBeNull();
    expect(resolverRp('app.promo.test', () => true)).toBeNull();
    expect(resolverRp('https://app.promo.test/caminho', () => true)).toBeNull();
  });
});

describe('sessão MFA: só registra verificação aal2 recente', () => {
  it('lê aal e o TOTP mais recente da claim amr (timestamp em segundos)', () => {
    const claims = lerClaimsMfa({
      aal: 'aal2',
      amr: [
        { method: 'password', timestamp: 1000 },
        { method: 'totp', timestamp: 2000 },
        { method: 'totp', timestamp: 3000 },
        { method: 'totp', timestamp: 'x' },
        null,
      ],
    });
    expect(claims).toEqual({ aal: 'aal2', totpEm: 3_000_000 });
  });

  it('payload ausente ou sem amr não tem aal nem TOTP', () => {
    expect(lerClaimsMfa(null)).toEqual({ aal: null, totpEm: null });
    expect(lerClaimsMfa({ aal: 'aal1', amr: 'x' })).toEqual({ aal: 'aal1', totpEm: null });
  });

  const t = AGORA.getTime();

  it('aceita aal2 com TOTP dentro da janela e devolve o instante da verificação', () => {
    const r = avaliarVerificacaoMfa({ aal: 'aal2', totpEm: t - 1000 }, AGORA);
    expect(r).toEqual({ ok: true, verificadoEm: new Date(t - 1000) });
  });

  it('recusa sessão aal1 ou sem TOTP no amr', () => {
    expect(avaliarVerificacaoMfa({ aal: 'aal1', totpEm: t }, AGORA)).toEqual({
      ok: false,
      motivo: 'sem_aal2',
    });
    expect(avaliarVerificacaoMfa({ aal: 'aal2', totpEm: null }, AGORA)).toEqual({
      ok: false,
      motivo: 'sem_aal2',
    });
  });

  it('recusa verificação mais antiga que a janela', () => {
    expect(
      avaliarVerificacaoMfa({ aal: 'aal2', totpEm: t - MFA_VERIFICACAO_JANELA_MS - 1 }, AGORA)
    ).toEqual({ ok: false, motivo: 'verificacao_antiga' });
  });

  it('nunca registra no futuro quando o relógio do Auth está adiantado', () => {
    const r = avaliarVerificacaoMfa({ aal: 'aal2', totpEm: t + 5000 }, AGORA);
    expect(r).toEqual({ ok: true, verificadoEm: AGORA });
  });

  it('a sessão registrada vale MFA_SESSAO_TTL_HORAS', () => {
    expect(expiracaoSessaoMfa(AGORA).getTime() - t).toBe(MFA_SESSAO_TTL_HORAS * 3600 * 1000);
  });
});

describe('IP e user-agent da sessão MFA', () => {
  it('usa o primeiro IP válido de x-forwarded-for', () => {
    expect(extrairIp('203.0.113.9, 10.0.0.1')).toBe('203.0.113.9');
    expect(extrairIp('2001:db8::1')).toBe('2001:db8::1');
  });

  it('descarta valor ausente, malformado ou fora de faixa', () => {
    expect(extrairIp(null)).toBeNull();
    expect(extrairIp('')).toBeNull();
    expect(extrairIp('999.1.1.1')).toBeNull();
    expect(extrairIp('não-é-ip')).toBeNull();
    expect(extrairIp("1.1.1.1'; drop")).toBeNull();
  });

  it('corta o user-agent em 255 e trata vazio como nulo', () => {
    expect(normalizarUserAgent('x'.repeat(400))).toHaveLength(255);
    expect(normalizarUserAgent('  ')).toBeNull();
    expect(normalizarUserAgent(null)).toBeNull();
  });
});
