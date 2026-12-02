/**
 * N-136 — o wizard SPED ECD não perde mais o passo em silêncio: guarda
 * rascunho por empresa e ano, com o mesmo prazo de 7 dias do ECF (N-126).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ECD_DRAFT_KEY, useSpedEcdRascunho } from '../useSpedEcdRascunho';

const DIA = 24 * 3600 * 1000;
const KEY = ECD_DRAFT_KEY('e1', 2025);
const KEY_OUTRA = ECD_DRAFT_KEY('e2', 2025);

const ls = window.localStorage as unknown as {
  getItem: ReturnType<typeof vi.fn>;
  setItem: ReturnType<typeof vi.fn>;
  removeItem: ReturnType<typeof vi.fn>;
};

/** Responde só a `chave`; qualquer outra chave vem vazia. */
function rascunho(chave: string, ts: number, step: 1 | 2 | 3 = 2) {
  ls.getItem.mockImplementation((k: string) => (k === chave ? JSON.stringify({ step, ts }) : null));
}

const abrir = (empresaId = 'e1', anoCalendario = 2025) =>
  renderHook(
    (props: { empresaId: string; anoCalendario: number }) =>
      useSpedEcdRascunho({ open: true, ...props }),
    {
      initialProps: { empresaId, anoCalendario },
    }
  );

beforeEach(() => {
  ls.getItem.mockReset();
  ls.setItem.mockReset();
  ls.removeItem.mockReset();
  ls.getItem.mockReturnValue(null);
});

describe('useSpedEcdRascunho (N-136)', () => {
  it('a chave separa empresa e ano', () => {
    expect(KEY).toBe('sped-ecd-wizard-draft:e1:2025');
    expect(ECD_DRAFT_KEY('e1', 2024)).not.toBe(KEY);
    expect(KEY_OUTRA).not.toBe(KEY);
  });

  it('restaura rascunho recente no passo 2 e expõe a data dele', async () => {
    const ts = Date.now() - DIA;
    rascunho(KEY, ts);
    const { result } = abrir();
    await waitFor(() => expect(result.current.step).toBe(2));
    expect(result.current.rascunhoTs).toBe(ts);
  });

  it('descarta rascunho com mais de 7 dias', async () => {
    rascunho(KEY, Date.now() - 8 * DIA);
    const { result } = abrir();
    await waitFor(() => expect(ls.removeItem).toHaveBeenCalledWith(KEY));
    expect(result.current.step).toBe(1);
    expect(result.current.rascunhoTs).toBeNull();
  });

  it('rascunho no passo 3 (arquivo já gerado) não retoma: começa do passo 1', async () => {
    rascunho(KEY, Date.now() - DIA, 3);
    const { result } = abrir();
    await waitFor(() => expect(ls.setItem).toHaveBeenCalled());
    expect(result.current.step).toBe(1);
    expect(result.current.rascunhoTs).toBeNull();
  });

  it('persiste o passo 2 e não persiste o passo 3', async () => {
    const { result } = abrir();
    await waitFor(() => expect(ls.setItem).toHaveBeenCalled());

    act(() => result.current.setStep(2));
    await waitFor(() => {
      const grav = ls.setItem.mock.calls.filter(([k]) => k === KEY);
      expect(JSON.parse(String(grav[grav.length - 1][1])).step).toBe(2);
    });

    ls.setItem.mockClear();
    act(() => result.current.setStep(3));
    await waitFor(() => expect(result.current.step).toBe(3));
    expect(ls.setItem).not.toHaveBeenCalled();
  });

  it('trocar de empresa carrega o rascunho daquela empresa, sem zerar em silêncio', async () => {
    const ts = Date.now() - DIA;
    rascunho(KEY_OUTRA, ts);
    const { result, rerender } = abrir('e1', 2025);
    await waitFor(() => expect(result.current.step).toBe(1));

    rerender({ empresaId: 'e2', anoCalendario: 2025 });
    await waitFor(() => expect(result.current.step).toBe(2));
    expect(result.current.rascunhoTs).toBe(ts);
  });
});
