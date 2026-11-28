// Casca unica do app autenticado.
//
// Antes cada pagina renderizava <MainLayout> na propria raiz; trocar de rota
// desmontava e remontava Sidebar, Header, tours e os canais realtime. Aqui o
// layout monta uma vez e o <Outlet> troca so o conteudo.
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
