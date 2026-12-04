/**
 * Etapa 158 — o breakdown do ResultadoPf mostra os MESMOS totais que a tabela
 * mensal da página calcula. Cenário: 12 meses de R$ 50.000 de dividendos, IRRF 0.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/components/reforma-tributaria/AnimatedCounter', () => ({
  AnimatedCounter: () => null,
}));

import PfVinculada from '../PfVinculada';
import { calcularIRPFMAnual } from '@/lib/tributario';
import { formatCurrency } from '@/lib/formatters';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

describe('PfVinculada exibe ResultadoPf (etapa 158)', () => {
  it('totais do breakdown são os mesmos da tabela mensal', () => {
    render(<PfVinculada />);

    // preencher campo a campo é o caminho estável (o dialog uniforme é coberto à parte)
    MESES.forEach((mes) => {
      fireEvent.change(screen.getByLabelText(`Dividendos de ${mes}`), {
        target: { value: '50000' },
      });
    });

    const textoLimpo = () => (document.body.textContent ?? '').replace(/\u00a0/g, ' ');

    const esperado = calcularIRPFMAnual(
      Array.from({ length: 12 }, () => ({ dividendosMensais: 50_000, irrfRetido: 0 }))
    );

    // 1) tabela mensal continua mostrando o total de dividendos
    expect(textoLimpo()).toContain(
      formatCurrency(esperado.totalDividendos).replace(/\u00a0/g, ' ')
    );

    // 2) o breakdown do sócio está na tela (título do ResultadoPf)
    expect(screen.getByText('Carga tributária anual do sócio')).toBeInTheDocument();

    // 3) mesmo total de imposto da tabela
    expect(textoLimpo()).toContain(formatCurrency(esperado.totalLiquido).replace(/\u00a0/g, ' '));

    // 4) alertas por severidade do ResultadoPf (a tabela inline não tinha)
    expect(screen.getByText(/Sócio administrador sem pró-labore/i)).toBeInTheDocument();
  });
});
