import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: async () => ({
          data: [
            { id: '1', termo: 'Livro de apuração', sigla: 'LALUR', significado: 'Ajustes.' },
            { id: '2', termo: 'Crédito fiscal', sigla: null, significado: 'Compensação.' },
          ],
          error: null,
        }),
      }),
    }),
  },
}));

import GlossarioTributario from '../GlossarioTributario';

describe('GlossarioTributario', () => {
  it('encontra o verbete pela sigla e a exibe', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GlossarioTributario />
      </QueryClientProvider>
    );
    await screen.findByText('Crédito fiscal');

    fireEvent.change(screen.getByPlaceholderText('Buscar termo ou conceito...'), {
      target: { value: 'lalur' },
    });

    expect(screen.getByText('Livro de apuração (LALUR)')).toBeInTheDocument();
    expect(screen.queryByText('Crédito fiscal')).not.toBeInTheDocument();
  });
});
