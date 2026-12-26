/**
 * Testes — useBarramento (barramento de eventos, kit promo-tarefas).
 *
 * O que estes testes travam:
 *  1. Nada aqui pode usar `supabase.from`. As 5 tabelas do barramento são
 *     service_role-only e sem policy para `authenticated`: um `.from()` daria
 *     42501 em produção e a tela nasceria morta — foi exatamente assim que três
 *     telas do Departamento Pessoal ficaram quebradas sem ninguém notar.
 *  2. O limite enviado ao banco respeita o teto da RPC (LEAST(..., 500)).
 *  3. `status: 'todos'` vira `null` no argumento, não a string 'todos' (a RPC
 *     recusa status fora do CHECK com 22023).
 *  4. Erro da RPC é propagado, não engolido: a regra de negócio (somente admin,
 *     https, prefixo do env) mora no banco e a mensagem dele é o que a tela
 *     mostra.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: mockRpc },
}));

import {
  CHAVES_BARRAMENTO,
  STATUS_ENTREGA,
  TETO_LINHAS,
  useAtivarDestino,
  useBarramentoDestinos,
  useBarramentoEntradaErros,
  useBarramentoFila,
  useBarramentoResumo,
  useReenfileirarEntrega,
  useReprocessarEntrada,
  useSalvarDestino,
} from '../useBarramento';

vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: unknown) => opts,
  useMutation: (opts: unknown) => opts,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

beforeEach(() => {
  mockRpc.mockReset();
  mockFrom.mockReset();
  mockRpc.mockResolvedValue({ data: [], error: null });
});

describe('useBarramento — nunca toca a tabela direto', () => {
  it('toda leitura passa por RPC, nenhuma por supabase.from', async () => {
    await (useBarramentoResumo() as unknown as { queryFn: () => Promise<unknown> }).queryFn();
    await (useBarramentoDestinos() as unknown as { queryFn: () => Promise<unknown> }).queryFn();
    await (useBarramentoFila('todos') as unknown as { queryFn: () => Promise<unknown> }).queryFn();
    await (useBarramentoEntradaErros() as unknown as { queryFn: () => Promise<unknown> }).queryFn();
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockRpc.mock.calls.map((c) => c[0])).toEqual([
      'eventos_painel_resumo',
      'eventos_painel_destinos',
      'eventos_painel_fila',
      'eventos_painel_entrada_erros',
    ]);
  });

  it('toda escrita passa por RPC, nenhuma por supabase.from', async () => {
    mockRpc.mockResolvedValue({ data: 'ok', error: null });
    await (
      useReenfileirarEntrega() as unknown as { mutationFn: (v: unknown) => Promise<unknown> }
    ).mutationFn({ eventoId: 'e1', destino: 'd1' });
    await (
      useReprocessarEntrada() as unknown as { mutationFn: (v: unknown) => Promise<unknown> }
    ).mutationFn('e1');
    await (
      useSalvarDestino() as unknown as { mutationFn: (v: unknown) => Promise<unknown> }
    ).mutationFn({
      nome: 'd1',
      url: 'https://a.b',
      tipos: ['*'],
      segredo_env: 'PROMO_EVENTOS_D1',
    });
    await (
      useAtivarDestino() as unknown as { mutationFn: (v: unknown) => Promise<unknown> }
    ).mutationFn({
      nome: 'd1',
      ativo: false,
    });
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockRpc.mock.calls.map((c) => c[0])).toEqual([
      'eventos_painel_reenfileirar',
      'eventos_painel_reprocessar_entrada',
      'eventos_painel_destino_salvar',
      'eventos_painel_destino_ativar',
    ]);
  });
});

describe('useBarramentoFila — argumentos que a RPC aceita', () => {
  it("'todos' não envia p_status, porque a RPC recusa status fora do CHECK", async () => {
    await (useBarramentoFila('todos') as unknown as { queryFn: () => Promise<unknown> }).queryFn();
    expect(mockRpc).toHaveBeenCalledWith('eventos_painel_fila', {
      p_status: undefined,
      p_limite: 100,
    });
  });

  it('cada status do CHECK passa como ele mesmo', async () => {
    for (const s of STATUS_ENTREGA) {
      mockRpc.mockClear();
      await (useBarramentoFila(s) as unknown as { queryFn: () => Promise<unknown> }).queryFn();
      expect(mockRpc).toHaveBeenCalledWith('eventos_painel_fila', {
        p_status: s,
        p_limite: 100,
      });
    }
  });

  it('limite acima do teto da RPC é cortado antes de sair', async () => {
    await (
      useBarramentoFila('todos', 10_000) as unknown as { queryFn: () => Promise<unknown> }
    ).queryFn();
    expect(mockRpc).toHaveBeenCalledWith('eventos_painel_fila', {
      p_status: undefined,
      p_limite: TETO_LINHAS,
    });
    mockRpc.mockClear();
    await (
      useBarramentoEntradaErros(true, 10_000) as unknown as { queryFn: () => Promise<unknown> }
    ).queryFn();
    expect(mockRpc).toHaveBeenCalledWith('eventos_painel_entrada_erros', {
      p_resolvidos: true,
      p_limite: TETO_LINHAS,
    });
  });
});

describe('useBarramento — a recusa do banco chega à tela', () => {
  it('leitura propaga o erro em vez de devolver lista vazia', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'barramento: somente admin' } });
    await expect(
      (
        useBarramentoDestinos() as unknown as unknown as { queryFn: () => Promise<unknown> }
      ).queryFn()
    ).rejects.toMatchObject({ message: 'barramento: somente admin' });
  });

  it('escrita propaga a mensagem da regra de negócio do banco', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'barramento: a URL do destino precisa ser https (http só em localhost)' },
    });
    await expect(
      (
        useSalvarDestino() as unknown as unknown as { mutationFn: (v: unknown) => Promise<unknown> }
      ).mutationFn({
        nome: 'd1',
        url: 'http://exemplo.com',
        tipos: ['*'],
        segredo_env: 'PROMO_EVENTOS_D1',
      })
    ).rejects.toMatchObject({ message: expect.stringContaining('https') });
  });
});

describe('useBarramento — defaults e chaves de cache', () => {
  it('salvar manda ativo=true e max_tentativas=8 quando não vêm', async () => {
    mockRpc.mockResolvedValue({ data: 'd1', error: null });
    await (
      useSalvarDestino() as unknown as unknown as { mutationFn: (v: unknown) => Promise<unknown> }
    ).mutationFn({
      nome: ' d1 ',
      url: 'https://a.b',
      tipos: ['pagamento.solicitado'],
      segredo_env: 'PROMO_EVENTOS_D1',
    });
    expect(mockRpc).toHaveBeenCalledWith('eventos_painel_destino_salvar', {
      p_nome: ' d1 ',
      p_url: 'https://a.b',
      p_tipos: ['pagamento.solicitado'],
      p_segredo_env: 'PROMO_EVENTOS_D1',
      p_ativo: true,
      p_max_tentativas: 8,
    });
  });

  it('toda chave de cache começa por "barramento", para a invalidação pegar tudo', () => {
    const chaves = [
      CHAVES_BARRAMENTO.resumo,
      CHAVES_BARRAMENTO.destinos,
      CHAVES_BARRAMENTO.fila('morto'),
      CHAVES_BARRAMENTO.entradaErros(true),
    ];
    for (const c of chaves) expect(c[0]).toBe('barramento');
  });

  it('reprocessar devolve boolean, nunca o data cru', async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    await expect(
      (
        useReprocessarEntrada() as unknown as unknown as {
          mutationFn: (v: unknown) => Promise<unknown>;
        }
      ).mutationFn('e1')
    ).resolves.toBe(true);
    mockRpc.mockResolvedValue({ data: false, error: null });
    await expect(
      (
        useReprocessarEntrada() as unknown as unknown as {
          mutationFn: (v: unknown) => Promise<unknown>;
        }
      ).mutationFn('e1')
    ).resolves.toBe(false);
  });
});
