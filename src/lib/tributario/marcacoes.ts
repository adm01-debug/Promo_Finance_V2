import { supabase } from '@/integrations/supabase/client';
import type { AppRole } from '@/hooks/useAuth';

/** Papéis que podem resolver achado e justificar divergência (os mesmos da função no banco). */
export const PAPEIS_QUE_MARCAM: AppRole[] = ['admin', 'financeiro', 'operacional'];

export interface Marcacao {
  dados: { achado_id?: string; divergencia_id?: string; justificativa?: string };
  marcadoEm: Date;
}

/** Marcas já gravadas, por id do achado ou da divergência. A mais recente vale. */
export async function lerMarcacoes(empresaIds: string[]): Promise<Map<string, Marcacao>> {
  const { data, error } = await supabase.rpc(
    'marcacoes_tributarias' as never,
    {
      _empresa_ids: empresaIds,
    } as never
  );
  if (error) throw error;

  const marcas = new Map<string, Marcacao>();
  const linhas = (data ?? []) as unknown as { dados: Marcacao['dados']; marcado_em: string }[];
  for (const linha of linhas) {
    const chave = linha.dados?.achado_id ?? linha.dados?.divergencia_id;
    if (chave) marcas.set(chave, { dados: linha.dados, marcadoEm: new Date(linha.marcado_em) });
  }
  return marcas;
}
