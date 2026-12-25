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
<<<<<<< HEAD
  registroId: string | null;
  /** `zapp` = recado entregue ao time; `interno` = só o registro no histórico saiu. */
  canal: 'zapp' | 'interno';
}

export function useEnviarAnaliseTributaria() {
=======
  /**
   * `zapp` = recado entregue ao time; `registro_interno` = fato registrado no
   * proprio Finance (substituto nativo do Bitrix24).
   */
  canal: 'zapp' | 'registro_interno';
  registroId?: string;
  /** Rota interna do proprio Finance que abre o fato registrado. */
  registroUrl?: string;
  /** Resultado do recado no Zapp: entregue, desligado (sem canal) ou erro. */
  recado?: 'enviado' | 'desligado' | 'erro' | null;
}

/**
 * RB-023: a analise tributaria vira fato no Registro Operacional (substituto
 * nativo do Bitrix24). O recado ao time segue pelo Zapp Web V2 dentro da edge.
 */
export function useEnviarBitrix24Tributario() {
>>>>>>> f9be9040e (feat(bitrix24): substitui Bitrix24 por tarefas e registro operacional nativos)
  return useMutation<EnvioAnaliseResponse, Error, EnviarAnaliseParams>({
    mutationFn: async (params) => {
      const { signedUrl } = params;
      const { data, error } = await supabase.functions.invoke('registro-operacional', {
        body: {
          tipo: 'tributario.analise',
          titulo: `Recomendacao Tributaria - ${params.empresaNome} - ${params.periodo}`,
          resumo: `Regime recomendado: ${params.regimeRecomendado}`,
          origemTabela: 'empresas',
          origemId: params.empresaId,
          empresaId: params.empresaId,
          // Um fato por empresa+periodo: reenviar a mesma analise atualiza o registro.
          chaveUnica: `periodo:${params.periodo}`,
          valor: params.economiaAnual,
          dados: {
            periodo: params.periodo,
            regimeRecomendado: params.regimeRecomendado,
            empresaNome: params.empresaNome,
            economiaAnual: params.economiaAnual,
            signedUrl,
          },
        },
      });
      if (error) throw error;
      if (!(data as { success?: boolean } | null)?.success)
<<<<<<< HEAD
        throw new Error('Falha ao enviar a análise');
=======
        throw new Error('Falha ao registrar a analise');
>>>>>>> f9be9040e (feat(bitrix24): substitui Bitrix24 por tarefas e registro operacional nativos)
      return data as EnvioAnaliseResponse;
    },
    onSuccess: (data) => {
      if (data.canal === 'zapp') {
        toast.success('Analise registrada e enviada ao time pelo WhatsApp (Zapp Web V2)');
        return;
      }
<<<<<<< HEAD
      toast.success('Análise registrada no Finance', {
        description:
          'O WhatsApp do time não está configurado; o registro ficou salvo no histórico.',
=======
      toast.success('Analise registrada no Registro Operacional', {
        description:
          'O WhatsApp do time nao esta configurado; o fato ficou salvo e abre em /registro-operacional.',
>>>>>>> f9be9040e (feat(bitrix24): substitui Bitrix24 por tarefas e registro operacional nativos)
      });
    },
    onError: (e) => toast.error(`Erro ao registrar a analise: ${e.message}`),
  });
}
