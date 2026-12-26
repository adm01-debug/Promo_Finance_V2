import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnaliseCredito } from '@/hooks/useAnalisesCredito';

const mocks = vi.hoisted(() => ({ decidir: vi.fn(), analises: [] as unknown[] }));

vi.mock('@/hooks/useAnalisesCredito', async (original) => ({
  ...(await original<typeof import('@/hooks/useAnalisesCredito')>()),
  useAnalisesCredito: () => ({
    analises: mocks.analises,
    total: mocks.analises.length,
    desvioRelogioMs: 0,
    decidir: mocks.decidir,
    atualizarDados: vi.fn(),
    alterarModoFiscal: vi.fn(),
    reenviarCallback: vi.fn(),
  }),
}));

// Radix Select não abre em jsdom: um <select> nativo mantém o contrato value/onValueChange.
vi.mock('@/components/ui/select', () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select data-testid="seletor" value={value} onChange={(e) => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({
    id,
    checked,
    onCheckedChange,
  }: {
    id: string;
    checked: boolean;
    onCheckedChange: (v: boolean) => void;
  }) => (
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
    />
  ),
}));

import { AnaliseCreditoPanel } from '../AnaliseCreditoPanel';

const analise = (extra: Partial<AnaliseCredito> = {}): AnaliseCredito =>
  ({
    id: 'a1',
    referencia_externa: 'p1',
    pedido_numero: 'PED-1',
    valor_pedido: 1000,
    cliente_empresa: 'Cliente Teste',
    cnpj: '11222333000181',
    status: 'pendente',
    alertas: [],
    callback_status: 'pendente',
    cliente_novo: true,
    modo_fiscal_callback_status: 'nao_aplicavel',
    created_at: '2026-12-26T12:00:00Z',
    ...extra,
  }) as AnaliseCredito;

const confirmar = () => screen.getByRole('button', { name: 'Aprovar crédito' });

describe('AnaliseCreditoPanel — decisão do pedido', () => {
  beforeEach(() => mocks.decidir.mockClear());

  it('só aprova cliente novo com sinal, modo fiscal e alinhamento, sem sugerir valor', () => {
    mocks.analises = [analise()];
    render(<AnaliseCreditoPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Aprovar/ }));

    const sinal = screen.getByLabelText(/Sinal \(%\)/) as HTMLInputElement;
    expect(sinal.value).toBe('');
    expect((screen.getByTestId('seletor') as HTMLSelectElement).value).toBe('');
    expect(confirmar()).toBeDisabled();

    fireEvent.change(screen.getByTestId('seletor'), { target: { value: 'venda_na_saida' } });
    fireEvent.click(screen.getByLabelText(/Combinei o modo fiscal/));
    expect(confirmar()).toBeDisabled();
    fireEvent.change(sinal, { target: { value: '120' } });
    expect(confirmar()).toBeDisabled();
    fireEvent.change(sinal, { target: { value: '33,5' } });
    fireEvent.click(confirmar());

    expect(mocks.decidir).toHaveBeenCalledWith(
      expect.objectContaining({
        decisao: 'aprovado',
        sinalPercentual: 33.5,
        modoFiscal: 'venda_na_saida',
        modoFiscalAlinhado: true,
      }),
      expect.anything()
    );
  });

  it('margem abaixo de 2x mostra o motivo comercial e o Financeiro ainda recusa', () => {
    mocks.analises = [
      analise({
        margem_abaixo_de_2x: true,
        margem_multiplo_custo: 1.8,
        aprovacao_comercial: { motivo: 'cliente estratégico' },
      }),
    ];
    render(<AnaliseCreditoPanel />);
    expect(screen.getByText(/cliente estratégico/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reprovar/ }));
    const recusar = screen.getByRole('button', { name: 'Reprovar crédito' });
    fireEvent.change(screen.getByLabelText(/Parecer/), { target: { value: 'margem baixa' } });
    expect(recusar).toBeDisabled();
    fireEvent.change(screen.getByTestId('seletor'), { target: { value: 'margem' } });
    fireEvent.click(recusar);
    expect(mocks.decidir).toHaveBeenCalledWith(
      expect.objectContaining({
        decisao: 'reprovado',
        motivoRecusa: 'margem',
        parecer: 'margem baixa',
      }),
      expect.anything()
    );
  });
});
