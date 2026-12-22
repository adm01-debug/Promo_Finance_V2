/**
 * N-195 - polling que pausa com a aba em segundo plano.
 *
 * `refetchOnWindowFocus` está desligado no cliente (`src/lib/queryClient.ts`),
 * então 36 `refetchInterval` seguiam batendo no Supabase com a aba escondida,
 * consumindo rede e quota sem ninguém olhar o número. Aqui o intervalo só vale
 * com a página visível; escondida, o `refetchInterval` vira `false`.
 *
 * Ao voltar para a aba devolvemos o intervalo normal e o React Query refaz a
 * busca por já estar abaixo do `staleTime` — o usuário vê o dado do dia sem F5.
 */
import { useEffect, useState } from 'react';

function paginaVisivel(): boolean {
  return typeof document === 'undefined' || !document.hidden;
}

export function useVisibleRefetchInterval(intervaloMs: number | false): number | false {
  const [visivel, setVisivel] = useState(paginaVisivel);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const aoMudar = () => setVisivel(paginaVisivel());
    document.addEventListener('visibilitychange', aoMudar);
    return () => document.removeEventListener('visibilitychange', aoMudar);
  }, []);

  return visivel ? intervaloMs : false;
}
