import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// O módulo guarda `sentryInitialized` em escopo de módulo, então cada bloco que
// depende desse estado reimporta com `vi.resetModules()`.
const sentry = {
  init: vi.fn(),
  getClient: vi.fn(() => ({ name: 'client' }) as unknown),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
  setUser: vi.fn(),
  addBreadcrumb: vi.fn(),
};

vi.mock('@sentry/react', () => sentry);

type Mod = typeof import('../error-tracking');

async function carregar(): Promise<Mod> {
  vi.resetModules();
  return import('../error-tracking');
}

/** Devolve o módulo já com o Sentry inicializado e as opções passadas ao init. */
async function carregarInicializado() {
  const mod = await carregar();
  mod.initSentry('https://chave@o1.ingest.sentry.io/1', 'production');
  const opts = sentry.init.mock.calls.at(-1)![0] as {
    beforeSend: (e: Record<string, unknown>) => unknown;
    beforeSendSpan: (s: Record<string, unknown>) => unknown;
    beforeSendTransaction: (e: Record<string, unknown>) => unknown;
    beforeBreadcrumb: (b: Record<string, unknown>) => Record<string, unknown> | null;
    integrations?: unknown;
    dataCollection: Record<string, unknown>;
    tracesSampleRate: number;
    replaysSessionSampleRate: number;
    replaysOnErrorSampleRate: number;
  };
  return { mod, opts };
}

