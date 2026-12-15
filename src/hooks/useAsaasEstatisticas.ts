import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { STALE_TIMES } from '@/lib/queryClient';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { downloadFile } from '@/lib/file';
import {
  TAMANHO_PAGINA_AUDITORIA,
  csvTemLinhas,
  escaparLike,
  faixaDaPagina,
  limitesDoPeriodo,
  nomeArquivoAuditoria,
  parseEstatisticas,
  prepararCsvParaDownload,
  type EstatisticasCobrancas,
  type FiltrosAuditoria,
} from '@/lib/asaas/estatisticas';

/** Mensagem legível de erro do PostgREST (que rejeita com `{ message }`, não `Error`). */
function mensagemDeErro(erro: unknown, padrao: string): string {
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const m = (erro as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return padrao;
}

/**
 * Estatísticas consolidadas de cobranças da empresa, calculadas no banco por
 * `get_asaas_payment_stats` (a própria RPC exige admin ou vínculo ativo com a empresa).
 */
export function useAsaasPaymentStats(empresaId?: string | null) {
  return useQuery({
    queryKey: ['asaas-payment-stats', empresaId],
    enabled: !!empresaId,
    staleTime: STALE_TIMES.financial,
    queryFn: async (): Promise<EstatisticasCobrancas> => {
      const { data, error } = await supabase.rpc('get_asaas_payment_stats', {
        p_empresa_id: exigirEmpresa(empresaId),
      });
      if (error) throw new Error(mensagemDeErro(error, 'Falha ao consultar estatísticas.'));
      const stats = parseEstatisticas(data);
      if (!stats) throw new Error('Resposta inesperada das estatísticas de cobranças.');
      return stats;
    },
  });
}

/** Evento da trilha de auditoria com os dados da cobrança de origem. */
export interface EventoAuditoriaAsaas {
  id: string;
  created_at: string;
  action: string;
  previous_status: string | null;
  new_status: string | null;
  actor: string | null;
  details: unknown;
  asaas_payment_id: string | null;
  asaas_id: string | null;
  valor: number | null;
}

export interface PaginaAuditoria {
  eventos: EventoAuditoriaAsaas[];
  total: number;
}

/**
 * Trilha de auditoria da empresa inteira (`asaas_audit_trail`), paginada e filtrável.
 * A tabela não tem `empresa_id`: o recorte vem do pagamento (`asaas_payments!inner`).
 * A RLS só libera leitura para admin, por isso `enabled` exige `isAdmin`.
 */
export function useAsaasAuditoriaEmpresa(
  empresaId: string | null | undefined,
  filtros: FiltrosAuditoria,
  pagina: number
) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: ['asaas-audit-trail', 'empresa', empresaId, filtros, pagina],
    enabled: !!empresaId && isAdmin,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<PaginaAuditoria> => {
      const [from, to] = faixaDaPagina(pagina, TAMANHO_PAGINA_AUDITORIA);
      let q = supabase
        .from('asaas_audit_trail')
        .select('*, asaas_payments!inner(empresa_id, asaas_id, valor)', { count: 'exact' })
        .eq('asaas_payments.empresa_id', exigirEmpresa(empresaId));

      const acao = filtros.acao.trim();
      if (acao) q = q.ilike('action', `%${escaparLike(acao)}%`);
      if (filtros.statusNovo) q = q.eq('new_status', filtros.statusNovo);
      const { inicio, fim } = limitesDoPeriodo(filtros.de, filtros.ate);
      if (inicio) q = q.gte('created_at', inicio);
      if (fim) q = q.lte('created_at', fim);

      const { data, error, count } = await q
        .order('created_at', { ascending: false })
        .range(from, to);
      if (error)
        throw new Error(mensagemDeErro(error, 'Falha ao consultar a trilha de auditoria.'));

      const eventos = (data ?? []).map((row): EventoAuditoriaAsaas => {
        const pagamento = row.asaas_payments as { asaas_id?: string | null; valor?: number | null };
        return {
          id: row.id,
          created_at: row.created_at,
          action: row.action ?? 'evento',
          previous_status: row.previous_status,
          new_status: row.new_status,
          actor: row.actor ?? row.user_id,
          details: row.details,
          asaas_payment_id: row.asaas_payment_id,
          asaas_id: pagamento?.asaas_id ?? null,
          valor: pagamento?.valor ?? null,
        };
      });
      return { eventos, total: count ?? eventos.length };
    },
  });
}

/**
 * Exporta a auditoria da empresa em CSV via `export_asaas_audit_csv`
 * (a RPC exige admin e empresa acessível) e baixa o arquivo `auditoria-asaas_<empresa>_<data>.csv`.
 */
export function useExportarAuditoriaAsaas(
  empresaId: string | null | undefined,
  nomeEmpresa: string | null | undefined
) {
  return useMutation({
    mutationFn: async (): Promise<{ arquivo: string | null }> => {
      const { data, error } = await supabase.rpc('export_asaas_audit_csv', {
        p_empresa_id: exigirEmpresa(empresaId),
      });
      if (error) throw new Error(mensagemDeErro(error, 'Falha ao exportar a auditoria.'));
      const csv = typeof data === 'string' ? data : '';
      if (!csvTemLinhas(csv)) return { arquivo: null };
      const arquivo = nomeArquivoAuditoria(nomeEmpresa, new Date());
      downloadFile(prepararCsvParaDownload(csv), arquivo, 'text/csv;charset=utf-8');
      return { arquivo };
    },
    onSuccess: ({ arquivo }) => {
      if (arquivo) toast.success(`Auditoria exportada: ${arquivo}`);
      else toast.info('Não há eventos de auditoria para exportar.');
    },
    onError: (e: unknown) => toast.error(mensagemDeErro(e, 'Falha ao exportar a auditoria.')),
  });
}
