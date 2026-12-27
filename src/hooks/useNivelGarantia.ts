import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface NivelGarantia {
  atual: string | null;
  proximo: string | null;
  carregando: boolean;
  falhou: boolean;
}

/**
 * L? o `aal` da sess?o (claim do JWT) e informa se falta o segundo fator.
 *
 * `getAuthenticatorAssuranceLevel` apenas decodifica o token da sess?o em
 * mem?ria ? n?o h? round-trip de rede. S? quando o usu?rio tem fator
 * verificado o `nextLevel` vira `aal2`, ent?o quem n?o usa MFA n?o v? tela.
 */
export function useNivelGarantia() {
  const [nivel, setNivel] = useState<NivelGarantia>({
    atual: null,
    proximo: null,
    carregando: true,
    falhou: false,
  });

  const recarregar = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) {
      setNivel({ atual: null, proximo: null, carregando: false, falhou: true });
      return;
    }
    setNivel({
      atual: data.currentLevel ?? null,
      proximo: data.nextLevel ?? null,
      carregando: false,
      falhou: false,
    });
  }, []);

  useEffect(() => {
    recarregar();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      // O verify do desafio emite SIGNED_IN com o token j? em aal2;
      // sem isto o gate continuaria bloqueando depois do c?digo correto.
      recarregar();
    });
    return () => subscription.unsubscribe();
  }, [recarregar]);

  const desafioPendente = nivel.proximo === 'aal2' && nivel.atual === 'aal1';

  return { ...nivel, desafioPendente, recarregar };
}
