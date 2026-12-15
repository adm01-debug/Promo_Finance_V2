// Destino (empresa, dono) dos alertas de integracao, compartilhado entre
// bling-webhook, bling-proxy e bitrix24-sync (etapa 067, movido ao _shared na 077).
//
// As Edge Functions rodam com service_role, que ignora RLS na escrita.
// `alertas.user_id` e NOT NULL DEFAULT uid(); insert com service_role manda
// uid() = NULL e viola 23502, e o `trg_alertas_set_empresa` nao preenche nada
// sem user_id. Sem par (empresa, dono) o alerta nao tem como ser gravado nem
// lido por ninguem (policy `alertas_owner_select`).

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { RetryableError } from './webhook-idempotency.ts';

const ROLES_DESTINATARIO = ['admin', 'financeiro'];

/** Tabela de credencial que indica as empresas conectadas a cada integracao. */
export type FonteConexao = 'bling_tokens' | 'bitrix_oauth_tokens';

export interface DestinoAlerta {
  empresaId: string;
  userId: string;
}

export interface DadosAlerta {
  tipo: string;
  titulo: string;
  mensagem: string;
  prioridade: 'baixa' | 'media' | 'alta';
  entidade_tipo: string;
  entidade_id: string;
  acao_url: string;
}

// Empresas conectadas -> dono do aviso em cada uma. Nao usar "o primeiro
// perfil": o aviso financeiro de uma empresa iria para outra.
export async function resolverDestinoAlerta(
  supabase: SupabaseClient,
  fonte: FonteConexao = 'bling_tokens'
): Promise<DestinoAlerta[]> {
  const { data: tokens, error: errTokens } = await supabase.from(fonte).select('empresa_id');

  if (errTokens) throw new RetryableError(`select ${fonte}: ${errTokens.message}`);

  const empresas = [...new Set((tokens ?? []).map((t) => t.empresa_id as string))].filter(Boolean);

  if (empresas.length === 0) {
    throw new RetryableError(`nenhuma empresa conectada (${fonte}) para receber o alerta`);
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
    throw new RetryableError('nenhum destinatario admin/financeiro para o alerta');
  }

  return destinos;
}

/** Nome usado pela etapa 067 (alias de `resolverDestinoAlerta`). */
export const resolverDestinoAlertaBling = (supabase: SupabaseClient) =>
  resolverDestinoAlerta(supabase, 'bling_tokens');

export async function criarAlerta(
  supabase: SupabaseClient,
  dados: DadosAlerta,
  fonte: FonteConexao = 'bling_tokens'
): Promise<DestinoAlerta[]> {
  const destinos = await resolverDestinoAlerta(supabase, fonte);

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

/** Nome usado pelas etapas 067/068 (alias de `criarAlerta`). */
export const criarAlertaBling = (supabase: SupabaseClient, dados: DadosAlerta) =>
  criarAlerta(supabase, dados, 'bling_tokens');

/** Nome usado pelas etapas 067/068 (alias de `DadosAlerta`). */
export type DadosAlertaBling = DadosAlerta;
