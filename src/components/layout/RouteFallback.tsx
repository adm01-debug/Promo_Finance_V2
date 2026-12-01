// Fallback do Suspense de App.tsx (N-072): enquanto o chunk lazy da rota baixa,
// mostra o esqueleto do shell (sidebar 280px + header 64px no desktop; header
// e bottom nav no mobile) em vez de um spinner solto, para a tela não piscar de
// shell completo para spinner nu. Rotas públicas (login, reset, contador,
// status) não têm shell: seguem com o PageLoading centralizado.
import { useLocation } from 'react-router-dom';
import { useIsMobile } from '@/hooks/use-mobile';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadingSkeleton, PageLoading } from '@/components/ui/loading-skeleton';

const ROTAS_SEM_SHELL = ['/auth', '/reset-password', '/contador', '/status'];

function rotaSemShell(pathname: string): boolean {
  return ROTAS_SEM_SHELL.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function ConteudoSkeleton() {
  return (
    <div className="space-y-6 p-4 md:p-6">
      <LoadingSkeleton variant="stats" />
      <LoadingSkeleton variant="table" />
    </div>
  );
}

export function RouteFallback() {
  const { pathname } = useLocation();
  const isMobile = useIsMobile();

  if (rotaSemShell(pathname)) return <PageLoading />;

  if (isMobile) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label="Carregando página"
        data-testid="route-fallback-mobile"
        className="min-h-screen bg-background"
      >
        <div className="fixed top-0 left-0 right-0 flex h-14 items-center gap-3 border-b border-border px-3">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="pt-16 pb-24">
          <ConteudoSkeleton />
        </div>
        <div className="fixed bottom-0 left-0 right-0 flex h-20 items-center justify-around border-t border-border px-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-8 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Carregando página"
      data-testid="route-fallback-desktop"
      className="min-h-screen bg-background"
    >
      <aside className="fixed inset-y-0 left-0 w-[280px] space-y-3 border-r border-border p-4">
        <Skeleton className="mb-6 h-10 w-40" />
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-lg" />
        ))}
      </aside>
      <div className="fixed top-0 right-0 left-[280px] flex h-16 items-center gap-4 border-b border-border px-8">
        <Skeleton className="h-9 w-full max-w-sm rounded-lg" />
      </div>
      <div className="ml-[280px] pt-20">
        <ConteudoSkeleton />
      </div>
    </div>
  );
}
