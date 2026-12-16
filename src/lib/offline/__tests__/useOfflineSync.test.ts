import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const supabaseMock = { from: vi.fn() };
vi.mock('@/integrations/supabase/client', () => ({ supabase: supabaseMock }));

type Executar = (typeof import('@/hooks/useOfflineSync'))['executarOperacaoOffline'];
type Listar = (typeof import('@/lib/offline/fila-offline'))['listarOperacoesPendentes'];
type Drenar = (typeof import('@/lib/offline/fila-offline'))['drenarFilaOffline'];

let executarOperacaoOffline: Executar;
let listarOperacoesPendentes: Listar;
let drenarFilaOffline: Drenar;

const base = {
  tipo: 'criar_meta' as const,
  tabela: 'metas_financeiras',
  acao: 'insert' as const,
  payload: { titulo: 'Meta', valor_meta: 100 },
  criadoEm: Date.now(),
  tentativas: 0,
};

/** Stub mínimo de IDB: store em memória, cobrindo o contrato usado pela fila. */
function instalarIndexedDBFalso(persistente: Map<string, unknown>) {
  const fazerRequest = (run: () => unknown) => {
    const req: Record<string, unknown> = {
      onsuccess: null,
      onerror: null,
      result: undefined,
    };
    setTimeout(() => {
      req.result = run();
      (req.onsuccess as (() => void) | null)?.();
    }, 0);
    return req;
  };

  const store = {
    put: (valor: { id: string }) =>
      fazerRequest(() => {
        persistente.set(valor.id, valor);
        return valor.id;
      }),
    delete: (id: string) =>
      fazerRequest(() => {
        persistente.delete(id);
        return undefined;
      }),
    getAll: () => fazerRequest(() => [...persistente.values()]),
    clear: () =>
      fazerRequest(() => {
        persistente.clear();
        return undefined;
      }),
  };

  const db = {
    objectStoreNames: { contains: () => true },
    transaction: () => ({
      objectStore: () => store,
      oncomplete: null as (() => void) | null,
    }),
    close: () => {},
  };

  (globalThis as unknown as { indexedDB: unknown }).indexedDB = {
    open: () => {
      const req: Record<string, unknown> = {
        onsuccess: null,
        onupgradeneeded: null,
        onerror: null,
      };
      setTimeout(() => (req.onsuccess as (() => void) | null)?.(), 0);
      req.result = db;
      return req;
    },
  };
}

describe('fila offline (UX-04)', () => {
  beforeEach(async () => {
    vi.resetModules();
    supabaseMock.from.mockReset();
    delete (globalThis as unknown as { indexedDB?: unknown }).indexedDB;
    ({ executarOperacaoOffline } = await import('@/hooks/useOfflineSync'));
    ({ listarOperacoesPendentes, drenarFilaOffline } = await import('@/lib/offline/fila-offline'));
  });

  afterEach(() => {
    delete (globalThis as unknown as { indexedDB?: unknown }).indexedDB;
  });

  describe('executarOperacaoOffline', () => {
    it('executa insert na tabela permitida', async () => {
      const insert = vi.fn().mockResolvedValue({ error: null });
      supabaseMock.from.mockReturnValue({ insert });

      await executarOperacaoOffline({ ...base, id: '1', chaveIdempotencia: 'k1' });

      expect(supabaseMock.from).toHaveBeenCalledWith('metas_financeiras');
      expect(insert).toHaveBeenCalledWith({ titulo: 'Meta', valor_meta: 100 });
    });

    it('propaga erro do Supabase para o item voltar para a fila', async () => {
      supabaseMock.from.mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: { message: 'RLS bloqueou' } }),
      });

      await expect(
        executarOperacaoOffline({ ...base, id: '2', chaveIdempotencia: 'k2' })
      ).rejects.toThrow('RLS bloqueou');
    });

    it('recusa tabela fora da lista permitida sem tocar no Supabase', async () => {
      await expect(
        executarOperacaoOffline({
          ...base,
          id: '3',
          chaveIdempotencia: 'k3',
          tipo: 'generico',
          tabela: 'usuarios_roles',
          acao: 'delete',
        })
      ).rejects.toThrow('nao suportada');
      expect(supabaseMock.from).not.toHaveBeenCalled();
    });

    it('update/delete sem filtro falham explicitamente', async () => {
      await expect(
        executarOperacaoOffline({
          ...base,
          id: '4',
          chaveIdempotencia: 'k4',
          acao: 'update',
          payload: { valor_meta: 1 },
        })
      ).rejects.toThrow('sem filtro');
    });
  });

  describe('persistência e drenagem', () => {
    it('degrada com segurança quando IndexedDB não existe (jsdom)', async () => {
      await expect(listarOperacoesPendentes()).resolves.toEqual([]);
      await expect(drenarFilaOffline(async () => {})).resolves.toEqual({
        processadas: 0,
        falhas: 0,
        restantes: 0,
      });
    });

    it('drena em ordem, remove o que deu certo e mantém a falha para o próximo ciclo', async () => {
      const store = new Map<string, unknown>();
      instalarIndexedDBFalso(store);
      const { enfileirarOperacao } = await import('@/lib/offline/fila-offline');

      const a = await enfileirarOperacao({
        tipo: 'criar_meta',
        tabela: 'metas_financeiras',
        acao: 'insert',
        payload: { n: 1 },
        criadoEm: 1,
      });
      await enfileirarOperacao({
        tipo: 'criar_meta',
        tabela: 'metas_financeiras',
        acao: 'insert',
        payload: { n: 2 },
        criadoEm: 2,
      });

      expect(store.size).toBe(2);
      expect(a?.chaveIdempotencia).toBeTruthy();

      const executadas: number[] = [];
      const resultado = await drenarFilaOffline(async (op) => {
        const n = (op.payload as { n: number }).n;
        if (n === 2) throw new Error('falhou');
        executadas.push(n);
      });

      expect(executadas).toEqual([1]);
      expect(resultado).toEqual({ processadas: 1, falhas: 1, restantes: 1 });

      const restantes = await listarOperacoesPendentes();
      expect(restantes).toHaveLength(1);
      expect(restantes[0].payload).toEqual({ n: 2 });
      expect(restantes[0].tentativas).toBe(1);
      expect(restantes[0].ultimoErro).toBe('falhou');
    });
  });
});
