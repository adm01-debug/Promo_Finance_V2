import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { openExternal } from '@/lib/open-external';
import { useJobsOptional } from '@/contexts/jobs-core';

/**
 * Registra na central de downloads (N-198) e abre o XML da NF-e recebida.
 * Vive fora da página para manter `NfeRecebidas.tsx` dentro do limite de linhas.
 */
export function useAbrirXmlNfeRecebida() {
  const jobs = useJobsOptional();
  return async (xmlPath: string | null | undefined): Promise<boolean> => {
    if (!xmlPath) {
      toast.error('XML ainda n?o dispon?vel');
      return false;
    }
    const { data: url } = await supabase.storage
      .from('nfe-xml')
      .createSignedUrl(xmlPath, 10 * 60);
    if (!url?.signedUrl) {
      toast.error('Falha ao gerar link do XML');
      return false;
    }
    jobs?.registrarConcluido(
      { tipo: 'nfe-xml', label: 'XML da NF-e recebida' },
      { url: url.signedUrl, fileName: xmlPath.split('/').pop() ?? null },
    );
    openExternal(url.signedUrl);
    return true;
  };
}
