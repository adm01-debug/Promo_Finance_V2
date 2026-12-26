import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BotaoBuscarCnpj } from '../BotaoBuscarCnpj';

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  pendente: { valor: false },
}));

vi.mock('@/hooks/useCnpjaLookup', () => ({
  useCnpjaLookup: () => ({ mutateAsync: mocks.mutateAsync, isPending: mocks.pendente.valor }),
}));

const RESULTADO = {
  data: { cnpj: '12345678000199', razaoSocial: 'ACME LTDA', situacaoCadastral: 'Ativa' },
  cached: false,
};

describe('BotaoBuscarCnpj', () => {
  beforeEach(() => {
    mocks.mutateAsync.mockReset();
    mocks.pendente.valor = false;
  });

  it('fica desabilitado enquanto o CNPJ não tem 14 dígitos', () => {
    render(<BotaoBuscarCnpj cnpj="12.345.678" onResultado={() => {}} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('consulta sem máscara e devolve o resultado', async () => {
    mocks.mutateAsync.mockResolvedValue(RESULTADO);
    const onResultado = vi.fn();
    render(<BotaoBuscarCnpj cnpj="12.345.678/0001-99" onResultado={onResultado} />);
    await userEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(onResultado).toHaveBeenCalledWith(RESULTADO));
    expect(mocks.mutateAsync).toHaveBeenCalledWith({ cnpj: '12345678000199', force: false });
  });

  it('reconsulta manual manda force=true', async () => {
    mocks.mutateAsync.mockResolvedValue(RESULTADO);
    render(<BotaoBuscarCnpj cnpj="12345678000199" onResultado={() => {}} forcarReconsulta />);
    await userEvent.click(screen.getByRole('button'));
    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenCalledWith({ cnpj: '12345678000199', force: true })
    );
  });

  it('erro da consulta não chama onResultado (o hook já avisa)', async () => {
    mocks.mutateAsync.mockRejectedValue(new Error('Limite de consultas atingido'));
    const onResultado = vi.fn();
    render(<BotaoBuscarCnpj cnpj="12345678000199" onResultado={onResultado} />);
    await userEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalled());
    expect(onResultado).not.toHaveBeenCalled();
  });

  it('aceita o CNPJ alfanumérico', async () => {
    mocks.mutateAsync.mockResolvedValue(RESULTADO);
    render(<BotaoBuscarCnpj cnpj="12.ABC.345/01de-35" onResultado={() => {}} />);
    await userEvent.click(screen.getByRole('button'));
    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenCalledWith({ cnpj: '12ABC34501DE35', force: false })
    );
  });
});
