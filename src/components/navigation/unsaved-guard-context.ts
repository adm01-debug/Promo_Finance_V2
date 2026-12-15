import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { registerStepBackHandler } from '@/lib/unsaved-guard';

export interface UnsavedGuardContextValue {
  /** Marca a tela atual como com alterações não salvas. */
  setDirty: (dirty: boolean) => void;
}

export const UnsavedGuardContext = createContext<UnsavedGuardContextValue>({
  setDirty: () => {},
});

/**
 * Marca a página como tendo alterações não salvas. Enquanto `dirty`:
 * - cliques em links internos (`<a href="/...">`) pedem confirmação;
 * - Voltar do browser/swipe pede confirmação (sentinela de histórico);
 * - fechar/recarregar a aba mostra o aviso nativo (beforeunload).
 */
export function useUnsavedChangesGuard(dirty: boolean): void {
  const { setDirty } = useContext(UnsavedGuardContext);
  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);
}

/**
 * Voltar do browser/swipe dentro de um wizard em dialog recua um passo
 * em vez de fechar o fluxo inteiro (N-125). Devolve a ref de callback a
 * pôr no DialogContent (o elemento `role="dialog"`; o portal do Radix só
 * o monta depois do primeiro commit, por isso callback e não RefObject).
 * `onStepBack` recua e devolve true, ou false no primeiro passo (aí o
 * Voltar fecha o dialog como antes).
 */
export function useStepBackHandler(
  enabled: boolean,
  onStepBack: () => boolean
): (el: HTMLElement | null) => void {
  const handlerRef = useRef(onStepBack);
  useEffect(() => {
    handlerRef.current = onStepBack;
  });
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!enabled || !el) return;
    return registerStepBackHandler(el, () => handlerRef.current());
  }, [enabled, el]);
  return setEl;
}
