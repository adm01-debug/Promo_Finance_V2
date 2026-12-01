/**
 * Memória de scroll por entrada do histórico (location.key), usada pelo
 * NavigationTracker para restaurar a posição em navegação POP (Voltar).
 *
 * - Espelhada em sessionStorage: sobrevive ao reload da aba (o
 *   react-router guarda location.key em history.state, então a mesma
 *   entrada volta com a mesma key depois de recarregar).
 * - LRU limitada a MAX_ENTRIES keys: sessões longas não crescem sem fim.
 */

export const SCROLL_MEMORY_STORAGE_KEY = 'nav_scroll_positions';
export const SCROLL_MEMORY_MAX_ENTRIES = 30;

const memory = new Map<string, number>();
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
      if (
        Array.isArray(entry) &&
        typeof entry[0] === 'string' &&
        typeof entry[1] === 'number' &&
        Number.isFinite(entry[1])
      ) {
        memory.set(entry[0], entry[1]);
      }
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

/** Grava a posição da entrada e a torna a mais recente (LRU). */
export function saveScrollPosition(key: string, y: number) {
  hydrate();
  memory.delete(key);
  memory.set(key, y);
  prune();
}

export function getScrollPosition(key: string): number | undefined {
  hydrate();
  return memory.get(key);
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
