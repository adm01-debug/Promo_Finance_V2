import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const insert = vi.fn(async (_row: Record<string, unknown>) => ({ error: null }));
const from = vi.fn(() => ({ insert }));
const getUser = vi.fn(async () => ({ data: { user: { id: 'user-1' } } }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from, auth: { getUser } },
}));

const logger = { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() };
vi.mock('@/lib/logger', () => ({ logger }));

type Mod = typeof import('../task-funnel');

async function carregar(): Promise<Mod> {
  vi.resetModules();
  return import('../task-funnel');
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// setup.ts troca o storage por vi.fn() sem estado: backing map por teste.
let store: Record<string, string> = {};
let relogio = 1000;
let spyNow: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  store = {};
  vi.mocked(sessionStorage.getItem).mockImplementation((k: string) => store[k] ?? null);
  vi.mocked(sessionStorage.setItem).mockImplementation((k: string, v: string) => {
    store[k] = String(v);
  });
  vi.mocked(sessionStorage.removeItem).mockImplementation((k: string) => {
    delete store[k];
  });
  insert.mockClear().mockResolvedValue({ error: null });
  from.mockClear();
  getUser.mockClear().mockResolvedValue({ data: { user: { id: 'user-1' } } });
  Object.values(logger).forEach((f) => f.mockClear());
  relogio = 1000;
  spyNow = vi.spyOn(performance, 'now').mockImplementation(() => relogio);
});

afterEach(() => {
  spyNow.mockRestore();
});

describe('iniciarTarefa (N-157)', () => {
  it('grava o evento iniciar em frontend_performance_logs com o session_id na url', async () => {
    const { iniciarTarefa } = await carregar();
    iniciarTarefa('conta_pagar_nova');
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(1));

    expect(from).toHaveBeenCalledWith('frontend_performance_logs');
    const row = insert.mock.calls[0][0];
    expect(row).toMatchObject({
      user_id: 'user-1',
      metric_name: 'task_funnel',
      rating: 'conta_pagar_nova',
      navigation_type: 'iniciar',
      value: 0,
    });
    expect(String(row.url)).toMatch(/#tf=[^#]+$/);
    const sessaoNaUrl = String(row.url).split('#tf=')[1];
    const guardado = JSON.parse(
      (store['promo:task-funnel:conta_pagar_nova'] ?? 'null') as string
    ) as { sessionId: string; inicio: number };
    expect(guardado.sessionId).toBe(sessaoNaUrl);
    expect(guardado.inicio).toBe(1000);
  });

  it('não reinicia a mesma tentativa em re-render/StrictMode', async () => {
    const { iniciarTarefa } = await carregar();
    iniciarTarefa('aprovacao');
    relogio = 1400;
    iniciarTarefa('aprovacao');
    await flush();

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0][0]).toMatchObject({ navigation_type: 'iniciar', value: 0 });
  });
});

