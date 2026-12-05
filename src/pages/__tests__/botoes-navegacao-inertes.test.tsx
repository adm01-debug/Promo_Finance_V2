/**
 * Etapa 199 / ACH-UI-05 - cinco botões cujo rótulo promete ir a algum lugar
 * não faziam nada. Os dois que têm destino no app viram links reais; os três
 * sem destino declaram a indisponibilidade (disabled + title).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => Promise.resolve({ data: [], error: null }),
      eq: () => Promise.resolve({ data: [], error: null }),
    }),
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

import BloqueiosDuplicidade from '../BloqueiosDuplicidade';
import StatusPage from '../StatusPage';
import { BenchmarkingConcorrentes } from '../benchmarking/BenchmarkingConcorrentes';

function renderizar(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TooltipProvider>{ui}</TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Botões de navegação sem handler (etapa 199)', () => {
  it('"Configurar Canais" leva à configuração de notificações', () => {
    renderizar(<BloqueiosDuplicidade />);
    const link = screen.getByRole('link', { name: /Configurar Canais/ });
    expect(link).toHaveAttribute('href', '/configuracoes/notificacoes/sino');
  });

  it('"Ver Status do Motor" leva à conciliação', () => {
    renderizar(<BloqueiosDuplicidade />);
    const link = screen.getByRole('link', { name: /Ver Status do Motor/ });
    expect(link).toHaveAttribute('href', '/conciliacao');
  });

  it('"Ler Termos de Serviço" declara que os termos não estão publicados', () => {
    renderizar(<StatusPage />);
    const botao = screen.getByRole('button', { name: /Ler Termos de Serviço/ });
    expect(botao).toBeDisabled();
    expect(botao).toHaveAttribute('title', expect.stringContaining('Termos de Serviço'));
  });

  it('os dois botões de benchmarking sem destino ficam desabilitados com motivo', async () => {
    renderizar(<BenchmarkingConcorrentes />);
    // os dois vivem na aba "Roadmap Priorizado", que o Tabs só monta quando ativa
    await userEvent.click(screen.getByRole('tab', { name: /Roadmap Priorizado/ }));
    // um par de botões por item do roadmap
    const specs = await screen.findAllByRole('button', { name: /Ver specs técnicas/ });
    const ref = screen.getAllByRole('button', { name: /Referência Concorrente/ });
    expect(specs.length).toBeGreaterThan(0);
    expect(ref).toHaveLength(specs.length);
    for (const b of [...specs, ...ref]) {
      expect(b).toBeDisabled();
      expect(b).toHaveAttribute('title', expect.stringContaining('ainda não'));
    }
  });
});
