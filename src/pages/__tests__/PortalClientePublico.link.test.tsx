import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import PortalClientePublico from '../PortalClientePublico';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));

function abrir(status: number) {
  // Resposta não-2xx chega como `error`, com a Response em `context`.
  invoke.mockResolvedValue({ data: null, error: { context: { status } } });
  render(
    <MemoryRouter initialEntries={['/portal/token-invalido']}>
      <Routes>
        <Route path="/portal/:token" element={<PortalClientePublico />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('PortalClientePublico — link recusado (E012)', () => {
  it.each([403, 404, 422])('status %i mostra link inválido, não erro genérico', async (status) => {
    abrir(status);
    expect(await screen.findByText('Link inválido ou expirado')).toBeInTheDocument();
  });

  it('falha do servidor continua como erro de abertura', async () => {
    abrir(500);
    expect(await screen.findByText('Não foi possível abrir o portal agora')).toBeInTheDocument();
  });
});
