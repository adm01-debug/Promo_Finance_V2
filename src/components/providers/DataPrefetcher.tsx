import { usePrefetchCriticalData } from '@/hooks/useOptimizedQueries';
import { usePrefetchRoutes } from '@/hooks/usePrefetchRoutes';
import {
  usePreferenciasSistema,
  useSincronizarPreferenciasRegionais,
} from '@/hooks/usePreferenciasSistema';

/**
 * Component that handles prefetching of critical data and routes on app load.
 * Must be rendered inside QueryClientProvider and AuthProvider.
 */
export function DataPrefetcher({ children }: { children: React.ReactNode }) {
  // Prefetch critical data (empresas, contas bancarias, centros de custo)
  usePrefetchCriticalData();

  // Prefetch likely navigation routes
  usePrefetchRoutes();

  // Formato de data e fuso escolhidos em Configurações → Sistema valem para
  // toda a aplicação (os formatadores lêem o espelho em localStorage).
  const { preferencias: preferenciasSistema } = usePreferenciasSistema();
  useSincronizarPreferenciasRegionais(preferenciasSistema);

  return <>{children}</>;
}
