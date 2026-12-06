import { supabase } from '@/integrations/supabase/client';
import type { TablesInsert } from '@/integrations/supabase/types';
import type { ExtratoOFX } from '@/lib/ofx-parser';
import { toISOLocal } from '@/lib/formatters';

/**
 * Grava o extrato importado em /contas-bancarias. Ali a importação só exibia
 * toast e descartava o arquivo (D1-TS-13); a gravação usa a mesma tabela e a
 * mesma chave de deduplicação da tela de conciliação (`useConciliacao`), sem
 * o aceite automático de matches, que pertence à conciliação.
 */
export async function importarExtratoParaBanco(
  extrato: ExtratoOFX,
  contaBancariaId: string
): Promise<{ saved: number; duplicates: number }> {
  const rows: TablesInsert<'extrato_bancario'>[] = extrato.transacoes.map((t, i) => ({
    conta_bancaria_id: contaBancariaId,
    data: toISOLocal(t.data),
    descricao: t.descricao,
    valor: t.valor,
    tipo: t.tipo === 'credito' ? 'credito' : 'debito',
    numero_documento: t.numeroReferencia || null,
    numero_documento_banco: t.checkNum || null,
    codigo_transacao: t.tipoTransacao || null,
    arquivo_origem: extrato.nomeArquivo,
    importado_de: extrato.formato,
    importado_em: new Date().toISOString(),
    linha_arquivo: i + 1,
    hash_transacao: `${contaBancariaId}_${toISOLocal(t.data)}_${t.valor}_${t.descricao.slice(0, 30)}`,
    saldo: extrato.conta.saldoFinal || null,
  }));

  const hashes = rows.map((r) => r.hash_transacao).filter(Boolean) as string[];
  const { data: existing, error: erroExisting } = await supabase
    .from('extrato_bancario')
    .select('hash_transacao')
    .in('hash_transacao', hashes);
  if (erroExisting) throw erroExisting;

  const jaGravados = new Set(
    (existing ?? [])
      .map((r) => r.hash_transacao)
      .filter((h): h is string => typeof h === 'string')
  );
  const novos = rows.filter((r) => !r.hash_transacao || !jaGravados.has(r.hash_transacao));
  if (novos.length > 0) {
    const { error } = await supabase.from('extrato_bancario').insert(novos);
    if (error) throw error;
  }
  return { saved: novos.length, duplicates: rows.length - novos.length };
}
