import { useCallback, useEffect, useState } from 'react';

function lerDoStorage<T>(key: string, initial: T): T {
  if (typeof window === 'undefined') return initial;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return initial;
    return JSON.parse(raw) as T;
  } catch {
    return initial;
  }
}

/**
 * Hook utilitário para persistir um pequeno estado de UI no localStorage.
 * Tolerante a JSON inválido / storage indisponível (modo privado, SSR, etc.).
 *
 * Quando a `key` muda (ex.: troca de empresa numa chave por empresa), o
 * valor é relido da chave nova antes de qualquer gravação — senão o valor
 * da chave antiga sobrescreveria o que estava salvo na nova.
 */
export function usePersistedState<T>(
  key: string,
  initial: T
): [T, (v: T | ((prev: T) => T)) => void] {
  const [estado, setEstado] = useState(() => ({ key, value: lerDoStorage(key, initial) }));
  let value = estado.value;
  if (estado.key !== key) {
    // Atualização durante o render: o React refaz o render antes do commit,
    // então o efeito de gravação já vê o valor da chave nova.
    value = lerDoStorage(key, initial);
    setEstado({ key, value });
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore quota / privacy errors */
    }
  }, [key, value]);

  const set = useCallback((v: T | ((prev: T) => T)) => {
    setEstado((prev) => ({
      key: prev.key,
      value: typeof v === 'function' ? (v as (p: T) => T)(prev.value) : v,
    }));
  }, []);

  return [value, set];
}
