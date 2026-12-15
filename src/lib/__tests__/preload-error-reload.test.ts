/**
 * E-081 — tela branca depois de deploy: `vite:preloadError` recarrega a aba
 * uma vez, nunca em cima de trabalho não salvo e nunca em laço.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  temNaoSalvo: vi.fn(() => false),
  toastWarning: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/lib/unsaved-guard', () => ({ hasUnsavedChanges: () => mocks.temNaoSalvo() }));
vi.mock('sonner', () => ({
  toast: { warning: mocks.toastWarning, error: mocks.toastError, success: vi.fn() },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { instalarRecargaPorPreloadError } from '../preload-error-reload';

const CHAVE = 'preload-error:ultima-recarga';
const reload = vi.fn();
let desinstalar: () => void = () => {};
const sessao = new Map<string, string>();

function dispararFalha() {
  const ev = new Event('vite:preloadError', { cancelable: true });
  window.dispatchEvent(ev);
  return ev;
}

beforeEach(() => {
  vi.clearAllMocks();
  sessao.clear();
  mocks.temNaoSalvo.mockReturnValue(false);
  vi.mocked(sessionStorage.getItem).mockImplementation((k) => sessao.get(k) ?? null);
  vi.mocked(sessionStorage.setItem).mockImplementation((k, v) => void sessao.set(k, String(v)));
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...window.location, reload },
  });
  desinstalar = instalarRecargaPorPreloadError();
});

afterEach(() => desinstalar());

describe('instalarRecargaPorPreloadError (E-081)', () => {
  it('sem trabalho não salvo: recarrega a aba e marca a hora', () => {
    const ev = dispararFalha();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
    expect(Number(sessao.get(CHAVE))).toBeGreaterThan(0);
  });

  it('com trabalho não salvo: NÃO recarrega, avisa e deixa a decisão com quem usa', () => {
    mocks.temNaoSalvo.mockReturnValue(true);
    dispararFalha();
    expect(reload).not.toHaveBeenCalled();
    expect(mocks.toastWarning).toHaveBeenCalledTimes(1);

    // O aviso traz ação explícita de recarregar.
    const [, opts] = mocks.toastWarning.mock.calls[0] as [
      string,
      { action: { onClick: () => void } },
    ];
    opts.action.onClick();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('segunda falha dentro de 1 minuto não recarrega de novo (sem laço)', () => {
    dispararFalha();
    expect(reload).toHaveBeenCalledTimes(1);

    reload.mockClear();
    dispararFalha();
    expect(reload).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it('passada a janela anti-laço, uma falha nova volta a recarregar', () => {
    sessao.set(CHAVE, String(Date.now() - 61_000));
    dispararFalha();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('sessionStorage indisponível (janela privada): ainda recarrega uma vez e não entra em laço', () => {
    vi.mocked(sessionStorage.getItem).mockImplementation(() => {
      throw new Error('sem storage');
    });
    vi.mocked(sessionStorage.setItem).mockImplementation(() => {
      throw new Error('sem storage');
    });
    dispararFalha();
    expect(reload).toHaveBeenCalledTimes(1);

    reload.mockClear();
    dispararFalha();
    expect(reload).not.toHaveBeenCalled();
  });

  it('desinstalado, deixa de reagir', () => {
    desinstalar();
    dispararFalha();
    expect(reload).not.toHaveBeenCalled();
  });
});
