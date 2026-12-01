import { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  CheckCircle2,
  Brain,
  List,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatCurrency, formatDate, todayISOLocal } from '@/lib/formatters';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { ConciliacaoFilterState } from '@/components/conciliacao/ConciliacaoFilters';

import { carregarJsPDF } from '@/lib/jspdf-lazy';

interface TransacaoExport {
  id: string;
  descricao: string;
  data: Date | string;
  valor: number;
  tipo: string;
  status: string;
  compensacao_valor?: number;
  compensacao_motivo?: string;
  compensacao_classificacao?: string;
  compensacao_regra?: string;
  compensacao_evidencia_url?: string;
}

interface ConciliacaoExportProps {
  transacoes: TransacaoExport[];
  stats: {
    total: number;
    conciliadas: number;
    pendentes: number;
    percentual: number;
    valorConciliado: number;
    valorPendente: number;
  };
  filters?: ConciliacaoFilterState;
}

type ExportScope = 'todas' | 'conciliadas' | 'feedback_ia';
type ExportFormat = 'csv' | 'pdf';

interface FeedbackRow {
  descricao: string;
  data: string;
  valor: number;
  tipo: string;
  status: string;
  acao_ia: string;
  motivo_rejeicao: string | null;
}

const SCOPE_LABEL: Record<ExportScope, string> = {
  todas: 'Todas as transações',
  conciliadas: 'Apenas conciliadas',
  feedback_ia: 'Com feedback de IA',
};

