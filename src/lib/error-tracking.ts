/* eslint-disable no-console -- fallback tracker usa console quando Sentry não está inicializado */
// Error tracking utilities — integração real com @sentry/react.
// Sentry só é inicializado se VITE_SENTRY_DSN estiver configurada (ver initSentry
// em src/main.tsx); sem DSN, cai no fallback de console sem quebrar nada.
import * as Sentry from '@sentry/react';
import { criarTetoPorSessao, mascararTexto, mascararValor } from './sentryPrivacidade';

interface ErrorContext {
  userId?: string;
  email?: string;
  extra?: Record<string, unknown>;
  tags?: Record<string, string>;
}

let sentryInitialized = false;

interface ErrorTracker {
  captureException: (error: Error, context?: ErrorContext) => void;
  captureMessage: (message: string, level?: 'info' | 'warning' | 'error') => void;
  setUser: (user: { id: string; email?: string; name?: string } | null) => void;
  addBreadcrumb: (breadcrumb: {
    category: string;
    message: string;
    data?: Record<string, unknown>;
  }) => void;
}

// Console-based fallback tracker for development
const consoleTracker: ErrorTracker = {
  captureException: (error, context) => {
    console.error('[ErrorTracker] Exception:', error);
    if (context) {
      console.error('[ErrorTracker] Context:', context);
    }
  },
  captureMessage: (message, level = 'info') => {
    const logFn =
      level === 'error' ? console.error : level === 'warning' ? console.warn : console.info;
    logFn(`[ErrorTracker] ${level.toUpperCase()}: ${message}`);
  },
  setUser: (user) => {
    if (!import.meta.env.DEV) return;
    if (user) {
      console.info('[ErrorTracker] User set:', user.id);
    } else {
      console.info('[ErrorTracker] User cleared');
    }
  },
  addBreadcrumb: (breadcrumb) => {
    if (!import.meta.env.DEV) return;
    console.debug('[ErrorTracker] Breadcrumb:', breadcrumb.category, '-', breadcrumb.message);
  },
};

// Sentry tracker — delega para o SDK @sentry/react quando initSentry() já rodou.
const sentryTracker: ErrorTracker = {
  captureException: (error, context) => {
    if (sentryInitialized) {
      Sentry.captureException(error, {
        // Só o id: e-mail é dado de pessoa e não sai do sistema.
        user: context?.userId ? { id: context.userId } : undefined,
        extra: context?.extra,
        tags: context?.tags,
      });
    } else {
      consoleTracker.captureException(error, context);
    }
  },
  captureMessage: (message, level = 'info') => {
    if (sentryInitialized) {
      Sentry.captureMessage(message, level);
    } else {
      consoleTracker.captureMessage(message, level);
    }
  },
  setUser: (user) => {
    if (sentryInitialized) {
      Sentry.setUser(user ? { id: user.id } : null);
    }
    consoleTracker.setUser(user);
  },
  addBreadcrumb: (breadcrumb) => {
    if (sentryInitialized) {
      Sentry.addBreadcrumb({
        category: breadcrumb.category,
        message: breadcrumb.message,
        data: breadcrumb.data,
        level: 'info',
      });
    }
    consoleTracker.addBreadcrumb(breadcrumb);
  },
};

// errorTracker é uma indireção estável (objeto único, nunca reatribuído) que
// checa sentryInitialized a cada chamada — assim funciona corretamente mesmo
// que initSentry() rode depois do import (ordem de inicialização do app).
export const errorTracker: ErrorTracker = sentryTracker;

// Utility function to wrap async functions with error tracking
export function withErrorTracking<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  context?: Omit<ErrorContext, 'extra'>
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs) => {
    try {
      return await fn(...args);
    } catch (error: unknown) {
      errorTracker.captureException(error as Error, {
        ...context,
        extra: { args },
      });
      throw error;
    }
  };
}

// React error boundary integration helper
export function reportErrorToTracker(error: Error, componentStack?: string) {
  errorTracker.captureException(error, {
    extra: { componentStack },
    tags: { type: 'react-error-boundary' },
  });
}

/**
 * Inicializa o Sentry. Chamado em src/main.tsx no boot da aplicação.
 * Sem `dsn` (VITE_SENTRY_DSN não configurada no ambiente), não faz nada —
 * errorTracker continua caindo no fallback de console, sem quebrar a app.
 */
