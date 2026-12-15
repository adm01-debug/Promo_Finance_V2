/**
 * N-124/N-125 - wizards de SSO, criação rápida e 2FA declaram trabalho não
 * salvo; o wizard de SSO recua um passo no Voltar do browser; a criação
 * rápida não deixa entrada órfã no histórico ao navegar para o cadastro.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import { hasUnsavedChanges } from '@/lib/unsaved-guard';

vi.mock('@/hooks/useSSO', () => ({
  useSaveSSOProvider: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSaveSSORoleMappings: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSSORoleMappings: () => ({ data: [] }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      mfa: {
        enroll: vi.fn(async () => ({
          data: { id: 'f1', totp: { qr_code: 'data:image/png;base64,', secret: 'ABC' } },
          error: null,
        })),
      },
    },
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ModalHistoryManager } from '../ModalHistoryManager';
import { UnsavedGuardProvider } from '../UnsavedGuardProvider';
import { SSOWizardDialog } from '@/components/admin/sso/SSOWizardDialog';
import { QuickCreateModal } from '@/components/quick-create/QuickCreateModal';
import { TwoFactorSetup } from '@/components/auth/TwoFactorSetup';

function montar(ui: React.ReactNode) {
  return render(
    <MemoryRouter>
      <ModalHistoryManager />
      <UnsavedGuardProvider>{ui}</UnsavedGuardProvider>
    </MemoryRouter>
  );
}

afterEach(async () => {
  cleanup();
  await new Promise((r) => setTimeout(r, 300));
  window.history.replaceState(null, '');
});

describe('wizards declaram trabalho não salvo (N-124)', () => {
  it('SSO: passo 1 limpo; avançar marca sujo e Voltar do browser recua um passo (N-125)', async () => {
    montar(<SSOWizardDialog open onOpenChange={vi.fn()} editing={null} />);
    expect(hasUnsavedChanges()).toBe(false);
    await userEvent.click(screen.getByText('Microsoft Azure AD / Entra ID'));
    await userEvent.click(screen.getByRole('button', { name: /Próximo/ }));
    expect(screen.getByText(/Passo 2 de 4/)).toBeInTheDocument();
    await waitFor(() => expect(hasUnsavedChanges()).toBe(true));
    await waitFor(() => expect(window.history.state?.__unsaved_guard__).toBe(true));

    await act(async () => {
      window.history.back();
    });
    await waitFor(() => expect(screen.getByText(/Passo 1 de 4/)).toBeInTheDocument());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(hasUnsavedChanges()).toBe(false));
  });

  it('criação rápida: só fica sujo quando algo foi digitado no formulário', async () => {
    montar(<QuickCreateModal open onOpenChange={vi.fn()} />);
    await userEvent.click(screen.getByText('Cliente'));
    expect(hasUnsavedChanges()).toBe(false);
    await userEvent.type(screen.getByLabelText(/Nome/), 'ACME');
    await waitFor(() => expect(hasUnsavedChanges()).toBe(true));
  });

  it('criação rápida: Voltar no cadastro aberto pelo submit volta à origem', async () => {
    window.history.replaceState(null, '', '/origem');
    function Origem() {
      const [aberto, setAberto] = useState(false);
      return (
        <>
          <p>Página de origem</p>
          <button onClick={() => setAberto(true)}>Novo</button>
          <QuickCreateModal open={aberto} onOpenChange={setAberto} />
        </>
      );
    }
    render(
      <BrowserRouter>
        <ModalHistoryManager />
        <UnsavedGuardProvider>
          <Routes>
            <Route path="/origem" element={<Origem />} />
            <Route path="/clientes" element={<p>Cadastro de clientes</p>} />
          </Routes>
        </UnsavedGuardProvider>
      </BrowserRouter>
    );
    await userEvent.click(screen.getByRole('button', { name: 'Novo' }));
    await userEvent.click(await screen.findByText('Cliente'));
    await userEvent.type(screen.getByLabelText(/Nome/), 'ACME');
    await waitFor(() => expect(window.history.state?.__unsaved_guard__).toBe(true));

    await userEvent.click(screen.getByRole('button', { name: /Criar e Continuar/ }));
    expect(await screen.findByText('Cadastro de clientes')).toBeInTheDocument();
    expect(hasUnsavedChanges()).toBe(false);
    // Nada artificial abaixo da rota nova: o Voltar chega à origem.
    await act(async () => {
      window.history.back();
    });
    expect(await screen.findByText('Página de origem')).toBeInTheDocument();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });
    expect(window.location.pathname).toBe('/origem');
    // Pousou na entrada real da origem, não numa sentinela ou marcador órfão
    // (que prenderia o Voltar ou faria o próximo parecer não fazer nada).
    expect(window.history.state?.__unsaved_guard__).toBeUndefined();
    expect(window.history.state?.__modal_history__).toBeUndefined();
  });

  it('2FA: fator criado e não verificado marca trabalho não salvo', async () => {
    montar(<TwoFactorSetup />);
    expect(hasUnsavedChanges()).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: /Configurar 2FA/ }));
    await waitFor(() => expect(hasUnsavedChanges()).toBe(true));
  });
});
