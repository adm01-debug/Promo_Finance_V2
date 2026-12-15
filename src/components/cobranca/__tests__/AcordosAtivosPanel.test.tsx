import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { AcordoParcelamento } from '@/hooks/useAcordosParcelamento.types';

// Etapa 177: `AcordoParcelamento[]` (e não `Record<string, unknown>[]`) para o
// mock refletir o contrato real do hook — o type-check dos testes apontava o
// descompasso com TS2322 em cada fixture.
const { estado } = vi.hoisted(() => ({
  estado: { acordos: [] as AcordoParcelamento[], isLoading: false },
}));

vi.mock('@/hooks/useAcordosParcelamento', () => ({
  useAcordosParcelamento: () => ({
    acordos: estado.acordos,
    isLoading: estado.isLoading,
    buscarParcelas: vi.fn(),
    registrarPagamento: vi.fn(),
    cancelarAcordo: vi.fn(),
  }),
}));

vi.mock('../ParcelasAcordoDialog', () => ({
  ParcelasAcordoDialog: ({ acordo, open }: { acordo: unknown; open: boolean }) => (
    <div data-testid="dialogo">{open && acordo ? 'aberto' : 'fechado'}</div>
  ),
}));

import { AcordosAtivosPanel } from '../AcordosAtivosPanel';

const acordo = (over: Partial<AcordoParcelamento> = {}): AcordoParcelamento =>
  ({
    id: 'ac-1',
    numero_acordo: 'AC-2026-001',
    cliente_nome: 'Cliente Alfa',
    status: 'ativo',
    numero_parcelas: 3,
    valor_total_acordo: 1500,
    data_primeiro_vencimento: '2026-12-10',
    ...over,
  }) as unknown as AcordoParcelamento;

describe('AcordosAtivosPanel', () => {
  it('mostra o spinner enquanto carrega', () => {
    estado.acordos = [];
    estado.isLoading = true;
    render(<AcordosAtivosPanel />);
    expect(screen.queryByText('Nenhum acordo registrado ainda.')).toBeNull();
  });

  it('mostra o vazio quando não há acordo cadastrado', () => {
    estado.acordos = [];
    estado.isLoading = false;
    render(<AcordosAtivosPanel />);
    expect(screen.getByText('Nenhum acordo registrado ainda.')).toBeTruthy();
  });

  it('lista o acordo com cliente, número e status traduzido', () => {
    estado.acordos = [
      acordo(),
      acordo({ id: 'ac-2', numero_acordo: 'AC-2026-002', status: 'quitado' }),
    ];
    estado.isLoading = false;
    render(<AcordosAtivosPanel />);
    expect(screen.getByText(/Cliente Alfa · AC-2026-001/)).toBeTruthy();
    expect(screen.getByText('Ativo')).toBeTruthy();
    expect(screen.getByText('Quitado')).toBeTruthy();
    expect(screen.getAllByText('Ver parcelas')).toHaveLength(2);
  });

  it('filtra por nome do cliente e por número do acordo', () => {
    estado.acordos = [
      acordo(),
      acordo({ id: 'ac-2', numero_acordo: 'AC-2026-009', cliente_nome: 'Beta Ltda' }),
    ];
    estado.isLoading = false;
    render(<AcordosAtivosPanel />);
    const campo = screen.getByPlaceholderText('Buscar por cliente ou número do acordo');

    fireEvent.change(campo, { target: { value: 'beta' } });
    expect(screen.queryByText(/Cliente Alfa/)).toBeNull();
    expect(screen.getByText(/Beta Ltda/)).toBeTruthy();

    fireEvent.change(campo, { target: { value: 'AC-2026-001' } });
    expect(screen.getByText(/Cliente Alfa/)).toBeTruthy();
    expect(screen.queryByText(/Beta Ltda/)).toBeNull();
  });

  it('avisa que a busca não achou nada, sem confundir com lista vazia', () => {
    estado.acordos = [acordo()];
    estado.isLoading = false;
    render(<AcordosAtivosPanel />);
    fireEvent.change(screen.getByPlaceholderText('Buscar por cliente ou número do acordo'), {
      target: { value: 'inexistente' },
    });
    expect(screen.getByText('Nenhum acordo encontrado para a busca.')).toBeTruthy();
  });

  it('abre o diálogo de parcelas do acordo clicado', () => {
    estado.acordos = [acordo()];
    estado.isLoading = false;
    render(<AcordosAtivosPanel />);
    expect(screen.getByTestId('dialogo').textContent).toBe('fechado');
    fireEvent.click(screen.getByText('Ver parcelas'));
    expect(screen.getByTestId('dialogo').textContent).toBe('aberto');
  });
});
