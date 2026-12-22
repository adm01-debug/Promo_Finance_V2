import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { openExternal } from '@/lib/open-external';
import {
  JOBS_STORAGE_KEY,
  JobsContext,
  MAX_JOBS,
  gerarId,
  parsePersistedJobs,
  revogarBlob,
  safeStorage,
  serializeJobs,
  type Job,
  type JobFinish,
  type JobInput,
  type JobsContextValue,
} from './jobs-core';

export function JobsProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>(() =>
    parsePersistedJobs(safeStorage()?.getItem(JOBS_STORAGE_KEY) ?? null)
  );
  // Evita que o estado gravado localmente volte ao receber o evento `storage`.
  const skipPersist = useRef(false);

  useEffect(() => {
    const storage = safeStorage();
    if (!storage) return;
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    try {
      storage.setItem(JOBS_STORAGE_KEY, serializeJobs(jobs));
    } catch {
      /* quota cheia: bandeja é conveniência, não bloqueia o download */
    }
  }, [jobs]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== JOBS_STORAGE_KEY) return;
      skipPersist.current = true;
      setJobs(parsePersistedJobs(e.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const registrar = useCallback((input: JobInput) => {
    const id = gerarId();
    const job: Job = {
      id,
      tipo: input.tipo,
      label: input.label,
      empresa: input.empresa ?? null,
      status: 'running',
      criadoEm: Date.now(),
    };
    setJobs((prev) => [job, ...prev].slice(0, MAX_JOBS));
    return id;
  }, []);

  const concluir = useCallback((id: string, finish: JobFinish) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === id
          ? {
              ...j,
              status: 'success',
              finalizadoEm: Date.now(),
              url: finish.url ?? null,
              fileName: finish.fileName ?? null,
              localBlob: finish.localBlob ?? false,
              detalhe: finish.detalhe ?? null,
              erro: null,
            }
          : j
      )
    );
  }, []);

  const falhar = useCallback((id: string, erro: string) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === id
          ? { ...j, status: 'error', finalizadoEm: Date.now(), erro, url: j.url ?? null }
          : j
      )
    );
  }, []);

  const remover = useCallback((id: string) => {
    setJobs((prev) => {
      const alvo = prev.find((j) => j.id === id);
      if (alvo) revogarBlob(alvo);
      return prev.filter((j) => j.id !== id);
    });
  }, []);

  const limparConcluidos = useCallback(() => {
    setJobs((prev) => {
      prev.filter((j) => j.status !== 'running').forEach(revogarBlob);
      return prev.filter((j) => j.status === 'running');
    });
  }, []);

  const abrir = useCallback(
    (id: string) => {
      const job = jobs.find((j) => j.id === id);
      if (!job) return false;
      if (job.status === 'error' && !job.url) return false;
      if (!job.url) return false;
      return openExternal(job.url);
    },
    [jobs]
  );

  const registrarConcluido = useCallback((input: JobInput, finish: JobFinish) => {
    const id = gerarId();
    const agora = Date.now();
    const job: Job = {
      id,
      tipo: input.tipo,
      label: input.label,
      empresa: input.empresa ?? null,
      status: 'success',
      criadoEm: agora,
      finalizadoEm: agora,
      url: finish.url ?? null,
      fileName: finish.fileName ?? null,
      localBlob: finish.localBlob ?? false,
      detalhe: finish.detalhe ?? null,
      erro: null,
    };
    setJobs((prev) => [job, ...prev].slice(0, MAX_JOBS));
    return id;
  }, []);

  const value = useMemo<JobsContextValue>(() => {
    const ativos = jobs.filter((j) => j.status === 'running');
    return {
      jobs,
      ativos,
      concluidos: jobs.filter((j) => j.status !== 'running'),
      ativosCount: ativos.length,
      registrar,
      concluir,
      falhar,
      remover,
      limparConcluidos,
      abrir,
      registrarConcluido,
    };
  }, [jobs, registrar, concluir, falhar, remover, limparConcluidos, abrir, registrarConcluido]);

  return <JobsContext.Provider value={value}>{children}</JobsContext.Provider>;
}
