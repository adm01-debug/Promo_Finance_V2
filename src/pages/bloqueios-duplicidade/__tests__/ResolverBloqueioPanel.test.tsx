import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mutate = vi.fn();
let auth: { isFinanceiro: boolean } = { isFinanceiro: true };

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../useResolverBloqueio', () => ({
  useResolverBloqueio: () => ({ mutate, isPending: false }),
}));

import { ResolverBloqueioPanel } from '../ResolverBloqueioPanel';
import type { BloqueioRow } from '../types';

function bloqueio(overrides: Partial<BloqueioRow> = {}): BloqueioRow {
  return {
    id: 'b1',
    created_at: '2026-12-09T10:00:00Z',
    tabela: 'contas_pagar',
    motivo_bloqueio: 'Regra de duplicidade acionada',
    valor_bloqueado: 100,
    match_type: 'regra_duplicidade',
    campos_conflitantes: null,
    dados_tentativa: null,
    status: 'ativo',
    ...overrides,
  };
}

describe('ResolverBloqueioPanel', () => {
  beforeEach(() => {
    mutate.mockReset();
    auth = { isFinanceiro: true };
  });

  it('liberar exige justificativa e só chama a RPC com ela', async () => {
    render(<ResolverBloqueioPanel bloqueio={bloqueio()} onResolvido={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /Liberar lançamento/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Para liberar, explique o motivo');
    expect(mutate).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Observação'), 'NF reemitida pelo fornecedor');
    await userEvent.click(screen.getByRole('button', { name: /Liberar lançamento/ }));
    expect(mutate).toHaveBeenCalledWith(
      { id: 'b1', acao: 'liberar', observacao: 'NF reemitida pelo fornecedor' },
      expect.any(Object)
    );
  });

  it('confirmar duplicidade não exige observação', async () => {
    render(<ResolverBloqueioPanel bloqueio={bloqueio()} onResolvido={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Confirmar duplicidade/ }));
    expect(mutate).toHaveBeenCalledWith(
      { id: 'b1', acao: 'confirmar', observacao: null },
      expect.any(Object)
    );
  });

  it('bloqueio já revisado mostra o resultado e esconde as ações', () => {
    render(
      <ResolverBloqueioPanel
        bloqueio={bloqueio({
          status: 'liberado',
          resolvido_em: '2026-12-09T12:00:00Z',
          observacao_resolucao: 'Parcelas distintas',
        })}
        onResolvido={vi.fn()}
      />
    );
    expect(screen.getByText('Liberado')).toBeInTheDocument();
    expect(screen.getByText(/Observação: Parcelas distintas/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Liberar lançamento/ })).not.toBeInTheDocument();
  });

  it('quem não é admin/financeiro não vê as ações', () => {
    auth = { isFinanceiro: false };
    render(<ResolverBloqueioPanel bloqueio={bloqueio()} onResolvido={vi.fn()} />);
    expect(screen.getByText(/Somente administrador ou financeiro/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Confirmar duplicidade/ })).not.toBeInTheDocument();
  });

  it('bloqueio de duplicidade exata avisa que liberar não contorna', () => {
    render(
      <ResolverBloqueioPanel
        bloqueio={bloqueio({ match_type: 'documento_valor' })}
        onResolvido={vi.fn()}
      />
    );
    expect(screen.getByText(/não é contornado/)).toBeInTheDocument();
  });
});
