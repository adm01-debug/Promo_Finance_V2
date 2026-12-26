import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  registrar: vi.fn(),
  anular: vi.fn(),
  aprovar: vi.fn(),
  titulos: [] as unknown[],
  devolucoes: [] as unknown[],
}));

vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (v: string) => v }));
vi.mock('@/hooks/useAprovacoes', () => ({
  useCriarSolicitacaoAprovacao: () => ({ mutate: m.aprovar, isPending: false }),
}));
vi.mock('@/hooks/useDevolucoesSinal', () => ({
  useTitulosRecebidos: () => ({ data: m.titulos }),
  useDevolucoesSinal: () => ({ data: m.devolucoes, refetch: vi.fn() }),
  useRegistrarDevolucao: () => ({ mutate: m.registrar, isPending: false }),
  useAnularDevolucao: () => ({ mutate: m.anular, isPending: false }),
}));

import { DevolucoesSinalPanel } from '../DevolucoesSinalPanel';

const montar = () =>
  render(
    <MemoryRouter>
      <DevolucoesSinalPanel />
    </MemoryRouter>
  );

const devolucao = {
  id: 'd1',
  cliente_nome: 'Cliente Teste',
  pedido_numero: 'PED-1',
  valor: 500,
  motivo: 'cancelou',
  status: 'pendente',
  conta_pagar_id: 'c1',
  aprovacao: null,
  historico: [
    { id: 'h1', acao: 'registrada', detalhe: 'cancelou', criado_em: '2026-12-26T12:00:00Z' },
  ],
};

describe('DevolucoesSinalPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.titulos = [];
    m.devolucoes = [];
  });

  it('registra pedindo só motivo e data: não existe campo de valor', () => {
    m.titulos = [
      {
        id: 't1',
        pedido_numero: 'PED-1',
        cliente_nome: 'X',
        valor: 500,
        valor_recebido: 500,
        status: 'pago',
      },
    ];
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'Devolver tudo' }));
    expect(screen.queryByLabelText(/valor/i)).not.toBeInTheDocument();
    const confirmar = screen.getByRole('button', { name: 'Registrar devolução' });
    expect(confirmar).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: ' cancelou ' } });
    fireEvent.click(confirmar);
    expect(m.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ contaReceberId: 't1', motivo: 'cancelou' }),
      expect.anything()
    );
  });

  it('pendente mostra a trilha e pede aprovação da conta', () => {
    m.devolucoes = [devolucao];
    montar();
    expect(screen.getByText(/Registrada: cancelou/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pedir aprovação' }));
    expect(m.aprovar).toHaveBeenCalledWith(
      expect.objectContaining({ contaPagarId: 'c1' }),
      expect.anything()
    );
  });

  it('devolvida não oferece ação', () => {
    m.devolucoes = [{ ...devolucao, status: 'devolvida' }];
    montar();
    expect(screen.queryByRole('button', { name: /anular/i })).not.toBeInTheDocument();
  });

  it('vazio explica que não há registro', () => {
    montar();
    expect(screen.getByText('Nenhuma devolução de sinal registrada.')).toBeInTheDocument();
  });
});
