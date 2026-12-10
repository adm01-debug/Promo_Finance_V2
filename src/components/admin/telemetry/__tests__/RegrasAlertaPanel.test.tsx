import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { RegrasAlertaPanel } from '../RegrasAlertaPanel';

interface Chamada {
  tabela: string;
  op: 'select' | 'insert' | 'update' | 'delete';
  payload?: unknown;
  filtros: Array<[string, unknown]>;
  selecionou: boolean;
}
type Resposta = { data: unknown; error: { code?: string; message: string } | null };

if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
}

const chamadas: Chamada[] = [];
const respostas: Record<string, (c: Chamada) => Resposta> = {};
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: 'emp-1' }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const c: Chamada = { tabela, op: 'select', filtros: [], selecionou: false };
      const b: Record<string, unknown> = {};
      const volta = () => b;
      b.select = () => {
        c.selecionou = true;
        return b;
      };
      b.insert = (p: unknown) => ((c.op = 'insert'), (c.payload = p), b);
      b.update = (p: unknown) => ((c.op = 'update'), (c.payload = p), b);
      b.delete = () => ((c.op = 'delete'), b);
      b.eq = (col: string, v: unknown) => (c.filtros.push([col, v]), b);
      b.order = volta;
      b.limit = volta;
      b.then = (ok: (r: Resposta) => unknown, ko?: (e: unknown) => unknown) => {
        chamadas.push(c);
        const f = respostas[`${tabela}:${c.op}`];
        return Promise.resolve(f ? f(c) : { data: [], error: null }).then(ok, ko);
      };
      return b;
    },
  },
}));

const regra = (o: Record<string, unknown> = {}) => ({
  id: 'r1',
  empresa_id: 'emp-1',
  name: 'Atraso crítico',
  alert_type: 'LATE_DELIVERY',
  channel: 'email',
  is_enabled: true,
  min_interval_seconds: 600,
  notify_email: true,
  email_addresses: ['fin@promo.com'],
  recipients: [],
  conditions: null,
  message_template: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...o,
});

function comPapeis(...papeis: string[]) {
  respostas['user_roles:select'] = () => ({
    data: papeis.map((role) => ({ role, is_active: true, expires_at: null })),
    error: null,
  });
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RegrasAlertaPanel />
    </QueryClientProvider>
  );
}

const escritas = (op: Chamada['op']) =>
  chamadas.filter((c) => c.tabela === 'alert_configurations' && c.op === op);

