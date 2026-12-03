import type { ElementType } from 'react';

export interface PaletteCommandItem {
  id: string;
  title: string;
  subtitle?: string;
  icon: ElementType;
  action: () => void;
  /** Destino do comando de navegação (filtro por papel e deduplicação). */
  href?: string;
  keywords?: string[];
  shortcut?: string[];
  badge?: string;
  badgeVariant?: 'default' | 'secondary' | 'destructive' | 'outline';
}

export interface PaletteCommandGroup {
  heading: string;
  items: PaletteCommandItem[];
}
