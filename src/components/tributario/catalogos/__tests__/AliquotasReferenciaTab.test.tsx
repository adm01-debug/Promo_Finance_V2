/**
 * A aba mostra a alíquota oficial da RFB ao lado do valor que o motor aplica,
 * porque até aqui o catálogo alimentado pela edge não era lido por nenhuma
 * calculadora.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { resumo } = vi.hoisted(() => ({
  resumo: {
    ano: 2026,
    cbs: 0.113 as number | null,
    ibsUf: 0.0005 as number | null,
    ibsMun: 0.0005 as number | null,
    total: 0.114 as number | null,
    municipios: 28,
    fonte: 'RFB' as string | null,
    carregadoEm: '2026-12-14T08:20:06Z' as string | null,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

vi.mock('@/hooks/useAliquotasReferencia', () => ({
  useResumoAliquotaReferencia: () => resumo,
}));

import { AliquotasReferenciaTab } from '../AliquotasReferenciaTab';

describe('AliquotasReferenciaTab', () => {
  beforeEach(() => {
    Object.assign(resumo, {
      cbs: 0.113,
      ibsUf: 0.0005,
      ibsMun: 0.0005,
      total: 0.114,
      municipios: 28,
      fonte: 'RFB',
      carregadoEm: '2026-12-14T08:20:06Z',
      isLoading: false,
      isError: false,
    });
  });

  it('compara referência e motor linha a linha', () => {
    render(<AliquotasReferenciaTab />);

    expect(screen.getByText('Alíquotas de referência — IBS e CBS')).toBeInTheDocument();
    expect(screen.getByText('Referência RFB')).toBeInTheDocument();
    expect(screen.getByText('Motor tributário')).toBeInTheDocument();
    // CBS: referência 11,3% e motor 0,9% (ano-teste) → divergente.
    expect(screen.getByText('11,3%')).toBeInTheDocument();
    expect(screen.getByText('0,9%')).toBeInTheDocument();
    expect(screen.getAllByText('Divergente').length).toBeGreaterThan(0);
    expect(screen.getByText(/Fonte: RFB/)).toBeInTheDocument();
    expect(screen.getByText(/28 município\(s\)/)).toBeInTheDocument();
  });

  it('avisa quando o catálogo não devolveu nenhuma alíquota do ano', () => {
    Object.assign(resumo, {
      cbs: null,
      ibsUf: null,
      ibsMun: null,
      total: null,
      municipios: 0,
      fonte: null,
      carregadoEm: null,
    });

    render(<AliquotasReferenciaTab />);

    expect(
      screen.getByText('Nenhuma alíquota de referência carregada para este ano.')
    ).toBeInTheDocument();
    expect(screen.getAllByText('Sem referência').length).toBe(4);
  });

  it('mostra erro de leitura sem esconder o cronograma do motor', () => {
    Object.assign(resumo, {
      fonte: null,
      carregadoEm: null,
      cbs: null,
      ibsUf: null,
      ibsMun: null,
      total: null,
      municipios: 0,
      isError: true,
    });

    render(<AliquotasReferenciaTab />);

    expect(
      screen.getByText(/Não foi possível ler o catálogo de alíquotas de referência/)
    ).toBeInTheDocument();
    expect(screen.getByText('0,9%')).toBeInTheDocument();
    expect(screen.getAllByText('Não lida').length).toBe(4);
    expect(screen.queryByText('Sem referência')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma alíquota de referência/)).not.toBeInTheDocument();

    screen.getByRole('button', { name: 'Tentar de novo' }).click();
    expect(resumo.refetch).toHaveBeenCalledTimes(1);
  });
});
