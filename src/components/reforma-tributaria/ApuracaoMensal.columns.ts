import type { ApuracaoTributaria } from '@/hooks/useApuracoesTributarias';
import type { ExportColumn } from '@/lib/export-utils';
import { formatCurrency } from '@/lib/formatters';
import { meses } from './ApuracaoMensal.helpers';

export const COLUNAS_APURACAO: ExportColumn<ApuracaoTributaria>[] = [
  { key: 'mes', header: 'Competência', formatter: (_v, ap) => `${meses[ap.mes - 1]}/${ap.ano}` },
  { key: 'cbs_a_pagar', header: 'CBS a pagar', formatter: (v) => formatCurrency(Number(v) || 0) },
  { key: 'ibs_a_pagar', header: 'IBS a pagar', formatter: (v) => formatCurrency(Number(v) || 0) },
  { key: 'is_a_pagar', header: 'IS a pagar', formatter: (v) => formatCurrency(Number(v) || 0) },
  {
    key: 'icms_residual',
    header: 'Residual (ICMS+ISS+PIS+COFINS)',
    formatter: (_v, ap) =>
      formatCurrency(
        Number(ap.icms_residual) +
          Number(ap.iss_residual) +
          Number(ap.pis_residual) +
          Number(ap.cofins_residual)
      ),
  },
  { key: 'total_geral', header: 'Total', formatter: (v) => formatCurrency(Number(v) || 0) },
  { key: 'status', header: 'Status' },
];
