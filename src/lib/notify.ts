/**
 * Camada única de notificação (N-076): a duração depende da severidade, não
 * de cada call-site.
 *
 * - `ok`: confirmação some em 4 s — não fica atravancando a tela;
 * - `info`: 5 s;
 * - `warn`: 6 s;
 * - `err`: persistente (`Infinity`) — erro de lançamento não desaparece antes
 *   de ser lido; o Toaster do App já mostra o botão de fechar.
 *
 * `action: { label, to }` vira botão no toast que leva ao registro afetado
 * (ex.: `/contas-pagar?highlight=<id>`, N-077), passando pela guarda de
 * alterações não salvas.
 */
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { navigateWithUnsavedGuard } from '@/lib/unsaved-guard';

export const NOTIFY_DURATION = {
  ok: 4000,
  info: 5000,
  warn: 6000,
  err: Infinity,
} as const;

export type NotifyAction = { label: string; to: string } | { label: string; onClick: () => void };

export interface NotifyOptions {
  description?: ReactNode;
  action?: NotifyAction;
  /** Reaproveita um toast existente (ex.: substituir o "processando..."). */
  id?: string | number;
}

type Navigate = (to: string) => void;

let appNavigate: Navigate | null = null;

/**
 * Registrado por quem está dentro do Router (UnsavedGuardProvider): sem ele
 * a ação do toast cairia num reload de página inteira.
 */
export function registerNotifyNavigate(fn: Navigate | null): () => void {
  appNavigate = fn;
  return () => {
    if (appNavigate === fn) appNavigate = null;
  };
}

/** Navega para `to` respeitando a guarda de não-salvos. */
export function navigateFromNotify(to: string): void {
  navigateWithUnsavedGuard(() => {
    if (appNavigate) appNavigate(to);
    else window.location.assign(to);
  });
}

function toSonnerAction(action?: NotifyAction) {
  if (!action) return undefined;
  return {
    label: action.label,
    onClick: () => {
      if ('to' in action) navigateFromNotify(action.to);
      else action.onClick();
    },
  };
}

function build(duration: number, opts?: NotifyOptions) {
  return {
    duration,
    description: opts?.description,
    action: toSonnerAction(opts?.action),
    ...(opts?.id !== undefined ? { id: opts.id } : {}),
  };
}

export const notify = {
  ok: (title: ReactNode, opts?: NotifyOptions) =>
    toast.success(title, build(NOTIFY_DURATION.ok, opts)),
  info: (title: ReactNode, opts?: NotifyOptions) =>
    toast.info(title, build(NOTIFY_DURATION.info, opts)),
  warn: (title: ReactNode, opts?: NotifyOptions) =>
    toast.warning(title, build(NOTIFY_DURATION.warn, opts)),
  err: (title: ReactNode, opts?: NotifyOptions) =>
    toast.error(title, build(NOTIFY_DURATION.err, opts)),
};
