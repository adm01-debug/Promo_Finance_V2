import {
  calcularFolha12m,
  calcularRBT12,
  type FaturamentoMes,
  type FolhaMes,
} from '../_shared/tributario-logic.ts';

/**
 * Valor anual tirado do histórico, quando o pedido não o informa (histórico do
 * mais recente para o mais antigo). Ano de referência com os 12 meses: o próprio
 * ano. Incompleto: os 12 meses anteriores ao mês de referência, pela mesma regra
 * de RBT12 do motor (CGSN 140/2018, art. 21).
 */
function anual<T extends { ano: number }>(
  hist: T[],
  ano: number,
  valor: (m: T) => number,
  dozeMesesAnteriores: number
): number {
  const soma = (meses: T[]) => meses.reduce((a, m) => a + valor(m), 0);
  const doAno = hist.filter((m) => m.ano === ano);
  if (doAno.length === 12) return soma(doAno);
  return dozeMesesAnteriores || soma(hist.slice(0, 12));
}

export const faturamentoAnualDoHistorico = (hist: FaturamentoMes[], ano: number, mes: number) =>
  anual(hist, ano, (m) => m.receita_bruta, calcularRBT12(hist, ano, mes));

export const folhaAnualDoHistorico = (hist: FolhaMes[], ano: number, mes: number) =>
  anual(hist, ano, (m) => m.total_folha, calcularFolha12m(hist, ano, mes));
