import { describe, it, expect, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, functions: { invoke: vi.fn() } },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ hasRole: () => false }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('framer-motion', () => ({
  motion: { div: (p: Record<string, unknown>) => <div {...p} /> },
}));

import { UploadNotaFiscalOCR } from '../../UploadNotaFiscalOCR';

describe('UploadNotaFiscalOCR', () => {
  it('renderiza a lista real de notas da empresa dentro do card de upload', async () => {
    const limit = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'n1',
          empresa_id: 'e1',
          status: 'processada',
          created_at: '2026-07-05T00:00:00Z',
          dados_extraidos: {
            numero_nf: '456',
            razao_social_emissor: 'Distribuidora Norte',
            valor_total: 12800,
            data_emissao: '2026-07-05',
          },
        },
      ],
      error: null,
    });
    mockFrom.mockReturnValue({
      select: () => ({ eq: () => ({ order: () => ({ limit }) }) }),
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    render(<UploadNotaFiscalOCR empresaId="e1" />, { wrapper });
    expect(await screen.findByText(/NF 456 · Distribuidora Norte/)).toBeInTheDocument();
    expect(screen.getByText('Selecionar arquivo')).toBeInTheDocument();
  });
});
