import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { valorPostgrest } from '@/lib/postgrest-filtros';

export interface PlanoContaRow {
  id: string;
  empresa_id: string | null;
  codigo: string;
  nome: string | null;
  descricao: string;
  natureza: string;
  tipo: string;
  parent_id: string | null;
  centro_resultado: string | null;
  codigo_referencial: string | null;
  ativo: boolean | null;
}

export function usePlanoContas(empresaId?: string) {
  return useQuery({
    queryKey: ['plano-contas', empresaId],
    // E-051: sem empresa definida a consulta saía sem filtro e a RLS devolvia o
    // plano de contas de TODAS as empresas acessíveis misturado. Os 4 consumidores
    // (LancamentosTab, PlanoContasTab, useRazaoDiarioData, useAuditoriaCFC) sempre
    // recebem a empresa por prop — nenhum quer o agregado.
    enabled: !!empresaId,
    queryFn: async () => {
      let q = supabase.from('plano_contas').select('*').order('codigo');
      if (empresaId) q = q.or(`empresa_id.eq.${valorPostgrest(empresaId)},empresa_id.is.null`);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as PlanoContaRow[];
    },
    staleTime: 30 * 60 * 1000,
  });
}

export function useUpsertPlanoConta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Partial<PlanoContaRow> & {
        codigo: string;
        descricao: string;
        natureza: string;
        tipo: string;
      }
    ) => {
      const payload = {
        ...input,
        nome: input.nome || input.descricao,
        nivel: input.codigo.split('.').length,
      };
      const isUpdate = !!input.id;

      // Snapshot anterior para auditoria (apenas em UPDATE)
      let oldData: Record<string, unknown> | null = null;
      if (isUpdate) {
        const { data: prev, error: erroPrev } = await supabase
          .from('plano_contas')
          .select('*')
          .eq('id', input.id!)
          .maybeSingle();
        if (erroPrev) throw erroPrev;
        oldData = prev as Record<string, unknown> | null;
      }

      const { data, error } = isUpdate
        ? await supabase
            .from('plano_contas')
            .update(payload)
            .eq('id', input.id!)
            .select()
            .maybeSingle()
        : await supabase.from('plano_contas').insert(payload).select().maybeSingle();
      if (error) throw error;

      // Registra na trilha de auditoria — não bloqueia a operação principal.
      try {
        const recordId = (data as { id?: string } | null)?.id || input.id;
        if (recordId) {
          const empresaTag = input.empresa_id ? `empresa:${input.empresa_id} ` : '';
          // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
          await supabase.rpc('log_audit', {
            p_action: isUpdate ? 'UPDATE' : 'INSERT',
            p_table_name: 'plano_contas',
            p_record_id: recordId,
            p_old_data: oldData ? JSON.stringify(oldData) : null,
            p_new_data: data ? JSON.stringify(data) : null,
            p_details: `${empresaTag}conta ${payload.codigo} — ${payload.descricao}`,
          });
        }
      } catch (auditErr) {
        console.warn('[plano_contas] Falha ao registrar auditoria', auditErr);
      }

      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plano-contas'] });
      qc.invalidateQueries({ queryKey: ['plano-conta-history'] });
      toast.success('Conta salva');
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}
