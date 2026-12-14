import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/export-utils', () => ({
  exportToPDF: vi.fn(),
  exportToCSV: vi.fn(),
}));

import { exportToCSV, exportToPDF } from '@/lib/export-utils';
import {
  COLUNAS_KPI_DASHBOARD,
  exportarResumoDashboard,
  kpisDoDashboard,
} from '../dashboard-executivo-export';

describe('dashboard-executivo-export', () => {
  it('monta os KPIs com zero quando o dado nao veio', () => {
    const kpis = kpisDoDashboard({}, undefined);
    expect(kpis.length).toBeGreaterThan(0);
    expect(kpis.every((k) => k.valor === 0)).toBe(true);
  });

  it('soma bloqueios por duplicidade no resumo', () => {
    const kpis = kpisDoDashboard({ saldoTotal: 1000 }, { count: 3, totalValue: 250.5 });
    const bloqueioQtd = kpis.find((k) => k.indicador.includes('Bloqueios por duplicidade'));
    const bloqueioValor = kpis.find((k) => k.indicador.includes('Valor bloqueado'));
    expect(bloqueioQtd?.valor).toBe(3);
    expect(bloqueioValor?.valor).toBe(250.5);
  });

  it('formata moeda e numero na coluna Valor', () => {
    const moeda = COLUNAS_KPI_DASHBOARD[1].formatter;
    expect(moeda?.(1, { indicador: 'x', valor: 1234.5, formato: 'moeda' })).toContain('1.234');
    expect(moeda?.(3, { indicador: 'x', valor: 3, formato: 'numero' })).toBe('3');
  });

  it('encaminha para PDF ou CSV conforme o formato', () => {
    exportarResumoDashboard({ receitasMes: 10 }, undefined, 'pdf');
    expect(exportToPDF).toHaveBeenCalledTimes(1);
    exportarResumoDashboard({ receitasMes: 10 }, undefined, 'csv');
    expect(exportToCSV).toHaveBeenCalledTimes(1);
  });
});
