/**
 * Testes — useAsaas (etapa 090)
 * Cobre as mutations que movem dinheiro real: transferirPix,
 * estornarCobranca e solicitarAntecipacao. A fronteira mockada é
 * `invokeEdge` (asaas-proxy), então a asserção é "qual action e qual payload
 * foram enviados", não a ordem interna das chamadas.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAsaas } from '../useAsaas';
import { invokeEdge } from '@/lib/edge-function-error';
import { handleEdgeError } from '@/lib/edge-function-error';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => {
      throw new Error('teste não usa o client direto');
    }),
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

// useAsaasFila (dentro de useAsaas) lê o papel para decidir se consulta
// `asaas_sync_queue`, que só tem policy para admin.
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAdmin: false, user: null, empresaId: null }),
}));

vi.mock('@/lib/edge-function-error', () => ({
  // A fronteira real: invokeAsaas -> invokeEdge('asaas-proxy', { action, data }).
  invokeEdge: vi.fn(),
  handleEdgeError: vi.fn(() => 'erro'),
  EdgeFunctionError: class EdgeFunctionError extends Error {},
}));

const EMPRESA = '11111111-1111-4111-8111-111111111111';

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function renderUseAsaas() {
  return renderHook(() => useAsaas(EMPRESA), { wrapper });
}

const chamadas = () => vi.mocked(invokeEdge).mock.calls as unknown as [string, unknown][];

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
  vi.mocked(invokeEdge).mockResolvedValue({ ok: true });
});

describe('useAsaas — transferirPix', () => {
  it('envia a action transferir_pix com o payload intacto e invalida asaas-transfers', async () => {
    const { result } = renderUseAsaas();
    const payload = {
      valor: 123.45,
      chave_pix: '00000000000',
      tipo_chave: 'CPF',
      empresa_id: EMPRESA,
      idempotency_key: 'pix-chave-estavel',
    };

    await act(async () => {
      await result.current.transferirPix.mutateAsync(payload);
    });

    expect(chamadas()).toHaveLength(1);
    expect(chamadas()[0][0]).toBe('asaas-proxy');
    expect(chamadas()[0][1]).toEqual({ action: 'transferir_pix', data: payload });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['asaas-transfers'] });
    expect(toast.success).toHaveBeenCalled();
  });

  it('em erro chama handleEdgeError e não anuncia sucesso', async () => {
    vi.mocked(invokeEdge).mockRejectedValue(new Error('falha de rede'));
    const { result } = renderUseAsaas();

    await act(async () => {
      await result.current.transferirPix.mutateAsync({ valor: 1 }).catch(() => undefined);
    });

    expect(handleEdgeError).toHaveBeenCalledWith(expect.any(Error), 'Erro na transferência');
    expect(toast.success).not.toHaveBeenCalled();
    expect(queryClient.invalidateQueries).not.toHaveBeenCalledWith({
      queryKey: ['asaas-transfers'],
    });
  });
});

describe('useAsaas — estornarCobranca', () => {
  it('envia a action estornar_cobranca com o payload intacto e invalida asaas-payments', async () => {
    const { result } = renderUseAsaas();
    const payload = { asaas_id: 'pay_123', motivo: 'cliente desistiu' };

    await act(async () => {
      await result.current.estornarCobranca.mutateAsync(payload);
    });

    expect(chamadas()[0][1]).toEqual({ action: 'estornar_cobranca', data: payload });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['asaas-payments'] });
  });

  it('em erro chama handleEdgeError e não anuncia sucesso', async () => {
    vi.mocked(invokeEdge).mockRejectedValue(new Error('boom'));
    const { result } = renderUseAsaas();

    await act(async () => {
      await result.current.estornarCobranca
        .mutateAsync({ asaas_id: 'pay_1' })
        .catch(() => undefined);
    });

    expect(handleEdgeError).toHaveBeenCalledWith(expect.any(Error), 'Erro ao estornar');
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('useAsaas — solicitarAntecipacao', () => {
  it('envia a action solicitar_antecipacao com o payload intacto', async () => {
    const { result } = renderUseAsaas();
    const payload = { valor_solicitado: 900, parcelas: 3 };

    await act(async () => {
      await result.current.solicitarAntecipacao.mutateAsync(payload);
    });

    expect(chamadas()[0][1]).toEqual({ action: 'solicitar_antecipacao', data: payload });
    expect(toast.success).toHaveBeenCalled();
  });

  it('em erro chama handleEdgeError e não anuncia sucesso', async () => {
    vi.mocked(invokeEdge).mockRejectedValue(new Error('boom'));
    const { result } = renderUseAsaas();

    await act(async () => {
      await result.current.solicitarAntecipacao.mutateAsync({}).catch(() => undefined);
    });

    expect(handleEdgeError).toHaveBeenCalledWith(expect.any(Error), 'Erro na antecipação');
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('useAsaas — criarCobranca', () => {
  it('repassa criar_cobranca e conclui quando o proxy confirma registro local', async () => {
    vi.mocked(invokeEdge).mockResolvedValue({ id: 'pay_1', registro_local: { ok: true } });
    const { result } = renderUseAsaas();

    await act(async () => {
      await result.current.criarCobranca.mutateAsync({ valor: 10 });
    });

    expect(chamadas()[0][1]).toEqual({ action: 'criar_cobranca', data: { valor: 10 } });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['asaas-payments'] });
    expect(toast.success).toHaveBeenCalled();
  });

  it('falha quando a cobrança existe no Asaas mas não foi registrada localmente', async () => {
    vi.mocked(invokeEdge).mockResolvedValue({
      id: 'pay_1',
      registro_local: { ok: false, erro: 'empresa_id ausente' },
    });
    const { result } = renderUseAsaas();

    await act(async () => {
      await expect(result.current.criarCobranca.mutateAsync({ valor: 10 })).rejects.toThrow(
        /não pôde ser registrada no sistema/
      );
    });

    expect(handleEdgeError).toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
