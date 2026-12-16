import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SimuladorAntecipacao } from '../SimuladorAntecipacao';

const exportToPDF = vi.fn();
const toastError = vi.fn();

vi.mock('@/lib/export-utils', () => ({ exportToPDF: (...a: unknown[]) => void exportToPDF(...a) }));
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));

// Mock minimo de framer-motion: repassa onClick (os cards de instituicao usam
// motion.div) e ignora as animacoes. Regras de a11y nao se aplicam a mock.
/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get: () => (props: Record<string, unknown>) => (
        <div onClick={props.onClick as never}>{props.children as never}</div>
      ),
    }
  ),
  AnimatePresence: ({ children }: { children: never }) => <div>{children}</div>,
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'emp-1' }) }));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: [
      {
        id: 'cr-1',
        cliente_nome: 'Cliente Alpha',
        valor: 10000,
        data_vencimento: '2027-01-15',
        diasParaVencimento: 27,
      },
    ],
  }),
}));

describe('SimuladorAntecipacao botoes', () => {
  beforeEach(() => {
    exportToPDF.mockReset();
    toastError.mockReset();
  });

  it('exporta o relatorio das instituicoes comparadas', async () => {
    const user = userEvent.setup();
    render(<SimuladorAntecipacao />);

    await user.click(screen.getByRole('button', { name: /Selecionar Todos os Receb/i }));
    await user.click(screen.getByRole('tab', { name: /Taxa Personalizada/i }));
    await user.click(screen.getByRole('button', { name: /Exportar Relatório da Simulação/i }));

    expect(exportToPDF).toHaveBeenCalledTimes(1);
    const [dados, colunas, titulo] = exportToPDF.mock.calls[0];
    expect((dados as unknown[]).length).toBeGreaterThan(0);
    expect((colunas as unknown[]).length).toBe(6);
    expect(titulo).toContain('Simulação de Antecipação');
  });

  it('exporta a proposta da instituicao escolhida', async () => {
    const user = userEvent.setup();
    render(<SimuladorAntecipacao />);

    await user.click(screen.getByRole('button', { name: /Selecionar Todos os Receb/i }));
    await user.click(screen.getAllByText(/Banco Digital/i)[0]);
    await user.click(screen.getByRole('button', { name: /Gerar Proposta de Antecipação/i }));

    expect(exportToPDF).toHaveBeenCalledTimes(1);
    const [dados, , titulo] = exportToPDF.mock.calls[0];
    expect(dados).toHaveLength(1);
    expect(titulo).toContain('Banco Digital');
  });
});
