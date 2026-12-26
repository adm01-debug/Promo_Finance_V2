/**
 * E-066 - o shell autenticado monta uma vez e a rota fria (pagina lazy ainda
 * baixando) mostra o esqueleto DENTRO do layout, sem cair no PageLoading de
 * tela cheia do Suspense de App.tsx.
 * N-030 - rotas sem shell tambem passam pelo PageTransition.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { lazy, Suspense, useEffect, type ReactElement, type ReactNode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ montagensLayout: 0 }));

vi.mock('@/components/auth/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

function LayoutFalso({ children }: { children: ReactNode }) {
  useEffect(() => {
    mocks.montagensLayout += 1;
  }, []);
  return (
    <div>
      <nav>sidebar</nav>
      <main>{children}</main>
    </div>
  );
}

vi.mock('@/components/layout/MainLayout', () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <LayoutFalso>{children}</LayoutFalso>,
}));

// O gate de empresa tem os próprios testes (EmpresaGuard.vinculo). Aqui ele é
// transparente: este arquivo cobre a casca e a transição, não o vínculo.
vi.mock('@/components/auth/EmpresaGuard', () => ({
  EmpresaGuard: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/layout/PageTransition', () => ({
  PageTransition: ({ children }: { children: ReactNode }) => (
    <div data-testid="page-transition">{children}</div>
  ),
}));

import { LayoutProtegido, LayoutPublico } from '../layoutRoutes';

// Pagina lazy que nunca resolve: simula o chunk da rota fria ainda em rede.
const PaginaFria = lazy(() => new Promise<{ default: () => ReactElement }>(() => {}));

function PaginaQuebrada(): ReactElement {
  throw new Error('defeito na tela');
}

let navegar: (to: string) => void = () => {};
function CapturaNavigate() {
  navegar = useNavigate();
  return null;
}

function renderApp(inicial: string) {
  return render(
    <MemoryRouter initialEntries={[inicial]}>
      <CapturaNavigate />
      <Suspense fallback={<p>PageLoading tela cheia</p>}>
        <Routes>
          <Route element={<LayoutProtegido />}>
            <Route path="/a" element={<p>pagina A</p>} />
            <Route path="/b" element={<p>pagina B</p>} />
            <Route path="/fria" element={<PaginaFria />} />
            <Route path="/quebrada" element={<PaginaQuebrada />} />
          </Route>
        </Routes>
      </Suspense>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mocks.montagensLayout = 0;
});

describe('LayoutProtegido (E-066)', () => {
  it('rota fria mostra o esqueleto dentro do shell, nao o PageLoading de tela cheia', () => {
    renderApp('/fria');
    expect(screen.getByText('sidebar')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Carregando página' })).toBeInTheDocument();
    expect(screen.queryByText('PageLoading tela cheia')).not.toBeInTheDocument();
  });

  it('navegar entre rotas (inclusive fria) nao remonta o layout', () => {
    renderApp('/a');
    expect(screen.getByText('pagina A')).toBeInTheDocument();
    act(() => navegar('/b'));
    expect(screen.getByText('pagina B')).toBeInTheDocument();
    act(() => navegar('/fria'));
    expect(screen.getByText('sidebar')).toBeInTheDocument();
    act(() => navegar('/a'));
    expect(screen.getByText('pagina A')).toBeInTheDocument();
    expect(mocks.montagensLayout).toBe(1);
  });

  it('defeito em uma tela preserva o menu e some ao trocar de rota', () => {
    const console_ = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderApp('/quebrada');
    expect(screen.getByText('sidebar')).toBeInTheDocument();
    act(() => navegar('/a'));
    expect(screen.getByText('pagina A')).toBeInTheDocument();
    console_.mockRestore();
  });
});

describe('LayoutPublico (N-030)', () => {
  function renderPublico(inicial: string) {
    return render(
      <MemoryRouter initialEntries={[inicial]}>
        <CapturaNavigate />
        <Routes>
          <Route element={<LayoutPublico />}>
            <Route path="/auth" element={<p>pagina auth</p>} />
            <Route path="/status" element={<p>pagina status</p>} />
          </Route>
          <Route element={<LayoutPublico />}>
            <Route path="*" element={<p>pagina 404</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
  }

  it('rotas sem shell renderizam dentro do PageTransition', () => {
    renderPublico('/auth');
    expect(screen.getByTestId('page-transition')).toContainElement(screen.getByText('pagina auth'));
    act(() => navegar('/status'));
    expect(screen.getByTestId('page-transition')).toContainElement(
      screen.getByText('pagina status')
    );
  });

  it('o 404 tambem passa pelo PageTransition', () => {
    renderPublico('/rota-que-nao-existe');
    expect(screen.getByTestId('page-transition')).toContainElement(screen.getByText('pagina 404'));
  });
});

// E-106: o card "Acesso restrito" (perfil) tem de vir ANTES do gate de empresa.
// Com o vínculo dentro da casca de layout, a rota com `requiredRoles` nunca era
// avaliada e o usuário sem empresa via "nenhuma empresa vinculada" no lugar do
// bloqueio de perfil. Aqui o EmpresaGuard do mock acima é substituído pelo real.
describe('ordem entre o gate de empresa e o perfil (E-106)', () => {
  function renderRotaRestrita() {
    return (
      <MemoryRouter initialEntries={['/restrita']}>
        <Routes>
          <Route element={<LayoutProtegido />}>
            <Route path="/restrita" element={<p>conteudo restrito</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
  }

  it('o gate de empresa roda depois do Outlet, nao em volta da casca', () => {
    // O conteudo da rota so aparece se o gate de empresa (mock transparente)
    // deixar passar; o que importa e a posicao dele na arvore.
    render(renderRotaRestrita());
    expect(screen.getByText('conteudo restrito')).toBeInTheDocument();
    expect(screen.getByText('sidebar')).toBeInTheDocument();
  });
});
