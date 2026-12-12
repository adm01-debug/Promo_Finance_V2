import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { gerarCalendario, buscarObrigacao } from '@/lib/tributario/obrigacoes';
import { ObrigacoesAcessorias } from '../ObrigacoesAcessorias';

const HOJE = '2026-06-15';

const { mutate, toastSuccess, toastError, urlFns } = vi.hoisted(() => ({
  mutate: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  urlFns: { createObjectURL: vi.fn(() => 'blob:csv'), revokeObjectURL: vi.fn() },
}));

vi.mock('@/lib/formatters', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  todayISOLocal: () => HOJE,
}));

vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: 'empresa-1' }),
}));

vi.mock('@/hooks/useEntregasObrigacoes', () => ({
  useEntregasObrigacoes: () => ({ data: [] }),
  useRegistrarEntregaObrigacao: () => ({ mutate, isPending: false }),
}));

vi.mock('sonner', () => ({
  toast: { success: toastSuccess, error: toastError },
}));

/**
 * Calendário esperado pela tela: motor canônico materializado para a
 * competência aberta por padrão (mês da data-base), sem entregas.
 */
const esperado = () =>
  gerarCalendario({
    competencias: [HOJE.slice(0, 7)],
    regime: 'todos',
    hoje: HOJE,
  }).sort((a, b) => a.prazo.localeCompare(b.prazo));

describe('ObrigacoesAcessorias (dashboard da reforma tributária)', () => {
  beforeEach(() => {
    mutate.mockReset();
    toastSuccess.mockReset();
    toastError.mockReset();
  });

  it('lista as obrigações do catálogo canônico, não o catálogo local antigo', () => {
    render(<ObrigacoesAcessorias />);
    const primeiro = esperado()[0];
    expect(screen.getByText(primeiro.nome)).toBeInTheDocument();
    expect(screen.getByText(`(${primeiro.baseLegal})`)).toBeInTheDocument();
  });

  it('registra a entrega no banco ao clicar no botão de envio', () => {
    render(<ObrigacoesAcessorias />);
    const primeiro = esperado()[0];

    fireEvent.click(screen.getAllByTitle('Registrar entrega')[0]);

    expect(mutate).toHaveBeenCalledTimes(1);
    const [payload] = mutate.mock.calls[0];
    expect(payload).toMatchObject({
      obrigacaoId: primeiro.obrigacaoId,
      competencia: primeiro.competencia,
      prazo: primeiro.prazo,
      status: 'entregue',
      dataEntrega: HOJE,
    });
    expect(buscarObrigacao(payload.obrigacaoId)).toBeDefined();
  });

  it('exporta o calendário do período em CSV pelo botão de download', () => {
    Object.assign(URL, urlFns);
    urlFns.createObjectURL.mockClear();
    urlFns.revokeObjectURL.mockClear();

    render(<ObrigacoesAcessorias />);
    fireEvent.click(screen.getAllByTitle(/Exportar o calendário/)[0]);

    expect(urlFns.createObjectURL).toHaveBeenCalledTimes(1);
    expect(urlFns.revokeObjectURL).toHaveBeenCalledWith('blob:csv');
  });
});
