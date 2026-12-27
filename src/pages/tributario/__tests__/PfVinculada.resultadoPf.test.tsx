/**
 * Etapa 158 — o breakdown do ResultadoPf mostra os MESMOS totais que a tabela
 * mensal da página calcula, pela regra de lib/tributario/pf-vinculada.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/components/reforma-tributaria/AnimatedCounter', () => ({
  AnimatedCounter: () => null,
}));

import PfVinculada from '../PfVinculada';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const preencher = (rotulo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
const textoLimpo = () => (document.body.textContent ?? '').replace(/\u00a0/g, ' ');

describe('PfVinculada exibe ResultadoPf (etapa 158)', () => {
  it('R$ 100 mil/mês com IRRF em branco retém 10% sobre o total do mês', () => {
    render(<PfVinculada />);
    MESES.forEach((mes) => preencher(`Dividendos de ${mes}`, '100000'));

    expect(screen.getByText('Carga tributária anual do sócio')).toBeInTheDocument();
    expect(textoLimpo()).toContain('R$ 120.000,00');
    expect(textoLimpo()).not.toContain('R$ 30.000,00');
    expect(screen.getByText(/Sócio administrador sem pró-labore/i)).toBeInTheDocument();
  });

  it('pró-labore atual informado entra na carga e nos alertas, sem IR até R$ 5.000', () => {
    render(<PfVinculada />);
    preencher('Pró-labore mensal atual (R$)', '5000');

    expect(screen.queryByText(/Sócio administrador sem pró-labore/i)).not.toBeInTheDocument();
    // Só INSS: 11% de R$ 5.000 × 12.
    expect(textoLimpo()).toContain('R$ 6.600,00');
    expect(textoLimpo()).not.toContain('R$ 23.100,00');
  });

  it('IRRF informado em só um mês fecha com o total', () => {
    render(<PfVinculada />);
    preencher('Dividendos de Jan', '100000');
    preencher('IRRF de Jan', '10000');
    preencher('Dividendos de Fev', '100000');

    expect(textoLimpo()).toContain('R$ 20.000,00');
    expect(textoLimpo()).not.toContain('R$ 12.500,00');
  });

  it.each([
    ['10000', '30000'],
    ['5000', '100000'],
  ])('com pró-labore de %s e dividendos de %s, mostra o piso e não zera', (pl, dividendos) => {
    render(<PfVinculada />);
    preencher('Pró-labore mensal atual (R$)', pl);
    MESES.forEach((mes) => preencher(`Dividendos de ${mes}`, dividendos));

    expect(textoLimpo()).toContain('um pró-labore de R$ 1.621,00/mês');
    expect(textoLimpo()).toContain('Piso da recomendação: R$ 1.621,00/mês');
    // Proposto vazio não é tratado como zero.
    expect(textoLimpo()).toContain('Sem cenário B para comparar');
    expect(textoLimpo()).not.toContain('é mais vantajoso');

    preencher('Pró-labore mensal proposto (R$)', '0');
    expect(textoLimpo()).toContain('é mais vantajoso');
    preencher('Pró-labore mensal proposto (R$)', '');
    expect(textoLimpo()).toContain('Sem cenário B para comparar');
  });

  it('mostra o IRRF retido e o valor a restituir', () => {
    render(<PfVinculada />);
    preencher('Dividendos de Jan', '100000');

    expect(textoLimpo()).toContain('IRRF 10% retido sobre dividendos');
    expect(textoLimpo()).toContain('IRRF a restituir na DAA');
    expect(textoLimpo()).toContain('-R$ 10.000,00');
  });

  it('IRRF digitado não cria diferença entre cenários com o mesmo pró-labore', () => {
    render(<PfVinculada />);
    preencher('Pró-labore mensal atual (R$)', '10000');
    MESES.forEach((mes) => preencher(`Dividendos de ${mes}`, '60000'));
    preencher('IRRF de Jan', '3000');
    preencher('Pró-labore mensal proposto (R$)', '10000');

    expect(textoLimpo()).toContain('Os dois cenários têm a mesma carga');
    expect(screen.getByText('Economia anual').parentElement).toHaveTextContent('R$ 0,00');
  });

  it('o cartão do ponto ótimo mostra o alerta de pró-labore baixo do valor recomendado', () => {
    render(<PfVinculada />);
    preencher('Pró-labore mensal atual (R$)', '10000');
    MESES.forEach((mes) => preencher(`Dividendos de ${mes}`, '30000'));

    // Com o pró-labore atual de R$ 10 mil o alerta só pode vir do cartão.
    expect(screen.getByText('Ponto ótimo de pró-labore').closest('.border-l-4')).toHaveTextContent(
      /Pró-labore muito baixo/
    );
  });
});
