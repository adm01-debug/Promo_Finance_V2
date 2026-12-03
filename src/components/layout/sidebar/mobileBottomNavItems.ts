import type { ElementType } from 'react';
import { LayoutDashboard, ArrowDownCircle, ArrowUpCircle, Bot } from 'lucide-react';

export interface BottomNavItem {
  /**
   * Omitido = nome da rota em ROUTE_META. Explícito só como abreviação
   * (palavra do nome canônico) que cabe na barra: "Pagar" ⊂ "Contas a Pagar".
   */
  label?: string;
  icon: ElementType;
  href: string;
  badge?: number;
}

export const bottomNavItems: BottomNavItem[] = [
  { icon: LayoutDashboard, href: '/' },
  { label: 'Receber', icon: ArrowDownCircle, href: '/contas-receber' },
  { label: 'Pagar', icon: ArrowUpCircle, href: '/contas-pagar' },
  { label: 'Expert', icon: Bot, href: '/expert' },
];
