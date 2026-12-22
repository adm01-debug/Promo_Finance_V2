import { toast } from 'sonner';
import { openExternal } from '@/lib/open-external';
import { useJobsOptional } from '@/contexts/jobs-core';

/**
 * Central de downloads (N-198): abre o link e registra o arquivo na bandeja do
 * topo, para o usuário reencontrá-lo mesmo depois de sair da tela que o gerou.
 */
export function useAbrirDownload() {
  const jobs = useJobsOptional();
  return (
    url: string | null | undefined,
    info: { tipo: string; label: string; empresa?: string | null; fileName?: string | null },
    mensagemErro = 'N?o foi poss?vel gerar o link do arquivo',
  ): boolean => {
    if (!url) {
      toast.error(mensagemErro);
      return false;
    }
    jobs?.registrarConcluido(
      { tipo: info.tipo, label: info.label, empresa: info.empresa ?? null },
      { url, fileName: info.fileName ?? null },
    );
    return openExternal(url);
  };
}
