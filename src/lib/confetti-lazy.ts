// E-072: canvas-confetti fora do bundle de entrada. Mesma assinatura de disparo
// (fire-and-forget) do `confetti(opts)` original; a lib só é baixada no
// primeiro disparo e reaproveitada nos seguintes.
import type confettiLib from 'canvas-confetti';

export type ConfettiOptions = confettiLib.Options;

let carregando: Promise<typeof confettiLib> | null = null;

export function confetti(options?: ConfettiOptions): void {
  carregando ??= import('canvas-confetti').then((m) => m.default);
  carregando
    .then((disparar) => {
      disparar(options);
    })
    .catch(() => {
      // Efeito decorativo: falha de rede no chunk não pode quebrar o fluxo.
      carregando = null;
    });
}
