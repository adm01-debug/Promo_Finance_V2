/**
 * Endereço de quem chamou, como a plataforma informa. Conferido em produção em 27/12/2026 pela
 * `validate-ip-geo`: valores enviados pelo próprio chamador nestes três cabeçalhos não chegam
 * à função (são sobrescritos ou a chamada é recusada antes).
 */
export function ipDoCliente(req: Request): string | null {
  return (
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    null
  );
}
