import { useEffect, useState } from 'react';
import { DEFAULT_TTL_MS } from '@/lib/import-checkpoint';
import type { Step } from './SpedEcdWizardConfig';

/**
 * N-136: o wizard do SPED ECD voltava ao passo 1 sempre que abria ou que a
 * empresa/ano mudava, descartando em silêncio a revisão em andamento — o ECF
 * já guardava (`sped-ecf-wizard-draft:<empresa>:<ano>`). Mesma chave por
 * empresa e ano, mesmo prazo de 7 dias (N-126): rascunho de obrigação antiga
 * não representa mais o estado dela.
 */
export const ECD_DRAFT_KEY = (empresaId: string, ano: number) =>
  `sped-ecd-wizard-draft:${empresaId}:${ano}`;

interface Params {
  open: boolean;
  empresaId: string;
  anoCalendario: number;
}

/**
 * Dono do passo atual do wizard ECD, com rascunho em localStorage.
 * Restaura ao abrir e persiste a cada mudança; o passo 3 é resultado
 * pós-geração (o arquivo já existe) e não entra no rascunho.
 */
export function useSpedEcdRascunho({ open, empresaId, anoCalendario }: Params) {
  const [step, setStep] = useState<Step>(1);
  /** Quando o passo exibido vem de rascunho: alimenta o aviso na tela. */
  const [rascunhoTs, setRascunhoTs] = useState<number | null>(null);

  useEffect(() => {
    if (!open || !empresaId || !anoCalendario) return;
    let restaurado: Step = 1;
    let ts: number | null = null;
    if (typeof window !== 'undefined') {
      try {
        const chave = ECD_DRAFT_KEY(empresaId, anoCalendario);
        const bruto = window.localStorage.getItem(chave);
        if (bruto) {
          const salvo = JSON.parse(bruto) as { step?: Step; ts?: number };
          const quando = typeof salvo.ts === 'number' ? salvo.ts : 0;
          if (Date.now() - quando > DEFAULT_TTL_MS) {
            window.localStorage.removeItem(chave);
          } else if (salvo.step === 2) {
            restaurado = 2;
            ts = quando;
          }
        }
      } catch {
        /* noop */
      }
    }
    setStep(restaurado);
    setRascunhoTs(ts);
  }, [open, empresaId, anoCalendario]);

  useEffect(() => {
    if (!open || !empresaId || !anoCalendario || typeof window === 'undefined') return;
    if (step === 3) return;
    try {
      window.localStorage.setItem(
        ECD_DRAFT_KEY(empresaId, anoCalendario),
        JSON.stringify({ step, ts: Date.now() })
      );
    } catch {
      /* noop */
    }
  }, [open, empresaId, anoCalendario, step]);

  return { step, setStep, rascunhoTs };
}
