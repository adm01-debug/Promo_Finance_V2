import type { Json } from '@/integrations/supabase/types';

export const MAPEAMENTO_EXTRATO_PADRAO: Record<string, string> = {
  data: 'Data',
  descricao: 'Descrição',
  valor: 'Valor',
  tipo: 'Tipo',
};

/**
 * O mapeamento por conta vive dentro de `contas_bancarias.configuracoes_conciliacao`
 * (a tabela não tem coluna `mapeamento_extrato`).
 */
export function lerMapeamentoExtrato(config: unknown): Record<string, string> {
  const salvo = (config as { mapeamento_extrato?: unknown } | null)?.mapeamento_extrato;
  if (!salvo || typeof salvo !== 'object' || Array.isArray(salvo)) {
    return { ...MAPEAMENTO_EXTRATO_PADRAO };
  }
  return { ...MAPEAMENTO_EXTRATO_PADRAO, ...(salvo as Record<string, string>) };
}

export function mesclarMapeamentoExtrato(config: unknown, mapping: Record<string, string>): Json {
  const base =
    config && typeof config === 'object' && !Array.isArray(config)
      ? { ...(config as Record<string, unknown>) }
      : {};
  return { ...base, mapeamento_extrato: mapping } as Json;
}
