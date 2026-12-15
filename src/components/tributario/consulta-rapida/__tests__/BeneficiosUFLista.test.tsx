import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { BeneficiosUFLista } from '../BeneficiosUFLista';

describe('BeneficiosUFLista', () => {
  it('lista cada benefício retornado pela consulta com tipo, percentual, base legal e vigência', () => {
    render(
      <BeneficiosUFLista
        itens={[
          {
            id: 'a',
            codigo: 'SP-CRED-01',
            nome: 'Crédito presumido SP',
            uf: 'SP',
            tipo: 'CREDITO_PRESUMIDO',
            percentual: 0.075,
            base_legal: 'RICMS/SP art. 1',
            vigente_de: '2026-01-01',
            vigente_ate: '2026-12-31',
            descricao: 'Para atacadistas',
            criterios: {},
          },
          {
            id: 'b',
            codigo: 'SP-ISEN',
            nome: 'Isenção SP',
            uf: 'SP',
            tipo: 'ISENCAO',
            percentual: null,
            base_legal: null,
            vigente_de: '2025-01-01',
            vigente_ate: null,
          },
        ]}
      />
    );
    expect(screen.getByText('2 incentivo(s) vigente(s) mapeado(s) para a UF')).toBeInTheDocument();
    expect(screen.getByText('Crédito presumido SP')).toBeInTheDocument();
    expect(screen.getByText('Crédito presumido')).toBeInTheDocument();
    expect(screen.getByText('7,5%')).toBeInTheDocument();
    expect(screen.getByText(/SP-CRED-01 · RICMS\/SP art\. 1/)).toHaveTextContent(
      'vigente desde 01/01/2026 até 31/12/2026'
    );
    expect(screen.getByText('Para atacadistas')).toBeInTheDocument();
    expect(screen.getByText('Isenção SP')).toBeInTheDocument();
    expect(screen.getByText('Isenção')).toBeInTheDocument();
    expect(screen.getByText(/SP-ISEN/)).not.toHaveTextContent('até');
  });

  it('ignora entradas que não são registros', () => {
    render(<BeneficiosUFLista itens={[null, 'x', 3]} />);
    expect(screen.getByText('0 incentivo(s) vigente(s) mapeado(s) para a UF')).toBeInTheDocument();
  });
});
