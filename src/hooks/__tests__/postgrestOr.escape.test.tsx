import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-053 — texto do usuário em `.or()` do PostgREST vai escapado.
 *
 * Com interpolação crua, `a,b)` fechava o grupo do `.or()` e virava outro
 * termo do filtro (ou erro 400). Agora cada termo é um valor entre aspas, com
 * `%`/`_` digitados tratados como literais.
 */

const { ors } = vi.hoisted(() => ({ ors: [] as string[] }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      const passa = () => q;
      for (const m of [
        'select',
        'eq',
        'in',
        'gte',
        'lte',
        'ilike',
        'is',
        'not',
        'order',
        'limit',
        'range',
      ]) {
        q[m] = passa;
      }
      q.or = (expr: string) => {
        ors.push(expr);
        return q;
      };
      q.then = (r: (v: unknown) => unknown) => r({ data: [], error: null, count: 0 });
      return q;
    },
  },
}));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: 'e1' }),
}));

const { useTrilhaAuditoria } = await import('@/hooks/useTrilhaAuditoria');
const { useNfeRecebidas } = await import('@/hooks/useNfeRecebidas');
const { useOverlayRejeicoesAuditoria } = await import('@/hooks/useOverlayRejeicoesAuditoria');
const { useBloqueiosData } = await import('@/pages/bloqueios-duplicidade/useBloqueiosData');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const MALICIOSO = 'a,b)';
const TERMO = '"%a,b)%"';

beforeEach(() => {
  ors.length = 0;
});

async function orDe(usar: () => unknown): Promise<string> {
  renderHook(usar, { wrapper });
  await waitFor(() => expect(ors.length).toBeGreaterThan(0));
  return ors[0];
}

describe('E-053 — `.or()` com texto do usuário', () => {
  it.each([
    [
      'trilha financeira',
      () => useTrilhaAuditoria('financeira', { busca: MALICIOSO }),
      `tabela.ilike.${TERMO},operacao.ilike.${TERMO}`,
    ],
    [
      'trilha do sistema',
      () => useTrilhaAuditoria('sistema', { busca: MALICIOSO }),
      `details.ilike.${TERMO},user_email.ilike.${TERMO},table_name.ilike.${TERMO}`,
    ],
    [
      'NF-e recebidas (emitente)',
      () => useNfeRecebidas({ emitente: MALICIOSO }),
      `cnpj_emitente.ilike.${TERMO},razao_emitente.ilike.${TERMO}`,
    ],
    [
      'rejeições do overlay',
      () => useOverlayRejeicoesAuditoria({ busca: MALICIOSO }),
      `identificador.ilike.${TERMO},descricao.ilike.${TERMO},motivo.ilike.${TERMO},campo.ilike.${TERMO}`,
    ],
    [
      'bloqueios de duplicidade (fornecedor)',
      () =>
        useBloqueiosData({
          empresa_id: 'e1',
          fornecedor: MALICIOSO,
          competencia: '',
          documento: '',
          valor: '',
          periodo: 'all',
        }),
      `dados_tentativa->>fornecedor_nome.ilike.${TERMO},dados_tentativa->>cnpj_fornecedor.ilike.${TERMO}`,
    ],
  ])('%s: "a,b)" vira valor literal entre aspas', async (_nome, usar, esperado) => {
    expect(await orDe(usar)).toBe(esperado);
  });

  it('curinga digitado é literal, não "qualquer coisa"', async () => {
    const or = await orDe(() => useTrilhaAuditoria('financeira', { busca: '50%' }));
    expect(or).toBe('tabela.ilike."%50\\\\%%",operacao.ilike."%50\\\\%%"');
  });
});
