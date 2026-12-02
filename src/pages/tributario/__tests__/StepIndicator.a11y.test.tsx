/**
 * N-128 - indicadores de passo são lista ordenada com o passo atual em
 * aria-current="step" e o texto "Passo X de N — rótulo".
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';

vi.mock('@/components/reforma-tributaria/AnimatedCounter', () => ({
  AnimatedCounter: () => null,
}));

import { StepIndicator } from '../OnboardingTributario.parts';
import { StepPills as StepPillsEcd } from '@/components/contabilidade/SpedEcdWizardBits';
import { StepPills as StepPillsEcf } from '@/components/contabilidade/sped-ecf-wizard/wizard-atoms';

describe('indicadores de passo (N-128)', () => {
  it('onboarding tributário: lista, passo atual e "Passo 2 de 4" com barra de progresso', () => {
    render(<StepIndicator current={2} />);
    const lista = screen.getByRole('list', { name: 'Etapas do onboarding' });
    const itens = within(lista).getAllByRole('listitem');
    expect(itens).toHaveLength(4);
    expect(itens[1]).toHaveAttribute('aria-current', 'step');
    expect(itens.filter((i) => i.hasAttribute('aria-current'))).toHaveLength(1);
    expect(screen.getByText('Passo 2 de 4 — Confirmar empresa')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  });

  it('SPED ECD e ECF: lista com passo atual e texto de posição', () => {
    const { unmount } = render(<StepPillsEcd step={3} />);
    const ecd = within(screen.getByRole('list', { name: 'Etapas do SPED ECD' })).getAllByRole(
      'listitem'
    );
    expect(ecd[2]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Passo 3 de 3 — Download')).toBeInTheDocument();
    unmount();

    render(<StepPillsEcf step={1} />);
    const ecf = within(screen.getByRole('list', { name: 'Etapas do SPED ECF' })).getAllByRole(
      'listitem'
    );
    expect(ecf[0]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Passo 1 de 3 — Período & ECD')).toBeInTheDocument();
  });
});
