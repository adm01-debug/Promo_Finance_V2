import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LivroRazaoTab } from '../LivroRazaoTab';

const mocks = vi.hoisted(() => ({
  balancete: { data: [] as unknown[], isLoading: false, error: null as Error | null },
  razao: { data: undefined as unknown, isLoading: false, error: null as Error | null },
}));

vi.mock('@/hooks/useFinancialData', () => ({ useEmpresas: () => ({ data: [] }) }));
vi.mock('@/hooks/useBalancete', () => ({ useBalancete: () => mocks.balancete }));
vi.mock('@/hooks/useLivroRazao', () => ({ useLivroRazao: () => mocks.razao }));

describe('LivroRazaoTab', () => {
  it('pede a seleção de empresa quando não há empresa', () => {
    render(<LivroRazaoTab ano={2026} />);
    expect(screen.getByText('Selecione uma empresa para consultar o Livro Razão.')).toBeTruthy();
  });

  it('pede a seleção de conta e mantém CSV/Imprimir desabilitados', () => {
    render(<LivroRazaoTab empresaId="emp-1" ano={2026} />);
    expect(screen.getByText('Selecione uma conta para ver o razão.')).toBeTruthy();
    expect((screen.getByRole('button', { name: /CSV/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /Imprimir/ }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('mostra o erro do banco', () => {
    mocks.balancete.error = new Error('falhou');
    render(<LivroRazaoTab empresaId="emp-1" ano={2026} />);
    expect(screen.getByRole('alert').textContent).toContain('falhou');
    mocks.balancete.error = null;
  });
});
