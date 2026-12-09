/**
 * Chamadas às RPCs de auditoria de tokens da conta (migration
 * 20261214100300). Os tipos de `types.ts` são gerados e ainda não conhecem
 * essas funções; por isso o cast local de `supabase.rpc` (mesmo padrão de
 * `usePixTemplates`). Nenhum token em claro trafega aqui: o hash nasce e fica
 * no banco.
 */
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import type { StatusTokenReset } from './tokens-conta';

interface RpcResultado<T> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

type RpcNome =
  | 'emitir_token_reset_senha'
  | 'status_token_reset_senha'
  | 'consumir_token_reset_senha'
  | 'listar_auditoria_reset_senha'
  | 'emitir_verificacao_email'
  | 'concluir_verificacao_email';

function chamarRpc<T>(fn: RpcNome, args?: Record<string, unknown>): Promise<RpcResultado<T>> {
  const rpc = supabase.rpc as unknown as (
    nome: RpcNome,
    params?: Record<string, unknown>
  ) => Promise<RpcResultado<T>>;
  return rpc(fn, args);
}

export interface AuditoriaResetLinha {
  id: string;
  user_email: string | null;
  token_final: string;
  emitido_em: string;
  expira_em: string;
  usado_em: string | null;
  ip_origem: string | null;
}

/** Admin: registra a emissão do reset aprovado. Falha só gera aviso: não impede o envio do e-mail. */
export async function registrarEmissaoResetSenha(email: string, ttlMinutos: number): Promise<void> {
  const { error } = await chamarRpc<string | null>('emitir_token_reset_senha', {
    p_user_email: email,
    p_ttl_minutos: ttlMinutos,
  });
  if (error) logger.warn('[tokens-conta] auditoria da emissão do reset não registrada', error);
}

interface StatusResetBruto {
  valido: boolean;
  usado_em: string | null;
  expira_em: string;
  emitido_em: string;
}

/**
 * Situação do último token de reset do usuário em sessão. `null` quando não há
 * registro ou a consulta falha: o Auth nativo segue como autoridade.
 */
export async function consultarStatusTokenReset(): Promise<StatusTokenReset | null> {
  try {
    const { data, error } = await chamarRpc<StatusResetBruto[]>('status_token_reset_senha');
    if (error || !data || data.length === 0) return null;
    return { is_valid: data[0].valido, used_at: data[0].usado_em, expires_at: data[0].expira_em };
  } catch (err) {
    logger.warn('[tokens-conta] status do token de reset indisponível', err);
    return null;
  }
}

/** Marca o token do usuário como usado (uso único). Nunca lança. */
export async function consumirTokenReset(): Promise<boolean> {
  try {
    const { data, error } = await chamarRpc<boolean>('consumir_token_reset_senha');
    if (error) {
      logger.warn('[tokens-conta] uso do token de reset não registrado', error);
      return false;
    }
    return data === true;
  } catch (err) {
    logger.warn('[tokens-conta] uso do token de reset não registrado', err);
    return false;
  }
}

export async function listarAuditoriaResetSenha(limite = 100): Promise<AuditoriaResetLinha[]> {
  const { data, error } = await chamarRpc<AuditoriaResetLinha[]>('listar_auditoria_reset_senha', {
    p_limite: limite,
  });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function emitirVerificacaoEmail(): Promise<void> {
  const { error } = await chamarRpc<string | null>('emitir_verificacao_email');
  if (error) throw new Error(error.message);
}

export async function concluirVerificacaoEmail(): Promise<boolean> {
  const { data, error } = await chamarRpc<boolean>('concluir_verificacao_email');
  if (error) throw new Error(error.message);
  return data === true;
}
