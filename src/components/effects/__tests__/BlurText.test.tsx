import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

const mockReduzir = vi.fn();
vi.mock('@/hooks/usePrefersReducedMotion', () => ({
  usePrefersReducedMotion: () => mockReduzir(),
}));

import { BlurText } from '../BlurText';

describe('BlurText — reduzir movimento (auditoria VELA-CRIT-14)', () => {
  it('com "reduzir movimento" mostra o texto final inteiro, sem spans animados', () => {
    mockReduzir.mockReturnValue(true);
    const { container } = render(<BlurText text="Bem-vindo de volta" />);
    const p = container.querySelector('p');
    expect(p?.textContent).toBe('Bem-vindo de volta');
    expect(p?.querySelectorAll('span').length).toBe(0);
  });

  it('sem a preferência continua animando palavra por palavra', () => {
    mockReduzir.mockReturnValue(false);
    const { container } = render(<BlurText text="Bem-vindo de volta" />);
    expect(container.querySelectorAll('p > span').length).toBe(3);
  });
});
