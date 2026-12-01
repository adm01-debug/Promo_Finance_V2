/**
 * N-123 - trocar de empresa (EmpresaSwitcher e EmpresaScopeBar) com
 * formulário sujo pede confirmação com texto de troca de empresa; sem
 * alterações pendentes a troca é imediata.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UnsavedGuardProvider } from '../UnsavedGuardProvider';
import { useUnsavedChangesGuard } from '../unsaved-guard-context';

const mocks = vi.hoisted(() => ({
  setCurrentEmpresaId: vi.fn(),
  focusEmpresa: vi.fn(),
}));

const vinculos = [
  { empresa_id: 'e1', is_default: true, empresa: { razao_social: 'ACME LTDA', cnpj: '1' } },
  { empresa_id: 'e2', is_default: false, empresa: { razao_social: 'BETA SA', cnpj: '2' } },
];

vi.mock('@/hooks/useUserEmpresas', () => ({
  useUserEmpresas: () => ({ data: vinculos, isLoading: false }),
  getCurrentEmpresaId: () => 'e1',
  setCurrentEmpresaId: mocks.setCurrentEmpresaId,
}));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({
    mode: 'focused',
    ids: ['e1'],
    availableEmpresas: vinculos,
    isLoading: false,
    setMode: vi.fn(),
    toggleEmpresa: vi.fn(),
    selectAll: vi.fn(),
    focusEmpresa: mocks.focusEmpresa,
    currentEmpresaId: 'e1',
  }),
}));
vi.mock('@/components/empresa/EmpresaBadge', () => ({ EmpresaBadge: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { EmpresaSwitcher } from '@/components/layout/EmpresaSwitcher';
import { EmpresaScopeBar } from '@/components/empresa/EmpresaScopeBar';

function FormSujo({ sujo }: { sujo: boolean }) {
  useUnsavedChangesGuard(sujo);
  return null;
}

function renderCom(ui: React.ReactNode, sujo: boolean) {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <UnsavedGuardProvider>
          <FormSujo sujo={sujo} />
          {ui}
        </UnsavedGuardProvider>
      </TooltipProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  // cmdk (lista do EmpresaScopeBar) rola o item ativo; jsdom não implementa.
  Element.prototype.scrollIntoView = vi.fn();
  mocks.setCurrentEmpresaId.mockReset();
  mocks.focusEmpresa.mockReset();
});

describe('EmpresaSwitcher + guarda de não salvos (N-123)', () => {
  it('sem alterações pendentes troca direto', async () => {
    renderCom(<EmpresaSwitcher />, false);
    await userEvent.click(screen.getByRole('button', { name: 'Trocar para BETA SA' }));
    expect(mocks.setCurrentEmpresaId).toHaveBeenCalledWith('e2');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('com formulário sujo pede confirmação com texto de troca de empresa', async () => {
    renderCom(<EmpresaSwitcher />, true);
    await userEvent.click(screen.getByRole('button', { name: 'Trocar para BETA SA' }));

    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Trocar de empresa com alterações não salvas?');
    expect(dialogo).toHaveTextContent('empresa ACME LTDA');
    expect(mocks.setCurrentEmpresaId).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Trocar mesmo assim' }));
    await waitFor(() => expect(mocks.setCurrentEmpresaId).toHaveBeenCalledWith('e2'));
  });

  it('cancelar mantém a empresa atual', async () => {
    renderCom(<EmpresaSwitcher />, true);
    await userEvent.click(screen.getByRole('button', { name: 'Trocar para BETA SA' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continuar editando' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(mocks.setCurrentEmpresaId).not.toHaveBeenCalled();
  });
});

describe('EmpresaScopeBar + guarda de não salvos (N-123)', () => {
  it('com formulário sujo o foco em outra empresa espera a confirmação', async () => {
    renderCom(<EmpresaScopeBar />, true);
    await userEvent.click(screen.getByRole('button', { name: /Selecionar empresas/ }));
    await userEvent.click(await screen.findByText('BETA SA'));

    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Trocar de empresa com alterações não salvas?');
    expect(mocks.focusEmpresa).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Trocar mesmo assim' }));
    await waitFor(() => expect(mocks.focusEmpresa).toHaveBeenCalledWith('e2'));
  });

  it('sem alterações pendentes foca direto', async () => {
    renderCom(<EmpresaScopeBar />, false);
    await userEvent.click(screen.getByRole('button', { name: /Selecionar empresas/ }));
    await userEvent.click(await screen.findByText('BETA SA'));
    expect(mocks.focusEmpresa).toHaveBeenCalledWith('e2');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