beforeEach(() => {
  sentry.init.mockClear();
  sentry.getClient.mockClear().mockReturnValue({ name: 'client' });
  sentry.captureException.mockClear();
  sentry.captureMessage.mockClear();
  sentry.setUser.mockClear();
  sentry.addBreadcrumb.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('redactPath', () => {
  it('mascara o token de /convite/ e /contador/, em qualquer caixa', async () => {
    const { redactPath } = await carregar();
    expect(redactPath('/portal/tok-cliente')).toBe('/portal/[redacted]');
    expect(redactPath('/convite/abc123')).toBe('/convite/[redacted]');
    expect(redactPath('/contador/XYZ-999')).toBe('/contador/[redacted]');
    expect(redactPath('/CONVITE/abc')).toBe('/CONVITE/[redacted]');
  });

  it('remove query string e fragmento por completo', async () => {
    const { redactPath } = await carregar();
    expect(redactPath('/clientes?busca=123.456.789-00')).toBe('/clientes');
    expect(redactPath('/relatorio#secao-2')).toBe('/relatorio');
    expect(redactPath('/x?a=1#b')).toBe('/x');
  });

  it('decodifica URL-encoding antes de mascarar', async () => {
    const { redactPath } = await carregar();
    expect(redactPath('/login?redirect=%2Fconvite%2Fsegredo')).toBe('/login');
    expect(redactPath('%2Fconvite%2Fsegredo')).toBe('/convite/[redacted]');
  });

  it('não quebra em percent-encoding inválido', async () => {
    const { redactPath } = await carregar();
    expect(redactPath('/convite/%ZZ-token')).toBe('/convite/[redacted]');
  });

  it('preserva o que não é token nem query', async () => {
    const { redactPath } = await carregar();
    expect(redactPath('/contas-pagar/123')).toBe('/contas-pagar/123');
    expect(redactPath('')).toBe('');
  });

  it('mantém o segmento seguinte ao token quando existe', async () => {
    const { redactPath } = await carregar();
    expect(redactPath('/convite/abc/aceitar')).toBe('/convite/[redacted]/aceitar');
  });
});

describe('errorTracker — fallback de console sem Sentry inicializado', () => {
  it('captureException escreve o erro e o contexto no console', async () => {
    const { errorTracker } = await carregar();
    const erro = new Error('falhou');
    errorTracker.captureException(erro, { userId: 'u1' });
    expect(console.error).toHaveBeenCalledWith('[ErrorTracker] Exception:', erro);
    expect(console.error).toHaveBeenCalledWith('[ErrorTracker] Context:', { userId: 'u1' });
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it('captureException sem contexto não escreve a linha de contexto', async () => {
    const { errorTracker } = await carregar();
    errorTracker.captureException(new Error('x'));
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('captureMessage escolhe error/warn/info conforme o nível', async () => {
    const { errorTracker } = await carregar();
    errorTracker.captureMessage('grave', 'error');
    errorTracker.captureMessage('atencao', 'warning');
    errorTracker.captureMessage('nota', 'info');
    errorTracker.captureMessage('padrao');
    expect(console.error).toHaveBeenCalledWith('[ErrorTracker] ERROR: grave');
    expect(console.warn).toHaveBeenCalledWith('[ErrorTracker] WARNING: atencao');
    expect(console.info).toHaveBeenCalledWith('[ErrorTracker] INFO: nota');
    expect(console.info).toHaveBeenCalledWith('[ErrorTracker] INFO: padrao');
    expect(sentry.captureMessage).not.toHaveBeenCalled();
  });

  it('setUser e addBreadcrumb não chamam o SDK', async () => {
    const { errorTracker } = await carregar();
    errorTracker.setUser({ id: 'u1', email: 'a@b.c' });
    errorTracker.setUser(null);
    errorTracker.addBreadcrumb({ category: 'nav', message: 'foi' });
    expect(sentry.setUser).not.toHaveBeenCalled();
    expect(sentry.addBreadcrumb).not.toHaveBeenCalled();
  });
});

describe('errorTracker — com Sentry inicializado', () => {
  it('delega captureException com user, extra e tags', async () => {
    const { mod } = await carregarInicializado();
    const erro = new Error('boom');
    mod.errorTracker.captureException(erro, {
      userId: 'u1',
      email: 'a@b.c',
      extra: { k: 1 },
      tags: { t: 'v' },
    });
    expect(sentry.captureException).toHaveBeenCalledWith(erro, {
      user: { id: 'u1' },
      extra: { k: 1 },
      tags: { t: 'v' },
    });
  });

  it('omite user quando não há userId', async () => {
    const { mod } = await carregarInicializado();
    mod.errorTracker.captureException(new Error('x'), { tags: { t: 'v' } });
    expect(sentry.captureException.mock.calls[0][1]).toMatchObject({ user: undefined });
  });

  it('delega captureMessage, setUser e addBreadcrumb', async () => {
    const { mod } = await carregarInicializado();
    mod.errorTracker.captureMessage('oi', 'warning');
    mod.errorTracker.setUser({ id: 'u2', email: 'a@b.c', name: 'Maria' });
    mod.errorTracker.addBreadcrumb({ category: 'ui', message: 'clique', data: { x: 1 } });
    expect(sentry.captureMessage).toHaveBeenCalledWith('oi', 'warning');
    expect(sentry.setUser).toHaveBeenCalledWith({ id: 'u2' });
    expect(sentry.addBreadcrumb).toHaveBeenCalledWith({
      category: 'ui',
      message: 'clique',
      data: { x: 1 },
      level: 'info',
    });
  });
});

describe('withErrorTracking e reportErrorToTracker', () => {
  it('devolve o resultado quando a função não lança', async () => {
    const { withErrorTracking } = await carregar();
    const envolvida = withErrorTracking(async (a: number, b: number) => a + b);
    await expect(envolvida(2, 3)).resolves.toBe(5);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('captura o erro com os argumentos e o repropaga', async () => {
    const { withErrorTracking } = await carregar();
    const erro = new Error('falhou');
    const envolvida = withErrorTracking<[string], void>(
      async () => {
        throw erro;
      },
      { userId: 'u9' }
    );
    await expect(envolvida('arg1')).rejects.toBe(erro);
    expect(console.error).toHaveBeenCalledWith('[ErrorTracker] Context:', {
      userId: 'u9',
      extra: { args: ['arg1'] },
    });
  });

  it('reportErrorToTracker marca a tag de error boundary', async () => {
    const { reportErrorToTracker } = await carregar();
    const erro = new Error('render');
    reportErrorToTracker(erro, 'em <Foo>');
    expect(console.error).toHaveBeenCalledWith('[ErrorTracker] Context:', {
      extra: { componentStack: 'em <Foo>' },
      tags: { type: 'react-error-boundary' },
    });
  });
});

describe('initSentry', () => {
  it('não inicializa sem DSN', async () => {
    const mod = await carregar();
    mod.initSentry(undefined, 'production');
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it('inicializa uma única vez', async () => {
    const mod = await carregar();
    mod.initSentry('https://k@o1.ingest.sentry.io/1', 'production');
    mod.initSentry('https://k@o1.ingest.sentry.io/1', 'production');
    expect(sentry.init).toHaveBeenCalledTimes(1);
  });

  it('mantém o fallback de console quando o SDK não cria client (DSN inválida)', async () => {
    sentry.getClient.mockReturnValue(undefined);
    const mod = await carregar();
    mod.initSentry('dsn-torta', 'production');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('não criou um client'));
    mod.errorTracker.captureMessage('depois', 'error');
    expect(sentry.captureMessage).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith('[ErrorTracker] ERROR: depois');
  });

  it('não liga tracing nem gravação de tela e desliga toda a coleta automática', async () => {
    const { opts } = await carregarInicializado();
    expect(opts.integrations).toBeUndefined();
    expect(opts.tracesSampleRate).toBe(0);
    expect(opts.replaysSessionSampleRate).toBe(0);
    expect(opts.replaysOnErrorSampleRate).toBe(0);
    expect(opts.dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    });
  });
});

describe('initSentry — beforeSend', () => {
  it('remove request.data e extra, e redige url, referer e transaction', async () => {
    const { opts } = await carregarInicializado();
    const evento = {
      request: {
        data: { senha: '123' },
        url: '/convite/segredo?x=1',
        headers: { Referer: '/contador/tok?y=2', 'User-Agent': 'x', 'X-Num': 1 },
      },
      transaction: '/convite/segredo',
      extra: { corpo: 'dado financeiro' },
    } as Record<string, unknown>;
    const saida = opts.beforeSend(evento) as typeof evento;
    const req = saida.request as Record<string, unknown>;
    expect(req.data).toBeUndefined();
    expect(req.url).toBe('/convite/[redacted]');
    expect((req.headers as Record<string, unknown>).Referer).toBe('/contador/[redacted]');
    expect((req.headers as Record<string, unknown>)['User-Agent']).toBe('x');
    expect(saida.transaction).toBe('/convite/[redacted]');
    expect(saida.extra).toBeUndefined();
  });

  it('redige breadcrumbs de navegação e de fetch e descarta a trilha de console', async () => {
    const { opts } = await carregarInicializado();
    const evento = {
      breadcrumbs: [
        { category: 'navigation', data: { from: '/convite/a', to: '/contador/b?z=1' } },
        { category: 'fetch', data: { url: '/rest/v1/clientes?nome=ilike.*maria*' } },
        { category: 'console', message: 'saldo da Maria: 10' },
        {
          category: 'ui.click',
          message: 'div > button[type="button"][aria-label="Excluir Maria"]',
        },
        { category: 'navigation' },
      ],
    } as Record<string, unknown>;
    const saida = opts.beforeSend(evento) as {
      breadcrumbs: { data?: Record<string, unknown>; message?: string }[];
    };
    expect(saida.breadcrumbs).toHaveLength(4);
    expect(saida.breadcrumbs[0].data).toEqual({
      from: '/convite/[redacted]',
      to: '/contador/[redacted]',
    });
    expect(saida.breadcrumbs[1].data!.url).toBe('/rest/v1/clientes');
    expect(saida.breadcrumbs[2].message).toBe('div > button[type="button"]');
    expect(opts.beforeBreadcrumb({ category: 'console', message: 'x' })).toBeNull();
  });

  it('mascara dado de pessoa e financeiro em mensagem, contexts e tags e reduz o usuário ao id', async () => {
    const { opts } = await carregarInicializado();
    const saida = opts.beforeSend({
      message: 'R$ 1.234,56 de ana@x.com, CPF 123.456.789-00, CNPJ 12.345.678/0001-90',
      exception: {
        values: [{ value: 'falha em "https://x.co/rest/v1/c?nome=eq.Ana" Key (cpf)=(123)' }],
      },
      contexts: { c: { email: 'ana@x.com' } },
      tags: { quem: 'ana@x.com' },
      user: { id: 'u1', email: 'ana@x.com', ip_address: '1.2.3.4' },
    }) as Record<string, any>;
    expect(saida.message).toBe('[valor] de [email], CPF [cpf], CNPJ [cnpj]');
    expect(saida.exception.values[0].value).toBe(
      'falha em "https://x.co/rest/v1/c" Key (cpf)=([valor])'
    );
    expect(saida.contexts.c.email).toBe('[email]');
    expect(saida.tags.quem).toBe('[email]');
    expect(saida.user).toEqual({ id: 'u1' });
  });

  it('limita a repetição do mesmo erro por aba', async () => {
    const { opts } = await carregarInicializado();
    const erro = () => ({ exception: { values: [{ type: 'Error', value: 'laço' }] } });
    expect(opts.beforeSend(erro())).not.toBeNull();
    expect(opts.beforeSend(erro())).not.toBeNull();
    expect(opts.beforeSend(erro())).toBeNull();
  });

  it('redige message, logentry e os values das exceptions', async () => {
    const { opts } = await carregarInicializado();
    const saida = opts.beforeSend({
      message: 'falha ao abrir /convite/tok1',
      logentry: { message: 'log de /contador/tok2' },
      exception: { values: [{ value: 'erro em /convite/tok3' }, { value: 7 }] },
    }) as {
      message: string;
      logentry: { message: string };
      exception: { values: { value: unknown }[] };
    };
    expect(saida.message).toBe('falha ao abrir /convite/[redacted]');
    expect(saida.logentry.message).toBe('log de /contador/[redacted]');
    expect(saida.exception.values[0].value).toBe('erro em /convite/[redacted]');
    expect(saida.exception.values[1].value).toBe(7);
  });

  it('redige os attributes de URL em contexts.trace.data, inclusive listas', async () => {
    const { opts } = await carregarInicializado();
    const saida = opts.beforeSend({
      contexts: {
        trace: {
          data: {
            'url.full': 'https://app.local/convite/tok?a=1',
            'url.path': '/contador/tok',
            'http.request.header.referer': ['/convite/x', 5],
            outro: 'intacto',
          },
        },
      },
    }) as { contexts: { trace: { data: Record<string, unknown> } } };
    const d = saida.contexts.trace.data;
    expect(d['url.full']).toBe('https://app.local/convite/[redacted]');
    expect(d['url.path']).toBe('/contador/[redacted]');
    expect(d['http.request.header.referer']).toEqual(['/convite/[redacted]', 5]);
    expect(d.outro).toBe('intacto');
  });

  it('aceita evento sem nenhum dos campos opcionais', async () => {
    const { opts } = await carregarInicializado();
    expect(opts.beforeSend({})).toEqual({});
  });
});

describe('initSentry — beforeSendSpan e beforeSendTransaction', () => {
  it('beforeSendSpan redige o nome e os attributes', async () => {
    const { opts } = await carregarInicializado();
    const saida = opts.beforeSendSpan({
      name: '/convite/tok?a=1',
      attributes: { 'url.full': '/contador/tok', 'url.query': 'a=1' },
    }) as { name: string; attributes: Record<string, unknown> };
    expect(saida.name).toBe('/convite/[redacted]');
    expect(saida.attributes['url.full']).toBe('/contador/[redacted]');
  });

  it('beforeSendSpan tolera span sem nome e sem attributes', async () => {
    const { opts } = await carregarInicializado();
    expect(opts.beforeSendSpan({ name: 1 })).toEqual({ name: 1 });
  });

  it('beforeSendTransaction redige transaction, request.url e cada span', async () => {
    const { opts } = await carregarInicializado();
    const saida = opts.beforeSendTransaction({
      transaction: '/convite/tok',
      request: { url: '/contador/tok?x=1' },
      spans: [
        { description: '/convite/a?b=1', data: { 'url.path': '/contador/c' } },
        { description: 2 },
      ],
    }) as {
      transaction: string;
      request: { url: string };
      spans: { description: unknown; data?: Record<string, unknown> }[];
    };
    expect(saida.transaction).toBe('/convite/[redacted]');
    expect(saida.request.url).toBe('/contador/[redacted]');
    expect(saida.spans[0].description).toBe('/convite/[redacted]');
    expect(saida.spans[0].data!['url.path']).toBe('/contador/[redacted]');
    expect(saida.spans[1].description).toBe(2);
  });

  it('beforeSendTransaction tolera evento sem spans e sem request', async () => {
    const { opts } = await carregarInicializado();
    expect(opts.beforeSendTransaction({})).toEqual({});
  });
});

describe('initSentry — dado colado na query', () => {
  it('não deixa resto de telefone quando o valor da query tem espaço', async () => {
    const { opts } = await carregarInicializado();
    const saida = opts.beforeSend({
      message: 'GET /rest/v1/c?fone=(11) 90783-8179&select=* falhou',
    }) as { message: string };
    expect(saida.message).not.toContain('8179');
  });
});
