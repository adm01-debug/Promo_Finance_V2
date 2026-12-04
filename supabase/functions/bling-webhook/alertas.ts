// Alerta do Bling com destinatario e empresa resolvidos.
//
// O webhook roda com service_role, que ignora RLS na escrita. `alertas.user_id`
// e NOT NULL DEFAULT uid(); insert com service_role manda uid() = NULL e viola
// 23502, e o `trg_alertas_set_empresa` nao preenche nada sem user_id. Sem par
// (empresa, dono) o alerta nao tem como ser gravado nem lido por ninguem
// (policy `alertas_owner_select`), entao o evento precisa voltar para a fila em
// vez de ser marcado como processado.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { RetryableError } from '../_shared/webhook-idempotency.ts';

const ROLES_DESTINATARIO = ['admin', 'financeiro'];

export interface DestinoAlerta {
  empresaId: string;
  userId: string;
}

export interface DadosAlertaBling {
  tipo: string;
  titulo: string;
  mensagem: string;
  prioridade: 'baixa' | 'media' | 'alta';
  entidade_tipo: string;
  entidade_id: string;
  acao_url: string;
}

// Empresas conectadas ao Bling -> dono do aviso em cada uma. Nao usar "o
// primeiro perfil": o aviso financeiro de uma empresa iria para outra.
export async function resolverDestinoAlertaBling(
  supabase: SupabaseClient
): Promise<DestinoAlerta[]> {
  const { data: tokens, error: errTokens } = await supabase
    .from('bling_tokens')
    .select('empresa_id');

  if (errTokens) throw new RetryableError(`select bling_tokens: ${errTokens.message}`);

  const empresas = [...new Set((tokens ?? []).map((t) => t.empresa_id as string))].filter(Boolean);

  if (empresas.length === 0) {
    throw new RetryableError('nenhuma empresa conectada ao Bling para receber o alerta');
  }

  const destinos: DestinoAlerta[] = [];

  for (const empresaId of empresas) {
    const { data: dono, error: errDono } = await supabase
      .from('profiles')
      .select('id')
      .eq('empresa_id', empresaId)
      .in('role', ROLES_DESTINATARIO)
      .limit(1)
      .maybeSingle();

    if (errDono) throw new RetryableError(`select profiles: ${errDono.message}`);
    if (dono?.id) {
      destinos.push({ empresaId, userId: dono.id as string });
      continue;
    }

    // Fallback do monitor-health: admin global recebe o que a empresa nao tem dono.
    const { data: admin, error: errAdmin } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .is('empresa_id', null)
      .limit(1)
      .maybeSingle();

    if (errAdmin) throw new RetryableError(`select profiles: ${errAdmin.message}`);
    if (admin?.id) destinos.push({ empresaId, userId: admin.id as string });
  }

  if (destinos.length === 0) {
    throw new RetryableError('nenhum destinatario admin/financeiro para o alerta do Bling');
  }

  return destinos;
}

export async function criarAlertaBling(
  supabase: SupabaseClient,
  dados: DadosAlertaBling
): Promise<DestinoAlerta[]> {
  const destinos = await resolverDestinoAlertaBling(supabase);

  for (const { empresaId, userId } of destinos) {
    const { error } = await supabase.from('alertas').insert({
      ...dados,
      user_id: userId,
      empresa_id: empresaId,
      lido: false,
    });
    if (error) throw new RetryableError(`insert alertas: ${error.message}`);
  }

  return destinos;
}
