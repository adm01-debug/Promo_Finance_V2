/** Formata milissegundos em texto curto (1m 5s / 5s / 320ms). */
export function formatarDuracao(ms: number | null): string {
  if (ms === null) return '?';
  if (ms >= 60000) return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
  if (ms >= 1000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms)}ms`;
}
