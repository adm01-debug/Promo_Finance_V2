// Catálogo oficial de alíquotas de referência do IBS/CBS (RFB, dados abertos).
//
// A tabela `catalogo_aliquota_referencia` é alimentada pela edge
// `sync-aliquota-referencia` e é a série que diz quanto é a alíquota de
// referência em cada ano e ente. Até aqui ela só era lida no painel de
// telemetria administrativa; as calculadoras usavam apenas
// `CRONOGRAMA_OFICIAL`, que carrega o cronograma de transição.
//
// Escala: o catálogo guarda a alíquota em fração (0,113 = 11,3%), igual ao
// helper `pct()` das telas; `CRONOGRAMA_OFICIAL` guarda em pontos percentuais
// (0,9 = 0,9%). A conversão fica aqui, num só lugar.
import { supabase } from '@/integrations/supabase/client';

export type TributoAliquotaReferencia = 'cbs' | 'ibs_uf' | 'ibs_mun';

export interface AliquotaReferencia {
  tributo: TributoAliquotaReferencia;
  uf: string | null;
  municipio_ibge: string | null;
  /** Em fração (0,113 = 11,3%), como `pct()` espera. */
  aliquota: number;
  fonte: string | null;
  carregadoEm: string | null;
}

export const ROTULO_TRIBUTO_REFERENCIA: Record<TributoAliquotaReferencia, string> = {
  cbs: 'CBS',
  ibs_uf: 'IBS estadual',
  ibs_mun: 'IBS municipal',
};

/** Converte o valor do cronograma (pontos percentuais) para fração. */
export function fracaoDePercentual(percentual: number): number {
  const n = Number(percentual);
  return Number.isFinite(n) ? n / 100 : 0;
}

export async function buscarAliquotasReferencia(ano: number): Promise<AliquotaReferencia[]> {
  const { data, error } = await supabase
    .from('catalogo_aliquota_referencia')
    .select('tributo, uf, municipio_ibge, aliquota, fonte, carregado_em')
    .eq('ano', ano);

  if (error) throw error;

  return (data ?? [])
    .map((linha) => ({
      tributo: linha.tributo as TributoAliquotaReferencia,
      uf: linha.uf,
      municipio_ibge: linha.municipio_ibge,
      aliquota: Number(linha.aliquota) || 0,
      fonte: linha.fonte ?? null,
      carregadoEm: linha.carregado_em ?? null,
    }))
    .filter((linha) => linha.aliquota > 0);
}

export interface ResumoAliquotaReferencia {
  ano: number;
  /** Todos em fração (0,113 = 11,3%). */
  cbs: number | null;
  ibsUf: number | null;
  ibsMun: number | null;
  total: number | null;
  /** Quantos municípios da parcela municipal entraram na média. */
  municipios: number;
  fonte: string | null;
  carregadoEm: string | null;
}

function media(valores: number[]): number | null {
  if (valores.length === 0) return null;
  return valores.reduce((soma, v) => soma + v, 0) / valores.length;
}

/**
 * Resumo por ano: IBS estadual é um valor por UF, IBS municipal é por município e
 * vira média (a calculadora não pergunta o município).
 */
export function resumirAliquotasReferencia(
  linhas: readonly AliquotaReferencia[],
  ano: number
): ResumoAliquotaReferencia {
  const cbs = linhas.find((l) => l.tributo === 'cbs');
  const ibsUf = linhas.find((l) => l.tributo === 'ibs_uf');
  const municipais = linhas.filter((l) => l.tributo === 'ibs_mun');
  const ibsMun = media(municipais.map((l) => l.aliquota));

  const total = cbs && ibsUf && ibsMun !== null ? cbs.aliquota + ibsUf.aliquota + ibsMun : null;

  return {
    ano,
    cbs: cbs?.aliquota ?? null,
    ibsUf: ibsUf?.aliquota ?? null,
    ibsMun,
    total,
    municipios: municipais.length,
    fonte: cbs?.fonte ?? ibsUf?.fonte ?? null,
    carregadoEm: cbs?.carregadoEm ?? ibsUf?.carregadoEm ?? null,
  };
}

/**
 * Diferença entre o que o motor aplica (cronograma, em pontos percentuais) e a
 * referência oficial (fração), também em pontos percentuais.
 */
export function divergenciaEmPontosPercentuais(
  motorPercentual: number,
  referenciaFracao: number | null
): number | null {
  if (referenciaFracao === null) return null;
  return Number((motorPercentual - referenciaFracao * 100).toFixed(4));
}
