import { supabase } from '@/integrations/supabase/client';

/**
 * Nome (ou e-mail) de cada usuário, por id. Consulta à parte porque
 * `auditoria_financeira.user_id` não tem vínculo declarado com `profiles`: pedir os
 * dois numa consulta só é recusado pela API. Quem o leitor não pode ver fica de fora.
 */
export async function buscarNomesUsuarios(
  ids: (string | null | undefined)[]
): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((id): id is string => !!id))];
  if (unicos.length === 0) return new Map();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', unicos);
  if (error) throw error;
  return new Map((data ?? []).map((p) => [p.id, p.full_name || p.email || 'Sem nome']));
}

/** "Sistema" é quem age sem usuário; id sem nome visível é gente, e a tela diz isso. */
export function rotuloUsuario(nomes: Map<string, string>, id: string | null | undefined): string {
  if (!id) return 'Sistema';
  return nomes.get(id) ?? 'Outro usuário';
}