describe('RegrasAlertaPanel', () => {
  beforeEach(() => {
    chamadas.length = 0;
    for (const k of Object.keys(respostas)) delete respostas[k];
    toastMock.success.mockReset();
    toastMock.error.mockReset();
    comPapeis('admin');
    respostas['alert_configurations:select'] = () => ({ data: [regra()], error: null });
  });

  it('lista as regras da empresa ativa filtrando por empresa_id', async () => {
    renderPanel();
    expect(await screen.findByText('Atraso crítico')).toBeInTheDocument();
    expect(screen.getByText('600 s')).toBeInTheDocument();
    const leitura = chamadas.find((c) => c.tabela === 'alert_configurations');
    expect(leitura?.filtros).toContainEqual(['empresa_id', 'emp-1']);
  });

  it('mostra estado vazio', async () => {
    respostas['alert_configurations:select'] = () => ({ data: [], error: null });
    renderPanel();
    expect(await screen.findByText(/Nenhuma regra de alerta cadastrada/)).toBeInTheDocument();
  });

  it('mostra erro de carga com botão de nova tentativa', async () => {
    respostas['alert_configurations:select'] = () => ({
      data: null,
      error: { message: 'boom' },
    });
    renderPanel();
    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('cria regra com payload validado e empresa_id da empresa ativa', async () => {
    respostas['alert_configurations:insert'] = () => ({ data: [{ id: 'novo' }], error: null });
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: /Nova regra/ }));
    const dialogo = await screen.findByRole('dialog');
    await user.type(within(dialogo).getByLabelText('Nome'), '  Aprovação urgente ');
    await user.click(within(dialogo).getByRole('switch', { name: 'Notificar por E-mail' }));
    await user.type(within(dialogo).getByLabelText('E-mail'), 'a@b.com, c@d.com');
    await user.clear(within(dialogo).getByLabelText('Intervalo mínimo (s)'));
    await user.type(within(dialogo).getByLabelText('Intervalo mínimo (s)'), '900');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(escritas('insert')).toHaveLength(1));
    expect(escritas('insert')[0].payload).toMatchObject({
      empresa_id: 'emp-1',
      name: 'Aprovação urgente',
      alert_type: 'LATE_DELIVERY',
      channel: 'email',
      is_enabled: true,
      min_interval_seconds: 900,
      notify_email: true,
      email_addresses: ['a@b.com', 'c@d.com'],
      conditions: null,
    });
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Regra criada'));
    // invalidação do cache: a lista é lida de novo após a mutação
    await waitFor(() =>
      expect(
        chamadas.filter((c) => c.tabela === 'alert_configurations' && c.op === 'select').length
      ).toBeGreaterThan(1)
    );
  });

  it('bloqueia o envio com dados inválidos e não escreve no banco', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: /Nova regra/ }));
    const dialogo = await screen.findByRole('dialog');
    await user.click(within(dialogo).getByRole('switch', { name: 'Notificar por E-mail' }));
    await user.type(within(dialogo).getByLabelText('E-mail'), 'sem-arroba');
    fireEvent.change(within(dialogo).getByLabelText(/Condições/), { target: { value: '[1,2]' } });
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));

    expect(await within(dialogo).findByText('Informe o nome da regra')).toBeInTheDocument();
    expect(within(dialogo).getByText('E-mail inválido')).toBeInTheDocument();
    expect(within(dialogo).getByText(/Use um objeto JSON/)).toBeInTheDocument();
    expect(escritas('insert')).toHaveLength(0);
  });

  it('traduz violação da unicidade (tipo + canal) em mensagem clara', async () => {
    respostas['alert_configurations:insert'] = () => ({
      data: null,
      error: { code: '23505', message: 'duplicate key' },
    });
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: /Nova regra/ }));
    const dialogo = await screen.findByRole('dialog');
    await user.type(within(dialogo).getByLabelText('Nome'), 'Dup');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining('Já existe uma regra'))
    );
  });

  it('edita a regra enviando update filtrado por id e empresa', async () => {
    respostas['alert_configurations:update'] = () => ({ data: [{ id: 'r1' }], error: null });
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Editar regra Atraso crítico' }));
    const dialogo = await screen.findByRole('dialog');
    const nome = within(dialogo).getByLabelText('Nome');
    expect(nome).toHaveValue('Atraso crítico');
    await user.clear(nome);
    await user.type(nome, 'Atraso renomeado');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(escritas('update')).toHaveLength(1));
    const up = escritas('update')[0];
    expect(up.payload).toMatchObject({ name: 'Atraso renomeado', min_interval_seconds: 600 });
    expect(up.filtros).toEqual(
      expect.arrayContaining([
        ['id', 'r1'],
        ['empresa_id', 'emp-1'],
      ])
    );
    expect(up.selecionou).toBe(true);
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Regra atualizada'));
  });

  it('desativa a regra pelo interruptor', async () => {
    respostas['alert_configurations:update'] = () => ({ data: [{ id: 'r1' }], error: null });
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('switch', { name: 'Desativar regra Atraso crítico' }));
    await waitFor(() => expect(escritas('update')).toHaveLength(1));
    expect(escritas('update')[0].payload).toEqual({ is_enabled: false });
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Regra desativada'));
  });

  it('trata UPDATE barrado pela RLS (0 linhas) como erro', async () => {
    respostas['alert_configurations:update'] = () => ({ data: [], error: null });
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('switch', { name: 'Desativar regra Atraso crítico' }));
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining('Nenhuma linha'))
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('exclui só depois da confirmação', async () => {
    respostas['alert_configurations:delete'] = () => ({ data: [{ id: 'r1' }], error: null });
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Excluir regra Atraso crítico' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Excluir regra de alerta?');
    expect(escritas('delete')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(escritas('delete')).toHaveLength(1));
    expect(escritas('delete')[0].filtros).toEqual(
      expect.arrayContaining([
        ['id', 'r1'],
        ['empresa_id', 'emp-1'],
      ])
    );
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Regra excluída'));
  });

  it('trata DELETE barrado pela RLS (0 linhas) como erro, sem toast de sucesso', async () => {
    respostas['alert_configurations:delete'] = () => ({ data: [], error: null });
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Excluir regra Atraso crítico' }));
    await user.click(await screen.findByRole('button', { name: 'Excluir' }));
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining('Nenhuma linha'))
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('operator cria e edita, mas não vê o botão de excluir (RLS: DELETE só admin/manager)', async () => {
    comPapeis('operator');
    renderPanel();
    expect(await screen.findByRole('button', { name: /Nova regra/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar regra Atraso crítico' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir regra/ })).not.toBeInTheDocument();
  });

  it('manager exclui; papel normalizado sem escrita (visualizador) não escreve', async () => {
    comPapeis('manager');
    const { unmount } = renderPanel();
    expect(
      await screen.findByRole('button', { name: 'Excluir regra Atraso crítico' })
    ).toBeEnabled();
    unmount();

    comPapeis('visualizador');
    renderPanel();
    await screen.findByText('Atraso crítico');
    expect(screen.queryByRole('button', { name: /Nova regra/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar regra/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir regra/ })).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /regra Atraso crítico/ })).toBeDisabled();
  });

  it('ignora papéis inativos ou expirados no gate', async () => {
    respostas['user_roles:select'] = () => ({
      data: [
        { role: 'admin', is_active: false, expires_at: null },
        { role: 'manager', is_active: true, expires_at: '2000-01-01T00:00:00Z' },
      ],
      error: null,
    });
    renderPanel();
    await screen.findByText('Atraso crítico');
    expect(screen.queryByRole('button', { name: /Nova regra/ })).not.toBeInTheDocument();
  });
});

