import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { SeloCnpj } from '../SeloCnpj';

const mocks = vi.hoisted(() => ({
  situacao: { data: null as { situacao: string | null; consultadoEm: string | null } | null },
}));

vi.mock('@/hooks/useCnpjaLookup', () => ({
  useCnpjaLookup: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useSituacaoCadastral', () => ({
  useSituacaoCadastral: () => mocks.situacao,
}));

const CONSULTA = {
  data: {
    cnpj: '12345678000199',
    razaoSocial: 'ACME LTDA',
    situacaoCadastral: 'Ativa',
  },
  cached: false,
} as never;

function renderizar(props: { consulta?: typeof CONSULTA | null }) {
  return render(
    <TooltipProvider>
      <SeloCnpj cnpj="12.345.678/0001-99" consulta={props.consulta ?? null} onResultado={vi.fn()} />
    </TooltipProvider>
  );
}

describe('SeloCnpj (FIS-35)', () => {
  it('mostra a situação conhecida já na abertura, lida do cache, sem consultar o provedor', () => {
    mocks.situacao = { data: { situacao: 'Baixada', consultadoEm: '2026-12-10T12:00:00Z' } };
    renderizar({});
    expect(screen.getByText('Baixada')).toBeTruthy();
    expect(screen.getByText(/n\u00e3o faturar nem emitir nota/)).toBeTruthy();
  });

  it('sem cache e sem consulta manual não inventa situação', () => {
    mocks.situacao = { data: null };
    renderizar({});
    expect(screen.queryByText('Ativa')).toBeNull();
    expect(screen.queryByText('Não consultada')).toBeNull();
    expect(screen.getByText('Buscar CNPJ')).toBeTruthy();
  });

  it('a consulta manual prevalece sobre o cache e libera a reconsulta', () => {
    mocks.situacao = { data: { situacao: 'Baixada', consultadoEm: null } };
    renderizar({ consulta: CONSULTA });
    expect(screen.getByText('Ativa')).toBeTruthy();
    expect(screen.queryByText('Baixada')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('situação regular não mostra o alerta de não faturar', () => {
    mocks.situacao = { data: null };
    renderizar({ consulta: CONSULTA });
    expect(screen.queryByText(/n\u00e3o faturar/)).toBeNull();
  });
});
