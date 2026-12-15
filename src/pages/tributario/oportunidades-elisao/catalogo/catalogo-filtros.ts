import type { EstrategiaRow } from './catalogo-schema';

export interface FiltrosCatalogo {
  busca: string;
  categoria: string; // 'todas' | valor | 'sem'
  risco: string; // 'todos' | BAIXO | MEDIO | ALTO
  status: string; // 'todos' | 'ativas' | 'inativas'
  cobertura: string; // 'todas' | 'motor' | 'manual'
}

export const FILTROS_INICIAIS: FiltrosCatalogo = {
  busca: '',
  categoria: 'todas',
  risco: 'todos',
  status: 'todos',
  cobertura: 'todas',
};

const normalizar = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const categoriaCombina = (categoria: string | null, filtro: string): boolean => {
  if (filtro === 'todas') return true;
  if (filtro === 'sem') return categoria === null;
  return categoria === filtro;
};

export function filtrarEstrategias(
  lista: readonly EstrategiaRow[],
  f: FiltrosCatalogo
): EstrategiaRow[] {
  const termo = normalizar(f.busca.trim());
  return lista.filter((e) => {
    if (!categoriaCombina(e.categoria, f.categoria)) return false;
    if (f.risco !== 'todos' && e.risco !== f.risco) return false;
    if (f.status === 'ativas' && !e.ativo) return false;
    if (f.status === 'inativas' && e.ativo) return false;
    if (!termo) return true;
    return normalizar(`${e.codigo} ${e.nome} ${e.descricao ?? ''} ${e.base_legal ?? ''}`).includes(
      termo
    );
  });
}
