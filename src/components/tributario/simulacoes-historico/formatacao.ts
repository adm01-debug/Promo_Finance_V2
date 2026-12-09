import type { ValorCampo } from '@/lib/tributario/simulacoes-historico';

export function formatarValorCampo(valor: ValorCampo): string {
  if (valor === null) return '—';
  return typeof valor === 'number'
    ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 4 })
    : valor;
}

/** Carga efetiva do motor já vem em percentual. */
export const formatarCarga = (pct: number): string => `${pct.toFixed(2)}%`;

/** Variação com sinal explícito; `null` => travessão. */
export function formatarVariacao(valor: number | null, formato: (n: number) => string): string {
  if (valor === null) return '—';
  return `${valor > 0 ? '+' : ''}${formato(valor)}`;
}
