/**
 * E-092 / N-010 / N-089 / N-182 - o menu mobile é um diálogo modal: nome
 * acessível, aria-modal, foco dentro, Escape fecha e devolve o foco ao botão
 * que abriu, Voltar do navegador fecha (ModalHistoryManager) e escolher um
 * item (troca de rota) fecha o menu.
 */
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { ModalHistoryManager } from '@/components/navigation/ModalHistoryManager';
import { MODAL_HISTORY_MARKER } from '@/lib/unsaved-guard';

vi.mock('@/hooks/useAprovacoesPendentesCount', () => ({
  useAprovacoesPendentesCount: () => ({ count: 0 }),
}));
vi.mock('@/hooks/useAlertas', () => ({ useAlertasNaoLidos: () => ({ data: 0 }) }));
vi.mock('@/hooks/useAlertasTributariosCount', () => ({
  useAlertasTributariosCount: () => ({ data: 0 }),
}));
vi.mock('@/hooks/useWhatsAppUnreadCount', () => ({
  useWhatsAppUnreadCount: () => ({ data: 0 }),
}));
vi.mock('@/hooks/useRealtimeAlertas', () => ({ useRealtimeAlertas: () => undefined }));
vi.mock('@/hooks/useRealtimeAnomalias', () => ({ useRealtimeAnomalias: () => undefined }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => true }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_k: string, fallback: string) => fallback }),
}));

import { MobileSidebarDrawer } from './MobileSidebarDrawer';

let navegar: (to: string) => void = () => {};

function Harness() {
  const [open, setOpen] = useState(false);
  navegar = useNavigate();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir menu
      </button>
      <MobileSidebarDrawer isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}

function renderDrawer(comHistorico = false) {
  return render(
    <MemoryRouter initialEntries={['/contas-pagar']}>
      {comHistorico && <ModalHistoryManager />}
      <Harness />
    </MemoryRouter>
  );
}

describe('MobileSidebarDrawer como diálogo (E-092, N-010, N-089, N-182)', () => {
  it('abre como dialog modal nomeado, com foco dentro', async () => {
    const user = userEvent.setup();
    renderDrawer();
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));

    const dialog = await screen.findByRole('dialog', { name: 'Menu de navegação' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('data-state', 'open');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeInTheDocument();
  });

  it('Escape fecha e devolve o foco ao botão que abriu', async () => {
    const user = userEvent.setup();
    renderDrawer();
    const gatilho = screen.getByRole('button', { name: 'Abrir menu' });
    await user.click(gatilho);
    await screen.findByRole('dialog', { name: 'Menu de navegação' });

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(gatilho).toHaveFocus();
  });

  it('Tab não sai do menu (foco preso)', async () => {
    const user = userEvent.setup();
    renderDrawer();
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    const dialog = await screen.findByRole('dialog', { name: 'Menu de navegação' });

    for (let i = 0; i < 5; i += 1) {
      await user.tab({ shift: true });
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it('troca de rota (item escolhido) fecha o menu', async () => {
    const user = userEvent.setup();
    renderDrawer();
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    await screen.findByRole('dialog', { name: 'Menu de navegação' });

    act(() => navegar('/contas-receber'));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('entra no Voltar-fecha-modal: abrir empilha marcador e Voltar fecha o menu', async () => {
    const user = userEvent.setup();
    renderDrawer(true);
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    await screen.findByRole('dialog', { name: 'Menu de navegação' });

    await waitFor(() => expect(window.history.state?.[MODAL_HISTORY_MARKER]).toBeDefined());

    act(() => window.history.back());

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
