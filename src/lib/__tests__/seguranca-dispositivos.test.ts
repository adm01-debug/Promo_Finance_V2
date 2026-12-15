import { describe, expect, it } from 'vitest';
import {
  detectarBrowser,
  detectarSistema,
  detectarTipoDispositivo,
  descricaoAlertaNovoDispositivo,
  gerarFingerprint,
  ipParaInet,
  montarInfoDispositivo,
} from '../seguranca-dispositivos';

const UA_CHROME_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const UA_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const UA_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const UA_EDGE = `${UA_CHROME_WIN} Edg/120.0`;

const navegador = (userAgent: string) => ({
  userAgent,
  resolucao: '1920x1080',
  timezone: 'America/Sao_Paulo',
  idioma: 'pt-BR',
  plataforma: 'Win32',
});

describe('seguranca-dispositivos', () => {
  it('detecta navegador, sistema e tipo', () => {
    expect(detectarBrowser(UA_CHROME_WIN)).toBe('Chrome');
    expect(detectarBrowser(UA_EDGE)).toBe('Edge');
    expect(detectarBrowser(UA_IPHONE)).toBe('Safari');
    expect(detectarBrowser('curl/8')).toBe('Desconhecido');
    expect(detectarSistema(UA_CHROME_WIN)).toBe('Windows');
    expect(detectarSistema(UA_ANDROID)).toBe('Android');
    expect(detectarSistema(UA_IPHONE)).toBe('iOS');
    expect(detectarTipoDispositivo(UA_CHROME_WIN)).toBe('Desktop');
    expect(detectarTipoDispositivo(UA_ANDROID)).toBe('Mobile');
    expect(detectarTipoDispositivo('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe('Tablet');
  });

  it('fingerprint é estável e muda com os sinais do aparelho', () => {
    const a = gerarFingerprint(navegador(UA_CHROME_WIN));
    expect(gerarFingerprint(navegador(UA_CHROME_WIN))).toBe(a);
    expect(gerarFingerprint({ ...navegador(UA_CHROME_WIN), resolucao: '1366x768' })).not.toBe(a);
  });

  it('monta info completa do dispositivo', () => {
    const info = montarInfoDispositivo(navegador(UA_ANDROID));
    expect(info).toMatchObject({
      browser: 'Chrome',
      os: 'Android',
      deviceType: 'Mobile',
      deviceName: 'Chrome em Android',
      userAgent: UA_ANDROID,
    });
    expect(info.fingerprint).toMatch(/^[0-9a-z]+$/);
  });

  it('ipParaInet só aceita IP válido (coluna inet)', () => {
    expect(ipParaInet('200.1.2.3')).toBe('200.1.2.3');
    expect(ipParaInet(' 2001:db8::1 ')).toBe('2001:db8::1');
    expect(ipParaInet('999.1.1.1')).toBeNull();
    expect(ipParaInet('não é ip')).toBeNull();
    expect(ipParaInet('')).toBeNull();
    expect(ipParaInet(null)).toBeNull();
    expect(ipParaInet(undefined)).toBeNull();
  });

  it('texto do alerta cita país quando houver', () => {
    const info = { browser: 'Chrome', os: 'Windows' };
    expect(descricaoAlertaNovoDispositivo(info)).toBe(
      'Login de Chrome no Windows. Se não foi você, altere sua senha imediatamente.'
    );
    expect(descricaoAlertaNovoDispositivo(info, 'BR')).toContain('(BR)');
  });
});
