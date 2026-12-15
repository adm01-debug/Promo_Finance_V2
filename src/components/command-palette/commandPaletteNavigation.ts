/**
 * Comandos de navegação da paleta, gerados de ROUTE_META (N-178): toda
 * rota com metadado vira comando com o mesmo nome do menu/título, e a que
 * exige papel que o usuário não tem fica de fora — mesmo predicado do
 * ProtectedRoute/NavigationTracker. Só subtítulo, palavras-chave e atalho
 * exibido continuam escritos à mão (DETALHES).
 */
import type { ElementType } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { Brain, FileText } from 'lucide-react';
import type { AppRole } from '@/hooks/useAuth';
import { ROUTE_META, getRouteMeta, resolveParentRoute } from '@/lib/navigation';
import { iconByRoute } from '@/components/navigation/routeIcons';
import { navGroups } from '@/components/layout/sidebar/sidebarNavGroupsData';
import type { PaletteCommandGroup, PaletteCommandItem } from './commandPalette.types';

type HasRole = (roles: AppRole[]) => boolean;
type Detalhes = Pick<
  PaletteCommandItem,
  'subtitle' | 'keywords' | 'shortcut' | 'badge' | 'badgeVariant'
>;

/** Aliases que já têm comando pela rota canônica. */
const FORA_DA_PALETA = new Set(['/dashboard']);

const GRUPO_AVULSO = 'Navegação';

const DETALHES: Record<string, Detalhes> = {
  '/': {
    subtitle: 'Visão geral financeira',
    keywords: ['inicio', 'home', 'dashboard'],
    shortcut: ['⌥', 'D'],
  },
  '/expert': {
    subtitle: 'Assistente inteligente',
    keywords: ['ia', 'ai', 'expert', 'assistente'],
    shortcut: ['⌥', 'E'],
    badge: 'IA',
    badgeVariant: 'default',
  },
  '/bi': {
    subtitle: 'Dashboards avançados',
    keywords: ['bi', 'analytics', 'graficos'],
    shortcut: ['⌥', 'B'],
  },
  '/inteligencia': {
    subtitle: 'Monitoramento neural & IA',
    keywords: ['ia', 'inteligencia', 'saude', 'score'],
    shortcut: ['⌥', 'I'],
    badge: 'Neural',
    badgeVariant: 'secondary',
  },
  '/fluxo-caixa': {
    subtitle: 'Projeções e cenários',
    keywords: ['fluxo', 'caixa', 'projecao'],
    shortcut: ['⌥', 'F'],
  },
  '/metas': {
    subtitle: 'Gestão de objetivos estrategicos',
    keywords: ['metas', 'objetivos', 'performance', 'ia', 'saude'],
  },
  '/contas-receber': {
    subtitle: 'Receitas e cobranças',
    keywords: ['receber', 'receitas', 'cobrar'],
    shortcut: ['⌥', 'R'],
  },
  '/contas-pagar': {
    subtitle: 'Despesas e pagamentos',
    keywords: ['pagar', 'despesas'],
    shortcut: ['⌥', 'P'],
  },
  '/conciliacao': {
    subtitle: 'Conciliar extratos',
    keywords: ['conciliacao', 'extrato', 'banco', 'bancaria'],
    shortcut: ['⌥', 'C'],
  },
  '/contas-pagar/bloqueios': {
    subtitle: 'Auditoria anti-duplicidade',
    keywords: ['duplicidade', 'bloqueio', 'auditoria'],
    badge: '10/10',
  },
  '/boletos': { subtitle: 'Emitir e gerenciar', keywords: ['boleto', 'cobranca'] },
  '/cobrancas': { subtitle: 'Inadimplência e régua', keywords: ['cobranca', 'inadimplencia'] },
  '/contas-bancarias': {
    subtitle: 'Saldos e movimentações',
    keywords: ['banco', 'conta', 'saldo'],
  },
  '/tesouraria': {
    subtitle: 'Gestão de caixa centralizada',
    keywords: ['tesouraria', 'caixa', 'multi-cnpj'],
  },
  '/reforma-tributaria': {
    subtitle: 'Visão geral da transição',
    keywords: ['tributario', 'ibs', 'cbs', 'reforma'],
    badge: 'Nova',
  },
  '/tributario/split-payment': {
    subtitle: 'Segregação de impostos real-time',
    keywords: ['split', 'payment', 'imposto', 'real-time', 'ibs', 'cbs'],
  },
  '/tributario/conciliacao': {
    subtitle: 'Divergências fiscais x contábil',
    keywords: ['conciliacao', 'fiscal', 'contabil'],
  },
  '/tributario/incentivos': {
    subtitle: 'Gestão de benefícios e isenções',
    keywords: ['incentivo', 'beneficio', 'isencao'],
  },
  '/tributario/auditoria': {
    subtitle: 'Verificação de conformidade fiscal',
    keywords: ['auditoria', 'compliance', 'fiscal'],
  },
  '/tributario/comparativo': {
    subtitle: 'Lucro Real vs Presumido vs IBS/CBS',
    keywords: ['comparativo', 'regime', 'lucro', 'real', 'presumido'],
  },
  '/tributario/cashback': {
    subtitle: 'Cálculo de devolução de impostos',
    keywords: ['cashback', 'devolucao', 'imposto', 'simulador'],
  },
  '/tributario/fechamento-mensal': {
    subtitle: 'Workflow de encerramento fiscal',
    keywords: ['fechamento', 'mensal', 'fiscal', 'encerramento'],
  },
  '/notas-fiscais': {
    subtitle: 'NF-e, NFS-e, CT-e',
    keywords: ['nota', 'fiscal', 'nfe'],
    shortcut: ['⌥', 'N'],
  },
  '/tributario/importacao-xml': {
    subtitle: 'Carga em massa de documentos',
    keywords: ['xml', 'importacao', 'nota', 'fiscal'],
  },
  '/tributario/sped': {
    subtitle: 'Geração de arquivos magnéticos',
    keywords: ['sped', 'fiscal', 'contabil', 'exportacao'],
  },
  '/tributario/relatorios-contabeis': {
    subtitle: 'DRE, Balanço, Fluxo Tributário',
    keywords: ['relatorio', 'contabil', 'dre', 'balanco'],
  },
  '/tributario/per-dcomp': {
    subtitle: 'Compensação de tributos federais',
    keywords: ['perdcomp', 'compensacao', 'tributo'],
  },
  '/tributario/retencoes': {
    subtitle: 'Gestão de IRRF, CSLL, PIS, COFINS',
    keywords: ['retencao', 'fonte', 'irrf', 'csll'],
  },
  '/contabilidade': {
    subtitle: 'Plano de contas e lançamentos',
    keywords: ['contabilidade', 'sped', 'ecd', 'ecf'],
  },
};

