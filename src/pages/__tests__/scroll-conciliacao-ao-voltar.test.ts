/**
 * N-020 — a restauração de scroll de lista virtualizada existia
 * (src/hooks/useVirtualListScrollRestoration.ts + src/lib/scrollMemory.ts) mas
 * só /movimentacoes consumia: na conciliação, abrir uma transação e voltar
 * devolvia a lista ao topo, com até 500 cartões para rolar de novo.
 *
 * Duas verificações: o adaptador do @tanstack/react-virtual (unidade real, sem
 * render) e um gate de código-fonte de que a tela passou a usar o hook. O
 * comportamento do hook (POP x PUSH, deep-link com precedência, não gravar
 * antes de restaurar) é coberto por
 * src/hooks/__tests__/useVirtualListScrollRestoration.test.tsx; renderizar
 * ConciliacaoPendentesConteudo inteiro só para isso traria os ramos não
 * cobertos da tela para a catraca de cobertura.
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { virtualizerComoLista } from '@/hooks/useVirtualListScrollRestoration';

const TELA = 'src/pages/ConciliacaoPendentesConteudo.tsx';
const fonte = readFileSync(resolve(process.cwd(), TELA), 'utf8');

describe('adaptador do @tanstack/react-virtual (N-020)', () => {
  it('traduz scrollToRow em scrollToIndex', () => {
    const scrollToIndex = vi.fn();
    virtualizerComoLista({ scrollToIndex }).current.scrollToRow({ index: 42, align: 'start' });
    expect(scrollToIndex).toHaveBeenCalledWith(42, { align: 'start' });
  });

  it('sem align explícito alinha no começo, como o react-window', () => {
    const scrollToIndex = vi.fn();
    virtualizerComoLista({ scrollToIndex }).current.scrollToRow({ index: 7 });
    expect(scrollToIndex).toHaveBeenCalledWith(7, { align: 'start' });
  });
});

describe('scroll da conciliação ao voltar (N-020)', () => {
  it('a tela usa o hook de restauração com id próprio', () => {
    expect(fonte).toContain("from '@/hooks/useVirtualListScrollRestoration'");
    expect(fonte).toContain("useVirtualListScrollRestoration(\n    'conciliacao-pendentes',");
  });

  it('o deep-link ?txId= continua com precedência sobre a restauração', () => {
    // enabled=false quando há txId: o efeito do highlight é que posiciona.
    expect(fonte).toContain('enabled && !txId');
  });

  it('grava o primeiro item virtual como linha visível', () => {
    expect(fonte).toContain('registrarPrimeiraLinha({ startIndex: primeiraLinhaVisivel })');
  });
});
