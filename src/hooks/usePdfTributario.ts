import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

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

<<<<<<< HEAD
interface EnviarAnaliseParams {
  empresaId: string;
=======
interface EnviarBitrixParams {
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
  signedUrl: string;
  empresaNome: string;
  periodo: string;
  regimeRecomendado: string;
  economiaAnual: number;
<<<<<<< HEAD
=======
  empresaId: string;
  dealId?: string;
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
}

interface EnvioAnaliseResponse {
  success: boolean;
<<<<<<< HEAD
  /**
   * `zapp` = recado entregue ao time; `registro_interno` = fato registrado no
   * proprio Finance (substituto nativo do Bitrix24).
   */
  canal: 'zapp' | 'registro_interno';
  registroId?: string;
  /** Rota interna do proprio Finance que abre o fato registrado. */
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
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
  registroUrl?: string;
  /** Resultado do recado no Zapp: entregue, desligado (sem canal) ou erro. */
  recado?: 'enviado' | 'desligado' | 'erro' | null;
}

/**
 * RB-023: a analise tributaria vira fato no Registro Operacional (substituto
 * nativo do Bitrix24). O recado ao time segue pelo Zapp Web V2 dentro da edge.
 */
export function useEnviarBitrix24Tributario() {
  return useMutation<EnvioAnaliseResponse, Error, EnviarAnaliseParams>({
    mutationFn: async (params) => {
      const { signedUrl } = params;
      const { data, error } = await supabase.functions.invoke('registro-operacional', {
        body: {
          tipo: 'tributario.analise',
<<<<<<< HEAD
          titulo: `Recomendacao Tributaria - ${params.empresaNome} - ${params.periodo}`,
          resumo: `Regime recomendado: ${params.regimeRecomendado}`,
          origemTabela: 'empresas',
          origemId: params.empresaId,
          empresaId: params.empresaId,
          // Um fato por empresa+periodo: reenviar a mesma analise atualiza o registro.
=======
          titulo: `Recomendação Tributária — ${params.empresaNome} — ${params.periodo}`,
          resumo: `Regime recomendado: ${params.regimeRecomendado}`,
          origemTabela: 'empresas',
          origemId: params.empresaId,
          // Um fato por empresa+período: reenviar a mesma análise atualiza o registro.
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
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
        throw new Error('Falha ao registrar a analise');
      return data as EnvioAnaliseResponse;
    },
    onSuccess: (data) => {
      if (data.canal === 'zapp') {
        toast.success('Analise registrada e enviada ao time pelo WhatsApp (Zapp Web V2)');
        return;
      }
      toast.success('Analise registrada no Registro Operacional', {
        description:
          'O WhatsApp do time nao esta configurado; o fato ficou salvo e abre em /registro-operacional.',
      });
    },
    onError: (e) => toast.error(`Erro ao registrar a analise: ${e.message}`),
=======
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
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
  });
}
