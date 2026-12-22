import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { openExternal } from '@/lib/open-external';
import { useJobsOptional } from '@/contexts/JobsContext';

export interface EvidenciaPacote {
  id: string;
  gerado_por_email: string | null;
  periodo_inicio: string;
  periodo_fim: string;
  escopos: string[];
  storage_path: string;
  tamanho_bytes: number | null;
  created_at: string;
  manifest: Record<string, unknown>;
}

export function useEvidenciasPacotes() {
  const qc = useQueryClient();
  const jobs = useJobsOptional();

  const list = useQuery({
    queryKey: ['evidencias-pacotes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('evidencias_pacotes')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as EvidenciaPacote[];
    },
  });

  const gerar = useMutation({
    mutationFn: async (input: {
      periodo_inicio: string;
      periodo_fim: string;
      escopos: string[];
      empresa_id?: string;
      justificativa: string;
    }) => {
      const { data, error } = await supabase.functions.invoke('gerar-pacote-evidencias', {
        body: input,
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as { signed_url: string; pacote: EvidenciaPacote; audit_warning?: string | null };
    },
    onSuccess: (d, input) => {
      jobs?.registrarConcluido(
        {
          tipo: 'evidencias',
          label: `Pacote de evidências ${input.periodo_inicio} a ${input.periodo_fim}`,
        },
        { url: d.signed_url, fileName: d.pacote?.storage_path?.split('/').pop() ?? null },
      );
      toast.success('Pacote gerado com sucesso');
      if (d.audit_warning) {
        toast.warning('Trilha de auditoria não registrada', {
          description: d.audit_warning,
          duration: 8000,
        });
      }
      openExternal(d.signed_url);
      qc.invalidateQueries({ queryKey: ['evidencias-pacotes'] });
      qc.invalidateQueries({ queryKey: ['compliance-kpis'] });
    },
    onError: (e: Error) => toast.error(`Falha ao gerar: ${e.message}`),
  });

  const baixar = useMutation({
    mutationFn: async (storagePath: string) => {
      const { data, error } = await supabase.storage
        .from('relatorios-tributarios')
        .createSignedUrl(storagePath, 10 * 60);
      if (error) throw error;
      return data.signedUrl;
    },
    onSuccess: (url, storagePath) => {
      jobs?.registrarConcluido(
        { tipo: 'evidencias', label: storagePath.split('/').pop() ?? 'Pacote de evidências' },
        { url, fileName: storagePath.split('/').pop() ?? null },
      );
      openExternal(url);
    },
    onError: (e: Error) => toast.error(`Falha: ${e.message}`),
  });

  return { ...list, gerar, baixar };
}
