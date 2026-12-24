/**
 * E-069 - lista de Contas a Pagar: uma única <table> com <tbody> virtualizado,
 * linha em escopo de módulo e callbacks estáveis por id. Re-render da página
 * com callbacks novos não re-renderiza nem remonta as linhas memoizadas.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { memo, useEffect } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';

const mocks = vi.hoisted(() => ({
  renders: new Map<string, number>(),
  montagens: 0,
  handlers: new Map<string, { onEdit: () => void; onToggleSelect: () => void }>(),
  // janela visível simulada: jsdom não faz layout, então o virtualizador real
  // nunca mede o contêiner. null = usa o hook real.
  janela: null as null | { inicio: number; fim: number },
}));

vi.mock('@/hooks/useVirtualRows', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/hooks/useVirtualRows')>();
  return {
    useVirtualRows: (opts: { count: number; estimateSize?: number }) => {
      const r = real.useVirtualRows(opts);
      const janela = mocks.janela;
      if (!janela || !r.enabled) return r;
      const tam = opts.estimateSize ?? 56;
      const itens = Array.from({ length: janela.fim - janela.inicio }, (_, k) => {
        const index = janela.inicio + k;
        return { index, start: index * tam, end: (index + 1) * tam };
      });
      return {
        ...r,
        virtualizer: {
          getVirtualItems: () => itens,
          getTotalSize: () => opts.count * tam,
        } as unknown as typeof r.virtualizer,
      };
    },
  };
});

vi.mock('@/components/contas-pagar/ContasPagarTableRow', () => {
  const LinhaFalsa = memo(
    (props: {
      conta: { id: string; descricao: string };
      onEdit: () => void;
      onToggleSelect: () => void;
    }) => {
      mocks.renders.set(props.conta.id, (mocks.renders.get(props.conta.id) ?? 0) + 1);
      mocks.handlers.set(props.conta.id, {
        onEdit: props.onEdit,
        onToggleSelect: props.onToggleSelect,
      });
      useEffect(() => {
        mocks.montagens += 1;
      }, []);
      return (
        <tr data-testid="linha">
          <td>
            <button onClick={props.onEdit}>editar {props.conta.descricao}</button>
          </td>
        </tr>
      );
    }
  );
  return { ContasPagarTableRow: LinhaFalsa };
});

import { ContasPagarList } from './List';

type Props = ComponentProps<typeof ContasPagarList>;

function contas(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    descricao: `Conta ${i}`,
  })) as unknown as Props['contas'];
}

const HISTORICO = new Map();
const PROFILES = new Map();

function props(lista: Props['contas'], over: Partial<Props> = {}): Props {
  return {
    contas: lista,
    isLoading: false,
    isAllSelected: false,
    selectAll: () => {},
    isSelected: () => false,
    toggleSelect: () => {},
    onEdit: () => {},
    onDelete: () => {},
    onRegistrarPagamento: () => {},
    onSolicitarAprovacao: () => {},
    onPagarViaPix: () => {},
    getApprovalStatus: () => ({
      estaAprovado: false,
      temSolicitacaoPendente: false,
      foiRejeitado: false,
      aguardandoSolicitacao: false,
    }),
    historicoAprovacaoPorConta: HISTORICO,
    profilesMap: PROFILES,
    valorMinimoAprovacao: 0,
    ...over,
  };
}

beforeEach(() => {
  mocks.renders.clear();
  mocks.handlers.clear();
  mocks.montagens = 0;
});

describe('ContasPagarList (E-069)', () => {
  it('renderiza uma única <table> com cabeçalho e linhas no mesmo tbody', () => {
    const { container } = render(<ContasPagarList {...props(contas(10))} />);
    expect(container.querySelectorAll('table')).toHaveLength(1);
    expect(container.querySelectorAll('tbody [data-testid="linha"]')).toHaveLength(10);
  });

  it('acima do limiar só a janela visível entra no tbody, com espaçadores', () => {
    mocks.janela = { inicio: 100, fim: 110 };
    try {
      const { container } = render(<ContasPagarList {...props(contas(500))} />);
      expect(container.querySelectorAll('table')).toHaveLength(1);
      const linhas = screen.getAllByTestId('linha');
      expect(linhas).toHaveLength(10);
      expect(screen.getByText('editar Conta 100')).toBeInTheDocument();
      const espacadores = container.querySelectorAll<HTMLElement>('tbody tr[aria-hidden]');
      expect(espacadores).toHaveLength(2);
      expect(espacadores[0].style.height).toBe('10000px');
      expect(espacadores[1].style.height).toBe(`${(500 - 110) * 100}px`);
    } finally {
      mocks.janela = null;
    }
  });

  it('re-render com callbacks novos não re-renderiza nem remonta as linhas', () => {
    const lista = contas(10);
    const { rerender } = render(<ContasPagarList {...props(lista)} />);
    const handlersAntes = mocks.handlers.get('c3');
    const montagensAntes = mocks.montagens;

    rerender(
      <ContasPagarList
        {...props(lista, {
          onEdit: () => {},
          toggleSelect: () => {},
          onDelete: () => {},
          getApprovalStatus: () => ({
            estaAprovado: false,
            temSolicitacaoPendente: false,
            foiRejeitado: false,
            aguardandoSolicitacao: false,
          }),
        })}
      />
    );

    expect(mocks.renders.get('c3')).toBe(1);
    expect(mocks.montagens).toBe(montagensAntes);
    expect(mocks.handlers.get('c3')).toBe(handlersAntes);
  });

  it('handler estável chama o callback mais recente com a conta do id', () => {
    const lista = contas(5);
    const primeiro = vi.fn();
    const { rerender } = render(<ContasPagarList {...props(lista, { onEdit: primeiro })} />);
    const atual = vi.fn();
    const toggle = vi.fn();
    rerender(<ContasPagarList {...props(lista, { onEdit: atual, toggleSelect: toggle })} />);

    fireEvent.click(screen.getByText('editar Conta 2'));
    expect(primeiro).not.toHaveBeenCalled();
    expect(atual).toHaveBeenCalledWith(lista[2]);

    mocks.handlers.get('c4')!.onToggleSelect();
    expect(toggle).toHaveBeenCalledWith('c4');
  });
});
