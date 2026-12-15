import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmpresaCardView } from '../EmpresaCardView';
import type { Empresa } from '@/hooks/useEmpresas';

const empresa = (over: Partial<Empresa>) =>
  ({
    id: 'e1',
    razao_social: 'Alfa LTDA',
    nome_fantasia: 'Alfa',
    cnpj: '11222333000181',
    ativo: true,
    is_padrao: false,
    ...over,
  }) as Empresa;

const base = {
  getEmpresaStats: () => ({
    saldoTotal: 0,
    contasBancarias: 0,
    aReceber: 0,
    aPagar: 0,
    titulosReceber: 0,
    titulosPagar: 0,
  }),
  selectedEmpresa: null,
  setSelectedEmpresa: vi.fn(),
  onEdit: vi.fn(),
  onToggleAtivo: vi.fn(),
  onAdd: vi.fn(),
  copyToClipboard: vi.fn(),
  formatCNPJ: (c: string) => c,
};

describe('EmpresaCardView — empresa padrão', () => {
  it('indica visualmente a empresa padrão', () => {
    render(<EmpresaCardView {...base} empresas={[empresa({ is_padrao: true })]} />);
    expect(screen.getByText('Padrão')).toBeTruthy();
  });

  it('oferece "Definir como padrão" quando a ação é fornecida e a empresa não é a padrão', async () => {
    const user = userEvent.setup();
    const onDefinirPadrao = vi.fn();
    render(
      <EmpresaCardView {...base} onDefinirPadrao={onDefinirPadrao} empresas={[empresa({})]} />
    );
    await user.click(screen.getByRole('button', { name: 'Mais ações' }));
    await user.click(await screen.findByText('Definir como padrão'));
    expect(onDefinirPadrao).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }));
  });

  it('não oferece a ação sem permissão (prop ausente)', async () => {
    const user = userEvent.setup();
    render(<EmpresaCardView {...base} empresas={[empresa({})]} />);
    await user.click(screen.getByRole('button', { name: 'Mais ações' }));
    await screen.findByText('Editar');
    expect(screen.queryByText('Definir como padrão')).toBeNull();
  });
});
