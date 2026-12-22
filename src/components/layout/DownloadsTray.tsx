import { AlertCircle, CheckCircle2, Download, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useJobsOptional, type Job } from '@/contexts/jobs-core';

function formatarHora(ts?: number): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function JobIcone({ status }: { status: Job['status'] }) {
  if (status === 'running') return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
  if (status === 'error') return <AlertCircle className="h-4 w-4 text-destructive" />;
  return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
}

/**
 * Central de downloads (N-198): lista os arquivos gerados nesta sessão, mesmo em
 * outra tela. O estado vive em `JobsProvider`, então fechar o painel ou trocar de
 * página não perde o job.
 */
export function DownloadsTray() {
  const jobsCtx = useJobsOptional();
  if (!jobsCtx) return null;
  const { jobs, ativosCount, concluidos, abrir, remover, limparConcluidos } = jobsCtx;

  const ariaLabel =
    ativosCount > 0 ? `Downloads (${ativosCount} em andamento)` : `Downloads (${jobs.length})`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9 hover:bg-muted transition-all"
          aria-label={ariaLabel}
          title="Downloads"
          data-testid="downloads-tray-trigger"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {ativosCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center"
              aria-hidden="true"
            >
              {ativosCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-h-[70vh] overflow-y-auto">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Downloads</span>
          {concluidos.length > 0 && (
            <button
              type="button"
              className="text-[11px] font-normal text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              onClick={(e) => {
                e.preventDefault();
                limparConcluidos();
              }}
              data-testid="downloads-limpar"
            >
              <Trash2 className="h-3 w-3" /> Limpar
            </button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {jobs.length === 0 ? (
          <div
            className="p-6 text-center text-xs text-muted-foreground"
            data-testid="downloads-vazio"
          >
            Nenhum download ainda. Os arquivos gerados aparecem aqui, mesmo em outra tela.
          </div>
        ) : (
          jobs.map((job) => (
            <DropdownMenuItem
              key={job.id}
              className={cn(
                'p-3 flex items-start gap-3 border-b last:border-0',
                job.status === 'success' ? 'cursor-pointer' : 'cursor-default'
              )}
              disabled={job.status !== 'success'}
              onClick={() => {
                if (job.status === 'success') abrir(job.id);
              }}
              data-testid={`download-job-${job.status}`}
            >
              <span className="mt-0.5 shrink-0">
                <JobIcone status={job.status} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-semibold text-foreground truncate">
                  {job.label}
                </span>
                <span className="block text-[11px] text-muted-foreground truncate">
                  {[
                    job.empresa,
                    job.status === 'running'
                      ? 'Gerando…'
                      : formatarHora(job.finalizadoEm ?? job.criadoEm),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {job.status === 'error' && job.erro && (
                  <span className="block text-[11px] text-destructive truncate">{job.erro}</span>
                )}
              </span>
              {job.status !== 'success' && (
                <button
                  type="button"
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  aria-label={`Remover ${job.label}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    remover(job.id);
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
