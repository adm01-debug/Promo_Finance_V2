/**
 * N-028 — sair de um cadastro de cliente ou fornecedor preenchido pede
 * confirmação, em vez de descartar em silêncio. Mesmo padrão de
 * src/components/conciliacao/__tests__/ImportarExtratoDialog.guarda.test.tsx.
 *
 * Escape e clique no overlay não têm caso próprio: no jsdom, depois do
 * `change` o foco fica no botão de fechar e o evento não chega à camada de
 * dismiss do Radix de forma estável. Os dois caem no MESMO `pedirConfirmacao`
 * que o Cancelar (passado por `onOpenChange` do Dialog), que está coberto
 * abaixo; preferi não deixar um caso instável aqui.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: 'e1' }),
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/hooks/useConfetti', () => ({ useConfetti: () => ({ customCelebration: vi.fn() }) }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { UnsavedGuardProvider } from '@/components/navigation/UnsavedGuardProvider';
import { hasUnsavedChanges } from '@/lib/unsaved-guard';
import { ClienteForm } from '../ClienteForm';
import { FornecedorForm } from '@/components/fornecedores/FornecedorForm';

function montar(ui: ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <UnsavedGuardProvider>{ui}</UnsavedGuardProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/** Mexe no primeiro campo de texto do formulário: é o que liga o `isDirty`. */
async function sujar() {
  const [campo] = screen.getAllByRole('textbox');
  fireEvent.change(campo, { target: { value: 'ACME Comercio' } });
  await waitFor(() => expect(hasUnsavedChanges()).toBe(true));
}

const FORMS: [string, (onOpenChange: () => void) => ReactElement][] = [
  ['ClienteForm', (f) => <ClienteForm open onOpenChange={f} />],
  ['FornecedorForm', (f) => <FornecedorForm open onOpenChange={f} />],
];

beforeEach(() => {
  mockFrom.mockReset().mockImplementation(() => ({
    insert: vi.fn().mockResolvedValue({ error: null }),
    update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
  }));
});

describe.each(FORMS)('%s — guarda de saída (N-028)', (_nome, montarForm) => {
  it('formulário intocado fecha direto, sem alarme falso', async () => {
    const onOpenChange = vi.fn();
    montar(montarForm(onOpenChange));

    expect(hasUnsavedChanges()).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByText('Descartar o cadastro em andamento?')).not.toBeInTheDocument();
  });

  it('preenchido, Cancelar pede confirmação e "Continuar editando" não fecha', async () => {
    const onOpenChange = vi.fn();
    montar(montarForm(onOpenChange));
    await sujar();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByText('Descartar o cadastro em andamento?')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Continuar editando' }));
    await waitFor(() =>
      expect(screen.queryByText('Descartar o cadastro em andamento?')).not.toBeInTheDocument()
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('preenchido, "Descartar" fecha de verdade', async () => {
    const onOpenChange = vi.fn();
    montar(montarForm(onOpenChange));
    await sujar();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
