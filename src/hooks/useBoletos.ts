import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { registrarEventoFinanceiro } from '@/lib/financeiro/registrarEvento';
import { notify } from '@/lib/notify';
import { invokeAsaas } from '@/hooks/useAsaas.helpers';
import { invalidarContaReceber } from '@/components/contas-receber/invalidarContaReceber';
import type {
  Boleto,
  NovoBoletoData,
  BoletosInsert,
  EventoPagamento,
  BoletosUpdate,
} from './useBoletos.types';
import {
  exigirRegistroLocalDaCobranca,
  getNextBoletoNumber,
  validarEmissaoBoletoConfirmada,
  variacoesDocumento,
} from './useBoletos.helpers';

export function useBoletos() {
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);

  // Etapa 167: escrita em `boletos` precisa derrubar a propria listagem; o
  // `invalidarContaReceber` cobre apenas as leituras por conta.
  const invalidarBoletos = () => {
    invalidarContaReceber(queryClient);
    queryClient.invalidateQueries({ queryKey: ['boletos'] });
  };

  // Fetch boletos
  const {
    data: boletos,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['boletos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('boletos')
        .select('*')
        // FIN-12: arquivado sai da lista, mas o registro continua no banco.
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Boleto[];
    },
  });

  // Fetch empresas for form
  const { data: empresas } = useQuery({
    queryKey: ['empresas-boletos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('empresas')
        .select('id, razao_social, cnpj')
        .eq('ativo', true);

      if (error) throw error;

      return data;
    },
  });

  // Fetch contas bancárias for form
  const { data: contasBancarias } = useQuery({
    queryKey: ['contas-bancarias-boletos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contas_bancarias')
        .select('id, banco, agencia, conta, empresa_id')
        .eq('ativo', true);

      if (error) throw error;

      return (data ?? []).map((c) => ({
        ...c,
        banco: c.banco ?? '',
        agencia: c.agencia ?? '',
        conta: c.conta ?? '',
        empresa_id: c.empresa_id ?? '',
      }));
    },
  });

  // Create boleto mutation
  const createBoletoMutation = useMutation({
    mutationFn: async (data: NovoBoletoData) => {
      setIsCreating(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      // Get empresa and conta bancária info
      const empresa = empresas?.find((e) => e.id === data.empresa_id);
      const contaBancaria = contasBancarias?.find((c) => c.id === data.conta_bancaria_id);

      if (!empresa) throw new Error('Empresa não encontrada');
      if (!contaBancaria) throw new Error('Conta bancária não encontrada');

      const numero = await getNextBoletoNumber();
      let boletoData: BoletosInsert = {
        numero,
        valor: data.valor,
        vencimento: data.vencimento,
        sacado_nome: data.sacado_nome,
        sacado_cpf_cnpj: data.sacado_cpf_cnpj,
        cedente_nome: empresa.razao_social,
        cedente_cnpj: empresa.cnpj,
        banco: contaBancaria.banco,
        agencia: contaBancaria.agencia,
        conta: contaBancaria.conta,
        status: 'pendente',
        descricao: data.descricao || null,
        conta_receber_id: data.conta_receber_id || null,
        conta_pagar_id: data.conta_pagar_id || null,
        conta_bancaria_id: data.conta_bancaria_id,
        empresa_id: data.empresa_id,
        created_by: user.id,
        rastreio_status: [
          {
            status: 'gerado',
            data: new Date().toISOString(),
            detalhe: 'Boleto gerado pelo sistema',
          },
        ],
      };

      // A emissão só é válida quando o provedor retorna identificador e
      // instrumentos de cobrança. O sistema não fabrica linha/código local.
      if (data.provider !== 'asaas') {
        throw new Error('Selecione um provedor de cobrança homologado para emitir boleto.');
      }

      {
        // O proxy (e o Asaas) esperam o id do cliente no provedor (`cus_...`).
        // Aqui ia o CPF/CNPJ do sacado, que o Asaas recusa e o banco não
        // consegue relacionar — a emissão nunca completava. O vínculo mora em
        // asaas_customers; sem ele não há cobrança a criar.
        const { data: clienteAsaas, error: erroClienteAsaas } = await supabase
          .from('asaas_customers')
          .select('asaas_id')
          .eq('empresa_id', data.empresa_id)
          .in('cpf_cnpj', variacoesDocumento(data.sacado_cpf_cnpj))
          .not('asaas_id', 'is', null)
          .limit(1)
          .maybeSingle();
        if (erroClienteAsaas) throw erroClienteAsaas;
        if (!clienteAsaas?.asaas_id) {
          throw new Error(
            'Sacado não cadastrado no Asaas. Cadastre o cliente na tela do Asaas antes de emitir o boleto.'
          );
        }

        const { data: asaasResult, error: asaasError } = await supabase.functions.invoke(
          'asaas-proxy',
          {
            body: {
              action: 'criar_cobranca',
              data: {
                empresa_id: data.empresa_id,
                asaas_customer_id: clienteAsaas.asaas_id,
                valor: data.valor,
                data_vencimento: data.vencimento,
                tipo: 'boleto',
                descricao: data.descricao,
                conta_receber_id: data.conta_receber_id || null, // S10: a fn usa em externalReference + insert asaas_payments
              },
            },
          }
        );

        if (asaasError) throw asaasError;

        // VAL-GAP-04: proxy não lança em 400/422 (negócio ASAAS) — sem esta
        // validação o boleto nasceria sem vínculo ASAAS silenciosamente.
        const emissao = validarEmissaoBoletoConfirmada(asaasResult);
        exigirRegistroLocalDaCobranca(asaasResult);

        boletoData = {
          ...boletoData,
          asaas_id: emissao.id,
          external_provider: 'asaas',
          linha_digitavel: emissao.linhaDigitavel,
          codigo_barras: emissao.codigoBarras,
        };
      }

      const { data: newBoleto, error } = await supabase
        .from('boletos')
        .insert(boletoData)
        .select()
        .single();

      if (error) throw error;
      return newBoleto;
    },
    onSuccess: async (data) => {
      // Registrar evento de envio de boleto
      if (data?.conta_receber_id) {
        const evento = await registrarEventoFinanceiro('receber', {
          contaId: data.conta_receber_id,
          tipo: 'envio_boleto',
          mensagem: `Boleto #${data.numero} gerado e enviado para o cliente.`,
          metadata: { boleto_id: data.id, numero: data.numero },
        });
        if (!evento.ok) {
          notify.err('Boleto gerado, mas sem registro na trilha', {
            description: evento.error ?? 'Não foi possível registrar o evento de auditoria.',
          });
        }
      }

      if (data?.conta_pagar_id) {
        const evento = await registrarEventoFinanceiro('pagar', {
          contaId: data.conta_pagar_id,
          tipo: 'envio_boleto',
          mensagem: `Boleto #${data.numero} gerado para pagamento de fornecedor.`,
          metadata: { boleto_id: data.id, numero: data.numero },
        });
        if (!evento.ok) {
          notify.err('Boleto gerado, mas sem registro na trilha', {
            description: evento.error ?? 'Não foi possível registrar o evento de auditoria.',
          });
        }
      }

      invalidarBoletos();
      notify.ok('Boleto gerado', { description: 'O boleto foi criado com sucesso.' });
    },
    onError: (error: Error) => {
      notify.err('Erro ao gerar boleto', { description: error.message });
    },
    onSettled: () => {
      setIsCreating(false);
    },
  });

  // Update boleto status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      bitrix_status,
      eventos_pagamento,
    }: {
      id: string;
      status: Boleto['status'];
      bitrix_status?: string;
      eventos_pagamento?: EventoPagamento[];
    }) => {
      const { data: currentBoleto, error: erroCurrentBoleto } = await supabase
        .from('boletos')
        .select('rastreio_status, eventos_pagamento')
        .eq('id', id)
        .single();
      if (erroCurrentBoleto) throw erroCurrentBoleto;
      const currentRastreio = Array.isArray(currentBoleto?.rastreio_status)
        ? currentBoleto.rastreio_status
        : [];
      const currentEventos = Array.isArray(currentBoleto?.eventos_pagamento)
        ? currentBoleto.eventos_pagamento
        : [];

      const newRastreio = [
        ...currentRastreio,
        {
          status,
          data: new Date().toISOString(),
          detalhe: `Status alterado para ${status}${bitrix_status ? ` (Bitrix: ${bitrix_status})` : ''}`,
        },
      ];

      const updateData: BoletosUpdate = { status, rastreio_status: newRastreio };
      if (bitrix_status) updateData.bitrix_status = bitrix_status;
      if (eventos_pagamento)
        updateData.eventos_pagamento = [...currentEventos, ...eventos_pagamento];

      const { error } = await supabase.from('boletos').update(updateData).eq('id', id);

      if (error) throw error;

      // Registrar no novo histórico de cobranças
      // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
      await supabase.from('historico_cobrancas_boletos').insert({
        boleto_id: id,
        tipo_evento: `status_${status}`,
        descricao: `Status do boleto atualizado para ${status}`,
        metadados: { bitrix_status, progress: newRastreio.length },
      });
    },
    onSuccess: () => {
      invalidarBoletos();
      notify.ok('Status atualizado', {
        description: 'O status e rastreio do boleto foram atualizados.',
      });
    },
    onError: (error: Error) => {
      notify.err('Erro ao atualizar status', { description: error.message });
    },
  });

  // Registro Operacional (substitui o aviso ao Bitrix24): grava o fato do boleto
  // e o Zapp Web V2 entrega o recado ao time. O nome `syncBitrixBoleto` é o
  // contrato consumido por Boletos.tsx e pelo painel de preview.
  const syncBitrixBoleto = useMutation({
    mutationFn: async (id: string) => {
      const { data: boleto, error: fetchError } = await supabase
        .from('boletos')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError) throw fetchError;
      if (!boleto?.empresa_id) throw new Error('Boleto sem empresa vinculada');

      const statusBoleto = String(boleto.status ?? 'pendente');
      const statusFato =
        statusBoleto === 'pago'
          ? 'concluido'
          : statusBoleto === 'cancelado'
            ? 'cancelado'
            : statusBoleto === 'enviado'
              ? 'em_andamento'
              : 'aberto';

      const { data: result, error: invokeError } = await supabase.functions.invoke(
        'registro-operacional',
        {
          body: {
            tipo: 'boleto.enviado',
            empresaId: boleto.empresa_id,
            titulo: `Boleto ${boleto.numero ?? ''} — ${boleto.sacado_nome ?? 'sacado'}`,
            resumo: `Vencimento: ${boleto.vencimento ?? '—'} · Valor: R$ ${Number(boleto.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            status: statusFato,
            origemTabela: 'boletos',
            origemId: boleto.id,
            valor: Number(boleto.valor),
            dados: {
              boletoId: boleto.id,
              numero: boleto.numero,
              vencimento: boleto.vencimento,
              linha_digitavel: boleto.linha_digitavel,
              link: boleto.url_pdf ?? null,
              statusBoleto,
            },
          },
        }
      );

      if (invokeError) throw invokeError;
      if (!(result as { success?: boolean } | null)?.success)
        throw new Error('Falha ao registrar o boleto');
      return result as {
        success?: boolean;
        registroId?: string;
        recado?: 'enviado' | 'desligado' | 'erro' | null;
      };
    },
    onSuccess: (data) => {
      invalidarBoletos();
      if (data?.recado === 'enviado') {
        notify.ok('Boleto registrado e avisado ao time pelo WhatsApp (Zapp Web V2)');
        return;
      }
      if (data?.recado === 'desligado') {
        notify.ok('Boleto registrado no Registro Operacional', {
          description: 'Zapp Web V2 sem canal configurado: o time não recebeu o aviso.',
        });
        return;
      }
      if (data?.recado === 'erro') {
        notify.ok('Boleto registrado no Registro Operacional', {
          description: 'Falha ao avisar o time pelo Zapp Web V2.',
        });
        return;
      }
      notify.ok('Boleto registrado no Registro Operacional');
    },
    onError: (error: Error) => {
      notify.err('Erro ao registrar o boleto', { description: error.message });
    },
  });

  // Cancel boleto mutation
  const cancelBoletoMutation = useMutation({
    mutationFn: async (id: string) => {
      // Boleto emitido no Asaas continua pagável no banco se só o status local
      // mudar: cancela primeiro na origem e só então marca como cancelado.
      const { data: boleto, error: erroBusca } = await supabase
        .from('boletos')
        .select('asaas_id')
        .eq('id', id)
        .single();
      if (erroBusca) throw erroBusca;
      if (boleto?.asaas_id) {
        await invokeAsaas('cancelar_cobranca', { asaas_id: boleto.asaas_id });
      }

      const { error } = await supabase.from('boletos').update({ status: 'cancelado' }).eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      invalidarBoletos();
      notify.ok('Boleto cancelado', { description: 'O boleto foi cancelado com sucesso.' });
    },
    onError: (error: Error) => {
      notify.err('Erro ao cancelar boleto', { description: error.message });
    },
  });

  // Calculate stats
  const stats = {
    totalGerado: boletos?.reduce((acc, b) => acc + Number(b.valor), 0) || 0,
    totalPago:
      boletos?.filter((b) => b.status === 'pago').reduce((acc, b) => acc + Number(b.valor), 0) || 0,
    totalVencido:
      boletos?.filter((b) => b.status === 'vencido').reduce((acc, b) => acc + Number(b.valor), 0) ||
      0,
    totalPendente:
      boletos
        ?.filter((b) => ['pendente', 'enviado'].includes(b.status))
        .reduce((acc, b) => acc + Number(b.valor), 0) || 0,
    countGerado: boletos?.filter((b) => b.status === 'pendente').length || 0,
    countEnviado: boletos?.filter((b) => b.status === 'enviado').length || 0,
    countPago: boletos?.filter((b) => b.status === 'pago').length || 0,
    countVencido: boletos?.filter((b) => b.status === 'vencido').length || 0,
  };

  return {
    boletos,
    isLoading,
    error,
    isCreating,
    stats,
    empresas,
    contasBancarias,
    createBoleto: createBoletoMutation.mutate,
    updateStatus: updateStatusMutation.mutate,
    cancelBoleto: cancelBoletoMutation.mutate,
    syncBitrixBoleto: syncBitrixBoleto.mutate,
    isSyncingBitrix: syncBitrixBoleto.isPending,
    refetch,
  };
}
