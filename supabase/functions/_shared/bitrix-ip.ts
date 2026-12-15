// Dado pessoal fora do Bitrix: só identificador e nome.
//
// FIN-18 da auditoria de saída de informação: o CRM e as tasks recebiam texto
// livre com CNPJ, URL assinada de PDF, parecer de anomalia e descrição crua de
// entidade. Aqui o texto é montado com campos fixos, sem `[B]...[/B]` (que não
// existe na timeline) e sem dado pessoal — quem precisa do detalhe abre o
// sistema.

export function mascararCnpj(cnpj: string | null | undefined): string {
  const digitos = String(cnpj ?? '').replace(/\D/g, '');
  if (digitos.length !== 14) return 'cnpj não informado';
  return `CNPJ ***${digitos.slice(-2)}`;
}

export function semQuebraDeLinha(texto: string | null | undefined): string {
  return String(texto ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
}
