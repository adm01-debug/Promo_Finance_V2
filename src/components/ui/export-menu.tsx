import { Download, FileSpreadsheet, FileText, ShieldAlert } from 'lucide-react';
import { Button } from './button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { exportToCSV, exportToPDF, ExportColumn } from '@/lib/export-utils';
import { useAuth } from '@/hooks/useAuth';
import { registrarEventoExportacao } from '@/lib/seguranca/registrar-evento-exportacao';

interface ExportMenuEmpresa {
  nome_fantasia?: string | null;
  razao_social?: string | null;
  cnpj?: string | null;
}

interface ExportMenuKpis {
  totalReceber?: number;
  totalVencido?: number;
  totalRecebidoMes?: number;
  taxaInadimplencia?: number;
}

interface ExportMenuProps<T extends object> {
  data: T[];
  columns: ExportColumn<T>[];
  filename: string;
  title: string;
  empresa?: ExportMenuEmpresa;
  kpis?: ExportMenuKpis;
  /**
   * Identificador do recurso na trilha de auditoria (`audit_logs.table_name`).
   * Sem ele a exportação não é registrada — informe sempre que exportar dado
   * de cadastro ou financeiro.
   */
  recurso?: string;
}

/**
 * FIN-03/FIN-04/FIN-06: exportar dado de cadastro é operação sensível. O menu
 * só aparece para administrador ou financeiro e cada exportação vai para a
 * trilha de auditoria (`audit_logs`, action `EXPORT`).
 */
export function ExportMenu<T extends object>({
  data,
  columns,
  filename,
  title,
  empresa,
  kpis,
  recurso,
}: ExportMenuProps<T>) {
  const { isAdmin, isFinanceiro, currentEmpresaId } = useAuth();
  const podeExportar = isAdmin || isFinanceiro;

  if (!podeExportar) return null;

  const registrar = (formato: 'csv' | 'pdf') => {
    if (!recurso) return;
    void registrarEventoExportacao({
      recurso,
      formato,
      registros: data.length,
      empresaId: currentEmpresaId,
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Download className="h-4 w-4" />
          Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
          <ShieldAlert className="h-3.5 w-3.5" />
          A exportação fica registrada na trilha de auditoria
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2 cursor-pointer"
          onClick={() => {
            exportToCSV(data, columns, filename);
            registrar('csv');
          }}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Exportar Excel (CSV)
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2 cursor-pointer"
          onClick={() => {
            exportToPDF(data, columns, title, {
              empresa: empresa as
                | { nome_fantasia?: string; razao_social?: string; cnpj?: string }
                | undefined,
              kpis,
            });
            registrar('pdf');
          }}
        >
          <FileText className="h-4 w-4" />
          Exportar PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