// Redige tokens embutidos em path antes de qualquer saída (Sentry e
// telemetria persistida) — /convite/:token, /contador/:token e
// /portal/:token são credenciais utilizáveis, não parâmetros de navegação. Decodifica
// URL-encoding (%2Fconvite%2F<token> em ?redirect=) e remove query/hash
// por completo: GETs carregam busca digitada, CPF/CNPJ e e-mail, e o SDK
// grava request.url cru mesmo com urlQueryParams:false.
export function redactPath(url: string): string {
  let u = url;
  try {
    u = decodeURIComponent(u);
  } catch {
    // URL parcialmente encodada — redige o que for possível no texto cru.
  }
  return u
    .split('#')[0]
    .split('?')[0]
    .replace(/(\/(?:convite|contador|portal)\/)[^/\s]+/gi, '$1[redacted]');
}

// Campos de span do Sentry v11 que carregam URL crua (attributes semânticos):
// url.full/url.path nas pageload/navigation, http.request.header.referer
// nos spans http (httpcontext integration). A chave v8 'url' fica por
// segurança caso alguma integração ainda a emita.
const SPAN_URL_ATTRS = [
  'url.full',
  'url.path',
  'url.query',
  'url.fragment',
  'url',
  'http.request.header.referer',
];

function redactSpanData(data: Record<string, unknown> | undefined) {
  if (!data) return;
  for (const key of SPAN_URL_ATTRS) {
    const v = data[key];
    if (typeof v === 'string') data[key] = redactPath(v);
    else if (Array.isArray(v)) {
      data[key] = v.map((item) => (typeof item === 'string' ? redactPath(item) : item));
    }
  }
}

// Redige mensagens livres (breadcrumb.message, event.message, logentry,
// exception values) sem cortar pontuação: só tokens que parecem URL/path
// passam por redactPath (que remove query/hash — em texto livre um '?'
// normal é pontuação, não separador de query). O restante do texto só
// recebe a máscara de token embutido.
function redactText(text: string): string {
  let t = text;
  try {
    t = decodeURIComponent(t);
  } catch {
    // parcialmente encodado — redige no texto cru
  }
  return t
    .split(/(\s+)/)
    .map((tok) =>
      tok.startsWith('/') || /^(?:https?|wss?|ftp):\/\//i.test(tok) ? redactPath(tok) : tok
    )
    .join('')
    .replace(/(\/(?:convite|contador|portal)\/)[^/\s]+/gi, '$1[redacted]');
}

// Texto livre: tokens de rota e query (redactText) + e-mail, CPF/CNPJ,
// telefone, valores e chaves do Postgres (mascararTexto).
function limparTexto(texto: string): string {
  // A query sai depois da máscara: cortada antes, um valor com espaço deixaria
  // meio telefone para trás, sem o formato que a máscara reconhece.
  return redactText(mascararTexto(texto)).replace(
    /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>)]*/g,
    '$1'
  );
}

function limparTrilha(b: Sentry.Breadcrumb): Sentry.Breadcrumb {
  if (b.data) {
    if (typeof b.data.url === 'string') b.data.url = redactPath(b.data.url);
    if (b.category === 'navigation') {
      if (typeof b.data.from === 'string') b.data.from = redactPath(b.data.from);
      if (typeof b.data.to === 'string') b.data.to = redactPath(b.data.to);
    }
    b.data = mascararValor(b.data) as typeof b.data;
  }
  if (typeof b.message === 'string') {
    // Trilha de clique descreve o elemento com aria-label/title/alt, que na
    // tela financeira costumam levar nome de cliente ou fornecedor.
    if (b.category?.startsWith('ui.')) {
      b.message = b.message.replace(/\[(?:aria-label|title|alt|name)="[\s\S]*?"\]/g, '');
    }
    b.message = limparTexto(b.message);
  }
  return b;
}

