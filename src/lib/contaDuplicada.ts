const MARCA = 'DUPLICIDADE_DETECTADA:';

/** Recusa por conta duplicada: o banco diz qual já existe. Nulo quando é outro erro. */
export function mensagemContaDuplicada(error: Error): string | null {
  const original = (error as { cause?: { message?: string } }).cause?.message ?? error.message;
  const inicio = original.indexOf(MARCA);
  return inicio === -1 ? null : original.slice(inicio + MARCA.length).trim();
}
