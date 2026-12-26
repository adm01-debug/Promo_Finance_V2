import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';

export interface CnpjaCnae {
  codigo: string;
  descricao: string;
}

export interface CnpjaEndereco {
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
}

export interface CnpjaData {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string;
  situacaoCadastral: string | null;
  dataAbertura: string | null;
  capitalSocial: number | null;
  naturezaJuridica: string | null;
  porte: string | null;
  regimeAtual: 'simples' | 'mei' | 'presumido_real';
  simplesOptante: boolean;
  meiOptante: boolean;
  cnaePrincipal: CnpjaCnae | null;
  cnaesSecundarios: CnpjaCnae[];
  endereco: CnpjaEndereco;
  raw: unknown;
}

export interface CnpjaLookupResult {
  data: CnpjaData;
  cached: boolean;
  cachedAt?: string;
}

/** Entrada da consulta: o documento puro, ou com opções de cache/reconsulta. */
export type CnpjaLookupInput =
  | string
  | {
      cnpj: string;
      /** Ignora o cache e chama o provedor (reconsulta manual). */
      force?: boolean;
      /** Responde só do cache: não chama o provedor nem consome rate limit. */
      somenteCache?: boolean;
    };

export function useCnpjaLookup() {
  return useMutation<CnpjaLookupResult, Error, CnpjaLookupInput>({
    mutationFn: async (entrada: CnpjaLookupInput) => {
      const cnpj = typeof entrada === 'string' ? entrada : entrada.cnpj;
      const force = typeof entrada === 'string' ? false : !!entrada.force;
      const somenteCache = typeof entrada === 'string' ? false : !!entrada.somenteCache;
      const cleaned = (cnpj || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (cleaned.length !== 14) {
        throw new Error('CNPJ deve conter 14 caracteres');
      }

      const corpo: { cnpj: string; force?: boolean; somenteCache?: boolean } = { cnpj: cleaned };
      if (force) corpo.force = true;
      if (somenteCache) corpo.somenteCache = true;

      const { data, error } = await supabase.functions.invoke('cnpja-lookup', { body: corpo });

      if (error) {
        // Tentar extrair detalhe (rate limit etc.) do contexto da resposta
        const ctx = (error as { context?: Response }).context;
        if (ctx && typeof ctx.json === 'function') {
          try {
            const payload = await ctx.json();
            // Envelope canônico (docs/api/ERROS.md): { code, message }; `error` é o formato antigo.
            const detalhe = payload?.message ?? payload?.error;
            if (ctx.status === 429) {
              throw new Error(detalhe || 'Limite de consultas atingido. Tente mais tarde.');
            }
            if (detalhe) throw new Error(detalhe);
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message) throw parseErr;
          }
        }
        throw new Error(error.message || 'Falha ao consultar CNPJ');
      }

      if (!data?.data) throw new Error('CNPJá não retornou dados');

      return {
        data: data.data as CnpjaData,
        cached: !!data.cached,
        cachedAt: data.cached_at,
      };
    },
    onSuccess: (result) => {
      if (result.cached) {
        toast.success(`Dados em cache: ${result.data.razaoSocial || result.data.cnpj}`);
      } else {
        toast.success(`Dados encontrados: ${result.data.razaoSocial || result.data.cnpj}`);
      }
    },
    onError: (error) => {
      logger.error('[useCnpjaLookup] erro:', error);
      toast.error(error.message || 'Erro ao consultar CNPJ');
    },
  });
}
