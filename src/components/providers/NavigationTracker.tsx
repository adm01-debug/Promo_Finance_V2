import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useRecentItems } from '@/hooks/useRecentItems';
import { useAuth } from '@/hooks/useAuth';
import { useUserEmpresas } from '@/hooks/useUserEmpresas';
import {
  getRouteLabel,
  getRouteMeta,
  isSensitiveRoute,
  recordNavEntry,
  resetNavStack,
} from '@/lib/navigation';
import { getScrollPosition, persistScrollPositions, saveScrollPosition } from '@/lib/scrollMemory';
import { navigateWithUnsavedGuard } from '@/lib/unsaved-guard';
import { resolveSwNavTarget } from '@/lib/sw-nav';
import { reportNavEvent } from '@/lib/telemetry';

// Routes to exclude from tracking
const excludedRoutes = ['/auth', '/404'];

export function NavigationTracker() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { addRecentItem } = useRecentItems();
  const { hasRole, currentEmpresaId } = useAuth();
  const { data: vinculos = [] } = useUserEmpresas();
  const empresaAtual = vinculos.find((v) => v.empresa_id === currentEmpresaId)?.empresa;
  const empresaLabel = empresaAtual?.nome_fantasia || empresaAtual?.razao_social || null;
  const prevPathRef = useRef<string | null>(null);
  const firstRenderRef = useRef(true);
  const navigate = useNavigate();
  // N-151: rota corrente e instante de entrada, para emitir nav_page_view
  // com o tempo de permanência quando a rota muda ou a aba é fechada.
  const navInicioRef = useRef<{ pathname: string; navType: string; at: number } | null>(null);

  const fecharPageViewAtual = useCallback((manterAberto = false) => {
    const atual = navInicioRef.current;
    if (!atual) return;
    reportNavEvent('nav_page_view', {
      from: atual.pathname,
      routeLabel: getRouteLabel(atual.pathname),
      duracaoMs: Date.now() - atual.at,
      navType: atual.navType,
    });
    navInicioRef.current = manterAberto ? { ...atual, at: Date.now() } : null;
  }, []);

  // Fecha a rota corrente ao sair da aba: a fila é esvaziada no beforeunload
  // pelo keepalive do telemetry. Em bfcache (persisted) mantém a rota aberta
  // com o relógio zerado — o tempo escondido não entra na permanência.
  useEffect(() => {
    const onPageHide = (event: PageTransitionEvent) => fecharPageViewAtual(event.persisted);
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [fecharPageViewAtual]);

  // Clique em notificação com a aba aberta: o service worker foca a aba e
  // pede a navegação por mensagem (em vez de client.navigate, que recarrega
  // o documento). Navega in-app, passando pela guarda de não salvos.
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
    if (!sw) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin && event.origin !== window.location.origin) return;
      const target = resolveSwNavTarget(event.data, window.location.origin);
      if (!target) return;
      navigateWithUnsavedGuard(() => navigate(target));
    };
    sw.addEventListener('message', onMessage);
    sw.startMessages?.();
    return () => sw.removeEventListener('message', onMessage);
  }, [navigate]);

  // Título do documento reflete a rota e a empresa dos números (abas,
  // histórico, leitores de tela) — com duas abas em empresas diferentes, o
  // título diz qual é qual (N-200). Rotas com token no path não expõem o
  // segmento no título.
  useEffect(() => {
    const { pathname } = location;
    if (excludedRoutes.includes(pathname) || isSensitiveRoute(pathname)) {
      // Rotas excluídas (/auth, /404) ou sensíveis recebem título genérico —
      // não carregar o contexto da tela anterior (ex.: logout para /auth).
      document.title = 'Promo Finance';
      return;
    }
    const empresa = empresaLabel ? ` · ${empresaLabel}` : '';
    document.title = `${getRouteLabel(pathname)}${empresa} — Promo Finance`;
  }, [location, empresaLabel]);

  // Persiste continuamente a posição de scroll da entrada corrente do histórico
  // (memória LRU espelhada em sessionStorage — sobrevive ao reload).
  useEffect(() => {
    const key = location.key;
    const onScroll = () => saveScrollPosition(key, window.scrollY);
    const onPageHide = () => {
      onScroll();
      persistScrollPositions();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onPageHide);
      onScroll();
      persistScrollPositions();
    };
  }, [location.key]);

  useEffect(() => {
    const { pathname, search, key } = location;

    // Pilha in-app usada pelo Voltar semântico (useSmartBack). Cruzar por
    // rota excluída (ex.: /auth) invalida a contiguidade — sem isso,
    // navigate(-1) poderia devolver a página de autenticação.
    const untracked = excludedRoutes.includes(pathname) || isSensitiveRoute(pathname);
    if (untracked) {
      fecharPageViewAtual();
      resetNavStack();
    } else {
      const anterior = navInicioRef.current;
      if (anterior && anterior.pathname !== pathname) {
        reportNavEvent('nav_page_view', {
          from: anterior.pathname,
          routeLabel: getRouteLabel(anterior.pathname),
          duracaoMs: Date.now() - anterior.at,
          navType: anterior.navType,
        });
      }
      if (!anterior || anterior.pathname !== pathname) {
        navInicioRef.current = { pathname, navType: navigationType, at: Date.now() };
      }
      recordNavEntry({ key, pathname, search }, navigationType);
    }

    const isFirst = firstRenderRef.current;
    firstRenderRef.current = false;
    const pathnameChanged = prevPathRef.current !== null && prevPathRef.current !== pathname;
    prevPathRef.current = pathname;

    if (!isFirst) {
      // Scroll: restaura posição salva em POP; sobe ao topo em navegação nova.
      const saved = navigationType === 'POP' ? getScrollPosition(key) : undefined;
      if (saved !== undefined) {
        requestAnimationFrame(() => window.scrollTo(0, saved));
      } else if (pathnameChanged) {
        window.scrollTo(0, 0);
      }

      // Foco no conteúdo principal ao mudar de página (a11y — SPAs não
      // anunciam navegação automaticamente para leitores de tela).
      if (pathnameChanged) {
        const focusMain = () => {
          const main = document.getElementById('main-content');
          if (!(main instanceof HTMLElement)) return false;
          // Sob o Suspense, o #main-content da rota ANTERIOR pode seguir
          // no DOM oculto atrás do fallback — focar nele não anuncia a
          // nova página: espera o conteúdo da nova rota montar.
          if (main.getClientRects().length === 0) return false;
          if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
          main.focus({ preventScroll: true });
          return document.activeElement === main;
        };
        // Rota lazy: sob o Suspense ainda não existe #main-content —
        // observa a montagem do conteúdo e foca quando ele aparecer.
        if (!focusMain()) {
          const observer = new MutationObserver(() => {
            if (focusMain()) observer.disconnect();
          });
          observer.observe(document.body, { childList: true, subtree: true });
          window.setTimeout(() => observer.disconnect(), 5000);
        }
      }
    }
  }, [location, navigationType, fecharPageViewAtual]);

  useEffect(() => {
    const path = location.pathname;

    // Recentes só para rotas internas conhecidas — nunca paths com token
    // (ficam em localStorage e viram links na sidebar) e nunca rotas que
    // a autorização do ProtectedRoute vai recusar: o tracker monta acima
    // do guard, então um link recusado entraria na lista igual.
    const meta = getRouteMeta(path);
    if (excludedRoutes.includes(path) || isSensitiveRoute(path) || !meta) return;
    if (meta.requiredRoles?.length && !hasRole(meta.requiredRoles)) return;

    // N-197: guarda tambem a query, para "conciliacao de novembro, so
    // divergencias" virar um favorito de um clique.
    addRecentItem(path, getRouteLabel(path), location.search);
  }, [location.pathname, location.search, addRecentItem, hasRole]);

  // This component doesn't render anything
  return null;
}
