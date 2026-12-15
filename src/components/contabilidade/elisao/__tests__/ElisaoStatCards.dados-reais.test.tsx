import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ElisaoStatCards } from '../ElisaoStatCards';

describe('ElisaoStatCards — dados reais', () => {
  it('não afirma gap de eficiência quando não há simulação salva', () => {
    render(<ElisaoStatCards economiaTotal={0} regimeAtual={null} gapPercentual={null} />);

    expect(screen.queryByText('8.4%')).toBeNull();
    expect(
      screen.getByText('Sem simulação salva para comparar carga atual e otimizada')
    ).toBeTruthy();
    expect(screen.getByText('Não informado')).toBeTruthy();
  });

  it('mostra o gap calculado e o regime da simulação mais recente', () => {
    render(
      <ElisaoStatCards economiaTotal={20000} regimeAtual="Lucro Presumido" gapPercentual={3.25} />
    );

    expect(screen.getByText('3,3%')).toBeTruthy();
    expect(screen.getByText('Lucro Presumido')).toBeTruthy();
    expect(screen.getByText('PIS/COFINS Cumulativo')).toBeTruthy();
  });
});
