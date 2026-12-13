import type { CreditoTributario } from '@/hooks/useCreditosTributarios';
import type { ExportColumn } from '@/lib/export-utils';
import { formatCurrency } from '@/lib/formatters';
import { format, parseISO } from 'date-fns';

export const COLUNAS_EXPORT: ExportColumn<CreditoTributario>[] = [
  { key: 'tipo_tributo', header: 'Tipo' },
  {
    key: 'documento_numero',
    header: 'Documento',
    formatter: (_valor, c) =>
      [c.documento_tipo?.toUpperCase(), c.documento_numero].filter(Boolean).join(' ') || '-',
  },
  { key: 'fornecedor_nome', header: 'Fornecedor' },
  {
    key: 'data_origem',
    header: 'Data',
    formatter: (valor) => (valor ? format(parseISO(String(valor)), 'dd/MM/yyyy') : '-'),
  },
  {
    key: 'valor_credito',
    header: 'Valor Total',
    formatter: (valor) => formatCurrency(Number(valor) || 0),
  },
  {
    key: 'valor_utilizado',
    header: 'Utilizado',
    formatter: (valor) => formatCurrency(Number(valor) || 0),
  },
  { key: 'status', header: 'Status' },
];
