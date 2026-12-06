import { useMutation } from '@tanstack/react-query';
import { EdgeFunctionError, invokeEdge } from '@/lib/edge-function-error';

const FUNCAO = 'calculo-iva';

/** Anos do cronograma de transição aceitos pela edge function `calculo-iva`. */
export const ANOS_IVA = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033] as const;
export type AnoIva = (typeof ANOS_IVA)[number];

/** Setores com redutor na edge function; os demais caem em `geral` (redutor 1). */
export const SETORES_IVA = [
  { valor: 'geral', rotulo: 'Geral (sem redutor)' },
  { valor: 'saude', rotulo: 'Saúde (redutor 60%)' },
  { valor: 'educacao', rotulo: 'Educação (redutor 60%)' },
  { valor: 'servicos_limpeza', rotulo: 'Serviços de limpeza (redutor 60%)' },
  { valor: 'agro', rotulo: 'Agropecuária (alíquota zero)' },
] as const;

export interface ParametrosCalculoIva {
  faturamentoAnual: number;
  ano: AnoIva;
  setor: string;
}

export interface ResultadoCalculoIva {
  ano: number;
  cbs: number;
  ibs: number;
  totalIVA: number;
  cargaEfetiva: number;
  config: {
    aliq_cbs: number;
    aliq_ibs: number;
    redutor_setorial: number;
  };
}

function mensagemIva(err: unknown): string {
  if (err instanceof EdgeFunctionError) {
    if (err.isAuthError) return 'Sua sessão expirou. Entre novamente para calcular o IVA.';
    if (err.isForbidden) return 'Você não tem permissão para usar a calculadora de IVA.';
    return err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

/**
 * Calcula CBS/IBS de um faturamento anual na edge function `calculo-iva`.
 * O cálculo fica no backend de propósito: o cronograma de alíquotas da
 * LC 214/2025 é o mesmo para todas as empresas e muda por lei, não por release.
 */
export function useCalculoIva() {
  const calcular = useMutation<ResultadoCalculoIva, unknown, ParametrosCalculoIva>({
    mutationFn: (parametros) =>
      invokeEdge<ResultadoCalculoIva>(FUNCAO, {
        faturamentoAnual: parametros.faturamentoAnual,
        ano: parametros.ano,
        setor: parametros.setor,
      }),
  });

  return {
    calcular: calcular.mutate,
    resultado: calcular.data ?? null,
    carregando: calcular.isPending,
    erro: calcular.isError ? mensagemIva(calcular.error) : null,
    jaCalculou: calcular.isSuccess || calcular.isError,
  };
}
