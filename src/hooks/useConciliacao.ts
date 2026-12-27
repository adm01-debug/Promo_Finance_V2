import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { toastReconciliationSuccess, toastImportSuccess } from '@/lib/toast-confetti';
import { logger } from '@/lib/logger';
import { invokeEdge, handleEdgeError } from '@/lib/edge-function-error';
import type { ExtratoOFX } from '@/lib/ofx-parser';
import type { TablesInsert, Tables, Json } from '@/integrations/supabase/types';
import { registrarEventoFinanceiroOrThrow } from '@/lib/financeiro/registrarEvento';
import { toISOLocal, parseDateOnly } from '@/lib/formatters';
import { mustSucceed } from '@/lib/supabase-write';
import { invalidarContaReceber } from '@/components/contas-receber/invalidarContaReceber';
import { SESSOES_CONCILIACAO_KEY } from '@/hooks/useSessoesConciliacao';

interface ConfirmarConciliacaoParams {
  transacaoId: string;
  contaPagarId?: string;
  contaReceberId?: string;
  ajusteCentavos?: number;
  motivo?: string;
  classificacao?: string;
  regra?: string;
  evidenciaUrl?: string;
  regraId?: string;
}

export function useConciliacao() {
  const queryClient = useQueryClient();

  const confirmarConciliacao = useMutation({
    mutationFn: async ({
      transacaoId,
      contaPagarId,
      contaReceberId,
      ajusteCentavos,
      motivo,
      classificacao,
      regra,
      evidenciaUrl,
      regraId,
    }: ConfirmarConciliacaoParams) => {
      // O erro deste select era descartado. Sem a transação, os dois blocos de
      // rastreabilidade abaixo (`if (contaReceberId && transacao)`) eram pulados
      // em silêncio — a conciliação era confirmada pelo proxy e o vínculo com a
      // conta nunca era gravado, com toast de sucesso no fim.
      const transacao = await mustSucceed(
        supabase.from('transacoes_bancarias').select('*').eq('id', transacaoId).single(),
        'carregar a transação bancária a conciliar'
      );

      // Metadados de compensação. Antes eram gravados por um UPDATE separado,
      // depois de o proxy já ter confirmado a conciliação: se aquela segunda
      // requisição falhasse, a transação ficava confirmada sem registro nenhum
      // do ajuste — valor divergente aceito e nenhuma justificativa no banco.
      // Agora seguem com a confirmação e são aplicados na mesma transação.
      const metadados: Record<string, string | number | null> = {
        regra_id: regraId || null,
      };

      if (ajusteCentavos && ajusteCentavos !== 0) {
        metadados.compensacao_valor = ajusteCentavos;
        metadados.compensacao_motivo = motivo || 'Tolerância configurada';
        metadados.compensacao_classificacao =
          classificacao || (ajusteCentavos > 0 ? 'Juros' : 'Desconto');
        metadados.compensacao_regra = regra || 'Ajuste automático de centavos';
        metadados.compensacao_evidencia_url = evidenciaUrl ?? null;
      }

      // Proxy Edge Function (service_role) em vez de RPC direta. O RPC já grava
      // status, `conciliada`, `data_confirmacao`, `confirmado_por` e o vínculo
      // `contas_receber.transacao_conciliada_id` — nada disso precisa (nem deve)
      // ser repetido pelo cliente fora da transação.
      await invokeEdge('conciliacao-proxy', {
        action: 'confirmar',
        transacaoId,
        contaPagarId: contaPagarId || null,
        contaReceberId: contaReceberId || null,
        ajusteCentavos: ajusteCentavos || 0,
        metadados,
      });

      const regraAplicada =
        ajusteCentavos && ajusteCentavos !== 0
          ? classificacao ||
            (ajusteCentavos > 0
              ? 'Compensação automática: Juros'
              : 'Compensação automática: Desconto')
          : null;

      // Adiciona metadados de conciliação para rastreabilidade
      if (contaReceberId) {
        let mensagem = `Conciliado manualmente com transação bancária em ${parseDateOnly(transacao.data).toLocaleDateString('pt-BR')}`;
        if (regraAplicada) {
          mensagem += ` (${regraAplicada}: R$ ${Math.abs(ajusteCentavos || 0).toFixed(2)})`;
        } else if (ajusteCentavos && ajusteCentavos !== 0) {
          mensagem += ` (Ajuste de centavos: R$ ${ajusteCentavos.toFixed(2)})`;
        }

        await registrarEventoFinanceiroOrThrow('receber', {
          contaId: contaReceberId,
          tipo: 'conciliacao',
          mensagem,
          metadata: {
            transacao_banco: transacao,
            ajuste_centavos: ajusteCentavos ?? null,
            regra_aplicada: regraAplicada,
          } as unknown as Json,
        });
      }

      if (contaPagarId) {
        let mensagem = `Conciliado manualmente com transação bancária em ${parseDateOnly(transacao.data).toLocaleDateString('pt-BR')}`;
        if (regraAplicada) {
          mensagem += ` (${regraAplicada}: R$ ${Math.abs(ajusteCentavos || 0).toFixed(2)})`;
        }

        await registrarEventoFinanceiroOrThrow('pagar', {
          contaId: contaPagarId,
          tipo: 'conciliacao',
          mensagem,
          metadata: {
            transacao_banco: transacao,
            ajuste_centavos: ajusteCentavos ?? null,
            regra_aplicada: regraAplicada,
          } as unknown as Json,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conciliacao'] });
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
      invalidarContaReceber(queryClient);
      toastReconciliationSuccess(1);
    },
    onError: (error) => {
      logger.error('[useConciliacao] Erro ao confirmar conciliação:', error);
      handleEdgeError(error, 'Erro ao confirmar conciliação');
    },
  });

  const inserirTransacao = useMutation({
    mutationFn: async (transacao: {
      conta_bancaria_id: string;
      data: string;
      descricao: string;
      valor: number;
      tipo: 'receita' | 'despesa';
      saldo: number;
    }) => {
      const { data, error } = await supabase
        .from('transacoes_bancarias')
        .insert(transacao as never)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conciliacao'] });
    },
    onError: (error) => {
      logger.error('[useConciliacao] Erro ao inserir transação:', error);
      toast.error('Erro ao inserir transação');
    },
  });

  const importarTransacoes = useMutation({
    mutationFn: async (
      transacoes: Array<{
        conta_bancaria_id: string;
        data: string;
        descricao: string;
        valor: number;
        tipo: 'receita' | 'despesa';
        saldo: number;
      }>
    ) => {
      const { data, error } = await supabase
        .from('transacoes_bancarias')
        .insert(transacoes as never)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['conciliacao'] });
      toastImportSuccess(data?.length || 0, 'transações');
    },
    onError: (error) => {
      logger.error('[useConciliacao] Erro ao importar transações:', error);
      toast.error('Erro ao importar transações');
    },
  });

  const salvarExtratoBanco = useMutation({
    mutationFn: async ({
      extrato,
      contaBancariaId,
    }: {
      extrato: ExtratoOFX;
      contaBancariaId: string;
    }) => {
      const rows: TablesInsert<'extrato_bancario'>[] = extrato.transacoes.map((t, i) => ({
        conta_bancaria_id: contaBancariaId,
        data: toISOLocal(t.data),
        descricao: t.descricao,
        valor: t.valor,
        tipo: t.tipo === 'credito' ? 'credito' : 'debito',
        numero_documento: t.numeroReferencia || null,
        numero_documento_banco: t.checkNum || null,
        codigo_transacao: t.tipoTransacao || null,
        arquivo_origem: extrato.nomeArquivo,
        importado_de: extrato.formato,
        importado_em: new Date().toISOString(),
        linha_arquivo: i + 1,
        hash_transacao: `${contaBancariaId}_${toISOLocal(t.data)}_${t.valor}_${t.descricao.slice(0, 30)}`,
        saldo: extrato.conta.saldoFinal || null,
      }));

      const hashes = rows.map((r) => r.hash_transacao).filter(Boolean) as string[];
      const { data: existing, error: erroExisting } = await supabase
        .from('extrato_bancario')
        .select('hash_transacao')
        .in('hash_transacao', hashes);
      if (erroExisting) throw erroExisting;

      const existingHashes = new Set((existing || []).map((e) => e.hash_transacao));
      const newRows = rows.filter((r) => !existingHashes.has(r.hash_transacao ?? ''));
      const duplicateCount = rows.length - newRows.length;

      if (newRows.length === 0) {
        return { saved: 0, duplicates: duplicateCount };
      }

      const { error } = await supabase.from('extrato_bancario').insert(newRows);

      if (error) throw error;

      return { saved: newRows.length, duplicates: duplicateCount };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['extrato-bancario'] });
    },
    onError: (error) => {
      logger.error('[useConciliacao] Erro ao salvar extrato:', error);
      toast.error('Erro ao salvar extrato no banco');
    },
  });

  const desfazerConciliacao = useMutation({
    mutationFn: async (transacaoId: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      await invokeEdge('conciliacao-proxy', { action: 'desfazer', transacaoId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conciliacao'] });
      queryClient.invalidateQueries({ queryKey: ['conciliacao-dashboard-transacoes'] });
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
      invalidarContaReceber(queryClient);
      // Extrato, saldos (contas bancárias) e histórico de sessões refletem a reabertura.
      queryClient.invalidateQueries({ queryKey: ['extrato-bancario'] });
      queryClient.invalidateQueries({ queryKey: ['views', 'saldos-contas'] });
      queryClient.invalidateQueries({ queryKey: [SESSOES_CONCILIACAO_KEY] });
      toast.success('Conciliação desfeita com sucesso');
    },
    onError: (error) => {
      logger.error('[useConciliacao] Erro ao desfazer conciliação:', error);
      handleEdgeError(error, 'Erro ao desfazer conciliação');
    },
  });

  return {
    confirmarConciliacao,
    inserirTransacao,
    importarTransacoes,
    salvarExtratoBanco,
    desfazerConciliacao,
  };
}

export function useTransacoesBancarias(contaBancariaId?: string) {
  const queryClient = useQueryClient();

  const fetchTransacoes = async () => {
    // Fail-closed (E-052): sem conta, a consulta listava as transações de
    // todas as contas (e empresas) acessíveis.
    if (!contaBancariaId) throw new Error('Conta bancária não selecionada');
    const { data, error } = await supabase
      .from('transacoes_bancarias')
      .select('*')
      .eq('conta_bancaria_id', contaBancariaId)
      .order('data', { ascending: false });
    if (error) throw error;
    return data as Tables<'transacoes_bancarias'>[];
  };

  return {
    fetchTransacoes,
    invalidate: () => queryClient.invalidateQueries({ queryKey: ['conciliacao'] }),
  };
}

export function useHistoricoCobranca(contaReceberId: string) {
  const fetchHistorico = async () => {
    const { data, error } = await supabase
      .from('historico_cobranca')
      .select('*')
      .eq('conta_receber_id', contaReceberId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  };

  return { fetchHistorico };
}
