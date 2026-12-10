// HOOK: catálogo de estratégias de elisão (public.estrategias_elisao)
//
// Tabela global (sem empresa_id), 17 linhas em produção, legível por qualquer
// usuário autenticado (policy `estrategias_select_authenticated`). Guarda o que
// não existe em nenhum outro lugar do sistema: base legal, fórmula de cálculo,
// prazo, custo de implantação e impacto da Reforma de cada estratégia.
//
// Não confundir com `estrategias_elisao_catalogo` (8 linhas, lida por
// `useOportunidadesElisao`): são conjuntos de códigos diferentes — ver
// `src/pages/tributario/oportunidades-elisao/constants.ts`.

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type EstrategiaElisaoCatalogo = Database['public']['Tables']['estrategias_elisao']['Row'];

/**
 * Códigos que o motor de elisão avalia sozinho. Um por detector em
 * `src/lib/tributario/elisao/detectar-*.ts`; o teste de contrato
 * `__tests__/catalogo-estrategias-contrato.test.ts` falha se a lista divergir
 * dos arquivos de detector.
 */
export const CODIGOS_AVALIADOS_PELO_MOTOR: readonly string[] = [
  'BONIFICACAO',
  'DELIBERACAO_LUCROS',
  'DEPRECIACAO_ACELERADA',
  'DRAWBACK',
  'HOLDING',
  'JCP',
  'LEI_BEM',
  'MS_LC224',
  'PAT',
  'RECUPERACAO_PIS_COFINS',
  'REINTEGRA',
  'SUBVENCAO_ICMS',
  'SUDENE_SUDAM',
];

export interface RequisitosEstrategia {
  formula: string | null;
  reforma: string | null;
  prazoMeses: number | null;
  custoEstimado: number | null;
  criterios: [string, string][];
}

/** `requisitos` é jsonb livre: normaliza só o que a tela exibe. */
export function requisitosDaEstrategia(bruto: unknown): RequisitosEstrategia {
  const obj =
    bruto && typeof bruto === 'object' && !Array.isArray(bruto)
      ? (bruto as Record<string, unknown>)
      : {};
  const criteriosBruto =
    obj.criterios && typeof obj.criterios === 'object' && !Array.isArray(obj.criterios)
      ? (obj.criterios as Record<string, unknown>)
      : {};
  return {
    formula: typeof obj.formula === 'string' ? obj.formula : null,
    reforma: typeof obj.reforma === 'string' ? obj.reforma : null,
    prazoMeses: typeof obj.prazo_meses === 'number' ? obj.prazo_meses : null,
    custoEstimado: typeof obj.custo_estimado === 'number' ? obj.custo_estimado : null,
    criterios: Object.entries(criteriosBruto).map(([chave, valor]) => [
      chave,
      Array.isArray(valor) ? valor.join(', ') : String(valor),
    ]),
  };
}

export interface ResumoCatalogoElisao {
  total: number;
  avaliadasPeloMotor: number;
  somenteManuais: number;
  economiaMaxima: number | null;
}

export function resumirCatalogoElisao(
  estrategias: EstrategiaElisaoCatalogo[]
): ResumoCatalogoElisao {
  const avaliadas = estrategias.filter((e) =>
    CODIGOS_AVALIADOS_PELO_MOTOR.includes(e.codigo)
  ).length;
  const economias = estrategias
    .map((e) => e.economia_estimada_percentual)
    .filter((v): v is number => typeof v === 'number');
  return {
    total: estrategias.length,
    avaliadasPeloMotor: avaliadas,
    somenteManuais: estrategias.length - avaliadas,
    economiaMaxima: economias.length > 0 ? Math.max(...economias) : null,
  };
}

export function mensagemDeErroCatalogo(erro: unknown): string {
  if (erro instanceof Error && erro.message) return erro.message;
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const m = (erro as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return 'Não foi possível carregar o catálogo de estratégias.';
}

export function useCatalogoEstrategiasElisao() {
  return useQuery<EstrategiaElisaoCatalogo[]>({
    queryKey: ['catalogo-estrategias-elisao'],
    queryFn: async () => {
      const { data, error } = await supabase.from('estrategias_elisao').select('*').order('codigo');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 600_000,
  });
}
