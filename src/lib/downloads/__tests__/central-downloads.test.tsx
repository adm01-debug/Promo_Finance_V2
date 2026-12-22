import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';

const openExternal = vi.fn((_url: unknown, _opcoes?: { mesmaAba?: boolean }) => true);
vi.mock('@/lib/open-external', () => ({
  openExternal: (...a: Parameters<typeof openExternal>) => openExternal(...a),
}));

import { useAbrirDownload } from '@/lib/downloads/central-downloads';
import { useJobs, type JobsContextValue } from '@/contexts/jobs-core';
import { JobsProvider } from '@/contexts/JobsContext';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  openExternal.mockClear();
  vi.mocked(localStorage.getItem).mockImplementation((k: string) => store.get(k) ?? null);
  vi.mocked(localStorage.setItem).mockImplementation((k: string, v: string) => {
    store.set(k, v);
  });
  vi.mocked(localStorage.removeItem).mockImplementation((k: string) => {
    store.delete(k);
  });
});

let api: JobsContextValue | null = null;
function Sonda() {
  api = useJobs();
  return null;
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <JobsProvider>
      <Sonda />
      {children}
    </JobsProvider>
  );
}

describe('useAbrirDownload', () => {
  it('abre o arquivo e registra o download concluído na bandeja', () => {
    const { result } = renderHook(() => useAbrirDownload(), { wrapper });
    let ok = false;
    act(() => {
      ok = result.current('https://exemplo.com/xml/nfe-1.xml', {
        tipo: 'nfe-xml',
        label: 'XML da NF-e',
        empresa: 'ACME',
        fileName: 'nfe-1.xml',
      });
    });
    expect(ok).toBe(true);
    expect(openExternal).toHaveBeenCalledWith('https://exemplo.com/xml/nfe-1.xml');
    expect(api!.jobs[0]).toMatchObject({
      status: 'success',
      tipo: 'nfe-xml',
      label: 'XML da NF-e',
      empresa: 'ACME',
      fileName: 'nfe-1.xml',
      url: 'https://exemplo.com/xml/nfe-1.xml',
    });
  });

  it('sem URL não abre nada nem registra job', () => {
    const { result } = renderHook(() => useAbrirDownload(), { wrapper });
    expect(result.current(null, { tipo: 'x', label: 'y' })).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();
    expect(api!.jobs).toHaveLength(0);
  });

  it('funciona fora do JobsProvider (página isolada)', () => {
    const { result } = renderHook(() => useAbrirDownload());
    expect(result.current('https://exemplo.com/a.zip', { tipo: 'x', label: 'a' })).toBe(true);
    expect(openExternal).toHaveBeenCalledTimes(1);
  });
});
