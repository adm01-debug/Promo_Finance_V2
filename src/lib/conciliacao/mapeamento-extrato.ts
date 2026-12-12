import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

/**
 * Contrato do mapeamento de colunas de extrato CSV.
 *
 * `parseExtratoBancario` lê exatamente estas quatro chaves, e o destino é
 * `contas_bancarias.configuracoes_conciliacao.mapeamento_extrato` — é de lá que
 * `ImportarExtratoDialog` relê o layout antes de interpretar o arquivo.
 */
export const CHAVES_MAPEAMENTO_EXTRATO = ['data', 'descricao', 'valor', 'tipo'] as const;

export type ChaveMapeamentoExtrato = (typeof CHAVES_MAPEAMENTO_EXTRATO)[number];

export type MapeamentoExtrato = Record<ChaveMapeamentoExtrato, string>;

export const MAPEAMENTO_EXTRATO_PADRAO: MapeamentoExtrato = {
  data: 'Data',
  descricao: 'Descrição',
  valor: 'Valor',
  tipo: 'Tipo',
};

/**
 * Normaliza o Json livre do banco para o contrato do parser. Chave ausente ou
 * inválida cai no padrão, então uma conta antiga nunca quebra a importação.
 */
export function lerMapeamentoExtrato(configuracoes: unknown): MapeamentoExtrato {
  const bruto =
    configuracoes && typeof configuracoes === 'object'
      ? (configuracoes as Record<string, unknown>).mapeamento_extrato
      : null;
  if (!bruto || typeof bruto !== 'object') return { ...MAPEAMENTO_EXTRATO_PADRAO };

  const fonte = bruto as Record<string, unknown>;
  const lido = { ...MAPEAMENTO_EXTRATO_PADRAO };
  for (const chave of CHAVES_MAPEAMENTO_EXTRATO) {
    const valor = fonte[chave];
    if (typeof valor === 'string' && valor.trim() !== '') lido[chave] = valor.trim();
  }
  return lido;
}

/**
 * Grava só a chave do mapeamento, preservando `tolerancia_centavos`,
 * `aceite_automatico` e o restante de `configuracoes_conciliacao`.
 */
export async function salvarMapeamentoExtrato(
  contaBancariaId: string,
  mapeamento: MapeamentoExtrato
): Promise<MapeamentoExtrato> {
  const { data: conta, error: erroLeitura } = await supabase
    .from('contas_bancarias')
    .select('configuracoes_conciliacao')
    .eq('id', contaBancariaId)
    .maybeSingle();
  if (erroLeitura) throw erroLeitura;

  const atual =
    conta?.configuracoes_conciliacao && typeof conta.configuracoes_conciliacao === 'object'
      ? (conta.configuracoes_conciliacao as Record<string, unknown>)
      : {};

  const normalizado = lerMapeamentoExtrato({ mapeamento_extrato: mapeamento });
  const proximo = { ...atual, mapeamento_extrato: normalizado };

  const { error } = await supabase
    .from('contas_bancarias')
    .update({ configuracoes_conciliacao: proximo as unknown as Json })
    .eq('id', contaBancariaId);
  if (error) throw error;

  return normalizado;
}
