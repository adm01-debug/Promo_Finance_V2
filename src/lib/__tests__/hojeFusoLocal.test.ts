import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { toISODateUTC } from '@/lib/formatters';
import { hojeIso, normalizarReferencia } from '@/lib/tributario/catalogos/repositorio';
import { entradaExpirada } from '@/lib/offline/fiscal-cache';
import { janela12Competencias } from '@/lib/contabilidade/fontes-contabeis';
import { periodoAnterior, mesesDoIntervalo } from '@/hooks/useIndicesContabeis';

/**
 * E-023: "hoje" sempre no fuso local. Em BRT, de 21h a 24h,
 * `new Date().toISOString().slice(0, 10)` já é o dia seguinte (UTC).
 * 01/12/2026 01:30Z = 30/11/2026 22:30 em São Paulo.
 */
const NOITE_BRT = new Date('2026-12-01T01:30:00Z');
const tzOriginal = process.env.TZ;

beforeAll(() => {
  process.env.TZ = 'America/Sao_Paulo';
});
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('hoje em fuso local após 21h BRT', () => {
  it('hojeIso do catálogo fiscal é o dia civil local', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOITE_BRT);
    expect(hojeIso()).toBe('2026-11-30');
  });

  it('normalizarReferencia(Date) usa o dia civil local', () => {
    expect(normalizarReferencia(NOITE_BRT)).toBe('2026-11-30');
  });

  it('cache fiscal não expira antes da meia-noite local do último dia de vigência', () => {
    expect(
      entradaExpirada(
        { gravadoEm: NOITE_BRT.getTime(), fimVigencia: '2026-11-30' },
        NOITE_BRT.getTime()
      )
    ).toBe(false);
  });
});

describe('aritmética em UTC continua igual (toISODateUTC)', () => {
  it('toISODateUTC lê os getters UTC', () => {
    expect(toISODateUTC(new Date(Date.UTC(2026, 11, 1)))).toBe('2026-12-01');
  });

  it('periodoAnterior e mesesDoIntervalo não andam um dia em BRT', () => {
    expect(periodoAnterior('2026-12-01', '2026-12-31')).toEqual({
      dataInicio: '2026-10-31',
      dataFim: '2026-11-30',
    });
    expect(mesesDoIntervalo('2026-11-01', '2026-12-31').map((m) => [m.inicio, m.fim])).toEqual([
      ['2026-11-01', '2026-11-30'],
      ['2026-12-01', '2026-12-31'],
    ]);
  });

  it('janela12Competencias devolve o 1º dia de cada mês', () => {
    expect(janela12Competencias(new Date(2026, 11, 15))).toEqual({
      inicio: '2025-12-01',
      fim: '2026-12-01',
    });
  });
});
