/**
 * Testes — CalculadoraTributos (alíquotas ICMS/ISS/PIS/COFINS)
 *
 * Achado 9 do ADR-003: o motor presumia as alíquotas antigas em silêncio porque
 * a tela não oferecia os campos. O resultado passou a avisar quais foram
 * presumidas; estes testes cobrem a outra ponta — o formulário informa de fato
 * as alíquotas e o aviso desaparece.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/hooks/useReformaTributaria', () => ({
  default: () => ({
    anoReferencia: 2026,
    // O import real só resolve depois do mock; a chamada fica adiada.
    calcularTributos: (dados: Parameters<typeof realCalcular>[0]) => realCalcular(dados),
    regimesEspeciais: [],
    impostosSeletivos: [],
    faseAtual: 'transicao',
  }),
}));

import { calcularTributosReforma as realCalcular } from '@/lib/reforma-tributaria/calcular-tributos';
import { CalculadoraTributos } from '../CalculadoraTributos';

const AVISO = /não informada/i;

describe('CalculadoraTributos — alíquotas antigas', () => {
  it('avisa quando o formulário não informa alíquota alguma', () => {
    render(<CalculadoraTributos />);
    // O aviso aparece no topo do resultado e também no detalhamento do cálculo.
    expect(screen.getAllByText(AVISO).length).toBeGreaterThan(0);
  });

  it('informar as quatro alíquotas remove o aviso do resultado', async () => {
    const user = userEvent.setup();
    render(<CalculadoraTributos />);

    await user.type(screen.getByLabelText('ICMS (%)'), '18');
    await user.type(screen.getByLabelText('ISS (%)'), '5');
    await user.type(screen.getByLabelText('PIS (%)'), '1.65');
    await user.type(screen.getByLabelText('COFINS (%)'), '7.6');

    expect(screen.queryAllByText(AVISO)).toHaveLength(0);
  });
});
