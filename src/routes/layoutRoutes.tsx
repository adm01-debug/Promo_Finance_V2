// Casca unica do app autenticado.
//
// Antes cada pagina renderizava <MainLayout> na propria raiz; trocar de rota
// desmontava e remontava Sidebar, Header, tours e os canais realtime. Aqui o
// layout monta uma vez e o <Outlet> troca so o conteudo.
import { Suspense, createContext, useContext } from 'react';
import { Outlet, useLocation, useOutlet } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { EmpresaGuard } from '@/components/auth/EmpresaGuard';
import { ErrorBoundary } from '@/components/error/ErrorBoundary';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageTransition } from '@/components/layout/PageTransition';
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

// A casca so autentica e monta o shell: o gate de empresa fica em
// EmpresaGuardDasRotasFilhas, FORA do <Outlet>. Se ele envolvesse a casca
// inteira, um usuário sem empresa nunca chegava ao ProtectedRoute de dentro da
// rota (que roda antes do Outlet) e via "nenhuma empresa vinculada" no lugar do
// "Acesso restrito" que pede o perfil certo.
export function LayoutProtegido() {
  return (
    <ProtectedRoute>
      <MainLayout>
        <Suspense fallback={<PageSkeleton />}>
          {/* E010 do plano de 200 etapas: barreira por conteudo de rota. Sem
              ela um erro em qualquer tela subia ate o ErrorBoundary global de
              App.tsx e desmontava Sidebar, Header e todos os canais realtime.
              Aqui o MainLayout continua montado e so a area de conteudo cai;
              o global segue como ultima barreira. `resetKey` pela rota faz a
              barreira se limpar ao navegar para outra tela. */}
          <ErrorBoundary resetKey={useLocation().pathname}>
            <EmpresaGuardDasRotasFilhas />
          </ErrorBoundary>
        </Suspense>
      </MainLayout>
    </ProtectedRoute>
  );
}

// Avisa que o gate de empresa já foi aplicado acima deste ponto da árvore.
const GateDeEmpresaAtivo = createContext(false);

/**
 * Aplica o gate de empresa antes de renderizar uma rota autenticada, quando ela
 * está fora da casca (sem `LayoutProtegido`). Dentro da casca vira no-op, então
 * o mesmo elemento de rota pode ser montado nos dois lugares.
 */
export function EmpresaGuardDasRotasFilhas() {
  const jaProtegidoAcima = useContext(GateDeEmpresaAtivo);
  if (jaProtegidoAcima) return <Outlet />;
  return (
    <EmpresaGuard>
      <GateDeEmpresaAtivo.Provider value={true}>
        <Outlet />
      </GateDeEmpresaAtivo.Provider>
    </EmpresaGuard>
  );
}

// Rotas sem shell (/auth, /reset-password, /contador/:token, /status, 404...)
// com a mesma transição de página das rotas autenticadas (N-030); o
// MotionConfig reducedMotion="user" de App.tsx continua valendo. useOutlet
// congela o elemento da rota: na saída (AnimatePresence mode="wait") a tela
// antiga anima com o próprio conteúdo, não com o da rota nova.
export function LayoutPublico() {
  const outlet = useOutlet();
  return <PageTransition>{outlet}</PageTransition>;
}
