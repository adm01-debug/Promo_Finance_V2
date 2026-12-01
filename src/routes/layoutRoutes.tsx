// Casca unica do app autenticado.
//
// Antes cada pagina renderizava <MainLayout> na propria raiz; trocar de rota
// desmontava e remontava Sidebar, Header, tours e os canais realtime. Aqui o
// layout monta uma vez e o <Outlet> troca so o conteudo.
import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { MainLayout } from '@/components/layout/MainLayout';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';

// Fallback de rota fria (pagina lazy ainda baixando) DENTRO do shell: Sidebar
// e Header continuam na tela e so a area de conteudo mostra o esqueleto, em vez
// de subir ao Suspense de App.tsx (PageLoading em tela cheia).
function PageSkeleton() {
  return (
    <div role="status" aria-label="Carregando página" className="space-y-6 p-4 md:p-6">
      <LoadingSkeleton variant="stats" />
      <LoadingSkeleton variant="table" />
    </div>
  );
}

export function LayoutProtegido() {
  return (
    <ProtectedRoute>
      <MainLayout>
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </MainLayout>
    </ProtectedRoute>
  );
}
