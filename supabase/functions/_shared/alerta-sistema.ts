import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

/**
 * `alertas.user_id` é obrigatório e, com service_role, não há sessão que o
 * preencha: o alerta é gravado para cada destinatário que tenha conta.
 * A empresa vem do gatilho do banco, a partir do usuário.
 */
export async function registrarAlertaPorEmail(
  supabase: Pick<SupabaseClient, 'from'>,
  emails: string[],
  alerta: Record<string, unknown>
): Promise<string | null> {
  const procurados = [...new Set(emails.flatMap((e) => [e, e.toLowerCase()]))];
  if (!procurados.length) return null;
  const { data: perfis, error } = await supabase
    .from('profiles')
    .select('id')
    .in('email', procurados);
  if (error) return error.message;
  if (!perfis?.length) return null;
  const { error: erroInsert } = await supabase
    .from('alertas')
    .insert(perfis.map((p: { id: string }) => ({ ...alerta, user_id: p.id })));
  return erroInsert?.message ?? null;
}