export function ConciliacaoExport({ transacoes, stats, filters }: ConciliacaoExportProps) {
  const [isExporting, setIsExporting] = useState(false);

  async function carregarFeedbackIA(): Promise<FeedbackRow[]> {
    const { data, error } = await supabase
      .from('feedback_conciliacao_ia')
      .select('acao, motivo_rejeicao, created_at, transacao_bancaria_id')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (error) throw error;
    const rows = data ?? [];
    if (rows.length === 0) return [];

    const txIds = Array.from(
      new Set(rows.map((r) => r.transacao_bancaria_id).filter(Boolean) as string[])
    );
    if (txIds.length === 0) return [];

    const { data: txs, error: erroTxs } = await supabase
      .from('transacoes_bancarias')
      .select(
        'id,descricao,valor,data,tipo,conciliada,compensacao_valor,compensacao_motivo,compensacao_classificacao,compensacao_regra'
      )
      .in('id', txIds);
    if (erroTxs) throw erroTxs;
    const txMap = new Map((txs ?? []).map((t) => [t.id, t]));

    const seen = new Set<string>();
    const result: FeedbackRow[] = [];
    for (const fb of rows) {
      if (!fb.transacao_bancaria_id || seen.has(fb.transacao_bancaria_id)) continue;
      seen.add(fb.transacao_bancaria_id);
      const tx = txMap.get(fb.transacao_bancaria_id);
      if (!tx) continue;
      result.push({
        descricao: tx.descricao ?? '',
        data: tx.data ?? '',
        valor: Number(tx.valor ?? 0),
        tipo: tx.tipo ?? '',
        status: tx.conciliada ? 'conciliada' : 'pendente',
        acao_ia: fb.acao ?? '',
        motivo_rejeicao: fb.motivo_rejeicao ?? null,
      });
    }
    return result;
  }

  const buildBaseRows = (scope: ExportScope): TransacaoExport[] => {
    if (scope === 'conciliadas') return transacoes.filter((t) => t.status === 'conciliada');
    return transacoes;
  };

  const buildStats = (rows: Array<TransacaoExport | FeedbackRow>) => {
    const total = rows.length;
    const conciliadas = rows.filter((r) => r.status === 'conciliada').length;
    const pendentes = total - conciliadas;
    const valorConciliado = rows
      .filter((r) => r.status === 'conciliada')
      .reduce((s, r) => s + Number(r.valor || 0), 0);
    const valorPendente = rows
      .filter((r) => r.status !== 'conciliada')
      .reduce((s, r) => s + Number(r.valor || 0), 0);
    return {
      total,
      conciliadas,
      pendentes,
      percentual: total > 0 ? (conciliadas / total) * 100 : 0,
      valorConciliado,
      valorPendente,
    };
  };

  const exportar = async (scope: ExportScope, fmt: ExportFormat) => {
    setIsExporting(true);
    try {
      let rows: Array<TransacaoExport | FeedbackRow>;
      let scopeStats: typeof stats;
      const isFeedback = scope === 'feedback_ia';

      if (isFeedback) {
        const fb = await carregarFeedbackIA();
        rows = fb;
        scopeStats = buildStats(fb);
        if (fb.length === 0) {
          toast.info('Nenhuma transação com feedback de IA encontrada');
          return;
        }
      } else {
        const base = buildBaseRows(scope);
        rows = base;
        scopeStats = scope === 'todas' ? stats : buildStats(base);
        if (base.length === 0) {
          toast.info('Nenhuma transação para exportar neste escopo');
          return;
        }
      }

      const scopeLabel = SCOPE_LABEL[scope];
      const filenameSuffix =
        scope === 'todas' ? 'todas' : scope === 'conciliadas' ? 'conciliadas' : 'feedback-ia';

      if (fmt === 'csv') {
        const headers = isFeedback
          ? ['Descrição', 'Data', 'Valor', 'Tipo', 'Status', 'Ação IA', 'Motivo Rejeição']
          : [
              'Descrição',
              'Data',
              'Valor',
              'Tipo',
              'Status',
              'Ajuste (R$)',
              'Classificação',
              'Regra Aplicada',
            ];

        const dataRows = rows.map((r) => {
          const base = [
            r.descricao,
            formatDate(r.data),
            String(r.valor).replace('.', ','),
            r.tipo === 'credito' ? 'Crédito' : 'Débito',
            r.status === 'conciliada' ? 'Conciliada' : 'Pendente',
          ];

          if (isFeedback) {
            const fb = r as FeedbackRow;
            base.push(fb.acao_ia === 'aprovado' ? 'Aprovado' : 'Rejeitado');
            base.push(fb.motivo_rejeicao || '');
          } else {
            const tx = r as TransacaoExport;
            base.push(String(tx.compensacao_valor || 0).replace('.', ','));
            base.push(tx.compensacao_classificacao || '');
            base.push(tx.compensacao_regra || '');
          }
          return base;
        });

        const summaryRows = [
          ['Métrica', 'Valor'],
          ['Escopo', scopeLabel],
          ['Total de Transações', String(scopeStats.total)],
          ['Conciliadas', String(scopeStats.conciliadas)],
          ['Pendentes', String(scopeStats.pendentes)],
          ['% Conciliado', `${scopeStats.percentual.toFixed(1)}%`],
          ['Valor Conciliado', formatCurrency(scopeStats.valorConciliado)],
          ['Valor Pendente', formatCurrency(scopeStats.valorPendente)],
        ];

        const csvSections = [
          'Resumo',
          ...summaryRows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
          '',
          'Transações',
          headers.map((h) => `"${h}"`).join(','),
          ...dataRows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
        ];

        const csvContent = `\uFEFF${csvSections.join('\n')}`;
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `conciliacao_${filenameSuffix}_${todayISOLocal()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success(`CSV exportado — ${scopeLabel}`);
      } else {
        const { jsPDF, autoTable } = await carregarJsPDF();
        const doc = new jsPDF();
        doc.setFontSize(18);
        doc.text('Relatório de Conciliação Bancária', 14, 20);
        doc.setFontSize(10);
        doc.text(`Escopo: ${scopeLabel}`, 14, 28);
        doc.text(`Gerado em: ${formatDate(new Date())}`, 14, 34);

        if (filters && Object.values(filters).some((v) => v && v !== 'todos')) {
          const filterDesc = Object.entries(filters)
            .filter(([_, v]) => v && v !== 'todos')
            .map(([k, v]) => `${k}: ${v}`)
            .join(' | ');
          doc.setFontSize(8);
          doc.text(`Filtros: ${filterDesc}`, 14, 40);
        }

        doc.setFontSize(12);
        doc.text('Resumo', 14, 46);
        autoTable(doc, {
          startY: 50,
          head: [['Métrica', 'Valor']],
          body: [
            ['Total de Transações', String(scopeStats.total)],
            ['Conciliadas', String(scopeStats.conciliadas)],
            ['Pendentes', String(scopeStats.pendentes)],
            ['% Conciliado', `${scopeStats.percentual.toFixed(1)}%`],
            ['Valor Conciliado', formatCurrency(scopeStats.valorConciliado)],
            ['Valor Pendente', formatCurrency(scopeStats.valorPendente)],
          ],
          theme: 'striped',
          headStyles: { fillColor: [59, 130, 246] },
        });

        const finalY =
          (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 100;
        doc.setFontSize(12);
        doc.text('Transações e Compensações', 14, finalY + 12);

        const head = isFeedback
          ? [['Descrição', 'Data', 'Valor', 'Tipo', 'Status', 'Ação IA', 'Motivo']]
          : [['Descrição', 'Data', 'Valor', 'Status', 'Ajuste', 'Regra', 'Evidência']];

        const body = rows.slice(0, 150).map((r) => {
          if (isFeedback) {
            const fb = r as FeedbackRow;
            return [
              fb.descricao.slice(0, 35),
              formatDate(fb.data),
              formatCurrency(fb.valor),
              fb.tipo === 'credito' ? 'Crédito' : 'Débito',
              fb.status === 'conciliada' ? 'Conciliada' : 'Pendente',
              fb.acao_ia === 'aprovado' ? 'Aprovado' : 'Rejeitado',
              (fb.motivo_rejeicao || '').slice(0, 40),
            ];
          } else {
            const tx = r as TransacaoExport;
            return [
              tx.descricao.slice(0, 35),
              formatDate(tx.data),
              formatCurrency(tx.valor),
              tx.status === 'conciliada' ? 'Conciliada' : 'Pendente',
              tx.compensacao_valor ? formatCurrency(tx.compensacao_valor) : '-',
              (tx.compensacao_regra || '').slice(0, 25),
              tx.compensacao_evidencia_url ? 'Link disponível' : '-',
            ];
          }
        });

        autoTable(doc, {
          startY: finalY + 16,
          head,
          body,
          theme: 'striped',
          headStyles: { fillColor: [59, 130, 246] },
          styles: { fontSize: 7, cellPadding: 2 },
          columnStyles: {
            6: { textColor: [59, 130, 246] }, // Blue for evidence link column
          },
          didDrawCell: (data) => {
            if (!isFeedback && data.column.index === 6 && data.cell.text[0] === 'Link disponível') {
              const tx = rows[data.row.index] as TransacaoExport;
              if (tx.compensacao_evidencia_url) {
                // jspdf doesn't support clickable links in tables directly without extra effort
                // but we can add a text link manually if needed, however standard export is usually enough
              }
            }
          },
        });

        doc.save(`conciliacao_${filenameSuffix}_${todayISOLocal()}.pdf`);
        toast.success(`PDF exportado — ${scopeLabel}`);
      }
    } catch (e) {
      console.error(e);
      toast.error('Erro ao exportar relatório');
    } finally {
      setIsExporting(false);
    }
  };

  const renderScopeItems = (fmt: ExportFormat) => (
    <>
      <DropdownMenuItem onClick={() => exportar('todas', fmt)} className="gap-2">
        <List className="h-4 w-4 text-muted-foreground" />
        Todas as transações
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => exportar('conciliadas', fmt)} className="gap-2">
        <CheckCircle2 className="h-4 w-4 text-success" />
        Apenas conciliadas
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => exportar('feedback_ia', fmt)} className="gap-2">
        <Brain className="h-4 w-4 text-primary" />
        Com feedback de IA
      </DropdownMenuItem>
    </>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2" disabled={isExporting}>
          {isExporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs">Formato e escopo</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2">
            <FileSpreadsheet className="h-4 w-4 text-success" />
            Planilha (.csv)
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>{renderScopeItems('csv')}</DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2">
            <FileText className="h-4 w-4 text-destructive" />
            PDF (.pdf)
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>{renderScopeItems('pdf')}</DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
