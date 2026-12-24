/**
 * Conciliação tributária — operações voltam a entrar na conta (FIS-25).
 *
 * A PR #1101 moveu o cruzamento operações × apuração × créditos para a função
 * pura `src/lib/conciliacao-tributaria.ts`; a PR #1206 reescreveu o hook para
 * comparar o IBS/CBS destacado na nota e, nessa reescrita, o import da função
 * sumiu — a lib e seus 5 testes ficaram órfãos e a tela perdeu a detecção por
 * operação e a conferência do IBS na apuração.
 *
 * Além de religar, o hook normaliza a competência: `operacoes_tributaveis.competencia`
 * é `date` e volta como `AAAA-MM-01`, enquanto a tela trabalha com `AAAA-MM`.
 * Sem o recorte, o filtro da função pura descartaria toda operação.
 */
import { describe, it, expect, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useConciliacaoTributaria } from '../useConciliacaoTributaria';

/** Operação de julho/2026 com R$ 500 destacados sobre base de R$ 10.000 (esperado: R$ 100). */
const OPERACAO = {
  id: 'op-1',
  competencia: '2026-07-01',
  base_calculo: 10000,
  cbs_valor: 500,
  ibs_valor: 0,
  documento_numero: '12345',
};

function montaCliente() {
  return (tabela: string) => {
    const linhas = tabela === 'operacoes_tributaveis' ? [OPERACAO] : [];
    const resposta = Promise.resolve({ data: linhas, error: null });
    return {
      select: () => ({
        // operações filtram antes de ordenar; as demais tabelas, depois.
        eq: () => ({ order: () => resposta, then: resposta.then.bind(resposta) }),
        order: () => ({ eq: () => resposta }),
      }),
    };
  };
}

function render() {
  mockFrom.mockImplementation(montaCliente());
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
  return renderHook(() => useConciliacaoTributaria('empresa-1'), { wrapper });
}

describe('useConciliacaoTributaria — cruzamento por operação (FIS-25)', () => {
  it('acusa a operação cuja CBS/IBS destacada não bate com a base, apesar da competência vir como data', async () => {
    const { result } = render();
    await waitFor(() => expect(result.current.operacoes).toHaveLength(1));

    await act(async () => {
      await result.current.executarConciliacao.mutateAsync({ ano: 2026, mes: 7 });
    });

    const porOperacao = result.current.divergencias.filter((d) =>
      d.id.startsWith('operacao-tributos-')
    );
    expect(porOperacao).toHaveLength(1);
    expect(porOperacao[0]).toMatchObject({
      id: 'operacao-tributos-op-1',
      documento: '12345',
      competencia: '2026-07',
      valorEsperado: 100,
      valorEncontrado: 500,
      gravidade: 'alta',
    });
  });
});
