import type { Enums, Json, TablesInsert } from '@/integrations/supabase/types';
import {
  calcularCargaSimples,
  type CenarioCalculado,
  type FontesContabeis,
  type PremissasCenario,
} from '@/lib/contabilidade/simulacao-regimes';

export type LinhaTributoInsert = TablesInsert<'simulacao_tributos_detalhados'>;
type RegimeTributario = Enums<'regime_tributario_enum'>;

/** Qual lado da comparação a linha compõe. */
export type SistemaTributo = 'atual' | 'reforma';

export const ROTULO_SISTEMA: Record<SistemaTributo, string> = {
  atual: 'Regime atual',
  reforma: 'Cenário CBS/IBS',
};

const REGIME_POR_ROTULO: Record<string, RegimeTributario> = {
  'Simples Nacional': 'SIMPLES',
  'Lucro Presumido': 'PRESUMIDO',
  'Lucro Real': 'REAL',
};

/** Traduz o rótulo do diálogo (`REGIMES_ATUAIS`) para o enum `regime_tributario_enum`. */
export function regimeParaEnum(rotulo: string): RegimeTributario {
  const regime = REGIME_POR_ROTULO[rotulo];
  if (!regime) throw new Error(`Regime sem equivalente em regime_tributario_enum: ${rotulo}`);
  return regime;
}

// Alíquotas do sistema antigo usadas pelo motor (`simularComparativo` e `calcularCargaSimples`).
const ALIQ_ICMS = 0.18;
const ALIQ_ISS = 0.05;
const ALIQ_PIS = 0.0165;
const ALIQ_COFINS = 0.076;
const ALIQ_CPP_PATRONAL = 0.22; // 20% + RAT padrão de 2% do motor do Simples

const arred2 = (v: number) => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
/** `aliquota` tem CHECK entre 0 e 1 (fração, não percentual). */
const fracao = (v: number) =>
  Math.min(1, Math.max(0, Math.round((Number.isFinite(v) ? v : 0) * 1_000_000) / 1_000_000));

/** Alíquota implícita de um tributo não-cumulativo: líquido = alíquota × (faturamento − base de créditos). */
function aliquotaImplicita(
  liquido: number,
  creditos: number,
  faturamento: number,
  baseCreditos: number
): number {
  if (faturamento > baseCreditos) return liquido / (faturamento - baseCreditos);
  return baseCreditos > 0 ? creditos / baseCreditos : 0;
}

export interface EntradaTributosDetalhados {
  empresaId: string;
  simulacaoId: string;
  fontes: FontesContabeis;
  premissas: PremissasCenario;
  cenario: CenarioCalculado;
}

interface LinhaEntrada {
  sistema: SistemaTributo;
  tributo: string;
  base: number;
  aliquota: number;
  valor: number;
  baseLegal: string;
  creditos?: number;
  compoeCarga?: boolean;
  memoria?: Record<string, Json>;
}

/**
 * Converte o cenário calculado em linhas de `simulacao_tributos_detalhados`.
 *
 * - Lado `atual` soma `cargaAtual`: no Simples elegível, DAS + CPP/ICMS/ISS recolhidos fora do
 *   DAS; nos demais regimes (ou Simples inelegível), ICMS/ISS/PIS/COFINS do motor não-cumulativo.
 * - Lado `reforma`: CBS/IBS/IS e os resíduos de ICMS/ISS/PIS/COFINS do ano de transição. No
 *   ano-teste CBS/IBS ficam só como referência (`compoe_carga: false`), como em `calcularCenario`.
 * - `regime` é sempre o regime atual da empresa (o enum não tem valor para a reforma); o lado
 *   fica em `memoria_calculo.sistema`. `aliquota` é fração (0 a 1). O que não se aplica vai 0.
 */