export function initSentry(dsn: string | undefined, environment: string) {
  if (!dsn) {
    if (import.meta.env.DEV)
      console.info('[ErrorTracker] VITE_SENTRY_DSN ausente — usando fallback de console.');
    return;
  }
  if (sentryInitialized) return;

  const cabeNoTetoDaSessao = criarTetoPorSessao();

  Sentry.init({
    dsn,
    environment,
    // Decisão do dono (25/12/2026): Sentry online e nenhuma informação de pessoa
    // sai do sistema. Sistema financeiro: medição de desempenho desligada (spans
    // levam o caminho de cada chamada) e sem gravação de tela.
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    // GUARD: a partir do SDK 11 a coleta vem LIGADA por padrão (IP, cookies,
    // cabeçalhos, corpo e query string). Cada categoria é desligada às claras.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ['user-agent'] },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
    // Erro que nasce em extensão do navegador não é defeito nosso.
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari(-web)?-extension:\/\//],
    // O que foi escrito no console pode trazer dado financeiro: essa trilha não sai.
    beforeBreadcrumb(breadcrumb) {
      return breadcrumb.category === 'console' ? null : limparTrilha(breadcrumb);
    },
    beforeSend(event) {
      // Nunca deixa vazar payload de request/response completo (pode conter
      // dado financeiro) — só stack trace e mensagem.
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        delete event.request.query_string;
      }
      if (event.request?.url) event.request.url = redactPath(event.request.url);
      // Referer cru carrega a URL da página anterior — um reload saindo de
      // /convite/:token vazaria o token neste header.
      const headers = event.request?.headers;
      if (headers) {
        for (const k of Object.keys(headers)) {
          if (k.toLowerCase() === 'referer' && typeof headers[k] === 'string') {
            headers[k] = redactPath(headers[k]);
          }
        }
      }
      // Rota da transação no evento de erro também carrega o path cru.
      if (typeof event.transaction === 'string') {
        event.transaction = redactPath(event.transaction);
      }
      if (event.breadcrumbs) {
        event.breadcrumbs = event.breadcrumbs
          .filter((b) => b.category !== 'console')
          .map(limparTrilha);
      }
      // Mensagem do evento e valores das exceptions também são texto livre.
      if (typeof event.message === 'string') event.message = limparTexto(event.message);
      if (event.logentry) {
        if (event.logentry.message) event.logentry.message = limparTexto(event.logentry.message);
        delete event.logentry.params;
      }
      for (const ex of event.exception?.values ?? []) {
        if (typeof ex.value === 'string') ex.value = limparTexto(ex.value);
        if (ex.mechanism?.data) {
          ex.mechanism.data = mascararValor(ex.mechanism.data) as typeof ex.mechanism.data;
        }
      }
      // contexts.trace.data replica os attributes do root span (url.full etc.).
      redactSpanData(event.contexts?.trace?.data as Record<string, unknown> | undefined);
      if (event.contexts) event.contexts = mascararValor(event.contexts) as typeof event.contexts;
      if (event.tags) event.tags = mascararValor(event.tags) as typeof event.tags;
      if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id };
      // `extra` é preenchido por call-sites (reportEdgeError, withErrorTracking
      // etc.) que podem incluir corpo de resposta HTTP ou argumentos de função
      // com dado de negócio (valores, CPF/CNPJ). Sem forma de sanitizar o
      // conteúdo genericamente aqui, a opção segura é não enviar `extra`
      // nenhum ao Sentry — só stack trace, mensagem e tags estruturadas.
      if (event.extra) delete event.extra;
      // Teto por aba: a cota de erros é uma só para todos os sistemas.
      const primeiro = event.exception?.values?.[0];
      const assinatura = `${primeiro?.type ?? ''}|${primeiro?.value ?? event.message ?? ''}`.slice(
        0,
        300
      );
      return cabeNoTetoDaSessao(assinatura) ? event : null;
    },
    // Transactions NÃO passam por beforeSend. No @sentry/react v11 o
    // traceLifecycle default é 'stream': spans são enviados em stream e
    // passam APENAS por beforeSendSpan (beforeSendTransaction é ignorado
    // pelo SDK nesse modo). Mantemos os dois: se traceLifecycle mudar para
    // 'static', transactions voltam a passar por beforeSendTransaction.
    beforeSendSpan(span) {
      // StreamedSpanJSON: 'name' (não 'description') + 'attributes' com os
      // attributes semânticos crus (url.full etc.).
      if (typeof span.name === 'string') {
        span.name = redactPath(span.name);
      }
      redactSpanData(span.attributes as Record<string, unknown> | undefined);
      return span;
    },
    beforeSendTransaction(event) {
      if (typeof event.transaction === 'string') {
        event.transaction = redactPath(event.transaction);
      }
      if (event.request?.url) event.request.url = redactPath(event.request.url);
      for (const span of event.spans ?? []) {
        if (typeof span.description === 'string') {
          span.description = redactPath(span.description);
        }
        redactSpanData(span.data as Record<string, unknown> | undefined);
      }
      return event;
    },
  });

  // Sentry.init() nunca lança em DSN malformada — o SDK loga um aviso e
  // fica inerte (client não é criado). Sem essa checagem, sentryInitialized
  // ficaria true e o errorTracker pararia de cair no fallback de console,
  // fazendo os erros desaparecerem silenciosamente (nem console, nem Sentry).
  if (!Sentry.getClient()) {
    console.warn(
      '[ErrorTracker] Sentry.init() não criou um client (DSN provavelmente inválida) — mantendo fallback de console.'
    );
    return;
  }

  sentryInitialized = true;
}
