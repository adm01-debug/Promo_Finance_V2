import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const reduced = vi.hoisted(() => ({ value: false as boolean | null }));
vi.mock('@/hooks/usePrefersReducedMotion', () => ({
  usePrefersReducedMotion: () => reduced.value,
}));

import { AnimatedNumber } from '../AnimatedNumber';

describe('AnimatedNumber', () => {
  beforeEach(() => {
    reduced.value = false;
  });

  it('com reduzir movimento, mostra o valor final direto', () => {
    reduced.value = true;
    render(<AnimatedNumber value="R$ 1.234,56" />);
    expect(screen.getByText('R$ 1.234,56')).toBeInTheDocument();
  });

  it('sem reduzir movimento, começa do zero para animar', () => {
    render(<AnimatedNumber value="R$ 1.234,56" />);
    expect(screen.queryByText('R$ 1.234,56')).not.toBeInTheDocument();
  });

  it('valor não numérico aparece inalterado', () => {
    render(<AnimatedNumber value="N/A" />);
    expect(screen.getByText('N/A')).toBeInTheDocument();
  });
});
