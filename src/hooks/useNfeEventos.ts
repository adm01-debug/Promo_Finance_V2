// Hook: histórico persistido dos eventos de manifestação do destinatário (tabela `nfe_eventos`).
// A tabela não tem `empresa_id`: a RLS (`nfe_ev_read_via_nfe`) libera pelas empresas do usuário via
// `nfe_recebidas.chave_acesso`. Para respeitar a empresa selecionada, as chaves dos eventos são
// confrontadas com as NF-e recebidas da empresa (mesmo critério da RLS, restrito a uma empresa).
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';

export interface NfeEvento {
  id: string;
  chave_acesso: string;
  tipo_evento: string;
  codigo_evento: string | null;
  sequencial: number;
  data_evento: string;
  protocolo: string | null;
  justificativa: string | null;
  status_retorno: string | null;
  motivo_retorno: string | null;
  created_at: string;
  numero: string | null;
  serie: string | null;
  razao_emitente: string | null;
}

export interface NfeEventosFiltros {
  /** Código do evento (210200, 210210, 210220, 210240) ou 'todos'. */
  tipo?: string;
}

/** Retornos da SEFAZ que `nfe_apply_manifestacao` trata como evento aceito. */
export const STATUS_RETORNO_ACEITO = ['135', '136', '155'];

const LIMITE_EVENTOS = 500;
// 44 dígitos por chave: lotes de 50 mantêm a URL do `.in()` abaixo dos limites do gateway.
const LOTE_CHAVES = 50;

const COLUNAS_EVENTO =
  'id,chave_acesso,tipo_evento,codigo_evento,sequencial,data_evento,protocolo,justificativa,status_retorno,motivo_retorno,created_at';

type EventoBruto = Omit<NfeEvento, 'numero' | 'serie' | 'razao_emitente'>;
type NotaDaEmpresa = {
  chave_acesso: string;
  numero: string | null;
  serie: string | null;
  razao_emitente: string | null;
};

export function useNfeEventos(filtros: NfeEventosFiltros = {}) {
  const { currentEmpresaId: empresaId } = useEmpresaScope();

  return useQuery({
    queryKey: ['nfe-eventos', empresaId, filtros],
    enabled: !!empresaId,
    queryFn: async (): Promise<NfeEvento[]> => {
      const empresa = exigirEmpresa(empresaId);

      let q = supabase
        .from('nfe_eventos')
        .select(COLUNAS_EVENTO)
        .order('data_evento', { ascending: false })
        .limit(LIMITE_EVENTOS);
      if (filtros.tipo && filtros.tipo !== 'todos') q = q.eq('tipo_evento', filtros.tipo);

      const { data, error } = await q;
      if (error) throw error;
      const eventos = (data ?? []) as EventoBruto[];
      if (eventos.length === 0) return [];

      const chaves = [...new Set(eventos.map((e) => e.chave_acesso))];
      const notas = new Map<string, NotaDaEmpresa>();
      for (let i = 0; i < chaves.length; i += LOTE_CHAVES) {
        const { data: lote, error: erroNotas } = await supabase
          .from('nfe_recebidas')
          .select('chave_acesso,numero,serie,razao_emitente')
          .eq('empresa_id', empresa)
          .in('chave_acesso', chaves.slice(i, i + LOTE_CHAVES));
        if (erroNotas) throw erroNotas;
        for (const nota of (lote ?? []) as NotaDaEmpresa[]) notas.set(nota.chave_acesso, nota);
      }

      return eventos.flatMap((e) => {
        const nota = notas.get(e.chave_acesso);
        return nota
          ? [{ ...e, numero: nota.numero, serie: nota.serie, razao_emitente: nota.razao_emitente }]
          : [];
      });
    },
    staleTime: 60_000,
  });
}
