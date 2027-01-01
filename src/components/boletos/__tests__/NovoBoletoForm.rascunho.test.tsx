/** Boleto novo guarda rascunho e só o apaga quando o provedor confirma a emissão. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: 'e1' }),
}));
vi.mock('@/hooks/financial/useRbt12PorEmpresa', () => ({ useRbt12PorEmpresa: () => ({}) }));
vi.mock('@/hooks/financial/useMargemPorEmpresa', () => ({ useMargemPorEmpresa: () => ({}) }));
vi.mock('@/components/empresa/EmpresaActionPicker', () => ({
  EmpresaActionPicker: () => null,
}));

import { NovoBoletoForm } from '../NovoBoletoForm';

const CHAVE = 'rascunho:boleto:e1:u1';
const guardado = new Map<string, string>();
const onSubmit = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  guardado.clear();
  onSubmit.mockReset();
  vi.mocked(localStorage.getItem).mockImplementation((k) => guardado.get(k) ?? null);
  vi.mocked(localStorage.setItem).mockImplementation((k, v) => void guardado.set(k, v));
  vi.mocked(localStorage.removeItem).mockImplementation((k) => void guardado.delete(k));
});
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
  vi.mocked(localStorage.getItem).mockReset();
  vi.mocked(localStorage.setItem).mockReset();
  vi.mocked(localStorage.removeItem).mockReset();
});

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NovoBoletoForm
        onClose={vi.fn()}
        empresas={[]}
        contasBancarias={[]}
        onSubmit={onSubmit}
        isCreating={false}
      />
    </QueryClientProvider>
  );
const nome = () => screen.getByLabelText('Pagador/Recebedor') as HTMLInputElement;
const digitar = () => {
  fireEvent.change(nome(), { target: { value: 'Cliente Teste' } });
  act(() => void vi.advanceTimersByTime(800));
};

describe('rascunho do boleto', () => {
  it('oferece de volta o que foi digitado antes de a tela cair', () => {
    const tela = abrir();
    digitar();
    tela.unmount();

    abrir();
    expect(nome().value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar rascunho' }));
    expect(nome().value).toBe('Cliente Teste');
  });

  it('mantém o rascunho no envio e só apaga quando a emissão dá certo', () => {
    guardado.set(
      CHAVE,
      JSON.stringify({
        ts: 1,
        valores: {
          sacado_nome: 'Cliente Teste',
          sacado_cpf_cnpj: '11444777000161',
          valor: '150.00',
          vencimento: '2027-01-20',
          conta_bancaria_id: 'cb1',
          empresa_id: 'e1',
          descricao: '',
          conta_receber_id: '',
          conta_pagar_id: '',
        },
      })
    );
    const tela = abrir();
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar rascunho' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar Boleto' }));

    const [boleto, opcoes] = onSubmit.mock.calls[0];
    expect(boleto).toMatchObject({ sacado_nome: 'Cliente Teste', valor: 150, provider: 'asaas' });
    tela.unmount();
    expect(guardado.has(CHAVE)).toBe(true);

    opcoes.onSuccess();
    expect(guardado.has(CHAVE)).toBe(false);
  });

  it('não usa rascunho no boleto aberto a partir de uma conta', () => {
    window.history.replaceState(null, '', '/boletos?receber_id=r1');
    abrir();
    digitar();
    expect(guardado.has(CHAVE)).toBe(false);
  });
});
