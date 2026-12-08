/**
 * Fecha o fluxo de campos customizados: definição (admin) -> preenchimento.
 *
 * Invariantes cobertos:
 *   - sem definições, o painel diz onde criá-las em vez de sumir calado;
 *   - valor já gravado chega preenchido no input;
 *   - salvar faz UPSERT com onConflict no par único (definition_id, entity_id),
 *     que é o que impede duplicata ao reenviar o mesmo registro;
 *   - campo obrigatório vazio bloqueia o botão.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  definicoes: [] as any[],
  valores: [] as any[],
  upsert: undefined as any,
}));
mocks.upsert = vi.fn().mockResolvedValue({ error: null });

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'empresa-1' }) }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === 'custom_field_definitions') {
        const resultado = { data: mocks.definicoes, error: null };
        const chain: any = {
          select: () => chain,
          eq: () => chain,
          then: (r: any) => Promise.resolve(resultado).then(r),
        };
        return chain;
      }
      if (tabela === 'custom_field_values') {
        return {
          select: () => ({ eq: () => Promise.resolve({ data: mocks.valores, error: null }) }),
          upsert: (...args: any[]) => mocks.upsert(...args),
        };
      }
      throw new Error(`tabela inesperada: ${tabela}`);
    },
  },
}));

import { CustomFieldsPanel } from '@/components/custom-fields/CustomFieldsPanel';

function montar(entityId = 'cliente-1') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <CustomFieldsPanel entityType="clientes" entityId={entityId} />
    </QueryClientProvider>
  );
}

const CAMPO_TEXTO = {
  id: 'def-1',
  entity_type: 'clientes',
  name: 'centro_resultado',
  field_type: 'text',
  label: 'Centro de resultado',
  placeholder: null,
  options: null,
  required: false,
  active: true,
  empresa_id: 'empresa-1',
  created_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  mocks.definicoes = [];
  mocks.valores = [];
  mocks.upsert.mockClear();
});

describe('CustomFieldsPanel', () => {
  it('sem definições, orienta onde criá-las', async () => {
    montar();
    expect(await screen.findByText(/Nenhum campo customizado configurado/i)).toBeInTheDocument();
  });

  it('não renderiza nada sem id de registro', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <CustomFieldsPanel entityType="clientes" />
      </QueryClientProvider>
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('preenche o input com o valor já gravado', async () => {
    mocks.definicoes = [CAMPO_TEXTO];
    mocks.valores = [
      { id: 'v1', definition_id: 'def-1', entity_id: 'cliente-1', field_value: 'Matriz' },
    ];
    montar();
    const input = await screen.findByLabelText('Centro de resultado');
    expect(input).toHaveValue('Matriz');
  });

  it('salva com upsert no par único (definition_id, entity_id)', async () => {
    mocks.definicoes = [CAMPO_TEXTO];
    montar();
    const input = await screen.findByLabelText('Centro de resultado');
    await userEvent.type(input, 'Filial SP');
    await userEvent.click(screen.getByRole('button', { name: /Salvar campos/i }));

    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledTimes(1));
    const [linhas, opcoes] = mocks.upsert.mock.calls[0];
    expect(opcoes).toEqual({ onConflict: 'definition_id,entity_id' });
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({
      definition_id: 'def-1',
      entity_id: 'cliente-1',
      field_value: 'Filial SP',
    });
  });

  it('campo obrigatório vazio bloqueia o salvamento', async () => {
    mocks.definicoes = [{ ...CAMPO_TEXTO, required: true }];
    mocks.valores = [
      { id: 'v1', definition_id: 'def-1', entity_id: 'cliente-1', field_value: 'X' },
    ];
    montar();
    const input = await screen.findByLabelText(/Centro de resultado/);
    await userEvent.clear(input);
    expect(screen.getByRole('button', { name: /Salvar campos/i })).toBeDisabled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
