import type { ElementType } from 'react';

export interface NavItem {
  /**
   * Omitido = nome da rota em ROUTE_META (getRouteMenuLabel) — o mesmo do
   * título da aba, do breadcrumb e dos recentes. Explícito só para itens
   * com âncora (#seção), que apontam para um trecho e não para a tela.
   */
  label?: string;
  icon: ElementType;
  href: string;
  badge?: number;
  badgeKey?: string;
  highlight?: boolean;
  sectionHeader?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: ElementType;
  items: NavItem[];
  defaultOpen?: boolean;
}
