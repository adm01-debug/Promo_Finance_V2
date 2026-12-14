import type { AuditoriaLogElisao } from './ElisaoFiscalTab.types';
import type { ExportColumn } from '@/lib/export-utils';
import { formatCurrency } from '@/lib/formatters';

export const ROTULO_STATUS: Record<string, string> = {
  pendente: 'Pendente',
  em_revisao: 'Em revisão',
  aprovado: 'Aprovado',
  rejeitado: 'Rejeitado',
};

export const COLUNAS_LAUDO: ExportColumn<AuditoriaLogElisao>[] = [
  { key: 'nota_fiscal_id', header: 'Nota Fiscal' },
  { key: 'ncm', header: 'NCM' },
  {
    key: 'elisao_regras_creditos',
    header: 'Regra',
    formatter: (_v, log) => log.elisao_regras_creditos?.tipo_credito ?? '-',
  },
  { key: 'metodologia_applied', header: 'Metodologia' },
  {
    key: 'valor_credito_calculado',
    header: 'Valor',
    formatter: (v) => formatCurrency(Number(v) || 0),
  },
  {
    key: 'status_aprovacao',
    header: 'Elegibilidade',
    formatter: (v) => ROTULO_STATUS[String(v)] ?? 'Pendente',
  },
];
