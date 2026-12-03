import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { BackButton } from '../BackButton';
import { TooltipProvider } from '@/components/ui/tooltip';
import { recordNavEntry, resetNavStack } from '@/lib/navigation';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function renderWithRouter(ui: React.ReactElement, initialRoute = '/contas-receber') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <TooltipProvider>{ui}</TooltipProvider>
    </MemoryRouter>
  );
}

describe('BackButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetNavStack();
  });

  it('renders on non-home pages', () => {
    renderWithRouter(<BackButton />);
    expect(screen.getByRole('button', { name: /voltar/i })).toBeInTheDocument();
  });

  it('does NOT render on home page', () => {
    renderWithRouter(<BackButton />, '/');
    expect(screen.queryByRole('button', { name: /voltar/i })).not.toBeInTheDocument();
  });

  it('does NOT render on /dashboard', () => {
    renderWithRouter(<BackButton />, '/dashboard');
    expect(screen.queryByRole('button', { name: /voltar/i })).not.toBeInTheDocument();
  });

  it('navigates to fallbackPath when provided', () => {
    renderWithRouter(<BackButton fallbackPath="/empresas" />);
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/empresas');
  });

  it('navigates to parent route without in-app history', () => {
    renderWithRouter(<BackButton />, '/usuarios');
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    // Sem entrada in-app anterior, sobe para a rota-pai (nunca sai do app)
    expect(mockNavigate).toHaveBeenCalledWith('/configuracoes', { replace: true });
  });

  it('uses in-app history stack when available', () => {
    recordNavEntry({ key: 'a', pathname: '/', search: '' }, 'PUSH');
    recordNavEntry({ key: 'b', pathname: '/contas-pagar', search: '' }, 'PUSH');
    recordNavEntry({ key: 'c', pathname: '/contas-receber', search: '' }, 'PUSH');
    renderWithRouter(<BackButton />);
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });

  it('shows label when showLabel is true', () => {
    renderWithRouter(<BackButton showLabel label="Retornar" />);
    expect(screen.getByText('Retornar')).toBeInTheDocument();
  });

  it('placement resolve tamanho e variante sem props avulsas', () => {
    const { rerender } = renderWithRouter(<BackButton placement="header" />);
    const header = screen.getByRole('button', { name: /voltar/i });
    // N-063: 44px de alvo de toque no app-bar mobile, não os 28px de `sm`.
    expect(header.className).toContain('h-11');
    expect(header.className).toContain('w-11');
    expect(header.querySelector('svg')?.getAttribute('class')).toContain('h-5');
    expect(header.parentElement?.className).toContain('-ml-1');

    rerender(
      <MemoryRouter initialEntries={['/contas-receber']}>
        <TooltipProvider>
          <BackButton placement="breadcrumb" />
        </TooltipProvider>
      </MemoryRouter>
    );
    const breadcrumb = screen.getByRole('button', { name: /voltar/i });
    expect(breadcrumb.className).toContain('h-7');
    expect(breadcrumb.parentElement?.className).toContain('shrink-0');
    expect(breadcrumb.parentElement?.className).not.toContain('-ml-1');

    rerender(
      <MemoryRouter initialEntries={['/contas-receber']}>
        <TooltipProvider>
          <BackButton placement="page" />
        </TooltipProvider>
      </MemoryRouter>
    );
    const pagina = screen.getByRole('button', { name: /voltar/i });
    expect(pagina.className).toContain('h-9');
    expect(pagina.className).toContain('border'); // variant outline
  });

  it('tooltip com Alt+← também na variante com rótulo', async () => {
    const user = userEvent.setup();
    renderWithRouter(<BackButton showLabel />);
    await user.hover(screen.getByRole('button', { name: /voltar/i }));
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Voltar para Dashboard');
    expect(tooltip).toHaveTextContent('Alt+←');
  });

  it('com destino fixo anuncia esse destino e não o atalho do Voltar semântico', async () => {
    const user = userEvent.setup();
    renderWithRouter(<BackButton showLabel fallbackPath="/contas-pagar?status=vencido" />);
    const btn = screen.getByRole('button', { name: 'Voltar para Contas a Pagar' });
    await user.hover(btn);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).not.toHaveTextContent('Alt+←');
    await user.click(btn);
    expect(mockNavigate).toHaveBeenCalledWith('/contas-pagar?status=vencido');
  });

  it('has proper aria-label for accessibility', () => {
    renderWithRouter(<BackButton />);
    expect(screen.getByRole('button', { name: /voltar/i })).toHaveAttribute(
      'aria-label',
      'Voltar para Dashboard'
    );
  });

  it('applies custom className no wrapper de layout', () => {
    renderWithRouter(<BackButton className="my-custom-class" />);
    const btn = screen.getByRole('button', { name: /voltar/i });
    expect(btn.parentElement?.className).toContain('my-custom-class');
  });

  it('header com rótulo usa o tamanho do Button, não a caixa só-ícone', () => {
    renderWithRouter(<BackButton placement="header" showLabel />);
    const btn = screen.getByRole('button', { name: /voltar/i });
    expect(btn.className).toContain('w-full');
    expect(btn.className).not.toContain('h-11');
    expect(btn.querySelector('svg')?.getAttribute('class')).toContain('h-3.5');
  });

  it('falls back to "/" for unknown routes', () => {
    renderWithRouter(<BackButton />, '/some-unknown-route');
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
  });
});
