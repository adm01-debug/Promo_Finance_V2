/**
 * `lib/tributario/natureza-operacao` existia com teste e nenhum consumidor: a
 * tela de NF-e gravava CFOP 5102 fixo em todo item, inclusive em venda
 * interestadual (que e 6102). Estes testes fixam o contrato novo: o CFOP e a
 * natureza saem das UFs do emitente e do destinatario, e sem as duas UFs nada
 * e chutado.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NovaNFeForm } from '../NovaNFeForm';

// jsdom não implementa as APIs de ponteiro que o Radix Select usa para abrir o menu.
Object.assign(Element.prototype, {
  hasPointerCapture: () => false,
  releasePointerCapture: () => {},
  scrollIntoView: () => {},
});

vi.mock('@/hooks/useFinancialData', () => ({
  useEmpresas: () => ({
    data: [
      { id: 'e1', razao_social: 'Promo Brindes', estado: 'SP', regime_tributario: 'Lucro Real' },
    ],
  }),
}));

vi.mock('@/hooks/useProdutoCclasstribPadrao', () => ({
  useProdutoCclasstribPadrao: () => ({ padroes: [], porCodigo: () => null }),
}));

vi.mock('@/hooks/useCatalogoCclasstrib', () => ({
  useCatalogoCclasstrib: () => ({
    opcoes: [],
    codigos: new Set<string>(),
    carregando: false,
    indisponivel: false,
  }),
}));

const montar = () => render(<NovaNFeForm onClose={vi.fn()} onSuccess={vi.fn()} />);

const escolher = async (rotulo: string, opcao: string) => {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('combobox', { name: rotulo }));
  await user.click(screen.getByRole('option', { name: opcao }));
};

describe('NovaNFeForm resolvendo CFOP pelas UFs', () => {
  it('venda interestadual usa CFOP 6102', async () => {
    montar();
    await escolher('Empresa Emitente', 'Promo Brindes');
    await escolher('UF do Destinatário', 'RJ');
    expect(screen.getByText(/CFOP 6102/)).toBeTruthy();
  });

  it('venda dentro do estado usa CFOP 5102', async () => {
    montar();
    await escolher('Empresa Emitente', 'Promo Brindes');
    await escolher('UF do Destinatário', 'SP');
    expect(screen.getByText(/CFOP 5102/)).toBeTruthy();
  });

  it('sem as duas UFs nao resolve CFOP nenhum', () => {
    montar();
    expect(screen.getByText(/Escolha a empresa emitente e a UF do destinatario/)).toBeTruthy();
  });
});
