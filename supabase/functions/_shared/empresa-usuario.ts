// Empresa que o usuario autenticado realmente acessa.
//
// As integracoes rodam com service_role, que ignora RLS na escrita. Sem
// empresa_id nem user_id no payload, o registro entra no banco mas nenhuma
// policy de leitura o devolve (`empresa_acessivel(empresa_id)` ou
// `user_id = auth.uid()`), e o dado importado fica invisivel apesar do
// contador de sucesso.
//
// Nao pega "a primeira empresa cadastrada": resolve pelo vinculo do proprio
// usuario em user_empresas, preferindo a empresa padrao dele.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

export async function resolverEmpresaDoUsuario(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  const { data, error } = await supabase
    .from('user_empresas')
    .select('empresa_id, is_default')
    .eq('user_id', userId)
    .eq('ativo', true)
    .order('is_default', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`resolver empresa do usuario: ${error.message}`);
  }
  const empresaId = data?.empresa_id as string | undefined;
  if (!empresaId) {
    throw new Error(
      'Usuario autenticado nao tem empresa ativa vinculada em user_empresas — vincule antes de sincronizar'
    );
  }
  return empresaId;
}
