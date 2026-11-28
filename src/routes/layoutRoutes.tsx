// Casca ?nica do app autenticado.
//
// Antes cada uma das dezenas de p?ginas renderizava <MainLayout> na pr?pria
// raiz. Trocar de rota desmontava e remontava Sidebar, Header, tours e os
// canais realtime a cada clique. Aqui o layout ? montado uma vez e o <Outlet>
// troca s? o conte?do.
import { Outlet } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { MainLayout } from '@/components/layout/MainLayout';

export function LayoutProtegido() {
  return (
    <ProtectedRoute>
      <MainLayout>
        <Outlet />
      </MainLayout>
    </ProtectedRoute>
  );
}
