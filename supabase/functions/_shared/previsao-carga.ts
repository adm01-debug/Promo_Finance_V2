/**
 * Projecao de carga tributaria — parte pura (sem I/O) de `prever-carga-tributaria`.
 *
 * A versao anterior inventava a base (R$ 28.500 fixos), a sazonalidade
 * (`Math.sin(i / 2) * 0.08`), a tendencia (+1,2% ao mes), a divisao CBS/IBS/IS
 * (36% / 51% / resto), a confianca (70 - 2,5 * i) e o impacto de cada
 * recomendacao (8% / 5% / 3% / 1% da base). Nada disso saia dos dados: o
 * historico real so fornecia a receita.
 *
 * Aqui a projecao usa apenas o historico real:
 *   - carga efetiva = tributo apurado / receita (mesma conta do benchmark e do
 *     detector de anomalias, via `carga-tributaria.ts`);
 *   - base mensal = carga efetiva sobre a receita media do periodo;
 *   - a projecao repete a carga atual nos meses futuros (sem tendencia nem
 *     sazonalidade — nenhuma das duas esta nos dados);
 *   - cenarios usam a dispersao observada (1 desvio-padrao da carga mensal) em
 *     vez de percentuais arbitrarios.
 *
 * Quando o historico nao permite apurar a carga (sem competencia, `valor_impostos`
 * zerado ou receita zero) devolve `sem_historico` com projecao vazia: e melhor
 * nao mostrar numero do que mostrar numero inventado.
 */
import { cargaEfetivaDeFaturamento } from './carga-tributaria.ts';

export interface HistoricoFaturamento {
  receita_bruta: number;
  valor_impostos: number;
}

export type OrigemPrevisaoCarga = 'dados_reais' | 'sem_historico';

export interface PrevisaoMesCarga {
  mes_offset: number;
  total_tributos: number;
  /** Nao rateado: `faturamento_mensal` nao separa CBS/IBS/IS. */
  cbs: number;
  /** Nao rateado: `faturamento_mensal` nao separa CBS/IBS/IS. */
  ibs: number;
  /** Nao rateado: `faturamento_mensal` nao separa CBS/IBS/IS. */
  imposto_seletivo: number;
  /** Sem modelo probabilistico associado: ver docstring do modulo. */
  confianca_pct: number;
}

export interface ProjecaoCargaTributaria {
  origem: OrigemPrevisaoCarga;
  historico_meses: number;
  /** Carga efetiva apurada no historico (% sobre receita), ou null quando indefinida. */
  carga_efetiva_pct: number | null;
  /** Receita media mensal do historico, arredondada. */
  receita_media_mensal: number;
  /** Carga projetada por mes (constante no periodo projetado). */
  base_mensal: number;
  /** Desvio-padrao da carga mensal observada (arredondado). */
  dispersao_mensal: number;
  previsao_base: PrevisaoMesCarga[];
  cenario_conservador_total: number;
  cenario_agressivo_total: number;
  resumo_executivo: string;
}

export const MESES_PROJETADOS_PADRAO = 6;

function media(valores: number[]): number {
  if (valores.length === 0) return 0;
  return valores.reduce((acc, v) => acc + v, 0) / valores.length;
}

/** Desvio-padrao populacional; 0 quando ha menos de duas amostras. */
function desvioPadrao(valores: number[]): number {
  if (valores.length < 2) return 0;
  const m = media(valores);
  const variancia = valores.reduce((acc, v) => acc + (v - m) ** 2, 0) / valores.length;
  return Math.sqrt(variancia);
}

function brl(valor: number): string {
  return `R$ ${Math.round(valor).toLocaleString('pt-BR')}`;
}

