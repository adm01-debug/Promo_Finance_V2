import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { openExternal } from '@/lib/open-external';

/**
 * Navegação para uma rota interna do próprio app (ex.: `/registro-operacional`).
 * `openExternal` já é a única porta de `window.open` e aceita a própria origem,
 * então a tela abre em aba nova com `noopener`.
 */
const navigateInterno = (rota: string) => openExternal(rota);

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
  signedUrl: string;
  empresaNome: string;
  periodo: string;
  regimeRecomendado: string;
  economiaAnual: number;
  empresaId: string;
  dealId?: string;
}

interface BitrixResponse {
  success: boolean;
<<<<<<< HEAD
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
        description:
          'O WhatsApp do time não está configurado; o registro ficou salvo no histórico.',
      });
    },
    onError: (e) => toast.error(`Erro ao enviar a análise: ${e.message}`),
=======
  dealId: string | null;
  dealUrl: string | null;
  /**
   * `zapp` = recado entregue ao time; `registro_interno` = fato registrado no
   * próprio Finance (substituto nativo do Bitrix24).
   */
  canal: 'zapp' | 'registro_interno';
  registroId?: string;
  /** Rota interna do próprio Finance que abre o fato registrado. */
  registroUrl?: string;
  /** Resultado do recado no Zapp: entregue, desligado (sem canal) ou erro. */
  recado?: 'enviado' | 'desligado' | 'erro' | null;
}

export function useEnviarBitrix24Tributario() {
  return useMutation<BitrixResponse, Error, EnviarBitrixParams>({
    mutationFn: async (params) => {
      const { signedUrl } = params;
      const { data, error } = await supabase.functions.invoke('registro-operacional', {
        body: {
          tipo: 'tributario.analise',
          titulo: `Recomendação Tributária — ${params.empresaNome} — ${params.periodo}`,
          resumo: `Regime recomendado: ${params.regimeRecomendado}`,
          origemTabela: 'empresas',
          origemId: params.empresaId,
          // Um fato por empresa+período: reenviar a mesma análise atualiza o registro.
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
        throw new Error('Falha ao registrar a análise');
      return data as BitrixResponse;
    },
    onSuccess: (data) => {
      if (data.recado === 'enviado') {
        toast.success('Análise enviada ao time pelo WhatsApp (Zapp Web V2)', {
          description: 'Registrada no Registro Operacional',
          action: data.registroUrl
            ? {
                label: 'Ver registro',
                onClick: () => navigateInterno(data.registroUrl!),
              }
            : undefined,
        });
        return;
      }
      toast.success('Análise registrada no Registro Operacional', {
        description:
          data.recado === 'desligado'
            ? 'Zapp Web V2 sem canal configurado: o time não recebeu o aviso.'
            : data.recado === 'erro'
              ? 'Falha ao avisar o time pelo Zapp Web V2.'
              : undefined,
        action: data.registroUrl
          ? { label: 'Ver registro', onClick: () => navigateInterno(data.registroUrl!) }
          : undefined,
      });
    },
    onError: (e) => toast.error(`Erro ao registrar a análise: ${e.message}`),
>>>>>>> f7c0b5e88e (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
  });
}
