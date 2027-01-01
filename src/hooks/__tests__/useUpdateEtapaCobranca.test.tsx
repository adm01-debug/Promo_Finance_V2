/** Mudar a etapa grava no título e no status da régua, sem engolir recusa do banco. */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Resposta = { data: unknown; error: Error | null };
const { banco, chamadas } = vi.hoisted(() => ({
  banco: {
    conta: { data: null, error: null } as Resposta,
    status: { data: [], error: null } as Resposta,
    inclusao: { data: null, error: null } as Resposta,
  },
  chamadas: { insert: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      update: () => ({
        eq: () => ({
          select: () =>
            tabela === 'contas_receber'
              ? { maybeSingle: () => Promise.resolve(banco.conta) }
              : Promise.resolve(banco.status),
        }),
      }),
      insert: (linha: unknown) => {
        chamadas.insert(linha);
        return Promise.resolve(banco.inclusao);
      },
    }),
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'e1' }) }));

import { useUpdateEtapaCobranca } from '../useCobrancas';

const mudar = async () => {
  const cliente = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useUpdateEtapaCobranca(), { wrapper });
  result.current.mutate({ id: 't1', etapa: 'juridico' });
  await waitFor(() => expect(result.current.isIdle || result.current.isPending).toBe(false));
  return result.current;
};

describe('useUpdateEtapaCobranca', () => {
  beforeEach(() => {
    chamadas.insert.mockClear();
    banco.conta = { data: { cliente_id: 'c1', empresa_id: 'e2' }, error: null };
    banco.status = { data: [{ id: 's1' }], error: null };
    banco.inclusao = { data: null, error: null };
  });

  it('atualiza o status que já existe sem criar outro', async () => {
    expect((await mudar()).isSuccess).toBe(true);
    expect(chamadas.insert).not.toHaveBeenCalled();
  });

  it('cria o status na empresa do título quando ainda não existe', async () => {
    banco.status = { data: [], error: null };
    expect((await mudar()).isSuccess).toBe(true);
    expect(chamadas.insert).toHaveBeenCalledWith(
      expect.objectContaining({ conta_receber_id: 't1', empresa_id: 'e2', etapa_atual: 'juridico' })
    );
  });

  it('falha quando o banco não deixa mudar o título ou o status', async () => {
    banco.conta = { data: null, error: null };
    expect((await mudar()).error?.message).toMatch(/permissão/);

    banco.conta = { data: { cliente_id: 'c1', empresa_id: 'e2' }, error: null };
    banco.status = { data: null, error: new Error('recusado') };
    expect((await mudar()).error?.message).toBe('recusado');
  });
});
