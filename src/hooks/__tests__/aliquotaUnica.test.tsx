/**
 * Split, retenção e crédito leem a alíquota do cronograma oficial (E023). Antes
 * cada um tinha a sua: a retenção aplicava 8,8% e 17,8% em qualquer ano, e o
 * split de 2028 caía na alíquota de 2033.
 */
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { obterLinhaCronograma } from '@/lib/reforma-tributaria/cronograma-oficial';

const m = vi.hoisted(() => ({ gravado: [] as unknown[], nota: {} as Record<string, unknown> }));

vi.mock('@/integrations/supabase/client', () => {
  const tabela = (nome: string) => {
    const chain: Record<string, unknown> = {};
    for (const metodo of ['select', 'eq', 'in', 'order', 'gte', 'lte', 'is', 'single']) {
      chain[metodo] = () => chain;
    }
    chain.insert = (linhas: unknown) => {
      m.gravado.push(linhas);
      return chain;
    };
    chain.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: nome === 'notas_fiscais' ? m.nota : [], error: null }).then(ok);
    return chain;
  };
  return { supabase: { from: tabela } };
});

import { useCreditosTributarios } from '../useCreditosTributarios';
import { aliquotaRetencao } from '../useRetencoesFonte';
import { useSplitPayment } from '../useSplitPayment';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const oficial = (ano: number) => {
  const l = obterLinhaCronograma(ano);
  return { cbs: l.cbs / 100, ibs: (l.ibsUf + l.ibsMun) / 100 };
};

describe('alíquota de CBS/IBS vem de uma fonte só', () => {
  beforeEach(() => {
    m.gravado.length = 0;
  });

  it.each([2026, 2027, 2028, 2033])('retenção de %i', (ano) => {
    expect(aliquotaRetencao('cbs', `${ano}-01-01`)).toBeCloseTo(oficial(ano).cbs, 10);
    expect(aliquotaRetencao('ibs', `${ano}-12-31`)).toBeCloseTo(oficial(ano).ibs, 10);
  });

  it('retenção: tributos antigos não mudam, e data vazia usa o ano corrente', () => {
    expect(aliquotaRetencao('irrf', '2027-01-01')).toBe(0.015);
    expect(aliquotaRetencao('cbs', '')).toBeCloseTo(oficial(new Date().getFullYear()).cbs, 10);
  });

  it.each([2027, 2028])('split de %i', (ano) => {
    const { result } = renderHook(() => useSplitPayment(), { wrapper });
    expect(result.current.calcularSplit(1000, ano).cbsRetido).toBeCloseTo(
      1000 * oficial(ano).cbs,
      6
    );
  });

  it('crédito gerado da nota de 2027', async () => {
    m.nota = { id: 'n1', data_emissao: '2027-01-15', valor_produtos: 1000 };
    const { result } = renderHook(() => useCreditosTributarios('emp-1'), { wrapper });
    await act(async () => {
      await result.current.gerarCreditosNFe.mutateAsync({ notaFiscalId: 'n1', empresaId: 'emp-1' });
    });
    const linhas = m.gravado.flat() as Array<{ tipo_tributo: string; aliquota: number }>;
    expect(linhas.find((l) => l.tipo_tributo === 'CBS')?.aliquota).toBeCloseTo(
      oficial(2027).cbs,
      10
    );
    expect(linhas.find((l) => l.tipo_tributo === 'IBS')?.aliquota).toBeCloseTo(
      oficial(2027).ibs,
      10
    );
  });
});
