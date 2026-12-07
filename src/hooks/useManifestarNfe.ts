// Hook para envio de manifestação do destinatário via edge function `sefaz-manifestar`.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { EdgeFunctionError, invokeEdge } from '@/lib/edge-function-error';

export type ManifestacaoTipo = '210200' | '210210' | '210220' | '210240';

export const MANIFESTACAO_LABEL: Record<ManifestacaoTipo, string> = {
  '210210': 'Ciência da Operação',
  '210200': 'Confirmar Operação',
  '210220': 'Desconhecer Operação',
  '210240': 'Operação Não Realizada',
};

export interface ManifestarPayload {
  chave_acesso: string;
  tipo: ManifestacaoTipo;
  justificativa?: string;
}

export interface ManifestarResponse {
  ok: boolean;
  cStat: string;
  xMotivo: string;
  nProt: string | null;
  status_novo: string;
  evento_inserido: boolean;
}

/** Códigos de `sefaz-manifestar` traduzidos para quem opera a tela. */
const MOTIVO_POR_CODIGO: Record<string, string> = {
  certificado_ativo_ausente:
    'Nenhum certificado digital ativo para a empresa desta NFe. Cadastre o certificado A1 em Tributário › Certificados digitais.',
  nfe_nao_encontrada: 'NFe não encontrada no sistema.',
  sem_permissao_empresa: 'Você não tem acesso à empresa desta NFe.',
  justificativa_obrigatoria_min_15:
    'A justificativa deve ter no mínimo 15 caracteres para Operação Não Realizada.',
  chave_acesso_invalida: 'Chave de acesso inválida: são 44 dígitos.',
  erro_autorizacao: 'Falha ao validar seu acesso à empresa. Tente novamente.',
};

function motivoLegivel(err: unknown): string {
  if (err instanceof EdgeFunctionError) {
    return MOTIVO_POR_CODIGO[err.body?.error ?? err.code] ?? err.message;
  }
  return err instanceof Error ? err.message : 'Erro desconhecido.';
}

export function useManifestarNfe() {
  const qc = useQueryClient();

  return useMutation<ManifestarResponse, Error, ManifestarPayload>({
    mutationFn: async (payload) => {
      if (
        payload.tipo === '210240' &&
        (!payload.justificativa || payload.justificativa.trim().length < 15)
      ) {
        throw new Error(
          'A justificativa deve ter no mínimo 15 caracteres para Operação Não Realizada.'
        );
      }
      // `invokeEdge` lê o corpo do não-2xx (`{ error: 'certificado_ativo_ausente' }`),
      // que `functions.invoke` descartava, deixando só "Edge Function returned a
      // non-2xx status code" na tela.
      const data = await invokeEdge<ManifestarResponse>('sefaz-manifestar', {
        chave_acesso: payload.chave_acesso,
        tipo: payload.tipo,
        justificativa: payload.justificativa,
      });
      if (!data) throw new Error('Resposta vazia da SEFAZ.');
      if (!data.ok) throw new Error(`SEFAZ recusou (cStat ${data.cStat}): ${data.xMotivo}`);
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Manifestação registrada: ${data.xMotivo || data.status_novo}`, {
        description: data.nProt ? `Protocolo ${data.nProt}` : undefined,
      });
      qc.invalidateQueries({ queryKey: ['nfe-recebidas'] });
    },
    onError: (err) => {
      toast.error('Falha ao manifestar NFe', { description: motivoLegivel(err) });
    },
  });
}
