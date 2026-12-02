import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getRouteLabel, isSensitiveRoute } from '@/lib/navigation';

/**
 * Região viva que anuncia a troca de tela para leitores de tela (WCAG 4.1.3).
 * Em SPA o foco em #main-content só chega depois do chunk lazy montar; o
 * anúncio sai já na troca de rota, com o mesmo rótulo do document.title.
 * Rotas com token no path (/contador/:token) anunciam só o nome do app.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState('');
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;
    // Carga inicial já é anunciada pelo navegador (título do documento).
    if (prev === null || prev === pathname) return;
    setMessage(isSensitiveRoute(pathname) ? 'Promo Finance' : getRouteLabel(pathname));
  }, [pathname]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {message}
    </div>
  );
}