export function montarLinhasTributos(entrada: EntradaTributosDetalhados): LinhaTributoInsert[] {
  const { empresaId, simulacaoId, fontes, premissas, cenario } = entrada;
  const { resultado, dados } = cenario;
  const regime = regimeParaEnum(premissas.regimeAtual);
  const linhas: LinhaTributoInsert[] = [];

  const add = (l: LinhaEntrada) => {
    linhas.push({
      empresa_id: empresaId,
      simulacao_id: simulacaoId,
      regime,
      tributo: l.tributo,
      base_calculo: arred2(l.base),
      aliquota: fracao(l.aliquota),
      valor_apurado: arred2(l.valor),
      base_legal: l.baseLegal,
      adicional: 0,
      fcp: 0,
      retencoes: 0,
      creditos: arred2(l.creditos ?? 0),
      memoria_calculo: {
        sistema: l.sistema,
        ordem: linhas.length + 1,
        compoe_carga: l.compoeCarga ?? true,
        ano_referencia: premissas.anoReferencia,
        ...l.memoria,
      },
    });
  };

  const faturamento = dados.faturamentoAnual;
  const baseVendas = faturamento * (dados.percentualVendas / 100);
  const baseServicos = faturamento * (dados.percentualServicos / 100);
  const baseCreditos = dados.comprasAnual + dados.servicosTomadosAnual;

  const simples =
    premissas.regimeAtual === 'Simples Nacional' ? calcularCargaSimples(fontes, premissas) : null;

  if (simples?.elegivel) {
    const memoria = { modelo: 'simples_nacional' };
    add({
      sistema: 'atual',
      tributo: 'DAS',
      base: faturamento,
      aliquota: faturamento > 0 ? simples.das / faturamento : 0,
      valor: simples.das,
      baseLegal: 'LC 123/2006, arts. 18 e 21 (Anexos I a V)',
      memoria: { ...memoria, anexo_informado: premissas.anexoSimples },
    });
    if (simples.cppForaDAS > 0) {
      add({
        sistema: 'atual',
        tributo: 'CPP patronal (fora do DAS)',
        base: simples.cppForaDAS / ALIQ_CPP_PATRONAL,
        aliquota: ALIQ_CPP_PATRONAL,
        valor: simples.cppForaDAS,
        baseLegal: 'LC 123/2006, art. 18 §5º-C (Anexo IV) e Lei 8.212/1991, art. 22',
        memoria,
      });
    }
    if (simples.icmsForaDAS > 0) {
      add({
        sistema: 'atual',
        tributo: 'ICMS (fora do DAS)',
        base: simples.icmsForaDAS / ALIQ_ICMS,
        aliquota: ALIQ_ICMS,
        valor: simples.icmsForaDAS,
        baseLegal: 'LC 123/2006, arts. 19 e 20 (sublimite estadual)',
        memoria,
      });
    }
    if (simples.issForaDAS > 0) {
      add({
        sistema: 'atual',
        tributo: 'ISS (fora do DAS)',
        base: simples.issForaDAS / ALIQ_ISS,
        aliquota: ALIQ_ISS,
        valor: simples.issForaDAS,
        baseLegal: 'LC 123/2006, arts. 19 e 20 (sublimite estadual)',
        memoria,
      });
    }
  } else {
    const memoria = { modelo: 'nao_cumulativo_motor' };
    add({
      sistema: 'atual',
      tributo: 'ICMS',
      base: baseVendas,
      aliquota: ALIQ_ICMS,
      valor: resultado.icmsAntigo,
      baseLegal: 'LC 87/1996 (ICMS), alíquota de referência do motor',
      memoria,
    });
    add({
      sistema: 'atual',
      tributo: 'ISS',
      base: baseServicos,
      aliquota: ALIQ_ISS,
      valor: resultado.issAntigo,
      baseLegal: 'LC 116/2003 (ISS), alíquota de referência do motor',
      memoria,
    });
    add({
      sistema: 'atual',
      tributo: 'PIS',
      base: faturamento,
      aliquota: ALIQ_PIS,
      valor: resultado.pisAntigo,
      creditos: baseCreditos * ALIQ_PIS,
      baseLegal: 'Lei 10.637/2002 (PIS não-cumulativo)',
      memoria,
    });
    add({
      sistema: 'atual',
      tributo: 'COFINS',
      base: faturamento,
      aliquota: ALIQ_COFINS,
      valor: resultado.cofinsAntigo,
      creditos: baseCreditos * ALIQ_COFINS,
      baseLegal: 'Lei 10.833/2003 (COFINS não-cumulativa)',
      memoria,
    });
  }

  const compoeNovo = !cenario.anoTeste;
  const memoriaNovo = { ano_teste: cenario.anoTeste };
  add({
    sistema: 'reforma',
    tributo: 'CBS',
    base: faturamento,
    aliquota: aliquotaImplicita(
      resultado.cbsNovo,
      resultado.creditosCBSRecuperaveis,
      faturamento,
      baseCreditos
    ),
    valor: resultado.cbsNovo,
    creditos: resultado.creditosCBSRecuperaveis,
    baseLegal: 'LC 214/2025 (CBS)',
    compoeCarga: compoeNovo,
    memoria: memoriaNovo,
  });
  add({
    sistema: 'reforma',
    tributo: 'IBS',
    base: faturamento,
    aliquota: aliquotaImplicita(
      resultado.ibsNovo,
      resultado.creditosIBSRecuperaveis,
      faturamento,
      baseCreditos
    ),
    valor: resultado.ibsNovo,
    creditos: resultado.creditosIBSRecuperaveis,
    baseLegal: 'LC 214/2025 (IBS)',
    compoeCarga: compoeNovo,
    memoria: memoriaNovo,
  });
  if (resultado.isNovo > 0) {
    add({
      sistema: 'reforma',
      tributo: 'IS',
      base: baseVendas,
      aliquota: baseVendas > 0 ? resultado.isNovo / baseVendas : 0,
      valor: resultado.isNovo,
      baseLegal: 'LC 214/2025 (Imposto Seletivo)',
      compoeCarga: compoeNovo,
      memoria: memoriaNovo,
    });
  }

  const residuais: Array<[string, number, number, string]> = [
    ['ICMS', cenario.residuais.icms, resultado.icmsAntigo, 'EC 132/2023 e LC 214/2025 (transição)'],
    ['ISS', cenario.residuais.iss, resultado.issAntigo, 'EC 132/2023 e LC 214/2025 (transição)'],
    ['PIS', cenario.residuais.pis, resultado.pisAntigo, 'LC 214/2025 (transição)'],
    ['COFINS', cenario.residuais.cofins, resultado.cofinsAntigo, 'LC 214/2025 (transição)'],
  ];
  for (const [nome, residual, antigo, baseLegal] of residuais) {
    if (residual <= 0) continue;
    add({
      sistema: 'reforma',
      tributo: `${nome} (residual da transição)`,
      base: antigo,
      aliquota: antigo > 0 ? residual / antigo : 0,
      valor: residual,
      baseLegal,
      memoria: { modelo: 'nao_cumulativo_motor' },
    });
  }

  return linhas;
}

