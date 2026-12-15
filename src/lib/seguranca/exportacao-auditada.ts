// FIN-06 — trava única de saída de informação.
//
// Antes existia só `exportToCSV`/`exportToPDF`/`exportToJSON`: qualquer pessoa
// logada na empresa baixava a base inteira e não sobrava registro de quem
// exportou. Este módulo é a porta que as três funções passam a usar:
//
// 1. exige a permissão `relatorios.export` (catálogo de `public.permissions`,
//    já existente) quando há sessão — admin passa direto por `hasPermission`;
// 2. grava em `public.audit_logs` qual recurso, quantas linhas e para quem,
//    antes de o arquivo ir para o disco;
// 3. falha fechado: sem permissão, nada é baixado e nada é registrado como
//    sucesso.
//
// A sessão vem de `supabase.auth.getSession()` e não de um hook porque o
// helper é chamado por ~25 telas e por funções fora de componente.

import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { logger } from '@/lib/logger';

/** Permissão que autoriza qualquer download de dado de negócio. */
export const PERMISSAO_EXPORTAR = 'relatorios.export';

export type Exportador = 'csv' | 'pdf' | 'json';

export interface ContextoExportacao {
  /** Identificador estável do recurso exportado (ex.: `contas_pagar`). */
  recurso: string;
  formato: Exportador;
  linhas: number;
  /** Nome do arquivo gerado, sem a extensão. */
  arquivo: string;
}

export class ExportacaoNaoAutorizada extends Error {
  constructor() {
    super('Você não tem permissão para exportar dados. Fale com o administrador.');
    this.name = 'ExportacaoNaoAutorizada';
  }
}

interface DadosSessao {
  userId: string | null;
  email: string | null;
  empresaId: string | null;
  admin: boolean;
  permissoes: string[];
}

async function carregarDadosAutorizacao(): Promise<DadosSessao> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    return {
      userId: null,
      email: null,
      empresaId: null,
      admin: false,
      permissoes: [],
    };
  }

  const userId = session.user.id;
  const [perfis, vinculos] = await Promise.all([
    supabase.from('user_roles').select('role').eq('user_id', userId),
    supabase
      .from('user_empresas')
      .select('empresa_id, role, ativo, is_default')
      .eq('user_id', userId),
  ]);

  if (perfis.error) logger.warn('[exportacao] falha ao ler user_roles', perfis.error);
  if (vinculos.error) logger.warn('[exportacao] falha ao ler user_empresas', vinculos.error);

  const papeis = (perfis.error ? [] : (perfis.data ?? [])) as Array<{ role: string | null }>;
  const admin = papeis.some((p) => p.role === 'admin' || p.role === 'master');
  const ativos = vinculos.error
    ? []
    : ((vinculos.data ?? []) as Array<{
        empresa_id: string;
        role: string | null;
        ativo: boolean;
        is_default: boolean | null;
      }>);
  const empresaId =
    ativos.find((v) => v.ativo && v.is_default)?.empresa_id ??
    ativos.find((v) => v.ativo)?.empresa_id ??
    null;

  return {
    userId,
    email: session.user.email ?? null,
    empresaId: empresaId ? String(empresaId) : null,
    admin,
    permissoes: [],
  };
}

async function carregarPermissoes(userId: string): Promise<string[]> {
  const { data: papeis, error: erroPapeis } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);
  if (erroPapeis) {
    logger.warn('[exportacao] não foi possível ler os papéis do usuário', erroPapeis);
    return [];
  }
  type AppRole = Database['public']['Enums']['app_role'];
  const roles = (papeis ?? [])
    .map((p) => p.role)
    .filter((r): r is AppRole => r !== null);
  if (roles.length === 0) return [];

  const { data: vinculos, error: erroVinculos } = await supabase
    .from('role_permissions')
    .select('permissions(name)')
    .in('role', roles);
  if (erroVinculos) {
    logger.warn('[exportacao] não foi possível ler as permissões dos papéis', erroVinculos);
    return [];
  }
  const linhas = (vinculos ?? []) as Array<{ permissions?: { name: string } | null }>;
  return linhas.map((v) => v.permissions?.name).filter((n): n is string => !!n);
}

/**
 * Garante que a sessão atual pode exportar. Lança `ExportacaoNaoAutorizada`
 * quando não pode; resolve quando pode (inclusive sem sessão, caso em que a
 * tela já está protegida por rota).
 */
export async function exigirPermissaoExportacao(): Promise<DadosSessao> {
  if (typeof window === 'undefined') {
    return {
      userId: null,
      email: null,
      empresaId: null,
      admin: false,
      permissoes: [],
    };
  }

  const dados = await carregarDadosAutorizacao();
  if (!dados.userId) return dados;
  if (dados.admin) return dados;

  dados.permissoes = await carregarPermissoes(dados.userId);
  if (!dados.permissoes.includes(PERMISSAO_EXPORTAR)) {
    throw new ExportacaoNaoAutorizada();
  }
  return dados;
}

/** Grava o evento de exportação. Nunca derruba o download já autorizado. */
export async function registrarExportacao(
  ctx: ContextoExportacao,
  dados?: DadosSessao
): Promise<void> {
  try {
    const sessao = dados ?? (await carregarDadosAutorizacao());
    const { error } = await supabase.from('audit_logs').insert({
      action: 'export',
      table_name: ctx.recurso,
      record_id: dados?.empresaId ?? null,
      user_id: sessao.userId,
      user_email: sessao.email,
      details: `Exportação ${ctx.formato.toUpperCase()} de ${ctx.linhas} linha(s) — ${ctx.arquivo}`,
      new_data: {
        recurso: ctx.recurso,
        formato: ctx.formato,
        linhas: ctx.linhas,
        arquivo: ctx.arquivo,
        empresa_id: dados?.empresaId ?? null,
      },
    });
    if (error) logger.warn('[exportacao] falha ao registrar evento de exportação', error);
  } catch (erro) {
    logger.warn('[exportacao] falha ao registrar evento de exportação', erro);
  }
}

/**
 * Porta de entrada: valida permissão e registra a saída de dados.
 * Devolve `true` quando o download pode seguir.
 */
export async function prepararExportacao(ctx: ContextoExportacao): Promise<boolean> {
  try {
    const dados = await exigirPermissaoExportacao();
    await registrarExportacao(ctx, dados);
    return true;
  } catch (erro) {
    if (erro instanceof ExportacaoNaoAutorizada) {
      const { toast } = await import('sonner');
      toast.error(erro.message);
      return false;
    }
    logger.warn('[exportacao] falha ao preparar exportação', erro);
    const { toast } = await import('sonner');
    toast.error('Não foi possível validar sua permissão de exportação.');
    return false;
  }
}
