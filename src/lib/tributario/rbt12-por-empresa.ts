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
