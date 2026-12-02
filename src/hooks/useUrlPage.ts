import { useCallback, useLayoutEffect, useRef } from 'react';
import type { SetStateAction } from 'react';
import { useSearchParams } from 'react-router-dom';

const DEFAULT_PAGE = 1;

function parsePage(raw: string | null): number {
  if (raw === null || !/^\d+$/.test(raw)) return DEFAULT_PAGE;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 ? n : DEFAULT_PAGE;
}

/**
 * Página da listagem sincronizada com a URL (`?page=7`), no molde de
 * useUrlTab: Voltar do detalhe devolve a página certa e o link enviado ao
 * contador abre nela. A página 1 (default) não aparece na URL; valor
 * inválido cai em 1.
 *
 * Drop-in de `useState(1)`: aceita valor ou updater. Ir para outra página
 * empilha no histórico; voltar à 1 (reset por filtro) só substitui a
 * entrada, para não poluir o Voltar a cada tecla da busca.
 */
export function useUrlPage(param = 'page') {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePage(searchParams.get(param));

  // Refs com o valor mais recente: há chamadores que guardam setPage em
  // efeito montado uma vez (listener de 'sync-financial-filters').
  const pageRef = useRef(page);
  const setParamsRef = useRef(setSearchParams);
  useLayoutEffect(() => {
    pageRef.current = page;
    setParamsRef.current = setSearchParams;
  }, [page, setSearchParams]);

  // opts.replace: correção sem nova entrada no histórico (ex.: página além do
  // total, vinda de link ou do Voltar com filtro aplicado).
  const setPage = useCallback(
    (action: SetStateAction<number>, opts?: { replace?: boolean }) => {
      const base = pageRef.current;
      const next = typeof action === 'function' ? action(base) : action;
      const normalized = Number.isSafeInteger(next) && next >= 1 ? next : DEFAULT_PAGE;
      if (normalized === base) return;
      pageRef.current = normalized;
      setParamsRef.current(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (normalized === DEFAULT_PAGE) params.delete(param);
          else params.set(param, String(normalized));
          return params;
        },
        { replace: opts?.replace ?? normalized === DEFAULT_PAGE }
      );
    },
    [param]
  );

  return [page, setPage] as const;
}
