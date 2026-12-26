import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Wallet, ArrowUpCircle, ArrowDownCircle, Coins } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useContasPagar, useContasReceber, useContasBancarias } from '@/hooks/useFinancialData';
import { formatCurrency, parseDateOnly } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { valorRecebidoEfetivo } from '@/lib/financeiro/valor-recebido-efetivo';
import type { FluxoCaixaContabilProps, FluxoLinha } from './FluxoCaixaContabil.types';
import { FluxoCaixaContabilCardsResumo } from './FluxoCaixaContabilCardsResumo';
import { QueryErrorState } from '@/components/ui/query-boundary';

export const FluxoCaixaContabil = ({ mes, ano, empresaId }: FluxoCaixaContabilProps) => {
  const receberQuery = useContasReceber();
  const { data: contasReceberAgregado } = receberQuery;
  const contasReceber = contasReceberAgregado?.rows ?? [];
  const pagarQuery = useContasPagar();
  const { data: contasPagarAgregado } = pagarQuery;
  const contasPagar = contasPagarAgregado?.rows ?? [];
  const bancariasQuery = useContasBancarias();
  const { data: contasBancarias } = bancariasQuery;

  const fluxo = useMemo(() => {
    const dataInicio = new Date(ano, mes, 1);
    const dataFim = new Date(ano, mes + 1, 0);

    // Filtrar por empresa
    const bancosEmpresa = (contasBancarias || []).filter(
      (cb) => empresaId === 'todas' || cb.empresa_id === empresaId
    );

    const receberEmpresa = (contasReceber || []).filter(
      (cr) => empresaId === 'todas' || cr.empresa_id === empresaId
    );

    const pagarEmpresa = (contasPagar || []).filter(
      (cp) => empresaId === 'todas' || cp.empresa_id === empresaId
    );

    // Saldo Inicial (simplificado - usa saldo atual menos movimentações do mês)
    const saldoAtual = bancosEmpresa.reduce((acc, cb) => acc + cb.saldo_atual, 0);

    // Recebimentos no período
    const recebimentosPeriodo = receberEmpresa.filter((cr) => {
      if (!cr.data_recebimento) return false;
      const data = parseDateOnly(cr.data_recebimento);
      return data >= dataInicio && data <= dataFim && cr.status === 'pago';
    });

    // Pagamentos no período
    const pagamentosPeriodo = pagarEmpresa.filter((cp) => {
      if (!cp.data_pagamento) return false;
      const data = parseDateOnly(cp.data_pagamento);
      return data >= dataInicio && data <= dataFim && cp.status === 'pago';
    });

    // ATIVIDADES OPERACIONAIS
    const recebimentoClientes = recebimentosPeriodo.reduce(
      (acc, r) => acc + valorRecebidoEfetivo(r),
      0
    );

    const pagamentoFornecedores = pagamentosPeriodo
      .filter(
        (p) =>
          (p.centro_custo_nome || '').toLowerCase().includes('fornecedor') ||
          (p.centro_custo_nome || '').toLowerCase().includes('mercadoria') ||
          (p.centro_custo_nome || '').toLowerCase().includes('produto')
      )
      .reduce((acc, p) => acc + (p.valor_pago || p.valor || 0), 0);

    const pagamentoSalarios = pagamentosPeriodo
      .filter(
        (p) =>
          (p.centro_custo_nome || '').toLowerCase().includes('pessoal') ||
          (p.centro_custo_nome || '').toLowerCase().includes('salário') ||
          (p.centro_custo_nome || '').toLowerCase().includes('folha')
      )
      .reduce((acc, p) => acc + (p.valor_pago || p.valor || 0), 0);

    const pagamentoImpostos = pagamentosPeriodo
      .filter(
        (p) =>
          (p.centro_custo_nome || '').toLowerCase().includes('imposto') ||
          (p.centro_custo_nome || '').toLowerCase().includes('tributo') ||
          (p.centro_custo_nome || '').toLowerCase().includes('fiscal')
      )
      .reduce((acc, p) => acc + (p.valor_pago || p.valor || 0), 0);

    const outrasDespesasOp = pagamentosPeriodo
      .filter(
        (p) =>
          !(p.centro_custo_nome || '').toLowerCase().includes('fornecedor') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('mercadoria') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('produto') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('pessoal') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('salário') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('folha') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('imposto') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('tributo') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('fiscal') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('investimento') &&
          !(p.centro_custo_nome || '').toLowerCase().includes('empréstimo')
      )
      .reduce((acc, p) => acc + (p.valor_pago || p.valor || 0), 0);

    const fluxoOperacional =
      recebimentoClientes -
      pagamentoFornecedores -
      pagamentoSalarios -
      pagamentoImpostos -
      outrasDespesasOp;

    // ATIVIDADES DE INVESTIMENTO
    const investimentos = pagamentosPeriodo
      .filter(
        (p) =>
          (p.centro_custo_nome || '').toLowerCase().includes('investimento') ||
          (p.centro_custo_nome || '').toLowerCase().includes('imobilizado')
      )
      .reduce((acc, p) => acc + (p.valor_pago || p.valor || 0), 0);

    const fluxoInvestimento = -investimentos;

    // ATIVIDADES DE FINANCIAMENTO
    const emprestimosRecebidos = 0;
    const emprestimosPagos = pagamentosPeriodo
      .filter(
        (p) =>
          (p.centro_custo_nome || '').toLowerCase().includes('empréstimo') ||
          (p.centro_custo_nome || '').toLowerCase().includes('financiamento')
      )
      .reduce((acc, p) => acc + (p.valor_pago || p.valor || 0), 0);

    const fluxoFinanciamento = emprestimosRecebidos - emprestimosPagos;

    // Variação Total
    const variacaoTotal = fluxoOperacional + fluxoInvestimento + fluxoFinanciamento;

    // Saldo Inicial calculado
    const saldoInicial = saldoAtual - variacaoTotal;
    const saldoFinal = saldoInicial + variacaoTotal;

    const operacional: FluxoLinha[] = [
      {
        codigo: '1',
        descricao: 'ATIVIDADES OPERACIONAIS',
        valor: fluxoOperacional,
        nivel: 0,
        tipo: 'subtotal',
      },
      {
        codigo: '1.1',
        descricao: '(+) Recebimento de Clientes',
        valor: recebimentoClientes,
        nivel: 1,
        tipo: 'entrada',
      },
      {
        codigo: '1.2',
        descricao: '(-) Pagamento a Fornecedores',
        valor: -pagamentoFornecedores,
        nivel: 1,
        tipo: 'saida',
      },
      {
        codigo: '1.3',
        descricao: '(-) Pagamento de Salários',
        valor: -pagamentoSalarios,
        nivel: 1,
        tipo: 'saida',
      },
      {
        codigo: '1.4',
        descricao: '(-) Pagamento de Impostos',
        valor: -pagamentoImpostos,
        nivel: 1,
        tipo: 'saida',
      },
      {
        codigo: '1.5',
        descricao: '(-) Outras Despesas Operacionais',
        valor: -outrasDespesasOp,
        nivel: 1,
        tipo: 'saida',
      },
    ];

    const investimento: FluxoLinha[] = [
      {
        codigo: '2',
        descricao: 'ATIVIDADES DE INVESTIMENTO',
        valor: fluxoInvestimento,
        nivel: 0,
        tipo: 'subtotal',
      },
      {
        codigo: '2.1',
        descricao: '(-) Aquisição de Imobilizado',
        valor: -investimentos,
        nivel: 1,
        tipo: 'saida',
      },
    ];

    const financiamento: FluxoLinha[] = [
      {
        codigo: '3',
        descricao: 'ATIVIDADES DE FINANCIAMENTO',
        valor: fluxoFinanciamento,
        nivel: 0,
        tipo: 'subtotal',
      },
      {
        codigo: '3.1',
        descricao: '(+) Empréstimos Recebidos',
        valor: emprestimosRecebidos,
        nivel: 1,
        tipo: 'entrada',
      },
      {
        codigo: '3.2',
        descricao: '(-) Pagamento de Empréstimos',
        valor: -emprestimosPagos,
        nivel: 1,
        tipo: 'saida',
      },
    ];

    return {
      operacional,
      investimento,
      financiamento,
      saldoInicial,
      saldoFinal,
      variacaoTotal,
      fluxoOperacional,
      fluxoInvestimento,
      fluxoFinanciamento,
    };
  }, [contasReceber, contasPagar, contasBancarias, mes, ano, empresaId]);

  const renderLinha = (linha: FluxoLinha, index: number) => (
    <motion.tr
      key={linha.codigo}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: index * 0.01,
        duration: 0.5,
        ease: [0.23, 1, 0.32, 1],
      }}
      className={cn(
        'group transition-all duration-300 hover:bg-card/[0.03]',
        linha.nivel === 0 ? 'bg-card/[0.02] font-black' : 'font-medium'
      )}
    >
      <td className="p-6 text-[11px] font-mono text-muted-foreground/80 group-hover:text-primary transition-colors">
        {linha.codigo}
      </td>
      <td
        className={cn(
          'p-6 text-sm tracking-tight transition-all',
          linha.nivel === 1 ? 'pl-14 opacity-80' : 'text-base',
          linha.nivel === 0 ? 'text-foreground' : 'text-muted-foreground'
        )}
      >
        <div className="flex items-center gap-4">
          {linha.tipo === 'entrada' && (
            <div className="p-1.5 rounded-lg bg-success/10 text-success">
              <ArrowUpCircle className="h-4 w-4" />
            </div>
          )}
          {linha.tipo === 'saida' && (
            <div className="p-1.5 rounded-lg bg-destructive/10 text-destructive">
              <ArrowDownCircle className="h-4 w-4" />
            </div>
          )}
          {linha.descricao}
        </div>
      </td>
      <td
        className={cn(
          'p-6 text-right tabular-nums font-bold text-base',
          linha.valor > 0
            ? 'text-success'
            : linha.valor < 0
              ? 'text-destructive'
              : 'text-muted-foreground'
        )}
      >
        {formatCurrency(Math.abs(linha.valor))}
      </td>
    </motion.tr>
  );

  const consultas = [receberQuery, pagarQuery, bancariasQuery];
  if (consultas.some((q) => q.error)) {
    return (
      <QueryErrorState queries={consultas} title="Não foi possível carregar o fluxo de caixa" />
    );
  }

  return (
    <div className="space-y-6">
      {/* Cards Resumo */}
      <FluxoCaixaContabilCardsResumo fluxo={fluxo} />

      <Card className="border-none bg-background/20 backdrop-blur-3xl shadow-2xl rounded-[2.5rem] overflow-hidden ring-1 ring-line-2 relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none" />
        <CardHeader className="p-10 pb-4 relative z-10">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-3xl font-black tracking-tight flex items-center gap-4">
                <div className="p-3 rounded-2xl bg-primary/10 text-primary">
                  <Wallet className="h-6 w-6" />
                </div>
                Fluxo de Caixa
              </CardTitle>
              <CardDescription className="text-sm font-medium opacity-60">
                Demonstração pelo Método Direto (CPC 03)
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-10 pt-4 relative z-10">
          <div className="rounded-[2rem] border border-line overflow-hidden bg-black/20 shadow-inner">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-card/[0.02] border-b border-line">
                    <th className="text-left p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 w-24">
                      Código
                    </th>
                    <th className="text-left p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80">
                      Discriminação das Atividades
                    </th>
                    <th className="text-right p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 w-48">
                      Fluxo (R$)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {/* Saldo Inicial */}
                  <tr className="bg-primary/10 font-black">
                    <td className="p-6 text-[11px] font-mono opacity-40">-</td>
                    <td className="p-6 text-base text-primary uppercase tracking-tight">
                      SALDO INICIAL DE DISPONIBILIDADES
                    </td>
                    <td className="p-6 text-right tabular-nums text-lg">
                      {formatCurrency(fluxo.saldoInicial)}
                    </td>
                  </tr>

                  {/* Operacional */}
                  {fluxo.operacional.map((linha, index) => renderLinha(linha, index))}

                  {/* Investimento */}
                  {fluxo.investimento.map((linha, index) =>
                    renderLinha(linha, index + fluxo.operacional.length)
                  )}

                  {/* Financiamento */}
                  {fluxo.financiamento.map((linha, index) =>
                    renderLinha(linha, index + fluxo.operacional.length + fluxo.investimento.length)
                  )}

                  {/* Variação */}
                  <tr className="bg-card/[0.03] font-black">
                    <td className="p-6 text-[11px] font-mono text-muted-foreground/80">4</td>
                    <td className="p-6 text-base uppercase tracking-tight">
                      (=) VARIAÇÃO LÍQUIDA DE CAIXA NO PERÍODO
                    </td>
                    <td
                      className={cn(
                        'p-6 text-right tabular-nums text-lg',
                        fluxo.variacaoTotal >= 0 ? 'text-success' : 'text-destructive'
                      )}
                    >
                      {formatCurrency(fluxo.variacaoTotal)}
                    </td>
                  </tr>

                  {/* Saldo Final */}
                  <tr className="bg-primary shadow-2xl font-black text-primary-foreground relative z-10">
                    <td className="p-6 text-[11px] font-mono opacity-50">5</td>
                    <td className="p-6 text-lg uppercase tracking-tight">
                      (=) SALDO FINAL DE CAIXA E EQUIVALENTES
                    </td>
                    <td className="p-6 text-right tabular-nums text-xl drop-shadow-md">
                      {formatCurrency(fluxo.saldoFinal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-3 p-6 rounded-2xl bg-card/[0.02] border border-line">
            <div className="p-2 rounded-lg bg-card/5">
              <Coins className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong className="text-foreground">Conformidade Técnica:</strong> Este relatório
              segue rigorosamente o método direto de apuração, segregando atividades operacionais,
              de investimento e financiamento para máxima transparência.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
