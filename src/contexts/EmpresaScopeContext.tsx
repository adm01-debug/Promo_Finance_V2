/**
 * EmpresaScopeContext — Escopo multi-empresa do grupo econômico.
 *
 * Substitui o modelo "uma empresa ativa por vez" por:
 *  - scopeMode 'consolidated': usuário vê dados de várias empresas ao mesmo tempo
 *  - scopeMode 'focused':      usuário foca em UMA empresa (similar ao legado)
 *
 * Retrocompatibilidade: expõe `currentEmpresaId` derivado
 * (focusedEmpresaId quando focused, primeiro selecionado quando consolidated)
 * e mantém o mesmo localStorage key usado pelo `getCurrentEmpresaId()` legado,
 * de modo que hooks ainda não migrados continuam funcionando.
 *
 * N-188: o escopo ativo é por aba (sessionStorage). O localStorage só semeia
 * a primeira carga de uma aba nova e só é gravado pela aba em que o usuário
 * trocou — comparar Matriz e Filial em duas abas não mistura os números.
 */
import { useEffect, useMemo, useRef, useState, useCallback, type ReactNode } from 'react';
import { useUserEmpresas } from '@/hooks/useUserEmpresas';
import { navigateWithUnsavedGuard, textoTrocaEmpresa } from '@/lib/unsaved-guard';
import {
  EmpresaScopeContext,
  type ScopeMode,
  type EmpresaScopeContextValue,
} from './useEmpresaScope';

const LEGACY_KEY = 'pf:current-empresa-id';
const SCOPE_KEY = 'pf:empresa-scope-v1';

interface PersistedScope {
  mode: ScopeMode;
  selectedIds: string[];
  focusedId: string | null;
}

function loadPersisted(): PersistedScope | null {
  try {
    // Escopo desta aba primeiro; aba nova herda o último escolhido.
    const raw = sessionStorage.getItem(SCOPE_KEY) ?? localStorage.getItem(SCOPE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedScope>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      mode: parsed.mode === 'focused' ? 'focused' : 'consolidated',
      selectedIds: Array.isArray(parsed.selectedIds)
        ? parsed.selectedIds.filter((x): x is string => typeof x === 'string')
        : [],
      focusedId: typeof parsed.focusedId === 'string' ? parsed.focusedId : null,
    };
  } catch {
    return null;
  }
}

function persist(state: PersistedScope, trocaDoUsuario: boolean) {
  try {
    const raw = JSON.stringify(state);
    sessionStorage.setItem(SCOPE_KEY, raw);
    if (trocaDoUsuario) localStorage.setItem(SCOPE_KEY, raw);
  } catch {
    /* storage indisponível – ignorar */
  }
}

