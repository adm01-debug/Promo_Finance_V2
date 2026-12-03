import type { KeyboardEvent, SyntheticEvent } from 'react';

type Acao = (e: SyntheticEvent<HTMLElement>) => void;

/**
 * Torna um elemento não nativo (div, Card, linha) acionável como um botão
 * (E-095): entra na ordem do Tab, é anunciado como botão e Enter/Espaço
 * disparam a mesma ação do clique.
 *
 * Uso, no lugar de `onClick`: `<Card {...clickable(() => abrir(id))}>`.
 * Sem ação (`undefined`) o elemento continua estático, sem foco nem papel.
 */
export function clickable(acao: Acao | undefined) {
  if (!acao) return {};
  return {
    role: 'button' as const,
    tabIndex: 0,
    onClick: acao,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      // Só o próprio elemento: Enter/Espaço num botão ou campo interno seguem o fluxo deles.
      if (e.target !== e.currentTarget) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        acao(e);
      }
    },
  };
}
