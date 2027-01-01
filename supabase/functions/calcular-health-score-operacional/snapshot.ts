import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

const TABELA = 'health_scores_operacionais';
const DIA_MS = 24 * 3600 * 1000;

/**
 * Nota de cerca de 7 dias atrás. O dia sai de `created_at`: `snapshot_data` é
 * jsonb em produção e as linhas antigas a têm vazia. O limite de 14 dias evita
 * comparar com uma nota de meses atrás e mostrá-la como variação de 7 dias.
 */
export async function notaDaSemanaAnterior(
  client: SupabaseClient,
  empresaId: string,
  agora = new Date()
): Promise<number | null> {
  const { data, error } = await client
    .from(TABELA)
    .select('score_total')
    .eq('empresa_id', empresaId)
    .lte('created_at', new Date(agora.getTime() - 7 * DIA_MS).toISOString())
    .gte('created_at', new Date(agora.getTime() - 14 * DIA_MS).toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.score_total == null ? null : Number(data.score_total);
}

/**
 * Uma nota por empresa e dia. Não usa upsert: a tabela não tem chave única de
 * empresa e dia, e o `ON CONFLICT` era recusado em toda execução.
 */
export async function gravarNotaDoDia(
  client: SupabaseClient,
  empresaId: string,
  nota: Record<string, unknown>,
  agora = new Date()
): Promise<void> {
  const dia = agora.toISOString().slice(0, 10);
  const linha = { ...nota, empresa_id: empresaId, snapshot_data: dia };

  const { data: existente, error: erroLeitura } = await client
    .from(TABELA)
    .select('id')
    .eq('empresa_id', empresaId)
    .gte('created_at', `${dia}T00:00:00.000Z`)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (erroLeitura) throw new Error(erroLeitura.message);

  const { error } = existente
    ? await client.from(TABELA).update(linha).eq('id', existente.id)
    : await client.from(TABELA).insert(linha);
  if (error) throw new Error(error.message);
}
