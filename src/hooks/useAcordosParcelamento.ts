import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { mustSucceed } from '@/lib/supabase-write';
import { addMonths, format, parseISO } from 'date-fns';
import { valueToCents, centsToValue } from '@/lib/currency';
import type {
  AcordoParcelamento,
  ParcelaAcordo,
  CreateAcordoData,
} from './useAcordosParcelamento.types';
import { todayISOLocal } from '@/lib/formatters';
import { mensagemDeFalha } from './useAcordosParcelamento.helpers';
import { lancarParcelaNoCaixa } from './useAcordosParcelamento.caixa';

export function useAcordosParcelamento() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: acordos = [], isLoading } = useQuery({
    queryKey: ['acordos-parcelamento'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('acordos_parcelamento')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as AcordoParcelamento[];
    },
    enabled: !!user,
  });

  const buscarParcelas = async (acordoId: string) => {
    const { data, error } = await supabase
      .from('parcelas_acordo')
      .select('*')
      .eq('acordo_id', acordoId)
      .order('numero_parcela');
    if (error) throw error;
    return data as ParcelaAcordo[];
  };

  const criarAcordoMutation = useMutation({
    mutationFn: async (data: CreateAcordoData) => {
      if (!user) throw new Error('Usuário não autenticado');

      // Calcular valores em centavos inteiros: float produzia parcelas
      // 33,34/33,34/33,3199… e sobra na última parcela por arredondamento.
      const originalCents = valueToCents(data.valor_original);
      const descontoCents = Math.round(originalCents * ((data.desconto_percentual || 0) / 100));
      const comDescontoCents = originalCents - descontoCents;
      const jurosCents = Math.round(comDescontoCents * ((data.juros_percentual || 0) / 100));
      const totalCents = comDescontoCents + jurosCents;
      const desconto = centsToValue(descontoCents);
      const juros = centsToValue(jurosCents);
      const valorTotalAcordo = centsToValue(totalCents);
      const parcelaCents = Math.floor(totalCents / data.numero_parcelas);
      const sobraCents = totalCents - parcelaCents * data.numero_parcelas;
      const valorParcela = centsToValue(parcelaCents + (sobraCents > 0 ? 1 : 0));

      // Monta as parcelas antes de escrever: a RPC grava acordo, parcelas e a
      // baixa das contas numa só transação, então o cálculo chega pronto.
      const parcelas: Array<{
        numero_parcela: number;
        valor: number;
        data_vencimento: string;
        status: string;
      }> = [];
      // `new Date('yyyy-MM-dd')` é meia-noite UTC = 21h do dia anterior em BRT;
      // o vencimento e todas as parcelas saíam um dia antes.
      const primeiroVencimento = parseISO(data.data_primeiro_vencimento);

      for (let i = 1; i <= data.numero_parcelas; i++) {
        // A sobra dos centavos vai para as PRIMEIRAS parcelas: 100,00 em 3
        // fica 33,34/33,33/33,33 e não 33,34/33,34/33,32.
        const valorParcelaAjustado = centsToValue(parcelaCents + (i <= sobraCents ? 1 : 0));

        parcelas.push({
          numero_parcela: i,
          valor: valorParcelaAjustado,
          data_vencimento: format(addMonths(primeiroVencimento, i - 1), 'yyyy-MM-dd'),
          status: 'pendente',
        });
      }

      // Escrita única e transacional (public.criar_acordo_parcelamento): numera
      // o acordo, grava as parcelas e marca as contas de origem como
      // 'em_acordo' — status que executar-regua-cobranca filtra para parar de
      // cobrar quem já negociou. Antes eram 4 escritas soltas sem transação:
      // falha no meio deixava acordo sem parcelas, e o erro da baixa das contas
      // era apenas logado, de modo que a régua seguia cobrando o cliente.
      const { data: acordo, error: acordoError } = await supabaseDyn.rpc<AcordoParcelamento>(
        'criar_acordo_parcelamento',
        {
          p_empresa_id: data.empresa_id,
          p_acordo: {
            cliente_id: data.cliente_id || null,
            cliente_nome: data.cliente_nome,
            cliente_email: data.cliente_email || null,
            cliente_telefone: data.cliente_telefone || null,
            valor_original: data.valor_original,
            valor_total_acordo: valorTotalAcordo,
            desconto_aplicado: desconto,
            juros_aplicado: juros,
            numero_parcelas: data.numero_parcelas,
            valor_parcela: valorParcela,
            data_primeiro_vencimento: data.data_primeiro_vencimento,
            dia_vencimento: data.dia_vencimento,
            observacoes: data.observacoes || null,
          },
          p_parcelas: parcelas,
          p_contas_receber_ids: data.contas_receber_ids,
        }
      );

      // `supabaseDyn.rpc` resolve com `{ data, error }` e nunca lança: sem este
      // throw o `onSuccess` dispararia sobre um acordo que não existe.
      if (acordoError) throw new Error(mensagemDeFalha(acordoError.message));
      if (!acordo) throw new Error('Acordo não retornado pelo banco.');

      return acordo;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acordos-parcelamento'] });
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
      toast.success('Acordo de parcelamento criado com sucesso!');
    },
    onError: (error: unknown) => {
      logger.error('Erro ao criar acordo:', error);
      // A RPC é transacional: quando falha, nada foi gravado. Mostrar o motivo
      // real evita o operador tentar de novo sem corrigir a causa.
      toast.error(error instanceof Error ? error.message : 'Erro ao criar acordo de parcelamento');
    },
  });

  const registrarPagamentoMutation = useMutation({
    mutationFn: async ({
      parcelaId,
      valorPago,
      dataPagamento,
    }: {
      parcelaId: string;
      valorPago: number;
      dataPagamento?: string;
    }) => {
      const { data, error } = await supabase
        .from('parcelas_acordo')
        .select('acordo_id, numero_parcela')
        .eq('id', parcelaId)
        .single();

      if (error) throw error;
      if (!data.acordo_id) throw new Error('Parcela sem acordo vinculado');
      const acordoId = data.acordo_id;
      const dataDoPagamento = dataPagamento ?? todayISOLocal();

      const [acordo] = await mustSucceed(
        supabase
          .from('acordos_parcelamento')
          .select('id, numero_acordo, contas_receber_ids')
          .eq('id', acordoId),
        'ler o acordo de parcelamento',
        { exigirLinhas: true }
      );
      const contasDoAcordo = acordo.contas_receber_ids ?? [];

      // O caixa vem antes da baixa da parcela: se o lançamento falhar, a parcela
      // continua pendente e o botão de registrar segue disponível.
      if (contasDoAcordo.length > 0) {
        await lancarParcelaNoCaixa({
          parcelaId,
          contasIds: contasDoAcordo,
          valorPago,
          data: dataDoPagamento,
          observacoes: `Parcela ${data.numero_parcela} do acordo ${acordo.numero_acordo}`,
        });
      }

      await mustSucceed(
        supabase
          .from('parcelas_acordo')
          .update({ status: 'pago', data_pagamento: dataDoPagamento, valor_pago: valorPago })
          .eq('id', parcelaId)
          .select('id'),
        'registrar o pagamento da parcela',
        { exigirLinhas: true }
      );

      // O erro deste select era descartado, e a expressão errava nos dois
      // sentidos: com `parcelas` undefined (select falhou), `?.every` devolve
      // undefined e o acordo nunca era quitado; com um array vazio — o que a
      // RLS produz quando as parcelas estão fora do escopo — `[].every()`
      // devolve `true` e o acordo era quitado sem parcela alguma paga.
      const parcelas = await mustSucceed(
        supabase.from('parcelas_acordo').select('status').eq('acordo_id', acordoId),
        'conferir as parcelas restantes do acordo'
      );

      const todasPagas = parcelas.length > 0 && parcelas.every((p) => p.status === 'pago');

      if (todasPagas) {
        // O gatilho do caixa mantém 'em_acordo' enquanto o acordo corre; quem
        // encerra é a quitação. O valor recebido já veio das movimentações: com
        // desconto ele fica menor que o título, e é isso mesmo que entrou.
        // Zero linhas é válido: a conta pode ter saído do acordo por outro caminho.
        if (contasDoAcordo.length > 0) {
          await mustSucceed(
            supabase
              .from('contas_receber')
              .update({ status: 'pago', data_recebimento: dataDoPagamento })
              .in('id', contasDoAcordo)
              .eq('status', 'em_acordo')
              .select('id'),
            'encerrar as contas do acordo quitado'
          );
        }

        await mustSucceed(
          supabase
            .from('acordos_parcelamento')
            .update({ status: 'quitado' })
            .eq('id', acordoId)
            .select('id'),
          'quitar o acordo de parcelamento',
          { exigirLinhas: true }
        );
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acordos-parcelamento'] });
      // A parcela entra no caixa e muda o recebido das contas — sem invalidar,
      // KPIs e listas exibem o saldo anterior.
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
      queryClient.invalidateQueries({ queryKey: ['movimentacoes'] });
      toast.success('Pagamento registrado!');
    },
    onError: (error: unknown) => {
      logger.error('Erro ao registrar pagamento:', error);
      toast.error('Erro ao registrar pagamento', {
        description: error instanceof Error ? error.message : undefined,
      });
    },
  });

  const cancelarAcordoMutation = useMutation({
    mutationFn: async (acordoId: string) => {
      // Sem `exigirLinhas` de propósito: um acordo com todas as parcelas já
      // pagas não tem nenhuma pendente para cancelar, e zero linhas aqui é o
      // resultado correto. O que precisava ser verificado é o erro.
      await mustSucceed(
        supabase
          .from('parcelas_acordo')
          .update({ status: 'cancelado' })
          .eq('acordo_id', acordoId)
          .eq('status', 'pendente'),
        'cancelar as parcelas pendentes do acordo'
      );

      // Aqui, ao contrário, zero linhas é bug: significa acordo inexistente ou
      // fora do escopo da empresa, e o toast de sucesso mentiria.
      const [acordoCancelado] = await mustSucceed(
        supabase
          .from('acordos_parcelamento')
          .update({ status: 'cancelado' })
          .eq('id', acordoId)
          .select('id, contas_receber_ids'),
        'cancelar o acordo de parcelamento',
        { exigirLinhas: true }
      );

      // Acordo cancelado: a conta volta a ser cobrada pela régua automática.
      const contasParaReverter = acordoCancelado.contas_receber_ids ?? [];
      if (contasParaReverter.length === 0) return { contasPresas: 0 };

      const { error: revertError } = await supabase
        .from('contas_receber')
        .update({ status: 'pendente' })
        .in('id', contasParaReverter)
        .eq('status', 'em_acordo');
      if (revertError)
        logger.error('Erro ao reverter status das contas do acordo cancelado:', revertError);

      // Zero linhas acima pode ser o certo (conta já paga). O que não pode é sobrar
      // conta em acordo: ela fica fora da régua e ninguém a cobra.
      const { data: presas, error: erroConferencia } = await supabase
        .from('contas_receber')
        .select('id')
        .in('id', contasParaReverter)
        .eq('status', 'em_acordo');
      if (erroConferencia) logger.error('Erro ao conferir as contas do acordo:', erroConferencia);
      return { contasPresas: presas?.length ?? contasParaReverter.length };
    },
    onSuccess: ({ contasPresas }) => {
      queryClient.invalidateQueries({ queryKey: ['acordos-parcelamento'] });
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
      if (contasPresas > 0) {
        toast.warning('Acordo cancelado, mas o título não voltou para a cobrança', {
          description:
            contasPresas === 1
              ? '1 conta segue "em acordo". Cobre à mão até ela ser liberada.'
              : `${contasPresas} contas seguem "em acordo". Cobre à mão até elas serem liberadas.`,
        });
        return;
      }
      toast.success('Acordo cancelado');
    },
    onError: (error: unknown) => {
      logger.error('Erro ao cancelar acordo:', error);
      toast.error('Erro ao cancelar acordo');
    },
  });

  // Estatísticas
  const stats = {
    total: acordos.length,
    ativos: acordos.filter((a) => a.status === 'ativo').length,
    quitados: acordos.filter((a) => a.status === 'quitado').length,
    cancelados: acordos.filter((a) => a.status === 'cancelado').length,
    valorTotalAcordos: acordos
      .filter((a) => a.status === 'ativo')
      .reduce((acc, a) => acc + a.valor_total_acordo, 0),
  };

  return {
    acordos,
    isLoading,
    stats,
    buscarParcelas,
    criarAcordo: criarAcordoMutation.mutate,
    registrarPagamento: registrarPagamentoMutation.mutate,
    cancelarAcordo: cancelarAcordoMutation.mutate,
    isCriando: criarAcordoMutation.isPending,
    isRegistrandoPagamento: registrarPagamentoMutation.isPending,
    isCancelando: cancelarAcordoMutation.isPending,
  };
}
