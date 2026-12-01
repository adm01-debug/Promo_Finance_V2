/**
 * Escopo de empresa "fail-closed" (E-051).
 *
 * Um filtro opcional (`if (empresaId) q = q.eq('empresa_id', empresaId)`)
 * deixa a consulta sair sem filtro enquanto o escopo ainda carrega, e a RLS
 * devolve todas as empresas acessíveis misturadas. Os hooks usam
 * `enabled: !!empresaId` (ou `ids.length > 0`) e o filtro sempre aplicado;
 * estes helpers cobrem o caminho que ignora `enabled` (ex.: `refetch()`).
 */

/** Devolve a empresa ou lança: sem empresa, nenhuma requisição sai. */
export function exigirEmpresa(empresaId: string | null | undefined): string {
  if (!empresaId) throw new Error('Empresa não selecionada');
  return empresaId;
}

/**
 * Escopo de telas multiempresa: um id, `'all'` ou a lista de ids acessíveis.
 * `'all'` (e os sentinelas legados `'todas'`/`'default'`) sozinho não vira
 * "sem filtro": a tela passa a lista explícita.
 */
export type EscopoEmpresas = string | readonly string[] | null | undefined;

const SENTINELAS_TODAS = new Set(['all', 'todas', 'default']);

/** Normaliza o escopo em lista de ids; vazia quando não há empresa. */
export function idsDoEscopo(escopo: EscopoEmpresas): string[] {
  if (!escopo) return [];
  if (typeof escopo === 'string') return SENTINELAS_TODAS.has(escopo) ? [] : [escopo];
  return escopo.filter((id) => id && !SENTINELAS_TODAS.has(id));
}