/** Ícone do menu lateral para a rota (mesmo ícone em menu e paleta). */
const iconeDoMenu: Record<string, ElementType> = Object.fromEntries(
  navGroups.flatMap((g) => g.items).map((item) => [item.href, item.icon])
);

function caminhoBase(href: string): string {
  return href.split(/[?#]/)[0] || '/';
}

/** A rota de destino exige papel que o usuário não tem? */
export function podeAbrirRota(href: string, hasRole: HasRole): boolean {
  const papeis = getRouteMeta(caminhoBase(href))?.requiredRoles;
  return !papeis?.length || hasRole(papeis);
}

/** Remove comandos cujo destino o ProtectedRoute negaria ao usuário. */
export function filtrarComandosPorPapel(
  grupos: PaletteCommandGroup[],
  hasRole: HasRole
): PaletteCommandGroup[] {
  return grupos
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => !item.href || podeAbrirRota(item.href, hasRole)),
    }))
    .filter((g) => g.items.length > 0);
}

/** Destinos (caminho sem âncora) já cobertos por um conjunto de comandos. */
export function destinosDosComandos(grupos: PaletteCommandGroup[]): Set<string> {
  return new Set(
    grupos.flatMap((g) => g.items.flatMap((i) => (i.href ? [caminhoBase(i.href)] : [])))
  );
}

/** Ancestral de primeiro nível (filho direto de '/') pela cadeia de pais do ROUTE_META. */
function raizDaRota(path: string): string {
  let atual = path;
  for (let i = 0; i < 10; i += 1) {
    const pai = resolveParentRoute(atual);
    if (pai === '/' || pai === atual) return atual;
    atual = pai;
  }
  return atual;
}

function comandoDaRota(navigate: NavigateFunction, path: string): PaletteCommandItem {
  const detalhes = DETALHES[path] ?? {};
  const segmentos = path.split(/[/-]/).filter((s) => s.length > 2);
  return {
    id: `rota:${path}`,
    title: ROUTE_META[path].label,
    icon: iconeDoMenu[path] ?? iconByRoute[path] ?? iconByRoute[raizDaRota(path)] ?? FileText,
    href: path,
    action: () => navigate(path),
    ...detalhes,
    keywords: [...new Set([...(detalhes.keywords ?? []), ...segmentos])],
  };
}

export interface NavigationCommandOptions {
  /** Predicado de papel do usuário atual (useAuth().hasRole). */
  hasRole: HasRole;
  /** Destinos já oferecidos por outros comandos (ex.: gestão). */
  excluir?: ReadonlySet<string>;
}

export function buildNavigationCommandGroups(
  navigate: NavigateFunction,
  { hasRole, excluir = new Set() }: NavigationCommandOptions
): PaletteCommandGroup[] {
  const porRaiz = new Map<string, PaletteCommandItem[]>();
  for (const path of Object.keys(ROUTE_META)) {
    if (FORA_DA_PALETA.has(path) || excluir.has(path) || !podeAbrirRota(path, hasRole)) continue;
    const raiz = raizDaRota(path);
    porRaiz.set(raiz, [...(porRaiz.get(raiz) ?? []), comandoDaRota(navigate, path)]);
  }

  const avulsos: PaletteCommandItem[] = [];
  const grupos: PaletteCommandGroup[] = [];
  for (const [raiz, items] of porRaiz) {
    if (items.length < 2) avulsos.push(...items);
    else grupos.push({ heading: ROUTE_META[raiz]?.label ?? raiz, items });
  }

  // Seção de tela (âncora): não é rota, então não sai do ROUTE_META.
  if (!excluir.has('/inteligencia#alertas-preditivos') && podeAbrirRota('/inteligencia', hasRole)) {
    avulsos.push({
      id: 'alertas-preditivos',
      title: 'Alertas Preditivos',
      subtitle: 'Gestão proativa de riscos',
      icon: Brain,
      href: '/inteligencia#alertas-preditivos',
      keywords: ['risco', 'alerta', 'preditivo', 'ia'],
      action: () => navigate('/inteligencia#alertas-preditivos'),
    });
  }

  return avulsos.length ? [{ heading: GRUPO_AVULSO, items: avulsos }, ...grupos] : grupos;
}