export interface LinhaTributoLida {
  id: string;
  tributo: string;
  regime: string;
  base_calculo: number;
  aliquota: number;
  valor_apurado: number;
  creditos: number;
  base_legal: string;
  memoria_calculo: Json | null;
}

export interface GrupoTributos {
  sistema: SistemaTributo | 'outros';
  rotulo: string;
  linhas: LinhaTributoLida[];
  /** Soma só das linhas que compõem a carga do lado (exclui referência de ano-teste). */
  total: number;
}

function memoriaDe(l: LinhaTributoLida): Record<string, Json | undefined> {
  const m = l.memoria_calculo;
  return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
}

export function compoeCarga(linha: LinhaTributoLida): boolean {
  return memoriaDe(linha).compoe_carga !== false;
}

/** Agrupa por lado (regime atual x CBS/IBS), na ordem gravada; linhas sem memória vão para "outros". */
export function agruparTributos(linhas: LinhaTributoLida[]): GrupoTributos[] {
  const ordemDe = (l: LinhaTributoLida) => Number(memoriaDe(l).ordem) || 0;
  const definicoes: Array<[GrupoTributos['sistema'], string]> = [
    ['atual', ROTULO_SISTEMA.atual],
    ['reforma', ROTULO_SISTEMA.reforma],
    ['outros', 'Outros'],
  ];
  const grupos: GrupoTributos[] = [];
  for (const [sistema, rotulo] of definicoes) {
    const doGrupo = linhas
      .filter((l) => {
        const s = memoriaDe(l).sistema;
        return sistema === 'outros' ? s !== 'atual' && s !== 'reforma' : s === sistema;
      })
      .sort((a, b) => ordemDe(a) - ordemDe(b) || a.tributo.localeCompare(b.tributo, 'pt-BR'));
    if (doGrupo.length === 0) continue;
    const total = doGrupo.filter(compoeCarga).reduce((s, l) => s + Number(l.valor_apurado), 0);
    grupos.push({ sistema, rotulo, linhas: doGrupo, total: arred2(total) });
  }
  return grupos;
}

export function formatarPercentual(fracaoValor: number | null | undefined): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(fracaoValor ?? 0));
}
