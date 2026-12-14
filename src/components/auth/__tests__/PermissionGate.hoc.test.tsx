import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { withPermission } from '../PermissionGate.hoc';

vi.mock('../PermissionGate', () => ({
  PermissionGate: ({ permission, children }: { permission: string; children: never }) => (
    <div data-testid="gate" data-permissao={permission}>
      {children}
    </div>
  ),
}));

describe('withPermission', () => {
  it('envolve o componente no PermissionGate com a permissao informada', () => {
    const Alvo = ({ nome }: { nome: string }) => <span>{nome}</span>;
    const Protegido = withPermission(Alvo, 'finance.manage');

    render(<Protegido nome="Relatório" />);

    expect(screen.getByTestId('gate')).toHaveAttribute('data-permissao', 'finance.manage');
    expect(screen.getByText('Relatório')).toBeInTheDocument();
  });
});
