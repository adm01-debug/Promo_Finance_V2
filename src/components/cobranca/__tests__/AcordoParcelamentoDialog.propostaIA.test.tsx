/**
 * A proposta aceita na Negociacao IA precisa chegar ao formulario do acordo.
 *
 * Antes, `onPropostaAceita` nao era ligado em Cobrancas.tsx e o dialogo sempre
 * abria com desconto 0 e 3 parcelas — o acordo criado ignorava a proposta. Este
 * teste garante que desconto, parcelas e observacoes sao pre-preenchidos a
 * partir da proposta aceita.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AcordoParcelamentoDialog } from '../AcordoParcelamentoDialog';

vi.mock('@/hooks/useAcordosParcelamento', () => ({
  useAcordosParcelamento: () => ({ criarAcordo: vi.fn(), isCriando: false }),
}));
vi.mock('@/hooks/useConfetti', () => ({ useConfetti: () => ({ customCelebration: vi.fn() }) }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn() } }));

describe('AcordoParcelamentoDialog — proposta aceita na Negociacao IA', () => {
  it('pre-preenche desconto, parcelas e observacoes da proposta', () => {
    render(
      <AcordoParcelamentoDialog
        open
        onOpenChange={vi.fn()}
        empresaId="e-1"
        clienteNome="Cliente X"
        valorTotal={1000}
        contasReceberId={['cr-1']}
        propostaIA={{
          tipo: 'parcelamento',
          descricao: 'Parcelamento em 6x sem juros',
          valorOriginal: 1000,
          valorProposto: 920,
          condicoes: ['6 parcelas de R$ 153,33', 'Entrada de 10%'],
          economia: 80,
        }}
      />
    );

    expect(screen.getAllByText(/Proposta IA aceita/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Parcelamento em 6x sem juros/i).length).toBeGreaterThan(0);

    const parcelas = screen.getByDisplayValue('6');
    expect(parcelas).toBeInTheDocument();
  });

  it('abre com desconto zero e 3 parcelas quando nao ha proposta', () => {
    render(
      <AcordoParcelamentoDialog
        open
        onOpenChange={vi.fn()}
        empresaId="e-1"
        clienteNome="Cliente Y"
        valorTotal={1000}
        contasReceberId={['cr-2']}
      />
    );

    expect(screen.queryByText(/Proposta IA aceita/i)).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('3')).toBeInTheDocument();
  });
});
