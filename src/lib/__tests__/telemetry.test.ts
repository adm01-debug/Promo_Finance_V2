import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Metric } from 'web-vitals';

const insert = vi.fn(async (_rows: Record<string, unknown>[]) => ({ error: null }));
const from = vi.fn(() => ({ insert }));
const getUser = vi.fn(async () => ({ data: { user: { id: 'user-1' } } }));
const onAuthStateChange = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from, auth: { getUser, onAuthStateChange } },
}));

vi.mock('@/config/env', () => ({
  env: {
    SUPABASE_URL: 'https://proj.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'chave-publica',
  },
}));

const logger = { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() };
vi.mock('@/lib/logger', () => ({ logger }));

const vitals = {
  onCLS: vi.fn(),
  onINP: vi.fn(),
  onLCP: vi.fn(),
  onFCP: vi.fn(),
  onTTFB: vi.fn(),
};
vi.mock('web-vitals', () => vitals);

type Mod = typeof import('../telemetry');

async function carregar(): Promise<Mod> {
  vi.resetModules();
  return import('../telemetry');
}

function metrica(over: Partial<Metric> = {}): Metric {
  return {
    name: 'LCP',
    value: 1234,
    rating: 'good',
    delta: 1234,
    id: 'v1-1',
    entries: [],
    navigationType: 'navigate',
    ...over,
  } as Metric;
}

beforeEach(() => {
  vi.useFakeTimers();
  insert.mockClear();
  from.mockClear();
  getUser.mockClear().mockResolvedValue({ data: { user: { id: 'user-1' } } });
  onAuthStateChange.mockClear();
  Object.values(vitals).forEach((f) => f.mockClear());
  Object.values(logger).forEach((f) => f.mockClear());
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true }))
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sanitizeBreadcrumbData', () => {
  it('devolve undefined quando não há dado', async () => {
    const { sanitizeBreadcrumbData } = await carregar();
    expect(sanitizeBreadcrumbData(undefined)).toBeUndefined();
  });

  it('redige as chaves de URL conhecidas, em qualquer caixa', async () => {
    const { sanitizeBreadcrumbData } = await carregar();
    expect(
      sanitizeBreadcrumbData({
        from: '/convite/tok',
        TO: '/contador/tok?x=1',
        pathname: '/clientes?busca=111',
        Redirect: '%2Fconvite%2Ftok',
      })
    ).toEqual({
      from: '/convite/[redacted]',
      TO: '/contador/[redacted]',
      pathname: '/clientes',
      Redirect: '/convite/[redacted]',
    });
  });

  it('redige dentro de listas e objetos sob chave de URL', async () => {
    const { sanitizeBreadcrumbData } = await carregar();
    expect(
      sanitizeBreadcrumbData({
        url: ['/convite/a', 7, null],
        state: { to: '/contador/b' },
      })
    ).toEqual({
      url: ['/convite/[redacted]', 7, null],
      state: { to: '/contador/[redacted]' },
    });
  });

  it('não toca em string de chave comum, mas desce em container aninhado', async () => {
    const { sanitizeBreadcrumbData } = await carregar();
    expect(
      sanitizeBreadcrumbData({
        titulo: 'Relatório ? com interrogação',
        context: { url: '/convite/tok' },
        lista: [{ path: '/contador/tok' }, 3],
        nulo: null,
        numero: 42,
        bool: true,
      })
    ).toEqual({
      titulo: 'Relatório ? com interrogação',
      context: { url: '/convite/[redacted]' },
      lista: [{ path: '/contador/[redacted]' }, 3],
      nulo: null,
      numero: 42,
      bool: true,
    });
  });
});

