import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Activity, RefreshCw, Trash2, Download, FileText } from 'lucide-react';
import { TelemetryCharts } from '@/components/admin/telemetry/TelemetryCharts';
import { TelemetriaTable } from './admin-telemetria/TelemetriaTable';
import { TelemetriaStatsCards } from '@/components/admin/telemetry/TelemetriaStatsCards';
import { TelemetriaFilters } from '@/components/admin/telemetry/TelemetriaFilters';
import { TelemetriaTopOffenders } from '@/components/admin/telemetry/TelemetriaTopOffenders';
import { PerformanceMetrics } from '@/components/admin/telemetry/PerformanceMetrics';
import { FunilTarefasPanel } from '@/components/admin/telemetry/FunilTarefasPanel';
import { PerformanceAlertsPanel } from '@/components/admin/telemetry/PerformanceAlertsPanel';
import { SlowQueryAlertsPanel } from '@/components/admin/telemetry/SlowQueryAlertsPanel';
import { BaselineQueriesPanel } from '@/components/admin/telemetry/BaselineQueriesPanel';
import { RpcMetricsPanel } from '@/components/admin/telemetry/RpcMetricsPanel';
import { IndicesExcecoesPanel } from '@/components/admin/telemetry/IndicesExcecoesPanel';
import { PerformanceAlertsWeeklyTrend } from '@/components/admin/telemetry/PerformanceAlertsWeeklyTrend';
import { IntegrityAlertsPanel } from '@/components/admin/telemetry/IntegrityAlertsPanel';
import { RetentionHistoryPanel } from '@/components/admin/telemetry/RetentionHistoryPanel';
import { RetentionPoliciesPanel } from '@/components/admin/telemetry/RetentionPoliciesPanel';
import { AcessosSuspeitosPanel } from '@/components/admin/telemetry/AcessosSuspeitosPanel';
import { ValidacoesIpGeoPanel } from '@/components/admin/telemetry/ValidacoesIpGeoPanel';
import { CatalogosTributariosHealthPanel } from '@/components/admin/telemetry/CatalogosTributariosHealthPanel';
import { CatalogosTributariosHistoryPanel } from '@/components/admin/telemetry/CatalogosTributariosHistoryPanel';
import { CoberturaFiscalUFPanel } from '@/components/admin/telemetry/CoberturaFiscalUFPanel';
import { CronJobLogsPanel } from '@/components/admin/telemetry/CronJobLogsPanel';
import { RuntimeErrorsPanel } from '@/components/admin/telemetry/RuntimeErrorsPanel';
import { RegrasAlertaPanel } from '@/components/admin/telemetry/RegrasAlertaPanel';

import { toast } from 'sonner';
import { useConfirm } from '@/hooks/useConfirm';
import { format } from 'date-fns';

interface TelemetryRow {
  id: string;
  operation: string;
  table_name: string | null;
  rpc_name: string | null;
  duration_ms: number;
  record_count: number | null;
  query_limit: number | null;
  query_offset: number | null;
  count_mode: string | null;
  severity: string;
  error_message: string | null;
  user_id: string | null;
  created_at: string;
}

type SeverityFilter = 'all' | 'slow' | 'very_slow' | 'error';
type TimeFilter = '1h' | '6h' | '24h' | '7d' | 'custom';