function syncLegacyKey(currentId: string | null, trocaDoUsuario: boolean) {
  try {
    // getCurrentEmpresaId() lê a chave da aba antes da global.
    if (currentId) sessionStorage.setItem(LEGACY_KEY, currentId);
    else sessionStorage.removeItem(LEGACY_KEY);
    // Global só na aba que trocou: semente para abas novas.
    if (trocaDoUsuario) {
      if (currentId) localStorage.setItem(LEGACY_KEY, currentId);
      else localStorage.removeItem(LEGACY_KEY);
    }
  } catch {
    /* ignore */
  }

  // Sem isso, AuthProvider (useAuth().currentEmpresaId — consumido por ~28
  // hooks/páginas) e os listeners de 'sync-financial-filters' (BankAccountSwitcher,
  // useContasPagarLogic, useContasReceberLogic) nunca ficam sabendo que o escopo
  // mudou: eles só reagem a estes eventos, disparados historicamente apenas pelo
  // setCurrentEmpresaId() legado (useUserEmpresas.ts) — que o EmpresaScopeBar não
  // chama mais. Mesmos eventos/shape do legado, para os listeners existentes
  // funcionarem sem alteração.
  window.dispatchEvent(
    new CustomEvent('current-empresa-changed', {
      detail: currentId,
      bubbles: true,
      composed: true,
    })
  );
  window.dispatchEvent(
    new CustomEvent('sync-financial-filters', {
      detail: { empresaId: currentId },
      bubbles: true,
      composed: true,
    })
  );
}
export function EmpresaScopeProvider({ children }: { children: ReactNode }) {
  const { data: vinculos = [], isLoading } = useUserEmpresas();

  const [mode, setModeState] = useState<ScopeMode>(() => loadPersisted()?.mode ?? 'consolidated');
  const [selectedIds, setSelectedIdsState] = useState<string[]>(
    () => loadPersisted()?.selectedIds ?? []
  );
  const [focusedId, setFocusedIdState] = useState<string | null>(() => {
    const persisted = loadPersisted();
    if (persisted?.focusedId) return persisted.focusedId;
    // fallback: ID legado salvo pelo EmpresaSwitcher antigo
    try {
      return sessionStorage.getItem(LEGACY_KEY) ?? localStorage.getItem(LEGACY_KEY);
    } catch {
      return null;
    }
  });

  // Reconciliação quando os vínculos chegam: garantir que IDs em escopo são válidos
  useEffect(() => {
    if (isLoading || vinculos.length === 0) return;
    const validIds = new Set(vinculos.map((v) => v.empresa_id));

    setSelectedIdsState((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      // Se vazio, seleciona todas (default consolidado)
      if (filtered.length === 0) return vinculos.map((v) => v.empresa_id);
      return filtered;
    });

    setFocusedIdState((prev) => {
      if (prev && validIds.has(prev)) return prev;
      // fallback: empresa padrão ou primeira
      const def = vinculos.find((v) => v.is_default) ?? vinculos[0];
      return def?.empresa_id ?? null;
    });
  }, [vinculos, isLoading]);

  // Marca o commit causado por ação do usuário nesta aba (não reconciliação
  // nem carga inicial): só ele grava as chaves globais do localStorage.
  const trocaDoUsuarioRef = useRef(false);

  // Persistência
  useEffect(() => {
    persist({ mode, selectedIds, focusedId }, trocaDoUsuarioRef.current);
  }, [mode, selectedIds, focusedId]);

  // Valor derivado: IDs em escopo de fato
  const ids = useMemo(
    () => (mode === 'focused' && focusedId ? [focusedId] : selectedIds),
    [mode, focusedId, selectedIds]
  );

  const currentEmpresaId = useMemo(
    () => (mode === 'focused' ? focusedId : (ids[0] ?? null)),
    [mode, focusedId, ids]
  );

  // Sincroniza chave legada para hooks ainda não migrados
  useEffect(() => {
    syncLegacyKey(currentEmpresaId, trocaDoUsuarioRef.current);
  }, [currentEmpresaId]);

  // Declarado depois dos efeitos de persistência: zera a marca ao fim do commit.
  useEffect(() => {
    trocaDoUsuarioRef.current = false;
  });

  const scopedEmpresas = useMemo(
    () => vinculos.filter((v) => ids.includes(v.empresa_id)),
    [vinculos, ids]
  );

  // N-123: toda ação que muda a empresa dos dados (currentEmpresaId, lida pelos
  // hooks financeiros) passa pela guarda de não salvos. Centralizado aqui para
  // cobrir todos os caminhos (barra de escopo, sidebar, Múltiplas/Focado,
  // desmarcar/selecionar todas) - ações que mantêm a empresa seguem direto.
  const trocarComGuarda = useCallback(
    (
      next: { mode: ScopeMode; focusedId: string | null; selectedIds: string[] },
      aplicarEstado: () => void
    ) => {
      const aplicar = () => {
        trocaDoUsuarioRef.current = true;
        aplicarEstado();
      };
      const proxima = next.mode === 'focused' ? next.focusedId : (next.selectedIds[0] ?? null);
      if (proxima === currentEmpresaId) return aplicar();
      const atual = vinculos.find((v) => v.empresa_id === currentEmpresaId)?.empresa;
      navigateWithUnsavedGuard(
        aplicar,
        textoTrocaEmpresa(atual?.nome_fantasia || atual?.razao_social || undefined)
      );
    },
    [currentEmpresaId, vinculos]
  );

  const setMode = useCallback(
    (next: ScopeMode) => {
      trocarComGuarda({ mode: next, focusedId, selectedIds }, () => setModeState(next));
    },
    [trocarComGuarda, focusedId, selectedIds]
  );

  const setSelectedIds = useCallback(
    (next: string[]) => {
      const unicos = Array.from(new Set(next));
      trocarComGuarda({ mode, focusedId, selectedIds: unicos }, () => setSelectedIdsState(unicos));
    },
    [trocarComGuarda, mode, focusedId]
  );

  const toggleEmpresa = useCallback(
    (empresaId: string) => {
      let next: string[];
      if (selectedIds.includes(empresaId)) {
        // Guarda: nunca permitir escopo vazio — bloqueia desmarcar a última.
        if (selectedIds.length === 1) return;
        next = selectedIds.filter((id) => id !== empresaId);
      } else {
        next = [...selectedIds, empresaId];
      }
      trocarComGuarda({ mode, focusedId, selectedIds: next }, () => setSelectedIdsState(next));
    },
    [trocarComGuarda, mode, focusedId, selectedIds]
  );

  const selectAll = useCallback(() => {
    const next = vinculos.map((v) => v.empresa_id);
    trocarComGuarda({ mode, focusedId, selectedIds: next }, () => setSelectedIdsState(next));
  }, [trocarComGuarda, vinculos, mode, focusedId]);

  const focusEmpresa = useCallback(
    (empresaId: string) => {
      trocarComGuarda({ mode: 'focused', focusedId: empresaId, selectedIds }, () => {
        setFocusedIdState(empresaId);
        setModeState('focused');
      });
    },
    [trocarComGuarda, selectedIds]
  );

  const value: EmpresaScopeContextValue = {
    mode,
    ids,
    isConsolidated: mode === 'consolidated' && ids.length > 1,
    currentEmpresaId,
    availableEmpresas: vinculos,
    scopedEmpresas,
    isLoading,
    setMode,
    toggleEmpresa,
    setSelectedIds,
    selectAll,
    focusEmpresa,
  };

  return <EmpresaScopeContext.Provider value={value}>{children}</EmpresaScopeContext.Provider>;
}
