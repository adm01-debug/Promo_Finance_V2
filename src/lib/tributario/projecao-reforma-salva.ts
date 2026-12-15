// PROJEÇÃO REFORMA TRIBUTÁRIA — persistência (tabela projecoes_reforma)
// Cada projeção salva = 1 linha por ano (2026-2033), agrupadas por `detalhes.lote_id`.

import { z } from 'zod';
import type { Json, Tables, TablesInsert } from '@/integrations/supabase/types';
import { projetarReforma, type ParametrosProjecao } from './projecao-reforma';

export type ProjecaoReformaRow = Tables<'projecoes_reforma'>;

/** Ano-base da "carga atual" (pré-reforma), igual ao KPI da página. */
export const ANO_BASE_CARGA_ATUAL = 2025;

const percentual = z.number().finite().min(0).max(100);

export const parametrosProjecaoSchema = z.object({
  faturamentoAnual: z.number().finite().positive('Informe um faturamento maior que zero.'),
  percentualServicos: percentual,
  percentualComercio: percentual.optional(),
  pisCofinsAtual: percentual.optional(),
  icmsAtual: percentual.optional(),
  issAtual: percentual.optional(),
  setor: z
    .enum(['geral', 'servicos', 'comercio', 'industria', 'saude', 'educacao', 'agro'])
    .optional(),
});

export const rotuloProjecaoSchema = z
  .string()
  .trim()
  .min(1, 'Informe um nome para a projeção.')
  .max(80, 'O nome pode ter no máximo 80 caracteres.');

export interface ProjecaoSalva {
  /** `detalhes.lote_id`; linhas sem lote viram grupos próprios (`legado:<created_at>`). */
  chave: string;
  rotulo: string;
  criadaEm: string;
  /** Parâmetros originais; null quando a linha não foi gravada por esta tela. */
  parametros: ParametrosProjecao | null;
  /** Linhas ordenadas por ano. */
  anos: ProjecaoReformaRow[];
}

type Detalhes = { lote_id?: unknown; rotulo?: unknown; parametros?: unknown };

function lerDetalhes(detalhes: Json | null): Detalhes {
  return detalhes && typeof detalhes === 'object' && !Array.isArray(detalhes)
    ? (detalhes as Detalhes)
    : {};
}

/** Gera as 8 linhas (uma por ano) a gravar, a partir do cálculo atual. */
export function montarLinhasProjecao(
  empresaId: string,
  rotulo: string,
  params: ParametrosProjecao,
  loteId: string
): TablesInsert<'projecoes_reforma'>[] {
  const r = projetarReforma(params);
  return r.projecoes.map((p) => ({
    empresa_id: empresaId,
    ano: p.ano,
    ano_referencia: ANO_BASE_CARGA_ATUAL,
    carga_atual: r.cargaAtual,
    carga_projetada_iva: p.cargaEfetiva,
    impacto_percentual: p.variacaoVsAtual,
    pis_cofins: p.pisCofins,
    icms: p.icms,
    iss: p.iss,
    cbs: p.cbs,
    ibs: p.ibs,
    total_tributos: p.totalTributos,
    carga_percentual: p.cargaEfetiva,
    detalhes: {
      lote_id: loteId,
      rotulo,
      parametros: params as unknown as Json,
      fase: p.fase,
      faturamento: p.faturamento,
      economia_acumulada: r.economiaAcumulada,
      pico_ano: r.picoTributario.ano,
    },
  }));
}

/** Agrupa as linhas da tabela em projeções salvas (mais recentes primeiro). */
export function agruparProjecoes(linhas: ProjecaoReformaRow[]): ProjecaoSalva[] {
  const grupos = new Map<string, ProjecaoSalva>();
  for (const linha of linhas) {
    const d = lerDetalhes(linha.detalhes);
    const chave = typeof d.lote_id === 'string' ? d.lote_id : `legado:${linha.created_at}`;
    let g = grupos.get(chave);
    if (!g) {
      const parsed = parametrosProjecaoSchema.safeParse(d.parametros);
      g = {
        chave,
        rotulo:
          typeof d.rotulo === 'string' && d.rotulo ? d.rotulo : `Projeção sem nome (${chave})`,
        criadaEm: linha.created_at,
        parametros: parsed.success ? parsed.data : null,
        anos: [],
      };
      grupos.set(chave, g);
    }
    g.anos.push(linha);
  }
  return [...grupos.values()]
    .map((g) => ({ ...g, anos: [...g.anos].sort((a, b) => a.ano - b.ano) }))
    .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
}
