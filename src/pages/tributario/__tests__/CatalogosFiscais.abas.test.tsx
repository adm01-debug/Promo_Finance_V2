import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/hooks/useCatalogosFiscais', () => ({
  useCatalogosFiscais: () => ({
    data: undefined,
    isLoading: true,
    error: null,
    refetch: vi.fn(),
    isFetching: false,
  }),
}));
vi.mock('@/components/tributario/benchmarks/BenchmarksSetoriaisTab', () => ({
  BenchmarksSetoriaisTab: () => <div>conteudo-benchmarks</div>,
}));
vi.mock('@/components/tributario/beneficios/BeneficiosFiscaisTab', () => ({
  BeneficiosFiscaisTab: () => <div>conteudo-beneficios</div>,
}));
vi.mock('@/components/layout/PageHeader', () => ({
  PageHeader: ({ title, actions }: { title: string; actions?: React.ReactNode }) => (
    <>
      <h1>{title}</h1>
      {actions}
    </>
  ),
  PageBackground: () => null,
}));

// Imports (após os mocks)
import CatalogosFiscais from '../CatalogosFiscais';

describe('CatalogosFiscais: abas', () => {
  it('abre em Coerência e alcança a aba Benchmarks setoriais pela navegação da página', async () => {
    const user = userEvent.setup();
    render(<CatalogosFiscais />);
    expect(screen.queryByText('conteudo-benchmarks')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Benchmarks setoriais' }));
    expect(screen.getByText('conteudo-benchmarks')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Coerência' }));
    expect(screen.queryByText('conteudo-benchmarks')).not.toBeInTheDocument();
  });

  it('alcança a aba Benefícios fiscais e volta sem manter o conteúdo montado', async () => {
    const user = userEvent.setup();
    render(<CatalogosFiscais />);
    expect(screen.queryByText('conteudo-beneficios')).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Revalidar/ })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Benefícios fiscais' }));
    expect(screen.queryByRole('button', { name: /Revalidar/ })).not.toBeInTheDocument();
    expect(screen.getByText('conteudo-beneficios')).toBeInTheDocument();
    expect(screen.queryByText('conteudo-benchmarks')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Coerência' }));
    expect(screen.queryByText('conteudo-beneficios')).not.toBeInTheDocument();
  });
});
