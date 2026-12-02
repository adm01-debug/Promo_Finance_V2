/**
 * N-126 - rascunho do wizard SPED-ECF: expira em 7 dias, é apagado ao
 * registrar a transmissão e pode ser descartado com "Começar do zero".
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  transmitir: vi.fn(async () => ({})),
  gerar: vi.fn(async () => ({ arquivo_id: 'arq-1' })),
}));

vi.mock('@/hooks/useSpedContabil', () => ({
  useSpedEcfValidacao: () => ({ mutate: vi.fn(), data: undefined, isPending: false }),
  useGerarSpedContabil: () => ({ mutateAsync: mocks.gerar, isPending: false }),
  useRegistrarTransmissaoSped: () => ({ mutateAsync: mocks.transmitir, isPending: false }),
}));
vi.mock('@/hooks/usePreValidacaoSped', () => ({
  usePreValidacaoSped: () => ({ podeGerar: true }),
}));
vi.mock('@/hooks/useAuditoriaCFC', () => ({ useAuditoriaCFC: () => ({ problemasCriticos: 0 }) }));
vi.mock('@/lib/sped-zip', () => ({ baixarSpedZip: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useSpedEcfWizardState } from '../useSpedEcfWizardState';
import { WIZARD_DRAFT_KEY } from '../types';

const KEY = WIZARD_DRAFT_KEY('e1', 2025);
const DIA = 24 * 3600 * 1000;
const ls = window.localStorage as unknown as {
  getItem: ReturnType<typeof vi.fn>;
  setItem: ReturnType<typeof vi.fn>;
  removeItem: ReturnType<typeof vi.fn>;
};

function rascunho(ts: number, step = 2, recibo = 'REC-1') {
  ls.getItem.mockImplementation((k: string) =>
    k === KEY ? JSON.stringify({ step, recibo, ts }) : null
  );
}

const abrir = () =>
  renderHook(() => useSpedEcfWizardState({ open: true, empresaId: 'e1', anoCalendario: 2025 }));

beforeEach(() => {
  ls.getItem.mockReset();
  ls.setItem.mockReset();
  ls.removeItem.mockReset();
});

describe('useSpedEcfWizardState — rascunho (N-126)', () => {
  it('restaura rascunho recente no passo 2 e expõe a data dele', async () => {
    const ts = Date.now() - DIA;
    rascunho(ts);
    const { result } = abrir();
    await waitFor(() => expect(result.current.step).toBe(2));
    expect(result.current.recibo).toBe('REC-1');
    expect(result.current.rascunhoTs).toBe(ts);
  });

  it('descarta rascunho com mais de 7 dias', async () => {
    rascunho(Date.now() - 8 * DIA);
    const { result } = abrir();
    await waitFor(() => expect(ls.removeItem).toHaveBeenCalledWith(KEY));
    expect(result.current.step).toBe(1);
    expect(result.current.recibo).toBe('');
    expect(result.current.rascunhoTs).toBeNull();
  });

  it('"Começar do zero" apaga o rascunho e volta ao passo 1', async () => {
    rascunho(Date.now() - DIA);
    const { result } = abrir();
    await waitFor(() => expect(result.current.step).toBe(2));
    act(() => result.current.comecarDoZero());
    expect(ls.removeItem).toHaveBeenCalledWith(KEY);
    expect(result.current.step).toBe(1);
    expect(result.current.recibo).toBe('');
    expect(result.current.rascunhoTs).toBeNull();
  });

  it('registrar a transmissão apaga o rascunho', async () => {
    rascunho(Date.now() - DIA);
    const { result } = abrir();
    await waitFor(() => expect(result.current.step).toBe(2));
    await act(async () => {
      await result.current.handleGerar();
    });
    expect(result.current.step).toBe(3);
    ls.removeItem.mockReset();
    await act(async () => {
      await result.current.handleRegistrar();
    });
    expect(mocks.transmitir).toHaveBeenCalledWith({
      arquivoId: 'arq-1',
      recibo: 'REC-1',
      tipo: 'ECF',
    });
    expect(ls.removeItem).toHaveBeenCalledWith(KEY);
    expect(result.current.rascunhoTs).toBeNull();
  });
});
