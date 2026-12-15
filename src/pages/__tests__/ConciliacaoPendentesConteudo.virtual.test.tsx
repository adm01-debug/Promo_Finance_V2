/**
 * E-070 - Conciliação pendentes com até 500 transações: acima de 50 só os
 * cartões visíveis entram no DOM, e o deep-link `?txId=` rola até o cartão
 * para que o useHighlightFromUrl o encontre.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ComponentProps } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ConciliacaoPendentesConteudo } from '../ConciliacaoPendentesConteudo';

type Props = ComponentProps<typeof ConciliacaoPendentesConteudo>;

function transacoes(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    descricao: `Transação ${i}`,
    data: '2026-11-01',
    valor: 100 + i,
    tipo: i % 2 === 0 ? 'credito' : 'debito',
    conciliada: false,
  })) as unknown as Props['sortedTransacoes'];
}

function renderEm(lista: Props['sortedTransacoes'], url = '/conciliacao') {
  const noop = () => {};
  return render(
    <MemoryRouter initialEntries={[url]}>
      <TooltipProvider>
        <ConciliacaoPendentesConteudo
          sortedTransacoes={lista}
          selectedIds={new Set()}
          toggleSelect={noop}
          showCol={() => true}
          handleConciliar={noop}
          setSelectedTransacaoManual={noop}
          setShowManualDialog={noop}
          setSelectedTransacaoSplit={noop}
          setShowSplitDialog={noop}
          handleIgnorar={noop}
          handleDesfazerConciliacao={async () => {}}
        />
      </TooltipProvider>
    </MemoryRouter>
  );
}

// jsdom não faz layout: o contêiner de scroll passa a medir 600px.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(500 * 88);
  // jsdom não rola: scrollTo grava scrollTop e dispara o evento de scroll.
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    writable: true,
    value: function (this: HTMLElement, opts?: ScrollToOptions) {
      if (opts?.top !== undefined) this.scrollTop = opts.top;
      this.dispatchEvent(new Event('scroll'));
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as Partial<HTMLElement>).scrollTo;
});

describe('ConciliacaoPendentesConteudo (E-070)', () => {
  it('poucas transações: todos os cartões, com data-highlight-id', () => {
    const { container } = renderEm(transacoes(5));
    expect(screen.getByText('Transação 4')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-highlight-id]')).toHaveLength(5);
  });

  it('500 transações: só a janela visível no DOM', async () => {
    const { container } = renderEm(transacoes(500));
    expect(await screen.findByText('Transação 0')).toBeInTheDocument();
    const cartoes = container.querySelectorAll('[data-highlight-id]').length;
    expect(cartoes).toBeGreaterThan(0);
    expect(cartoes).toBeLessThan(50);
    expect(screen.queryByText('Transação 400')).toBeNull();
  });

  it('deep-link ?txId= monta o cartão alvo fora da janela inicial', async () => {
    const lista = transacoes(500);
    const alvo = (lista[400] as { id: string }).id;
    const { container } = renderEm(lista, `/conciliacao?txId=${alvo}`);
    expect(await screen.findByText('Transação 400')).toBeInTheDocument();
    expect(container.querySelector(`[data-highlight-id="${alvo}"]`)).not.toBeNull();
  });
});
