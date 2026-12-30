import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export interface MudancaExigencia {
  id: number;
  tipo: string;
  categoria_id: string | null;
  ligado: boolean;
  motivo: string | null;
  /** Nome de quem mudou; nulo na regra inicial, gravada pelo sistema. */
  quem: string | null;
  alterado_em: string;
}

export interface CategoriaExigencia {
  id: string;
  nome: string;
  empresa: string;
  isenta: boolean;
  ultimaMudanca: MudancaExigencia | null;
}

interface Resumo {
  quantidade: number;
  valor: number;
}

export interface ExigenciaFornecedor {
  bloqueio: boolean;
  categorias: CategoriaExigencia[];
  historico: MudancaExigencia[];
  /** Pagamentos sem cadastro nos últimos 30 dias, fora os dispensados. */
  avisos: Resumo;
  /** Tarifas bancárias pagas sem aprovação no mesmo período. */
  tarifas: Resumo;
}

const CHAVE = ['exigencia-fornecedor'] as const;
const DIAS = 30;

const resumir = (linhas: { valor_pago: number }[]): Resumo => ({
  quantidade: linhas.length,
  valor: linhas.reduce((soma, l) => soma + Number(l.valor_pago), 0),
});

/** Regra "pagar exige fornecedor cadastrado": chave do bloqueio, dispensas e histórico. */
export function useExigenciaFornecedor() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<ExigenciaFornecedor> => {
      const desde = new Date(Date.now() - DIAS * 24 * 60 * 60 * 1000).toISOString();
      const [categorias, registro, avisos] = await Promise.all([
        supabase
          .from('categorias')
          .select('id, nome, empresas(razao_social, nome_fantasia)')
          .eq('tipo', 'despesa')
          .eq('ativo', true)
          .order('nome'),
        supabase
          .from('exigencia_fornecedor_registro')
          .select('id, tipo, categoria_id, ligado, motivo, alterado_por, alterado_em')
          .in('tipo', ['isencao', 'bloqueio'])
          .order('id', { ascending: false }),
        supabase
          .from('pagamentos_sem_cadastro')
          .select('valor_pago, situacao, sem_aprovacao')
          .gte('criado_em', desde),
      ]);
      if (categorias.error) throw categorias.error;
      if (registro.error) throw registro.error;
      if (avisos.error) throw avisos.error;

      const linhas = registro.data ?? [];
      const ids = [...new Set(linhas.map((r) => r.alterado_por).filter((v): v is string => !!v))];
      const perfis = ids.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', ids)
        : { data: [], error: null };
      if (perfis.error) throw perfis.error;
      const nomes = new Map((perfis.data ?? []).map((p) => [p.id, p.full_name || p.email]));

      const historico: MudancaExigencia[] = linhas.map(({ alterado_por, ...r }) => ({
        ...r,
        quem: alterado_por ? (nomes.get(alterado_por) ?? 'Usuário') : null,
      }));
      // A lista vem da mais nova para a mais antiga: a primeira de cada chave é a que vale.
      const vale = (tipo: string, categoriaId: string | null) =>
        historico.find((h) => h.tipo === tipo && h.categoria_id === categoriaId) ?? null;

      return {
        bloqueio: vale('bloqueio', null)?.ligado ?? false,
        categorias: (categorias.data ?? []).map((c) => {
          const ultima = vale('isencao', c.id);
          return {
            id: c.id,
            nome: c.nome,
            empresa: c.empresas?.nome_fantasia || c.empresas?.razao_social || '',
            isenta: ultima?.ligado ?? false,
            ultimaMudanca: ultima,
          };
        }),
        historico,
        avisos: resumir((avisos.data ?? []).filter((a) => a.situacao === 'avisado')),
        tarifas: resumir(
          (avisos.data ?? []).filter((a) => a.situacao === 'isento' && a.sem_aprovacao)
        ),
      };
    },
  });
}

export function useDefinirExigenciaFornecedor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (p: { categoriaId?: string; ligado: boolean }) => {
      const { error } = await supabase.rpc('definir_exigencia_fornecedor', {
        p_tipo: p.categoriaId ? 'isencao' : 'bloqueio',
        p_ligado: p.ligado,
        p_categoria_id: p.categoriaId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHAVE });
      void queryClient.invalidateQueries({ queryKey: ['situacao-aprovacao-conta'] });
      toast.success('Regra atualizada');
    },
    onError: (error: Error) => {
      toast.error('Não foi possível mudar a regra', { description: error.message });
    },
  });
}
