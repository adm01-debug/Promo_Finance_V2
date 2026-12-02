import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, startOfMonth, startOfDay, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { env } from '@/config/env';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { parseDateOnly } from '@/lib/formatters';

interface ExpertContextData {
  resumoFinanceiro: string;
  isLoading: boolean;
}

/*
 * Escopo de empresa (E-052): o contexto que vai para a IA somava contas a
 * pagar/receber, saldos e aprovações de TODAS as empresas acessíveis. Agora
 * cada leitura filtra pela empresa ativa e, sem empresa, nenhuma sai (o
 * resumo fica vazio). A base externa de clientes é compartilhada entre as
 * empresas por desenho (ver Edge Function `external-data`).
 */
export function useExpertContext(): ExpertContextData {
  const { currentEmpresaId } = useEmpresaScope();
  const temEmpresa = !!currentEmpresaId;
  const hoje = new Date();
  // parseDateOnly devolve meia-noite local: comparar com `hoje` (com hora) tirava
  // do filtro a conta que vence hoje.
  const inicioHoje = startOfDay(hoje);
  const inicioMes = startOfMonth(hoje);
  const em7Dias = addDays(inicioHoje, 7);
  const em30Dias = addDays(hoje, 30);

  // Fetch all financial data in parallel
  const { data: contasPagar, isLoading: loadingPagar } = useQuery({
    queryKey: ['expert-contas-pagar', currentEmpresaId],
    enabled: temEmpresa,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contas_pagar')
        .select('id, valor, data_vencimento, status, fornecedor_nome, descricao')
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .gte('data_vencimento', format(inicioMes, 'yyyy-MM-dd'))
        .lte('data_vencimento', format(em30Dias, 'yyyy-MM-dd'))
        .order('data_vencimento');
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const { data: contasReceber, isLoading: loadingReceber } = useQuery({
    queryKey: ['expert-contas-receber', currentEmpresaId],
    enabled: temEmpresa,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contas_receber')
        .select('id, valor, data_vencimento, status, cliente_nome, descricao, etapa_cobranca')
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .gte('data_vencimento', format(inicioMes, 'yyyy-MM-dd'))
        .lte('data_vencimento', format(em30Dias, 'yyyy-MM-dd'))
        .order('data_vencimento');
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: contasBancarias, isLoading: loadingBancos } = useQuery({
    queryKey: ['expert-contas-bancarias', currentEmpresaId],
    enabled: temEmpresa,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contas_bancarias')
        .select('banco, saldo_atual, saldo_disponivel')
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .eq('ativo', true);
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: clientes, isLoading: loadingClientes } = useQuery({
    queryKey: ['expert-clientes', currentEmpresaId],
    enabled: temEmpresa,
    queryFn: async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return [];

      const projectId = env.SUPABASE_PROJECT_ID;
      const url = `https://${projectId}.supabase.co/functions/v1/external-data?tabela=clientes&limit=20`;

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: env.SUPABASE_PUBLISHABLE_KEY,
        },
      });

      if (!response.ok) return [];
      const result = (await response.json()) as { data?: Array<Record<string, unknown>> };
      return (result.data || []).map((c) => ({
        razao_social: c.razao_social as string | undefined,
        score: c.score as number | undefined,
        limite_credito: c.limite_credito,
      }));
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: aprovacoesPendentes, isLoading: loadingAprovacoes } = useQuery({
    queryKey: ['expert-aprovacoes', currentEmpresaId],
    enabled: temEmpresa,
    queryFn: async () => {
      // `solicitacoes_aprovacao` não tem empresa_id: o recorte vem da conta a
      // pagar (embed `!inner` + filtro na coluna embutida).
      const { data, error } = await supabase
        .from('solicitacoes_aprovacao')
        .select(
          'id, conta_pagar_id, status, solicitado_em, contas_pagar!inner(valor, descricao, fornecedor_nome, empresa_id)'
        )
        .eq('contas_pagar.empresa_id', exigirEmpresa(currentEmpresaId))
        .eq('status', 'pendente');
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 5,
  });

  const isLoading =
    loadingPagar || loadingReceber || loadingBancos || loadingClientes || loadingAprovacoes;

  // Build context string
  const buildContext = (): string => {
    if (isLoading || !temEmpresa) return '';

    const formatCurrency = (value: number) =>
      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

    // Bank accounts summary
    const saldoTotal = contasBancarias?.reduce((acc, c) => acc + Number(c.saldo_atual), 0) || 0;
    const saldoDisponivel =
      contasBancarias?.reduce((acc, c) => acc + Number(c.saldo_disponivel), 0) || 0;

    // Accounts payable analysis
    const pagarPendente = contasPagar?.filter((c) => c.status === 'pendente') || [];
    const pagarVencido = contasPagar?.filter((c) => c.status === 'vencido') || [];
    const pagarProximos7Dias = pagarPendente.filter(
      (c) =>
        parseDateOnly(c.data_vencimento) <= em7Dias &&
        parseDateOnly(c.data_vencimento) >= inicioHoje
    );
    const totalPagarPendente = pagarPendente.reduce((acc, c) => acc + Number(c.valor), 0);
    const totalPagarVencido = pagarVencido.reduce((acc, c) => acc + Number(c.valor), 0);
    const totalPagarProximos7Dias = pagarProximos7Dias.reduce((acc, c) => acc + Number(c.valor), 0);

    // Accounts receivable analysis
    const receberPendente = contasReceber?.filter((c) => c.status === 'pendente') || [];
    const receberVencido = contasReceber?.filter((c) => c.status === 'vencido') || [];
    const receberProximos7Dias = receberPendente.filter(
      (c) =>
        parseDateOnly(c.data_vencimento) <= em7Dias &&
        parseDateOnly(c.data_vencimento) >= inicioHoje
    );
    const totalReceberPendente = receberPendente.reduce((acc, c) => acc + Number(c.valor), 0);
    const totalReceberVencido = receberVencido.reduce((acc, c) => acc + Number(c.valor), 0);
    const totalReceberProximos7Dias = receberProximos7Dias.reduce(
      (acc, c) => acc + Number(c.valor),
      0
    );

    // Assimetria deliberada, pedida no review da PR #396:
    //  - pagarEmAberto inclui 'vencido': a divida a pagar vencida continua
    //    devida, e mais urgente. Entra em saidas, no divisor da liquidez e na
    //    cobertura de caixa.
    //  - receberEmAberto tambem inclui 'vencido', MAS so e usado na taxa de
    //    inadimplencia, que precisa da carteira inteira no denominador.
    //    NAO entra em "Entradas Previstas" nem no numerador da liquidez: um
    //    recebivel vencido nao tem nova data de recebimento, logo nao e
    //    previsao de entrada. Tratar como entrada mascararia deficit e daria
    //    sinal oposto ao de ProactiveSuggestions.tsx:78-82, que projeta com
    //    'pendente' apenas.
    const pagarEmAberto = totalPagarPendente + totalPagarVencido;
    const receberEmAberto = totalReceberPendente + totalReceberVencido;

    // Collection stages analysis
    const cobrancaEtapas =
      contasReceber?.reduce(
        (acc, c) => {
          if (c.etapa_cobranca) {
            acc[c.etapa_cobranca] = (acc[c.etapa_cobranca] || 0) + 1;
          }
          return acc;
        },
        {} as Record<string, number>
      ) || {};

    // Low score clients
    const clientesBaixoScore = clientes?.filter((c) => (c.score || 100) < 70) || [];

    // Build detailed context
    let context = `
📊 **DADOS FINANCEIROS ATUALIZADOS (${format(hoje, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })})**

## SALDOS BANCÁRIOS
- Saldo Total: ${formatCurrency(saldoTotal)}
- Saldo Disponível: ${formatCurrency(saldoDisponivel)}
- Contas Ativas: ${contasBancarias?.length || 0}
${contasBancarias?.map((c) => `  • ${c.banco}: ${formatCurrency(Number(c.saldo_atual))}`).join('\n') || ''}

## CONTAS A PAGAR
- Total Pendente: ${formatCurrency(totalPagarPendente)} (${pagarPendente.length} títulos)
- Vencidos: ${formatCurrency(totalPagarVencido)} (${pagarVencido.length} títulos)
- Próximos 7 dias: ${formatCurrency(totalPagarProximos7Dias)} (${pagarProximos7Dias.length} títulos)
`;

    if (pagarProximos7Dias.length > 0) {
      context += `\n**Vencimentos Próximos (7 dias):**\n`;
      pagarProximos7Dias.slice(0, 5).forEach((c) => {
        context += `  • ${format(parseDateOnly(c.data_vencimento), 'dd/MM')}: ${c.fornecedor_nome} - ${c.descricao} (${formatCurrency(Number(c.valor))})\n`;
      });
      if (pagarProximos7Dias.length > 5) {
        context += `  • ... e mais ${pagarProximos7Dias.length - 5} títulos\n`;
      }
    }

    context += `
## CONTAS A RECEBER
- Total Pendente: ${formatCurrency(totalReceberPendente)} (${receberPendente.length} títulos)
- Vencidos (Inadimplentes): ${formatCurrency(totalReceberVencido)} (${receberVencido.length} títulos)
- Previsão Próximos 7 dias: ${formatCurrency(totalReceberProximos7Dias)} (${receberProximos7Dias.length} títulos)
`;

    if (receberVencido.length > 0) {
      context += `\n**Títulos Vencidos (Inadimplência):**\n`;
      receberVencido.slice(0, 5).forEach((c) => {
        context += `  • ${c.cliente_nome}: ${formatCurrency(Number(c.valor))} - vencido em ${format(parseDateOnly(c.data_vencimento), 'dd/MM/yyyy')}\n`;
      });
      if (receberVencido.length > 5) {
        context += `  • ... e mais ${receberVencido.length - 5} títulos vencidos\n`;
      }
    }

    if (Object.keys(cobrancaEtapas).length > 0) {
      context += `\n**Régua de Cobrança:**\n`;
      Object.entries(cobrancaEtapas).forEach(([etapa, qtd]) => {
        context += `  • ${etapa}: ${qtd} títulos\n`;
      });
    }

    context += `
## FLUXO DE CAIXA PROJETADO (30 dias)
- Saldo Atual: ${formatCurrency(saldoTotal)}
- Entradas Previstas: ${formatCurrency(totalReceberPendente)}
- Saídas Previstas: ${formatCurrency(pagarEmAberto)}
- Saldo Projetado: ${formatCurrency(saldoTotal + totalReceberPendente - pagarEmAberto)}
`;

    if (aprovacoesPendentes && aprovacoesPendentes.length > 0) {
      context += `\n## APROVAÇÕES PENDENTES\n`;
      context += `- ${aprovacoesPendentes.length} pagamentos aguardando aprovação\n`;
    }

    if (clientesBaixoScore.length > 0) {
      context += `\n## CLIENTES COM RISCO (Score < 70)\n`;
      clientesBaixoScore.slice(0, 5).forEach((c) => {
        context += `  • ${c.razao_social}: Score ${c.score}\n`;
      });
    }

    // Add key indicators
    // Os indicadores abaixo usavam os totais 'pendente', que significavam "em
    // aberto" enquanto nada no sistema gravava 'vencido'. Com a rotina
    // marcar_contas_vencidas() gravando, "em aberto" passa a ser
    // pendente + vencido: a divida continua devida depois de vencer.
    // Sem isto, uma carteira 100% vencida reportava inadimplencia 0% e
    // liquidez 'N/A' no contexto que o EXPERT le.
    const taxaInadimplencia =
      receberEmAberto > 0 ? ((totalReceberVencido / receberEmAberto) * 100).toFixed(1) : '0';

    const liquidez =
      pagarEmAberto > 0
        ? ((saldoDisponivel + totalReceberPendente) / pagarEmAberto).toFixed(2)
        : 'N/A';

    context += `
## INDICADORES CHAVE
- Taxa de Inadimplência: ${taxaInadimplencia}%
- Índice de Liquidez: ${liquidez}
- Cobertura de Caixa: ${pagarEmAberto > 0 ? Math.round((saldoDisponivel / pagarEmAberto) * 100) : 100}%
`;

    return context;
  };

  return {
    resumoFinanceiro: buildContext(),
    isLoading,
  };
}
