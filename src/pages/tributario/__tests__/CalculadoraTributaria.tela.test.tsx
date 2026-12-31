import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CalculadoraTributaria from '../CalculadoraTributaria';

const { empresas, reais } = vi.hoisted(() => ({
  empresas: { data: [] as unknown[], isLoading: false, isError: false, refetch: vi.fn() },
  reais: { data: undefined, isFetching: false, isError: false, refetch: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('@/hooks/useEmpresas', () => ({ useAllEmpresas: () => empresas }));
vi.mock('@/hooks/useCalculadoraDadosReais', () => ({ useCalculadoraDadosReais: () => reais }));

function montar() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CalculadoraTributaria />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  empresas.isError = false;
});

describe('CalculadoraTributaria — avisos da tela', () => {
  it('falha ao listar empresas mostra erro com nova tentativa', () => {
    empresas.isError = true;
    montar();
    expect(screen.getByText('Não foi possível carregar as empresas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(empresas.refetch).toHaveBeenCalled();
  });

  it('alíquota fora da faixa avisa e trava o PDF', () => {
    montar();
    fireEvent.change(screen.getByLabelText('Alíq. ICMS'), { target: { value: '18' } });
    expect(screen.getByText(/Alíq\. ICMS: decimal de 0 a 0,4/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /PDF/ })).toBeDisabled();
  });
});
