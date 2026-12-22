/**
 * Hook para gerenciar itens recentes e favoritos
 * Armazena navegação do usuário para acesso rápido
 */

import { useState, useEffect, useCallback } from 'react';

interface RecentItem {
  path: string;
  label: string;
  timestamp: number;
  /** N-197: rota + query string do momento em que a tela foi visitada. */
  to?: string;
}

interface FavoriteItem {
  path: string;
  label: string;
  /**
   * N-197: caminho de volta com a visão que estava na tela (rota + query
   * string). `path` fica sendo a rota pura, usada para marcar o item ativo e
   * para desfavoritar; `to` é o que o link abre.
   */
  to?: string;
}

const RECENT_KEY = 'promo-recent-items';
const FAVORITES_KEY = 'promo-favorite-items';
const MAX_RECENT = 5;

export function useRecentItems() {
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [favoriteItems, setFavoriteItems] = useState<FavoriteItem[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    const savedRecent = localStorage.getItem(RECENT_KEY);
    const savedFavorites = localStorage.getItem(FAVORITES_KEY);

    if (savedRecent) {
      try {
        setRecentItems(JSON.parse(savedRecent));
      } catch {
        // Silently reset on parse error
        localStorage.removeItem(RECENT_KEY);
      }
    }

    if (savedFavorites) {
      try {
        setFavoriteItems(JSON.parse(savedFavorites));
      } catch {
        // Silently reset on parse error
        localStorage.removeItem(FAVORITES_KEY);
      }
    }
  }, []);

  // Add item to recent
  const addRecentItem = useCallback((path: string, label: string, search = '') => {
    // Skip dashboard and common routes
    if (path === '/' || path === '/auth') return;

    setRecentItems((prev) => {
      // Remove if already exists
      const filtered = prev.filter((item) => item.path !== path);

      // Add to front
      const item: RecentItem = { path, label, timestamp: Date.now() };
      if (search) item.to = `${path}${search}`;
      const updated = [item, ...filtered].slice(0, MAX_RECENT);

      localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Toggle favorite
  const toggleFavorite = useCallback((path: string, label: string, search = '') => {
    setFavoriteItems((prev) => {
      const exists = prev.some((item) => item.path === path);

      let updated: FavoriteItem[];
      if (exists) {
        updated = prev.filter((item) => item.path !== path);
      } else {
        updated = [...prev, { path, label, to: search ? `${path}${search}` : undefined }];
      }

      localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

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
    localStorage.removeItem(RECENT_KEY);
  }, []);

  return {
    recentItems,
    favoriteItems,
    addRecentItem,
    toggleFavorite,
    isFavorite,
    clearRecent,
  };
}
