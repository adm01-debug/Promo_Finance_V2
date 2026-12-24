import { createContext, useContext } from 'react';

export const JOBS_STORAGE_KEY = 'promo:central-downloads';
export const JOBS_STORAGE_VERSION = 1;
export const JOBS_TTL_MS = 10 * 60 * 1000;
export const MAX_JOBS = 30;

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

export const JobsContext = createContext<JobsContextValue | null>(null);

export function gerarId(): string {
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

export function safeStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function revogarBlob(job: Job) {
  if (job.localBlob && job.url && job.url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(job.url);
    } catch {
      /* ignore */
    }
  }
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
