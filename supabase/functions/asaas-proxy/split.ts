// Split de pagamento do Asaas: a tela (NovaCobrancaDialog) envia
// `split: [{ walletId, percentualValue }]`, mas o proxy montava o payload sem
// lê-lo — a tela mostrava o split e o Asaas nunca o recebia. Aqui o valor é
// validado antes de seguir para a API (carteira informada, percentual em
// (0, 100], soma até 100) para não repassar lixo ao provedor.

export interface SplitAsaas {
  walletId: string;
  percentualValue: number;
}

export type ResultadoSplit =
  { ok: true; split: SplitAsaas[] | undefined } | { ok: false; erro: string };

export function normalizarSplit(entrada: unknown): ResultadoSplit {
  if (entrada === undefined || entrada === null) return { ok: true, split: undefined };
  if (!Array.isArray(entrada)) return { ok: false, erro: 'split deve ser uma lista' };
  if (entrada.length === 0) return { ok: true, split: undefined };

  const split: SplitAsaas[] = [];
  let soma = 0;
  for (const item of entrada) {
    const walletId =
      item && typeof (item as Record<string, unknown>).walletId === 'string'
        ? ((item as Record<string, unknown>).walletId as string).trim()
        : '';
    const percentual = Number((item as Record<string, unknown> | null)?.percentualValue);
    if (!walletId) return { ok: false, erro: 'split: walletId é obrigatório' };
    if (!Number.isFinite(percentual) || percentual <= 0 || percentual > 100) {
      return { ok: false, erro: 'split: percentualValue deve ser maior que 0 e no máximo 100' };
    }
    soma += percentual;
    split.push({ walletId, percentualValue: percentual });
  }
  if (soma > 100 + 1e-9) return { ok: false, erro: 'split: a soma dos percentuais passa de 100%' };
  return { ok: true, split };
}
