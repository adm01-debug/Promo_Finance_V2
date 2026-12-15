import { describe, expect, it } from 'vitest';
import {
  avaliarStatusLinkReset,
  avaliarToken,
  bloqueiaRedefinicao,
  calcularExpiracao,
  classificarErroLink,
  finalDoHash,
  mensagemLinkReset,
  MENSAGEM_LINK_INVALIDO,
  podeReenviarVerificacao,
  situacaoVerificacaoEmail,
  tokensASuperseder,
  type VerificacaoEmail,
} from '../tokens-conta';

const agora = new Date('2026-12-09T12:00:00Z');
const em = (min: number) => new Date(agora.getTime() + min * 60_000).toISOString();

describe('avaliarToken', () => {
  it('ativo antes da expiração', () => {
    expect(avaliarToken({ expires_at: em(5), used_at: null }, agora)).toBe('ativo');
  });
  it('expirado na expiração exata e depois', () => {
    expect(avaliarToken({ expires_at: em(0), used_at: null }, agora)).toBe('expirado');
    expect(avaliarToken({ expires_at: em(-1), used_at: null }, agora)).toBe('expirado');
  });
  it('uso único: usado vence a expiração', () => {
    expect(avaliarToken({ expires_at: em(-10), used_at: em(-20) }, agora)).toBe('usado');
    expect(avaliarToken({ expires_at: em(10), used_at: em(-1) }, agora)).toBe('usado');
  });
});

describe('calcularExpiracao', () => {
  it('soma o TTL em minutos', () => {
    expect(calcularExpiracao(agora, 60).toISOString()).toBe('2026-12-09T13:00:00.000Z');
  });
});

describe('tokensASuperseder', () => {
  const t = (id: string, user_id: string, expires_at: string, used_at: string | null = null) => ({
    id,
    user_id,
    expires_at,
    used_at,
  });
  it('invalida só os ativos do mesmo usuário, exceto o novo', () => {
    const lista = [
      t('a', 'u1', em(10)),
      t('b', 'u1', em(-10)),
      t('c', 'u1', em(10), em(-1)),
      t('d', 'u2', em(10)),
      t('novo', 'u1', em(60)),
    ];
    expect(tokensASuperseder(lista, { id: 'novo', user_id: 'u1' }, agora)).toEqual(['a']);
  });
});

describe('finalDoHash', () => {
  it('mostra só o final do hash', () => {
    expect(finalDoHash('abcdef0123456789')).toBe('456789');
    expect(finalDoHash('abc')).toBe('abc');
  });
});

describe('link de reset', () => {
  it('sem registro de auditoria não bloqueia (Auth nativo é a autoridade)', () => {
    const s = avaliarStatusLinkReset(null);
    expect(s).toBe('sem_registro');
    expect(bloqueiaRedefinicao(s)).toBe(false);
  });
  it('classifica ativo, expirado e usado', () => {
    expect(avaliarStatusLinkReset({ is_valid: true, used_at: null, expires_at: em(5) })).toBe(
      'ativo'
    );
    expect(avaliarStatusLinkReset({ is_valid: false, used_at: null, expires_at: em(-1) })).toBe(
      'expirado'
    );
    expect(avaliarStatusLinkReset({ is_valid: false, used_at: em(-1), expires_at: em(5) })).toBe(
      'usado'
    );
    expect(bloqueiaRedefinicao('usado')).toBe(true);
    expect(bloqueiaRedefinicao('expirado')).toBe(true);
    expect(bloqueiaRedefinicao('ativo')).toBe(false);
  });
  it('token usado ou expirado antes da sessão de recuperação é de outro link e não bloqueia', () => {
    const inicio = new Date(agora.getTime() - 60_000);
    // usado há 10 min, sessão começou há 1 min
    expect(
      avaliarStatusLinkReset({ is_valid: false, used_at: em(-10), expires_at: em(50) }, inicio)
    ).toBe('sem_registro');
    // expirou há 30 min
    expect(
      avaliarStatusLinkReset({ is_valid: false, used_at: null, expires_at: em(-30) }, inicio)
    ).toBe('sem_registro');
    // substituído depois que a sessão começou: vale
    expect(
      avaliarStatusLinkReset({ is_valid: false, used_at: em(-0.5), expires_at: em(50) }, inicio)
    ).toBe('usado');
    // expirou durante a sessão: vale
    expect(
      avaliarStatusLinkReset({ is_valid: false, used_at: null, expires_at: em(-0.5) }, inicio)
    ).toBe('expirado');
  });
  it('mensagens claras por situação', () => {
    expect(mensagemLinkReset('usado').titulo).toBe('Link já utilizado');
    expect(mensagemLinkReset('expirado').titulo).toBe('Link Expirado');
    expect(mensagemLinkReset('sem_registro')).toBe(MENSAGEM_LINK_INVALIDO);
  });
  it('classifica o erro do link vindo do Auth', () => {
    expect(classificarErroLink('Email link is invalid or has expired')).toBe('expirado');
    expect(classificarErroLink('otp_expired')).toBe('expirado');
    expect(classificarErroLink('access_denied')).toBe('sem_registro');
    expect(classificarErroLink(null)).toBe('sem_registro');
  });
});

describe('verificação de e-mail', () => {
  const v = (over: Partial<VerificacaoEmail>): VerificacaoEmail => ({
    email: 'a@x.com',
    verified_at: null,
    expires_at: em(60),
    created_at: em(-1),
    ...over,
  });
  it('e-mail confirmado no Auth vence qualquer registro', () => {
    expect(situacaoVerificacaoEmail(em(-5), [v({})], 'a@x.com', agora)).toBe('verificado');
  });
  it('pendente, expirado e não solicitado', () => {
    expect(situacaoVerificacaoEmail(null, [v({})], 'A@x.com', agora)).toBe('pendente');
    expect(situacaoVerificacaoEmail(null, [v({ expires_at: em(-1) })], 'a@x.com', agora)).toBe(
      'expirado'
    );
    expect(situacaoVerificacaoEmail(null, [], 'a@x.com', agora)).toBe('nao_solicitado');
    expect(situacaoVerificacaoEmail(null, [v({ email: 'outro@x.com' })], 'a@x.com', agora)).toBe(
      'nao_solicitado'
    );
  });
  it('cooldown de reenvio', () => {
    expect(podeReenviarVerificacao(null, agora)).toEqual({ pode: true, aguardarSegundos: 0 });
    expect(podeReenviarVerificacao(em(0), agora)).toEqual({ pode: false, aguardarSegundos: 60 });
    expect(
      podeReenviarVerificacao(new Date(agora.getTime() - 45_000).toISOString(), agora)
    ).toEqual({ pode: false, aguardarSegundos: 15 });
    expect(podeReenviarVerificacao(em(-2), agora).pode).toBe(true);
  });
});
