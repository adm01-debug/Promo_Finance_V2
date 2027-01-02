// Hook: exporta??o SPED EFD-Contribui??es
import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { invokeEdge, handleEdgeError } from '@/lib/edge-function-error';
import { openExternal } from '@/lib/open-external';
import { useJobsOptional } from '@/contexts/jobs-core';

interface ExportacaoSped {
  url: string;
  file_name: string;
  total_linhas: number;
  periodo: string;
  observacao: string;
}

type Vars = { empresaId: string; periodo: string; empresaNome?: string };

export function useExportarSped() {
  const jobs = useJobsOptional();
  // mutationFn só recebe `empresaId`/`periodo`; o jobId vem do onMutate.
  const jobIdRef = useRef<string | null>(null);

  return useMutation({
    // invokeEdge l? o corpo do 4xx: sem isso o 422 de vig?ncia (EFD extinta a
    // partir de 2027-01) virava "non-2xx status code" no toast.
    mutationFn: ({ empresaId, periodo }: Vars) =>
      invokeEdge<ExportacaoSped>(
        'exportar-sped-contribuicoes',
        { empresa_id: empresaId, periodo },
        { silent: true }
      ),
    onMutate: (vars: Vars) => {
      jobIdRef.current =
        jobs?.registrar({
          tipo: 'sped-contribuicoes',
          label: `SPED EFD-Contribuições ${vars.periodo}`,
          empresa: vars.empresaNome ?? null,
        }) ?? null;
    },
    onSuccess: (data) => {
      // E008: o arquivo ainda não é validado para transmissão (E163).
      toast.warning('Arquivo incompleto — não transmita', {
        description: `${data.total_linhas} linhas, só para conferência.`,
      });
      if (jobIdRef.current) {
        jobs?.concluir(jobIdRef.current, {
          url: data.url,
          fileName: data.file_name,
          detalhe: `${data.total_linhas} linhas`,
        });
        jobIdRef.current = null;
      }
      openExternal(data.url);
    },
    onError: (e) => {
      handleEdgeError(e, 'Falha ao gerar SPED');
      if (jobIdRef.current) {
        jobs?.falhar(jobIdRef.current, e instanceof Error ? e.message : 'Falha ao gerar SPED');
        jobIdRef.current = null;
      }
    },
  });
}
