/**
 * A recusa por certificado ausente chegava como "Edge Function returned a
 * non-2xx status code". O hook agora lê o corpo do 400 e traduz o código.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EdgeFunctionError } from '@/lib/edge-function-error';
import { useManifestarNfe } from '../useManifestarNfe';

const mocks = vi.hoisted(() => ({
  invokeEdge: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}));

vi.mock('@/lib/edge-function-error', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/edge-function-error')>();
  return { ...real, invokeEdge: mocks.invokeEdge };
});

function Disparador() {
  const manifestar = useManifestarNfe();
  return (
    <button
      type="button"
      onClick={() => manifestar.mutate({ chave_acesso: '1'.repeat(44), tipo: '210210' })}
    >
      manifestar
    </button>
  );
}

function renderizar() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const tela = render(
    <QueryClientProvider client={client}>
      <Disparador />
    </QueryClientProvider>
  );
  tela.getByText('manifestar').click();
}

describe('useManifestarNfe — tradução do motivo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('traduz certificado_ativo_ausente em instrução acionável', async () => {
    mocks.invokeEdge.mockRejectedValue(
      new EdgeFunctionError({
        functionName: 'sefaz-manifestar',
        status: 400,
        code: 'HTTP_400',
        message: 'certificado_ativo_ausente',
        body: { error: 'certificado_ativo_ausente' },
      })
    );

    renderizar();

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith('Falha ao manifestar NFe', {
        description: expect.stringContaining('certificado A1'),
      });
    });
  });

  it('mantém a mensagem original para código desconhecido', async () => {
    mocks.invokeEdge.mockRejectedValue(
      new EdgeFunctionError({
        functionName: 'sefaz-manifestar',
        status: 500,
        code: 'HTTP_500',
        message: 'falha_inesperada',
        body: { error: 'falha_inesperada' },
      })
    );

    renderizar();

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith('Falha ao manifestar NFe', {
        description: 'falha_inesperada',
      });
    });
  });

  it('envia só os campos do contrato para a função', async () => {
    mocks.invokeEdge.mockResolvedValue({
      ok: true,
      cStat: '135',
      xMotivo: 'Evento registrado',
      nProt: '123',
      status_novo: 'ciencia',
      evento_inserido: true,
    });

    renderizar();

    await waitFor(() => {
      expect(mocks.invokeEdge).toHaveBeenCalledWith('sefaz-manifestar', {
        chave_acesso: '1'.repeat(44),
        tipo: '210210',
        justificativa: undefined,
      });
    });
  });
});
