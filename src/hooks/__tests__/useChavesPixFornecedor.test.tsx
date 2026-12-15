/**
 * Testes — useChavesPixFornecedor (trava antifraude da chave PIX, #772).
 *
 * O que estes testes travam: que a UI chama as RPCs do banco (nunca escreve na
 * tabela direto, o que furaria a regra de titular e a revogação da chave
 * anterior), que o titular enviado é sempre o CNPJ só com dígitos, e que cada
 * ERRCODE das duas funções vira uma mensagem de negócio — não um texto genérico.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  CHAVES_PIX_QUERY_KEY,
  MIN_REF_VIDEO,
  TIPOS_CHAVE_PIX,
  chaveVigente,
  mensagemDoErroPix,
  somenteDigitos,
  useCadastrarChavePix,
  useChavesPixFornecedor,
  useValidarChavePix,
  type ChavePixFornecedor,
} from '../useChavesPixFornecedor';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: mockRpc },
}));
vi.mock('@/lib/notify', () => ({
  notify: { ok: vi.fn(), err: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

function chainLeitura(resultado: unknown) {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order', 'limit']) {
    chain[m] = vi.fn(() => chain);
  }
  chain.then = (res: (v: unknown) => unknown) => Promise.resolve(resultado).then(res);
  return chain;
}

const CHAVE_BASE: ChavePixFornecedor = {
  id: 'chave-1',
  empresa_id: 'emp-1',
  fornecedor_id: 'forn-1',
  chave_pix: '12345678000199',
  tipo_chave: 'CNPJ',
  titular_documento: '12345678000199',
  status: 'pendente',
  cadastrada_por: 'user-1',
  cadastrada_em: '2026-12-09T10:00:00Z',
  video_validacao_ref: null,
  validada_por: null,
  validada_em: null,
  revogada_por: null,
  revogada_em: null,
  motivo_revogacao: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('somenteDigitos', () => {
  it('tira pontuação do CNPJ — é o formato que o banco compara', () => {
    expect(somenteDigitos('12.345.678/0001-99')).toBe('12345678000199');
    expect(somenteDigitos(null)).toBe('');
    expect(somenteDigitos(undefined)).toBe('');
  });
});

describe('chaveVigente', () => {
  it('ignora as revogadas e devolve a que vale', () => {
    const revogada = { ...CHAVE_BASE, id: 'velha', status: 'revogada' as const };
    expect(chaveVigente([revogada, CHAVE_BASE])?.id).toBe('chave-1');
  });
  it('devolve null quando todas estão revogadas', () => {
    expect(chaveVigente([{ ...CHAVE_BASE, status: 'revogada' as const }])).toBeNull();
    expect(chaveVigente(undefined)).toBeNull();
  });
});

describe('mensagemDoErroPix', () => {
  it('traduz cada ERRCODE das duas funções', () => {
    expect(mensagemDoErroPix(new Error('titular_diferente_do_fornecedor'))).toContain(
      'CNPJ do fornecedor'
    );
    expect(mensagemDoErroPix(new Error('sem_papel_para_validar'))).toContain('alçada');
    expect(mensagemDoErroPix(new Error('chave_nao_pendente'))).toContain('já foi validada');
    expect(mensagemDoErroPix(new Error('video_validacao_obrigatorio'))).toContain(
      String(MIN_REF_VIDEO)
    );
    expect(mensagemDoErroPix(new Error('fornecedor_sem_cnpj'))).toContain('CNPJ');
  });
  it('não esconde erro desconhecido atrás de texto genérico', () => {
    expect(mensagemDoErroPix(new Error('PGRST204 coluna inexistente'))).toBe(
      'PGRST204 coluna inexistente'
    );
  });
});

describe('useChavesPixFornecedor', () => {
  it('não consulta sem fornecedor', () => {
    renderHook(() => useChavesPixFornecedor(null), { wrapper });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('lê a tabela do fornecedor ordenada da mais nova para a mais velha', async () => {
    const chain = chainLeitura({ data: [CHAVE_BASE], error: null });
    mockFrom.mockReturnValue(chain);
    const { result } = renderHook(() => useChavesPixFornecedor('forn-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockFrom).toHaveBeenCalledWith('fornecedor_chaves_pix');
    expect(chain.eq).toHaveBeenCalledWith('fornecedor_id', 'forn-1');
    expect(chain.order).toHaveBeenCalledWith('cadastrada_em', { ascending: false });
    expect(result.current.data).toHaveLength(1);
  });

  it('propaga o erro do PostgREST em vez de devolver lista vazia', async () => {
    mockFrom.mockReturnValue(
      chainLeitura({ data: null, error: { message: 'permission denied', code: '42501' } })
    );
    const { result } = renderHook(() => useChavesPixFornecedor('forn-1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe('permission denied');
  });
});

describe('useCadastrarChavePix', () => {
  it('chama a RPC (nunca insert direto) com o titular só em dígitos', async () => {
    mockRpc.mockResolvedValue({ data: 'chave-nova', error: null });
    const { result } = renderHook(() => useCadastrarChavePix(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        fornecedorId: 'forn-1',
        chavePix: '  12345678000199  ',
        tipoChave: 'CNPJ',
        titularDocumento: '12.345.678/0001-99',
      });
    });
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith('cadastrar_chave_pix_fornecedor', {
      p_fornecedor_id: 'forn-1',
      p_chave_pix: '12345678000199',
      p_tipo_chave: 'CNPJ',
      p_titular_documento: '12345678000199',
    });
  });

  it('falha quando o banco recusa o titular divergente', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'titular_diferente_do_fornecedor', code: '22023' },
    });
    const { result } = renderHook(() => useCadastrarChavePix(), { wrapper });
    await expect(
      result.current.mutateAsync({
        fornecedorId: 'forn-1',
        chavePix: 'x@y.com',
        tipoChave: 'EMAIL',
        titularDocumento: '99999999999999',
      })
    ).rejects.toThrow(/titular_diferente_do_fornecedor/);
  });
});

describe('useValidarChavePix', () => {
  it('chama a RPC de validação com a referência da videochamada sem espaço', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() => useValidarChavePix(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        chaveId: 'chave-1',
        fornecedorId: 'forn-1',
        videoValidacaoRef: '  https://gravacoes/abc123  ',
      });
    });
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith('validar_chave_pix_fornecedor', {
      p_chave_id: 'chave-1',
      p_video_validacao_ref: 'https://gravacoes/abc123',
    });
  });
});

describe('contrato com o banco', () => {
  it('os tipos de chave são exatamente os do CHECK da tabela', () => {
    expect([...TIPOS_CHAVE_PIX].sort()).toEqual(['CNPJ', 'CPF', 'EMAIL', 'EVP', 'PHONE']);
  });
  it('a chave de cache é a mesma que as mutations invalidam', () => {
    expect(CHAVES_PIX_QUERY_KEY).toBe('chaves-pix-fornecedor');
  });
});