describe('addBreadcrumb e reportError', () => {
  it('anexa os breadcrumbs sanitizados ao erro enfileirado', async () => {
    const mod = await carregar();
    mod.addBreadcrumb('navegou', { to: '/convite/tok' });
    mod.reportError({ message: 'erro em /contador/tok', severity: 'warning' });

    await vi.advanceTimersByTimeAsync(2000);

    expect(from).toHaveBeenCalledWith('frontend_error_logs');
    const rows = insert.mock.calls[0][0] as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0].error_message).toBe('erro em /contador/[redacted]');
    expect(rows[0].severity).toBe('warning');
    expect(rows[0].user_id).toBe('user-1');
    const meta = rows[0].metadata as { breadcrumbs: { message: string; data: unknown }[] };
    expect(meta.breadcrumbs[0]).toMatchObject({
      message: 'navegou',
      data: { to: '/convite/[redacted]' },
    });
  });

  it('mantém no máximo 20 breadcrumbs, descartando os mais antigos', async () => {
    const mod = await carregar();
    for (let i = 0; i < 25; i++) mod.addBreadcrumb(`passo-${i}`);
    mod.reportError({ message: 'x' });
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as { metadata: { breadcrumbs: { message: string }[] } }[];
    const bc = rows[0].metadata.breadcrumbs;
    expect(bc).toHaveLength(20);
    expect(bc[0].message).toBe('passo-5');
    expect(bc[19].message).toBe('passo-24');
  });

  it('limita a fila de erros a 50, descartando o mais antigo', async () => {
    const mod = await carregar();
    for (let i = 0; i < 55; i++) mod.reportError({ message: `erro-${i}` });
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as { error_message: string }[];
    expect(rows).toHaveLength(50);
    expect(rows[0].error_message).toBe('erro-5');
  });

  it('usa severity "error" e a URL da página como padrão, e trunca mensagem e stack', async () => {
    const mod = await carregar();
    mod.reportError({ message: 'a'.repeat(2500), stack: 'b'.repeat(9000) });
    await vi.advanceTimersByTimeAsync(2000);
    const row = (insert.mock.calls[0][0] as Record<string, unknown>[])[0];
    expect(row.severity).toBe('error');
    expect((row.error_message as string).length).toBe(2000);
    expect((row.error_stack as string).length).toBe(8000);
    expect(row.url).toBe(`${window.location.origin}${window.location.pathname}`);
    expect(row.user_agent).toBe(navigator.userAgent);
  });

  it('guarda stack nulo quando o payload não traz stack', async () => {
    const mod = await carregar();
    mod.reportError({ message: 'sem stack' });
    await vi.advanceTimersByTimeAsync(2000);
    const row = (insert.mock.calls[0][0] as Record<string, unknown>[])[0];
    expect(row.error_stack).toBeNull();
  });

  it('sanitiza URL absoluta de rota sensível e cai para a página em URL inválida', async () => {
    const mod = await carregar();
    mod.reportError({ message: 'a', url: 'https://app.local/convite/tok?x=1' });
    mod.reportError({ message: 'b', url: 'nao-e-url' });
    mod.reportError({ message: 'c', url: 'https://app.local/CONTADOR%2Ftok/extra' });
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as { url: string }[];
    expect(rows[0].url).toBe('https://app.local/convite/[redacted]');
    expect(rows[1].url).toBe(`${window.location.origin}${window.location.pathname}`);
    expect(rows[2].url).toBe('https://app.local/CONTADOR/[redacted]');
  });

  it('agrupa os reports no mesmo flush por causa do debounce', async () => {
    const mod = await carregar();
    mod.reportError({ message: '1' });
    await vi.advanceTimersByTimeAsync(1000);
    mod.reportError({ message: '2' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(insert).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0][0]).toHaveLength(2);
  });

  it('descarta a fila quando ninguém está autenticado', async () => {
    getUser.mockResolvedValue({ data: { user: null } } as never);
    const mod = await carregar();
    mod.reportError({ message: 'anonimo' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(insert).not.toHaveBeenCalled();

    getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mod.reportError({ message: 'depois' });
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as { error_message: string }[];
    expect(rows.map((r) => r.error_message)).toEqual(['depois']);
  });

  it('registra aviso e não propaga quando o insert explode', async () => {
    insert.mockRejectedValueOnce(new Error('rede caiu'));
    const mod = await carregar();
    mod.reportError({ message: 'x' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(logger.warn).toHaveBeenCalledWith(
      '[telemetry] Exceção ao enviar batches:',
      expect.any(Error)
    );
  });
});

describe('initTelemetry', () => {
  it('assina error, unhandledrejection, beforeunload, web-vitals e auth', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    expect(vitals.onCLS).toHaveBeenCalledTimes(1);
    expect(vitals.onINP).toHaveBeenCalledTimes(1);
    expect(vitals.onLCP).toHaveBeenCalledTimes(1);
    expect(vitals.onFCP).toHaveBeenCalledTimes(1);
    expect(vitals.onTTFB).toHaveBeenCalledTimes(1);
    expect(onAuthStateChange).toHaveBeenCalledTimes(1);
    expect(logger.info).toHaveBeenCalledWith('[telemetry] Inicializado com Web Vitals');
  });

  it('é idempotente', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    mod.initTelemetry();
    expect(vitals.onCLS).toHaveBeenCalledTimes(1);
  });

  it('avisa e segue quando o registro de web-vitals falha', async () => {
    vitals.onCLS.mockImplementationOnce(() => {
      throw new Error('sem suporte');
    });
    const mod = await carregar();
    mod.initTelemetry();
    expect(logger.warn).toHaveBeenCalledWith(
      '[telemetry] Erro ao registrar web-vitals:',
      expect.any(Error)
    );
    // continua assinando o resto
    expect(onAuthStateChange).toHaveBeenCalledTimes(1);
  });

  it('enfileira o erro global de window com linha, coluna e filename', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    const erro = new Error('estourou');
    window.dispatchEvent(
      Object.assign(new Event('error'), {
        message: 'estourou',
        error: erro,
        filename: 'https://app.local/convite/tok/app.js',
        lineno: 10,
        colno: 5,
      })
    );
    await vi.advanceTimersByTimeAsync(2000);
    const row = (insert.mock.calls[0][0] as Record<string, unknown>[])[0];
    expect(row.error_message).toBe('estourou');
    expect(row.url).toBe('https://app.local/convite/[redacted]');
    expect(row.metadata).toMatchObject({ lineno: 10, colno: 5 });
  });

  it('usa "Unknown error" quando o evento de erro não traz mensagem', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    window.dispatchEvent(Object.assign(new Event('error'), { message: '' }));
    await vi.advanceTimersByTimeAsync(2000);
    const row = (insert.mock.calls[0][0] as Record<string, unknown>[])[0];
    expect(row.error_message).toBe('Unknown error');
  });

  it('enfileira unhandledrejection de Error e de valor solto', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    window.dispatchEvent(
      Object.assign(new Event('unhandledrejection'), { reason: new Error('promessa') })
    );
    window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'texto' }));
    window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: null }));
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as Record<string, unknown>[];
    expect(rows.map((r) => r.error_message)).toEqual(['promessa', 'texto', 'Unhandled rejection']);
    expect(rows[0].error_stack).toEqual(expect.any(String));
    expect(rows[1].error_stack).toBeNull();
    expect(rows[0].metadata).toMatchObject({ type: 'unhandledrejection' });
  });

  it('envia as métricas de Web Vitals na tabela de performance', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    const reportMetric = vitals.onLCP.mock.calls[0]?.[0] as (m: Metric) => void;
    reportMetric(metrica({ name: 'LCP', value: 2500, rating: 'needs-improvement' }));
    reportMetric(metrica({ name: 'CLS', value: 0.05, navigationType: undefined }));
    await vi.advanceTimersByTimeAsync(2000);
    expect(from).toHaveBeenCalledWith('frontend_performance_logs');
    const rows = insert.mock.calls[0][0] as Record<string, unknown>[];
    expect(rows[0]).toMatchObject({
      metric_name: 'LCP',
      value: 2500,
      rating: 'needs-improvement',
      navigation_type: 'navigate',
      user_id: 'user-1',
    });
    expect(rows[1].navigation_type).toBe('navigate');
  });

  it('limita a fila de métricas a 50', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    const reportMetric = vitals.onLCP.mock.calls[0]?.[0] as (m: Metric) => void;
    for (let i = 0; i < 55; i++) reportMetric(metrica({ id: `v1-${i}`, value: i }));
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as { value: number }[];
    expect(rows).toHaveLength(50);
    expect(rows[0].value).toBe(5);
  });
});

