// Destinatários de relatório por e-mail: só gente da própria empresa.
//
// FIN-09/FIN-10 da auditoria de saída de informação: o agendamento aceitava
// qualquer e-mail digitado na tela e mandava PDF + link assinado para fora.
// Aqui a lista é filtrada pelos e-mails dos usuários ativos vinculados à
// empresa; endereço externo é descartado e registrado no log de quem chamou.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

export interface FiltroDestinatarios {
  permitidos: string[];
  recusados: string[];
}

function normalizar(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Devolve os destinatários que pertencem à empresa. `permitidos` vazios
 * significam envio abortado — nunca caia para a lista original.
 */
export async function filtrarDestinatariosInternos(
  supabase: SupabaseClient,
  empresaId: string,
  destinatarios: string[]
): Promise<FiltroDestinatarios> {
  const pedidos = [...new Set(destinatarios.map(normalizar).filter(Boolean))];
  if (pedidos.length === 0) return { permitidos: [], recusados: [] };

  const { data: vinculos, error } = await (supabase as SupabaseClient<any>)
    .from('user_empresas')
    .select('user_id')
    .eq('empresa_id', empresaId)
    .eq('ativo', true);
  if (error) throw new Error(`destinatarios internos: ${error.message}`);

  const userIds = (vinculos ?? []).map((v) => v.user_id as string).filter(Boolean);
  if (userIds.length === 0) {
    return { permitidos: [], recusados: pedidos };
  }

  // `profiles.id` É o uid de auth; `profiles.user_id` está preenchido em 1 dos
  // 3 perfis de produção. Filtrar por `user_id` devolvia zero destinatário e
  // abortava todo envio. Mesmo filtro de enviar-digest-conformidade.
  const { data: perfis, error: errPerfis } = await (supabase as SupabaseClient<any>)
    .from('profiles')
    .select('email')
    .in('id', userIds);
  if (errPerfis) throw new Error(`destinatarios internos: ${errPerfis.message}`);

  const internos = new Set(
    (perfis ?? []).map((p) => normalizar(String(p.email ?? ''))).filter(Boolean)
  );

  const permitidos = pedidos.filter((e) => internos.has(e));
  const recusados = pedidos.filter((e) => !internos.has(e));
  return { permitidos, recusados };
}
