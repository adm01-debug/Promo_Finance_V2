import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  CHALLENGE_TTL_MS,
  avaliarVerificacaoMfa,
  expiracaoChallenge,
  extrairChallengeDoClientData,
  validarChallengeConsumido,
  validarContador,
} from './webauthn-regras.ts';

const AGORA = new Date('2026-12-09T12:00:00Z');

Deno.test('challenge: expira em minutos e o vencido é recusado', () => {
  const venc = expiracaoChallenge(AGORA).toISOString();
  assertEquals(new Date(venc).getTime() - AGORA.getTime(), CHALLENGE_TTL_MS);
  const base = { user_id: 'u1', type: 'registration', challenge: 'c', expires_at: venc };
  assertEquals(
    validarChallengeConsumido(base, { tipo: 'registration', userId: 'u1' }, AGORA).ok,
    true
  );
  const depois = new Date(AGORA.getTime() + CHALLENGE_TTL_MS + 1);
  assertEquals(validarChallengeConsumido(base, { tipo: 'registration', userId: 'u1' }, depois), {
    ok: false,
    motivo: 'expirado',
  });
});

Deno.test('challenge: ausente (já consumido), de outro tipo ou de outro usuário é recusado', () => {
  const reg = {
    user_id: 'u1',
    type: 'authentication',
    challenge: 'c',
    expires_at: expiracaoChallenge(AGORA).toISOString(),
  };
  assertEquals(validarChallengeConsumido(null, { tipo: 'registration', userId: 'u1' }, AGORA), {
    ok: false,
    motivo: 'nao_encontrado',
  });
  assertEquals(validarChallengeConsumido(reg, { tipo: 'registration', userId: 'u1' }, AGORA), {
    ok: false,
    motivo: 'tipo_incorreto',
  });
  assertEquals(validarChallengeConsumido(reg, { tipo: 'authentication', userId: 'u2' }, AGORA), {
    ok: false,
    motivo: 'usuario_incorreto',
  });
});

Deno.test('contador: nunca regride', () => {
  assertEquals(validarContador(5, 6), { ok: true, novo: 6 });
  assertEquals(validarContador(0, 0), { ok: true, novo: 0 });
  assertEquals(validarContador(5, 5), { ok: false, motivo: 'contador_regrediu' });
  assertEquals(validarContador(5, 2), { ok: false, motivo: 'contador_regrediu' });
  assertEquals(validarContador(3, 0), { ok: false, motivo: 'contador_regrediu' });
});

Deno.test('clientDataJSON: extrai o challenge e rejeita lixo', () => {
  const dados = btoa(JSON.stringify({ type: 'webauthn.get', challenge: 'abc_-123' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  assertEquals(extrairChallengeDoClientData(dados), 'abc_-123');
  assertEquals(extrairChallengeDoClientData('%%%'), null);
});

Deno.test('mfa: exige aal2 e TOTP recente', () => {
  const t = AGORA.getTime();
  assertEquals(avaliarVerificacaoMfa({ aal: 'aal1', totpEm: t }, AGORA), {
    ok: false,
    motivo: 'sem_aal2',
  });
  assertEquals(avaliarVerificacaoMfa({ aal: 'aal2', totpEm: t - 60 * 60 * 1000 }, AGORA), {
    ok: false,
    motivo: 'verificacao_antiga',
  });
  assertEquals(avaliarVerificacaoMfa({ aal: 'aal2', totpEm: t - 1000 }, AGORA).ok, true);
});