describe('concluirTarefa (N-157)', () => {
  it('envia a duração até concluir com o mesmo session_id do início e limpa o storage', async () => {
    const { iniciarTarefa, concluirTarefa } = await carregar();
    iniciarTarefa('conta_receber_nova');
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    const urlInicio = String(insert.mock.calls[0][0].url);

    relogio = 3450;
    const duracao = concluirTarefa('conta_receber_nova');
    expect(duracao).toBe(2450);
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(2));

    const row = insert.mock.calls[1][0];
    expect(row).toMatchObject({
      metric_name: 'task_funnel',
      rating: 'conta_receber_nova',
      navigation_type: 'concluir',
      value: 2450,
    });
    expect(row.url).toBe(urlInicio);
    expect(store['promo:task-funnel:conta_receber_nova']).toBeUndefined();
  });

  it('sem início válido não grava nada e devolve null', async () => {
    const { concluirTarefa } = await carregar();
    expect(concluirTarefa('conciliacao')).toBeNull();
    await flush();
    expect(getUser).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('descarta tentativa acima de 2 horas (aba hibernada)', async () => {
    const { iniciarTarefa, concluirTarefa } = await carregar();
    iniciarTarefa('aprovacao');
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(1));

    relogio = 1000 + 2 * 60 * 60 * 1000 + 1;
    expect(concluirTarefa('aprovacao')).toBeNull();
    await flush();
    expect(insert).toHaveBeenCalledTimes(1);
    expect(store['promo:task-funnel:aprovacao']).toBeUndefined();
  });

  it('depois de expirada, um novo iniciar gera outro session_id', async () => {
    const { iniciarTarefa } = await carregar();
    iniciarTarefa('conciliacao');
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    const primeiro = JSON.parse((store['promo:task-funnel:conciliacao'] ?? 'null') as string) as {
      sessionId: string;
      inicio: number;
    };

    relogio = 1000 + 2 * 60 * 60 * 1000 + 1;
    iniciarTarefa('conciliacao');
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(2));
    const segundo = JSON.parse((store['promo:task-funnel:conciliacao'] ?? 'null') as string) as {
      sessionId: string;
      inicio: number;
    };

    expect(segundo.sessionId).not.toBe(primeiro.sessionId);
    expect(segundo.inicio).toBe(relogio);
  });
});

describe('abandonarTarefa (N-157)', () => {
  it('envia abandono com a duração e limpa o storage', async () => {
    const { iniciarTarefa, abandonarTarefa } = await carregar();
    iniciarTarefa('conta_pagar_nova');
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(1));

    relogio = 1750;
    expect(abandonarTarefa('conta_pagar_nova')).toBe(750);
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(2));

    expect(insert.mock.calls[1][0]).toMatchObject({
      rating: 'conta_pagar_nova',
      navigation_type: 'abandonar',
      value: 750,
    });
    expect(store['promo:task-funnel:conta_pagar_nova']).toBeUndefined();
  });

  it('sem início válido não grava nada', async () => {
    const { abandonarTarefa } = await carregar();
    expect(abandonarTarefa('conta_pagar_nova')).toBeNull();
    await flush();
    expect(insert).not.toHaveBeenCalled();
  });
});

describe('resiliência do funil (N-157)', () => {
  it('usuário anônimo não chama o banco (RLS exige autenticação)', async () => {
<<<<<<< HEAD
    getUser.mockResolvedValue({ data: { user: null } } as never);
=======
    getUser.mockResolvedValue({ data: { user: null } });
>>>>>>> a3c593e95 (feat(telemetria): recupera funil de tarefas-nucleo (N-157) e fila offline (UX-04))
    const { iniciarTarefa, concluirTarefa } = await carregar();
    iniciarTarefa('aprovacao');
    await flush();
    relogio = 1500;
    expect(concluirTarefa('aprovacao')).toBe(500);
    await flush();
    expect(insert).not.toHaveBeenCalled();
  });

  it('falha no insert não quebra o fluxo e devolve a duração', async () => {
    insert.mockRejectedValueOnce(new Error('rede'));
    const { iniciarTarefa, concluirTarefa } = await carregar();
    iniciarTarefa('conciliacao');
    await flush();
    relogio = 2000;
    expect(concluirTarefa('conciliacao')).toBe(1000);
    await flush();
    expect(logger.warn).toHaveBeenCalled();
  });

  it('não lança quando o sessionStorage está indisponível', async () => {
    vi.mocked(sessionStorage.getItem).mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.mocked(sessionStorage.setItem).mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const { iniciarTarefa, concluirTarefa } = await carregar();
    expect(() => iniciarTarefa('aprovacao')).not.toThrow();
    expect(concluirTarefa('aprovacao')).toBeNull();
  });

  it('ignora tentativa com JSON inválido no storage', async () => {
    store['promo:task-funnel:aprovacao'] = '{nao-json';
    const { concluirTarefa } = await carregar();
    expect(concluirTarefa('aprovacao')).toBeNull();
    await flush();
    expect(insert).not.toHaveBeenCalled();
  });
});
