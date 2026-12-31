import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));
vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('./ConvitesContadorLista', () => ({
  ConvitesContadorLista: ({ empresaId }: { empresaId: string }) => <p>lista {empresaId}</p>,
}));

import { FunctionsHttpError } from '@supabase/supabase-js';
import { StepConvidarContador } from './StepConvidarContador';

function renderStep() {
  const client = new QueryClient();
  const invalidar = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <StepConvidarContador empresaId="e1" onConcluir={vi.fn()} onPular={vi.fn()} />
    </QueryClientProvider>
  );
  return invalidar;
}

beforeEach(() => vi.clearAllMocks());

describe('StepConvidarContador', () => {
  it('renderiza a lista de convites ao lado do formulário', () => {
    renderStep();
    expect(screen.getByText('lista e1')).toBeInTheDocument();
  });

  it('invalida a lista de convites depois de convidar', async () => {
    mocks.invoke.mockResolvedValue({ data: { success: true, email_sent: true }, error: null });
    const invalidar = renderStep();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'c@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar convite/ }));
    await waitFor(() =>
      expect(invalidar).toHaveBeenCalledWith({ queryKey: ['convites-contador'] })
    );
  });

  it('não invalida quando o convite falha', async () => {
    mocks.invoke.mockResolvedValue({ data: { success: false, error: 'nope' }, error: null });
    const invalidar = renderStep();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'c@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar convite/ }));
    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledWith('nope'));
    expect(invalidar).not.toHaveBeenCalled();
  });

  it('com o e-mail não enviado, mostra o link em vez de "Convite enviado"', async () => {
    mocks.invoke.mockResolvedValue({
      data: { success: true, email_sent: false, link: 'https://app.test/contador/tok' },
      error: null,
    });
    renderStep();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'c@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar convite/ }));
    expect(await screen.findByLabelText('Link do convite')).toHaveValue(
      'https://app.test/contador/tok'
    );
    expect(screen.queryByText('Convite enviado')).not.toBeInTheDocument();
  });

  it('erro HTTP mostra a mensagem devolvida pela função', async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: new FunctionsHttpError(
        new Response(JSON.stringify({ error: 'Sem permissão para convidar' }), { status: 403 })
      ),
    });
    renderStep();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'c@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar convite/ }));
    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith('Sem permissão para convidar')
    );
  });
});
