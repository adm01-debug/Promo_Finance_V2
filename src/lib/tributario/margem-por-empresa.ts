/**
 * Margem média histórica por empresa, derivada do fluxo real de caixa.
 *
 * O motor de recomendação usa `margemMedia` como proxy de saúde operacional
 * (`recomendar-empresa.ts:127`). A coluna não existe em `public.empresas` e
 * não precisa existir: receita e despesa já estão registradas em
 * `contas_receber` e `contas_pagar`.
 *
 * Margem = (receita recebida - despesa paga) / receita recebida, em pontos
 * percentuais. Empresa sem receita no período fica FORA do mapa: margem não
 * definida é diferente de margem zero, e o motor distingue as duas.
 */

/** Status de dinheiro que efetivamente entrou (receita). */
const STATUS_RECEBIDO = new Set(['pago', 'recebido', 'quitado', 'recebida']);
/** Status de dinheiro que efetivamente saiu (despesa). */
const STATUS_PAGO = new Set(['pago', 'paga', 'quitado', 'quitada']);
/** Status descartados: a cobrança deixou de existir. */
const STATUS_DESCARTADO = new Set(['cancelado', 'cancelada']);

export interface MovimentoMargem {
  empresa_id: string | null;
  valor: number | null;
  valor_efetivo: number | null;
  valor_final: number | null;
  data_competencia: string | null;
  status: string | null;
}

function valorMovimento(mov: MovimentoMargem): number {
  for (const valor of [mov.valor_efetivo, mov.valor_final, mov.valor]) {
    if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0) return valor;
  }
  return 0;
}

function somar(
  movimentos: readonly MovimentoMargem[],
  aceitos: Set<string>,
  inicioIso: string,
  limiteIso: string
): Map<string, number> {
  const totais = new Map<string, number>();
  for (const mov of movimentos) {
    if (!mov.empresa_id) continue;
    const status = mov.status?.toLowerCase();
    if (status && STATUS_DESCARTADO.has(status)) continue;
    if (status && !aceitos.has(status)) continue;
    if (!mov.data_competencia) continue;
    const dia = mov.data_competencia.slice(0, 10);
    if (dia < inicioIso || dia > limiteIso) continue;
    const valor = valorMovimento(mov);
    if (valor <= 0) continue;
    totais.set(mov.empresa_id, (totais.get(mov.empresa_id) ?? 0) + valor);
  }
  return totais;
}

/**
 * Margem média (pontos percentuais) por empresa nos últimos 12 meses.
 * Pode ser negativa quando a despesa supera a receita — é informação real.
 */
export function margemPorEmpresa(
  receitas: readonly MovimentoMargem[],
  despesas: readonly MovimentoMargem[],
  referencia: Date = new Date()
): Record<string, number> {
  const inicio = new Date(
    Date.UTC(referencia.getUTCFullYear() - 1, referencia.getUTCMonth(), referencia.getUTCDate())
  );
  const inicioIso = inicio.toISOString().slice(0, 10);
  const limiteIso = referencia.toISOString().slice(0, 10);

  const receitaPorEmpresa = somar(receitas, STATUS_RECEBIDO, inicioIso, limiteIso);
  const despesaPorEmpresa = somar(despesas, STATUS_PAGO, inicioIso, limiteIso);

  const resultado: Record<string, number> = {};
  for (const [empresaId, receita] of receitaPorEmpresa) {
    if (receita <= 0) continue;
    const despesa = despesaPorEmpresa.get(empresaId) ?? 0;
    resultado[empresaId] = Math.round(((receita - despesa) / receita) * 10_000) / 100;
  }
  return resultado;
}
