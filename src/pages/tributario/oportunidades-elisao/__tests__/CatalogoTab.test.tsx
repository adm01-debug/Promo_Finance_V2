/**
 * public.estrategias_elisao tem 17 estratégias em produção — base legal, fórmula
 * de cálculo, prazo, custo e impacto da Reforma — e nenhuma linha de `src/` ou de
 * Edge Function a lia. Esta aba passa a exibi-las e marca quais o motor de 13
 * detectores avalia sozinho; as demais só saem no papel se alguém olhar.
 *
 * Não confundir com `estrategias_elisao_catalogo` (8 linhas, outro conjunto de
 * códigos) — ver AnaliseTab.catalogo.test.tsx.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tabs } from '@/components/ui/tabs';
import type { ReactNode } from 'react';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));

import { CatalogoTab } from '../CatalogoTab';
import type { EstrategiaElisaoCatalogo } from '@/hooks/useCatalogoEstrategiasElisao';

const linha = (over: Partial<EstrategiaElisaoCatalogo>): EstrategiaElisaoCatalogo =>
  ({
    id: over.codigo ?? 'id',
    codigo: 'JCP',
    nome: 'Juros sobre Capital Próprio',
    categoria: 'SOCIETARIO',
    descricao: null,
    regimes_aplicaveis: ['REAL'],
    economia_estimada_percentual: 0.19,
    risco: 'BAIXO',
    base_legal: 'Lei 9.249/95 art. 9º',
    requisitos: {},
    ativo: true,
    created_at: '2026-07-28T00:00:00Z',
    updated_at: '2026-07-28T00:00:00Z',
    ...over,
  }) as EstrategiaElisaoCatalogo;

function montar(resposta: { data: unknown; error: unknown }) {
  const order = vi.fn().mockResolvedValue(resposta);
  const select = vi.fn(() => ({ order }));
  mockFrom.mockReturnValue({ select });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <Tabs defaultValue="catalogo">{children}</Tabs>
    </QueryClientProvider>
  );
  render(<CatalogoTab />, { wrapper });
  return { order, select };
}

describe('CatalogoTab — catálogo de estratégias de elisão', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('lê public.estrategias_elisao ordenado por código', async () => {
    const { order } = montar({ data: [linha({ codigo: 'JCP' })], error: null });
    await waitFor(() =>
      expect(screen.getByText('Juros sobre Capital Próprio')).toBeInTheDocument()
    );
    expect(mockFrom).toHaveBeenCalledWith('estrategias_elisao');
    expect(order).toHaveBeenCalledWith('codigo');
  });

  it('exibe base legal, fórmula, prazo e custo que não existem em nenhuma outra tela', async () => {
    montar({
      data: [
        linha({
          codigo: 'LEI_BEM',
          nome: 'Lei do Bem',
          base_legal: 'Lei 11.196/2005',
          requisitos: {
            formula: 'despesas_PD × 60% × 34%',
            prazo_meses: 3,
            custo_estimado: 8000,
            reforma: 'Sem impacto - lei mantida',
            criterios: { cnae_prefixos: ['62', '72'] },
          },
        }),
      ],
      error: null,
    });
    await waitFor(() => expect(screen.getByText('Lei do Bem')).toBeInTheDocument());
    expect(screen.getByText('Lei 11.196/2005')).toBeInTheDocument();
    expect(screen.getByText('despesas_PD × 60% × 34%')).toBeInTheDocument();
    expect(screen.getByText('3 meses')).toBeInTheDocument();
    expect(screen.getByText(/8\.000,00/)).toBeInTheDocument();
    expect(screen.getByText('Sem impacto - lei mantida')).toBeInTheDocument();
    expect(screen.getByText(/cnae prefixos: 62, 72/)).toBeInTheDocument();
  });

  it('separa o que o motor avalia do que exige análise manual', async () => {
    montar({
      data: [
        linha({ codigo: 'JCP', nome: 'JCP' }),
        linha({ codigo: 'TRANSACAO_TRIBUTARIA', nome: 'Transação Tributária' }),
      ],
      error: null,
    });
    await waitFor(() => expect(screen.getByText('Transação Tributária')).toBeInTheDocument());
    expect(screen.getByText('Avaliada automaticamente')).toBeInTheDocument();
    expect(screen.getByText('Análise manual')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Só as que exigem análise manual'));
    await waitFor(() => expect(screen.queryByText('Avaliada automaticamente')).toBeNull());
    expect(screen.getByText('Transação Tributária')).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
  });

  it('filtra por base legal', async () => {
    montar({
      data: [
        linha({ codigo: 'JCP', nome: 'JCP', base_legal: 'Lei 9.249/95' }),
        linha({ codigo: 'REINTEGRA', nome: 'Reintegra', base_legal: 'Lei 13.043/2014' }),
      ],
      error: null,
    });
    await waitFor(() => expect(screen.getByText('Reintegra')).toBeInTheDocument());
    await userEvent.type(screen.getByLabelText('Filtrar estratégias do catálogo'), '13.043');
    await waitFor(() => expect(screen.queryByText('JCP')).toBeNull());
    expect(screen.getByText('Reintegra')).toBeInTheDocument();
  });

  it('mostra a mensagem real do erro quando a rejeição não é um Error', async () => {
    montar({ data: null, error: { message: 'permission denied for table estrategias_elisao' } });
    await waitFor(() =>
      expect(screen.getByText('permission denied for table estrategias_elisao')).toBeInTheDocument()
    );
  });

  it('catálogo vazio não finge conteúdo', async () => {
    montar({ data: [], error: null });
    await waitFor(() =>
      expect(screen.getByText('Nenhuma estratégia cadastrada no catálogo.')).toBeInTheDocument()
    );
  });
});
