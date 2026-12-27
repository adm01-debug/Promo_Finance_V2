import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';

const { mockScope } = vi.hoisted(() => ({ mockScope: vi.fn() }));
vi.mock('@/contexts/useEmpresaScope', () => ({ useEmpresaScope: () => mockScope() }));

import { usePerguntarEmpresa } from '../usePerguntarEmpresa';

const empresa = (id: string, nome: string, ativo = true) => ({
  empresa_id: id,
  empresa: { id, razao_social: nome, nome_fantasia: null, cnpj: `cnpj-${id}`, ativo },
});

function Tela() {
  const { perguntarEmpresa, empresaDialog } = usePerguntarEmpresa();
  const [resposta, setResposta] = useState('—');
  return (
    <>
      <button onClick={async () => setResposta((await perguntarEmpresa('Conta X')) ?? 'nenhuma')}>
        criar
      </button>
      <p data-testid="resposta">{resposta}</p>
      {empresaDialog}
    </>
  );
}

describe('usePerguntarEmpresa', () => {
  beforeEach(() => vi.clearAllMocks());

  it('com mais de uma empresa, pergunta e usa a escolhida', async () => {
    mockScope.mockReturnValue({
      availableEmpresas: [empresa('e1', 'Matriz'), empresa('e2', 'Brasil Marcas')],
    });
    render(<Tela />);
    await userEvent.click(screen.getByText('criar'));

    expect(await screen.findByText('Em qual empresa?')).toBeInTheDocument();
    expect(screen.getByTestId('resposta')).toHaveTextContent('—');
    await userEvent.click(screen.getByRole('button', { name: /Brasil Marcas/ }));
    await waitFor(() => expect(screen.getByTestId('resposta')).toHaveTextContent('e2'));
  });

  it('fechar sem escolher não escolhe por ninguém', async () => {
    mockScope.mockReturnValue({ availableEmpresas: [empresa('e1', 'A'), empresa('e2', 'B')] });
    render(<Tela />);
    await userEvent.click(screen.getByText('criar'));
    await screen.findByText('Em qual empresa?');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByTestId('resposta')).toHaveTextContent('nenhuma'));
  });

  it('com uma só, não pergunta', async () => {
    mockScope.mockReturnValue({ availableEmpresas: [empresa('e1', 'Matriz')] });
    render(<Tela />);
    await userEvent.click(screen.getByText('criar'));
    await waitFor(() => expect(screen.getByTestId('resposta')).toHaveTextContent('e1'));
    expect(screen.queryByText('Em qual empresa?')).not.toBeInTheDocument();
  });

  it('empresa desativada não aparece na lista', async () => {
    mockScope.mockReturnValue({
      availableEmpresas: [empresa('e1', 'A'), empresa('e2', 'B'), empresa('e3', 'Fechada', false)],
    });
    render(<Tela />);
    await userEvent.click(screen.getByText('criar'));
    await screen.findByText('Em qual empresa?');
    expect(screen.queryByText('Fechada')).not.toBeInTheDocument();
  });
});
