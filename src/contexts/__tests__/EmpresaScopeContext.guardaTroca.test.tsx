/**
 * N-123 - toda ação que muda currentEmpresaId (a empresa lida pelos hooks
 * financeiros) passa pela guarda de não salvos: foco pela barra e pela
 * sidebar, Múltiplas/Focado, desmarcar a 1ª empresa e "Selecionar todas" que
 * reordena. Ações que mantêm a empresa seguem direto, sem diálogo.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UnsavedGuardProvider } from '@/components/navigation/UnsavedGuardProvider';
import { useUnsavedChangesGuard } from '@/components/navigation/unsaved-guard-context';
import { EmpresaScopeProvider } from '../EmpresaScopeContext';
import { useEmpresaScope } from '../useEmpresaScope';

const vinculos = [
  { empresa_id: 'e1', is_default: true, empresa: { razao_social: 'ACME LTDA', cnpj: '1' } },
  { empresa_id: 'e2', is_default: false, empresa: { razao_social: 'BETA SA', cnpj: '2' } },
];

vi.mock('@/hooks/useUserEmpresas', () => ({
  useUserEmpresas: () => ({ data: vinculos, isLoading: false }),
}));
vi.mock('@/hooks/useRecentItems', () => ({
  useRecentItems: () => ({
    recentItems: [],
    favoriteItems: [],
    toggleFavorite: vi.fn(),
    isFavorite: () => false,
    clearRecent: vi.fn(),
  }),
}));
vi.mock('@/components/empresa/EmpresaBadge', () => ({ EmpresaBadge: () => null }));

import { RecentAndFavorites } from '@/components/layout/sidebar/RecentAndFavorites';
import { EmpresaScopeBar } from '@/components/empresa/EmpresaScopeBar';

function FormSujo({ sujo }: { sujo: boolean }) {
  useUnsavedChangesGuard(sujo);
  return null;
}

function Painel() {
  const { currentEmpresaId, toggleEmpresa, selectAll } = useEmpresaScope();
  return (
    <div>
      <span data-testid="atual">{currentEmpresaId ?? 'none'}</span>
      <button onClick={() => toggleEmpresa('e1')}>alternar e1</button>
      <button onClick={() => toggleEmpresa('e2')}>alternar e2</button>
      <button onClick={selectAll}>todas</button>
    </div>
  );
}

// localStorage é um vi.fn() global (src/test/setup.ts): o escopo salvo entra
// pelo getItem.
function persistir(mode: 'focused' | 'consolidated', selectedIds: string[], focusedId: string) {
  const salvo = JSON.stringify({ mode, selectedIds, focusedId });
  vi.mocked(localStorage.getItem).mockImplementation((k) =>
    k === 'pf:empresa-scope-v1' ? salvo : null
  );
}

function renderCom(sujo: boolean, ui: React.ReactNode = null) {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <UnsavedGuardProvider>
          <EmpresaScopeProvider>
            <FormSujo sujo={sujo} />
            <Painel />
            {ui}
          </EmpresaScopeProvider>
        </UnsavedGuardProvider>
      </TooltipProvider>
    </MemoryRouter>
  );
}

const atual = () => screen.getByTestId('atual').textContent;

async function esperaDialogoTroca() {
  const dialogo = await screen.findByRole('alertdialog');
  expect(dialogo).toHaveTextContent('Trocar de empresa com alterações não salvas?');
  return dialogo;
}

beforeEach(() => {
  vi.mocked(localStorage.getItem).mockImplementation(() => null);
  // cmdk (lista do EmpresaScopeBar) rola o item ativo; jsdom não implementa.
  Element.prototype.scrollIntoView = vi.fn();
});

describe('EmpresaScopeContext + guarda de não salvos (N-123)', () => {
  it('sidebar: trocar empresa com formulário sujo pede confirmação; cancelar mantém', async () => {
    persistir('focused', ['e1', 'e2'], 'e1');
    renderCom(true, <RecentAndFavorites collapsed={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'BETA SA' }));

    const dialogo = await esperaDialogoTroca();
    expect(dialogo).toHaveTextContent('empresa ACME LTDA');
    expect(atual()).toBe('e1');

    await userEvent.click(screen.getByRole('button', { name: 'Continuar editando' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(atual()).toBe('e1');
  });

  it('sidebar: confirmar troca a empresa', async () => {
    persistir('focused', ['e1', 'e2'], 'e1');
    renderCom(true, <RecentAndFavorites collapsed={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'BETA SA' }));
    await esperaDialogoTroca();
    await userEvent.click(screen.getByRole('button', { name: 'Trocar mesmo assim' }));
    await waitFor(() => expect(atual()).toBe('e2'));
  });

  it('sidebar: sem alterações pendentes troca direto', async () => {
    persistir('focused', ['e1', 'e2'], 'e1');
    renderCom(false, <RecentAndFavorites collapsed={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'BETA SA' }));
    expect(atual()).toBe('e2');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('barra: foco em outra empresa espera a confirmação', async () => {
    persistir('focused', ['e1', 'e2'], 'e1');
    renderCom(true, <EmpresaScopeBar />);
    await userEvent.click(screen.getByRole('button', { name: /Selecionar empresas/ }));
    await userEvent.click(await screen.findByText('BETA SA'));
    await esperaDialogoTroca();
    expect(atual()).toBe('e1');
    await userEvent.click(screen.getByRole('button', { name: 'Trocar mesmo assim' }));
    await waitFor(() => expect(atual()).toBe('e2'));
  });

  it('barra: Múltiplas muda a empresa dos dados (focada e2 -> 1ª selecionada e1) e pede confirmação', async () => {
    persistir('focused', ['e1', 'e2'], 'e2');
    renderCom(true, <EmpresaScopeBar />);
    expect(atual()).toBe('e2');
    await userEvent.click(screen.getByRole('button', { name: /Selecionar várias empresas/ }));
    await esperaDialogoTroca();
    expect(atual()).toBe('e2');
    await userEvent.click(screen.getByRole('button', { name: 'Trocar mesmo assim' }));
    await waitFor(() => expect(atual()).toBe('e1'));
  });

  it('barra: Focado sem mudar a empresa dos dados não pede confirmação', async () => {
    persistir('consolidated', ['e1', 'e2'], 'e1');
    renderCom(true, <EmpresaScopeBar />);
    await userEvent.click(screen.getByRole('button', { name: /Modo focado/ }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Modo focado/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('consolidado: desmarcar a 1ª empresa pede confirmação; desmarcar outra não', async () => {
    persistir('consolidated', ['e1', 'e2'], 'e1');
    renderCom(true);
    await userEvent.click(screen.getByRole('button', { name: 'alternar e2' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(atual()).toBe('e1');

    await userEvent.click(screen.getByRole('button', { name: 'alternar e2' }));
    await userEvent.click(screen.getByRole('button', { name: 'alternar e1' }));
    await esperaDialogoTroca();
    expect(atual()).toBe('e1');
    await userEvent.click(screen.getByRole('button', { name: 'Trocar mesmo assim' }));
    await waitFor(() => expect(atual()).toBe('e2'));
  });

  it('consolidado: "Selecionar todas" que reordena e muda a 1ª empresa pede confirmação', async () => {
    persistir('consolidated', ['e2'], 'e1');
    renderCom(true);
    expect(atual()).toBe('e2');
    await userEvent.click(screen.getByRole('button', { name: 'todas' }));
    await esperaDialogoTroca();
    expect(atual()).toBe('e2');
    await userEvent.click(screen.getByRole('button', { name: 'Trocar mesmo assim' }));
    await waitFor(() => expect(atual()).toBe('e1'));
  });
});
