/**
 * Aba "Eventos de segurança" (security_audit_logs, SELECT só admin global):
 * lista, vazio explicativo, erro, filtros enviados à query, paginação, detalhe
 * do metadata e gate de papel.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EventosSegurancaTab } from '../EventosSegurancaTab';

type Chamada = [string, unknown[]];

const mocks = vi.hoisted(() => ({
  chamadas: [] as Array<[string, unknown[]]>,
  resposta: {
    data: [] as unknown[],
    error: null as { message: string } | null,
    count: 0 as number | null,
  },
  auth: { isAdminGlobal: true },
  mascarar: false,
}));

if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}

vi.mock('@/hooks/useIpMaskPreference', () => ({
  useIpMaskPreference: () => ({ enabled: mocks.mascarar }),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));

vi.mock('@/integrations/supabase/client', () => {
  const metodos = ['select', 'order', 'range', 'limit', 'eq', 'gte', 'lte', 'ilike'];
  return {
    supabase: {
      from: (tabela: string) => {
        const q: Record<string, unknown> = {};
        mocks.chamadas.push(['from', [tabela]]);
        for (const m of metodos) {
          q[m] = (...args: unknown[]) => {
            mocks.chamadas.push([m, args]);
            return q;
          };
        }
        q.then = (resolve: (v: unknown) => unknown) =>
          Promise.resolve(mocks.resposta).then(resolve);
        return q;
      },
    },
  };
});

const evento = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  event_type: 'login_falhou',
  user_id: 'u1',
  user_email: 'ana@promo.com',
  ip_address: '200.10.20.30',
  user_agent: 'Mozilla/5.0',
  metadata: { tentativas: 3, origem: { pais: 'BR' } },
  severity: 'warning',
  created_at: '2026-11-16T12:44:00Z',
  ...over,
});

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <EventosSegurancaTab />
    </QueryClientProvider>
  );
}

const chamadasDe = (metodo: string): Chamada[] => mocks.chamadas.filter(([m]) => m === metodo);

beforeEach(() => {
  mocks.chamadas = [];
  mocks.resposta = { data: [], error: null, count: 0 };
  mocks.auth = { isAdminGlobal: true };
  mocks.mascarar = false;
});

describe('EventosSegurancaTab', () => {
  it('lista eventos com tipo, severidade, e-mail e IP, e consulta a tabela certa paginada', async () => {
    mocks.resposta = { data: [evento()], error: null, count: 1 };
    renderizar();
    expect(await screen.findByText('login_falhou')).toBeInTheDocument();
    expect(screen.getByText('warning')).toBeInTheDocument();
    expect(screen.getByText('ana@promo.com')).toBeInTheDocument();
    expect(screen.getByText('200.10.20.30')).toBeInTheDocument();
    expect(chamadasDe('from').some(([, a]) => a[0] === 'security_audit_logs')).toBe(true);
    expect(chamadasDe('range').some(([, a]) => a[0] === 0 && a[1] === 19)).toBe(true);
    expect(chamadasDe('order')[0][1]).toEqual(['created_at', { ascending: false }]);
  });

  it('estado vazio explica que a tabela está vazia e que ninguém grava nela', async () => {
    renderizar();
    expect(await screen.findByText('Nenhum evento de segurança registrado.')).toBeInTheDocument();
    expect(screen.getByText(/nenhuma parte do sistema grava eventos nela/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('mostra o erro da consulta e permite tentar de novo', async () => {
    const user = userEvent.setup();
    mocks.resposta = { data: [], error: { message: 'permission denied' }, count: null };
    renderizar();
    expect(
      await screen.findByText(/Falha ao ler os eventos de segurança: permission denied/)
    ).toBeInTheDocument();
    mocks.resposta = { data: [evento()], error: null, count: 1 };
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('login_falhou')).toBeInTheDocument();
  });

  it('envia e-mail (com curingas escapados), severidade e período como filtros', async () => {
    const user = userEvent.setup();
    mocks.resposta = { data: [evento()], error: null, count: 1 };
    renderizar();
    await screen.findByText('login_falhou');

    await user.type(screen.getByLabelText('Buscar por e-mail'), 'a_b%');
    await waitFor(() =>
      expect(
        chamadasDe('ilike').some(([, a]) => a[0] === 'user_email' && a[1] === '%a\\_b\\%%')
      ).toBe(true)
    );

    await user.click(screen.getByLabelText('Filtrar por severidade'));
    await user.click(await screen.findByRole('option', { name: 'critical' }));
    await waitFor(() =>
      expect(chamadasDe('eq').some(([, a]) => a[0] === 'severity' && a[1] === 'critical')).toBe(
        true
      )
    );

    await user.type(screen.getByLabelText('Período: de'), '2026-11-01');
    await user.type(screen.getByLabelText('Período: até'), '2026-11-30');
    await waitFor(() => {
      expect(chamadasDe('gte').some(([, a]) => a[0] === 'created_at')).toBe(true);
      expect(chamadasDe('lte').some(([, a]) => a[0] === 'created_at')).toBe(true);
    });
  });

  it('filtro sem resultado mostra mensagem própria e "Limpar filtros" restaura', async () => {
    const user = userEvent.setup();
    renderizar();
    await user.type(screen.getByLabelText('Buscar por e-mail'), 'zzz');
    expect(
      await screen.findByText('Nenhum evento encontrado com os filtros atuais.')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(await screen.findByText('Nenhum evento de segurança registrado.')).toBeInTheDocument();
    expect(screen.getByLabelText('Buscar por e-mail')).toHaveValue('');
  });

  it('pagina no servidor usando o total retornado', async () => {
    const user = userEvent.setup();
    mocks.resposta = { data: [evento()], error: null, count: 45 };
    renderizar();
    await screen.findByText('login_falhou');
    expect(screen.getByText(/de 45 itens/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    await waitFor(() =>
      expect(chamadasDe('range').some(([, a]) => a[0] === 20 && a[1] === 39)).toBe(true)
    );
  });

  it('abre o detalhe com metadata legível e fecha', async () => {
    const user = userEvent.setup();
    mocks.resposta = { data: [evento()], error: null, count: 1 };
    renderizar();
    await user.click(
      await screen.findByRole('button', { name: 'Ver detalhe do evento login_falhou' })
    );
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText('tentativas')).toBeInTheDocument();
    expect(within(dialogo).getByText('3')).toBeInTheDocument();
    expect(within(dialogo).getByText('origem')).toBeInTheDocument();
    expect(within(dialogo).getByText(/"pais": "BR"/)).toBeInTheDocument();
    expect(within(dialogo).getByText('Mozilla/5.0')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('metadata vazio informa que não há metadata', async () => {
    const user = userEvent.setup();
    mocks.resposta = { data: [evento({ metadata: {} })], error: null, count: 1 };
    renderizar();
    await user.click(await screen.findByRole('button', { name: /Ver detalhe/ }));
    expect(await screen.findByText('Sem metadata neste evento.')).toBeInTheDocument();
  });

  it('mascara o IP quando a preferência está ativa', async () => {
    mocks.mascarar = true;
    mocks.resposta = { data: [evento()], error: null, count: 1 };
    renderizar();
    expect(await screen.findByText('200.10.*.*')).toBeInTheDocument();
  });

  it('não admin global: não renderiza nada e não consulta a tabela', () => {
    mocks.auth = { isAdminGlobal: false };
    const { container } = renderizar();
    expect(container).toBeEmptyDOMElement();
    expect(chamadasDe('from')).toHaveLength(0);
  });
});
