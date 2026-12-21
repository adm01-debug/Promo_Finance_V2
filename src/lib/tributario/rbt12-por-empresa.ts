/**
 * RBT12 (receita bruta dos últimos 12 meses) por empresa.
 *
 * `public.empresas` NÃO tem coluna de receita: o dado vive em
 * `public.regimes_simulados.rbt12`, gravado pela simulação de regime
 * (`20260417150749_b6e9c524`). Cada simulação é um retrato de um ano, então a
 * candidata do motor deve usar o retrato MAIS RECENTE por empresa.
 */
export interface SimulacaoRbt12 {
  empresa_id: string;
  rbt12: number | null;
  data_simulacao: string;
}

/**
 * Reduz as simulações ao RBT12 mais recente de cada empresa.
 * `data_simulacao` chega em ISO; comparação lexicográfica é equivalente à
 * cronológica. Empresas sem valor positivo ficam fora do mapa.
 */
export function rbt12PorEmpresa(simulacoes: readonly SimulacaoRbt12[]): Record<string, number> {
  const maisRecente = new Map<string, { rbt12: number; data: string }>();

  for (const simulacao of simulacoes) {
    const rbt12 = simulacao.rbt12;
    if (typeof rbt12 !== 'number' || !Number.isFinite(rbt12) || rbt12 <= 0) continue;

    const atual = maisRecente.get(simulacao.empresa_id);
    if (!atual || simulacao.data_simulacao > atual.data) {
      maisRecente.set(simulacao.empresa_id, { rbt12, data: simulacao.data_simulacao });
    }
  }

  const resultado: Record<string, number> = {};
  for (const [empresaId, { rbt12 }] of maisRecente) resultado[empresaId] = rbt12;
  return resultado;
}

/**
 * Receita efetivamente recebida de uma conta a receber.
 *
 * `valor_recebido` só existe depois da baixa; quando a conta foi quitada
 * sem esse detalhe o valor cheio é a melhor aproximação.
 * `valor_final` (com juros/multa/desconto aplicados) vence `valor` (original).
 */
export interface ContaRecebidaRbt12 {
  empresa_id: string | null;
  valor: number | null;
  valor_recebido: number | null;
  valor_final: number | null;
  data_emissao: string | null;
  data_vencimento: string | null;
  data_recebimento: string | null;
  status: string | null;
}

/** Status que representam dinheiro que já entrou no caixa. */
const STATUS_RECEBIDO = new Set(['pago', 'recebido', 'quitado', 'recebida']);

/** Status que nunca contam como receita: a cobrança deixou de existir. */
const STATUS_DESCARTADO = new Set(['cancelado', 'cancelada']);

function valorDaConta(conta: ContaRecebidaRbt12): number {
  const candidatos = [conta.valor_recebido, conta.valor_final, conta.valor];
  for (const valor of candidatos) {
    if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0) return valor;
  }
  return 0;
}

/**
 * RBT12 derivado do caixa real: soma do que foi recebido por empresa nos
 * últimos 12 meses contados a partir de `referencia`.
 *
 * Serve de fallback para empresas que nunca simularam regime — a simulação
 * continua tendo prioridade, porque é declaração explícita do usuário.
 *
 * A competência da conta é, nesta ordem: `data_recebimento` (momento do
 * caixa), `data_emissao` e, por último, `data_vencimento` — contas quitadas
 * têm `data_recebimento`, que é a data fiscal correta do regime de caixa.
 * Empresas sem receita no período ficam FORA do mapa: ausência é diferente
 * de zero receita, e o motor trata as duas de formas distintas.
 */
export function rbt12PorRecebimentos(
  contas: readonly ContaRecebidaRbt12[],
  referencia: Date = new Date()
): Record<string, number> {
  const inicio = new Date(
    Date.UTC(referencia.getUTCFullYear() - 1, referencia.getUTCMonth(), referencia.getUTCDate())
  );
  const limite = referencia.toISOString().slice(0, 10);
  const inicioIso = inicio.toISOString().slice(0, 10);

  const totais = new Map<string, number>();

  for (const conta of contas) {
    if (!conta.empresa_id) continue;
    if (conta.status && STATUS_DESCARTADO.has(conta.status.toLowerCase())) continue;
    if (conta.status && !STATUS_RECEBIDO.has(conta.status.toLowerCase())) continue;

    const competencia = conta.data_recebimento ?? conta.data_emissao ?? conta.data_vencimento;
    if (!competencia) continue;
    const dia = competencia.slice(0, 10);
    if (dia < inicioIso || dia > limite) continue;

    const valor = valorDaConta(conta);
    if (valor <= 0) continue;
    totais.set(conta.empresa_id, (totais.get(conta.empresa_id) ?? 0) + valor);
  }

  const resultado: Record<string, number> = {};
  for (const [empresaId, total] of totais) {
    resultado[empresaId] = Math.round(total * 100) / 100;
  }
  return resultado;
}

/**
 * Combina as duas fontes: a simulação manda; o caixa real preenche quem não
 * tem simulação.
 */
export function mesclarRbt12(
  porSimulacao: Record<string, number>,
  porRecebimento: Record<string, number>
): Record<string, number> {
  return { ...porRecebimento, ...porSimulacao };
}
