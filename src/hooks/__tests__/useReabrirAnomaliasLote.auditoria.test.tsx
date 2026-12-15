/**
 * Item 061 (versão do ledger 04-PLANO:755): a reabertura em lote concatenava
 * todos os ids num único `recordId` (`a,b,c`), que o `log_audit` recusa por não
 * ser uuid — e o erro era engolido, então o lote nunca entrava na trilha.
 * Agora é uma linha de auditoria por anomalia reaberta.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const estado = vi.hoisted(() => ({
  auditados: [] as unknown[],
  updateResp: { data: [] as { id: string }[], error: null as { message: string } | null },
}));

vi.mock('@/integrations/supabase/client', () => {
  const supabase = {
    from: () => {
      const cadeia: Record<string, unknown> = {};
      for (const m of ['update', 'in', 'eq', 'select']) cadeia[m] = () => cadeia;
      cadeia.then = (r: (v: unknown) => unknown) => Promise.resolve(estado.updateResp).then(r);
      return cadeia;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
  };
  return { supabase };
});

vi.mock('@/hooks/useAuditLog', () => ({
  useLogAudit: () => ({
    mutateAsync: (payload: unknown) => {
      estado.auditados.push(payload);
      return Promise.resolve(null);
    },
  }),
}));

import { useReabrirAnomaliasLote } from '../useAnomaliasDetectadas';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  estado.auditados = [];
  estado.updateResp = { data: [], error: null };
});

describe('useReabrirAnomaliasLote — auditoria', () => {
  it('grava uma linha de auditoria com um uuid por anomalia reaberta', async () => {
    estado.updateResp.data = [{ id: '11111111-1111-1111-1111-111111111111' }];
    const { result } = renderHook(() => useReabrirAnomaliasLote(), { wrapper });

    await result.current.mutateAsync({
      ids: ['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'],
      motivo: 'reabertura em lote de teste',
    } as never);

    expect(estado.auditados).toHaveLength(1);
    expect(estado.auditados[0]).toMatchObject({
      recordId: '11111111-1111-1111-1111-111111111111',
      tableName: 'anomalias_detectadas',
    });
    const recordId = (estado.auditados[0] as { recordId: string }).recordId;
    expect(recordId).not.toContain(',');
  });
});
