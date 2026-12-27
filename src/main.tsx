import './lib/console-guard';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './i18n';

import './styles/high-contrast.css';
import { logger } from '@/lib/logger';
import { initTelemetry } from '@/lib/telemetry';
import { initSentry } from '@/lib/error-tracking';
import { env } from '@/config/env';
import { verifySupabaseHealth } from '@/integrations/supabase/client';
import { checarBackendNoBoot, htmlErroConfigBackend } from '@/lib/boot-health';
import { instalarRecargaPorPreloadError } from '@/lib/preload-error-reload';

// Inicializa telemetria de erros frontend (window.onerror + unhandledrejection).
// Persiste em frontend_error_logs/frontend_performance_logs (Supabase) —
// funciona independente do Sentry estar configurado ou não.
if (!['localhost', '127.0.0.1'].includes(window.location.hostname)) initTelemetry();

// E-081: chunk de build anterior (aba aberta de antes do deploy) recarrega a
// aba uma vez, em vez de deixar tela branca — respeitando trabalho não salvo.
instalarRecargaPorPreloadError();

// Sentry é complementar à telemetria interna acima: dá UI de triagem, alerta
// e agrupamento de erro que a tabela crua não dá. Sem VITE_SENTRY_DSN
// configurada no ambiente, initSentry() não faz nada (fallback de console).
initSentry(env.SENTRY_DSN, import.meta.env.MODE);

// Registro do Service Worker adiado para `requestIdleCallback` para não
// competir com o carregamento crítico (LCP/FID). Fallback para setTimeout
// em browsers sem suporte (Safari < 16.4).
if ('serviceWorker' in navigator) {
  const registerSW = () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => logger.info('SW registered:', registration.scope))
      .catch((error: unknown) => logger.warn('SW registration failed:', error));
  };
  const schedule = (cb: () => void) => {
    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
      }
    ).requestIdleCallback;
    if (typeof ric === 'function') ric(cb, { timeout: 4000 });
    else setTimeout(cb, 2500);
  };
  window.addEventListener('load', () => schedule(registerSW), { once: true });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error(
    '[promo-finance] Elemento #root não encontrado no index.html — não é possível montar a aplicação.'
  );
}

// E-071: renderiza já; o health-check corre em paralelo e não atrasa o FCP.
// Só 401/403/404 (URL/anon key erradas, projeto inexistente) trocam o app pela
// tela de erro de configuração; 5xx/429 e falha de rede deixam o app aberto.
const root = createRoot(rootElement);
root.render(<App />);

void checarBackendNoBoot(verifySupabaseHealth, (status) => {
  root.unmount();
  rootElement.innerHTML = htmlErroConfigBackend(status);
});
