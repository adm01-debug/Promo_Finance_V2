import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

/**
 * Linha de `divergencias_conciliacao`. O schema real (migration
 * 20260518171844) usa `resolvida`/`resolvida_por`/`resolvida_em`; nao existe
 * coluna `status`. A decisao (aceitar/revisar) e a justificativa ficam na
 * trilha (`audit_logs`, pela RPC `registrar_auditoria_config`), porque esta
 * tabela nao tem coluna propria para elas. `auditoria_tributaria` so aceita
 * escrita dos gatilhos do banco: o INSERT direto daqui era recusado.
 */
export interface Divergencia {
  id: string;
  descricao: string | null;
  valor_divergencia: number | null;
  resolvida: boolean | null;
  resolvida_por: string | null;
  resolvida_em: string | null;
  recomendacao: string | null;
  created_at: string;
  conta_bancaria_id: string | null;
  transacao_id: string | null;
  empresa_id: string | null;
}

export type DecisaoDivergencia = 'aceito' | 'corrigido';

const ROTULO_DECISAO: Record<DecisaoDivergencia, string> = {
  aceito: 'Aceito',
  corrigido: 'Corrigido',
};

/**
 * Empresa da trilha (a RPC confere o acesso a ela): a da divergência
 * ou a da conta bancária dela. Sem nenhuma das duas, recusa: gravar a decisão na
 * trilha de outra empresa seria pior que não gravar.
 */
async function resolverEmpresaId(divergencia: Divergencia | null): Promise<string> {
  if (divergencia?.empresa_id) return divergencia.empresa_id;

  if (divergencia?.conta_bancaria_id) {
    const { data, error } = await supabase
      .from('contas_bancarias')
      .select('empresa_id')
      .eq('id', divergencia.conta_bancaria_id)
      .maybeSingle();
    if (error) throw error;
    if (data?.empresa_id) return data.empresa_id;
  }

  throw new Error('a divergência não está ligada a nenhuma empresa');
}

export function useDivergenciasConciliacao() {
  const queryClient = useQueryClient();

  const {
    data: divergencias = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['divergencias-conciliacao'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('divergencias_conciliacao')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Divergencia[];
    },
  });

  const resolverDivergencia = useMutation({
    mutationFn: async ({
      id,
      decisao,
      justificativa,
    }: {
      id: string;
      decisao: DecisaoDivergencia;
      justificativa?: string;
    }) => {
      const atual = divergencias.find((d) => d.id === id);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      // Antes de gravar: sem empresa não há trilha, e decisão sem trilha não vale.
      const empresaId = await resolverEmpresaId(atual ?? null);
      const agora = new Date().toISOString();

      // O update e a trilha vao na mesma chamada logica: se o update falhar
      // nao gravamos auditoria, e vice-versa, para nao registrar decisao que
      // nao aconteceu.
      const { error } = await supabase
        .from('divergencias_conciliacao')
        .update({ resolvida: true, resolvida_por: user?.id ?? null, resolvida_em: agora })
        .eq('id', id);

      if (error) throw error;

      const { error: erroAuditoria } = await supabase.rpc('registrar_auditoria_config', {
        _tipo_acao: 'divergencia_conciliacao_resolvida',
        _empresa_id: empresaId,
        _detalhes: {
          entidade_tipo: 'divergencias_conciliacao',
          entidade_id: id,
          user_email: user?.email ?? null,
          anterior: atual ? { resolvida: atual.resolvida ?? false } : null,
          novo: {
            resolvida: true,
            resolvida_em: agora,
            decisao,
            justificativa: justificativa?.trim() || null,
          },
        },
      });

      if (erroAuditoria) throw erroAuditoria;

      return decisao;
    },
    onSuccess: (decisao) => {
      queryClient.invalidateQueries({ queryKey: ['divergencias-conciliacao'] });
      toast.success(`Divergência registrada como "${ROTULO_DECISAO[decisao]}"`);
    },
    onError: (error: Error) => {
      toast.error('Não foi possível registrar a divergência: ' + error.message);
    },
  });

  return { divergencias, isLoading, error, refetch, resolverDivergencia };
}
