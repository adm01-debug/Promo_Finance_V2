/**
 * N-094 - os dois headers do shell têm nomes distintos: no instante em que
 * useIsMobile troca, os dois podem coexistir na árvore de landmarks.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/components/navigation/BackButton', () => ({ BackButton: () => null }));

import { MobileHeader } from './MobileHeader';

describe('MobileHeader - landmark (N-094)', () => {
  it('é um banner nomeado "Barra superior (mobile)"', () => {
    render(
      <MemoryRouter>
        <MobileHeader />
      </MemoryRouter>
    );
    expect(screen.getByRole('banner', { name: 'Barra superior (mobile)' })).toBeInTheDocument();
  });
});
