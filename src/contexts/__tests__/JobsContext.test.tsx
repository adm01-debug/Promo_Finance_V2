import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { JobsProvider } from '@/contexts/JobsContext';
import {
  JOBS_STORAGE_KEY,
  JOBS_TTL_MS,
  parsePersistedJobs,
  useJobs,
  type JobsContextValue,
} from '@/contexts/jobs-core';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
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

function montar() {
  render(
    <JobsProvider>
      <Sonda />
    </JobsProvider>
  );
  return api!;
}

describe('JobsContext', () => {
  it('registra job em andamento com empresa e conclui com URL', () => {
    const jobs = montar();
    let id = '';
    act(() => {
      id = jobs.registrar({ tipo: 'sped', label: 'SPED ECD 2025', empresa: 'ACME' });
    });
    expect(api!.ativosCount).toBe(1);
    expect(api!.ativos[0]).toMatchObject({
      status: 'running',
      empresa: 'ACME',
      label: 'SPED ECD 2025',
    });

    act(() => {
      api!.concluir(id, { url: 'https://exemplo/arquivo.txt', fileName: 'arq.txt' });
    });
    expect(api!.ativosCount).toBe(0);
    expect(api!.concluidos[0]).toMatchObject({
      status: 'success',
      url: 'https://exemplo/arquivo.txt',
      fileName: 'arq.txt',
    });
  });

  it('marca falha com mensagem e persiste no localStorage', () => {
    const jobs = montar();
    let id = '';
    act(() => {
      id = jobs.registrar({ tipo: 'evidencias', label: 'Pacote' });
    });
    act(() => {
      api!.falhar(id, 'Edge function 500');
    });
    expect(api!.jobs[0]).toMatchObject({ status: 'error', erro: 'Edge function 500' });

    const raw = store.get(JOBS_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(parsePersistedJobs(raw!)).toHaveLength(1);
  });

  it('não perde jobs em andamento ao limpar concluídos', () => {
    const jobs = montar();
    act(() => {
      jobs.registrarConcluido({ tipo: 'x', label: 'pronto' }, { url: 'https://a/1' });
      jobs.registrar({ tipo: 'y', label: 'rodando' });
    });
    expect(api!.jobs).toHaveLength(2);
    act(() => {
      api!.limparConcluidos();
    });
    expect(api!.jobs).toHaveLength(1);
    expect(api!.jobs[0].label).toBe('rodando');
  });

  it('remove um job pelo id', () => {
    const jobs = montar();
    let id = '';
    act(() => {
      id = jobs.registrarConcluido({ tipo: 'x', label: 'A' }, { url: 'https://a' });
      jobs.registrarConcluido({ tipo: 'x', label: 'B' }, { url: 'https://b' });
    });
    act(() => {
      api!.remover(id);
    });
    expect(api!.jobs.map((j) => j.label)).toEqual(['B']);
  });

  it('abrir retorna false sem URL e chama openExternal com URL válida', () => {
    const jobs = montar();
    let id = '';
    act(() => {
      id = jobs.registrar({ tipo: 'x', label: 'sem url' });
    });
    expect(api!.abrir(id)).toBe(false);

    let ok = '';
    act(() => {
      ok = String(api!.registrarConcluido({ tipo: 'x', label: 'ok' }, { url: 'https://a/ok' }));
    });
    expect(api!.abrir(ok)).toBe(true);
  });

  it('descarta jobs expirados do storage (TTL de 10 min)', () => {
    const agora = Date.now();
    const expirado = JSON.stringify({
      v: 1,
      savedAt: agora - JOBS_TTL_MS - 1000,
      jobs: [
        {
          id: '1',
          tipo: 'x',
          label: 'velho',
          status: 'success',
          criadoEm: agora - JOBS_TTL_MS - 1000,
        },
      ],
    });
    expect(parsePersistedJobs(expirado, agora)).toEqual([]);

    const dentroDoPrazo = JSON.stringify({
      v: 1,
      savedAt: agora - 1000,
      jobs: [{ id: '2', tipo: 'x', label: 'novo', status: 'success', criadoEm: agora - 1000 }],
    });
    expect(parsePersistedJobs(dentroDoPrazo, agora)).toHaveLength(1);
  });

  it('job "running" órfão (aba fechada) vira erro interrompido', () => {
    const agora = Date.now();
    const raw = JSON.stringify({
      v: 1,
      savedAt: agora,
      jobs: [
        {
          id: '1',
          tipo: 'x',
          label: 'travado',
          status: 'running',
          criadoEm: agora - JOBS_TTL_MS - 5000,
        },
      ],
    });
    const jobs = parsePersistedJobs(raw, agora);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ status: 'error', erro: 'Interrompido' });
  });

  it('igora payload corrompido ou de versão desconhecida', () => {
    expect(parsePersistedJobs('nao-json')).toEqual([]);
    expect(parsePersistedJobs(JSON.stringify({ v: 99, savedAt: Date.now(), jobs: [] }))).toEqual(
      []
    );
  });

  it('sincroniza entre abas pelo evento storage', () => {
    montar();
    const raw = JSON.stringify({
      v: 1,
      savedAt: Date.now(),
      jobs: [
        { id: 'z', tipo: 'x', label: 'da outra aba', status: 'success', criadoEm: Date.now() },
      ],
    });
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: JOBS_STORAGE_KEY, newValue: raw }));
    });
    expect(api!.jobs.map((j) => j.label)).toEqual(['da outra aba']);
  });
});
