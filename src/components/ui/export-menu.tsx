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
  /** Nome do recurso na trilha de exportação (default: `title`). */
  recurso?: string;
}

/**
 * FIN-06: a porta de saída é `export-utils` — ela exige papel de exportação e
 * grava a trilha antes de o arquivo ir para o disco. O menu só informa isso.
 */
export function ExportMenu<T extends object>({
  data,
  columns,
  filename,
  title,
  empresa,
  kpis,
  recurso = title,
}: ExportMenuProps<T>) {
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
          <ShieldAlert className="h-3.5 w-3.5" />A exportação fica registrada na trilha de auditoria
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2 cursor-pointer"
          onClick={() => void exportToCSV(data, columns, filename, recurso)}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Exportar Excel (CSV)
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2 cursor-pointer"
          onClick={() =>
            void exportToPDF(data, columns, title, {
              recurso,
              empresa: empresa as
                { nome_fantasia?: string; razao_social?: string; cnpj?: string } | undefined,
              kpis,
            })
          }
        >
          <FileText className="h-4 w-4" />
          Exportar PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
