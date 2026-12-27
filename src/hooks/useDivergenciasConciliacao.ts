import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

/**
 * Linha de `divergencias_conciliacao`. O schema real (migration
 * 20260518171844) usa `resolvida`/`resolvida_por`/`resolvida_em`; nao existe
 * coluna `status`. A decisao (aceitar/revisar) e a justificativa ficam
 * gravadas em `auditoria_tributaria` (payload_novo), porque esta tabela nao
 * tem coluna propria para elas.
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
 * `auditoria_tributaria.empresa_id` e NOT NULL. A divergencia normalmente ja
 * traz a empresa; quando nao traz, herda da conta bancaria vinculada.
 */
async function resolverEmpresaId(divergencia: Divergencia | null): Promise<string> {
  if (divergencia?.empresa_id) return divergencia.empresa_id;

  if (divergencia?.conta_bancaria_id) {
    const { data } = await supabase
      .from('contas_bancarias')
      .select('empresa_id')
      .eq('id', divergencia.conta_bancaria_id)
      .maybeSingle();
    if (data?.empresa_id) return data.empresa_id;
  }

  const { data } = await supabase
    .from('empresas')
    .select('id')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (data?.id) return data.id;

  throw new Error('Nenhuma empresa encontrada para registrar a auditoria');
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

      const agora = new Date().toISOString();

      // O update e a trilha vao na mesma chamada logica: se o update falhar
      // nao gravamos auditoria, e vice-versa, para nao registrar decisao que
      // nao aconteceu.
      const { error } = await supabase
        .from('divergencias_conciliacao')
        .update({ resolvida: true, resolvida_por: user?.id ?? null, resolvida_em: agora })
        .eq('id', id);

      if (error) throw error;

      const empresaId = await resolverEmpresaId(atual ?? null);

      const { error: erroAuditoria } = await supabase.from('auditoria_tributaria').insert({
        empresa_id: empresaId,
        user_id: user?.id ?? null,
        user_email: user?.email ?? null,
        acao: 'update',
        entidade_tipo: 'divergencias_conciliacao',
        entidade_id: id,
        payload_anterior: atual ? { resolvida: atual.resolvida ?? false } : null,
        payload_novo: {
          resolvida: true,
          resolvida_em: agora,
          decisao,
          justificativa: justificativa?.trim() || null,
        },
      });

      if (erroAuditoria) throw erroAuditoria;

      return decisao;
    },
    onSuccess: (decisao) => {
      queryClient.invalidateQueries({ queryKey: ['divergencias-conciliacao'] });
      toast.success(`Divergencia registrada como "${ROTULO_DECISAO[decisao]}"`);
    },
    onError: (error: Error) => {
      toast.error('Nao foi possivel registrar a divergencia: ' + error.message);
    },
  });

  return { divergencias, isLoading, error, refetch, resolverDivergencia };
}
