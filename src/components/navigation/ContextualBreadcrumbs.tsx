import React, { useContext, useMemo, forwardRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Home, ChevronRight, ChevronDown, Building2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmpresaScopeContext } from '@/contexts/useEmpresaScope';
import { getRouteLabel, getRouteMeta, resolveParentRoute } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { BackButton } from './BackButton';
import { iconByRoute } from './routeIcons';

interface BreadcrumbItemData {
  path: string;
  label: string;
  icon: React.ElementType;
  isLast: boolean;
}

/**
 * N-200: primeiro nível da trilha é a empresa cujos números estão na tela
 * (WCAG 2.4.8 Location), com menu para trocar — via focusEmpresa, que passa
 * pela guarda de não salvos. Visível também no mobile: é o nível que
 * desambigua "Contas a Pagar" em sistema multi-empresa.
 */
function EmpresaCrumb() {
  // Opcional: fora do EmpresaScopeProvider (rotas sem empresa) não há item.
  const scope = useContext(EmpresaScopeContext);
  if (!scope?.currentEmpresaId) return null;
  const { currentEmpresaId, availableEmpresas, focusEmpresa } = scope;
  const nomeDe = (id: string) => {
    const e = availableEmpresas.find((v) => v.empresa_id === id)?.empresa;
    return e?.nome_fantasia || e?.razao_social || null;
  };
  const atual = nomeDe(currentEmpresaId);
  if (!atual) return null;

  return (
    <>
      <BreadcrumbItem>
        {availableEmpresas.length > 1 ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex max-w-[10rem] sm:max-w-[14rem] items-center gap-1.5 rounded-sm hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Empresa: ${atual}. Trocar empresa`}
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{atual}</span>
              <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel className="text-xs">Trocar empresa</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={currentEmpresaId} onValueChange={focusEmpresa}>
                {availableEmpresas.map((v) => (
                  <DropdownMenuRadioItem key={v.empresa_id} value={v.empresa_id}>
                    {nomeDe(v.empresa_id) ?? v.empresa_id}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="flex max-w-[10rem] sm:max-w-[14rem] items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{atual}</span>
          </span>
        )}
      </BreadcrumbItem>
      <BreadcrumbSeparator />
    </>
  );
}

export const ContextualBreadcrumbs = forwardRef<HTMLDivElement, { className?: string }>(
  function ContextualBreadcrumbs({ className }, ref) {
    const location = useLocation();

    const breadcrumbs = useMemo(() => {
      const items: BreadcrumbItemData[] = [];
      let currentPath = location.pathname;
      const seen = new Set<string>();

      // Sobe a cadeia de pais derivada dos metadados de rota (cobre todas
      // as ~128 rotas, inclusive subseções de /tributario e /admin).
      while (currentPath && !seen.has(currentPath)) {
        seen.add(currentPath);
        const meta = getRouteMeta(currentPath);
        if (!meta) {
          // Rota sem metadados: sobe por segmento até achar um conhecido.
          const parent = resolveParentRoute(currentPath);
          currentPath = parent === currentPath ? '' : parent;
          continue;
        }
        items.unshift({
          path: currentPath,
          // A página atual usa getRouteLabel (rótulo da aba ativa em
          // rotas com parâmetro); os pais usam o label da meta.
          label: items.length === 0 ? getRouteLabel(currentPath) : meta.label,
          icon: iconByRoute[currentPath] ?? ChevronRight,
          isLast: items.length === 0,
        });
        currentPath = resolveParentRoute(currentPath);
        if (currentPath === items[0]?.path) break;
      }

      // A página atual sempre aparece por último, mesmo sem metadados
      // (getRouteLabel cai para o segmento humanizado).
      if (items[items.length - 1]?.path !== location.pathname) {
        items.push({
          path: location.pathname,
          label: getRouteLabel(location.pathname),
          icon: ChevronRight,
          isLast: false,
        });
      }

      if (items.length > 0 && items[0].path !== '/') {
        items.unshift({ path: '/', label: 'Dashboard', icon: Home, isLast: false });
      }

      // isLast marca só o item final (a página atual).
      items.forEach((item, idx) => {
        item.isLast = idx === items.length - 1;
      });

      return items;
    }, [location.pathname]);

    // Don't show breadcrumbs on home page (inclui o alias /dashboard)
    if (
      location.pathname === '/' ||
      location.pathname === '/dashboard' ||
      breadcrumbs.length <= 1
    ) {
      return null;
    }

    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn('mb-4 flex items-center gap-3 text-sm text-muted-foreground', className)}
        ref={ref}
      >
        {/* Back Button integrated with breadcrumbs */}
        <BackButton placement="breadcrumb" />

        <Breadcrumb>
          <BreadcrumbList>
            <EmpresaCrumb />
            {breadcrumbs.map((item, index) => {
              const Icon = item.icon;

              return (
                <React.Fragment key={item.path}>
                  {index > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>
                    {item.isLast ? (
                      <BreadcrumbPage className="flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5" />
                        <span>{item.label}</span>
                      </BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link
                          to={item.path}
                          aria-label={item.label}
                          className="flex items-center gap-1.5 hover:text-primary transition-colors"
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">{item.label}</span>
                        </Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </React.Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </motion.div>
    );
  }
);

export default ContextualBreadcrumbs;
