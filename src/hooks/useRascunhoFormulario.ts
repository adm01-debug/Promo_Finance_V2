import { useEffect, useRef, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { usePersistedState } from '@/lib/persisted-ui-state';
import { useAuth } from '@/hooks/useAuth';

const DEBOUNCE_MS = 800;

interface Rascunho<T> {
  valores: T;
  ts: number;
}

/**
 * Autosave de rascunho de formulário de lançamento (N-127). Enquanto o
 * dialog de criação está aberto e o form está sujo, grava os valores com
 * debounce de 800 ms em `rascunho:<tipo>:<empresa>:<usuário>`. Ao abrir de
 * novo com rascunho salvo, oferece "Recuperar" ou "Descartar". O chamador
 * limpa no sucesso do salvamento.
 *
 * Queda de conexão, 401 que troca a página ou fechar a aba deixam de zerar
 * o que foi digitado (WCAG 2.2 3.3.7 Redundant Entry).
 */
export function useRascunhoFormulario<T extends FieldValues>({
  tipo,
  form,
  ativo,
}: {
  tipo: string;
  form: UseFormReturn<T>;
  /** Dialog aberto em modo criação (edição não usa rascunho). */
  ativo: boolean;
}) {
  // Empresa do contexto: a troca de empresa re-renderiza e a chave muda junto.
  const { user, currentEmpresaId } = useAuth();
  // Ler o proxy no render assina o isDirty — sem isso o RHF não o calcula.
  void form.formState.isDirty;
  const chave = `rascunho:${tipo}:${currentEmpresaId ?? 'sem-empresa'}:${user?.id ?? 'anon'}`;
  const [salvo, setSalvo] = usePersistedState<Rascunho<T> | null>(chave, null);
  // Rascunho oferecido nesta abertura (null = nada a oferecer / já decidido).
  const [oferta, setOferta] = useState<number | null>(null);
  const salvoRef = useRef(salvo);
  useEffect(() => {
    salvoRef.current = salvo;
  }, [salvo]);

  // Ao abrir em modo criação, oferece o rascunho salvo.
  useEffect(() => {
    if (ativo) setOferta(salvoRef.current?.ts ?? null);
    else setOferta(null);
  }, [ativo, chave]);

  // Grava com debounce enquanto o form estiver sujo. Escrever sem responder
  // à oferta vale como "começar outro": o rascunho novo substitui o antigo.
  // Trocar de empresa cancela a gravação pendente (não vaza para a outra).
  useEffect(() => {
    if (!ativo) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = form.watch((valores) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (!form.formState.isDirty) return;
        setOferta(null);
        setSalvo({ valores: valores as T, ts: Date.now() });
      }, DEBOUNCE_MS);
    });
    return () => {
      if (timer) clearTimeout(timer);
      sub.unsubscribe();
    };
  }, [ativo, form, setSalvo, chave]);

  return {
    /** Data do rascunho a oferecer nesta abertura, ou null. */
    rascunhoEm: oferta,
    recuperar: () => {
      const r = salvoRef.current;
      setOferta(null);
      // keepDefaultValues: o form segue sujo e a guarda de não-salvos vale.
      if (r) form.reset(r.valores, { keepDefaultValues: true });
    },
    descartar: () => {
      setOferta(null);
      setSalvo(null);
    },
    /** Chamar no sucesso do salvamento. */
    limpar: () => {
      setOferta(null);
      setSalvo(null);
    },
  };
}
