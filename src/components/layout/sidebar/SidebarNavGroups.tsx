import { useState, Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  ArrowDownCircle,
  ArrowUpCircle,
  Landmark,
  FileText,
  PieChart,
  Palette,
  Bell,
  Settings,
  Settings2,
  ChevronDown,
  ShoppingCart,
  Key,
  Building2,
  CreditCard,
  BarChart3,
  Receipt,
  RefreshCcw,
  Users,
  Zap,
  ScrollText,
  User,
  Truck,
  ShieldCheck,
  Bot,
  Shield,
  Scale,
  Wallet,
  UserCog,
  Calculator,
  ArrowLeftRight,
  Target,
  Brain,
  BrainCircuit,
  MessageSquare,
  Tag,
  Code2,
  ClipboardCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAprovacoesPendentesCount } from '@/hooks/useAprovacoesPendentesCount';
import { useAlertasNaoLidos } from '@/hooks/useAlertas';
import { useAlertasTributariosCount } from '@/hooks/useAlertasTributariosCount';
import { useRealtimeAlertas } from '@/hooks/useRealtimeAlertas';
import { useRealtimeAnomalias } from '@/hooks/useRealtimeAnomalias';
import { useWhatsAppUnreadCount } from '@/hooks/useWhatsAppUnreadCount';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { isSidebarNavItemActive, sidebarNavItemAriaCurrent } from './sidebarNavState';
import { fiscalNavGroup } from './sidebarFiscalNavGroup';
import type { NavGroup, NavItem } from './sidebarNav.types';
import { ROUTE_META } from '@/lib/navigation';

// Define navigation groups - Consolidado para 5 grupos (melhor UX)
const navGroups: NavGroup[] = [
  {
    id: 'overview',
    label: 'Visão Geral',
    icon: LayoutDashboard,
    items: [
      { label: 'Dashboard Executivo', icon: LayoutDashboard, href: '/' },
      { label: 'Dashboard Empresa', icon: Building2, href: '/dashboard-empresa' },
      { label: 'BI Gestão Estratégica', icon: BarChart3, href: '/bi', highlight: true },
      {
        label: 'Inteligência Operacional 360°',
        icon: BrainCircuit,
        href: '/inteligencia',
        highlight: true,
      },
      {
        label: 'Action Matrix Audit',
        icon: ClipboardCheck,
        href: '/inteligencia#action-matrix',
        highlight: true,
      },
      { label: 'Benchmarking Setorial', icon: Scale, href: '/benchmarking', highlight: true },
      { label: 'EXPERT IA Financeira', icon: Bot, href: '/expert', highlight: true },
      { label: 'Alertas do Sistema', icon: Bell, href: '/alertas', badgeKey: 'alertas' },
    ],
  },

  {
    id: 'financial',
    label: 'Financeiro',
    icon: Wallet,
    items: [
      {
        label: 'Visão Geral Financeira',
        icon: LayoutDashboard,
        href: '/financeiro',
        highlight: true,
      },
      { label: 'Contas a Pagar', icon: ArrowUpCircle, href: '/contas-pagar' },
      { label: 'Contas a Receber', icon: ArrowDownCircle, href: '/contas-receber' },
      { label: 'Movimentações', icon: ArrowLeftRight, href: '/movimentacoes' },
      { label: 'Conciliação', icon: RefreshCcw, href: '/conciliacao' },
      { label: 'Gestão de Cobrança', icon: Receipt, href: '/cobrancas' },
      { label: 'Fluxo de Caixa', icon: BarChart3, href: '/fluxo-caixa' },
      { label: 'Tesouraria Multi-CNPJ', icon: Landmark, href: '/tesouraria' },
      { label: 'Simulador Antecipação', icon: Calculator, href: '/simulador-antecipacao' },
      { label: 'Asaas Pagamentos', icon: CreditCard, href: '/asaas', highlight: true },
      { label: 'Metas Financeiras', icon: Target, href: '/metas', highlight: true },
      { label: 'Orçamentos', icon: Scale, href: '/orcamentos', highlight: true },
      {
        label: 'Quantum-Sentinel: Riscos',
        icon: Brain,
        href: '/inteligencia#alertas-preditivos',
        highlight: true,
      },
      { label: 'Gestão de Compras', icon: ShoppingCart, href: '/compras', highlight: true },
    ],
  },
  fiscalNavGroup,
  {
    id: 'records',
    label: 'Cadastros',
    icon: Users,
    items: [
      { label: 'Gestão de Clientes', icon: User, href: '/clientes' },
      {
        label: 'Histórico & Chat WA',
        icon: MessageSquare,
        href: '/cobrancas#whatsapp',
        badgeKey: 'whatsapp',
        highlight: true,
      },
      {
        label: 'Scoring de Crédito & Risco',
        icon: Target,
        href: '/clientes/scoring',
        highlight: true,
      },
      {
        label: 'Análise de Crédito (1ª venda)',
        icon: ShieldCheck,
        href: '/clientes/analise-credito',
        highlight: true,
      },
      { label: 'Portal de Tokens API', icon: Key, href: '/clientes/portal-tokens' },
      { label: 'Gestão de Fornecedores', icon: Truck, href: '/fornecedores' },
      { label: 'Gestão de Vendedores', icon: UserCog, href: '/vendedores' },
      { label: 'Empresas (Multicnpj)', icon: Building2, href: '/empresas' },
      { label: 'Gestão de Contas Bancárias', icon: Landmark, href: '/contas-bancarias' },
      { label: 'Centros de Custo', icon: PieChart, href: '/centro-custos' },
      { label: 'Categorias de Lançamento', icon: Tag, href: '/categorias' },
      { label: 'Orçamento vs Realizado', icon: Scale, href: '/orcamento-evento', highlight: true },
      { label: 'Área de Gestão de Boletos', icon: FileText, href: '/boletos', highlight: true },
    ],
  },
  {
    id: 'admin',
    label: 'Administração',
    icon: ShieldCheck,
    items: [
      { label: 'Aprovações', icon: ShieldCheck, href: '/aprovacoes', badgeKey: 'aprovacoes' },
      { label: 'Segurança', icon: Shield, href: '/seguranca', highlight: true },
      { label: 'Logs de Auditoria', icon: ScrollText, href: '/audit-logs' },
      { label: 'Eventos JIT (SSO)', icon: ShieldCheck, href: '/admin/sso-jit-events' },
      { label: 'Erros do Front-end', icon: ScrollText, href: '/admin/erros-frontend' },
      {
        label: 'Privacidade & LGPD',
        icon: Shield,
        href: '/configuracoes/privacidade',
        highlight: true,
      },
      { label: 'Usuários', icon: UserCog, href: '/usuarios' },
      { label: 'Organizações & Equipes', icon: Users, href: '/organizacoes', highlight: true },

      { label: 'Integrações Hub', icon: Zap, href: '/integracoes', highlight: true },
      { label: 'Configurações', icon: Settings, href: '/configuracoes' },
      { label: 'Preferências', icon: Settings2, href: '/configuracoes/preferencias' },
      { label: 'Meu Perfil', icon: User, href: '/meu-perfil' },
      { label: 'Guia de Estilo', icon: Palette, href: '/style-guide', highlight: true },
      { label: 'API & Integrações', icon: Code2, href: '/admin/api', highlight: true },
      {
        label: 'Campos Customizados',
        icon: Settings2,
        href: '/admin/campos-customizados',
        highlight: true,
      },
      { label: 'Arquitetura Modular', icon: Code2, href: '/tributario/arquitetura' },
    ],
  },
];

