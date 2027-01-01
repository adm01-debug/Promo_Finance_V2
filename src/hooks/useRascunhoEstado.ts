import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';

const DEBOUNCE_MS = 800;

interface Rascunho<T> {
  valores: T;
  ts: number;
}

function ler<T>(chave: string): Rascunho<T> | null {
  try {
    return JSON.parse(window.localStorage.getItem(chave) ?? 'null') as Rascunho<T> | null;
  } catch {
    return null;
  }
}

function gravar<T>(chave: string, valores: T) {
  try {
    window.localStorage.setItem(chave, JSON.stringify({ valores, ts: Date.now() }));
  } catch {
    /* sem espaço ou modo privado: segue sem rascunho */
  }
}

/**
 * Rascunho automático (N-127) para formulário em `useState`, sem react-hook-form.
 * Mesma regra de `useRascunhoFormulario`. Grava direto no navegador porque o
 * formulário some da tela no envio, antes de se saber se deu certo.
 */
export function useRascunhoEstado<T>({
  tipo,
  valores,
  sujo,
  ativo,
}: {
  tipo: string;
  valores: T;
  sujo: boolean;
  ativo: boolean;
}) {
  const { user, currentEmpresaId } = useAuth();
  // Fixa na abertura: o rascunho fica na empresa em que começou.
  const [chave] = useState(
    () => `rascunho:${tipo}:${currentEmpresaId ?? 'sem-empresa'}:${user?.id ?? 'anon'}`
  );
  const [oferta, setOferta] = useState(() => (ativo ? ler<T>(chave) : null));

  useEffect(() => {
    if (!ativo || !sujo) return;
    const timer = setTimeout(() => {
      setOferta(null);
      gravar(chave, valores);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [ativo, sujo, valores, chave]);

  const limpar = () => {
    setOferta(null);
    try {
      window.localStorage.removeItem(chave);
    } catch {
      /* idem */
    }
  };

  return {
    /** Rascunho a oferecer nesta abertura, ou null. */
    oferta,
    /** Fecha a oferta sem apagar o que está guardado. */
    aceitar: () => setOferta(null),
    /** Guarda já, sem esperar o intervalo. */
    guardar: () => {
      if (ativo) gravar(chave, valores);
    },
    limpar,
  };
}
