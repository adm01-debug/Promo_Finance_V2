import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tabs } from '@/components/ui/tabs';
import { SimuladorTab } from '../SimuladorTab';
import { TributosDetalhadosCenario } from '../TributosDetalhadosCenario';
import type { SimulacaoElisao } from '../ElisaoFiscalTab.types';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));

type Resposta = { data: unknown; error: { message: string } | null };
let resposta: Resposta | 'pendente';
const filtros: Array<[string, unknown]> = [];

function consulta() {
  const api = {
    select: () => api,
    eq: (col: string, val: unknown) => {
      filtros.push([col, val]);
      return api;
    },
    then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      (resposta === 'pendente' ? new Promise(() => {}) : Promise.resolve(resposta)).then(ok, ko),
  };
  return api;
}

const linha = (
  id: string,
  tributo: string,
  mem: Record<string, unknown>,
  extra: Record<string, unknown> = {}
) => ({
  id,
  tributo,
  regime: 'SIMPLES',
  base_calculo: 1_000_000,
  aliquota: 0.0165,
  valor_apurado: 12_345.67,
  creditos: 500,
  base_legal: 'Lei 10.637/2002 (PIS não-cumulativo)',
  memoria_calculo: mem,
  ...extra,
});

function renderComClient(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  mockFrom.mockReset();
  mockFrom.mockImplementation(() => consulta());
  filtros.length = 0;
  resposta = { data: [], error: null };
});

describe('TributosDetalhadosCenario', () => {
  it('mostra carregando enquanto a consulta nao responde', () => {
    resposta = 'pendente';
    renderComClient(<TributosDetalhadosCenario simulacaoId="sim-1" empresaId="emp-1" />);
    expect(screen.getByText(/Carregando tributos do cenário/)).toBeInTheDocument();
  });

  it('mostra o aviso de cenario sem detalhamento quando nao ha linhas', async () => {
    renderComClient(<TributosDetalhadosCenario simulacaoId="sim-1" empresaId="emp-1" />);
    expect(await screen.findByText('Cenário sem detalhamento por tributo.')).toBeInTheDocument();
  });

  it('mostra o erro da consulta', async () => {
    resposta = { data: null, error: { message: 'permission denied' } };
    renderComClient(<TributosDetalhadosCenario simulacaoId="sim-1" empresaId="emp-1" />);
    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent(/permission denied/);
  });

  it('lista os tributos por lado com moeda e percentual em pt-BR', async () => {
    resposta = {
      data: [
        linha('1', 'PIS', { sistema: 'atual', ordem: 1 }),
        linha(
          '2',
          'CBS',
          { sistema: 'reforma', ordem: 1, compoe_carga: false },
          { aliquota: 0.009, valor_apurado: 9_000 }
        ),
      ],
      error: null,
    };
    renderComClient(<TributosDetalhadosCenario simulacaoId="sim-1" empresaId="emp-1" />);
    expect(await screen.findByText('Regime atual')).toBeInTheDocument();
    expect(screen.getByText('Cenário CBS/IBS')).toBeInTheDocument();
    expect(screen.getByText('PIS')).toBeInTheDocument();
    expect(screen.getByText('1,65%')).toBeInTheDocument();
    expect(screen.getByText('0,90%')).toBeInTheDocument();
    expect(screen.getAllByText(/12\.345,67/).length).toBeGreaterThan(0);
    expect(screen.getByText(/referência \(não soma na carga\)/)).toBeInTheDocument();
    expect(filtros).toEqual([
      ['simulacao_id', 'sim-1'],
      ['empresa_id', 'emp-1'],
    ]);
  });
});

describe('SimuladorTab: detalhe por tributo', () => {
  const simulacao: SimulacaoElisao = {
    id: 'sim-9',
    ano_referencia: 2033,
    regime_atual: 'Simples Nacional',
    regime_simulado: 'Reforma Tributária (CBS/IBS) — 2033',
    carga_atual: 150000,
    carga_simulada: 120000,
    economia_estimada: 30000,
    premissas: { nome: 'Cenário 2033' },
    detalhes: null,
    created_at: '2026-11-26T10:00:00Z',
    updated_at: '2026-11-26T10:00:00Z',
  };

  it('so consulta quando o usuario expande o cenario', async () => {
    renderComClient(
      <Tabs value="simulador">
        <SimuladorTab simulacoes={[simulacao]} empresaId="emp-1" onNovaSimulacao={vi.fn()} />
      </Tabs>
    );
    expect(mockFrom).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Detalhar por tributo/ }));

    await waitFor(() => expect(mockFrom).toHaveBeenCalledWith('simulacao_tributos_detalhados'));
    expect(await screen.findByText('Cenário sem detalhamento por tributo.')).toBeInTheDocument();
    expect(filtros).toContainEqual(['simulacao_id', 'sim-9']);
    expect(filtros).toContainEqual(['empresa_id', 'emp-1']);
  });
});