function resumoDadosReais(
  mesesProjetados: number,
  baseMensal: number,
  totalPeriodo: number,
  cargaEfetiva: number,
  receitaMedia: number,
  historicoMeses: number,
  dispersaoMensal: number,
): string {
  const base =
    `Projecao de ${mesesProjetados} meses: ${brl(baseMensal)}/mes e ${brl(totalPeriodo)} no periodo, ` +
    `a partir da carga efetiva de ${cargaEfetiva.toFixed(1)}% sobre receita media de ${brl(receitaMedia)} ` +
    `(${historicoMeses} competencia(s) de faturamento_mensal). ` +
    'A projecao repete a carga atual: nao aplica tendencia, sazonalidade nem modelo probabilistico.';
  if (dispersaoMensal <= 0) {
    return `${base} Historico sem dispersao entre as competencias — cenarios conservador e agressivo coincidem com a base.`;
  }
  return `${base} Cenarios usam a dispersao observada de ${brl(dispersaoMensal)}/mes (1 desvio-padrao).`;
}

function resumoSemHistorico(mesesLidos: number, cargaIndefinida: boolean): string {
  if (mesesLidos === 0) {
    return (
      'Sem previsao: nenhuma competencia encontrada em faturamento_mensal para esta empresa. ' +
      'Nenhum numero e estimado aqui — registre receita e tributo apurado por competencia para ativar a projecao.'
    );
  }
  if (cargaIndefinida) {
    return (
      `Sem previsao: ${mesesLidos} competencia(s) de faturamento_mensal, mas a carga efetiva e indefinida ` +
      '(valor_impostos zerado ou ausente). Nenhum numero e estimado aqui — registre o tributo apurado ' +
      'por competencia para ativar a projecao.'
    );
  }
  return (
    `Sem previsao: ${mesesLidos} competencia(s) de faturamento_mensal sem receita bruta positiva. ` +
    'Nenhum numero e estimado aqui.'
  );
}

export function projetarCargaTributaria(
  historico: HistoricoFaturamento[],
  mesesProjetados: number = MESES_PROJETADOS_PADRAO,
): ProjecaoCargaTributaria {
  const meses = Math.max(1, Math.trunc(mesesProjetados));
  const linhas = historico ?? [];
  const receitaMediaMensal = Math.round(
    media(linhas.map((l) => Number(l.receita_bruta ?? 0))),
  );
  const carga = cargaEfetivaDeFaturamento(linhas);

  const vazio = (
    cargaIndefinida: boolean,
  ): ProjecaoCargaTributaria => ({
    origem: 'sem_historico',
    historico_meses: linhas.length,
    carga_efetiva_pct: carga,
    receita_media_mensal: receitaMediaMensal,
    base_mensal: 0,
    dispersao_mensal: 0,
    previsao_base: [],
    cenario_conservador_total: 0,
    cenario_agressivo_total: 0,
    resumo_executivo: resumoSemHistorico(linhas.length, cargaIndefinida),
  });

  if (linhas.length === 0) return vazio(false);
  if (carga === null) return vazio(true);
  if (receitaMediaMensal <= 0) return vazio(false);

  const baseMensal = Math.round((receitaMediaMensal * carga) / 100);
  const dispersaoMensal = Math.round(
    desvioPadrao(linhas.map((l) => Number(l.valor_impostos ?? 0))),
  );

  const previsaoBase: PrevisaoMesCarga[] = Array.from(
    { length: meses },
    (_, indice) => ({
      mes_offset: indice + 1,
      total_tributos: baseMensal,
      cbs: 0,
      ibs: 0,
      imposto_seletivo: 0,
      confianca_pct: 0,
    }),
  );

  const totalPeriodo = baseMensal * meses;
  const cenarioConservadorTotal = (baseMensal + dispersaoMensal) * meses;
  const cenarioAgressivoTotal = Math.max(0, baseMensal - dispersaoMensal) * meses;

  return {
    origem: 'dados_reais',
    historico_meses: linhas.length,
    carga_efetiva_pct: carga,
    receita_media_mensal: receitaMediaMensal,
    base_mensal: baseMensal,
    dispersao_mensal: dispersaoMensal,
    previsao_base: previsaoBase,
    cenario_conservador_total: cenarioConservadorTotal,
    cenario_agressivo_total: cenarioAgressivoTotal,
    resumo_executivo: resumoDadosReais(
      meses,
      baseMensal,
      totalPeriodo,
      carga,
      receitaMediaMensal,
      linhas.length,
      dispersaoMensal,
    ),
  };
}