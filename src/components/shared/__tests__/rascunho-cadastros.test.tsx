/** Cadastro novo de cliente e fornecedor guarda rascunho (N-127), como nas contas. */
import type { ComponentType } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert }) } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: 'e1' }),
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/hooks/useConfetti', () => ({ useConfetti: () => ({ customCelebration: vi.fn() }) }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/custom-fields/CamposPersonalizados', () => ({
  CamposPersonalizados: () => null,
}));

import { ClienteForm } from '@/components/clientes/ClienteForm';
import { FornecedorForm } from '@/components/fornecedores/FornecedorForm';

const guardado = new Map<string, string>();

beforeEach(() => {
  vi.useFakeTimers();
  guardado.clear();
  insert.mockReset().mockResolvedValue({ error: null });
  vi.mocked(localStorage.getItem).mockImplementation((k) => guardado.get(k) ?? null);
  vi.mocked(localStorage.setItem).mockImplementation((k, v) => void guardado.set(k, v));
});
afterEach(() => {
  vi.useRealTimers();
  vi.mocked(localStorage.getItem).mockReset();
  vi.mocked(localStorage.setItem).mockReset();
});

type Props = { open: boolean; onOpenChange: (aberto: boolean) => void };

describe.each<[string, ComponentType<Props>, RegExp]>([
  ['cliente', ClienteForm, /Cadastrar Cliente/],
  ['fornecedor', FornecedorForm, /Cadastrar Fornecedor/],
])('rascunho do cadastro de %s', (tipo, Form, salvar) => {
  const abrir = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Form open onOpenChange={vi.fn()} />
      </QueryClientProvider>
    );
  const razao = () => screen.getByPlaceholderText('Razão social') as HTMLInputElement;
  const digitar = () => {
    fireEvent.change(razao(), { target: { value: 'Empresa Teste Ltda' } });
    act(() => void vi.advanceTimersByTime(800));
  };
  const salvo = () => JSON.parse(guardado.get(`rascunho:${tipo}:e1:u1`) ?? 'null');

  it('oferece de volta o que foi digitado antes de a tela cair', () => {
    const tela = abrir();
    digitar();
    tela.unmount();

    abrir();
    expect(razao().value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar rascunho' }));
    expect(razao().value).toBe('Empresa Teste Ltda');
  });

  it('apaga o rascunho depois de salvar', async () => {
    abrir();
    digitar();
    expect(salvo()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: salvar }));
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(insert).toHaveBeenCalledTimes(1);
    expect(salvo()).toBeNull();
  });

  it('apaga o rascunho quando a pessoa escolhe descartar', () => {
    abrir();
    digitar();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(salvo()).toBeNull();
  });
});
