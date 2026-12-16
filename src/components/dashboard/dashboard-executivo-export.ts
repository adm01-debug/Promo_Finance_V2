/**
 * Exportação do card "Relatórios & Conciliação" do dashboard executivo.
 *
 * Os botões existiam sem `onClick` desde a criação do card. O resumo exportado
 * usa os mesmos KPIs já calculados por `useDashboardMetrics`, no mesmo escopo de
 * empresa do filtro — nada é recalculado aqui.
 */
import type { ExportColumn } from '@/lib/export-utils';
import { exportToCSV, exportToPDF } from '@/lib/export-utils';
import { formatCurrency } from '@/lib/formatters';

export interface KpiDashboard {
  indicador: string;
  valor: number;
  formato: 'moeda' | 'numero';
}

export interface MetricsParaExportacao {
  saldoTotal?: number;
  receitasMes?: number;
  despesasMes?: number;
  totalReceber?: number;
  totalPagar?: number;
  totalVencidasReceber?: number;
  totalVencidasPagar?: number;
  inadimplencia?: number;
  totalDivergencias?: number;
}

export interface BloqueiosParaExportacao {
  count?: number;
  totalValue?: number;
}

const numero = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function kpisDoDashboard(
  metrics: MetricsParaExportacao,
  bloqueios?: BloqueiosParaExportacao
): KpiDashboard[] {
  return [
    { indicador: 'Saldo total em contas', valor: numero(metrics.saldoTotal), formato: 'moeda' },
    { indicador: 'Receitas do mês', valor: numero(metrics.receitasMes), formato: 'moeda' },
    { indicador: 'Despesas do mês', valor: numero(metrics.despesasMes), formato: 'moeda' },
    { indicador: 'Total a receber', valor: numero(metrics.totalReceber), formato: 'moeda' },
    { indicador: 'Total a pagar', valor: numero(metrics.totalPagar), formato: 'moeda' },
    {
      indicador: 'Recebimentos vencidos',
      valor: numero(metrics.totalVencidasReceber),
      formato: 'moeda',
    },
    {
      indicador: 'Pagamentos vencidos',
      valor: numero(metrics.totalVencidasPagar),
      formato: 'moeda',
    },
    { indicador: 'Inadimplência', valor: numero(metrics.inadimplencia), formato: 'moeda' },
    {
      indicador: 'Divergências de conciliação',
      valor: numero(metrics.totalDivergencias),
      formato: 'numero',
    },
    {
      indicador: 'Bloqueios por duplicidade (qtd)',
      valor: numero(bloqueios?.count),
      formato: 'numero',
    },
    {
      indicador: 'Valor bloqueado por duplicidade',
      valor: numero(bloqueios?.totalValue),
      formato: 'moeda',
    },
  ];
}

export const COLUNAS_KPI_DASHBOARD: ExportColumn<KpiDashboard>[] = [
  { key: 'indicador', header: 'Indicador' },
  {
    key: 'valor',
    header: 'Valor',
    formatter: (_v, row) =>
      row.formato === 'moeda'
        ? formatCurrency(numero(row.valor))
        : numero(row.valor).toLocaleString('pt-BR'),
  },
];

export type FormatoResumoDashboard = 'pdf' | 'csv';

export function exportarResumoDashboard(
  metrics: MetricsParaExportacao,
  bloqueios: BloqueiosParaExportacao | undefined,
  formato: FormatoResumoDashboard
): KpiDashboard[] {
  const kpis = kpisDoDashboard(metrics, bloqueios);
  const titulo = 'Resumo Executivo Financeiro';
  if (formato === 'pdf') {
    void exportToPDF(kpis, COLUNAS_KPI_DASHBOARD, titulo);
  } else {
    void exportToCSV(kpis, COLUNAS_KPI_DASHBOARD, titulo);
  }
  return kpis;
}