interface SidebarNavGroupsProps {
  collapsed: boolean;
}

export const SidebarNavGroups = ({ collapsed }: SidebarNavGroupsProps) => {
  const location = useLocation();
  const { t } = useTranslation();

  const { count: aprovacoesPendentes } = useAprovacoesPendentesCount();
  const { data: alertasNaoLidos = 0 } = useAlertasNaoLidos();
  const { data: alertasTributarios = 0 } = useAlertasTributariosCount();
  const { data: whatsappUnread = 0 } = useWhatsAppUnreadCount();
  const { user, hasRole } = useAuth();

  // Mesmo gate de ROUTE_META[href].requiredRoles que o ProtectedRoute aplica
  // na rota (navigation.ts) — sem isso o menu mostra item de admin pra quem
  // não tem o papel, que só descobre ao clicar e cair num 403.
  const itemVisivel = (item: NavItem) => {
    const requiredRoles = ROUTE_META[item.href]?.requiredRoles;
    return !requiredRoles || hasRole(requiredRoles);
  };

  useRealtimeAlertas();
  useRealtimeAnomalias();

  // Track which groups are open
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    navGroups.forEach((group) => {
      // Open group if it contains current route or is defaultOpen
      const hasActiveItem = group.items
        .filter(itemVisivel)
        .some((item) => isSidebarNavItemActive(item.href, location));
      initial[group.id] = hasActiveItem;
    });
    return initial;
  });

  const toggleGroup = (groupId: string) => {
    if (collapsed) return; // Don't toggle when collapsed
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Get badge count for item
  const getBadgeCount = (badgeKey?: string): number | undefined => {
    if (badgeKey === 'aprovacoes' && aprovacoesPendentes > 0) {
      return aprovacoesPendentes;
    }
    if (badgeKey === 'alertas' && alertasNaoLidos > 0) {
      return alertasNaoLidos;
    }
    if (badgeKey === 'tributario' && alertasTributarios > 0) {
      return alertasTributarios;
    }
    if (
      badgeKey === 'whatsapp' &&
      (whatsappUnread > 0 || localStorage.getItem(`whatsapp-unread-manual-${user?.id}`) === 'true')
    ) {
      return whatsappUnread || 1;
    }
    return undefined;
  };

  // Check if group has active item
  const groupHasActiveItem = (group: NavGroup): boolean => {
    return group.items
      .filter(itemVisivel)
      .some((item) => isSidebarNavItemActive(item.href, location));
  };

  // Render nav item
  const NavItemComponent = ({ item }: { item: NavItem }) => {
    const isActive = isSidebarNavItemActive(item.href, location);
    const Icon = item.icon;
    const badge = getBadgeCount(item.badgeKey);

    const content = (
      <Link
        to={item.href}
        // 'page' só no match exato; pai ativo por prefixo e âncoras viram
        // 'location' — senão dois itens anunciam "página atual" (WCAG).
        aria-current={sidebarNavItemAriaCurrent(item.href, location)}
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative text-[13px] font-medium tracking-tight',
          // Barra à esquerda no ativo: "onde estou" não depende só de cor
          // (WCAG 1.4.1); o inativo reserva a borda para não deslocar o texto.
          isActive
            ? 'bg-accent text-accent-foreground border-l-2 border-primary'
            : 'border-l-2 border-transparent text-muted-foreground hover:bg-accent/50 hover:text-foreground'
        )}
      >
        <Icon
          className={cn(
            'h-[18px] w-[18px] flex-shrink-0 transition-all duration-300',
            isActive ? 'text-primary scale-110' : 'group-hover:text-foreground'
          )}
        />
        {!collapsed && (
          <span className="flex-1 whitespace-nowrap overflow-hidden">
            {t(item.label.toLowerCase().replace(/\s+/g, '_'), item.label)}
          </span>
        )}
        {badge && !collapsed && (
          <Badge
            variant={item.highlight ? 'default' : 'secondary'}
            className={cn(
              'ml-auto text-[10px] h-5 px-1.5 font-bold tabular-nums',
              item.highlight && 'bg-primary text-primary-foreground border-none shadow-sm'
            )}
          >
            {badge}
          </Badge>
        )}
        {item.highlight && !collapsed && !badge && (
          <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
        )}
      </Link>
    );

    if (collapsed) {
      return (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>{content}</TooltipTrigger>
          <TooltipContent side="right">
            {t(item.label.toLowerCase().replace(/\s+/g, '_'), item.label)}
          </TooltipContent>
        </Tooltip>
      );
    }

    return content;
  };

  return (
    <nav
      id="main-nav"
      aria-label="Navegação principal"
      className="flex-1 overflow-y-auto py-4 px-3 space-y-1 scrollbar-thin"
    >
      {navGroups.map((group) => {
        const GroupIcon = group.icon;
        const isOpen = openGroups[group.id];
        const hasActive = groupHasActiveItem(group);
        const translatedGroupLabel = t(group.id, group.label);

        return (
          <div key={group.id} className="space-y-1">
            {/* Group Header */}
            {collapsed ? (
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => toggleGroup(group.id)}
                    className={cn(
                      'w-full flex items-center justify-center p-2 rounded-lg transition-colors',
                      hasActive
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <GroupIcon className="h-5 w-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium">
                  {translatedGroupLabel}
                </TooltipContent>
              </Tooltip>
            ) : (
              <button
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                aria-controls={`sidebar-group-${group.id}`}
                className={cn(
                  'w-full flex items-center justify-between px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider transition-colors group mt-2 first:mt-0',
                  hasActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      'p-1.5 rounded border border-border transition-colors',
                      hasActive
                        ? 'bg-accent text-primary'
                        : 'bg-muted text-muted-foreground group-hover:bg-muted/80'
                    )}
                  >
                    <GroupIcon className="h-4 w-4" />
                  </div>
                  <span>{translatedGroupLabel}</span>
                </div>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 transition-transform duration-200 opacity-50',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>
            )}

            {/* Group Items */}
            {!collapsed && (
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={`sidebar-group-${group.id}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div className="pl-3 space-y-0.5 mt-1 transition-all">
                      {group.items.filter(itemVisivel).map((item) => (
                        <Fragment key={item.href}>
                          {item.sectionHeader && (
                            <div className="border-t border-line my-2 px-3 py-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-t2">
                                {item.sectionHeader}
                              </span>
                            </div>
                          )}
                          <NavItemComponent item={item} />
                        </Fragment>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {/* Collapsed state - show items in tooltip */}
            {collapsed && (
              <div className="space-y-0.5">
                {group.items.filter(itemVisivel).map((item) => (
                  <NavItemComponent key={item.href} item={item} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
};
