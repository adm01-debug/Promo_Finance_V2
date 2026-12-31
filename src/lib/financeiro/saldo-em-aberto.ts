import { centsToValue, valueToCents } from '@/lib/currency';

/** Quanto falta quitar de um título, em centavos exatos e nunca negativo. */
export function saldoEmAberto(
  valor: number | null | undefined,
  jaQuitado: number | null | undefined
): number {
  return centsToValue(Math.max(0, valueToCents(valor ?? 0) - valueToCents(jaQuitado ?? 0)));
}
