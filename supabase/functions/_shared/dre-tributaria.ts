/**
 * DRE tributaria mensal — parte pura (sem I/O) de `gerar-dre-tributaria`.
 *
 * O que estava la (e por que saiu):
 *   - PIS 1,65% + COFINS 7,6% + ICMS 4% + ISS 2,5% + CBS "12%" + IBS "1,7%" +
 *     IS 0,4% somados sobre a receita: as aliquotas eram fixas no arquivo, o
 *     comentario dizia "12% CBS em 2026" (o cronograma oficial de 2026 e 0,9%)
 *     e as especies se somavam mesmo sendo regimes mutuamente exclusivos.
 *   - `custos = receitaLiquida * 0.55`, IRPJ 15% e CSLL 9% sobre esse "lucro":
 *     nao existe despesa lancada para o periodo, entao o lucro e o imposto
 *     sobre ele eram inventados.
 *   - `comparativo_regime_otimo` usava `receitaBruta * 0.22` como "tributos no
 *     Lucro Real" e chamava a diferenca de "economia potencial".
 *
 * O que a DRE usa agora (dado real):
 *   - receita bruta e tributo apurado de `faturamento_mensal` (`valor_impostos`);
 *   - quando `vw_dre_mensal` traz a mesma receita e o mesmo total, usa o split
 *     por esfera (federal/municipal) dela — conferido valor a valor, para nao
 *     herdar uma view com numero divergente;
 *   - especies (CBS/IBS/IS/PIS/COFINS/ICMS/ISS) ficam 0 e a resposta declara
 *     `decomposicao: 'nao_disponivel'`: a tabela de origem nao separa especie;
 *   - custos/lucro/IRPJ/CSLL ficam null e a resposta explica que nao ha despesa
 *     lancada no periodo.
 */

export type DecomposicaoTributos = 'por_esfera' | 'nao_disponivel';

export interface EsferaDreMensal {
  receita_bruta: number | null;
  impostos_federais: number | null;
  impostos_municipais: number | null;
  total_tributos: number | null;
}

export interface DeducoesDre {
  cbs: number;
  ibs: number;
  imposto_seletivo: number;
  pis: number;
  cofins: number;
  icms: number;
  iss: number;
  total: number;
}

export interface DRETributariaCalculada {
  receita_bruta: number;
  deducoes: DeducoesDre;
  tributos_federal: number;
  tributos_municipal: number;
  decomposicao: DecomposicaoTributos;
  receita_liquida: number;
  custos: number | null;
  lucro_bruto: number | null;
  irpj: number | null;
  csll: number | null;
  lucro_liquido: number | null;
  carga_tributaria_pct: number;
  comparativo_regime_otimo: null;
  observacoes: string[];
}

export interface EntradaDreTributaria {
  receitaBruta: number;
  valorImpostos: number;
  esfera?: EsferaDreMensal | null;
}

const TOLERANCIA = 0.01;

function arredondar(valor: number): number {
  return Math.round(valor);
}

/**
 * A view mensal so e usada quando ela concorda com o faturamento do periodo:
 * receita igual, total de tributos igual e federal+municipal fechando com o
 * total. Qualquer divergencia (view defasada, stub, empresa sem rateio) volta
 * para `nao_disponivel` em vez de mostrar numero de outra fonte.
 */
export function esferaConfiavel(
  esfera: EsferaDreMensal | null | undefined,
  receitaBruta: number,
  valorImpostos: number
): esfera is EsferaDreMensal {
  if (!esfera) return false;
  const {
    receita_bruta: receita,
    impostos_federais: federal,
    impostos_municipais: municipal,
  } = esfera;
  const total = esfera.total_tributos;
  if (receita == null || total == null || federal == null || municipal == null) return false;
  if (Math.abs(receita - receitaBruta) > TOLERANCIA) return false;
  if (Math.abs(total - valorImpostos) > TOLERANCIA) return false;
  return Math.abs(federal + municipal - total) <= TOLERANCIA;
}

export function calcularDreTributaria({
  receitaBruta,
  valorImpostos,
  esfera,
}: EntradaDreTributaria): DRETributariaCalculada {
  const receita = Math.max(0, Number(receitaBruta) || 0);
  const tributos = Math.max(0, Number(valorImpostos) || 0);
  const usaEsfera = esferaConfiavel(esfera, receita, tributos);

  const total = usaEsfera ? Number(esfera!.total_tributos) : tributos;
  const federal = usaEsfera ? Number(esfera!.impostos_federais) : 0;
  const municipal = usaEsfera ? Number(esfera!.impostos_municipais) : 0;

  const observacoes: string[] = [
    'CBS, IBS, Imposto Seletivo, PIS, COFINS, ICMS e ISS não são calculados aqui: ' +
      'faturamento_mensal registra apenas o total de tributos apurado na competência.',
  ];
  if (!usaEsfera) {
    observacoes.push(
      'Sem rateio por esfera para o período: a view mensal não trouxe receita e tributos ' +
        'coincidentes com o faturamento lançado.'
    );
  }
  observacoes.push(
    'Custos, lucro bruto, IRPJ, CSLL e resultado não são calculados: não há despesas ' +
      'lançadas para a competência.'
  );

  return {
    receita_bruta: arredondar(receita),
    deducoes: {
      cbs: 0,
      ibs: 0,
      imposto_seletivo: 0,
      pis: 0,
      cofins: 0,
      icms: 0,
      iss: 0,
      total: arredondar(total),
    },
    tributos_federal: arredondar(federal),
    tributos_municipal: arredondar(municipal),
    decomposicao: usaEsfera ? 'por_esfera' : 'nao_disponivel',
    receita_liquida: arredondar(receita - total),
    custos: null,
    lucro_bruto: null,
    irpj: null,
    csll: null,
    lucro_liquido: null,
    carga_tributaria_pct: receita > 0 ? Math.round((total / receita) * 1000) / 10 : 0,
    comparativo_regime_otimo: null,
    observacoes,
  };
}
