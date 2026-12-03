import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { getListIndex, saveListIndex } from '@/lib/scrollMemory';

interface ScrollableList {
  scrollToRow: (config: { index: number; align?: 'start' }) => void;
}

/**
 * Adapta um virtualizer do `@tanstack/react-virtual` à interface que este hook
 * espera (react-window). As duas listas longas do sistema usam bibliotecas
 * diferentes — /movimentacoes é react-window, a conciliação é
 * @tanstack/react-virtual — e só o nome do método difere.
 */
export function virtualizerComoLista(virtualizer: {
  scrollToIndex: (index: number, opts?: { align?: 'start' | 'center' | 'end' | 'auto' }) => void;
}): { current: ScrollableList } {
  return {
    current: {
      scrollToRow: ({ index, align }) =>
        virtualizer.scrollToIndex(index, { align: align ?? 'start' }),
    },
  };
}

/**
 * Restauração de scroll de lista virtualizada (react-window) no Voltar.
 * O NavigationTracker só restaura window.scrollY; listas longas rolam no
 * próprio container. Guarda por location.key o primeiro índice visível e,
 * em navegação POP, devolve a lista a ele com scrollToRow.
 *
 * Uso: passar o callback retornado como `onRowsRendered` do <List>.
 * `enabled=false` (ex.: deep-link com ?highlight) deixa o scroll para quem
 * já cuida dele.
 */
export function useVirtualListScrollRestoration(
  listId: string,
  listRef: RefObject<ScrollableList | null>,
  rowCount: number,
  enabled = true
) {
  const { key } = useLocation();
  const navigationType = useNavigationType();
  // Entrada cuja restauração já foi resolvida. Até lá não grava: o primeiro
  // render da lista (índice 0) apagaria o índice salvo antes de restaurar.
  const settledKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (settledKeyRef.current === key) return;
    const saved = navigationType === 'POP' ? getListIndex(key, listId) : undefined;
    if (saved === undefined || !enabled) {
      settledKeyRef.current = key;
      return;
    }
    // Espera os dados chegarem e a lista virtualizada montar.
    if (rowCount === 0 || !listRef.current) return;
    listRef.current.scrollToRow({ index: Math.min(saved, rowCount - 1), align: 'start' });
    settledKeyRef.current = key;
  }, [key, navigationType, listId, listRef, rowCount, enabled]);

  return useCallback(
    ({ startIndex }: { startIndex: number }) => {
      if (settledKeyRef.current !== key) return;
      saveListIndex(key, listId, startIndex);
    },
    [key, listId]
  );
}
