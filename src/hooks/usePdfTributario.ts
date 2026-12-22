import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface GerarPdfParams {
  empresaId: string;
  anoReferencia: number;
  mesReferencia: number;
}

interface PdfResponse {
  success: boolean;
  path: string;
  signedUrl: string;
  base64: string;
  empresaNome: string;
  periodo: string;
  regimeRecomendado: string;
  economiaAnual: number;
}

export function useGerarPdfTributario() {
  return useMutation<PdfResponse, Error, GerarPdfParams>({
    mutationFn: async (params) => {
      const { data, error } = await supabase.functions.invoke('gerar-pdf-tributario', {
        body: params,
      });
      if (error) throw error;
      if (!(data as { success?: boolean } | null)?.success) throw new Error('Falha ao gerar PDF');
      return data as PdfResponse;
    },
    onSuccess: (data) => {
      // Download direto do base64
      const link = document.createElement('a');
      link.href = `data:application/pdf;base64,${data.base64}`;
      link.download = `tributario-${data.empresaNome.replace(/\s+/g, '-').toLowerCase()}-${data.periodo.replace('/', '-')}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('PDF executivo gerado e baixado');
    },
    onError: (e) => toast.error(`Erro ao gerar PDF: ${e.message}`),
  });
}

interface EnviarAnaliseParams {
  empresaId: string;
  signedUrl: string;
  empresaNome: string;
  periodo: string;
  regimeRecomendado: string;
  economiaAnual: number;
}

interface EnvioAnaliseResponse {
  success: boolean;
  registroId: string | null;
  /** `zapp` = recado entregue ao time; `interno` = só o registro no histórico saiu. */
  canal: 'zapp' | 'interno';
}

export function useEnviarAnaliseTributaria() {
  return useMutation<EnvioAnaliseResponse, Error, EnviarAnaliseParams>({
    mutationFn: async (params) => {
      const { data, error } = await supabase.functions.invoke('enviar-bitrix24-tributario', {
        body: params,
      });
      if (error) throw error;
      if (!(data as { success?: boolean } | null)?.success)
        throw new Error('Falha ao enviar a análise');
      return data as EnvioAnaliseResponse;
    },
    onSuccess: (data) => {
      if (data.canal === 'zapp') {
        toast.success('Análise enviada ao time pelo WhatsApp (Zapp Web V2)');
        return;
      }
      toast.success('Análise registrada no Finance', {
<<<<<<< ours
<<<<<<< ours
        description:
          'O WhatsApp do time não está configurado; o registro ficou salvo no histórico.',
=======
        description: 'O WhatsApp do time não está configurado; o registro ficou salvo no histórico.',
>>>>>>> theirs
=======
        description:
          'O WhatsApp do time não está configurado; o registro ficou salvo no histórico.',
>>>>>>> theirs
      });
    },
    onError: (e) => toast.error(`Erro ao enviar a análise: ${e.message}`),
  });
}
