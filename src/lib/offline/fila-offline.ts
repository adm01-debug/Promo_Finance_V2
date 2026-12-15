/**
 * Fila offline de operações (UX-04).
 *
 * As mutações que precisam sobreviver a uma queda de conexão são enfileiradas
 * em IndexedDB e drenadas em ordem quando a rede volta. Cada item carrega uma
 * `chaveIdempotencia` para que o reenvio não duplique o registro no servidor.
 *
 * Degradação segura: sem IndexedDB (SSR, jsdom, modo privado) a fila devolve
 * vazio e as escritas são no-op — nunca finge que gravou.
 */

const DB_NAME = 'offline-sync';
const STORE = 'fila';
const DB_VERSION = 1;

export type TipoOperacaoOffline =
  | 'criar_meta'
  | 'atualizar_meta'
  | 'remover_meta'
  | 'atualizar_contato'
  | 'lancar_transacao'
  | 'generico';

export interface OperacaoOffline<T = unknown> {
  id: string;
  tipo: TipoOperacaoOffline;
  tabela: string;
  /** `insert`, `update` ou `delete` no Supabase. */
  acao: 'insert' | 'update' | 'delete';
  payload: T;
  /** Coluna e valor usados para localizar o registro em update/delete. */
  filtro?: { coluna: string; valor: string | number };
  chaveIdempotencia: string;
  criadoEm: number;
  tentativas: number;
  ultimoErro?: string;
}

export interface ResultadoDrenagem {
  processadas: number;
  falhas: number;
  restantes: number;
}

export type ExecutorOffline = (op: OperacaoOffline) => Promise<void>;

function temIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function abrir(): Promise<IDBDatabase | null> {
  if (!temIndexedDB()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
}

function transacionar<R>(
  modo: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<R>,
): Promise<R | null> {
  return abrir().then(
    (db) =>
      new Promise<R | null>((resolve) => {
        if (!db) return resolve(null);
        try {
          const tx = db.transaction(STORE, modo);
          const req = fn(tx.objectStore(STORE));
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => resolve(null);
          tx.oncomplete = () => db.close();
        } catch {
          resolve(null);
        }
      }),
  );
}

/** Chave estável para o servidor deduplicar um reenvio. */
export function criarChaveIdempotencia(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `off-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export type NovaOperacao = Omit<
  OperacaoOffline,
  'id' | 'criadoEm' | 'tentativas' | 'chaveIdempotencia'
> & {
  chaveIdempotencia?: string;
};

export async function enfileirarOperacao(op: NovaOperacao): Promise<OperacaoOffline | null> {
  const item: OperacaoOffline = {
    ...op,
    id: criarChaveIdempotencia(),
    chaveIdempotencia: op.chaveIdempotencia ?? criarChaveIdempotencia(),
    criadoEm: Date.now(),
    tentativas: 0,
  };
  const ok = await transacionar('readwrite', (store) => store.put(item));
  return ok === null ? null : item;
}

export async function listarOperacoesPendentes(): Promise<OperacaoOffline[]> {
  const itens = await transacionar('readonly', (store) => store.getAll());
  if (!Array.isArray(itens)) return [];
  return (itens as OperacaoOffline[]).sort((a, b) => a.criadoEm - b.criadoEm);
}

export async function contarOperacoesPendentes(): Promise<number> {
  return (await listarOperacoesPendentes()).length;
}

export async function removerOperacao(id: string): Promise<void> {
  await transacionar('readwrite', (store) => store.delete(id));
}

async function registrarFalha(op: OperacaoOffline, erro: unknown): Promise<void> {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  await transacionar('readwrite', (store) =>
    store.put({ ...op, tentativas: op.tentativas + 1, ultimoErro: mensagem }),
  );
}

export async function limparFilaOffline(): Promise<void> {
  await transacionar('readwrite', (store) => store.clear());
}

/**
 * Envia os itens pendentes, em ordem de criação, um por vez.
 * Item que falha permanece na fila (com `tentativas` e `ultimoErro`) para o
 * próximo ciclo — nada é descartado silenciosamente.
 */
export async function drenarFilaOffline(executor: ExecutorOffline): Promise<ResultadoDrenagem> {
  const pendentes = await listarOperacoesPendentes();
  let processadas = 0;
  let falhas = 0;

  for (const op of pendentes) {
    try {
      await executor(op);
      await removerOperacao(op.id);
      processadas += 1;
    } catch (erro) {
      await registrarFalha(op, erro);
      falhas += 1;
    }
  }

  const restantes = await contarOperacoesPendentes();
  return { processadas, falhas, restantes };
}