describe('flush no beforeunload (keepalive)', () => {
  async function iniciado() {
    const mod = await carregar();
    mod.initTelemetry();
    return mod;
  }

  function autenticar(token: string | null, userId = 'user-9') {
    const handler = onAuthStateChange.mock.calls[0]?.[0] as (e: string, s: unknown) => void;
    handler('SIGNED_IN', token ? { access_token: token, user: { id: userId } } : null);
  }

  it('não faz request nenhum quando as filas estão vazias', async () => {
    await iniciado();
    autenticar('tok');
    window.dispatchEvent(new Event('beforeunload'));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('não envia nada sem access token em cache', async () => {
    const mod = await iniciado();
    autenticar(null);
    mod.reportError({ message: 'x' });
    window.dispatchEvent(new Event('beforeunload'));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('posta erros com keepalive, apikey e bearer do token em cache', async () => {
    const mod = await iniciado();
    autenticar('tok-123');
    mod.reportError({ message: 'no unload' });
    window.dispatchEvent(new Event('beforeunload'));

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit & { headers: Record<string, string> },
    ];
    expect(url).toBe('https://proj.supabase.co/rest/v1/frontend_error_logs');
    expect(init.keepalive).toBe(true);
    expect(init.headers.apikey).toBe('chave-publica');
    expect(init.headers.authorization).toBe('Bearer tok-123');
    expect(init.headers.prefer).toBe('return=minimal');
    const body = JSON.parse(init.body as string) as { user_id: string }[];
    expect(body[0].user_id).toBe('user-9');
  });

  it('posta também as métricas quando sobra orçamento', async () => {
    const mod = await iniciado();
    autenticar('tok');
    const reportMetric = vitals.onLCP.mock.calls[0]?.[0] as (m: Metric) => void;
    reportMetric(metrica());
    mod.reportError({ message: 'curto' });
    window.dispatchEvent(new Event('beforeunload'));
    const urls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(urls).toEqual([
      'https://proj.supabase.co/rest/v1/frontend_error_logs',
      'https://proj.supabase.co/rest/v1/frontend_performance_logs',
    ]);
  });

  it('respeita o orçamento de 60 KiB e deixa o excedente na fila', async () => {
    const mod = await iniciado();
    autenticar('tok');
    // Cada erro tem ~2 KB de mensagem; 60 deles passam de 60 KB.
    for (let i = 0; i < 60; i++) mod.reportError({ message: `${i}-${'x'.repeat(2000)}` });
    window.dispatchEvent(new Event('beforeunload'));

    const init = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1] as RequestInit;
    const enviados = JSON.parse(init.body as string) as unknown[];
    expect(enviados.length).toBeGreaterThan(0);
    expect(enviados.length).toBeLessThan(60);
    expect(new TextEncoder().encode(init.body as string).length).toBeLessThanOrEqual(60_000);

    // o que não entrou continua na fila: um segundo unload envia mais
    (fetch as unknown as ReturnType<typeof vi.fn>).mockClear();
    window.dispatchEvent(new Event('beforeunload'));
    expect(fetch).toHaveBeenCalled();
  });

  it('engole falha de rede do keepalive', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline')))
    );
    const mod = await iniciado();
    autenticar('tok');
    mod.reportError({ message: 'x' });
    expect(() => window.dispatchEvent(new Event('beforeunload'))).not.toThrow();
  });
});

