/**
 * Contato oficial de suporte (decisao D13 do plano de 200 etapas).
 *
 * `ti@promobrindes.com.br` esta publicado em `SECURITY.md:14,50` como o canal
 * da Promo Brindes (Joaquim, Diretor). E o unico endereco de suporte que a
 * empresa divulgou; antes desta constante os botoes de ajuda apontavam para
 * `suporte@empresa.com` (inexistente) e para um `mailto:` sem destinatario.
 *
 * Nao duplicar este endereco em componentes: importe daqui.
 */
export const EMAIL_SUPORTE = 'ti@promobrindes.com.br';

export const ASSUNTO_SUPORTE = 'Ajuda - Promo Finance';

/** `mailto:` de ajuda, com assunto padrao. */
export function mailtoSuporte(assunto: string = ASSUNTO_SUPORTE, corpo?: string): string {
  const params = new URLSearchParams({ subject: assunto });
  if (corpo) params.set('body', corpo);
  return `mailto:${EMAIL_SUPORTE}?${params.toString()}`;
}
