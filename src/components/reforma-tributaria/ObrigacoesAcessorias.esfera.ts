/** Esfera federativa de uma obrigação do catálogo canônico. */
export type Esfera = 'federal' | 'estadual';

/** O catálogo canônico só tem obrigações federais (RFB/CAIXA/MTE) e estaduais (SEFAZ). */
export const esferaDoOrgao = (orgao: string): Esfera =>
  orgao === 'SEFAZ' ? 'estadual' : 'federal';
