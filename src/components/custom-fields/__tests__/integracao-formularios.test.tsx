/**
 * Integração: os formulários de EDIÇÃO de cliente e fornecedor hospedam o bloco
 * "Campos personalizados" (e o cadastro novo não).
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

const { mockFrom, upsert } = vi.hoisted(() => ({ mockFrom: vi.fn(), upsert: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: 'e1' }),
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useConfetti', () => ({ useConfetti: () => ({ customCelebration: vi.fn() }) }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { UnsavedGuardProvider } from '@/components/navigation/UnsavedGuardProvider';
import { ClienteForm } from '@/components/clientes/ClienteForm';
import { FornecedorForm } from '@/components/fornecedores/FornecedorForm';

const definicao = (entity_type: string) => ({
  id: `def-${entity_type}`,
  empresa_id: 'e1',
  entity_type,
  name: 'apelido',
  label: 'Apelido interno',
  field_type: 'text',
  placeholder: null,
  options: null,
  required: false,
  active: true,
  created_at: '2026-01-01',
});

function configurar(entityType: string) {
  upsert.mockReset();
  upsert.mockReturnValue({ select: () => Promise.resolve({ data: [{ id: 'v1' }], error: null }) });
  mockFrom.mockImplementation((tabela: string) => {
    if (tabela === 'custom_field_definitions') {
      return {
        select: () => ({
          eq: () => ({ eq: () => Promise.resolve({ data: [definicao(entityType)], error: null }) }),
        }),
      };
    }
    if (tabela === 'custom_field_values') {
      return {
        select: () => ({ eq: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) }),
        upsert,
      };
    }
    return {};
  });
}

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

const cliente = {
  id: 'cli-1',
  razao_social: 'ACME Ltda',
  nome_fantasia: null,
  cnpj_cpf: null,
  email: null,
  telefone: null,
  endereco: null,
  cidade: null,
  estado: null,
  contato: null,
  limite_credito: 0,
  ramo_atividade: null,
  observacoes: null,
  ativo: true,
};
const fornecedor = {
  id: 'for-1',
  razao_social: 'Fornecedor SA',
  nome_fantasia: null,
  cnpj_cpf: null,
  email: null,
  telefone: null,
  endereco: null,
  cidade: null,
  estado: null,
  contato: null,
  observacoes: null,
  ativo: true,
};

describe('Campos personalizados nos formulários de edição', () => {
  beforeEach(() => vi.clearAllMocks());

  it('ClienteForm (edição) mostra os campos e grava com entity_id do cliente', async () => {
    configurar('clientes');
    montar(<ClienteForm open onOpenChange={vi.fn()} cliente={cliente} />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Apelido interno'), 'Acme');
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    expect((upsert.mock.calls[0][0] as Record<string, unknown>[])[0]).toMatchObject({
      definition_id: 'def-clientes',
      entity_id: 'cli-1',
      field_value: 'Acme',
    });
  });

  it('FornecedorForm (edição) mostra os campos e grava com entity_id do fornecedor', async () => {
    configurar('fornecedores');
    montar(<FornecedorForm open onOpenChange={vi.fn()} fornecedor={fornecedor} />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Apelido interno'), 'Forn');
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    expect((upsert.mock.calls[0][0] as Record<string, unknown>[])[0]).toMatchObject({
      definition_id: 'def-fornecedores',
      entity_id: 'for-1',
    });
  });

  it('cadastro novo não mostra o bloco nem consulta definições', () => {
    configurar('clientes');
    montar(<ClienteForm open onOpenChange={vi.fn()} />);
    expect(screen.queryByText('Campos personalizados')).not.toBeInTheDocument();
    expect(mockFrom).not.toHaveBeenCalledWith('custom_field_definitions');
  });
});
