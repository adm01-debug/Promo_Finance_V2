import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const situacao = vi.hoisted(() => ({ data: null as unknown }));
vi.mock('@/hooks/useSituacaoAprovacaoConta', () => ({
  useSituacaoAprovacaoConta: () => ({ data: situacao.data }),
}));

import { QuemAssina } from '../QuemAssina';

const base = {
  exige: true,
  liberada: false,
  cadastro: 'ok',
  valor_na_alcada: 8000,
  limite_analista: 5000,
  eu_pedi: false,
  titular_ausente: null,
  substitutos: null,
  assinaturas: [],
};
const fora = [{ nome: 'Dora', origem: 'ferias', ate: '2026-12-30' }];
const tela = (dados: object, pendente = true) => {
  situacao.data = { ...base, ...dados };
  return render(<QuemAssina contaId="c1" pendente={pendente} />).container;
};

describe('QuemAssina', () => {
  it('com todos em serviço e nenhuma assinatura, não aparece', () => {
    expect(tela({})).toBeEmptyDOMElement();
  });

  it('mostra as contas que somam com esta', () => {
    const conta = { valor: 4900, vencimento: '2027-01-12', pago: false };
    tela({
      valor_na_alcada: 14700,
      somam: [
        { ...conta, descricao: 'Nota 1' },
        { ...conta, descricao: 'Nota 2', pago: true },
      ],
    });
    expect(screen.getByTestId('quem-assina').textContent?.replace(/\u00a0/g, ' ')).toBe(
      'Para a aprovação contam R$ 14.700,00, com outras contas de quem recebe: Nota 1, R$ 4.900,00, vence em 12/01/2027; Nota 2, R$ 4.900,00, já paga.'
    );
  });

  it('com a titular fora, diz quem pode assinar e quem já assinou', () => {
    tela({
      titular_ausente: fora,
      substitutos: [
        { nome: 'Ana', eu: false },
        { nome: 'Beto', eu: true },
      ],
      assinaturas: [{ nome: 'Ana', em: '2026-12-27T13:12:00Z', como: 'substituto', eu: false }],
    });
    expect(screen.getByText('Fora: Dora (férias até 30/12/2026).')).toBeInTheDocument();
    expect(
      screen.getByText('Podem assinar juntos: Ana e Beto. São precisas duas assinaturas.')
    ).toBeInTheDocument();
    expect(screen.getByText(/^Assinou: Ana, em 27\/12\/2026/)).toBeInTheDocument();
  });

  it('avisa quando falta gente para a dupla', () => {
    tela({ titular_ausente: fora, substitutos: [{ nome: 'Ana', eu: false }] });
    expect(screen.getByText(/^Só Ana pode assinar/)).toBeInTheDocument();
  });

  it('avisa quem pediu que não aprova nem paga', () => {
    tela({ eu_pedi: true }, false);
    expect(screen.getByTestId('quem-assina')).toHaveTextContent('outra pessoa aprova e paga');
  });

  it('depois de liberado pela dupla, mostra os dois nomes', () => {
    tela(
      {
        liberada: true,
        assinaturas: [
          { nome: 'Ana', em: '2026-12-27T13:12:00Z', como: 'substituto', eu: false },
          { nome: 'Beto', em: '2026-12-27T14:00:00Z', como: 'substituto', eu: false },
        ],
      },
      false
    );
    expect(screen.getAllByText(/^Assinou:/)).toHaveLength(2);
  });
});
