import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface HistoricoEvento {
  id: string;
  boleto_id: string;
  tipo_evento: string;
  descricao: string;
  metadados: Record<string, unknown> | null;
  created_at: string;
  // Joins
  boleto_numero?: string;
  sacado_nome?: string;
}

export function useHistoricoBoletos() {
  return useQuery({
    queryKey: ['boletos-historico-global'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('historico_cobrancas_boletos')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Sem vínculo declarado entre as duas tabelas, o banco recusa o `boletos!inner`:
      // os boletos vêm numa segunda consulta, em lotes para a URL não estourar.
      const linhas = data ?? [];
      const ids = [...new Set(linhas.map((l) => l.boleto_id).filter((id): id is string => !!id))];
      const boletos = new Map<string, { numero: string | null; sacado_nome: string | null }>();
      for (let i = 0; i < ids.length; i += 200) {
        const { data: lote, error: erroBoletos } = await supabase
          .from('boletos')
          .select('id, numero, sacado_nome')
          .in('id', ids.slice(i, i + 200));
        if (erroBoletos) throw erroBoletos;
        for (const b of lote ?? []) boletos.set(b.id, b);
      }

      return linhas.flatMap((item) => {
        const boleto = item.boleto_id ? boletos.get(item.boleto_id) : undefined;
        if (!boleto) return [];
        return [{ ...item, boleto_numero: boleto.numero, sacado_nome: boleto.sacado_nome }];
      }) as unknown as HistoricoEvento[];
    },
  });
}
