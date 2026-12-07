import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const { estado } = vi.hoisted(() => ({
  estado: {
    value: {} as Record<string, unknown>,
  },
}));

vi.mock('@/hooks/useNfeEventos', () => ({
  STATUS_RETORNO_ACEITO: ['135', '136', '155'],
  useNfeEventos: () => estado.value,
}));

import { ManifestacoesHistorico } from '../ManifestacoesHistorico';

const base = {
  id: '1',
  chave_acesso: '35240112345678000190550010000012341234567890',
  tipo_evento: '210240',
  codigo_evento: '210240',
  sequencial: 1,
  data_evento: '2026-11-01T13:00:00Z',
  protocolo: '891260000000001',
  justificativa: 'Mercadoria não recebida pelo cliente',
  status_retorno: '135',
  motivo_retorno: 'Evento registrado e vinculado a NF-e',
  created_at: '2026-11-01T13:00:00Z',
  numero: '1234',
  serie: '1',
  razao_emitente: 'Fornecedor Alfa Ltda',
};

function definir(parcial: Record<string, unknown>) {
  estado.value = {
    data: [],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    isFetching: false,
    ...parcial,
  };
}

beforeEach(() => definir({}));

describe('ManifestacoesHistorico', () => {
  it('estado de carregamento', () => {
    definir({ data: undefined, isLoading: true });
    render(<ManifestacoesHistorico />);
    expect(screen.getByRole('status', { name: 'Carregando manifestações' })).toBeInTheDocument();
  });

  it('estado de erro com nova tentativa', () => {
    const refetch = vi.fn();
    definir({ data: undefined, isError: true, error: new Error('falhou'), refetch });
    render(<ManifestacoesHistorico />);
    expect(screen.getByRole('alert')).toHaveTextContent('falhou');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('estado vazio', () => {
    render(<ManifestacoesHistorico />);
    expect(screen.getByText('Nenhuma manifestação registrada')).toBeInTheDocument();
  });

  it('lista evento com rótulo, protocolo, motivo, justificativa e data PT-BR', () => {
    definir({ data: [base] });
    render(<ManifestacoesHistorico />);
    expect(screen.getByText('Operação Não Realizada')).toBeInTheDocument();
    expect(screen.getByText('135').className).toMatch(/text-ok/);
    expect(screen.getByText(/NF-e #1234/)).toBeInTheDocument();
    expect(screen.getByText('Fornecedor Alfa Ltda')).toBeInTheDocument();
    expect(screen.getByText('Evento registrado e vinculado a NF-e')).toBeInTheDocument();
    expect(screen.getByText('Mercadoria não recebida pelo cliente')).toBeInTheDocument();
    expect(screen.getByText('Protocolo: 891260000000001')).toBeInTheDocument();
    expect(screen.getByText(/\d{2}\/\d{2}\/2026/)).toBeInTheDocument();
  });

  it('busca por texto filtra a lista', () => {
    definir({
      data: [base, { ...base, id: '2', numero: '999', razao_emitente: 'Beta SA', protocolo: null }],
    });
    render(<ManifestacoesHistorico />);
    expect(screen.getByText('2 manifestação(ões) encontrada(s)')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar manifestações'), { target: { value: 'beta' } });
    expect(screen.getByText('1 manifestação(ões) encontrada(s)')).toBeInTheDocument();
    expect(screen.queryByText('Fornecedor Alfa Ltda')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar manifestações'), { target: { value: 'zzz' } });
    expect(screen.getByText('Nenhuma manifestação encontrada')).toBeInTheDocument();
  });

  it('retorno fora de 135/136/155 não aparece como aceito', () => {
    definir({
      data: [{ ...base, status_retorno: '573', motivo_retorno: 'Duplicidade de evento' }],
    });
    render(<ManifestacoesHistorico />);
    expect(screen.getByText('573').className).toMatch(/text-bad/);
    expect(screen.getByText('Duplicidade de evento')).toBeInTheDocument();
  });
});
