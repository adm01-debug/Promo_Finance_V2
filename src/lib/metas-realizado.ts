export type TipoMeta = 'receita' | 'despesa' | 'lucro';

export interface MovimentoPeriodo {
  data: string;
  tipo: string;
  valor: number;
}

export interface ResumoMetasPeriodo {
  receita: number;
  despesa: number;
  lucro: number;
  totalMovimentos: number;
}

const MES_REGEX = /^(\d{4})-(\d{2})/;

function pertenceAoPeriodo(data: string, ano: number, mes: number): boolean {
  const m = MES_REGEX.exec(data ?? '');
  if (!m) return false;
  return Number(m[1]) === ano && Number(m[2]) === mes;
}

function normalizarTipo(tipo: string): 'receita' | 'despesa' | null {
  const t = (tipo ?? '').toLowerCase().trim();
  if (t === 'receita' || t === 'entrada' || t === 'credito' || t === 'crédito') return 'receita';
  if (t === 'despesa' || t === 'saida' || t === 'saída' || t === 'debito' || t === 'débito')
    return 'despesa';
  return null;
}

/**
 * Consolida os movimentos bancários de um período e devolve o realizado por
 * tipo de meta. `lucro` é receita - despesa (pode ser negativo).
 */
export function resumirRealizadoPorPeriodo(
  movimentos: MovimentoPeriodo[],
  ano: number,
  mes: number,
): ResumoMetasPeriodo {
  let receita = 0;
  let despesa = 0;
  let totalMovimentos = 0;

  for (const mov of movimentos ?? []) {
    if (!pertenceAoPeriodo(mov?.data, ano, mes)) continue;
    const tipo = normalizarTipo(mov?.tipo);
    if (!tipo) continue;
    const valor = Number(mov.valor);
    if (!Number.isFinite(valor)) continue;
    totalMovimentos += 1;
    if (tipo === 'receita') receita += valor;
    else despesa += valor;
  }

  return {
    receita: Math.round(receita * 100) / 100,
    despesa: Math.round(despesa * 100) / 100,
    lucro: Math.round((receita - despesa) * 100) / 100,
    totalMovimentos,
  };
}

/** Percentual de atingimento da meta (0 quando a meta não é positiva). */
export function calcularAtingimento(realizado: number, valorMeta: number): number {
  const meta = Number(valorMeta);
  if (!Number.isFinite(meta) || meta <= 0) return 0;
  const pct = (realizado / meta) * 100;
  if (!Number.isFinite(pct)) return 0;
  return Math.round(Math.max(0, pct) * 10) / 10;
}

export function realizadoDaMeta(tipo: string, resumo: ResumoMetasPeriodo): number | null {
  switch (normalizarTipo(tipo) ?? tipo) {
    case 'receita':
      return resumo.receita;
    case 'despesa':
      return resumo.despesa;
    case 'lucro':
      return resumo.lucro;
    default:
      return null;
  }
}