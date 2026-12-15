/** N-200 — breadcrumb começa pela empresa cujos números estão na tela. */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ContextualBreadcrumbs } from '../ContextualBreadcrumbs';
import { EmpresaScopeContext, type EmpresaScopeContextValue } from '@/contexts/useEmpresaScope';
import type { UserEmpresaLink } from '@/hooks/useUserEmpresas';

const VINCULOS = [
  { empresa_id: 'e1', empresa: { id: 'e1', nome_fantasia: 'Matriz', razao_social: 'M Ltda' } },
  { empresa_id: 'e2', empresa: { id: 'e2', nome_fantasia: null, razao_social: 'Filial Ltda' } },
] as unknown as UserEmpresaLink[];

function renderCrumbs(scope: Partial<EmpresaScopeContextValue> | null, path = '/contas-pagar') {
  const value = scope
    ? ({
        currentEmpresaId: 'e1',
        availableEmpresas: VINCULOS,
        focusEmpresa: vi.fn(),
        ...scope,
      } as EmpresaScopeContextValue)
    : null;
  render(
    <MemoryRouter initialEntries={[path]}>
      <TooltipProvider>
        <EmpresaScopeContext.Provider value={value}>
          <ContextualBreadcrumbs />
        </EmpresaScopeContext.Provider>
      </TooltipProvider>
    </MemoryRouter>
  );
  return value;
}

describe('ContextualBreadcrumbs — empresa no caminho (N-200)', () => {
  it('primeiro item é a empresa atual, visível também no mobile', () => {
    renderCrumbs({});
    const nav = screen.getByRole('navigation', { name: /trilha de navegação/i });
    const items = within(nav).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Matriz');
    const label = within(items[0]).getByText('Matriz');
    expect(label.className).not.toMatch(/hidden/);
  });

  it('menu da empresa troca via focusEmpresa (guarda de não salvos)', async () => {
    const user = userEvent.setup();
    const scope = renderCrumbs({});
    await user.click(screen.getByRole('button', { name: /Empresa: Matriz/i }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Filial Ltda' }));
    expect(scope?.focusEmpresa).toHaveBeenCalledWith('e2');
  });

  it('com uma empresa só, mostra o nome sem menu', () => {
    renderCrumbs({ availableEmpresas: VINCULOS.slice(0, 1) });
    expect(screen.getByText('Matriz')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Empresa:/i })).toBeNull();
  });

  it('fora do provedor de escopo, a trilha segue sem o item de empresa', () => {
    renderCrumbs(null);
    expect(screen.queryByText('Matriz')).toBeNull();
    expect(screen.getByText('Contas a Pagar')).toBeInTheDocument();
  });
});
