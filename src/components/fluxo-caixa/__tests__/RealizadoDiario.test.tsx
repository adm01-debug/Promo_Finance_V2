import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RealizadoDiario } from '@/components/fluxo-caixa/RealizadoDiario';

const { consulta } = vi.hoisted(() => ({ consulta: vi.fn() }));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'emp-1' }) }));
vi.mock('@/hooks/useViews', () => ({ useFluxoCaixaDiario: consulta }));

const linha = (dia: string, entradas: number, saidas: number) => ({
  dia,
  entradas_reais: entradas,
  saidas_reais: saidas,
  saldo_final: entradas - saidas,
});

describe('RealizadoDiario', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pede a empresa atual e mostra o dia mais recente primeiro', () => {
    consulta.mockReturnValue({
      data: [linha('2026-07-13', 10, 0), linha('2026-07-27', 0, 5)],
      isLoading: false,
      error: null,
    });
    render(<RealizadoDiario />);

    expect(consulta).toHaveBeenCalledWith('emp-1');
    const linhas = screen.getAllByRole('row').slice(1);
    expect(linhas[0]!.textContent).toContain('27/07/2026');
    expect(linhas[1]!.textContent).toContain('13/07/2026');
  });

  it('avisa quando não há movimentação', () => {
    consulta.mockReturnValue({ data: [], isLoading: false, error: null });
    render(<RealizadoDiario />);
    expect(screen.getByText('Nenhuma movimentação realizada nesta empresa.')).toBeTruthy();
  });
});
