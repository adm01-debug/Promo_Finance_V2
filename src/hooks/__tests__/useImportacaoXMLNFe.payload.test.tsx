/**
 * Testes — useImportacaoXMLNFe: payload de `p_nota`
 *
 * A RPC `registrar_nfe_com_creditos` rejeita (42703) qualquer chave de `p_nota`
 * que não exista em `notas_fiscais`. O payload mandava `natureza_operacao` e
 * `created_by`, que não são colunas da tabela, e por isso toda importação de
 * XML de compra abortava.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const { mockFrom, mockRpc, mockGetUser } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  mockGetUser: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: mockRpc, auth: { getUser: mockGetUser } },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useImportacaoXMLNFe } from '../useImportacaoXMLNFe';

const FIXTURES = resolve(__dirname, '../../../supabase/functions/_shared/sefaz/__fixtures__');

// Colunas de `notas_fiscais` segundo src/integrations/supabase/types.ts.
const COLUNAS_NOTAS_FISCAIS = new Set([
  'id',
  'empresa_id',
  'numero',
  'serie',
  'cliente_nome',
  'cliente_cnpj',
  'data_emissao',
  'valor_total',
  'valor_produtos',
  'valor_icms',
  'valor_desconto',
  'valor_frete',
  'chave_acesso',
  'status',
  'xml_url',
  'v_bc_ibscbs',
  'v_cbs',
  'v_ibs',
  'v_ibs_mun',
  'v_ibs_uf',
  'v_is',
  'created_at',
]);

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
  mockRpc.mockResolvedValue({ data: { id: 'nf-1' }, error: null });
  mockFrom.mockImplementation(() => {
    const chain: Record<string, unknown> = {};
    for (const m of [
      'select',
      'insert',
      'update',
      'delete',
      'eq',
      'in',
      'single',
      'limit',
      'lte',
      'or',
    ]) {
      chain[m] = vi.fn(() => chain);
    }
    chain.then = (r: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(r);
    return chain;
  });
});

async function importar(nome: string) {
  const xml = readFileSync(resolve(FIXTURES, nome), 'utf8');
  const file = { name: nome, text: () => Promise.resolve(xml) } as unknown as File;

  const { result } = renderHook(() => useImportacaoXMLNFe('emp-1'), { wrapper });
  await act(async () => {
    await result.current.processarArquivos([file] as unknown as FileList);
  });
  await waitFor(() => expect(result.current.nfesParsed).toHaveLength(1));

  await act(async () => {
    await result.current.importarNFes.mutateAsync();
  });

  const [funcao, payload] = mockRpc.mock.calls[0] as [string, Record<string, unknown>];
  expect(funcao).toBe('registrar_nfe_com_creditos');
  return payload;
}

describe('useImportacaoXMLNFe — p_nota só com colunas reais', () => {
  it('não manda chave que não existe em notas_fiscais', async () => {
    const payload = await importar('procNFe-ibscbs-2026.xml');
    const nota = payload.p_nota as Record<string, unknown>;

    const desconhecidas = Object.keys(nota).filter((k) => !COLUNAS_NOTAS_FISCAIS.has(k));
    expect(desconhecidas).toEqual([]);
    expect(nota).not.toHaveProperty('natureza_operacao');
    expect(nota).not.toHaveProperty('created_by');
  });

  it('mantém os dados da nota que a RPC grava', async () => {
    const payload = await importar('procNFe-ibscbs-2026.xml');
    const nota = payload.p_nota as Record<string, unknown>;

    expect(nota.status).toBe('autorizada');
    expect(nota.empresa_id).toBeUndefined();
    expect(typeof nota.numero).toBe('string');
    expect(typeof nota.chave_acesso).toBe('string');
    expect(typeof nota.valor_total).toBe('number');
  });
});
