/**
 * N-164 - UnsavedGuardProvider: com trabalho não salvo, link interno,
 * Voltar do browser, navegação programática e fechar a aba pedem
 * confirmação; com estado limpo nada é interceptado.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { navigateWithUnsavedGuard, UNSAVED_GUARD_SENTINEL } from '@/lib/unsaved-guard';
import { UnsavedGuardProvider } from '../UnsavedGuardProvider';
import { useUnsavedChangesGuard } from '../unsaved-guard-context';

function Form({ sujo }: { sujo: boolean }) {
  useUnsavedChangesGuard(sujo);
  const loc = useLocation();
  return (
    <div>
      <span data-testid="rota">{loc.pathname}</span>
      <Link to="/outra">Ir para outra</Link>
    </div>
  );
}

function montar(sujo: boolean) {
  return render(
    <MemoryRouter initialEntries={['/form']}>
      <UnsavedGuardProvider>
        <Routes>
          <Route path="/form" element={<Form sujo={sujo} />} />
          <Route path="/outra" element={<div data-testid="rota">/outra</div>} />
        </Routes>
      </UnsavedGuardProvider>
    </MemoryRouter>
  );
}

const naSentinela = () => Boolean(window.history.state?.[UNSAVED_GUARD_SENTINEL]);

afterEach(async () => {
  cleanup();
  // Deixa assentar travessias de histórico pendentes entre os testes.
  await new Promise((r) => setTimeout(r, 300));
  window.history.replaceState(null, '');
});

describe('UnsavedGuardProvider (N-164)', () => {
  it('estado sujo empilha a sentinela de histórico', async () => {
    montar(true);
    await waitFor(() => expect(naSentinela()).toBe(true));
  });

  it('clique em link interno é interceptado até confirmar', async () => {
    montar(true);
    await userEvent.click(screen.getByRole('link', { name: 'Ir para outra' }));

    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Descartar alterações não salvas?');
    expect(screen.getByTestId('rota')).toHaveTextContent('/form');

    await userEvent.click(screen.getByRole('button', { name: 'Descartar e sair' }));
    await waitFor(() => expect(screen.getByTestId('rota')).toHaveTextContent('/outra'));
  });

  it('"Continuar editando" mantém a rota e a guarda armada', async () => {
    montar(true);
    await userEvent.click(screen.getByRole('link', { name: 'Ir para outra' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continuar editando' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByTestId('rota')).toHaveTextContent('/form');

    // Segundo clique volta a pedir confirmação.
    await userEvent.click(screen.getByRole('link', { name: 'Ir para outra' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('Voltar do browser estoura a sentinela e pede confirmação', async () => {
    montar(true);
    await waitFor(() => expect(naSentinela()).toBe(true));
    await act(async () => {
      window.history.back();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByTestId('rota')).toHaveTextContent('/form');

    // Cancelar repõe a sentinela para o próximo Voltar.
    await userEvent.click(screen.getByRole('button', { name: 'Continuar editando' }));
    await waitFor(() => expect(naSentinela()).toBe(true));
  });

  it('navigateWithUnsavedGuard só chama o callback após confirmar', async () => {
    montar(true);
    const proceed = vi.fn();
    act(() => navigateWithUnsavedGuard(proceed));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(proceed).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Descartar e sair' }));
    await waitFor(() => expect(proceed).toHaveBeenCalledTimes(1));
  });

  it('beforeunload recebe preventDefault com trabalho não salvo', () => {
    montar(true);
    const ev = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });

  describe('estado limpo não intercepta nada', () => {
    it('link navega direto, sem sentinela nem diálogo', async () => {
      montar(false);
      expect(naSentinela()).toBe(false);
      await userEvent.click(screen.getByRole('link', { name: 'Ir para outra' }));
      expect(screen.getByTestId('rota')).toHaveTextContent('/outra');
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('navigateWithUnsavedGuard executa na hora e beforeunload passa', () => {
      montar(false);
      const proceed = vi.fn();
      navigateWithUnsavedGuard(proceed);
      expect(proceed).toHaveBeenCalledTimes(1);

      const ev = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(false);
    });
  });
});
