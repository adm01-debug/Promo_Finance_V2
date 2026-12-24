import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { openExternal } from '@/lib/open-external';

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

interface EnviarBitrixParams {
  empresaId: string;
  signedUrl: string;
  empresaNome: string;
  periodo: string;
  regimeRecomendado: string;
  economiaAnual: number;
  dealId?: string;
}

interface BitrixResponse {
  success: boolean;
  dealId: string | null;
  dealUrl: string | null;
  /** `zapp` = recado entregue ao time; `bitrix24` = só o registro no CRM saiu. */
  canal: 'zapp' | 'bitrix24';
}

export function useEnviarBitrix24Tributario() {
  return useMutation<BitrixResponse, Error, EnviarBitrixParams>({
    mutationFn: async (params) => {
      const { data, error } = await supabase.functions.invoke('enviar-bitrix24-tributario', {
        body: params,
      });
      if (error) throw error;
      if (!(data as { success?: boolean } | null)?.success)
        throw new Error('Falha ao enviar a análise');
      return data as BitrixResponse;
    },
    onSuccess: (data) => {
      if (data.canal === 'zapp') {
        toast.success('Análise enviada ao time pelo WhatsApp (Zapp Web V2)');
        return;
      }
      toast.success('Análise registrada no CRM', {
        description: data.dealId ? `Deal #${data.dealId}` : undefined,
        action: data.dealUrl
          ? { label: 'Abrir no CRM', onClick: () => openExternal(data.dealUrl!) }
          : undefined,
      });
    },
    onError: (e) => toast.error(`Erro ao enviar a análise: ${e.message}`),
  });
}
