import { useEffect, type RefObject } from 'react';

const FALLBACK_HEADING_ID = 'page-heading';

/**
 * Nomeia o landmark <main> pelo h1 da página (aria-labelledby), para o leitor
 * de tela anunciar "principal, Contas a Pagar" ao saltar por landmarks (N-094).
 *
 * As páginas são lazy e trocam dentro do shell sem remontá-lo, então o h1
 * aparece e muda depois da montagem: um MutationObserver religa a cada troca.
 * Um h1 sem id recebe `page-heading`; sem h1, o atributo sai (nunca aponta
 * para id inexistente).
 */
export function useMainHeadingLabel(mainRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const main = mainRef.current;
    if (!main || typeof MutationObserver === 'undefined') return;

    const ligar = () => {
      const h1 = main.querySelector('h1');
      if (!h1) {
        if (main.hasAttribute('aria-labelledby')) main.removeAttribute('aria-labelledby');
        return;
      }
      if (!h1.id) h1.id = FALLBACK_HEADING_ID;
      if (main.getAttribute('aria-labelledby') !== h1.id) {
        main.setAttribute('aria-labelledby', h1.id);
      }
    };

    ligar();
    const observer = new MutationObserver(ligar);
    // `id` também: o h1 reaproveitado pelo React pode só trocar de id.
    observer.observe(main, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['id'],
    });
    return () => observer.disconnect();
  }, [mainRef]);
}
