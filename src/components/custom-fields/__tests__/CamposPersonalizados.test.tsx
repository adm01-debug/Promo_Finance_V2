import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom, mockToast } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockToast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('sonner', () => ({ toast: mockToast }));

import { CamposPersonalizados } from '../CamposPersonalizados';

type Def = {
  id: string;
  empresa_id: string;
  entity_type: string;
  name: string;
  label: string;
  field_type: string;
  placeholder: string | null;
  options: string[] | null;
  required: boolean;
  active: boolean;
  created_at: string;
};

function def(parcial: Partial<Def>): Def {
  return {
    id: 'd-text',
    empresa_id: 'e1',
    entity_type: 'clientes',
    name: 'campo',
    label: 'Apelido',
    field_type: 'text',
    placeholder: null,
    options: null,
    required: false,
    active: true,
    created_at: '2026-01-01',
    ...parcial,
  };
}

interface Cenario {
  defs?: Def[] | Error;
  valores?: { id: string; definition_id: string; entity_id: string; field_value: string | null }[];
  /** Linhas devolvidas pelo upsert (RLS que barra devolve menos que o enviado). */
  upsertRetorno?: { data: { id: string }[] | null; error: { message: string } | null };
}

const upsert = vi.fn();

function configurar({ defs = [], valores = [], upsertRetorno }: Cenario) {
  upsert.mockReset();
  upsert.mockImplementation((rows: unknown[]) => ({
    select: () =>
      Promise.resolve(
        upsertRetorno ?? { data: rows.map((_, i) => ({ id: `v${i}` })), error: null }
      ),
  }));
  mockFrom.mockImplementation((tabela: string) => {
    if (tabela === 'custom_field_definitions') {
      const resultado =
        defs instanceof Error
          ? { data: null, error: { message: defs.message } }
          : { data: defs, error: null };
      return { select: () => ({ eq: () => ({ eq: () => Promise.resolve(resultado) }) }) };
    }
    if (tabela === 'custom_field_values') {
      return {
        select: () => ({
          eq: () => ({ in: () => Promise.resolve({ data: valores, error: null }) }),
        }),
        upsert,
      };
    }
    throw new Error(`tabela inesperada ${tabela}`);
  });
}

function montar(props: Partial<React.ComponentProps<typeof CamposPersonalizados>> = {}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <CamposPersonalizados
        entityType="clientes"
        registro={{ id: 'c1' }}
        empresaId="e1"
        {...props}
      />
    </QueryClientProvider>
  );
}

