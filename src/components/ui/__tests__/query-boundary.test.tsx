/**
 * E-118 - QueryBoundary / QueryErrorState: erro de consulta mostra ErrorState
 * com "Tentar novamente" (nunca o conteúdo vazio), carregando mostra skeleton.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { QueryBoundary, QueryErrorState } from '@/components/ui/query-boundary';

describe('QueryBoundary (E-118)', () => {
  it('erro tem prioridade: mostra a mensagem e não renderiza os filhos', () => {
    render(
      <QueryBoundary
        queries={{ isLoading: true, isError: true, error: new Error('timeout'), refetch: vi.fn() }}
      >
        <p>Nenhum alerta</p>
      </QueryBoundary>
    );
    expect(screen.queryByText('Nenhum alerta')).not.toBeInTheDocument();
    expect(screen.getByText('Não foi possível carregar os dados')).toBeInTheDocument();
    expect(screen.getByText(/timeout/)).toBeInTheDocument();
  });

  it('"Tentar novamente" refaz só as consultas que falharam', () => {
    const ok = vi.fn();
    const falhou = vi.fn();
    render(
      <QueryBoundary
        queries={[
          { isError: false, refetch: ok },
          { isError: true, error: { message: 'permission denied' }, refetch: falhou },
        ]}
      >
        <p>conteúdo</p>
      </QueryBoundary>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(falhou).toHaveBeenCalledTimes(1);
    expect(ok).not.toHaveBeenCalled();
  });

  it('carregando mostra skeleton; renderWhileLoading mantém os filhos', () => {
    const { rerender, container } = render(
      <QueryBoundary queries={{ isLoading: true }}>
        <p>conteúdo</p>
      </QueryBoundary>
    );
    expect(screen.queryByText('conteúdo')).not.toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();

    rerender(
      <QueryBoundary queries={{ isLoading: true }} renderWhileLoading>
        <p>conteúdo</p>
      </QueryBoundary>
    );
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
  });

  it('sucesso renderiza os filhos', () => {
    render(
      <QueryBoundary queries={[{ isLoading: false, isError: false }]}>
        <p>conteúdo</p>
      </QueryBoundary>
    );
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
  });

  it('QueryErrorState deduz o erro de `error` quando o hook não expõe isError', () => {
    const { container, rerender } = render(<QueryErrorState queries={{ error: null }} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<QueryErrorState queries={{ error: new Error('x') }} title="Falhou boletos" />);
    expect(screen.getByText('Falhou boletos')).toBeInTheDocument();
  });
});
