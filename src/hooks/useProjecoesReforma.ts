/**
 * Persistência da projeção da Reforma Tributária (`projecoes_reforma`).
 *
 * A tela `/tributario/projecao-reforma` calcula a projeção 2026-2033 em
 * memória (`src/lib/tributario/projecao-reforma.ts`) e nada era gravado: a
 * tabela `projecoes_reforma` não tinha um único callsite no projeto, então o
 * cenário montado pelo usuário evaporava ao sair da tela.
 *
 * Modelo de gravação: **append-only**. Cada salvamento insere um lote com uma
 * linha por ano, todas com o mesmo `created_at` (um único INSERT = uma
 * transação = um `now()`). A leitura devolve o lote mais recente. Não há
 * DELETE, então um salvamento que falhe no meio não apaga o cenário anterior,
 * e o histórico fica disponível para quando houver tela para ele.
 *
 * Os CHECKs do banco (`ano` entre 2026 e 2033, `carga_percentual` entre 0 e
 * 200) são validados aqui antes do INSERT, para o usuário ver um erro em
 * português em vez de um 23514 cru do Postgres.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { ParametrosProjecao, ProjecaoAno } from '@/lib/tributario/projecao-reforma';

/** Limites replicados dos CHECK constraints de `projecoes_reforma`. */
export const ANO_MIN = 2026;
export const ANO_MAX = 2033;
export const CARGA_MAX = 200;

export interface LinhaProjecaoSalva {
  ano: number;
  cbs: number;
  ibs: number;
  pis_cofins: number;
  icms: number;
  iss: number;
  ipi: number;
  imposto_seletivo: number;
  total_tributos: number;
  carga_percentual: number;
  carga_atual: number | null;
  carga_projetada_iva: number | null;
  impacto_percentual: number | null;
  regime_atual: string | null;
  ano_referencia: number | null;
  detalhes: unknown;
  created_at: string;
}

export interface ProjecaoSalva {
  salvoEm: string;
  linhas: LinhaProjecaoSalva[];
  cargaAtual: number | null;
  cargaProjetadaIva: number | null;
  impactoPercentual: number | null;
  setor: string | null;
  parametros: ParametrosProjecao | null;
}

function extrairParametros(detalhes: unknown): ParametrosProjecao | null {
  if (!detalhes || typeof detalhes !== 'object') return null;
  const p = (detalhes as { parametros?: unknown }).parametros;
  if (!p || typeof p !== 'object') return null;
  return p as ParametrosProjecao;
}

/** Último lote salvo da empresa, ou `null` se nunca houve salvamento. */
export function useProjecaoReformaSalva(empresaId?: string) {
  return useQuery<ProjecaoSalva | null>({
    // 'ultimo-lote' separa esta entrada de cache da lista de
    // useProjecoesReformaSalvas.ts, que usa ['projecoes-reforma', empresaId] e
    // devolve o array cru de linhas. Com a mesma chave, as duas queries
    // dividiam a mesma entrada e o componente que espera { linhas } recebia o
    // array: `[].linhas.length` derrubava a árvore inteira da página
    // (ProjecaoReforma.tsx monta os dois cards, linhas 221 e 375).
    queryKey: ['projecoes-reforma', 'ultimo-lote', empresaId],
    queryFn: async () => {
      if (!empresaId) return null;
      const { data, error } = await supabase
        .from('projecoes_reforma')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('created_at', { ascending: false })
        .limit(64);

      if (error) throw error;
      const todas = (data ?? []) as unknown as LinhaProjecaoSalva[];
      if (todas.length === 0) return null;

      const maisRecente = todas[0].created_at;
      const linhas = todas
        .filter((l) => l.created_at === maisRecente)
        .sort((a, b) => a.ano - b.ano);

      return {
        salvoEm: maisRecente,
        linhas,
        cargaAtual: linhas[0]?.carga_atual ?? null,
        cargaProjetadaIva: linhas[0]?.carga_projetada_iva ?? null,
        impactoPercentual: linhas[0]?.impacto_percentual ?? null,
        setor: linhas[0]?.regime_atual ?? null,
        parametros: extrairParametros(linhas[0]?.detalhes),
      };
    },
    enabled: !!empresaId,
  });
}

export interface SalvarProjecaoPayload {
  empresaId: string;
  parametros: ParametrosProjecao;
  cargaAtual: number;
  projecoes: ProjecaoAno[];
  economiaAcumulada: number;
  anoReferencia: number;
}

export class ProjecaoForaDoPermitidoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProjecaoForaDoPermitidoError';
  }
}

export function useSalvarProjecaoReforma() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      empresaId,
      parametros,
      cargaAtual,
      projecoes,
      economiaAcumulada,
      anoReferencia,
    }: SalvarProjecaoPayload) => {
      if (projecoes.length === 0) {
        throw new ProjecaoForaDoPermitidoError('Nada a salvar: a projeção está vazia.');
      }

      const foraDoAno = projecoes.filter((p) => p.ano < ANO_MIN || p.ano > ANO_MAX);
      if (foraDoAno.length > 0) {
        throw new ProjecaoForaDoPermitidoError(
          `O banco só aceita anos de ${ANO_MIN} a ${ANO_MAX}; a projeção trouxe ` +
            `${foraDoAno.map((p) => p.ano).join(', ')}.`
        );
      }

      const foraDaCarga = projecoes.filter(
        (p) => !Number.isFinite(p.cargaEfetiva) || p.cargaEfetiva < 0 || p.cargaEfetiva > CARGA_MAX
      );
      if (foraDaCarga.length > 0) {
        throw new ProjecaoForaDoPermitidoError(
          `Carga efetiva fora do intervalo aceito (0 a ${CARGA_MAX}%) em ` +
            `${foraDaCarga.map((p) => p.ano).join(', ')}. Revise faturamento e alíquotas.`
        );
      }

      const ultimo = projecoes[projecoes.length - 1];
      const comum = {
        empresa_id: empresaId,
        ano_referencia: anoReferencia,
        regime_atual: parametros.setor ?? 'geral',
        carga_atual: cargaAtual,
        carga_projetada_iva: ultimo.cargaEfetiva,
        impacto_percentual: ultimo.variacaoVsAtual,
        detalhes: { parametros, economiaAcumulada },
      };

      const linhas = projecoes.map((p) => ({
        ...comum,
        ano: p.ano,
        cbs: p.cbs,
        ibs: p.ibs,
        pis_cofins: p.pisCofins,
        icms: p.icms,
        iss: p.iss,
        ipi: 0,
        imposto_seletivo: 0,
        total_tributos: p.totalTributos,
        carga_percentual: p.cargaEfetiva,
        tem_split_payment: false,
      }));

      const { error } = await supabase.from('projecoes_reforma').insert(linhas as never);
      if (error) throw error;
      return linhas.length;
    },
    onSuccess: (quantidade) => {
      // Prefixo: invalida o último lote E a lista de projeções salvas.
      qc.invalidateQueries({ queryKey: ['projecoes-reforma'] });
      toast.success(`Projeção salva (${quantidade} anos)`);
    },
    onError: (erro: unknown) => {
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível salvar a projeção');
    },
  });
}
