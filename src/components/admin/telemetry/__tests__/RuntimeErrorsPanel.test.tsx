import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { RuntimeErrorsPanel } from '../RuntimeErrorsPanel';
import { agruparPorFingerprint, type RuntimeErrorRow } from '@/hooks/useRuntimeErrorLogs';

const limitMock = vi.fn();
const eqMock = vi.fn();
const updateMock = vi.fn();
const inMock = vi.fn();

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => {
        const leitura = {
          eq: (...args: unknown[]) => {
            eqMock(...args);
            return leitura;
          },
          order: () => ({ limit: (...args: unknown[]) => limitMock(...args) }),
        };
        return leitura;
      },
      update: (...args: unknown[]) => {
        updateMock(...args);
        return { in: (...a: unknown[]) => inMock(...a) };
      },
    }),
  },
}));

function linha(overrides: Partial<RuntimeErrorRow> = {}): RuntimeErrorRow {
  return {
    id: crypto.randomUUID(),
    error_name: 'TypeError',
    error_message: 'x is undefined',
    severity: 'error',
    source: 'window.onerror',
    url: '/financeiro',
    fingerprint: 'fp-1',
    occurrence_count: 1,
    first_seen_at: '2026-12-05T10:00:00.000Z',
    last_seen_at: '2026-12-06T10:00:00.000Z',
    resolved: false,
    ...overrides,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RuntimeErrorsPanel />
    </QueryClientProvider>
  );
}

describe('agruparPorFingerprint', () => {
  it('soma ocorrências, mantém a maior severidade e o último registro', () => {
    const grupos = agruparPorFingerprint([
      linha({ id: 'a', occurrence_count: 3, severity: 'warning' }),
      linha({
        id: 'b',
        occurrence_count: 2,
        severity: 'fatal',
        last_seen_at: '2026-12-07T10:00:00.000Z',
        url: '/vendas',
      }),
      linha({ id: 'c', fingerprint: 'fp-2' }),
    ]);

    expect(grupos).toHaveLength(2);
    const g = grupos.find((x) => x.chave === 'fp-1');
    expect(g).toMatchObject({
      ids: ['a', 'b'],
      occurrence_count: 5,
      severity: 'fatal',
      last_seen_at: '2026-12-07T10:00:00.000Z',
      url: '/vendas',
    });
  });

  it('usa nome + mensagem quando não há fingerprint', () => {
    const grupos = agruparPorFingerprint([
      linha({ fingerprint: null }),
      linha({ fingerprint: null }),
    ]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].occurrence_count).toBe(2);
  });
});

describe('RuntimeErrorsPanel', () => {
  beforeEach(() => {
    limitMock.mockReset();
    eqMock.mockReset();
    updateMock.mockReset();
    inMock.mockReset();
  });

  it('lista erros em aberto agrupados e filtra resolvidos na consulta', async () => {
    limitMock.mockResolvedValue({
      data: [linha({ occurrence_count: 3 }), linha({ occurrence_count: 4 })],
      error: null,
    });
    renderPanel();

    await vi.waitFor(() => expect(screen.getByText('TypeError')).toBeInTheDocument());
    expect(screen.getByText('x is undefined')).toBeInTheDocument();
    expect(screen.getByText(/7 ocorrência\(s\)/)).toBeInTheDocument();
    expect(screen.getByText('1 em aberto')).toBeInTheDocument();
    expect(eqMock).toHaveBeenCalledWith('resolved', false);
  });

  it('mostra estado vazio', async () => {
    limitMock.mockResolvedValue({ data: [], error: null });
    renderPanel();
    await vi.waitFor(() =>
      expect(screen.getByText('Nenhum erro de runtime em aberto.')).toBeInTheDocument()
    );
  });

  it('mostra estado de erro', async () => {
    limitMock.mockResolvedValue({ data: null, error: { message: 'boom' } });
    renderPanel();
    await vi.waitFor(() =>
      expect(screen.getByText('Não foi possível carregar os erros de runtime.')).toBeInTheDocument()
    );
  });

  it('marca o grupo como resolvido gravando resolved_by', async () => {
    const a = linha({ id: 'a' });
    const b = linha({ id: 'b' });
    limitMock.mockResolvedValue({ data: [a, b], error: null });
    inMock.mockResolvedValue({ error: null });
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Marcar resolvido' }));

    await vi.waitFor(() => expect(inMock).toHaveBeenCalledWith('id', ['a', 'b']));
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ resolved: true, resolved_by: 'user-1' })
    );
  });
});
