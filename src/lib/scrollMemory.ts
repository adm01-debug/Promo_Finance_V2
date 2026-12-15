/**
 * Memória de scroll por entrada do histórico (location.key), usada pelo
 * NavigationTracker para restaurar a posição em navegação POP (Voltar).
 *
 * - Espelhada em sessionStorage: sobrevive ao reload da aba (o
 *   react-router guarda location.key em history.state, então a mesma
 *   entrada volta com a mesma key depois de recarregar).
 * - LRU limitada a MAX_ENTRIES keys: sessões longas não crescem sem fim.
 * - Além do window.scrollY, guarda o índice do primeiro item visível de
 *   listas virtualizadas (o scroll delas é do container, não da janela).
 */

export const SCROLL_MEMORY_STORAGE_KEY = 'nav_scroll_positions';
export const SCROLL_MEMORY_MAX_ENTRIES = 30;

interface ScrollEntry {
  y?: number;
  lists?: Record<string, number>;
}

const memory = new Map<string, ScrollEntry>();
let hydrated = false;

function hydrate() {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = sessionStorage.getItem(SCROLL_MEMORY_STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    for (const entry of parsed) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string') continue;
      const value: unknown = entry[1];
      if (!value || typeof value !== 'object') continue;
      const { y, lists } = value as ScrollEntry;
      const clean: ScrollEntry = {};
      if (typeof y === 'number' && Number.isFinite(y)) clean.y = y;
      if (lists && typeof lists === 'object') {
        clean.lists = Object.fromEntries(
          Object.entries(lists).filter(([, i]) => Number.isInteger(i) && i >= 0)
        );
      }
      memory.set(entry[0], clean);
    }
    prune();
  } catch {
    // Storage indisponível ou JSON corrompido: segue só em memória.
  }
}

function prune() {
  while (memory.size > SCROLL_MEMORY_MAX_ENTRIES) {
    const oldest = memory.keys().next().value;
    if (oldest === undefined) break;
    memory.delete(oldest);
  }
}

/** Atualiza a entrada e a torna a mais recente (LRU). */
function touch(key: string, patch: (entry: ScrollEntry) => ScrollEntry) {
  hydrate();
  const prev = memory.get(key) ?? {};
  memory.delete(key);
  memory.set(key, patch(prev));
  prune();
}

/** Grava a posição da janela para a entrada do histórico. */
export function saveScrollPosition(key: string, y: number) {
  touch(key, (e) => ({ ...e, y }));
}

export function getScrollPosition(key: string): number | undefined {
  hydrate();
  return memory.get(key)?.y;
}

/** Grava o primeiro índice visível da lista virtualizada `listId` na entrada. */
export function saveListIndex(key: string, listId: string, index: number) {
  touch(key, (e) => ({ ...e, lists: { ...e.lists, [listId]: index } }));
}

export function getListIndex(key: string, listId: string): number | undefined {
  hydrate();
  const lists = memory.get(key)?.lists;
  return lists && Object.prototype.hasOwnProperty.call(lists, listId) ? lists[listId] : undefined;
}

/** Espelha a memória em sessionStorage (chamado ao sair da entrada e no pagehide). */
export function persistScrollPositions() {
  hydrate();
  try {
    sessionStorage.setItem(SCROLL_MEMORY_STORAGE_KEY, JSON.stringify([...memory]));
  } catch {
    // Quota/privado: a restauração em memória continua valendo.
  }
}

/** Só para testes: zera memória e força nova leitura do storage. */
export function __resetScrollMemoryForTests() {
  memory.clear();
  hydrated = false;
}
