import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const { useTrilha } = vi.hoisted(() => ({ useTrilha: vi.fn() }));
vi.mock('@/hooks/useTrilhaDecisoesRegime', () => ({ useTrilhaDecisoesRegime: useTrilha }));

import { DecisoesRegimeTrilha } from '../DecisoesRegimeTrilha';

const linha = {
  id: 'r1',
  created_at: '2026-03-10T12:00:00Z',
  user_id: 'u1',
  empresa_id: 'e1',
  ano: 2026,
  mes: 3,
  action: 'simulated',
  parameters: { receita: 1000 },
  prompt: 'AI justification prompt',
  response: 'Simples Nacional é mais vantajoso.',
  is_ai_justified: true,
  empresa: { razao_social: 'Promo Ltda', nome_fantasia: 'Promo Brindes' },
};

const base = {
  data: undefined,
  isLoading: false,
  isError: false,
  error: null,
  isPlaceholderData: false,
  refetch: vi.fn(),
};

describe('DecisoesRegimeTrilha', () => {
  beforeEach(() => useTrilha.mockReset());

  it('mostra carregando', () => {
    useTrilha.mockReturnValue({ ...base, isLoading: true });
    render(<DecisoesRegimeTrilha />);
    expect(screen.getByRole('status').textContent).toContain('Carregando');
  });

  it('mostra erro com opção de tentar novamente', () => {
    const refetch = vi.fn();
    useTrilha.mockReturnValue({ ...base, isError: true, error: { message: 'boom' }, refetch });
    render(<DecisoesRegimeTrilha />);
    expect(screen.getByRole('alert').textContent).toContain('boom');
    fireEvent.click(screen.getByText('Tentar novamente'));
    expect(refetch).toHaveBeenCalled();
  });

  it('mostra estado vazio', () => {
    useTrilha.mockReturnValue({ ...base, data: { rows: [], total: 0 } });
    render(<DecisoesRegimeTrilha />);
    expect(screen.getByText('Nenhuma decisão de regime registrada.')).toBeTruthy();
  });

  it('lista linha com competência, ação e IA; expande parâmetros/prompt/resposta', () => {
    useTrilha.mockReturnValue({ ...base, data: { rows: [linha], total: 1 } });
    render(<DecisoesRegimeTrilha />);
    expect(screen.getByText('Promo Brindes')).toBeTruthy();
    expect(screen.getByText('03/2026')).toBeTruthy();
    expect(screen.getByText('Simulação')).toBeTruthy();
    expect(screen.getByText('Sim')).toBeTruthy();
    expect(screen.queryByText('AI justification prompt')).toBeNull();

    fireEvent.click(screen.getByLabelText('Expandir detalhes'));
    expect(screen.getByText('AI justification prompt')).toBeTruthy();
    expect(screen.getByText('Simples Nacional é mais vantajoso.')).toBeTruthy();
    expect(screen.getByText(/"receita": 1000/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Recolher detalhes'));
    expect(screen.queryByText('AI justification prompt')).toBeNull();
  });

  it('alterna a ordenação por data', () => {
    useTrilha.mockReturnValue({ ...base, data: { rows: [linha], total: 1 } });
    render(<DecisoesRegimeTrilha />);
    expect(useTrilha).toHaveBeenLastCalledWith(expect.objectContaining({ ordem: 'desc' }));
    fireEvent.click(screen.getByLabelText(/Ordenar por data/));
    expect(useTrilha).toHaveBeenLastCalledWith(expect.objectContaining({ ordem: 'asc' }));
  });
});
