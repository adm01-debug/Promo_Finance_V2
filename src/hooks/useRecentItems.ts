/**
 * Hook para gerenciar itens recentes e favoritos
 * Armazena navegação do usuário para acesso rápido
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';

interface RecentItem {
  path: string;
  label: string;
  timestamp: number;
}

interface FavoriteItem {
  path: string;
  label: string;
}

// N-196: as chaves antigas eram globais e misturavam os recentes de todas as
// empresas do grupo. Agora cada empresa tem a sua lista; "sem empresa" (escopo
// consolidado) continua em chave própria. As chaves antigas são migradas na
// primeira leitura e removidas, para que a primeira lista por empresa não
// comece vazia.
const LEGACY_RECENT_KEY = 'promo-recent-items';
const LEGACY_FAVORITES_KEY = 'promo-favorite-items';
const RECENT_KEY_PREFIX = 'promo-recent-items';
const FAVORITES_KEY_PREFIX = 'promo-favorite-items';
const SEM_EMPRESA = 'sem-empresa';
const MAX_RECENT = 5;

export function recentesKey(empresaId?: string | null): string {
  return `${RECENT_KEY_PREFIX}:${empresaId || SEM_EMPRESA}`;
}

export function favoritosKey(empresaId?: string | null): string {
  return `${FAVORITES_KEY_PREFIX}:${empresaId || SEM_EMPRESA}`;
}

function lerLista<T>(key: string, legacyKey: string): T[] {
  const raw = localStorage.getItem(key) ?? localStorage.getItem(legacyKey);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('formato inesperado');
    return parsed as T[];
  } catch {
    localStorage.removeItem(key);
    localStorage.removeItem(legacyKey);
    return [];
  }
}

export function useRecentItems() {
  // Escopo por empresa (N-196). Fora do EmpresaGuard (ex.: /auth) o valor é
  // null e a lista cai na chave "sem-empresa", sem quebrar.
  const { currentEmpresaId } = useAuth();
  const recentKey = useMemo(() => recentesKey(currentEmpresaId), [currentEmpresaId]);
  const favoritesKey = useMemo(() => favoritosKey(currentEmpresaId), [currentEmpresaId]);

  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [favoriteItems, setFavoriteItems] = useState<FavoriteItem[]>([]);

  // Recarrega quando a empresa ativa muda: a lista da empresa anterior não
  // pode vazar para a nova.
  useEffect(() => {
    setRecentItems(lerLista<RecentItem>(recentKey, LEGACY_RECENT_KEY));
    setFavoriteItems(lerLista<FavoriteItem>(favoritesKey, LEGACY_FAVORITES_KEY));
  }, [recentKey, favoritesKey]);

  // Add item to recent
  const addRecentItem = useCallback(
    (path: string, label: string) => {
      // Skip dashboard and common routes
      if (path === '/' || path === '/auth') return;

      setRecentItems((prev) => {
        // Remove if already exists
        const filtered = prev.filter((item) => item.path !== path);

        // Add to front
        const updated = [{ path, label, timestamp: Date.now() }, ...filtered].slice(0, MAX_RECENT);

        localStorage.setItem(recentKey, JSON.stringify(updated));
        return updated;
      });
    },
    [recentKey]
  );

  // Toggle favorite
  const toggleFavorite = useCallback(
    (path: string, label: string) => {
      setFavoriteItems((prev) => {
        const exists = prev.some((item) => item.path === path);

        let updated: FavoriteItem[];
        if (exists) {
          updated = prev.filter((item) => item.path !== path);
        } else {
          updated = [...prev, { path, label }];
        }

        localStorage.setItem(favoritesKey, JSON.stringify(updated));
        return updated;
      });
    },
    [favoritesKey]
  );

  // Check if item is favorite
  const isFavorite = useCallback(
    (path: string) => {
      return favoriteItems.some((item) => item.path === path);
    },
    [favoriteItems]
  );

  // Clear recent items
  const clearRecent = useCallback(() => {
    setRecentItems([]);
    localStorage.removeItem(recentKey);
  }, [recentKey]);

  return {
    recentItems,
    favoriteItems,
    addRecentItem,
    toggleFavorite,
    isFavorite,
    clearRecent,
  };
}
