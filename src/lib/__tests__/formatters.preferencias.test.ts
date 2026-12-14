import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const REGIONAL_KEY = 'promo:regional';

/**
 * O setup global usa um `localStorage` mockado que descarta os valores
 * (`getItem` é `vi.fn()` sem retorno). Aqui roda uma implementação em memória,
 * senão nenhuma preferência gravada seria lida de volta.
 */
function storageEmMemoria(): Storage {
  const dados = new Map<string, string>();
  return {
    getItem: (k: string) => (dados.has(k) ? (dados.get(k) as string) : null),
    setItem: (k: string, v: string) => void dados.set(k, String(v)),
    removeItem: (k: string) => void dados.delete(k),
    clear: () => dados.clear(),
    key: (i: number) => Array.from(dados.keys())[i] ?? null,
    get length() {
      return dados.size;
    },
  } as Storage;
}

let formatDate: typeof import('../formatters').formatDate;
let formatDateTime: typeof import('../formatters').formatDateTime;

beforeEach(async () => {
  vi.stubGlobal('localStorage', storageEmMemoria());
  vi.resetModules();
  ({ formatDate, formatDateTime } = await import('../formatters'));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('formatDate — formato escolhido em Configurações → Sistema', () => {
  it('mantém dd/MM/yyyy quando nada foi escolhido', () => {
    expect(formatDate('2026-12-14')).toBe('14/12/2026');
  });

  it('usa yyyy-MM-dd quando a preferência é essa', () => {
    localStorage.setItem(REGIONAL_KEY, JSON.stringify({ formatoData: 'yyyy-MM-dd' }));
    expect(formatDate('2026-12-14')).toBe('2026-12-14');
  });

  it('usa MM/dd/yyyy quando a preferência é essa', () => {
    localStorage.setItem(REGIONAL_KEY, JSON.stringify({ formatoData: 'MM/dd/yyyy' }));
    expect(formatDate('2026-12-14')).toBe('12/14/2026');
  });

  it('o parâmetro explícito vence a preferência', () => {
    localStorage.setItem(REGIONAL_KEY, JSON.stringify({ formatoData: 'yyyy-MM-dd' }));
    expect(formatDate('2026-12-14', 'dd/MM/yyyy')).toBe('14/12/2026');
  });

  it('preferência corrompida cai no padrão em vez de quebrar a tela', () => {
    localStorage.setItem(REGIONAL_KEY, '{{{');
    expect(formatDate('2026-12-14')).toBe('14/12/2026');
  });
});

describe('formatDateTime — fuso escolhido', () => {
  it('converte timestamp com offset para o fuso configurado', () => {
    localStorage.setItem(REGIONAL_KEY, JSON.stringify({ fusoHorario: 'America/Manaus' }));
    expect(formatDateTime('2026-12-14T12:00:00Z')).toContain('08:00');
  });

  it('não desloca data sem offset (meia-noite local permanece no mesmo dia)', () => {
    localStorage.setItem(REGIONAL_KEY, JSON.stringify({ fusoHorario: 'America/Manaus' }));
    expect(formatDateTime('2026-12-14T00:00:00')).toContain('14/12/2026');
  });
});
