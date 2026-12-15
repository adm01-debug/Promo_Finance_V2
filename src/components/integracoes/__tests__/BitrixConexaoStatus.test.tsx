/**
 * SistemaTab mostrava "Conectado" fixo para o Bitrix24 mesmo com
 * bitrix_oauth_tokens vazio. O badge agora vem do token real da empresa.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockInvokeEdge } = vi.hoisted(() => ({ mockInvokeEdge: vi.fn() }));
vi.mock('@/lib/edge-function-error', () => ({ invokeEdge: mockInvokeEdge }));

const { mockAuth } = vi.hoisted(() => ({
  mockAuth: { currentEmpresaId: 'emp-1' as string | null },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mockAuth }));

import { BitrixConexaoBadge, BitrixConexaoCard } from '../BitrixConexaoStatus';

function Wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const meta = {
  existe: true,
  tem_access_token: true,
  tem_refresh_token: true,
  expires_at: new Date(Date.now() + 3_600_000).toISOString(),
  invalidado_em: null,
  invalidado_motivo: null,
  domain: 'promo.bitrix24.com.br',
  scope: 'crm',
  atualizado_em: new Date().toISOString(),
};

describe('BitrixConexaoBadge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.currentEmpresaId = 'emp-1';
  });

  it('empresa sem token: "Não conectado", nunca "Conectado"', async () => {
    mockInvokeEdge.mockResolvedValue({ ...meta, existe: false, tem_access_token: false });
    render(<BitrixConexaoBadge />, { wrapper: Wrapper });
    expect(await screen.findByText('Não conectado')).toBeInTheDocument();
    expect(screen.queryByText('Conectado')).not.toBeInTheDocument();
    expect(mockInvokeEdge).toHaveBeenCalledWith(
      'bitrix24-sync',
      { action: 'connection_status' },
      { silent: true }
    );
  });

  it('token válido: "Conectado"', async () => {
    mockInvokeEdge.mockResolvedValue(meta);
    render(<BitrixConexaoBadge />, { wrapper: Wrapper });
    expect(await screen.findByText('Conectado')).toBeInTheDocument();
  });

  it('credencial invalidada pede reconexão', async () => {
    mockInvokeEdge.mockResolvedValue({
      ...meta,
      invalidado_em: '2026-12-01T00:00:00Z',
      invalidado_motivo: 'invalid_grant',
    });
    render(<BitrixConexaoBadge />, { wrapper: Wrapper });
    expect(await screen.findByText('Reconexão necessária')).toBeInTheDocument();
  });

  it('falha ao consultar não vira "Conectado"', async () => {
    mockInvokeEdge.mockRejectedValue(new Error('503'));
    render(<BitrixConexaoBadge />, { wrapper: Wrapper });
    expect(await screen.findByText('Status indisponível')).toBeInTheDocument();
  });

  it('sem empresa selecionada não consulta', () => {
    mockAuth.currentEmpresaId = null;
    render(<BitrixConexaoBadge />, { wrapper: Wrapper });
    expect(mockInvokeEdge).not.toHaveBeenCalled();
  });
});

describe('BitrixConexaoCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.currentEmpresaId = 'emp-1';
  });

  it('mostra domínio e renovação automática, sem expor tokens', async () => {
    mockInvokeEdge.mockResolvedValue(meta);
    render(<BitrixConexaoCard />, { wrapper: Wrapper });
    expect(await screen.findByText('promo.bitrix24.com.br')).toBeInTheDocument();
    expect(screen.getByText('Sim')).toBeInTheDocument();
  });
});
