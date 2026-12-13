/**
 * Fecha o fluxo de `projecoes_reforma`: a projeção calculada na tela passa a
 * ser gravada e recarregada.
 *
 * Invariantes cobertos:
 *   - sem cenário salvo, a tela diz isso em vez de ficar muda;
 *   - salvar insere UMA linha por ano, com o mapeamento ProjecaoAno -> colunas;
 *   - a leitura devolve só o lote mais recente (append-only não mistura saves);
 *   - carga fora do CHECK do banco (0-200%) é barrada antes do INSERT, com
 *     mensagem em português em vez de erro 23514 cru.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ProjecaoAno } from '@/lib/tributario/projecao-reforma';

const mocks = vi.hoisted(() => ({
  linhasSalvas: [] as any[],
  insert: undefined as any,
  toastError: undefined as any,
  toastSuccess: undefined as any,
  leituras: 0,
}));
mocks.insert = vi.fn().mockResolvedValue({ error: null });
mocks.toastError = vi.fn();
mocks.toastSuccess = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: (...a: any[]) => mocks.toastSuccess(...a),
    error: (...a: any[]) => mocks.toastError(...a),
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'empresa-1' }) }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela !== 'projecoes_reforma') throw new Error(`tabela inesperada: ${tabela}`);
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        limit: () => {
          mocks.leituras += 1;
          return Promise.resolve({ data: mocks.linhasSalvas, error: null });
        },
      };
      return { ...chain, insert: (...a: any[]) => mocks.insert(...a) };
    },
  },
}));

import { ProjecaoReformaPersistencia } from '@/components/reforma-tributaria/ProjecaoReformaPersistencia';

function ano(n: number, carga = 10): ProjecaoAno {
  return {
    ano: n,
    fase: 'teste',
    faturamento: 1_000_000,
    cbs: 1,
    ibs: 2,
    pisCofins: 3,
    icms: 4,
    iss: 5,
    totalTributos: 15,
    cargaEfetiva: carga,
    variacaoVsAtual: -1,
  };
}

function montar(projecoes: ProjecaoAno[], onCarregar = vi.fn(), seed?: [unknown[], unknown]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (seed) qc.setQueryData(seed[0], seed[1]);
  return render(
    <QueryClientProvider client={qc}>
      <ProjecaoReformaPersistencia
        parametros={{ faturamentoAnual: 1_000_000, percentualServicos: 60, setor: 'geral' }}
        cargaAtual={12.5}
        projecoes={projecoes}
        economiaAcumulada={1234}
        onCarregarParametros={onCarregar}
      />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  mocks.linhasSalvas = [];
  mocks.insert.mockClear().mockResolvedValue({ error: null });
  mocks.toastError.mockClear();
  mocks.toastSuccess.mockClear();
  mocks.leituras = 0;
});

describe('ProjecaoReformaPersistencia', () => {
  it('sem cenário salvo, avisa que não há nenhum', async () => {
    montar([ano(2026), ano(2033)]);
    expect(await screen.findByText(/Nenhum cenário salvo para esta empresa/i)).toBeInTheDocument();
  });

  it('salva uma linha por ano com o mapeamento das colunas', async () => {
    montar([ano(2026), ano(2033)]);
    await screen.findByText(/Nenhum cenário salvo/i);
    await userEvent.click(screen.getByRole('button', { name: /Salvar este cenário/i }));

    await waitFor(() => expect(mocks.insert).toHaveBeenCalledTimes(1));
    const linhas = mocks.insert.mock.calls[0][0];
    expect(linhas).toHaveLength(2);
    expect(linhas[0]).toMatchObject({
      empresa_id: 'empresa-1',
      ano: 2026,
      cbs: 1,
      ibs: 2,
      pis_cofins: 3,
      icms: 4,
      iss: 5,
      ipi: 0,
      imposto_seletivo: 0,
      total_tributos: 15,
      carga_percentual: 10,
      carga_atual: 12.5,
      regime_atual: 'geral',
    });
    // cabeçalho vem do último ano projetado
    expect(linhas[0].carga_projetada_iva).toBe(10);
    expect(linhas[0].detalhes).toMatchObject({ economiaAcumulada: 1234 });
  });

  it('lê apenas o lote mais recente', async () => {
    mocks.linhasSalvas = [
      {
        ano: 2033,
        created_at: '2026-12-06T03:00:00Z',
        carga_atual: 20,
        carga_projetada_iva: 18,
        impacto_percentual: -2,
        regime_atual: 'geral',
        detalhes: { parametros: { faturamentoAnual: 500, percentualServicos: 10 } },
      },
      {
        ano: 2026,
        created_at: '2026-12-06T03:00:00Z',
        carga_atual: 20,
        carga_projetada_iva: 18,
        impacto_percentual: -2,
        regime_atual: 'geral',
        detalhes: { parametros: { faturamentoAnual: 500, percentualServicos: 10 } },
      },
      // lote antigo: não deve aparecer na contagem
      { ano: 2026, created_at: '2026-01-01T00:00:00Z', carga_atual: 99, detalhes: null },
    ];
    montar([ano(2026)]);
    expect(await screen.findByText(/2 anos/)).toBeInTheDocument();
    expect(screen.getByText(/Carga atual 20\.00%/)).toBeInTheDocument();
  });

  it('recarrega os parâmetros do cenário salvo', async () => {
    const onCarregar = vi.fn();
    mocks.linhasSalvas = [
      {
        ano: 2026,
        created_at: '2026-12-06T03:00:00Z',
        carga_atual: 20,
        carga_projetada_iva: 18,
        impacto_percentual: -2,
        regime_atual: 'servicos',
        detalhes: { parametros: { faturamentoAnual: 777, percentualServicos: 80 } },
      },
    ];
    montar([ano(2026)], onCarregar);
    await userEvent.click(
      await screen.findByRole('button', { name: /Recarregar parâmetros salvos/i })
    );
    expect(onCarregar).toHaveBeenCalledWith({ faturamentoAnual: 777, percentualServicos: 80 });
  });

  it('barra carga fora do CHECK do banco antes de inserir', async () => {
    montar([ano(2026), ano(2033, 250)]);
    await screen.findByText(/Nenhum cenário salvo/i);
    await userEvent.click(screen.getByRole('button', { name: /Salvar este cenário/i }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(String(mocks.toastError.mock.calls[0][0])).toMatch(/0 a 200%/);
  });

  it('não assume o cache da lista de projeções salvas (chaves distintas)', async () => {
    // Regressão: `useProjecoesReformaSalvas` guardava linhas cruas do banco em
    // ['projecoes-reforma', empresaId]. Compartilhar a chave fazia este card ler
    // um array sem `linhas`, e `salva.linhas.length` derrubava a página toda.
    montar([ano(2026)], vi.fn(), [
      ['projecoes-reforma', 'empresa-1'],
      [{ id: 'x', ano: 2026, created_at: '2026-12-06T03:00:00Z' }],
    ]);
    expect(await screen.findByText(/Nenhum cenário salvo para esta empresa/i)).toBeInTheDocument();
  });

  it('salvar recarrega o último lote e a lista de salvas (invalidação por prefixo)', async () => {
    // Regressão: a invalidação usava a chave exata ['projecoes-reforma', empresaId],
    // que com a chave hierárquica só alcançava a lista. O card continuava exibindo
    // o lote antigo logo após salvar, até um refetch manual.
    montar([ano(2026)]);
    await screen.findByText(/Nenhum cenário salvo/i);
    expect(mocks.leituras).toBe(1);

    await userEvent.click(screen.getByRole('button', { name: /Salvar este cenário/i }));
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.leituras).toBeGreaterThan(1));
  });
});