export default function AdminTelemetriaPage() {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('24h');
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>(undefined);
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>(undefined);
  const { confirmar, confirmDialog } = useConfirm();

  const getTimeThreshold = (): { from: string; to: string } => {
    const now = new Date();
    const to = now.toISOString();

    if (timeFilter === 'custom' && customDateFrom) {
      const fromDate = new Date(customDateFrom);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = customDateTo ? new Date(customDateTo) : new Date();
      toDate.setHours(23, 59, 59, 999);
      return { from: fromDate.toISOString(), to: toDate.toISOString() };
    }

    switch (timeFilter) {
      case '1h':
        return { from: new Date(now.getTime() - 60 * 60 * 1000).toISOString(), to };
      case '6h':
        return { from: new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString(), to };
      case '24h':
        return { from: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(), to };
      case '7d':
        return { from: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(), to };
      default:
        return { from: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(), to };
    }
  };

  const {
    data: rows = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<TelemetryRow[]>({
    queryKey: [
      'query-telemetry',
      severityFilter,
      timeFilter,
      customDateFrom?.toISOString(),
      customDateTo?.toISOString(),
    ],
    queryFn: async () => {
      const { from, to } = getTimeThreshold();
      let query = supabase
        .from('query_telemetry')
        .select('*')
        .gte('created_at', from)
        .lte('created_at', to)
        .order('created_at', { ascending: false })
        .limit(500);

      if (severityFilter !== 'all') {
        query = query.eq('severity', severityFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data as unknown as TelemetryRow[]) || [];
    },
    refetchInterval: 30000,
    staleTime: 10000,
  });

  const handleCleanup = async () => {
    const threshold = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await supabase.from('query_telemetry').delete().lt('created_at', threshold);
    if (error) {
      toast.error('Erro ao limpar dados antigos');
    } else {
      toast.success('Dados com mais de 7 dias removidos');
      refetch();
    }
  };

  // ── Export CSV ──
  const handleExportCSV = () => {
    if (rows.length === 0) {
      toast.error('Nenhum dado para exportar');
      return;
    }

    const headers = [
      'Data/Hora',
      'Operação',
      'Tabela/RPC',
      'Duração (ms)',
      'Severidade',
      'Registros',
      'Limit',
      'Offset',
      'Count Mode',
      'Erro',
    ];

    const csvRows = rows.map((r) => [
      new Date(r.created_at).toLocaleString('pt-BR'),
      r.operation,
      r.rpc_name || r.table_name || '-',
      r.duration_ms,
      r.severity,
      r.record_count ?? '-',
      r.query_limit ?? '-',
      r.query_offset ?? '-',
      r.count_mode ?? '-',
      `"${(r.error_message || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(';'), ...csvRows.map((row) => row.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `telemetria_${format(new Date(), 'yyyy-MM-dd')}_${timeFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} registros exportados para CSV`);
  };

  // ── Export PDF ──
  const handleExportPDF = async () => {
    if (rows.length === 0) {
      toast.error('Nenhum dado para exportar');
      return;
    }

    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');

      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const now = new Date();

      const periodLabels: Record<string, string> = {
        '1h': 'Última hora',
        '6h': 'Últimas 6h',
        '24h': 'Últimas 24h',
        '7d': 'Últimos 7 dias',
        custom: 'Período personalizado',
      };

      doc.setFontSize(16);
      doc.text('Telemetria de Queries — Banco Externo', 14, 15);
      doc.setFontSize(9);
      doc.text(
        `Exportado em ${now.toLocaleString('pt-BR')} · Período: ${periodLabels[timeFilter] || timeFilter} · ${rows.length} registros`,
        14,
        22
      );

      const headers = [
        'Data/Hora',
        'Operação',
        'Tabela/RPC',
        'Duração',
        'Severidade',
        'Records',
        'Limit',
        'Offset',
        'Count',
        'Erro',
      ];
      const body = rows.map((r) => [
        new Date(r.created_at).toLocaleString('pt-BR'),
        r.operation,
        r.rpc_name || r.table_name || '-',
        formatDuration(r.duration_ms),
        r.severity === 'very_slow'
          ? 'Muito Lenta'
          : r.severity === 'slow'
            ? 'Lenta'
            : r.severity === 'error'
              ? 'Erro'
              : r.severity,
        r.record_count?.toString() ?? '-',
        r.query_limit?.toString() ?? '-',
        r.query_offset?.toString() ?? '-',
        r.count_mode ?? '-',
        (r.error_message || '-').substring(0, 60),
      ]);

      autoTable(doc, {
        head: [headers],
        body,
        startY: 28,
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [41, 37, 36], textColor: 255 },
        alternateRowStyles: { fillColor: [245, 245, 244] },
      });

      doc.save(`telemetria_${format(now, 'yyyy-MM-dd')}_${timeFilter}.pdf`);
      toast.success('PDF exportado com sucesso');
    } catch (e) {
      toast.error('Erro ao gerar PDF');
      console.error(e);
    }
  };

  const verySlow = rows.filter((r) => r.severity === 'very_slow').length;
  const slow = rows.filter((r) => r.severity === 'slow').length;
  const errors = rows.filter((r) => r.severity === 'error').length;
  const avgDuration =
    rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.duration_ms, 0) / rows.length) : 0;

  const tableStats = new Map<string, { count: number; totalMs: number; maxMs: number }>();
  for (const r of rows) {
    const key = r.rpc_name || r.table_name || 'unknown';
    const prev = tableStats.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
    tableStats.set(key, {
      count: prev.count + 1,
      totalMs: prev.totalMs + r.duration_ms,
      maxMs: Math.max(prev.maxMs, r.duration_ms),
    });
  }
  const topOffenders = [...tableStats.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 8);

  const formatDuration = (ms: number) => {
    if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
    return `${ms}ms`;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Activity className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Telemetria de Queries</h1>
            <p className="text-sm text-muted-foreground">
              Monitoramento de performance do banco externo
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            disabled={rows.length === 0}
          >
            <Download className="h-3.5 w-3.5 mr-1.5" />
            CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            disabled={rows.length === 0}
          >
            <FileText className="h-3.5 w-3.5 mr-1.5" />
            PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              confirmar(
                {
                  title: 'Apagar a telemetria com mais de 7 dias?',
                  description:
                    'Os registros antigos de consultas somem da base e dos gráficos. Esta ação não pode ser desfeita.',
                  confirmText: 'Apagar',
                },
                handleCleanup
              )
            }
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Limpar +7d
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isRefetching ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <TelemetriaStatsCards
        verySlow={verySlow}
        slow={slow}
        errors={errors}
        avgDuration={avgDuration}
        formatDuration={formatDuration}
      />

      {/* Performance Metrics */}
      <PerformanceMetrics />

      {/* Funil das tarefas-núcleo (N-157) */}
      <FunilTarefasPanel />

      {/* Alertas de Regressão */}
      <PerformanceAlertsPanel />

      {/* Consultas lentas do banco (public.slow_query_alerts) */}
      <SlowQueryAlertsPanel />

      {/* Baseline do pg_stat_statements: captura e comparação com o estado atual */}
      <BaselineQueriesPanel />

      {/* Métricas das RPCs de observabilidade (public.rpc_observability_metrics) */}
      <RpcMetricsPanel />

      {/* Índices não utilizados (gate #34) e exceções (public.indices_uso_excecoes) */}
      <IndicesExcecoesPanel />

      {/* Invariantes de Integridade de Dados */}
      <IntegrityAlertsPanel />

      {/* Auditoria de acessos entre empresas (public.get_acessos_suspeitos) */}
      <AcessosSuspeitosPanel />

      {/* Validacoes de IP/pais do login (public.auth_logs) */}
      <ValidacoesIpGeoPanel />

      {/* Saude dos catalogos tributarios (public.get_catalogos_tributarios_health) */}
      <CatalogosTributariosHealthPanel />

      {/* Historico diario da saude dos catalogos */}
      <CatalogosTributariosHistoryPanel />

      {/* Cobertura fiscal por UF e ultima carga de seeds */}
      <CoberturaFiscalUFPanel />

      {/* Governança de retenção: políticas vigentes por tabela */}
      <RetentionPoliciesPanel />

      {/* Histórico da retenção diária */}
      <RetentionHistoryPanel />

      {/* Execuções dos jobs agendados (public.cron_job_logs) */}
      <CronJobLogsPanel />

      {/* Erros de runtime agrupados por fingerprint (public.runtime_error_logs) */}
      <RuntimeErrorsPanel />

      {/* Regras de alertas por empresa e histórico de envios (public.alert_configurations / alerts_sent) */}
      <RegrasAlertaPanel />

      {/* Tendência Semanal */}
      <PerformanceAlertsWeeklyTrend />

      {/* Top Offenders */}
      <TelemetriaTopOffenders topOffenders={topOffenders} formatDuration={formatDuration} />

      {/* Charts */}
      <TelemetryCharts rows={rows} timeFilter={timeFilter} />

      {/* Filters */}
      <TelemetriaFilters
        severityFilter={severityFilter}
        timeFilter={timeFilter}
        customDateFrom={customDateFrom}
        customDateTo={customDateTo}
        rowCount={rows.length}
        onSeverityChange={setSeverityFilter}
        onTimeChange={setTimeFilter}
        onCustomDateFromChange={setCustomDateFrom}
        onCustomDateToChange={setCustomDateTo}
      />

      <TelemetriaTable rows={rows} isLoading={isLoading} />
      {confirmDialog}
    </div>
  );
}
