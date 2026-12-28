import { useRef, type RefObject } from 'react';

/**
 * Foco de um diálogo do Radix aberto sem Trigger: guarda quem abriu e devolve o foco a ele ao
 * fechar. Sem isto o Radix procura o Trigger, não acha, e o foco se perde na página.
 */
export function useDevolveFoco(primeiro?: RefObject<HTMLElement | null>) {
  const quemAbriu = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: (e: Event) => {
      quemAbriu.current = document.activeElement as HTMLElement | null;
      if (primeiro) {
        e.preventDefault();
        primeiro.current?.focus();
      }
    },
    onCloseAutoFocus: (e: Event) => {
      e.preventDefault();
      if (quemAbriu.current?.isConnected) quemAbriu.current.focus();
    },
  };
}
