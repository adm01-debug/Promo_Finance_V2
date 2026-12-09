/**
 * Código COMPE (3 dígitos, tabela do Banco Central) dos bancos oferecidos no
 * seletor de "Nova conta bancária". Antes a tela gravava "000" para todos.
 */
const CODIGO_COMPE: Record<string, string> = {
  'Banco do Brasil': '001',
  Santander: '033',
  Caixa: '104',
  Bradesco: '237',
  Nubank: '260',
  'C6 Bank': '336',
  Itaú: '341',
  Inter: '077',
};

/** Devolve o código COMPE do banco ou `null` quando o nome não é conhecido. */
export function codigoCompe(nomeBanco: string): string | null {
  return CODIGO_COMPE[nomeBanco] ?? null;
}
