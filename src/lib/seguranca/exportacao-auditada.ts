// FIN-06 — trava única de saída de informação.
//
// Antes existia só `exportToCSV`/`exportToPDF`/`exportToJSON`: qualquer pessoa
// logada na empresa baixava a base inteira e não sobrava registro de quem
// exportou. Este módulo é a porta que as três funções passam a usar:
//
// 1. exige papel de exportação (admin global ou vínculo `financeiro`/`admin` na
//    empresa) quando há sessão;
// 2. grava em `audit_logs` — via `log_audit`, a única RPC autorizada desde
//    20261201153000 — qual recurso, quantas linhas e para quem, antes de o
//    arquivo ir para o disco;
// 3. falha fechado: sem papel, nada é baixado e nada é registrado como sucesso.
//
// A sessão vem de `supabase.auth.getSession()` e não de um hook porque o helper
// é chamado por ~25 telas e por funções fora de componente.

import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

/**
 * Papéis que autorizam download de dado de negócio.
 *
 * Não usamos `relatorios.export` (`public.permissions`): em produção a tabela
 * tem só `admin_all` e `role_permissions` só admin→admin_all, então o gate por
 * permissão bloqueava todo mundo que não fosse admin — inclusive o financeiro.
 */
export const PAPEIS_QUE_EXPORTAM = ['admin', 'financeiro'] as const;

export type FormatoExportacao = 'csv' | 'pdf' | 'json';

export interface ContextoExportacao {
  /** Identificador estável do recurso exportado (ex.: `contas_pagar`). */
  recurso: string;
  formato: FormatoExportacao;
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
  papeis: string[];
}

const SEM_SESSAO: DadosSessao = {
  userId: null,
  email: null,
  empresaId: null,
  admin: false,
  papeis: [],
};

async function carregarDadosAutorizacao(): Promise<DadosSessao> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return SEM_SESSAO;

  const userId = session.user.id;
  const [papeisGlobais, vinculos] = await Promise.all([
    supabase.from('user_roles').select('role').eq('user_id', userId),
    supabase
      .from('user_empresas')
      .select('empresa_id, role, ativo, is_default')
      .eq('user_id', userId),
  ]);

  if (papeisGlobais.error) logger.warn('[exportacao] falha ao ler user_roles', papeisGlobais.error);
  if (vinculos.error) logger.warn('[exportacao] falha ao ler user_empresas', vinculos.error);

  const globais = (papeisGlobais.error ? [] : (papeisGlobais.data ?? [])) as Array<{
    role: string | null;
  }>;
  const ativos = (vinculos.error ? [] : (vinculos.data ?? [])) as Array<{
    empresa_id: string;
    role: string | null;
    ativo: boolean;
    is_default: boolean | null;
  }>;

  const empresaAtiva = ativos.filter((v) => v.ativo);
  const escolhido = empresaAtiva.find((v) => v.is_default) ?? empresaAtiva[0] ?? null;

  // Mesma regra de `papelEfetivo`: com empresa, vale o papel do vínculo; sem
  // empresa, vale o papel global.
  const papeis = [
    ...globais.map((p) => p.role).filter((r): r is string => !!r),
    ...(escolhido?.role ? [escolhido.role] : []),
  ];

  return {
    userId,
    email: session.user.email ?? null,
    empresaId: escolhido ? String(escolhido.empresa_id) : null,
    admin: globais.some((p) => p.role === 'admin'),
    papeis,
  };
}

function podeExportar(dados: DadosSessao): boolean {
  if (dados.admin) return true;
  return dados.papeis.some((p) => (PAPEIS_QUE_EXPORTAM as readonly string[]).includes(p));
}

/**
 * Garante que a sessão atual pode exportar. Lança `ExportacaoNaoAutorizada`
 * quando não pode; resolve quando pode (inclusive sem sessão, caso em que a
 * tela já está protegida por rota).
 */
export async function exigirPermissaoExportacao(): Promise<DadosSessao> {
  if (typeof window === 'undefined') return SEM_SESSAO;

  const dados = await carregarDadosAutorizacao();
  if (!dados.userId) return dados;
  if (!podeExportar(dados)) throw new ExportacaoNaoAutorizada();
  return dados;
}

/** Grava o evento de exportação. Nunca derruba o download já autorizado. */
export async function registrarExportacao(
  ctx: ContextoExportacao,
  dados?: DadosSessao
): Promise<void> {
  if (!dados?.userId) return;
  try {
    const { error } = await supabase.rpc('log_audit', {
      p_action: 'EXPORT',
      p_table_name: ctx.recurso,
      // `record_id` é uuid e a exportação não aponta para um registro único;
      // a empresa vai em `p_new_data`.
      p_record_id: null as unknown as string,
      p_details: `Exportação ${ctx.formato.toUpperCase()} de ${ctx.linhas} linha(s) — ${ctx.arquivo}`,
      p_new_data: {
        recurso: ctx.recurso,
        formato: ctx.formato,
        linhas: ctx.linhas,
        arquivo: ctx.arquivo,
        empresa_id: dados.empresaId,
      } as never,
    });
    if (error) logger.warn('[exportacao] falha ao registrar evento de exportação', error);
  } catch (erro) {
    logger.warn('[exportacao] falha ao registrar evento de exportação', erro);
  }
}

/**
 * Porta de entrada: valida papel e registra a saída de dados.
 * Devolve `true` quando o download pode seguir.
 */
export async function prepararExportacao(ctx: ContextoExportacao): Promise<boolean> {
  try {
    const dados = await exigirPermissaoExportacao();
    await registrarExportacao(ctx, dados);
    return true;
  } catch (erro) {
    const { toast } = await import('sonner');
    if (erro instanceof ExportacaoNaoAutorizada) {
      toast.error(erro.message);
      return false;
    }
    logger.warn('[exportacao] falha ao preparar exportação', erro);
    toast.error('Não foi possível validar sua permissão de exportação.');
    return false;
  }
}