describe('RegrasAlertaPanel — histórico de envios', () => {
  const envio = (o: Record<string, unknown> = {}) => ({
    id: 'e1',
    alert_id: 'a1',
    channel: 'email',
    recipient: 'fin@promo.com',
    status: 'failed',
    error_message: 'SMTP recusou',
    retry_count: 2,
    created_at: '2026-01-02T10:00:00Z',
    delivered_at: null,
    sent_at: null,
    metadata: {},
    alerts: { type: 'LATE_DELIVERY', title: 'Pedido 42 atrasado', empresa_id: 'emp-1' },
    ...o,
  });

  beforeEach(() => {
    chamadas.length = 0;
    for (const k of Object.keys(respostas)) delete respostas[k];
    toastMock.error.mockReset();
    comPapeis('operator');
    respostas['alert_configurations:select'] = () => ({ data: [], error: null });
  });

  const abrirHistorico = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('tab', { name: 'Histórico de envios' }));
  };
  const leituraHistorico = () => chamadas.filter((c) => c.tabela === 'alerts_sent');

  it('lista envios do alerta pai da empresa ativa, somente leitura', async () => {
    respostas['alerts_sent:select'] = () => ({ data: [envio()], error: null });
    const user = userEvent.setup();
    renderPanel();
    await abrirHistorico(user);
    expect(await screen.findByText('Pedido 42 atrasado')).toBeInTheDocument();
    expect(screen.getByText('SMTP recusou')).toBeInTheDocument();
    expect(screen.getByText('Falhou')).toBeInTheDocument();
    expect(leituraHistorico()[0].filtros).toContainEqual(['alerts.empresa_id', 'emp-1']);
    // sem ações de escrita no histórico
    expect(leituraHistorico().every((c) => c.op === 'select')).toBe(true);
  });

  it('mostra vazio e erro', async () => {
    respostas['alerts_sent:select'] = () => ({ data: [], error: null });
    const user = userEvent.setup();
    const { unmount } = renderPanel();
    await abrirHistorico(user);
    expect(await screen.findByText(/Nenhum envio registrado/)).toBeInTheDocument();
    unmount();

    respostas['alerts_sent:select'] = () => ({ data: null, error: { message: 'rls negou' } });
    renderPanel();
    await abrirHistorico(user);
    expect(await screen.findByText(/rls negou/)).toBeInTheDocument();
  });

  it('aplica filtro de status na consulta', async () => {
    respostas['alerts_sent:select'] = () => ({ data: [envio()], error: null });
    const user = userEvent.setup();
    renderPanel();
    await abrirHistorico(user);
    await screen.findByText('Pedido 42 atrasado');
    await user.click(screen.getByRole('combobox', { name: 'Filtrar por status' }));
    await user.click(await screen.findByRole('option', { name: 'Entregue' }));
    await waitFor(() =>
      expect(
        leituraHistorico().some((c) =>
          c.filtros.some(([k, v]) => k === 'status' && v === 'delivered')
        )
      ).toBe(true)
    );
  });

  it('papel sem leitura não consulta alerts_sent', async () => {
    comPapeis('visualizador');
    const user = userEvent.setup();
    renderPanel();
    await abrirHistorico(user);
    expect(await screen.findByText(/restrito aos papéis/)).toBeInTheDocument();
    expect(leituraHistorico()).toHaveLength(0);
  });
});
