import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { openExternal } from '@/lib/open-external';

export const JOBS_STORAGE_KEY = 'promo:central-downloads';
export const JOBS_STORAGE_VERSION = 1;
export const JOBS_TTL_MS = 10 * 60 * 1000;
const MAX_JOBS = 30;

export type JobStatus = 'running' | 'success' | 'error';

export interface Job {
  id: string;
  /** Tipo do arquivo/serviço: 'sped', 'evidencias', 'nfe', 'sped-zip', ... */
  tipo: string;
  /** Rótulo legível exibido na bandeja. */
  label: string;
  empresa?: string | null;
  status: JobStatus;
  criadoEm: number;
  finalizadoEm?: number;
  /** URL (assinada ou blob) do arquivo pronto. */
  url?: string | null;
  /** Nome sugerido do arquivo. */
  fileName?: string | null;
  /** Blob URL criado localmente (ZIP) — precisa de revoke ao remover. */
  localBlob?: boolean;
  erro?: string | null;
  detalhe?: string | null;
}

interface PersistedState {
  v: number;
  savedAt: number;
  jobs: Job[];
}

export interface JobInput {
  tipo: string;
  label: string;
  empresa?: string | null;
}

export interface JobFinish {
  url?: string | null;
  fileName?: string | null;
  localBlob?: boolean;
  detalhe?: string | null;
}

export interface JobsContextValue {
  jobs: Job[];
  ativos: Job[];
  concluidos: Job[];
  ativosCount: number;
  registrar: (input: JobInput) => string;
  concluir: (id: string, finish: JobFinish) => void;
  falhar: (id: string, erro: string) => void;
  remover: (id: string) => void;
  limparConcluidos: () => void;
  abrir: (id: string) => boolean;
  /** Cria o job já concluído (links de histórico que não passam por "gerando"). */
  registrarConcluido: (input: JobInput, finish: JobFinish) => string;
}

const JobsContext = createContext<JobsContextValue | null>(null);

function gerarId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `job-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function ehJob(value: unknown): value is Job {
  if (!value || typeof value !== 'object') return false;
  const j = value as Partial<Job>;
  return (
    typeof j.id === 'string' &&
    typeof j.tipo === 'string' &&
    typeof j.label === 'string' &&
    (j.status === 'running' || j.status === 'success' || j.status === 'error') &&
    typeof j.criadoEm === 'number'
  );
}

function normalizarJob(job: Job, agora: number): Job {
  // Job que estava rodando quando a aba fechou não tem mais quem o conclua.
  if (job.status === 'running' && agora - job.criadoEm > JOBS_TTL_MS) {
    return { ...job, status: 'error', erro: 'Interrompido', finalizadoEm: agora };
  }
  return job;
}

export function parsePersistedJobs(raw: string | null, agora: number = Date.now()): Job[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== 'object') return [];
  const state = parsed as Partial<PersistedState>;
  if (state.v !== JOBS_STORAGE_VERSION || !Array.isArray(state.jobs)) return [];
  const savedAt = typeof state.savedAt === 'number' ? state.savedAt : 0;
  if (agora - savedAt > JOBS_TTL_MS) return [];
  return state.jobs
    .filter(ehJob)
    .map((j) => normalizarJob(j, agora))
    .filter((j) => j.status !== 'running' || agora - j.criadoEm <= JOBS_TTL_MS)
    .slice(0, MAX_JOBS);
}

export function serializeJobs(jobs: Job[], agora: number = Date.now()): string {
  const state: PersistedState = { v: JOBS_STORAGE_VERSION, savedAt: agora, jobs };
  return JSON.stringify(state);
}

function safeStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function revogarBlob(job: Job) {
  if (job.localBlob && job.url && job.url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(job.url);
    } catch {
      /* ignore */
    }
  }
}

export function JobsProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>(() =>
    parsePersistedJobs(safeStorage()?.getItem(JOBS_STORAGE_KEY) ?? null),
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
          : j,
      ),
    );
  }, []);

  const falhar = useCallback((id: string, erro: string) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === id
          ? { ...j, status: 'error', finalizadoEm: Date.now(), erro, url: j.url ?? null }
          : j,
      ),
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
    [jobs],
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

/** Contexto opcional: componentes fora do provider (testes isolados) seguem funcionando. */
export function useJobsOptional(): JobsContextValue | null {
  return useContext(JobsContext);
}

export function useJobs(): JobsContextValue {
  const ctx = useContext(JobsContext);
  if (!ctx) {
    throw new Error('useJobs precisa estar dentro de <JobsProvider>');
  }
  return ctx;
}