describe('eventos de navegação (N-151/N-152)', () => {
  it('envia nav_page_view com rótulo, permanência arredondada e tipo de navegação', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    mod.reportNavEvent('nav_page_view', {
      from: '/contas-pagar',
      routeLabel: 'Contas a Pagar',
      duracaoMs: 1234.6,
      navType: 'PUSH',
    });
    await vi.advanceTimersByTimeAsync(2000);
    expect(from).toHaveBeenCalledWith('frontend_performance_logs');
    const rows = insert.mock.calls[0][0] as Record<string, unknown>[];
    expect(rows[0]).toMatchObject({
      user_id: 'user-1',
      metric_name: 'nav_page_view',
      value: 1235,
      rating: 'Contas a Pagar',
      navigation_type: 'PUSH',
    });
    expect(rows[0].url).toBe(`${window.location.origin}/contas-pagar`);
  });

  it('envia nav_back com método do Voltar e origem (in_app x rota-pai)', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    mod.reportNavEvent('nav_back', { from: '/clientes', method: 'swipe', inApp: true });
    mod.reportNavEvent('nav_back', { from: '/clientes', method: 'button', inApp: false });
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as Record<string, unknown>[];
    expect(rows[0]).toMatchObject({
      metric_name: 'nav_back',
      value: 0,
      rating: 'swipe',
      navigation_type: 'in_app',
    });
    expect(rows[1]).toMatchObject({ rating: 'button', navigation_type: 'parent' });
  });

  it('redige rota sensível e normaliza UUID no path para :id (N-154)', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    mod.reportNavEvent('nav_page_view', { from: '/convite/token-secreto', duracaoMs: 10 });
    mod.reportNavEvent('nav_page_view', {
      from: '/admin/insights-ia/anomalia/123e4567-e89b-12d3-a456-426614174000',
      duracaoMs: 10,
    });
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as { url: string }[];
    expect(rows[0].url).toBe(`${window.location.origin}/convite/[redacted]`);
    expect(rows[1].url).toBe(`${window.location.origin}/admin/insights-ia/anomalia/:id`);
  });

  it('descarta os eventos de navegação quando ninguém está autenticado', async () => {
<<<<<<< HEAD
    getUser.mockResolvedValue({ data: { user: null } } as never);
=======
    getUser.mockResolvedValue({ data: { user: null } });
>>>>>>> 9a3c51761 (feat(telemetria): KPIs de navegacao por rota e Voltar (N-151/N-152))
    const mod = await carregar();
    mod.initTelemetry();
    mod.reportNavEvent('nav_page_view', { from: '/contas-pagar', duracaoMs: 5 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(insert).not.toHaveBeenCalled();
    // a fila foi esvaziada: um novo intervalo sem eventos não chama o auth
    getUser.mockClear();
    await vi.advanceTimersByTimeAsync(5000);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('limita a fila de eventos de navegação a 50, descartando o mais antigo', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    for (let i = 0; i < 55; i++) {
      mod.reportNavEvent('nav_page_view', { from: `/rota-${i}`, duracaoMs: i });
    }
    await vi.advanceTimersByTimeAsync(2000);
    const rows = insert.mock.calls[0][0] as { value: number }[];
    expect(rows).toHaveLength(50);
    expect(rows[0].value).toBe(5);
  });

  it('envia eventos de navegação no keepalive do beforeunload', async () => {
    const mod = await carregar();
    mod.initTelemetry();
    const handler = onAuthStateChange.mock.calls[0]?.[0] as (e: string, s: unknown) => void;
    handler('SIGNED_IN', { access_token: 'tok-nav', user: { id: 'user-9' } });
    mod.reportNavEvent('nav_back', { from: '/contas-pagar', method: 'button', inApp: true });
    window.dispatchEvent(new Event('beforeunload'));
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://proj.supabase.co/rest/v1/frontend_performance_logs');
    expect(init.keepalive).toBe(true);
    const body = JSON.parse(init.body as string) as Record<string, unknown>[];
    expect(body[0]).toMatchObject({
      metric_name: 'nav_back',
      rating: 'button',
      navigation_type: 'in_app',
      user_id: 'user-9',
    });
  });
});