describe('CamposPersonalizados', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom não implementa o que o Radix Select usa para abrir a lista.
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
    Element.prototype.scrollIntoView ??= () => undefined;
  });

  it('não renderiza nem consulta no cadastro novo (sem entityId)', () => {
    configurar({ defs: [def({})] });
    const { container } = montar({ registro: null });
    expect(container).toBeEmptyDOMElement();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('não renderiza nada quando a entidade não tem campos definidos (vazio)', async () => {
    configurar({ defs: [] });
    const { container } = montar();
    await waitFor(() => expect(mockFrom).toHaveBeenCalledWith('custom_field_definitions'));
    await waitFor(() => expect(screen.queryByTestId('cf-loading')).not.toBeInTheDocument());
    expect(container).toBeEmptyDOMElement();
  });

  it('mostra erro quando as definições não carregam', async () => {
    configurar({ defs: new Error('falhou') });
    montar();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os campos personalizados.'
    );
  });

  it('lista os campos com os valores já gravados e o botão começa desabilitado', async () => {
    configurar({
      defs: [def({}), def({ id: 'd-num', label: 'Limite', field_type: 'number', required: true })],
      valores: [{ id: 'v1', definition_id: 'd-text', entity_id: 'c1', field_value: 'Zeca' }],
    });
    montar();
    expect(await screen.findByLabelText('Apelido')).toHaveValue('Zeca');
    expect(screen.getByLabelText(/Limite/)).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Salvar campos personalizados' })).toBeDisabled();
  });

  it('bloqueia o salvamento com campo obrigatório vazio e valor inválido por tipo', async () => {
    configurar({
      defs: [
        def({ id: 'd-num', label: 'Limite', field_type: 'number', required: true }),
        def({ id: 'd-date', label: 'Desde', field_type: 'date' }),
      ],
    });
    montar();
    const user = userEvent.setup();
    fireEvent.change(await screen.findByLabelText('Desde'), { target: { value: '2026-03-10' } });
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    expect(await screen.findByText('Campo obrigatório')).toBeInTheDocument();
    expect(upsert).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Limite/), 'abc');
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    expect(await screen.findByText('Informe um número válido')).toBeInTheDocument();
    expect(upsert).not.toHaveBeenCalled();
  });

  it('grava só os campos alterados, normalizados, e confirma por toast', async () => {
    configurar({
      defs: [
        def({}),
        def({ id: 'd-num', label: 'Limite', field_type: 'number' }),
        def({ id: 'd-bool', label: 'VIP', field_type: 'boolean' }),
      ],
      valores: [{ id: 'v1', definition_id: 'd-text', entity_id: 'c1', field_value: 'Zeca' }],
    });
    montar();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Limite'), '10,5');
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));

    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    const [rows, opcoes] = upsert.mock.calls[0] as [Record<string, unknown>[], unknown];
    expect(opcoes).toEqual({ onConflict: 'definition_id,entity_id' });
    expect(
      rows.map(({ definition_id, entity_id, field_value }) => ({
        definition_id,
        entity_id,
        field_value,
      }))
    ).toEqual([
      { definition_id: 'd-num', entity_id: 'c1', field_value: '10.5' },
      { definition_id: 'd-bool', entity_id: 'c1', field_value: 'true' },
    ]);
    await waitFor(() =>
      expect(mockToast.success).toHaveBeenCalledWith('Campos personalizados salvos')
    );
  });

  it('Enter num campo não submete o formulário que hospeda o bloco', async () => {
    configurar({ defs: [def({})] });
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <form onSubmit={onSubmit}>
          <CamposPersonalizados entityType="clientes" registro={{ id: 'c1' }} empresaId="e1" />
        </form>
      </QueryClientProvider>
    );
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Apelido'), 'abc{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('trata como erro quando a RLS barra a escrita sem erro (0 linhas devolvidas)', async () => {
    configurar({ defs: [def({})], upsertRetorno: { data: [], error: null } });
    montar();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Apelido'), 'Zeca');
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith(
        'Não foi possível salvar os campos personalizados'
      )
    );
    expect(mockToast.success).not.toHaveBeenCalled();
    // edição preservada para nova tentativa
    expect(screen.getByLabelText('Apelido')).toHaveValue('Zeca');
  });

  it('trata erro do banco no salvamento', async () => {
    configurar({
      defs: [def({})],
      upsertRetorno: { data: null, error: { message: 'permission denied' } },
    });
    montar();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Apelido'), 'Zeca');
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    await waitFor(() => expect(mockToast.error).toHaveBeenCalled());
    expect(mockToast.success).not.toHaveBeenCalled();
  });

  it('campo de seleção lista só opções válidas e grava a escolhida', async () => {
    configurar({
      defs: [
        def({
          id: 'd-sel',
          label: 'Porte',
          field_type: 'select',
          options: ['Pequeno', 'Grande', ''],
        }),
      ],
    });
    montar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('combobox', { name: 'Porte' }));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Pequeno', 'Grande']);
    await user.click(screen.getByRole('option', { name: 'Grande' }));
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    expect((upsert.mock.calls[0][0] as Record<string, unknown>[])[0]).toMatchObject({
      definition_id: 'd-sel',
      field_value: 'Grande',
    });
  });

  it('limpar valor opcional grava null', async () => {
    configurar({
      defs: [def({})],
      valores: [{ id: 'v1', definition_id: 'd-text', entity_id: 'c1', field_value: 'Zeca' }],
    });
    montar();
    const user = userEvent.setup();
    await user.clear(await screen.findByLabelText('Apelido'));
    await user.click(screen.getByRole('button', { name: 'Salvar campos personalizados' }));
    await waitFor(() => expect(upsert).toHaveBeenCalled());
    const [rows] = upsert.mock.calls[0] as [Record<string, unknown>[]];
    expect(rows[0]).toMatchObject({ definition_id: 'd-text', field_value: null });
  });
});
